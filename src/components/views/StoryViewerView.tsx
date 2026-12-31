import { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Heart,
  Send,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Eye,
  BarChart2,
  Trash2,
  Download,
  Link2,
  Sparkles,
  Share2,
  Loader2,
  Search,
  Star,
  Repeat2,
  Check,
  Shield,
} from 'lucide-react';
import {
  collection,
  onSnapshot,
  limit,
  query,
  orderBy,
  getDocs,
} from 'firebase/firestore';
import type {
  StoryOverlay,
  StoryQuestionResponse,
  StorySlide,
  StoryViewRecord,
  UserProfile,
} from '../../types/mova';
import { db } from '../../lib/firebase';
import { formatRelativeTime } from '../../data/movaData';
import { SafeImage } from '../SafeImage';
import { StoryOverlayCanvas } from '../StoryOverlayCanvas';

const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '👏', '🔥'];
const PHOTO_DURATION_MS = 6000;

interface StoryViewerViewProps {
  stories: StorySlide[];
  initialIndex: number;
  currentUser: UserProfile;
  users: UserProfile[];
  onClose: () => void;
  onMarkViewed: (story: StorySlide) => void;
  onToggleLike: (story: StorySlide) => Promise<void>;
  onSendReaction: (story: StorySlide, emoji: string) => Promise<void>;
  onReply: (story: StorySlide, text: string) => Promise<void>;
  onShareStory: (story: StorySlide) => void;
  onReshareToStory?: (story: StorySlide) => Promise<void>;
  onVoteOverlayPoll: (story: StorySlide, overlay: StoryOverlay, optionId: string) => Promise<void>;
  onSubmitQuestion: (story: StorySlide, overlay: StoryOverlay, text: string) => Promise<void>;
  onAnswerQuiz: (story: StorySlide, overlay: StoryOverlay, optionId: string) => Promise<void>;
  onSubmitSlider: (story: StorySlide, overlay: StoryOverlay, value: number) => Promise<void>;
  onToggleCountdownSub: (story: StorySlide, overlay: StoryOverlay) => Promise<void>;
  onAddToHighlight?: (story: StorySlide) => void;
  onUpdateStoryPrivacy?: (
    story: StorySlide,
    patch: { isCloseFriends?: boolean; allowReshare?: boolean; allowReplies?: boolean }
  ) => Promise<void>;
  onDeleteStory: (story: StorySlide) => Promise<void>;
  onOpenHideFrom?: () => void;
  onToast: (msg: string) => void;
}

