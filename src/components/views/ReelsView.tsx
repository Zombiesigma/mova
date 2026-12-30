import { useState, FormEvent } from 'react';
import {
  Camera,
  Heart,
  MessageCircle,
  Repeat2,
  Send,
  Bookmark,
  Music,
  BadgeCheck,
  ChevronUp,
  ChevronDown,
  X,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AppRoute, CommentItem, PostItem, UserProfile } from '../../types/mova';
import { countKeys, formatCountId, formatRelativeTime } from '../../data/movaData';
import { SafeImage } from '../SafeImage';
import { MobileBottomNav } from '../NavigationShell';

interface ReelsViewProps {
  currentUser: UserProfile;
  reels: PostItem[];
  commentsByPost: Record<string, CommentItem[]>;
  onNavigate: (route: AppRoute) => void;
  onStartCreateReel: () => void;
  onToggleLike: (post: PostItem) => void;
  onToggleBookmark: (post: PostItem) => void;
  onToggleRepost: (post: PostItem) => void;
  onToggleFollowByUid: (uid: string, handle: string) => void;
  onAddComment: (post: PostItem, text: string) => void;
  onSharePost: (post: PostItem) => void;
}

export function ReelsView({
  currentUser,
  reels,
  commentsByPost,
  onNavigate,
  onStartCreateReel,
  onToggleLike,
  onToggleBookmark,
  onToggleRepost,
  onToggleFollowByUid,
  onAddComment,
  onSharePost,
}: ReelsViewProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [muted, setMuted] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [feedMode, setFeedMode] = useState<'untuk-anda' | 'mengikuti'>('untuk-anda');

  const visibleReels =
    feedMode === 'mengikuti'
      ? reels.filter((r) => Boolean(currentUser.following?.[r.authorUid]) || r.authorUid === currentUser.uid)
      : reels;

  const reel = visibleReels[currentIdx % Math.max(visibleReels.length, 1)];

  if (!reel) {
    return (
      <div className="min-h-screen w-full bg-dark-surface text-dark-on-surface flex flex-col items-center justify-center p-6 text-center gap-4">
        <h1 className="font-display text-[40px] leading-none text-white">Reels</h1>
        <p className="text-[14px] text-dark-on-surface-variant max-w-sm">
          Belum ada video Reels yang diterbitkan. Rekam atau unggah video pertama Anda ke GitHub storage.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="rounded-full border border-dark-outline-variant px-5 py-2.5 text-[13px] font-semibold text-white"
          >
            Kembali
          </button>
          <button
            type="button"
            onClick={onStartCreateReel}
            className="rounded-full bg-light-secondary text-white px-5 py-2.5 text-[13px] font-semibold"
          >
            Buat Reels
          </button>
        </div>
        <MobileBottomNav
          activeRoute="reels"
          onNavigate={onNavigate}
          avatar={currentUser.avatar}
          handle={currentUser.handle}
          cinema
        />
      </div>
    );
  }

  const isLiked = Boolean(reel.likes?.[currentUser.uid]);
  const isReposted = Boolean(reel.reposts?.[currentUser.uid]);
  const isBookmarked = Boolean(reel.bookmarks?.[currentUser.uid]);
  const isFollowing = Boolean(currentUser.following?.[reel.authorUid]);
  const comments = commentsByPost[reel.id] || [];

  const handleNext = () => setCurrentIdx((i) => (i + 1) % visibleReels.length);
  const handlePrev = () => setCurrentIdx((i) => (i - 1 + visibleReels.length) % visibleReels.length);

  const submitComment = (e: FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(reel, commentText.trim());
    setCommentText('');
  };

  return (
    <div className="min-h-screen w-full bg-dark-surface text-dark-on-surface flex items-center justify-center relative overflow-hidden">
      <div className="relative w-full max-w-[430px] h-screen lg:h-[90vh] lg:rounded-2xl bg-dark-surface flex flex-col justify-between overflow-hidden lg:border lg:border-dark-outline-variant shadow-2xl">
        {reel.mediaAsset?.kind === 'video' ? (
          <video
            src={reel.mediaAsset.url}
            autoPlay
            loop
            muted={muted}
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <SafeImage
            src={reel.mediaAsset?.url}
            alt={reel.imageAlt || reel.caption}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-dark-surface/70 via-transparent to-dark-surface/90 pointer-events-none" />

        <header className="relative z-10 px-4 pt-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setFeedMode('untuk-anda');
                setCurrentIdx(0);
              }}
              className={`font-display text-[28px] leading-none ${
                feedMode === 'untuk-anda' ? 'text-white' : 'text-white/60'
              }`}
            >
              Reels
            </button>
            <button
              type="button"
              onClick={() => {
                setFeedMode('mengikuti');
                setCurrentIdx(0);
              }}
              className={`text-[13px] font-semibold ${
                feedMode === 'mengikuti'
                  ? 'text-white underline underline-offset-4'
                  : 'text-dark-on-surface-variant'
              }`}
            >
              Mengikuti
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Nyalakan suara' : 'Bisukan'}
              className="w-9 h-9 rounded-full bg-dark-surface/55 text-white flex items-center justify-center"
            >
              {muted ? <VolumeX className="w-[18px] h-[18px]" /> : <Volume2 className="w-[18px] h-[18px]" />}
            </button>
            <button
              type="button"
              onClick={onStartCreateReel}
              aria-label="Rekam Reels"
              className="w-10 h-10 rounded-full bg-dark-surface/55 text-white flex items-center justify-center"
            >
              <Camera className="w-5 h-5" />
            </button>
          </div>
        </header>

        <main className="relative z-10 px-4 pb-24 lg:pb-6 flex items-end justify-between gap-3">
          <div className="flex flex-col gap-3 max-w-[280px]">
            <div className="flex items-center gap-2.5">
              <SafeImage
                src={reel.authorAvatar}
                alt={reel.authorHandle}
                fallbackLabel={reel.authorHandle}
                isAvatar
                className="w-9 h-9 rounded-full object-cover border border-white shrink-0 text-[12px]"
              />
              <div className="flex items-center gap-1 min-w-0">
                <span className="font-semibold text-[14px] text-white truncate">
                  @{reel.authorHandle}
                </span>
                {reel.verified && (
                  <BadgeCheck className="w-4 h-4 text-dark-secondary shrink-0" />
                )}
              </div>
              {reel.authorUid !== currentUser.uid && (
                <button
                  type="button"
                  onClick={() => onToggleFollowByUid(reel.authorUid, reel.authorHandle)}
                  className={`rounded-full px-3 py-1 text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isFollowing
                      ? 'bg-white text-dark-surface'
                      : 'border border-white bg-dark-surface/75 text-white'
                  }`}
                >
                  {isFollowing ? 'Mengikuti' : 'Ikuti'}
                </button>
              )}
            </div>

            <p className="text-[14px] leading-[20px] text-white text-pretty">{reel.caption}</p>

            <div className="inline-flex items-center gap-2 rounded-full bg-dark-surface/65 px-3 py-1.5 w-fit max-w-full">
              <Music className="w-3.5 h-3.5 text-white shrink-0" />
              <span className="font-mono text-[11px] text-white truncate">
                {reel.audioLabel || `Audio Asli · @${reel.authorHandle}`}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={() => onToggleLike(reel)}
              className="flex flex-col items-center gap-1 text-white"
            >
              <Heart
                className={`w-7 h-7 transition-transform active:scale-90 ${
                  isLiked ? 'text-dark-secondary fill-current' : ''
                }`}
              />
              <span className="font-mono text-[11px] tabular-nums">
                {formatCountId(countKeys(reel.likes))}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCommentsOpen(true)}
              className="flex flex-col items-center gap-1 text-white"
            >
              <MessageCircle className="w-6 h-6" />
              <span className="font-mono text-[11px] tabular-nums">{comments.length}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleRepost(reel)}
              className={`flex flex-col items-center gap-1 ${
                isReposted ? 'text-emerald-400' : 'text-white'
              }`}
            >
              <Repeat2 className="w-6 h-6" />
              <span className="font-mono text-[11px] tabular-nums">
                {countKeys(reel.reposts)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSharePost(reel)}
              className="flex flex-col items-center gap-1 text-white"
            >
              <Send className="w-6 h-6" />
              <span className="font-mono text-[11px]">Bagikan</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleBookmark(reel)}
              aria-label="Simpan Reels"
              className="text-white"
            >
              <Bookmark className={`w-6 h-6 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          </div>
        </main>

        {commentsOpen && (
          <div className="absolute inset-x-0 bottom-0 z-40 h-[55%] bg-dark-surface-container-low border-t border-dark-outline-variant rounded-t-2xl flex flex-col">
            <div className="px-4 py-3 border-b border-dark-outline-variant flex items-center justify-between">
              <span className="font-semibold text-[14px]">Komentar ({comments.length})</span>
              <button
                type="button"
                onClick={() => setCommentsOpen(false)}
                aria-label="Tutup komentar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
              {comments.length === 0 ? (
                <p className="text-[13px] text-dark-on-surface-variant">
                  Belum ada komentar untuk Reels ini.
                </p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="flex items-start gap-2.5">
                    <SafeImage
                      src={c.authorAvatar}
                      alt={c.authorHandle}
                      fallbackLabel={c.authorHandle}
                      isAvatar
                      className="w-7 h-7 rounded-full object-cover shrink-0 text-[10px]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] leading-[19px]">
                        <span className="font-semibold mr-1.5">@{c.authorHandle}</span>
                        {c.text}
                      </p>
                      <span className="font-mono text-[10px] text-dark-on-surface-variant">
                        {formatRelativeTime(c.createdAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={submitComment}
              className="p-3 border-t border-dark-outline-variant flex items-center gap-2"
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Tambah komentar..."
                className="flex-1 rounded-full border border-dark-outline-variant bg-dark-surface px-4 py-2 text-[13px] text-white placeholder:text-dark-on-surface-variant focus:outline-none focus:border-white"
              />
              <button
                type="submit"
                className="rounded-full bg-dark-primary text-dark-on-primary px-4 py-2 text-[12px] font-semibold"
              >
                Kirim
              </button>
            </form>
          </div>
        )}

        {visibleReels.length > 1 && !commentsOpen && (
          <div className="hidden lg:flex fixed right-8 top-1/2 -translate-y-1/2 flex-col gap-3 z-20">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Reels sebelumnya"
              className="w-11 h-11 rounded-full border border-dark-outline-variant bg-dark-surface-container text-white flex items-center justify-center hover:bg-dark-surface-container-high"
            >
              <ChevronUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Reels berikutnya"
              className="w-11 h-11 rounded-full border border-dark-outline-variant bg-dark-surface-container text-white flex items-center justify-center hover:bg-dark-surface-container-high"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        )}

        <MobileBottomNav
          activeRoute="reels"
          onNavigate={onNavigate}
          avatar={currentUser.avatar}
          handle={currentUser.handle}
          cinema
        />
      </div>
    </div>
  );
}
