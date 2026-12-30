import { useMemo, useRef, useState } from 'react';
import {
  Settings,
  BarChart3,
  Camera,
  Grid,
  Clapperboard,
  Bookmark,
  Link2,
  X,
  Loader2,
  BadgeCheck,
  Lock,
} from 'lucide-react';
import type { AppRoute, PostItem, UserProfile } from '../../types/mova';
import { countKeys, formatCountId } from '../../data/movaData';
import { uploadMediaToGitHub } from '../../lib/mediaService';
import { SafeImage } from '../SafeImage';

interface ProfileViewProps {
  currentUser: UserProfile;
  allUsers: Record<string, UserProfile>;
  posts: PostItem[];
  onUpdateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  onOpenPost: (post: PostItem) => void;
  onNavigate: (route: AppRoute) => void;
  onToast: (msg: string) => void;
}

type ProfileTab = 'posts' | 'reels' | 'saved';

export function ProfileView({
  currentUser,
  allUsers,
  posts,
  onUpdateProfile,
  onOpenPost,
  onNavigate,
  onToast,
}: ProfileViewProps) {
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(currentUser.name);
  const [role, setRole] = useState(currentUser.role);
  const [bio, setBio] = useState(currentUser.bio);
  const [website, setWebsite] = useState(currentUser.website);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const myPosts = useMemo(
    () => posts.filter((p) => p.authorUid === currentUser.uid && p.kind !== 'reel'),
    [posts, currentUser.uid]
  );
  const myReels = useMemo(
    () => posts.filter((p) => p.authorUid === currentUser.uid && p.kind === 'reel'),
    [posts, currentUser.uid]
  );
  const savedPosts = useMemo(
    () => posts.filter((p) => Boolean(p.bookmarks?.[currentUser.uid])),
    [posts, currentUser.uid]
  );

  const followersCount = useMemo(
    () =>
      Object.values(allUsers).filter((u) => Boolean(u.following?.[currentUser.uid])).length,
    [allUsers, currentUser.uid]
  );
  const followingCount = countKeys(currentUser.following);
  const totalOwnPosts = myPosts.length + myReels.length;

  const activeItems = tab === 'posts' ? myPosts : tab === 'reels' ? myReels : savedPosts;

  const handleAvatarUpload = async (file: File) => {
    setUploadingAvatar(true);
    try {
      const asset = await uploadMediaToGitHub(file, 'avatars', file.name);
      await onUpdateProfile({ avatar: asset.url, avatarAssetId: asset.id });
      onToast('Foto profil berhasil diunggah ke GitHub.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunggah foto profil.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateProfile({
        name: name.trim() || currentUser.name,
        role: role.trim(),
        bio: bio.trim(),
        website: website.trim(),
      });
      setEditing(false);
      onToast('Profil diperbarui.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="flex-1 min-w-0 max-w-4xl mx-auto w-full pb-24 lg:pb-12">
      <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h1 className="font-mono text-[13px] font-semibold">@{currentUser.handle}</h1>
          {currentUser.verified && <BadgeCheck className="w-4 h-4 text-light-secondary" />}
          {currentUser.isPrivate && <Lock className="w-3.5 h-3.5 text-light-on-surface-variant" />}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onNavigate('creator')}
            aria-label="Dashboard Kreator"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <BarChart3 className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Pengaturan"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      {/* Profile Header */}
      <div className="p-gutter-lg sm:p-gutter-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0">
            <SafeImage
              src={currentUser.avatar}
              alt={currentUser.handle}
              fallbackLabel={currentUser.name || currentUser.handle}
              isAvatar
              className="w-full h-full rounded-full object-cover text-[28px] border border-light-outline-variant dark:border-dark-outline-variant"
            />
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void handleAvatarUpload(file);
              }}
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => avatarInputRef.current?.click()}
              aria-label="Ubah foto profil"
              className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary flex items-center justify-center border-2 border-light-surface dark:border-dark-surface"
            >
              {uploadingAvatar ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[36px] leading-none text-light-on-surface dark:text-dark-on-surface">
                  {currentUser.name}
                </h2>
                {currentUser.role && (
                  <p className="font-mono text-[11px] text-light-on-surface-variant mt-1 uppercase">
                    {currentUser.role}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setName(currentUser.name);
                  setRole(currentUser.role);
                  setBio(currentUser.bio);
                  setWebsite(currentUser.website);
                  setEditing(true);
                }}
                className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
              >
                Edit Profil
              </button>
            </div>

            <div className="flex items-center gap-6 font-mono text-[12px]">
              <div>
                <span className="font-bold text-[15px] tabular-nums">{totalOwnPosts}</span>{' '}
                <span className="text-light-on-surface-variant">karya</span>
              </div>
              <div>
                <span className="font-bold text-[15px] tabular-nums">
                  {formatCountId(followersCount)}
                </span>{' '}
                <span className="text-light-on-surface-variant">pengikut</span>
              </div>
              <div>
                <span className="font-bold text-[15px] tabular-nums">
                  {formatCountId(followingCount)}
                </span>{' '}
                <span className="text-light-on-surface-variant">mengikuti</span>
              </div>
            </div>

            {currentUser.bio && (
              <p className="text-[14px] leading-relaxed text-light-on-surface dark:text-dark-on-surface max-w-xl">
                {currentUser.bio}
              </p>
            )}
            {currentUser.website && (
              <a
                href={
                  currentUser.website.startsWith('http')
                    ? currentUser.website
                    : `https://${currentUser.website}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-light-primary dark:text-dark-primary hover:underline"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{currentUser.website}</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center gap-8 px-gutter-lg">
        {(
          [
            ['posts', 'Karya', Grid],
            ['reels', 'Reels', Clapperboard],
            ['saved', 'Tersimpan', Bookmark],
          ] as [ProfileTab, string, typeof Grid][]
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 py-3.5 border-t-2 -mt-px text-[12px] font-mono uppercase tracking-wider transition-colors ${
              tab === key
                ? 'border-light-primary text-light-on-surface dark:border-dark-primary dark:text-dark-on-surface font-semibold'
                : 'border-transparent text-light-on-surface-variant'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="px-gutter-lg pt-gutter-md">
        {activeItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-12 text-center space-y-3">
            <p className="text-[14px] font-semibold">
              {tab === 'posts'
                ? 'Belum ada postingan'
                : tab === 'reels'
                  ? 'Belum ada Reels'
                  : 'Belum ada postingan tersimpan'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate(tab === 'saved' ? 'explore' : 'create')}
              className="px-5 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[12px] font-semibold"
            >
              {tab === 'saved' ? 'Jelajahi Karya' : 'Buat Sekarang'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
            {activeItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenPost(item)}
                className="aspect-square rounded-lg overflow-hidden bg-light-surface-container-low dark:bg-dark-surface-container relative group border border-light-outline-variant/40 dark:border-dark-outline-variant/40"
              >
                {item.mediaAsset ? (
                  item.mediaAsset.kind === 'video' ? (
                    <video
                      src={item.mediaAsset.url}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <SafeImage
                      src={item.mediaAsset.url}
                      alt={item.caption || 'Karya MOVA'}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )
                ) : (
                  <div className="w-full h-full p-3 flex items-center justify-center text-center text-[12px] line-clamp-4">
                    {item.caption}
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
              <h3 className="font-display text-[26px] leading-none">Edit Profil</h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                  Peran / Profesi
                </label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Misal: Fotografer Analog"
                  className="w-full px-3.5 py-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                  Bio
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                  Tautan Web
                </label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center justify-center gap-2"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Simpan Perubahan</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
