import { useState, useEffect, FormEvent } from 'react';
import { X, Music, Heart, Send, ChevronLeft, ChevronRight } from 'lucide-react';
import type { StorySlide } from '../../types/mova';
import { formatRelativeTime } from '../../data/movaData';
import { SafeImage } from '../SafeImage';

interface StoryViewerViewProps {
  currentUid: string;
  stories: StorySlide[];
  initialIndex: number;
  onVotePoll: (storyId: string, optionId: string) => void;
  onReply: (story: StorySlide, text: string) => void;
  onClose: () => void;
}

export function StoryViewerView({
  currentUid,
  stories,
  initialIndex,
  onVotePoll,
  onReply,
  onClose,
}: StoryViewerViewProps) {
  const [index, setIndex] = useState(Math.min(initialIndex, Math.max(stories.length - 1, 0)));
  const [progress, setProgress] = useState(0);
  const [liked, setLiked] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [paused, setPaused] = useState(false);

  const story = stories[index];

  useEffect(() => {
    setProgress(0);
    setLiked(false);
  }, [index]);

  useEffect(() => {
    if (paused || stories.length === 0) return;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          if (index < stories.length - 1) {
            setIndex((i) => i + 1);
          } else {
            return 100;
          }
          return 0;
        }
        return prev + 2;
      });
    }, 140);
    return () => window.clearInterval(timer);
  }, [paused, index, stories.length]);

  if (!story) {
    return (
      <div className="min-h-screen w-full bg-dark-surface text-dark-on-surface flex flex-col items-center justify-center p-6 gap-4 text-center">
        <p className="text-[15px]">Belum ada cerita aktif saat ini.</p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-dark-primary text-dark-on-primary px-5 py-2 text-[13px] font-semibold"
        >
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  const votesMap = story.poll?.votes || {};
  const userVote = votesMap[currentUid];
  const totalVotes = Object.keys(votesMap).length;

  const handleReplySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    onReply(story, replyText.trim());
    setReplyText('');
  };

  return (
    <div className="min-h-screen w-full bg-dark-surface text-dark-on-surface flex items-center justify-center relative">
      {stories.length > 1 && (
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          aria-label="Cerita sebelumnya"
          className="hidden lg:flex w-11 h-11 rounded-full border border-dark-outline-variant bg-dark-surface-container text-white items-center justify-center mr-6 disabled:opacity-30"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}

      <div
        className="relative w-full max-w-[410px] h-screen lg:h-[90vh] lg:rounded-2xl bg-dark-surface flex flex-col justify-between overflow-hidden lg:border lg:border-dark-outline-variant"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {story.mediaAsset.kind === 'video' ? (
          <video
            src={story.mediaAsset.url}
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <SafeImage
            src={story.mediaAsset.url}
            alt={story.caption || story.authorHandle}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-dark-surface/85 via-transparent to-dark-surface/85 pointer-events-none" />

        <header className="relative z-10 px-4 pt-3 flex flex-col gap-3">
          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(${stories.length}, minmax(0, 1fr))` }}
          >
            {stories.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Lihat cerita ${s.authorHandle}`}
                onClick={() => setIndex(idx)}
                className="h-1 rounded-full bg-white/35 overflow-hidden"
              >
                <div
                  className="h-full bg-white transition-all duration-150"
                  style={{
                    width: idx < index ? '100%' : idx === index ? `${progress}%` : '0%',
                  }}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 rounded-full bg-dark-surface/70 pr-3 pl-1 py-1 min-w-0">
              <SafeImage
                src={story.authorAvatar}
                alt={story.authorHandle}
                fallbackLabel={story.authorHandle}
                isAvatar
                className="w-9 h-9 rounded-full object-cover border border-white shrink-0 text-[12px]"
              />
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-[12px] text-white truncate">
                    @{story.authorHandle}
                  </span>
                  {story.isCloseFriends && (
                    <span className="rounded-full bg-success text-on-success px-2 py-0.5 font-mono text-[10px] whitespace-nowrap">
                      TEMAN DEKAT
                    </span>
                  )}
                </div>
                <span className="font-mono text-[10px] text-white/85 truncate">
                  {formatRelativeTime(story.createdAt).toUpperCase()}
                  {story.location ? ` · ${story.location.toUpperCase()}` : ''}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup cerita"
              className="w-9 h-9 rounded-full bg-dark-surface/65 text-white flex items-center justify-center shrink-0 hover:bg-dark-surface"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        <main className="relative z-10 px-6 my-auto flex flex-col items-center gap-3">
          {story.poll && (
            <div className="w-full rounded-lg bg-light-surface-container-lowest/95 border border-light-outline-variant p-4 flex flex-col gap-3 text-light-on-surface shadow-lg">
              <span className="font-semibold text-[15px] text-center">{story.poll.question}</span>
              <div className="flex flex-col gap-2">
                {story.poll.options.map((opt) => {
                  const optVotes = Object.values(votesMap).filter((v) => v === opt.id).length;
                  const pct = totalVotes > 0 ? Math.round((optVotes / totalVotes) * 100) : 0;
                  const selected = userVote === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onVotePoll(story.id, opt.id)}
                      className={`relative overflow-hidden w-full rounded-md border px-3 py-2.5 flex items-center justify-between transition-colors ${
                        selected
                          ? 'border-light-secondary bg-light-secondary-container'
                          : 'border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container'
                      }`}
                    >
                      <span
                        className="absolute inset-y-0 left-0 bg-light-primary/10 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                      <span className="relative z-10 font-semibold text-[12px]">{opt.label}</span>
                      <span className="relative z-10 font-mono text-[12px] text-light-secondary tabular-nums">
                        {pct}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {story.caption && (
            <p className="rounded-lg bg-dark-surface/65 px-4 py-2 text-[14px] text-white text-center">
              {story.caption}
            </p>
          )}

          {story.audioLabel && (
            <div className="inline-flex items-center gap-2 rounded-full bg-dark-surface/75 px-3 py-1.5">
              <Music className="w-3.5 h-3.5 text-white" />
              <span className="font-mono text-[11px] text-white">{story.audioLabel}</span>
            </div>
          )}
        </main>

        <footer className="relative z-10 px-4 pb-5">
          <form onSubmit={handleReplySubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
              placeholder={`Kirim balasan ke @${story.authorHandle}...`}
              className="flex-1 rounded-full border border-white/40 bg-dark-surface/75 px-4 py-2.5 text-[14px] text-white placeholder:text-white/70 focus:outline-none focus:border-white"
            />
            <button
              type="button"
              onClick={() => setLiked((v) => !v)}
              aria-label="Suka cerita"
              className="w-10 h-10 rounded-full bg-dark-surface/75 flex items-center justify-center shrink-0"
            >
              <Heart
                className={`w-5 h-5 ${liked ? 'text-dark-secondary fill-current' : 'text-white'}`}
              />
            </button>
            <button
              type="submit"
              aria-label="Kirim balasan"
              className="w-10 h-10 rounded-full bg-dark-surface/75 text-white flex items-center justify-center shrink-0"
            >
              <Send className="w-[18px] h-[18px]" />
            </button>
          </form>
        </footer>
      </div>

      {stories.length > 1 && (
        <button
          type="button"
          disabled={index === stories.length - 1}
          onClick={() => setIndex((i) => Math.min(stories.length - 1, i + 1))}
          aria-label="Cerita berikutnya"
          className="hidden lg:flex w-11 h-11 rounded-full border border-dark-outline-variant bg-dark-surface-container text-white items-center justify-center ml-6 disabled:opacity-30"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
