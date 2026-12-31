import { useMemo, useState } from 'react';
import {
  Settings,
  BarChart3,
  Grid,
  Clapperboard,
  Bookmark,
  Link2,
  BadgeCheck,
  Lock,
  Archive,
  Star,
  Plus,
} from 'lucide-react';
import type { AppRoute, PostItem, StoryHighlight, UserProfile } from '../../types/mova';
import { countKeys, formatCountId } from '../../data/movaData';
import { SafeImage } from '../SafeImage';

interface ProfileViewProps {
  currentUser: UserProfile;
  allUsers: Record<string, UserProfile>;
  posts: PostItem[];
  highlights: StoryHighlight[];
  onOpenPost: (post: PostItem) => void;
  onOpenHighlight: (highlight: StoryHighlight) => void;
  onCreateHighlight: () => void;
  onNavigate: (route: AppRoute) => void;
}

type ProfileTab = 'posts' | 'reels' | 'saved';

export function ProfileView({
  currentUser,
  allUsers,
  posts,
  highlights,
  onOpenPost,
  onOpenHighlight,
  onCreateHighlight,
  onNavigate,
}: ProfileViewProps) {
  const [tab, setTab] = useState<ProfileTab>('posts');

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

  return (
    <section className="flex-1 min-w-0 max-w-4xl mx-auto w-full pb-24 lg:pb-12">
      <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h1 className="font-mono text-[13px] font-semibold">@{currentUser.handle}</h1>
          {currentUser.verified && (
            <BadgeCheck className="w-4 h-4 text-light-secondary dark:text-dark-secondary" />
          )}
          {currentUser.isPrivate && <Lock className="w-3.5 h-3.5 text-light-on-surface-variant" />}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onNavigate('story-archive')}
            aria-label="Arsip Story"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <Archive className="w-[18px] h-[18px]" />
          </button>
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
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('edit-profile')}
                  className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                >
                  Edit Profil
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('close-friends')}
                  aria-label="Teman Dekat"
                  className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                >
                  <Star className="w-4 h-4 text-emerald-600" />
                </button>
              </div>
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

        {/* Story Highlights row */}
        <div className="flex items-center gap-4 overflow-x-auto no-scrollbar pt-1">
          <button
            type="button"
            onClick={onCreateHighlight}
            className="flex flex-col items-center gap-1.5 shrink-0"
          >
            <div className="w-16 h-16 rounded-full border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center hover:border-light-primary dark:hover:border-dark-primary">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-medium text-light-on-surface-variant">Baru</span>
          </button>

          {highlights.map((hl) => (
            <button
              key={hl.id}
              type="button"
              onClick={() => onOpenHighlight(hl)}
              className="flex flex-col items-center gap-1.5 shrink-0"
            >
              <div className="w-16 h-16 rounded-full p-0.5 border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
                {hl.coverUrl ? (
                  <SafeImage
                    src={hl.coverUrl}
                    alt={hl.title}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center font-display text-[20px]">
                    {hl.title.slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
              <span className="text-[11px] font-medium truncate max-w-[70px]">{hl.title}</span>
            </button>
          ))}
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
    </section>
  );
}
