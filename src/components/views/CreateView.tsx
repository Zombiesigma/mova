import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Upload,
  X,
  AlertTriangle,
  Loader2,
  BookmarkCheck,
  MapPin,
  Music2,
  Users,
  BarChart2,
} from 'lucide-react';
import type { CreateFormat, DraftItem, MediaAssetRef } from '../../types/mova';
import { checkMediaStorageStatus, uploadMediaToGitHub } from '../../lib/mediaService';
import { formatFileSize } from '../../data/movaData';

interface CreateViewProps {
  drafts: DraftItem[];
  onPublish: (payload: {
    format: CreateFormat;
    caption: string;
    location: string;
    audience: string;
    audioLabel?: string;
    allowComments: boolean;
    mediaAsset?: MediaAssetRef;
    pollQuestion?: string;
    pollOptA?: string;
    pollOptB?: string;
  }) => Promise<void>;
  onSaveDraft: (draft: Omit<DraftItem, 'id' | 'savedAt'>) => Promise<void>;
  onDeleteDraft: (draftId: string) => Promise<void>;
  onCancel: () => void;
  onToast: (msg: string) => void;
}

export function CreateView({
  drafts,
  onPublish,
  onSaveDraft,
  onDeleteDraft,
  onCancel,
  onToast,
}: CreateViewProps) {
  const [format, setFormat] = useState<CreateFormat>('post');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [audience, setAudience] = useState('Publik');
  const [audioLabel, setAudioLabel] = useState('');
  const [allowComments, setAllowComments] = useState(true);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptA, setPollOptA] = useState('');
  const [pollOptB, setPollOptB] = useState('');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<{
    checked: boolean;
    configured: boolean;
    repo: string;
  }>({ checked: false, configured: true, repo: 'Zombiesigma/mova-assets' });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    checkMediaStorageStatus()
      .then((res) => setStorageStatus({ checked: true, configured: res.configured, repo: res.repo }))
      .catch(() =>
        setStorageStatus({ checked: true, configured: false, repo: 'Zombiesigma/mova-assets' })
      );
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('Ukuran file maksimal 15 MB.');
      return;
    }
    setUploadError(null);
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if ((format === 'story' || format === 'reels') && !selectedFile) {
      setUploadError(`Pilih foto atau video untuk menerbitkan ${format === 'story' ? 'Story' : 'Reels'}.`);
      return;
    }
    if (format === 'post' && !selectedFile && !caption.trim()) {
      setUploadError('Tulis caption atau pilih media untuk postingan.');
      return;
    }

    setSubmitting(true);
    try {
      let mediaAsset: MediaAssetRef | undefined;
      if (selectedFile) {
        const folder =
          format === 'story' ? 'stories' : format === 'reels' ? 'reels' : 'posts';
        mediaAsset = await uploadMediaToGitHub(selectedFile, folder, selectedFile.name);
      }

      await onPublish({
        format,
        caption: caption.trim(),
        location: location.trim(),
        audience,
        audioLabel: audioLabel.trim() || undefined,
        allowComments,
        mediaAsset,
        pollQuestion: pollQuestion.trim() || undefined,
        pollOptA: pollOptA.trim() || undefined,
        pollOptB: pollOptB.trim() || undefined,
      });

      setCaption('');
      setLocation('');
      setAudioLabel('');
      setPollQuestion('');
      setPollOptA('');
      setPollOptB('');
      setSelectedFile(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menerbitkan konten.';
      setUploadError(msg);
      onToast(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAsDraft = async () => {
    if (!caption.trim()) {
      onToast('Tulis caption sebelum menyimpan draf.');
      return;
    }
    await onSaveDraft({ format, caption: caption.trim(), location, audience });
    onToast('Draf tersimpan ke Firestore.');
  };

  const isVideo = selectedFile?.type.startsWith('video/');

  return (
    <section className="flex-1 min-w-0 max-w-2xl mx-auto w-full pb-24 lg:pb-12">
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Batal"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-[30px] leading-none text-light-on-surface dark:text-dark-on-surface">
              Buat Konten
            </h1>
            <p className="font-mono text-[10px] text-light-on-surface-variant mt-1">
              MEDIA → {storageStatus.repo.toUpperCase()}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleSaveAsDraft()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[12px] font-medium hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
        >
          <BookmarkCheck className="w-3.5 h-3.5" />
          Simpan Draf
        </button>
      </header>

      <form onSubmit={handleSubmit} className="p-gutter-lg space-y-6">
        {storageStatus.checked && !storageStatus.configured && (
          <div className="rounded-xl border border-light-secondary/40 bg-light-secondary/10 px-4 py-3 flex items-start gap-3 text-[12px]">
            <AlertTriangle className="w-4 h-4 text-light-secondary shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold text-light-secondary">
                GITHUB_TOKEN belum diatur di server
              </p>
              <p className="text-light-on-surface-variant">
                Tambahkan <code>GITHUB_TOKEN</code> pada panel Secrets agar unggah foto/video ke{' '}
                <strong>{storageStatus.repo}</strong> aktif. Postingan teks tetap bisa diterbitkan.
              </p>
            </div>
          </div>
        )}

        {/* Format switcher */}
        <div className="grid grid-cols-3 gap-2 p-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container">
          {(
            [
              ['post', 'Postingan'],
              ['story', 'Story 24j'],
              ['reels', 'Reels'],
            ] as [CreateFormat, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFormat(key)}
              className={`py-2 rounded-full text-[13px] font-semibold transition-colors ${
                format === key
                  ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* File picker */}
        <div className="space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept={format === 'reels' ? 'video/*' : 'image/*,video/*'}
            className="hidden"
            onChange={handleFileChange}
          />
          {previewUrl && selectedFile ? (
            <div className="relative rounded-2xl overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-black">
              {isVideo ? (
                <video src={previewUrl} controls playsInline className="w-full max-h-96 object-contain" />
              ) : (
                <img src={previewUrl} alt="Pratinjau media" className="w-full max-h-96 object-contain" />
              )}
              <div className="absolute top-3 right-3 flex items-center gap-2">
                <span className="rounded-full bg-black/70 text-white px-2.5 py-1 font-mono text-[10px]">
                  {formatFileSize(selectedFile.size)}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  aria-label="Hapus media"
                  className="w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full rounded-2xl border-2 border-dashed border-light-outline-variant dark:border-dark-outline-variant p-10 flex flex-col items-center justify-center gap-2 text-center hover:border-light-primary dark:hover:border-dark-primary transition-colors bg-light-surface-container-lowest dark:bg-dark-surface-container-low"
            >
              <div className="w-12 h-12 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center">
                <Upload className="w-5 h-5 text-light-on-surface-variant" />
              </div>
              <p className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                {format === 'reels' ? 'Pilih video Reels' : 'Pilih foto atau video dari perangkat'}
              </p>
              <p className="font-mono text-[11px] text-light-on-surface-variant">
                MAKS. 15 MB · DISIMPAN KE GITHUB REPO & ID KE FIRESTORE
              </p>
            </button>
          )}
        </div>

        {/* Caption */}
        <div className="space-y-1.5">
          <label className="font-mono text-[11px] uppercase tracking-wider text-light-on-surface-variant">
            Caption
          </label>
          <textarea
            rows={4}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Ceritakan kisah di balik karya atau momen Anda..."
            className="w-full rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-4 py-3 text-[14px] focus:outline-none focus:ring-1 focus:ring-light-primary"
          />
        </div>

        {/* Story optional poll */}
        {format === 'story' && (
          <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant p-4 space-y-3 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
            <div className="flex items-center gap-2 font-mono text-[11px] text-light-on-surface-variant">
              <BarChart2 className="w-3.5 h-3.5" />
              <span>POLLING STORY (OPSIONAL)</span>
            </div>
            <input
              type="text"
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              placeholder="Pertanyaan polling..."
              className="w-full px-3.5 py-2 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={pollOptA}
                onChange={(e) => setPollOptA(e.target.value)}
                placeholder="Opsi A"
                className="px-3.5 py-2 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] focus:outline-none"
              />
              <input
                type="text"
                value={pollOptB}
                onChange={(e) => setPollOptB(e.target.value)}
                placeholder="Opsi B"
                className="px-3.5 py-2 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Meta inputs */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase text-light-on-surface-variant">
              <MapPin className="w-3 h-3" /> Lokasi
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Misal: Bandung, Indonesia"
              className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[13px] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase text-light-on-surface-variant">
              <Music2 className="w-3 h-3" /> Label Audio
            </label>
            <input
              type="text"
              value={audioLabel}
              onChange={(e) => setAudioLabel(e.target.value)}
              placeholder="Opsional..."
              className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[13px] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant px-4 py-3 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
          <div className="flex items-center gap-2 text-[13px]">
            <Users className="w-4 h-4 text-light-on-surface-variant" />
            <span>Audiens:</span>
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
          {format !== 'story' && (
            <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={allowComments}
                onChange={(e) => setAllowComments(e.target.checked)}
                className="accent-light-primary"
              />
              <span>Izinkan komentar</span>
            </label>
          )}
        </div>

        {uploadError && (
          <div className="rounded-xl bg-light-secondary/10 border border-light-secondary/30 px-4 py-3 text-[13px] text-light-secondary">
            {uploadError}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>
            {submitting
              ? selectedFile
                ? 'Mengunggah ke GitHub & Menerbitkan...'
                : 'Menerbitkan...'
              : format === 'story'
                ? 'Terbitkan Story'
                : format === 'reels'
                  ? 'Terbitkan Reels'
                  : 'Terbitkan Postingan'}
          </span>
        </button>

        {/* Saved drafts */}
        {drafts.length > 0 && (
          <div className="pt-4 space-y-2">
            <h2 className="font-mono text-[11px] uppercase tracking-wider text-light-on-surface-variant">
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
