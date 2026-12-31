import { useState } from 'react';
import {
  MapPin,
  Link2,
  Music2,
  AtSign,
  Timer,
  Send,
  Check,
  X,
} from 'lucide-react';
import type { StoryDrawingStroke, StoryOverlay } from '../types/mova';

interface StoryOverlayCanvasProps {
  overlays?: StoryOverlay[];
  drawings?: StoryDrawingStroke[];
  interactive?: boolean;
  /** Used by editor for drag/select */
  selectedId?: string | null;
  onSelectOverlay?: (id: string) => void;
  onMoveOverlay?: (id: string, xPct: number, yPct: number) => void;
  /** Interactive viewer callbacks */
  pollVotesByOverlay?: Record<string, Record<string, string>>;
  quizVotesByOverlay?: Record<string, Record<string, string>>;
  sliderAvgByOverlay?: Record<string, { avg: number; count: number; mine?: number }>;
  countdownSubsByOverlay?: Record<string, boolean>;
  currentUid?: string;
  onVotePoll?: (overlay: StoryOverlay, optionId: string) => void;
  onSubmitQuestion?: (overlay: StoryOverlay, text: string) => void;
  onAnswerQuiz?: (overlay: StoryOverlay, optionId: string) => void;
  onSubmitSlider?: (overlay: StoryOverlay, value: number) => void;
  onToggleCountdownSub?: (overlay: StoryOverlay) => void;
  onMentionClick?: (handle: string) => void;
  onPauseChange?: (paused: boolean) => void;
}

const FONT_CLASS: Record<string, string> = {
  sans: 'font-sans',
  serif: 'font-display',
  mono: 'font-mono',
};

function formatCountdown(targetAt?: number): string {
  if (!targetAt) return 'Segera';
  const diff = targetAt - Date.now();
  if (diff <= 0) return 'Berlangsung';
  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / (1000 * 60)) % 60);
  if (d > 0) return `${d}h ${h}j ${m}m`;
  return `${h}j ${m}m`;
}

