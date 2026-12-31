import { useState, FormEvent } from 'react';
import {
  Bell,
  MessageCircle,
  Plus,
  BadgeCheck,
  MoreHorizontal,
  Heart,
  Repeat2,
  Send,
  Bookmark,
  ArrowRight,
  ChevronRight,
  Radio,
} from 'lucide-react';
import type {
  AppRoute,
  CommentItem,
  CommunityItem,
  FeedTab,
  LiveRoom,
  PostItem,
  StorySlide,
  UserProfile,
} from '../../types/mova';
import { countKeys, formatCountId, formatRelativeTime } from '../../data/movaData';
import { SafeImage } from '../SafeImage';
import { VideoPlayer } from '../VideoPlayer';
import { AdaptiveMediaFrame } from '../AdaptiveMediaFrame';

interface HomeFeedViewProps {
  currentUser: UserProfile;
  users: UserProfile[];
  posts: PostItem[];
  commentsByPost: Record<string, CommentItem[]>;
  stories: StorySlide[];
  seenStoryIds?: Record<string, true>;
  communities: CommunityItem[];
  liveRooms: LiveRoom[];
  unreadMessages: number;
  unreadNotifications: number;
  onNavigate: (route: AppRoute) => void;
  onOpenStory: (index: number) => void;
  onOpenLive: (roomId: string) => void;
  onToggleLike: (post: PostItem) => void;
  onToggleBookmark: (post: PostItem) => void;
  onToggleRepost: (post: PostItem) => void;
  onToggleFollow: (targetUser: UserProfile) => void;
  onToggleCommunity: (community: CommunityItem) => void;
  onAddComment: (post: PostItem, text: string) => void;
  onDeletePost: (post: PostItem) => void;
  onReportPost: (post: PostItem) => void;
  onOpenPost: (post: PostItem) => void;
  onSharePost: (post: PostItem) => void;
  onStartCreateStory: () => void;
  onStartDmWith: (user: UserProfile) => void;
}

