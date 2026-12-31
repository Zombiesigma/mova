import { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, Plus, Trash2, Sparkles } from 'lucide-react';
import type { StorySlide } from '../../types/mova';
import { SafeImage } from '../SafeImage';

interface StoryArchiveViewProps {
  archivedStories: StorySlide[];
  onBack: () => void;
  onOpenStory: (story: StorySlide) => void;
  onCreateHighlightFromStory: (story: StorySlide) => void;
  onDeleteStory: (story: StorySlide) => Promise<void>;
  onCreateNewStory: () => void;
}

export function StoryArchiveView({
  archivedStories,
  onBack,
  onOpenStory,
  onCreateHighlightFromStory,
  onDeleteStory,
  onCreateNewStory,
}: StoryArchiveViewProps) {
  const [monthFilter, setMonthFilter] = useState('all');

  const months = useMemo(() => {
    const set = new Map<string, string>();
    archivedStories.forEach((s) => {
      const d = new Date(s.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      set.set(key, d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }));
    });
    return Array.from(set.entries());
  }, [archivedStories]);

  const filtered = useMemo(() => {
    return archivedStories
      .filter((s) => {
        if (monthFilter === 'all') return true;
        const d = new Date(s.createdAt);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        return key === monthFilter;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [archivedStories, monthFilter]);

  return (
    <section className="flex-1 min-w-0 max-w-4xl mx-auto w-full pb-24 lg:pb-12">
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-[30px] leading-none">Arsip Story</h1>
            <p className="text-[12px] text-light-on-surface-variant mt-0.5">
              {archivedStories.length} momen tersimpan
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCreateNewStory}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[12px] font-semibold"
        >
          <Plus className="w-4 h-4" /> Story Baru
        </button>
      </header>

      <div className="p-gutter-lg space-y-5">
        {months.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <Calendar className="w-4 h-4 text-light-on-surface-variant shrink-0" />
            <button
              type="button"
              onClick={() => setMonthFilter('all')}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap ${
                monthFilter === 'all'
                  ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'border border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              Semua Waktu
            </button>
            {months.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMonthFilter(key)}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap ${
                  monthFilter === key
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                    : 'border border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-14 text-center space-y-2">
            <p className="text-[15px] font-semibold">Belum ada arsip Story</p>
            <p className="text-[13px] text-light-on-surface-variant">
              Story Anda yang telah berakhir setelah 24 jam akan tersimpan di sini secara pribadi.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {filtered.map((s) => {
              const dateObj = new Date(s.createdAt);
              return (
                <div
                  key={s.id}
                  className="group relative aspect-[9/14] rounded-2xl overflow-hidden bg-neutral-900 border border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <button
                    type="button"
                    onClick={() => onOpenStory(s)}
                    className="w-full h-full block"
                  >
                    {s.mediaAsset ? (
                      s.mediaAsset.kind === 'video' ? (
                        <video src={s.mediaAsset.url} muted playsInline className="w-full h-full object-cover" />
                      ) : (
                        <SafeImage src={s.mediaAsset.url} alt={s.caption || 'Arsip Story'} className="w-full h-full object-cover" />
                      )
                    ) : (
                      <div
                        style={{ background: s.backgroundStyle || '#1B1D1B' }}
                        className="w-full h-full flex items-center justify-center p-3 text-white text-center text-[13px] font-semibold"
                      >
                        {s.caption || 'Story'}
                      </div>
                    )}
                  </button>

                  <div className="absolute top-2 left-2 rounded-lg bg-black/65 text-white px-2 py-1 text-center leading-tight pointer-events-none">
                    <span className="block text-[13px] font-bold tabular-nums">
                      {dateObj.getDate()}
                    </span>
                    <span className="block text-[9px] uppercase">
                      {dateObj.toLocaleDateString('id-ID', { month: 'short' })}
                    </span>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => onCreateHighlightFromStory(s)}
                      title="Tambahkan ke Sorotan"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur text-white text-[10px] font-semibold hover:bg-white/30"
                    >
                      <Sparkles className="w-3 h-3" /> Sorotan
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteStory(s)}
                      aria-label="Hapus arsip Story"
                      className="w-7 h-7 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