export function StoryOverlayCanvas({
  overlays = [],
  drawings = [],
  interactive = false,
  selectedId,
  onSelectOverlay,
  onMoveOverlay,
  pollVotesByOverlay = {},
  quizVotesByOverlay = {},
  sliderAvgByOverlay = {},
  countdownSubsByOverlay = {},
  currentUid = '',
  onVotePoll,
  onSubmitQuestion,
  onAnswerQuiz,
  onSubmitSlider,
  onToggleCountdownSub,
  onMentionClick,
  onPauseChange,
}: StoryOverlayCanvasProps) {
  const [questionDrafts, setQuestionDrafts] = useState<Record<string, string>>({});
  const [questionSent, setQuestionSent] = useState<Record<string, boolean>>({});
  const [sliderDrafts, setSliderDrafts] = useState<Record<string, number>>({});

  const sortedOverlays = [...overlays].sort((a, b) => (a.layer || 0) - (b.layer || 0));

  const handlePointerDown = (e: React.PointerEvent, ov: StoryOverlay) => {
    if (!onMoveOverlay) return;
    e.stopPropagation();
    onSelectOverlay?.(ov.id);
    const parent = (e.currentTarget as HTMLElement).parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = ov.xPct;
    const origY = ov.yPct;

    const onMove = (ev: PointerEvent) => {
      const dxPct = ((ev.clientX - startX) / rect.width) * 100;
      const dyPct = ((ev.clientY - startY) / rect.height) * 100;
      const nextX = Math.max(4, Math.min(96, origX + dxPct));
      const nextY = Math.max(6, Math.min(94, origY + dyPct));
      onMoveOverlay(ov.id, nextX, nextY);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
      {/* Freehand SVG drawing layer */}
      {drawings.length > 0 && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          {drawings.map((stroke) => {
            if (stroke.points.length < 2) return null;
            const d = stroke.points
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
              .join(' ');
            return (
              <path
                key={stroke.id}
                d={d}
                fill="none"
                stroke={stroke.mode === 'eraser' ? 'rgba(0,0,0,0.01)' : stroke.color}
                strokeWidth={stroke.width}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}
        </svg>
      )}

      {/* Overlays & Interactive Stickers */}
      {sortedOverlays.map((ov) => {
        const isSelected = selectedId === ov.id;
        const transformStyle: React.CSSProperties = {
          left: `${ov.xPct}%`,
          top: `${ov.yPct}%`,
          transform: `translate(-50%, -50%) scale(${ov.scale || 1}) rotate(${ov.rotation || 0}deg)`,
          zIndex: 20 + (ov.layer || 0),
        };

        const wrapperCls = `absolute ${
          onMoveOverlay || interactive ? 'pointer-events-auto' : 'pointer-events-none'
        } ${isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-black/40 rounded-xl' : ''} ${
          onMoveOverlay ? 'cursor-move touch-none' : ''
        }`;

        if (ov.type === 'text') {
          return (
            <div
              key={ov.id}
              style={transformStyle}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              className={`${wrapperCls} max-w-[82%] px-3 py-1.5 rounded-xl`}
            >
              <div
                style={{
                  color: ov.textColor || '#FFFFFF',
                  backgroundColor: ov.bgColor || 'transparent',
                  fontSize: `${ov.fontSize || 24}px`,
                  textAlign: ov.textAlign || 'center',
                }}
                className={`${FONT_CLASS[ov.fontFamily || 'sans']} font-bold leading-snug whitespace-pre-wrap break-words rounded-lg px-2 py-0.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]`}
              >
                {ov.text || 'Teks'}
              </div>
            </div>
          );
        }

        if (ov.type === 'emoji') {
          return (
            <div
              key={ov.id}
              style={{ ...transformStyle, fontSize: `${ov.fontSize || 44}px` }}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              className={`${wrapperCls} leading-none drop-shadow-lg select-none`}
            >
              {ov.text || '✨'}
            </div>
          );
        }

        if (ov.type === 'mention') {
          const handle = (ov.handle || '').replace(/^@+/, '');
          return (
            <button
              key={ov.id}
              type="button"
              style={transformStyle}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              onClick={(e) => {
                if (interactive && onMentionClick) {
                  e.stopPropagation();
                  onMentionClick(handle);
                }
              }}
              className={`${wrapperCls} inline-flex items-center gap-1 rounded-full bg-white text-[#1B1D1B] px-3.5 py-1.5 text-[14px] font-bold shadow-lg`}
            >
              <AtSign className="w-3.5 h-3.5 text-light-secondary" />
              <span>{handle || 'teman'}</span>
            </button>
          );
        }

        if (ov.type === 'location') {
          return (
            <div
              key={ov.id}
              style={transformStyle}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              className={`${wrapperCls} inline-flex items-center gap-1.5 rounded-full bg-black/65 backdrop-blur text-white border border-white/25 px-3.5 py-1.5 text-[13px] font-semibold shadow-lg`}
            >
              <MapPin className="w-3.5 h-3.5 text-dark-primary" />
              <span>{ov.locationName || 'Lokasi'}</span>
            </div>
          );
        }

        if (ov.type === 'link') {
          const safeUrl =
            ov.url && /^https?:\/\//i.test(ov.url)
              ? ov.url
              : ov.url
                ? `https://${ov.url}`
                : '#';
          return (
            <a
              key={ov.id}
              href={interactive ? safeUrl : undefined}
              target={interactive ? '_blank' : undefined}
              rel={interactive ? 'noopener noreferrer' : undefined}
              style={transformStyle}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              onClick={(e) => {
                e.stopPropagation();
                if (!interactive) e.preventDefault();
              }}
              className={`${wrapperCls} inline-flex items-center gap-1.5 rounded-full bg-white text-light-primary px-3.5 py-1.5 text-[13px] font-bold shadow-lg max-w-[80%] truncate`}
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{ov.linkLabel || ov.url || 'Tautan'}</span>
            </a>
          );
        }

        if (ov.type === 'music') {
          return (
            <div
              key={ov.id}
              style={transformStyle}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              className={`${wrapperCls} inline-flex items-center gap-2 rounded-2xl bg-black/70 backdrop-blur border border-white/20 text-white px-3.5 py-2 shadow-lg max-w-[80%]`}
            >
              <span className="w-7 h-7 rounded-lg bg-light-secondary flex items-center justify-center shrink-0">
                <Music2 className="w-4 h-4 text-white" />
              </span>
              <div className="min-w-0 text-left">
                <p className="text-[12px] font-bold truncate leading-tight">
                  {ov.musicTitle || 'Audio MOVA'}
                </p>
                {ov.musicArtist && (
                  <p className="text-[10px] text-white/75 truncate leading-tight">
                    {ov.musicArtist}
                  </p>
                )}
              </div>
            </div>
          );
        }

        if (ov.type === 'poll') {
          const votes = pollVotesByOverlay[ov.id] || {};
          const voteValues = Object.values(votes);
          const total = voteValues.length;
          const myChoice = votes[currentUid];
          const options = ov.pollOptions || [];

          return (
            <div
              key={ov.id}
              style={transformStyle}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              onClick={(e) => e.stopPropagation()}
              data-story-interactive="true"
              className={`${wrapperCls} w-[250px] rounded-2xl bg-white text-[#1B1D1B] shadow-2xl overflow-hidden border border-black/10`}
            >
              <div className="bg-[#1B1D1B] text-white px-3.5 py-2.5 text-[13px] font-bold text-center">
                {ov.pollQuestion || 'Polling'}
              </div>
              <div className="p-2.5 space-y-2">
                {options.map((opt) => {
                  const count = voteValues.filter((v) => v === opt.id).length;
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  const chosen = myChoice === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (interactive && onVotePoll) onVotePoll(ov, opt.id);
                      }}
                      className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-[12px] font-semibold text-left transition-colors ${
                        chosen ? 'border-light-primary text-light-primary' : 'border-black/15 text-[#1B1D1B]'
                      }`}
                    >
                      {Boolean(myChoice) && (
                        <span
                          style={{ width: `${pct}%` }}
                          className={`absolute inset-y-0 left-0 transition-all ${
                            chosen ? 'bg-light-primary/20' : 'bg-black/10'
                          }`}
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-between gap-2">
                        <span className="truncate">{opt.label}</span>
                        {Boolean(myChoice) && <span className="font-mono text-[11px]">{pct}%</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }

        if (ov.type === 'question') {
          const val = questionDrafts[ov.id] || '';
          const sent = Boolean(questionSent[ov.id]);
          return (
            <div
              key={ov.id}
              style={transformStyle}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              onClick={(e) => e.stopPropagation()}
              data-story-interactive="true"
              className={`${wrapperCls} w-[250px] rounded-2xl bg-white text-[#1B1D1B] shadow-2xl p-3.5 space-y-2.5 border border-black/10`}
            >
              <p className="text-[13px] font-bold text-center">
                {ov.questionPrompt || 'Tanyakan sesuatu...'}
              </p>
              {sent ? (
                <p className="text-[12px] text-center text-emerald-700 font-semibold py-1.5 inline-flex w-full justify-center items-center gap-1">
                  <Check className="w-4 h-4" /> Jawaban terkirim
                </p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const clean = val.trim();
                    if (!clean || !interactive || !onSubmitQuestion) return;
                    onSubmitQuestion(ov, clean);
                    setQuestionDrafts((p) => ({ ...p, [ov.id]: '' }));
                    setQuestionSent((p) => ({ ...p, [ov.id]: true }));
                    onPauseChange?.(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={val}
                    disabled={!interactive}
                    onFocus={() => onPauseChange?.(true)}
                    onBlur={() => onPauseChange?.(false)}
                    onChange={(e) =>
                      setQuestionDrafts((p) => ({ ...p, [ov.id]: e.target.value }))
                    }
                    placeholder="Ketik jawaban..."
                    className="flex-1 min-w-0 rounded-full bg-neutral-100 px-3 py-1.5 text-[12px] text-[#1B1D1B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!interactive || !val.trim()}
                    aria-label="Kirim jawaban"
                    className="w-7 h-7 rounded-full bg-light-primary text-white flex items-center justify-center shrink-0 disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          );
        }

        if (ov.type === 'quiz') {
          const votes = quizVotesByOverlay[ov.id] || {};
          const myChoice = votes[currentUid];
          const options = ov.quizOptions || [];

          return (
            <div
              key={ov.id}
              style={transformStyle}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              onClick={(e) => e.stopPropagation()}
              data-story-interactive="true"
              className={`${wrapperCls} w-[250px] rounded-2xl bg-white text-[#1B1D1B] shadow-2xl overflow-hidden border border-black/10`}
            >
              <div className="bg-light-secondary text-white px-3.5 py-2.5 text-[13px] font-bold text-center">
                {ov.quizQuestion || 'Kuis'}
              </div>
              <div className="p-2.5 space-y-1.5">
                {options.map((opt) => {
                  const isCorrect = opt.id === ov.quizCorrectId;
                  const isChosen = myChoice === opt.id;
                  const revealed = Boolean(myChoice);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (interactive && onAnswerQuiz && !myChoice) onAnswerQuiz(ov, opt.id);
                      }}
                      className={`w-full rounded-xl border px-3 py-1.5 text-[12px] font-semibold flex items-center justify-between gap-2 transition-colors ${
                        revealed && isCorrect
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : revealed && isChosen && !isCorrect
                            ? 'bg-red-600 border-red-600 text-white'
                            : 'border-black/15 text-[#1B1D1B] hover:bg-neutral-100'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {revealed && isCorrect && <Check className="w-3.5 h-3.5 shrink-0" />}
                      {revealed && isChosen && !isCorrect && <X className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }

        if (ov.type === 'slider') {
          const stat = sliderAvgByOverlay[ov.id];
          const val = sliderDrafts[ov.id] ?? stat?.mine ?? 50;
          return (
            <div
              key={ov.id}
              style={transformStyle}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              onClick={(e) => e.stopPropagation()}
              data-story-interactive="true"
              className={`${wrapperCls} w-[240px] rounded-2xl bg-white text-[#1B1D1B] shadow-2xl p-3.5 space-y-2 border border-black/10`}
            >
              <p className="text-[12px] font-bold text-center">
                {ov.sliderPrompt || 'Seberapa suka?'}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-[20px]">{ov.sliderEmoji || '🔥'}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={val}
                  disabled={!interactive}
                  onMouseDown={() => onPauseChange?.(true)}
                  onTouchStart={() => onPauseChange?.(true)}
                  onChange={(e) =>
                    setSliderDrafts((p) => ({ ...p, [ov.id]: Number(e.target.value) }))
                  }
                  onMouseUp={() => {
                    onPauseChange?.(false);
                    if (interactive && onSubmitSlider) onSubmitSlider(ov, val);
                  }}
                  onTouchEnd={() => {
                    onPauseChange?.(false);
                    if (interactive && onSubmitSlider) onSubmitSlider(ov, val);
                  }}
                  className="flex-1 accent-[#B22A1A]"
                />
              </div>
              {stat && stat.count > 0 && (
                <p className="font-mono text-[10px] text-neutral-600 text-center">
                  Rata-rata {Math.round(stat.avg)}% · {stat.count} respons
                </p>
              )}
            </div>
          );
        }

        if (ov.type === 'countdown') {
          const subbed = Boolean(countdownSubsByOverlay[ov.id]);
          return (
            <button
              key={ov.id}
              type="button"
              style={transformStyle}
              onPointerDown={(e) => handlePointerDown(e, ov)}
              onClick={(e) => {
                e.stopPropagation();
                if (interactive && onToggleCountdownSub) onToggleCountdownSub(ov);
              }}
              data-story-interactive="true"
              className={`${wrapperCls} w-[230px] rounded-2xl bg-[#1B1D1B] text-white shadow-2xl p-3.5 text-center space-y-1.5 border border-white/15`}
            >
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase text-white/75">
                <Timer className="w-3.5 h-3.5 text-dark-primary" />
                <span>{ov.countdownTitle || 'Hitung Mundur'}</span>
              </div>
              <p className="font-mono text-[20px] font-bold tabular-nums">
                {formatCountdown(ov.countdownTargetAt)}
              </p>
              {interactive && (
                <p className="text-[11px] font-semibold text-dark-primary">
                  {subbed ? 'Pengingat aktif' : 'Ingatkan saya'}
                </p>
              )}
            </button>
          );
        }

        return null;
      })}
    </div>
  );
}
