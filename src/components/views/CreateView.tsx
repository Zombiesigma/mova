import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Upload,
  X,
  Loader2,
  BookmarkCheck,
  MapPin,
  Music2,
  Users,
  Plus,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { CreateFormat, DraftItem, MediaAssetRef } from '../../types/mova';
import { uploadMedia } from '../../lib/mediaService';
import { formatFileSize } from '../../data/movaData';

interface LocalMediaItem {
  id: string;
  file: File;
  url: string;
  isVideo: boolean;
}

interface CreateViewProps {
  drafts: DraftItem[];
  onPublish: (payload: {
    format: CreateFormat;
    caption: string;
    location: string;
    audience: string;
    audioLabel?: string;
    allowComments: boolean;
    taggedUsers?: string[];
    mediaAsset?: MediaAssetRef;
    mediaAssets?: MediaAssetRef[];
  }) => Promise<void>;
  onSaveDraft: (draft: Omit<DraftItem, 'id' | 'savedAt'>) => Promise<void>;
  onDeleteDraft: (draftId: string) => Promise<void>;
  onOpenStoryEditor: () => void;
  onCancel: () => void;
  onToast: (msg: string) => void;
}

export function CreateView({
  drafts,
  onPublish,
  onSaveDraft,
  onDeleteDraft,
  onOpenStoryEditor,
  onCancel,
  onToast,
}: CreateViewProps) {
  const [format, setFormat] = useState<CreateFormat>('post');
  const [step, setStep] = useState<1 | 2>(1);
  const [mediaItems, setMediaItems] = useState<LocalMediaItem[]>([]);
  const [previewIdx, setPreviewIdx] = useState(0);

  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [audience, setAudience] = useState('Publik');
  const [audioLabel, setAudioLabel] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [allowComments, setAllowComments] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      mediaItems.forEach((m) => URL.revokeObjectURL(m.url));
    };
  }, []);

  const handleFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const valid = files.filter((f) =>
      format === 'reels'
        ? f.type.startsWith('video/')
        : f.type.startsWith('image/') || f.type.startsWith('video/')
    );
    if (valid.length === 0) {
      setUploadError(
        format === 'reels'
          ? 'Pilih file video untuk Reels.'
          : 'Format file tidak didukung. Pilih foto atau video.'
      );
      return;
    }

    setUploadError(null);
    const additions: LocalMediaItem[] = valid.map((file) => ({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      file,
      url: URL.createObjectURL(file),
      isVideo: file.type.startsWith('video/'),
    }));

    setMediaItems((prev) => (format === 'reels' ? additions.slice(0, 1) : [...prev, ...additions].slice(0, 10)));
    setStep(2);
  };

  const removeMedia = (id: string) => {
    setMediaItems((prev) => {
      const target = prev.find((m) => m.id === id);
      if (target) URL.revokeObjectURL(target.url);
      const next = prev.filter((m) => m.id !== id);
      if (previewIdx >= next.length) setPreviewIdx(Math.max(0, next.length - 1));
      return next;
    });
  };

  const moveMedia = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= mediaItems.length) return;
    const copy = [...mediaItems];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setMediaItems(copy);
    setPreviewIdx(target);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (format === 'reels' && mediaItems.length === 0) {
      setUploadError('Pilih video terlebih dahulu untuk menerbitkan Reels.');
      return;
    }
    if (format === 'post' && mediaItems.length === 0 && !caption.trim()) {
      setUploadError('Tulis caption atau tambahkan media untuk postingan.');
      return;
    }

    setSubmitting(true);
    setProgress(mediaItems.length > 0 ? 3 : 60);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const uploaded: MediaAssetRef[] = [];
      const folder = format === 'reels' ? 'reels' : 'posts';

      for (let i = 0; i < mediaItems.length; i++) {
        const item = mediaItems[i];
        const basePct = (i / mediaItems.length) * 90;
        const share = 90 / mediaItems.length;
        const asset = await uploadMedia(item.file, folder, item.file.name, {
          signal: controller.signal,
          onProgress: (p) => setProgress(Math.round(basePct + (p / 100) * share)),
        });
        uploaded.push(asset);
      }

      const taggedUsers = tagInput
        .split(/[,\s]+/)
        .map((t) => t.replace(/^@+/, '').trim())
        .filter(Boolean);

      await onPublish({
        format,
        caption: caption.trim(),
        location: location.trim(),
        audience,
        audioLabel: audioLabel.trim() || undefined,
        allowComments,
        taggedUsers: taggedUsers.length ? taggedUsers : undefined,
        mediaAsset: uploaded[0],
        mediaAssets: uploaded.length > 0 ? uploaded : undefined,
      });

      mediaItems.forEach((m) => URL.revokeObjectURL(m.url));
      setMediaItems([]);
      setCaption('');
      setLocation('');
      setAudioLabel('');
      setTagInput('');
      setProgress(100);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        onToast('Unggahan dibatalkan.');
      } else {
        const msg = err instanceof Error ? err.message : 'Gagal menerbitkan konten.';
        setUploadError(msg);
      }
    } finally {
      setSubmitting(false);
      abortRef.current = null;
    }
  };

  const handleSaveAsDraft = async () => {
    if (!caption.trim()) {
      onToast('Tulis caption sebelum menyimpan draf.');
      return;
    }
    await onSaveDraft({ format, caption: caption.trim(), location, audience });
    onToast('Draf berhasil disimpan.');
  };

  const activeMedia = mediaItems[previewIdx] || null;

  return (
    <section className="flex-1 min-w-0 max-w-2xl mx-auto w-full pb-28 lg:pb-12">
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (step === 2 ? setStep(1) : onCancel())}
            aria-label="Kembali"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-[30px] leading-none text-light-on-surface dark:text-dark-on-surface">
              Buat {format === 'reels' ? 'Reels' : 'Postingan'}
            </h1>
            <p className="text-[12px] text-light-on-surface-variant mt-0.5">
              Langkah {step} dari 2 · {step === 1 ? 'Pilih Media' : 'Detail & Bagikan'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleSaveAsDraft()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[12px] font-semibold hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
        >
          <BookmarkCheck className="w-3.5 h-3.5" />
          Draf
        </button>
      </header>

      <form onSubmit={handleSubmit} className="p-gutter-lg space-y-6">
        {/* Format switcher */}
        <div className="grid grid-cols-3 gap-2 p-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container">
          <button
            type="button"
            onClick={() => {
              setFormat('post');
              setUploadError(null);
            }}
            className={`py-2 rounded-full text-[13px] font-semibold transition-colors ${
              format === 'post'
                ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant'
            }`}
          >
            Postingan
          </button>
          <button
            type="button"
            onClick={onOpenStoryEditor}
            className="py-2 rounded-full text-[13px] font-semibold text-light-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface inline-flex items-center justify-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" /> Story
          </button>
          <button
            type="button"
            onClick={() => {
              setFormat('reels');
              setMediaItems((prev) => prev.filter((m) => m.isVideo).slice(0, 1));
              setUploadError(null);
            }}
            className={`py-2 rounded-full text-[13px] font-semibold transition-colors ${
              format === 'reels'
                ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant'
            }`}
          >
            Reels
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={format === 'reels' ? 'video/*' : 'image/*,video/*'}
          multiple={format === 'post'}
          className="hidden"
          onChange={handleFilesChange}
        />

        {step === 1 && (
          <div className="space-y-5">
            {activeMedia ? (
              <div className="space-y-3">
                <div className="relative rounded-2xl overflow-hidden bg-neutral-950 border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center max-h-[460px]">
                  {activeMedia.isVideo ? (
                    <video
                      src={activeMedia.url}
                      controls
                      playsInline
                      className="w-full max-h-[460px] object-contain"
                    />
                  ) : (
                    <img
                      src={activeMedia.url}
                      alt="Pratinjau"
                      className="w-full max-h-[460px] object-contain"
                    />
                  )}
                  <div className="absolute top-3 right-3 flex items-center gap-2">
                    <span className="rounded-full bg-black/70 text-white px-2.5 py-1 font-mono text-[10px]">
                      {formatFileSize(activeMedia.file.size)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeMedia(activeMedia.id)}
                      aria-label="Hapus media"
                      className="w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {format === 'post' && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {mediaItems.map((m, idx) => (
                      <div key={m.id} className="relative shrink-0 group">
                        <button
                          type="button"
                          onClick={() => setPreviewIdx(idx)}
                          className={`w-16 h-16 rounded-xl overflow-hidden border-2 ${
                            idx === previewIdx
                              ? 'border-light-primary dark:border-dark-primary'
                              : 'border-transparent opacity-70'
                          }`}
                        >
                          {m.isVideo ? (
                            <video src={m.url} muted className="w-full h-full object-cover" />
                          ) : (
                            <img src={m.url} alt="" className="w-full h-full object-cover" />
                          )}
                        </button>
                        <div className="flex justify-center gap-1 mt-1">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => moveMedia(idx, -1)}
                              className="text-[10px] px-1.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container"
                            >
                              ←
                            </button>
                          )}
                          {idx < mediaItems.length - 1 && (
                            <button
                              type="button"
                              onClick={() => moveMedia(idx, 1)}
                              className="text-[10px] px-1.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container"
                            >
                              →
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {mediaItems.length < 10 && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-16 h-16 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0 hover:border-light-primary"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-3xl border-2 border-dashed border-light-outline-variant dark:border-dark-outline-variant py-16 px-6 flex flex-col items-center justify-center gap-3 text-center hover:border-light-primary dark:hover:border-dark-primary transition-colors bg-light-surface-container-lowest dark:bg-dark-surface-container-low"
              >
                <div className="w-14 h-14 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center">
                  <Upload className="w-6 h-6 text-light-on-surface-variant" />
                </div>
                <p className="text-[15px] font-semibold">
                  {format === 'reels' ? 'Pilih Video Reels' : 'Pilih Foto atau Video'}
                </p>
                <p className="text-[12px] text-light-on-surface-variant max-w-xs">
                  {format === 'reels'
                    ? 'Rasios asli tetap terjaga tanpa terpotong. Maksimal 50 MB.'
                    : 'Anda dapat memilih hingga 10 foto/video sekaligus. Rasio asli tetap dipertahankan.'}
                </p>
              </button>
            )}

            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full py-3.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[14px] font-semibold inline-flex items-center justify-center gap-2"
            >
              <span>{mediaItems.length > 0 ? 'Lanjutkan' : 'Tulis Postingan Teks'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            {/* Compact media strip */}
            {mediaItems.length > 0 && (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {mediaItems.map((m) => (
                  <div
                    key={m.id}
                    className="relative w-20 h-20 rounded-xl overflow-hidden bg-black shrink-0 border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    {m.isVideo ? (
                      <video src={m.url} muted className="w-full h-full object-cover" />
                    ) : (
                      <img src={m.url} alt="" className="w-full h-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => removeMedia(m.id)}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {format === 'post' && mediaItems.length < 10 && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-20 h-20 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[12px] font-semibold text-light-on-surface-variant">
                Caption
              </label>
              <textarea
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Ceritakan kisah di balik karya Anda..."
                className="w-full rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-4 py-3 text-[14px] focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-light-on-surface-variant">
                  <MapPin className="w-3.5 h-3.5" /> Lokasi
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Misal: Bandung"
                  className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[13px] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-light-on-surface-variant">
                  <Tag className="w-3.5 h-3.5" /> Tandai Akun
                </label>
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="@teman1, @teman2"
                  className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[13px] focus:outline-none"
                />
              </div>
            </div>

            {format === 'reels' && (
              <div className="space-y-1">
                <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-light-on-surface-variant">
                  <Music2 className="w-3.5 h-3.5" /> Label Audio
                </label>
                <input
                  type="text"
                  value={audioLabel}
                  onChange={(e) => setAudioLabel(e.target.value)}
                  placeholder="Audio asli atau judul lagu..."
                  className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[13px] focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant px-4 py-3 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
              <div className="flex items-center gap-2 text-[13px]">
                <Users className="w-4 h-4 text-light-on-surface-variant" />
                <span>Visibilitas:</span>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  className="bg-transparent font-semibold focus:outline-none"
                >
                  <option value="Publik">Publik</option>
                  <option value="Pengikut">Pengikut</option>
                  <option value="Teman Dekat">Teman Dekat</option>
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowComments}
                  onChange={(e) => setAllowComments(e.target.checked)}
                  className="accent-light-primary"
                />
                <span>Izinkan komentar</span>
              </label>
            </div>

            {uploadError && (
              <div className="rounded-xl bg-light-secondary/10 border border-light-secondary/30 px-4 py-3 text-[13px] text-light-secondary flex items-center justify-between gap-2">
                <span>{uploadError}</span>
                <button
                  type="submit"
                  className="text-[12px] font-bold underline shrink-0"
                >
                  Coba lagi
                </button>
              </div>
            )}

            {submitting && (
              <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Mengunggah & menerbitkan...
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums">{progress}%</span>
                    <button
                      type="button"
                      onClick={() => abortRef.current?.abort()}
                      className="text-light-secondary font-semibold"
                    >
                      Batal
                    </button>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-light-surface-container-low dark:bg-dark-surface-container overflow-hidden">
                  <div
                    className="h-full bg-light-primary dark:bg-dark-primary transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[14px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {submitting
                  ? 'Sedang Memproses...'
                  : format === 'reels'
                    ? 'Bagikan Reels'
                    : 'Bagikan Postingan'}
              </span>
            </button>
          </div>
        )}

        {/* Saved drafts */}
        {drafts.length > 0 && step === 1 && (
          <div className="pt-4 space-y-2">
            <h2 className="text-[12px] font-semibold text-light-on-surface-variant">
              Draf Tersimpan ({drafts.length})
            </h2>
            <div className="space-y-2">
              {drafts.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant p-3.5 flex items-center justify-between gap-3 bg-light-surface-container-lowest dark:bg-dark-surface-container-low"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setFormat(d.format);
                      setCaption(d.caption);
                      setLocation(d.location || '');
                      setAudience(d.audience || 'Publik');
                      setStep(2);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="font-mono text-[10px] uppercase text-light-primary dark:text-dark-primary">
                      {d.format}
                    </p>
                    <p className="text-[13px] truncate">{d.caption}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteDraft(d.id)}
                    aria-label="Hapus draf"
                    className="p-1.5 rounded-full hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </form>
    </section>
  );
}