export function StoryViewerView({
  stories,
  initialIndex,
  currentUser,
  onClose,
  onMarkViewed,
  onToggleLike,
  onSendReaction,
  onReply,
  onShareStory,
  onReshareToStory,
  onVoteOverlayPoll,
  onSubmitQuestion,
  onAnswerQuiz,
  onSubmitSlider,
  onToggleCountdownSub,
  onAddToHighlight,
  onUpdateStoryPrivacy,
  onDeleteStory,
  onOpenHideFrom,
  onToast,
}: StoryViewerViewProps) {
  const [index, setIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, stories.length - 1))
  );
  const [paused, setPaused] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [heartBurst, setHeartBurst] = useState(false);

  // Panels / modals
  const [showMore, setShowMore] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [insightTab, setInsightTab] = useState<'viewers' | 'stats' | 'questions'>('viewers');
  const [viewerSearch, setViewerSearch] = useState('');
  const [viewers, setViewers] = useState<StoryViewRecord[]>([]);
  const [questionResponses, setQuestionResponses] = useState<StoryQuestionResponse[]>([]);

  // Live sticker states per active story
  const [pollVotes, setPollVotes] = useState<Record<string, Record<string, string>>>({});
  const [quizVotes, setQuizVotes] = useState<Record<string, Record<string, string>>>({});
  const [sliderStats, setSliderStats] = useState<
    Record<string, { avg: number; count: number; mine?: number }>
  >({});
  const [countdownSubs, setCountdownSubs] = useState<Record<string, boolean>>({});

  // Gesture refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const active = stories[index];
  const isOwner = active?.authorUid === currentUser.uid;
  const isLiked = Boolean(active?.likes?.[currentUser.uid]);
  const isVideo = active?.mediaKind === 'video' || active?.mediaAsset?.kind === 'video';
  const effectivePaused = paused || inputFocused || showMore || showInsights;

  // Group stories by author so top bars show ONLY current author's slides
  const authorSlides = useMemo(() => {
    if (!active) return [];
    return stories
      .map((s, globalIdx) => ({ s, globalIdx }))
      .filter((item) => item.s.authorUid === active.authorUid);
  }, [stories, active?.authorUid]);

  const activePosInAuthor = authorSlides.findIndex((item) => item.globalIdx === index);

  // Keep index valid if story deleted
  useEffect(() => {
    if (stories.length === 0) {
      onClose();
      return;
    }
    if (index >= stories.length) setIndex(stories.length - 1);
  }, [stories.length, index, onClose]);

  // Mark view & reset progress when slide changes
  useEffect(() => {
    if (!active) return;
    setProgress(0);
    setBuffering(false);
    setShowMore(false);
    onMarkViewed(active);
  }, [active?.id]);

  // Photo/text Story timer
  useEffect(() => {
    if (!active || isVideo || effectivePaused) return;
    const stepMs = 80;
    const inc = (stepMs / PHOTO_DURATION_MS) * 100;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + inc >= 100) {
          if (index < stories.length - 1) setIndex(index + 1);
          else onClose();
          return 0;
        }
        return prev + inc;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [active?.id, isVideo, effectivePaused, index, stories.length, onClose]);

  // Sync video pause/play & mute
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !isVideo) return;
    v.muted = muted;
    if (effectivePaused) v.pause();
    else v.play().catch(() => {});
  }, [effectivePaused, muted, active?.id, isVideo]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (inputFocused || showMore || showInsights) {
        if (e.key === 'Escape') {
          setShowMore(false);
          setShowInsights(false);
        }
        return;
      }
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, stories.length, inputFocused, showMore, showInsights]);

  // Subscribe to interactive sticker votes for active story
  useEffect(() => {
    if (!active) return;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'stories', active.id, 'pollVotes'), limit(200)),
        (snap) => {
          const map: Record<string, Record<string, string>> = {};
          snap.docs.forEach((d) => {
            const data = d.data() as { overlayId?: string; optionId?: string; uid?: string };
            const ovId = data.overlayId || 'legacy';
            if (!map[ovId]) map[ovId] = {};
            if (data.uid && data.optionId) map[ovId][data.uid] = data.optionId;
          });
          setPollVotes(map);
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'stories', active.id, 'quizAnswers'), limit(200)),
        (snap) => {
          const map: Record<string, Record<string, string>> = {};
          snap.docs.forEach((d) => {
            const data = d.data() as { overlayId?: string; optionId?: string; uid?: string };
            if (data.overlayId && data.uid && data.optionId) {
              if (!map[data.overlayId]) map[data.overlayId] = {};
              map[data.overlayId][data.uid] = data.optionId;
            }
          });
          setQuizVotes(map);
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'stories', active.id, 'sliderResponses'), limit(200)),
        (snap) => {
          const bucket: Record<string, { sum: number; count: number; mine?: number }> = {};
          snap.docs.forEach((d) => {
            const data = d.data() as { overlayId?: string; value?: number; uid?: string };
            if (!data.overlayId || typeof data.value !== 'number') return;
            if (!bucket[data.overlayId]) bucket[data.overlayId] = { sum: 0, count: 0 };
            bucket[data.overlayId].sum += data.value;
            bucket[data.overlayId].count += 1;
            if (data.uid === currentUser.uid) bucket[data.overlayId].mine = data.value;
          });
          const out: Record<string, { avg: number; count: number; mine?: number }> = {};
          Object.entries(bucket).forEach(([k, v]) => {
            out[k] = { avg: v.count ? v.sum / v.count : 0, count: v.count, mine: v.mine };
          });
          setSliderStats(out);
        },
        () => {}
      )
    );

    // Owner-only: subscribe to viewer list & question responses
    if (isOwner) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'stories', active.id, 'views'),
            orderBy('viewedAt', 'desc'),
            limit(200)
          ),
          (snap) => {
            const rows: StoryViewRecord[] = snap.docs
              .map((d) => d.data() as StoryViewRecord)
              .filter((r) => r.uid !== active.authorUid);
            setViewers(rows);
          },
          () => {}
        )
      );

      getDocs(
        query(collection(db, 'stories', active.id, 'questionResponses'), limit(100))
      )
        .then((snap) => {
          setQuestionResponses(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StoryQuestionResponse, 'id'>) }))
          );
        })
        .catch(() => {});
    } else {
      setViewers([]);
      setQuestionResponses([]);
    }

    return () => unsubs.forEach((fn) => fn());
  }, [active?.id, isOwner, currentUser.uid]);

  if (!active) return null;

  const goPrev = () => {
    setProgress(0);
    if (index > 0) setIndex(index - 1);
  };

  const goNext = () => {
    setProgress(0);
    if (index < stories.length - 1) setIndex(index + 1);
    else onClose();
  };

  const isInteractiveTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest('button, a, input, textarea, [data-story-interactive="true"]'));
  };

  const handleStageTouchStart = (e: React.TouchEvent) => {
    if (isInteractiveTarget(e.target)) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
    holdTimerRef.current = window.setTimeout(() => {
      setPaused(true);
    }, 220);
  };

  const handleStageTouchEnd = (e: React.TouchEvent) => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setPaused(false);
    if (isInteractiveTarget(e.target) || !touchStartRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (dy > 95 && Math.abs(dx) < 60) {
      onClose();
      return;
    }
    if (Math.abs(dx) > 65 && Math.abs(dy) < 60) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isInteractiveTarget(e.target)) return;
    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      lastTapRef.current = 0;
      if (!isLiked) void onToggleLike(active);
      setHeartBurst(true);
      window.setTimeout(() => setHeartBurst(false), 750);
      return;
    }
    lastTapRef.current = now;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.3) goPrev();
    else goNext();
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean) return;
    setReplyText('');
    await onReply(active, clean);
    setInputFocused(false);
  };

  const handleDownload = async () => {
    const url = active.mediaAsset?.url;
    if (!url) {
      onToast('Story teks tidak memiliki file media untuk diunduh.');
      return;
    }
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = active.mediaAsset?.fileName || `mova_story_${active.id}`;
      a.click();
      onToast('Mengunduh media Story...');
    } catch {
      onToast('Gagal mengunduh media.');
    }
  };

  const filteredViewers = viewers.filter((v) => {
    const q = viewerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      v.handle.toLowerCase().includes(q) || (v.name || '').toLowerCase().includes(q)
    );
  });

  const totalReactions = viewers.filter((v) => Boolean(v.reaction)).length;
  const totalLikes = Object.keys(active.likes || {}).length;
  const totalReplies = viewers.filter((v) => Boolean(v.replied)).length;

  return (
    <section
      className="fixed inset-0 z-50 bg-[#0A0C0A] text-white flex items-center justify-center overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Story @${active.authorHandle}`}
    >
      {/* Desktop prev/next arrows */}
      <button
        type="button"
        disabled={index === 0}
        onClick={goPrev}
        aria-label="Story sebelumnya"
        className="hidden md:flex absolute left-6 z-40 w-11 h-11 rounded-full bg-white/10 border border-white/20 items-center justify-center hover:bg-white/20 disabled:opacity-25"
      >
        <ChevronLeft className="w-6 h-6" />
      </button>

      <button
        type="button"
        onClick={goNext}
        aria-label="Story berikutnya"
        className="hidden md:flex absolute right-6 z-40 w-11 h-11 rounded-full bg-white/10 border border-white/20 items-center justify-center hover:bg-white/20"
      >
        <ChevronRight className="w-6 h-6" />
      </button>

      {/* Main Story frame */}
      <div
        onTouchStart={handleStageTouchStart}
        onTouchEnd={handleStageTouchEnd}
        onClick={handleStageClick}
        style={
          active.mediaKind === 'text'
            ? { background: active.backgroundStyle || 'linear-gradient(135deg, #1B1D1B, #3A3D38)' }
            : undefined
        }
        className="relative w-full h-full md:max-w-[440px] md:h-[92vh] md:rounded-3xl overflow-hidden bg-black flex flex-col justify-between shadow-2xl select-none"
      >
        {/* Adaptive Media Canvas preserving natural aspect ratio */}
        {active.mediaAsset?.url && (
          <>
            {isVideo ? (
              <>
                <video
                  src={active.mediaAsset.url}
                  muted
                  playsInline
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-45 scale-110 pointer-events-none"
                />
                <video
                  ref={videoRef}
                  src={active.mediaAsset.url}
                  autoPlay
                  playsInline
                  muted={muted}
                  onWaiting={() => setBuffering(true)}
                  onPlaying={() => setBuffering(false)}
                  onCanPlay={() => setBuffering(false)}
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    if (v.duration > 0) setProgress((v.currentTime / v.duration) * 100);
                  }}
                  onEnded={goNext}
                  className="absolute inset-0 w-full h-full object-contain z-0"
                />
              </>
            ) : (
              <>
                <img
                  src={active.mediaAsset.url}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-45 scale-110 pointer-events-none"
                />
                <SafeImage
                  src={active.mediaAsset.url}
                  alt={active.caption || `Story @${active.authorHandle}`}
                  className="absolute inset-0 w-full h-full object-contain z-0"
                />
              </>
            )}
          </>
        )}

        {/* Buffering indicator */}
        {buffering && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
            <Loader2 className="w-9 h-9 text-white animate-spin drop-shadow" />
          </div>
        )}

        {/* Double-tap heart burst */}
        {heartBurst && (
          <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
            <Heart className="w-24 h-24 text-white fill-red-500 animate-ping" />
          </div>
        )}

        {/* Exact percentage overlays & interactive stickers */}
        <StoryOverlayCanvas
          overlays={active.overlays}
          drawings={active.drawings}
          interactive
          pollVotesByOverlay={pollVotes}
          quizVotesByOverlay={quizVotes}
          sliderAvgByOverlay={sliderStats}
          countdownSubsByOverlay={countdownSubs}
          currentUid={currentUser.uid}
          onPauseChange={(p) => setPaused(p)}
          onVotePoll={(ov, optId) => void onVoteOverlayPoll(active, ov, optId)}
          onSubmitQuestion={(ov, text) => void onSubmitQuestion(active, ov, text)}
          onAnswerQuiz={(ov, optId) => void onAnswerQuiz(active, ov, optId)}
          onSubmitSlider={(ov, val) => void onSubmitSlider(active, ov, val)}
          onToggleCountdownSub={(ov) => {
            setCountdownSubs((p) => ({ ...p, [ov.id]: !p[ov.id] }));
            void onToggleCountdownSub(active, ov);
          }}
          onMentionClick={(handle) => onToast(`Mention: @${handle}`)}
        />

        {/* Top gradient + progress bars + author header */}
        <div className="relative z-30 p-3.5 bg-gradient-to-b from-black/75 via-black/30 to-transparent space-y-2.5">
          <div className="flex items-center gap-1">
            {authorSlides.map((item, idx) => (
              <div key={item.s.id} className="flex-1 h-[2.5px] rounded-full bg-white/30 overflow-hidden">
                <div
                  className="h-full bg-white transition-[width] duration-75"
                  style={{
                    width:
                      idx < activePosInAuthor
                        ? '100%'
                        : idx === activePosInAuthor
                          ? `${progress}%`
                          : '0%',
                  }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <SafeImage
                src={active.authorAvatar}
                alt={active.authorHandle}
                fallbackLabel={active.authorHandle}
                isAvatar
                className="w-9 h-9 rounded-full object-cover border border-white/40 shrink-0 text-[11px]"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-bold truncate">@{active.authorHandle}</span>
                  <span className="text-[11px] text-white/75 shrink-0">
                    {formatRelativeTime(active.createdAt)}
                  </span>
                  {active.isCloseFriends && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold">
                      <Star className="w-2.5 h-2.5 fill-current" /> Teman Dekat
                    </span>
                  )}
                </div>
                {(active.location || active.audioLabel) && (
                  <p className="text-[11px] text-white/80 truncate">
                    {active.location || active.audioLabel}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPaused((p) => !p);
                }}
                aria-label={effectivePaused ? 'Lanjutkan' : 'Jeda'}
                className="w-8 h-8 rounded-full bg-black/35 flex items-center justify-center hover:bg-black/55"
              >
                {effectivePaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
              {isVideo && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMuted((m) => !m);
                  }}
                  aria-label={muted ? 'Aktifkan suara' : 'Bisukan suara'}
                  className="w-8 h-8 rounded-full bg-black/35 flex items-center justify-center hover:bg-black/55"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMore(true);
                }}
                aria-label="Opsi Story"
                className="w-8 h-8 rounded-full bg-black/35 flex items-center justify-center hover:bg-black/55"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                aria-label="Tutup Story"
                className="w-8 h-8 rounded-full bg-black/35 flex items-center justify-center hover:bg-black/55"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom bar: owner insights OR viewer reply/reaction/like/share */}
        <div
          className="relative z-30 p-3.5 bg-gradient-to-t from-black/80 via-black/35 to-transparent space-y-2.5"
          onClick={(e) => e.stopPropagation()}
        >
          {isOwner ? (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setInsightTab('viewers');
                  setShowInsights(true);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur px-4 py-2 text-[12px] font-semibold hover:bg-white/25"
              >
                <Eye className="w-4 h-4" />
                <span>{viewers.length || active.viewsCount || 0} Penonton</span>
              </button>

              <div className="flex items-center gap-1.5">
                {onAddToHighlight && (
                  <button
                    type="button"
                    onClick={() => onAddToHighlight(active)}
                    className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur px-3 py-2 text-[12px] font-semibold hover:bg-white/25"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Sorotan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setInsightTab('stats');
                    setShowInsights(true);
                  }}
                  aria-label="Insight Story"
                  className="w-9 h-9 rounded-full bg-white/15 backdrop-blur flex items-center justify-center hover:bg-white/25"
                >
                  <BarChart2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteStory(active)}
                  aria-label="Hapus Story"
                  className="w-9 h-9 rounded-full bg-red-600/80 flex items-center justify-center hover:bg-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Quick emoji reactions */}
              <div className="flex items-center justify-center gap-2">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => void onSendReaction(active, emoji)}
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/25 active:scale-125 transition-all text-[18px] flex items-center justify-center"
                  >
                    {emoji}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {active.allowReplies !== false ? (
                  <form onSubmit={handleSendReply} className="flex-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onFocus={() => setInputFocused(true)}
                      onBlur={() => setInputFocused(false)}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={`Balas @${active.authorHandle}...`}
                      className="flex-1 min-w-0 rounded-full border border-white/35 bg-black/35 backdrop-blur px-4 py-2 text-[13px] text-white placeholder:text-white/70 focus:outline-none focus:border-white"
                    />
                    {replyText.trim() && (
                      <button
                        type="submit"
                        aria-label="Kirim balasan"
                        className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center shrink-0"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    )}
                  </form>
                ) : (
                  <div className="flex-1 text-[12px] text-white/60 px-2">
                    Balasan dinonaktifkan untuk Story ini.
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void onToggleLike(active)}
                  aria-label="Suka Story"
                  className="w-10 h-10 rounded-full bg-black/35 flex items-center justify-center hover:bg-black/55 shrink-0"
                >
                  <Heart
                    className={`w-5 h-5 transition-transform active:scale-125 ${
                      isLiked ? 'text-red-500 fill-current' : 'text-white'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onShareStory(active)}
                  aria-label="Bagikan Story"
                  className="w-10 h-10 rounded-full bg-black/35 flex items-center justify-center hover:bg-black/55 shrink-0"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* More options sheet */}
      {showMore && (
        <div
          className="fixed inset-0 z-60 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowMore(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#1A1C1A] border border-white/15 divide-y divide-white/10 overflow-hidden text-[14px]"
          >
            <button
              type="button"
              onClick={() => {
                setShowMore(false);
                void handleDownload();
              }}
              className="w-full px-5 py-3.5 flex items-center gap-3 hover:bg-white/5 text-left"
            >
              <Download className="w-4 h-4" /> Simpan Media
            </button>
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/?story=${encodeURIComponent(active.id)}`;
                void navigator.clipboard?.writeText(url).catch(() => {});
                setShowMore(false);
                onToast('Tautan Story disalin.');
              }}
              className="w-full px-5 py-3.5 flex items-center gap-3 hover:bg-white/5 text-left"
            >
              <Link2 className="w-4 h-4" /> Salin Tautan
            </button>
            {!isOwner && active.allowReshare !== false && onReshareToStory && (
              <button
                type="button"
                onClick={async () => {
                  setShowMore(false);
                  await onReshareToStory(active);
                }}
                className="w-full px-5 py-3.5 flex items-center gap-3 hover:bg-white/5 text-left"
              >
                <Repeat2 className="w-4 h-4" /> Tambahkan ke Story Saya
              </button>
            )}
            {isOwner && onAddToHighlight && (
              <button
                type="button"
                onClick={() => {
                  setShowMore(false);
                  onAddToHighlight(active);
                }}
                className="w-full px-5 py-3.5 flex items-center gap-3 hover:bg-white/5 text-left"
              >
                <Sparkles className="w-4 h-4" /> Tambahkan ke Sorotan
              </button>
            )}
            {isOwner && onUpdateStoryPrivacy && (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateStoryPrivacy(active, {
                      isCloseFriends: !active.isCloseFriends,
                    });
                    setShowMore(false);
                  }}
                  className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/5 text-left"
                >
                  <span className="inline-flex items-center gap-3">
                    <Star className="w-4 h-4 text-emerald-500" /> Khusus Teman Dekat
                  </span>
                  {active.isCloseFriends && <Check className="w-4 h-4 text-emerald-500" />}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateStoryPrivacy(active, {
                      allowReshare: active.allowReshare === false,
                    });
                    setShowMore(false);
                  }}
                  className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/5 text-left"
                >
                  <span className="inline-flex items-center gap-3">
                    <Share2 className="w-4 h-4" /> Izinkan Berbagi Ulang
                  </span>
                  {active.allowReshare !== false && <Check className="w-4 h-4 text-emerald-500" />}
                </button>
              </>
            )}
            {isOwner && onOpenHideFrom && (
              <button
                type="button"
                onClick={() => {
                  setShowMore(false);
                  onOpenHideFrom();
                }}
                className="w-full px-5 py-3.5 flex items-center gap-3 hover:bg-white/5 text-left"
              >
                <Shield className="w-4 h-4" /> Sembunyikan Story Dari...
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={async () => {
                  setShowMore(false);
                  await onDeleteStory(active);
                }}
                className="w-full px-5 py-3.5 flex items-center gap-3 text-red-400 hover:bg-red-500/10 text-left"
              >
                <Trash2 className="w-4 h-4" /> Hapus Story
              </button>
            )}
          </div>
        </div>
      )}

      {/* Owner Viewer List & Insights Sheet */}
      {showInsights && isOwner && (
        <div
          className="fixed inset-0 z-60 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowInsights(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[80vh] rounded-t-3xl sm:rounded-3xl bg-[#1A1C1A] border border-white/15 flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-4 text-[13px] font-semibold">
                {(
                  [
                    ['viewers', `Penonton (${viewers.length})`],
                    ['stats', 'Insight'],
                    ['questions', `Jawaban (${questionResponses.length})`],
                  ] as ['viewers' | 'stats' | 'questions', string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setInsightTab(k)}
                    className={`pb-1 border-b-2 transition-colors ${
                      insightTab === k ? 'border-white text-white' : 'border-transparent text-white/55'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowInsights(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {insightTab === 'viewers' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={viewerSearch}
                    onChange={(e) => setViewerSearch(e.target.value)}
                    placeholder="Cari penonton..."
                    className="w-full pl-9 pr-4 py-2 rounded-full bg-white/10 text-[13px] text-white placeholder:text-white/50 focus:outline-none"
                  />
                </div>
                {filteredViewers.length === 0 ? (
                  <p className="py-10 text-center text-[13px] text-white/60">
                    Belum ada penonton tercatat untuk Story ini.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {filteredViewers.map((v) => (
                      <div key={v.uid} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <SafeImage
                            src={v.avatar}
                            alt={v.handle}
                            fallbackLabel={v.handle}
                            isAvatar
                            className="w-10 h-10 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold truncate">@{v.handle}</p>
                            <p className="text-[11px] text-white/60">
                              {formatRelativeTime(v.viewedAt)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {v.reaction && <span className="text-[16px]">{v.reaction}</span>}
                          {v.liked && <Heart className="w-4 h-4 text-red-500 fill-current" />}
                          {v.replied && (
                            <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-semibold">
                              Membalas
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {insightTab === 'stats' && (
              <div className="p-5 grid grid-cols-2 gap-3">
                {[
                  { label: 'Total Penonton', val: viewers.length || active.viewsCount || 0 },
                  { label: 'Disukai', val: totalLikes },
                  { label: 'Reaksi Emoji', val: totalReactions },
                  { label: 'Balasan Pesan', val: totalReplies },
                  { label: 'Dibagikan', val: active.sharesCount || 0 },
                  {
                    label: 'Suara Polling',
                    val: Object.values(pollVotes).reduce(
                      (sum, map) => sum + Object.keys(map).length,
                      0
                    ),
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl bg-white/8 border border-white/10 p-4"
                  >
                    <p className="text-[11px] text-white/65">{stat.label}</p>
                    <p className="font-display text-[36px] leading-none mt-1 tabular-nums">
                      {stat.val}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {insightTab === 'questions' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {questionResponses.length === 0 ? (
                  <p className="py-10 text-center text-[13px] text-white/60">
                    Belum ada jawaban masuk.
                  </p>
                ) : (
                  questionResponses.map((qr) => (
                    <div
                      key={qr.id}
                      className="rounded-2xl bg-white/8 border border-white/10 p-3.5 space-y-1"
                    >
                      <p className="text-[12px] font-semibold text-dark-primary">
                        @{qr.authorHandle}
                      </p>
                      <p className="text-[13px]">{qr.text}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
