import { useState } from 'react';
import { X, Check, Trash2, Loader2 } from 'lucide-react';
import type { StoryHighlight, StorySlide } from '../types/mova';
import { SafeImage } from './SafeImage';

interface HighlightEditorModalProps {
  open: boolean;
  initialHighlight?: StoryHighlight | null;
  preselectedStoryId?: string | null;
  availableStories: StorySlide[];
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    title: string;
    storyIds: string[];
    coverUrl?: string;
  }) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function HighlightEditorModal({
  open,
  initialHighlight,
  preselectedStoryId,
  availableStories,
  onClose,
  onSave,
  onDelete,
}: HighlightEditorModalProps) {
  const [title, setTitle] = useState(initialHighlight?.title || '');
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialHighlight) return [...initialHighlight.storyIds];
    if (preselectedStoryId) return [preselectedStoryId];
    return [];
  });
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const toggle = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || selectedIds.length === 0 || saving) return;
    setSaving(true);
    try {
      const firstStory = availableStories.find((s) => s.id === selectedIds[0]);
      await onSave({
        id: initialHighlight?.id,
        title: title.trim().slice(0, 24),
        storyIds: selectedIds,
        coverUrl: firstStory?.mediaAsset?.url || initialHighlight?.coverUrl,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[85vh] rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
          <h3 className="font-display text-[26px] leading-none">
            {initialHighlight ? 'Edit Sorotan' : 'Buat Sorotan'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <input
            type="text"
            required
            maxLength={24}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul sorotan, misal: Liburan, Karya..."
            className="w-full px-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px] focus:outline-none"
          />

          <div className="space-y-2">
            <p className="text-[12px] font-semibold text-light-on-surface-variant">
              Pilih Story ({selectedIds.length} dipilih)
            </p>
            {availableStories.length === 0 ? (
              <p className="text-[12px] text-light-on-surface-variant py-6 text-center border border-dashed border-light-outline-variant rounded-xl">
                Belum ada Story atau arsip Story untuk ditambahkan.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {availableStories.map((s) => {
                  const chosen = selectedIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggle(s.id)}
                      className={`relative aspect-[9/14] rounded-xl overflow-hidden border-2 transition-all ${
                        chosen ? 'border-light-primary dark:border-dark-primary' : 'border-transparent'
                      }`}
                    >
                      {s.mediaAsset ? (
                        s.mediaAsset.kind === 'video' ? (
                          <video src={s.mediaAsset.url} muted playsInline className="w-full h-full object-cover" />
                        ) : (
                          <SafeImage src={s.mediaAsset.url} alt="" className="w-full h-full object-cover" />
                        )
                      ) : (
                        <div
                          style={{ background: s.backgroundStyle || '#1B1D1B' }}
                          className="w-full h-full flex items-center justify-center p-2 text-white text-[10px] text-center"
                        >
                          {s.caption || 'Story'}
                        </div>
                      )}
                      {chosen && (
                        <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-light-primary text-white flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-4 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
          {initialHighlight && onDelete ? (
            <button
              type="button"
              onClick={async () => {
                await onDelete(initialHighlight.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-red-500 text-[12px] font-semibold hover:bg-red-500/10"
            >
              <Trash2 className="w-4 h-4" /> Hapus
            </button>
          ) : (
            <div />
          )}
          <button
            type="submit"
            disabled={saving || !title.trim() || selectedIds.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Simpan
          </button>
        </div>
      </form>
    </div>
  );
}
