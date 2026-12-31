import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Trash2,
  Loader2,
  ZoomIn,
  ZoomOut,
  Check,
  X,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import type { UserProfile } from '../../types/mova';
import { db } from '../../lib/firebase';
import { uploadMedia } from '../../lib/mediaService';
import { SafeImage } from '../SafeImage';

interface EditProfileViewProps {
  currentUser: UserProfile;
  onSaveProfile: (patch: Partial<UserProfile>, newHandle?: string) => Promise<void>;
  onBack: () => void;
  onToast: (msg: string) => void;
}

function sanitizeHandle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 24);
}

export function EditProfileView({
  currentUser,
  onSaveProfile,
  onBack,
  onToast,
}: EditProfileViewProps) {
  const [name, setName] = useState(currentUser.name);
  const [handle, setHandle] = useState(currentUser.handle);
  const [role, setRole] = useState(currentUser.role);
  const [bio, setBio] = useState(currentUser.bio);
  const [website, setWebsite] = useState(currentUser.website);
  const [location, setLocation] = useState(currentUser.location || '');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(currentUser.avatar);

  // Interactive cropper state
  const [cropFileUrl, setCropFileUrl] = useState<string | null>(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (cropFileUrl) URL.revokeObjectURL(cropFileUrl);
    };
  }, [cropFileUrl]);

  const handlePickFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Pilih file gambar untuk foto profil.');
      return;
    }
    setError(null);
    if (cropFileUrl) URL.revokeObjectURL(cropFileUrl);
    setCropFileUrl(URL.createObjectURL(file));
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
  };

  const applyCropAndUpload = async () => {
    const img = cropImgRef.current;
    if (!img || !cropFileUrl) return;
    setUploadingAvatar(true);
    setUploadProgress(5);
    setError(null);
    try {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Gagal memproses gambar.');

      const naturalRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const baseW = naturalRatio >= 1 ? size * naturalRatio : size;
      const baseH = naturalRatio >= 1 ? size : size / naturalRatio;
      const drawW = baseW * cropZoom;
      const drawH = baseH * cropZoom;
      const dx = (size - drawW) / 2 + cropOffset.x;
      const dy = (size - drawH) / 2 + cropOffset.y;

      ctx.fillStyle = '#1B1D1B';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, dx, dy, drawW, drawH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
      );
      if (!blob) throw new Error('Gagal menyiapkan foto profil.');

      const asset = await uploadMedia(blob, 'avatars', `avatar_${Date.now()}.jpg`, {
        onProgress: (p) => setUploadProgress(p),
        width: size,
        height: size,
      });

      setAvatarUrl(asset.url);
      await onSaveProfile({ avatar: asset.url, avatarAssetId: asset.id });
      setCropFileUrl(null);
      onToast('Foto profil berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah foto profil.');
    } finally {
      setUploadingAvatar(false);
      setUploadProgress(0);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarUrl(undefined);
    await onSaveProfile({ avatar: '', avatarAssetId: '' });
    onToast('Foto profil dihapus.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanHandle = sanitizeHandle(handle);
    if (cleanHandle.length < 3) {
      setError('Username minimal 3 karakter.');
      return;
    }

    setSaving(true);
    try {
      const handleChanged = cleanHandle !== currentUser.handle.toLowerCase();
      if (handleChanged) {
        const snap = await getDoc(doc(db, 'usernames', cleanHandle));
        if (snap.exists() && snap.data().uid !== currentUser.uid) {
          setError(`Username @${cleanHandle} sudah digunakan.`);
          setSaving(false);
          return;
        }
      }

      await onSaveProfile(
        {
          name: name.trim() || currentUser.name,
          handle: cleanHandle,
          role: role.trim(),
          bio: bio.trim().slice(0, 220),
          website: website.trim(),
          location: location.trim(),
        },
        handleChanged ? cleanHandle : undefined
      );
      onToast('Profil berhasil disimpan.');
      onBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan profil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="flex-1 min-w-0 max-w-2xl mx-auto w-full pb-28 lg:pb-14">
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
            <h1 className="font-display text-[30px] leading-none text-light-on-surface dark:text-dark-on-surface">
              Edit Profil
            </h1>
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              @{currentUser.handle}
            </p>
          </div>
        </div>
        <button
          type="submit"
          form="edit-profile-form"
          disabled={saving || uploadingAvatar}
          className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-2 disabled:opacity-50"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Simpan
        </button>
      </header>

      <div className="p-gutter-lg space-y-6">
        {error && (
          <div className="rounded-xl bg-light-secondary/10 border border-light-secondary/30 px-4 py-3 text-[13px] text-light-secondary">
            {error}
          </div>
        )}

        {/* Avatar section */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col items-center gap-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handlePickFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="user"
            className="hidden"
            onChange={(e) => {
              handlePickFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <SafeImage
            src={avatarUrl}
            alt={handle}
            fallbackLabel={name || handle}
            isAvatar
            className="w-28 h-28 rounded-full object-cover border-2 border-light-outline-variant dark:border-dark-outline-variant text-[32px]"
          />

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[12px] font-semibold"
            >
              Pilih Foto
            </button>
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[12px] font-semibold hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
            >
              <Camera className="w-3.5 h-3.5" /> Kamera
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => void handleRemoveAvatar()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-semibold text-light-secondary hover:bg-light-secondary/10"
              >
                <Trash2 className="w-3.5 h-3.5" /> Hapus Foto
              </button>
            )}
          </div>
        </div>

        {/* Profile Form */}
        <form id="edit-profile-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[14px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Username
              </label>
              <input
                type="text"
                required
                value={handle}
                onChange={(e) => setHandle(sanitizeHandle(e.target.value))}
                className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[14px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Peran / Profesi
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Misal: Fotografer, Desainer, Penulis"
              className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[14px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px]">
              <label className="font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Bio
              </label>
              <span className="font-mono text-[10px] text-light-on-surface-variant">
                {bio.length}/220
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={220}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ceritakan singkat tentang Anda..."
              className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[14px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tautan Web
              </label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://..."
                className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[14px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Lokasi
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Misal: Jakarta, Indonesia"
                className="w-full px-4 py-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-[14px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploadingAvatar}
              className="px-6 py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center gap-2 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>

      {/* Interactive Crop / Position / Zoom sheet */}
      {cropFileUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#181A18] border border-white/15 p-5 space-y-4 text-white">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[24px] leading-none">Sesuaikan Foto</h3>
              <button
                type="button"
                onClick={() => setCropFileUrl(null)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[12px] text-white/70">Geser dan perbesar untuk mengatur posisi foto profil.</p>

            <div
              onPointerDown={(e) => {
                dragStartRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  origX: cropOffset.x,
                  origY: cropOffset.y,
                };
              }}
              onPointerMove={(e) => {
                if (!dragStartRef.current) return;
                setCropOffset({
                  x: dragStartRef.current.origX + (e.clientX - dragStartRef.current.x),
                  y: dragStartRef.current.origY + (e.clientY - dragStartRef.current.y),
                });
              }}
              onPointerUp={() => {
                dragStartRef.current = null;
              }}
              onPointerLeave={() => {
                dragStartRef.current = null;
              }}
              className="relative w-64 h-64 mx-auto rounded-full overflow-hidden bg-black border-2 border-white/40 cursor-grab active:cursor-grabbing touch-none flex items-center justify-center"
            >
              <img
                ref={cropImgRef}
                src={cropFileUrl}
                alt="Potong foto"
                draggable={false}
                style={{
                  transform: `translate(${cropOffset.x}px, ${cropOffset.y}px) scale(${cropZoom})`,
                }}
                className="w-full h-full object-cover select-none pointer-events-none"
              />
            </div>

            <div className="flex items-center gap-3">
              <ZoomOut className="w-4 h-4 text-white/70" />
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={cropZoom}
                onChange={(e) => setCropZoom(Number(e.target.value))}
                className="flex-1 accent-white"
              />
              <ZoomIn className="w-4 h-4 text-white/70" />
            </div>

            {uploadingAvatar && (
              <div className="flex items-center gap-2 text-[12px]">
                <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden">
                  <div className="h-full bg-white" style={{ width: `${uploadProgress}%` }} />
                </div>
                <span className="font-mono tabular-nums">{uploadProgress}%</span>
              </div>
            )}

            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => void applyCropAndUpload()}
              className="w-full py-2.5 rounded-full bg-white text-black text-[13px] font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {uploadingAvatar ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Gunakan Foto Ini
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