export function HomeFeedView({
  currentUser,
  users,
  posts,
  commentsByPost,
  stories,
  seenStoryIds = {},
  communities,
  liveRooms,
  unreadMessages,
  unreadNotifications,
  onNavigate,
  onOpenStory,
  onOpenLive,
  onToggleLike,
  onToggleBookmark,
  onToggleRepost,
  onToggleFollow,
  onToggleCommunity,
  onAddComment,
  onDeletePost,
  onReportPost,
  onOpenPost,
  onSharePost,
  onStartCreateStory,
  onStartDmWith,
}: HomeFeedViewProps) {
  const [activeTab, setActiveTab] = useState<FeedTab>('untuk-anda');
  const [inlineCommentPost, setInlineCommentPost] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [menuPostId, setMenuPostId] = useState<string | null>(null);

  const followingSet = currentUser.following || {};
  const feedPosts = posts.filter((p) => {
    if (p.kind === 'reel') return false;
    if (activeTab === 'mengikuti') {
      return Boolean(followingSet[p.authorUid]) || p.authorUid === currentUser.uid;
    }
    if (activeTab === 'favorit') {
      return Boolean(p.bookmarks?.[currentUser.uid]);
    }
    return true;
  });

  const activeLiveRooms = liveRooms.filter((r) => r.active);
  const suggestedUsers = users.filter((u) => u.uid !== currentUser.uid).slice(0, 5);
  const featuredCommunity = communities.find((c) => c.kind === 'community');

  const handleInlineSubmit = (e: FormEvent, post: PostItem) => {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    onAddComment(post, commentDraft.trim());
    setCommentDraft('');
    setInlineCommentPost(null);
  };

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-gutter-xl pb-24 lg:pb-12">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant px-4 py-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActiveTab('untuk-anda')}
          className="font-display text-[28px] leading-none tracking-[-0.2px]"
        >
          MOVA
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            aria-label="Notifikasi"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <Bell className="w-[21px] h-[21px]" strokeWidth={1.8} />
            {unreadNotifications > 0 && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-light-secondary" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('messages')}
            aria-label="Pesan Langsung"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <MessageCircle className="w-[21px] h-[21px]" strokeWidth={1.8} />
            {unreadMessages > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-light-secondary" />
            )}
          </button>
        </div>
      </header>

      {/* Center Feed Column */}
      <main className="lg:py-gutter-xl max-w-[600px] w-full mx-auto flex flex-col lg:gap-gutter-xl">
        {/* Stories & Live Row */}
        <section
          aria-label="Cerita"
          className="flex items-center gap-4 lg:gap-gutter-lg py-3 px-4 lg:px-0 lg:pt-0 lg:pb-gutter-lg border-b border-light-outline-variant dark:border-dark-outline-variant overflow-x-auto no-scrollbar"
        >
          {/* Own Story or Add Story */}
          {(() => {
            const ownStoryIdx = stories.findIndex((s) => s.authorUid === currentUser.uid);
            const hasOwnStory = ownStoryIdx >= 0;
            return (
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => (hasOwnStory ? onOpenStory(ownStoryIdx) : onStartCreateStory())}
                    className={`p-0.5 rounded-full border-2 transition-colors block ${
                      hasOwnStory
                        ? stories[ownStoryIdx].isCloseFriends
                          ? 'border-emerald-500'
                          : 'border-light-primary dark:border-dark-primary'
                        : 'border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    <SafeImage
                      src={currentUser.avatar}
                      alt={currentUser.handle}
                      fallbackLabel={currentUser.handle}
                      isAvatar
                      className="w-14 h-14 rounded-full object-cover text-[16px]"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={onStartCreateStory}
                    aria-label="Tambah Story"
                    className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary flex items-center justify-center border-2 border-light-surface dark:border-dark-surface"
                  >
                    <Plus className="w-3 h-3" strokeWidth={2.5} />
                  </button>
                </div>
                <span className="text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                  Cerita Anda
                </span>
              </div>
            );
          })()}

          {activeLiveRooms.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => onOpenLive(room.id)}
              className="flex flex-col items-center gap-1.5 shrink-0 group"
            >
              <div className="relative p-0.5 rounded-full border-2 border-light-secondary">
                <SafeImage
                  src={room.hostAvatar}
                  alt={room.hostHandle}
                  fallbackLabel={room.hostHandle}
                  isAvatar
                  className="w-14 h-14 rounded-full object-cover text-[16px]"
                />
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-light-secondary text-white px-1.5 py-0.5 font-mono text-[10px] leading-none">
                  LIVE
                </span>
              </div>
              <span className="text-[12px] font-medium whitespace-nowrap truncate max-w-[72px]">
                {room.hostHandle}
              </span>
            </button>
          ))}

          {/* Group active Stories by author, unseen first, seen muted */}
          {(() => {
            const byAuthor = new Map<string, { firstIdx: number; story: StorySlide; hasUnseen: boolean; hasCloseFriend: boolean }>();
            stories.forEach((s, idx) => {
              if (s.authorUid === currentUser.uid) return;
              const unseen = !seenStoryIds[s.id];
              const existing = byAuthor.get(s.authorUid);
              if (!existing) {
                byAuthor.set(s.authorUid, {
                  firstIdx: idx,
                  story: s,
                  hasUnseen: unseen,
                  hasCloseFriend: Boolean(s.isCloseFriends),
                });
              } else {
                if (unseen && !existing.hasUnseen) {
                  existing.firstIdx = idx;
                  existing.hasUnseen = true;
                }
                if (s.isCloseFriends) existing.hasCloseFriend = true;
              }
            });

            const groups = Array.from(byAuthor.values()).sort((a, b) => {
              if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
              return b.story.createdAt - a.story.createdAt;
            });

            return groups.map(({ firstIdx, story, hasUnseen, hasCloseFriend }) => (
              <button
                key={story.authorUid}
                type="button"
                onClick={() => onOpenStory(firstIdx)}
                className="flex flex-col items-center gap-1.5 shrink-0 group"
              >
                <div
                  className={`p-0.5 rounded-full border-2 ${
                    !hasUnseen
                      ? 'border-light-outline-variant/60 dark:border-dark-outline-variant/60'
                      : hasCloseFriend
                        ? 'border-emerald-500'
                        : 'border-light-secondary dark:border-dark-secondary'
                  }`}
                >
                  <SafeImage
                    src={story.authorAvatar}
                    alt={story.authorHandle}
                    fallbackLabel={story.authorHandle}
                    isAvatar
                    className={`w-14 h-14 rounded-full object-cover text-[16px] group-hover:scale-[1.03] transition-transform ${
                      !hasUnseen ? 'opacity-75' : ''
                    }`}
                  />
                </div>
                <span className="text-[12px] font-medium whitespace-nowrap truncate max-w-[72px]">
                  {story.authorHandle}
                </span>
              </button>
            ));
          })()}

          <button
            type="button"
            onClick={() => onNavigate('live')}
            className="flex flex-col items-center gap-1.5 shrink-0 group"
          >
            <div className="w-[60px] h-[60px] rounded-full border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-secondary dark:text-dark-secondary hover:border-light-secondary transition-colors">
              <Radio className="w-5 h-5" />
            </div>
            <span className="text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
              Siaran Live
            </span>
          </button>
        </section>

        {/* Feed Tabs */}
        <div className="px-4 lg:px-0 pt-3 lg:pt-0 flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div role="tablist" aria-label="Kategori feed" className="flex items-center gap-gutter-xl">
            {(
              [
                { id: 'untuk-anda', label: 'Untuk Anda' },
                { id: 'mengikuti', label: 'Mengikuti' },
                { id: 'favorit', label: 'Favorit' },
              ] as { id: FeedTab; label: string }[]
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`pb-2.5 border-b-2 text-[14px] font-semibold whitespace-nowrap transition-colors ${
                    selected
                      ? 'border-light-primary text-light-on-surface dark:border-dark-primary dark:text-dark-on-surface'
                      : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="hidden lg:inline font-mono text-[11px] tracking-[0.4px] text-light-on-surface-variant dark:text-dark-on-surface-variant pb-2.5">
            TERBARU
          </span>
        </div>

        {/* Posts Stream */}
        <div className="flex flex-col divide-y lg:divide-y-0 divide-light-outline-variant dark:divide-dark-outline-variant lg:gap-gutter-xl">
          {feedPosts.length === 0 ? (
            <div className="px-6 py-16 text-center flex flex-col items-center gap-4 border border-dashed border-light-outline-variant dark:border-dark-outline-variant rounded-xl mx-4 lg:mx-0">
              <h2 className="font-headline text-[28px] leading-tight">
                {activeTab === 'favorit'
                  ? 'Belum ada postingan tersimpan'
                  : activeTab === 'mengikuti'
                    ? 'Belum ada aktivitas dari akun yang diikuti'
                    : 'Belum ada postingan'}
              </h2>
              <p className="text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
                {activeTab === 'favorit'
                  ? 'Simpan postingan dengan ikon bookmark untuk melihatnya kembali di sini.'
                  : 'Mulai ikuti kreator atau bagikan postingan pertama Anda.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('create')}
                className="rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary px-6 py-2.5 text-[13px] font-semibold"
              >
                Buat Postingan Pertama
              </button>
            </div>
          ) : (
            feedPosts.map((post) => {
              const isLiked = Boolean(post.likes?.[currentUser.uid]);
              const isReposted = Boolean(post.reposts?.[currentUser.uid]);
              const isBookmarked = Boolean(post.bookmarks?.[currentUser.uid]);
              const comments = commentsByPost[post.id] || [];
              const isOwner = post.authorUid === currentUser.uid;
              const authorObj = users.find((u) => u.uid === post.authorUid);
              const isFollowing = Boolean(followingSet[post.authorUid]);

              if (post.kind === 'text') {
                return (
                  <article
                    key={post.id}
                    className="px-4 py-4 lg:p-gutter-lg lg:rounded-lg lg:border lg:border-light-outline-variant dark:lg:border-dark-outline-variant flex flex-col gap-3 bg-light-surface-container-low dark:bg-dark-surface-container-low"
                  >
                    <header className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={post.authorAvatar}
                          alt={post.authorHandle}
                          fallbackLabel={post.authorHandle}
                          isAvatar
                          className="w-10 h-10 rounded-full object-cover shrink-0 text-[13px]"
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-[14px] truncate">
                            @{post.authorHandle}
                          </span>
                          <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {post.location || formatRelativeTime(post.createdAt)}
                          </span>
                        </div>
                      </div>
                      {!isOwner && authorObj && (
                        <button
                          type="button"
                          onClick={() => onToggleFollow(authorObj)}
                          className={`rounded-full px-3.5 py-1 text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            isFollowing
                              ? 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container'
                              : 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                          }`}
                        >
                          {isFollowing ? 'Mengikuti' : 'Ikuti'}
                        </button>
                      )}
                    </header>

                    <p className="text-[15px] leading-[22px] text-pretty">{post.caption}</p>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <button
                          type="button"
                          onClick={() => onToggleLike(post)}
                          className={`font-mono text-[12px] tabular-nums hover:text-light-on-surface dark:hover:text-dark-on-surface ${
                            isLiked ? 'text-light-secondary dark:text-dark-secondary font-bold' : ''
                          }`}
                        >
                          {formatCountId(Math.max(countKeys(post.likes), post.likesCount || 0))} SUKA
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPost(post)}
                          className="font-mono text-[12px] tabular-nums hover:text-light-on-surface dark:hover:text-dark-on-surface"
                        >
                          {comments.length} BALASAN
                        </button>
                        <span className="font-mono text-[12px]">
                          {formatRelativeTime(post.createdAt).toUpperCase()}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(post)}
                        aria-label="Simpan"
                      >
                        <Bookmark className={`w-[18px] h-[18px] ${isBookmarked ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </article>
                );
              }

              return (
                <article
                  key={post.id}
                  className="flex flex-col py-4 lg:pt-0 lg:pb-gutter-xl gap-3 lg:border-b border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <header className="px-4 lg:px-0 flex items-center justify-between gap-3 relative">
                    <div className="flex items-center gap-3 min-w-0">
                      <SafeImage
                        src={post.authorAvatar}
                        alt={post.authorHandle}
                        fallbackLabel={post.authorHandle}
                        isAvatar
                        className="w-10 h-10 rounded-full object-cover shrink-0 text-[13px]"
                      />
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-semibold text-[14px] truncate">
                            @{post.authorHandle}
                          </span>
                          {post.verified && (
                            <BadgeCheck className="w-[15px] h-[15px] text-light-secondary dark:text-dark-secondary shrink-0" />
                          )}
                        </div>
                        <span className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {post.location
                            ? `${post.location} · ${formatRelativeTime(post.createdAt)}`
                            : formatRelativeTime(post.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        aria-label="Opsi postingan"
                        onClick={() => setMenuPostId(menuPostId === post.id ? null : post.id)}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low dark:text-dark-on-surface-variant dark:hover:bg-dark-surface-container"
                      >
                        <MoreHorizontal className="w-5 h-5" />
                      </button>
                      {menuPostId === post.id && (
                        <div className="absolute right-0 top-10 z-20 w-44 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high shadow-md py-1 text-[13px]">
                          <button
                            type="button"
                            onClick={() => {
                              onToggleBookmark(post);
                              setMenuPostId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                          >
                            {isBookmarked ? 'Hapus dari Favorit' : 'Simpan ke Favorit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSharePost(post);
                              setMenuPostId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                          >
                            Salin tautan
                          </button>
                          {isOwner ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePost(post);
                                setMenuPostId(null);
                              }}
                              className="w-full px-3.5 py-2 text-left text-light-error hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                            >
                              Hapus postingan
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onReportPost(post);
                                setMenuPostId(null);
                              }}
                              className="w-full px-3.5 py-2 text-left text-light-error hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                            >
                              Laporkan
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </header>

                  {post.mediaAsset && (
                    <figure className="w-full lg:rounded-lg overflow-hidden bg-light-surface-container-low dark:bg-dark-surface-container relative">
                      {post.mediaAsset.kind === 'video' ? (
                        <VideoPlayer
                          src={post.mediaAsset.url}
                          aspectRatio={post.aspectRatio}
                          autoPlayWhenVisible
                          loop
                          className="w-full max-h-[560px]"
                        />
                      ) : (
                        <AdaptiveMediaFrame
                          src={post.mediaAsset.url}
                          alt={post.imageAlt || post.caption}
                          aspectRatio={post.aspectRatio}
                          onClick={() => onOpenPost(post)}
                          className="cursor-pointer"
                        />
                      )}
                      {post.mediaAssets && post.mediaAssets.length > 1 && (
                        <span className="absolute top-3 right-3 z-20 rounded-full bg-black/65 text-white px-2.5 py-0.5 font-mono text-[10px]">
                          1/{post.mediaAssets.length}
                        </span>
                      )}
                    </figure>
                  )}

                  <div className="px-4 lg:px-0 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-5 lg:gap-gutter-xl">
                        <button
                          type="button"
                          onClick={() => onToggleLike(post)}
                          className="inline-flex items-center gap-1.5"
                        >
                          <Heart
                            className={`w-[22px] h-[22px] transition-transform active:scale-90 ${
                              isLiked ? 'text-light-secondary dark:text-dark-secondary fill-current' : ''
                            }`}
                            strokeWidth={1.8}
                          />
                          <span className="font-mono text-[12px] tabular-nums">
                            {formatCountId(Math.max(countKeys(post.likes), post.likesCount || 0))}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setInlineCommentPost(inlineCommentPost === post.id ? null : post.id)
                          }
                          className="inline-flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-[21px] h-[21px]" strokeWidth={1.8} />
                          <span className="font-mono text-[12px] tabular-nums">{comments.length}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleRepost(post)}
                          className={`inline-flex items-center gap-1.5 ${
                            isReposted ? 'text-success font-semibold' : ''
                          }`}
                        >
                          <Repeat2 className="w-[22px] h-[22px]" strokeWidth={1.8} />
                          <span className="font-mono text-[12px] tabular-nums">
                            {countKeys(post.reposts)}
                          </span>
                        </button>

                        <button
                          type="button"
                          aria-label="Bagikan"
                          onClick={() => onSharePost(post)}
                          className="inline-flex items-center"
                        >
                          <Send className="w-[20px] h-[20px]" strokeWidth={1.8} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleBookmark(post)}
                        aria-label="Simpan"
                      >
                        <Bookmark
                          className={`w-[21px] h-[21px] ${isBookmarked ? 'fill-current' : ''}`}
                          strokeWidth={1.8}
                        />
                      </button>
                    </div>

                    <p className="text-[14px] leading-[21px] text-pretty max-w-prose">
                      <span className="font-semibold mr-1.5">@{post.authorHandle}</span>
                      {post.caption}
                    </p>

                    {comments.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenPost(post)}
                        className="text-left text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline w-fit"
                      >
                        Lihat {comments.length} komentar
                      </button>
                    )}

                    {inlineCommentPost === post.id && post.allowComments && (
                      <form
                        onSubmit={(e) => handleInlineSubmit(e, post)}
                        className="flex items-center gap-2 pt-1"
                      >
                        <input
                          type="text"
                          value={commentDraft}
                          onChange={(e) => setCommentDraft(e.target.value)}
                          placeholder={`Balas @${post.authorHandle}...`}
                          autoFocus
                          className="flex-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-4 py-1.5 text-[13px] focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                        />
                        <button
                          type="submit"
                          className="rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary px-4 py-1.5 text-[12px] font-semibold"
                        >
                          Kirim
                        </button>
                      </form>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </main>

      {/* Right Discovery Rail */}
      <aside className="hidden lg:flex py-gutter-xl pl-gutter-lg flex-col gap-gutter-xl">
        <div className="flex items-center justify-between gap-3 p-4 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-3 text-left min-w-0"
          >
            <SafeImage
              src={currentUser.avatar}
              alt={currentUser.handle}
              fallbackLabel={currentUser.handle}
              isAvatar
              className="w-11 h-11 rounded-full object-cover shrink-0 text-[14px]"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-[13px] truncate">@{currentUser.handle}</span>
              <span className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {currentUser.name}
              </span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="text-[12px] font-semibold text-light-secondary dark:text-dark-secondary whitespace-nowrap shrink-0 hover:underline"
          >
            Akun
          </button>
        </div>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-[16px]">Disarankan untuk Anda</h2>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface"
            >
              Jelajahi
            </button>
          </div>

          {suggestedUsers.length === 0 ? (
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Belum ada saran pengguna saat ini.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {suggestedUsers.map((creator) => {
                const isFollowing = Boolean(followingSet[creator.uid]);
                return (
                  <div key={creator.uid} className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onStartDmWith(creator)}
                      className="flex items-center gap-3 min-w-0 text-left"
                    >
                      <SafeImage
                        src={creator.avatar}
                        alt={creator.handle}
                        fallbackLabel={creator.handle}
                        isAvatar
                        className="w-9 h-9 rounded-full object-cover shrink-0 text-[12px]"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-[13px] truncate">@{creator.handle}</span>
                        <span className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {creator.name}
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFollow(creator)}
                      className={`rounded-full px-3.5 py-1 text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        isFollowing
                          ? 'border border-light-outline-variant dark:border-dark-outline-variant'
                          : 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      }`}
                    >
                      {isFollowing ? 'Mengikuti' : 'Ikuti'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {featuredCommunity && (
          <section className="flex flex-col gap-3">
            <h2 className="font-semibold text-[16px]">Komunitas Pilihan</h2>
            <article className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-2">
              <h3 className="font-semibold text-[15px]">{featuredCommunity.name}</h3>
              <p className="text-[13px] leading-[19px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {countKeys(featuredCommunity.members)} anggota · {featuredCommunity.description}
              </p>
              <button
                type="button"
                onClick={() => onToggleCommunity(featuredCommunity)}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-light-secondary dark:text-dark-secondary pt-1 w-fit hover:underline"
              >
                <span>
                  {featuredCommunity.members?.[currentUser.uid]
                    ? 'Sudah Bergabung'
                    : 'Gabung Komunitas'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </article>
          </section>
        )}

        <button
          type="button"
          onClick={() => onNavigate('creator')}
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-4 py-3 flex items-center justify-between hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors text-left"
        >
          <div className="flex flex-col">
            <span className="font-semibold text-[13px]">Dashboard Kreator</span>
            <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {posts.filter((p) => p.authorUid === currentUser.uid).length} KONTEN TERBIT
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
        </button>
      </aside>
    </div>
  );
}
