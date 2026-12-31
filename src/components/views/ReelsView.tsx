import { useState } from 'react';
import {
  Camera,
  Heart,
  MessageCircle,
  Repeat2,
  Send,
  Bookmark,
  Music,
  BadgeCheck,
  ChevronUp,
  ChevronDown,
  X,
} from 'lucide-react';
import type { AppRoute, CommentItem, PostItem, UserProfile } from '../../types/mova';
import { countKeys, formatCountId } from '../../data/movaData';
import { SafeImage } from '../SafeImage';
import { VideoPlayer } from '../VideoPlayer';
import { CommentsPanel } from '../CommentsPanel';
import { MobileBottomNav } from '../NavigationShell';

interface ReelsViewProps {
  currentUser: UserProfile;
  users: UserProfile[];
  reels: PostItem[];
  commentsByPost: Record<string, CommentItem[]>;
  onNavigate: (route: AppRoute) => void;
  onStartCreateReel: () => void;
  onToggleLike: (post: PostItem) => void;
  onToggleBookmark: (post: PostItem) => void;
  onToggleRepost: (post: PostItem) => void;
  onToggleFollowByUid: (uid: string, handle: string) => void;
  onAddComment: (post: PostItem, text: string, parentCommentId?: string | null) => Promise<void> | void;
  onToggleLikeComment?: (post: PostItem, comment: CommentItem) => Promise<void> | void;
  onEditComment?: (post: PostItem, comment: CommentItem, text: string) => Promise<void> | void;
  onDeleteComment?: (post: PostItem, comment: CommentItem) => Promise<void> | void;
  onSharePost: (post: PostItem) => void;
}

export function ReelsView({
  currentUser,
  users,
  reels,
  commentsByPost,
  onNavigate,
  onStartCreateReel,
  onToggleLike,
  onToggleBookmark,
  onToggleRepost,
  onToggleFollowByUid,
  onAddComment,
  onToggleLikeComment,
  onEditComment,
  onDeleteComment,
  onSharePost,
}: ReelsViewProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [muted, setMuted] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [feedMode, setFeedMode] = useState<'untuk-anda' | 'mengikuti'>('untuk-anda');

  const visibleReels =
    feedMode === 'mengikuti'
      ? reels.filter(
          (r) => Boolean(currentUser.following?.[r.authorUid]) || r.authorUid === currentUser.uid
        )
      : reels;

  if (visibleReels.length === 0) {
    return (
      <section className="flex-1 min-h-screen bg-[#0D0F0D] text-white flex flex-col items-center justify-center p-6 text-center gap-4 pb-24">
        <Camera className="w-10 h-10 text-white/60" />
        <h1 className="font-display text-[36px] leading-none">Belum Ada Reels</h1>
        <p className="text-[13px] text-white/70 max-w-xs">
          Unggah video pendek pertama Anda untuk tampil di aliran Reels MOVA.
        </p>
        <button
          type="button"
          onClick={onStartCreateReel}
          className="px-6 py-2.5 rounded-full bg-white text-[#1B1D1B] text-[13px] font-semibold"
        >
          Buat Reels
        </button>
        <MobileBottomNav
          activeRoute="reels"
          onNavigate={onNavigate}
          avatar={currentUser.avatar}
          handle={currentUser.handle}
          cinema
        />
      </section>
    );
  }

  const safeIdx = currentIdx % visibleReels.length;
  const reel = visibleReels[safeIdx];
  const isLiked = Boolean(reel.likes?.[currentUser.uid]);
  const isReposted = Boolean(reel.reposts?.[currentUser.uid]);
  const isBookmarked = Boolean(reel.bookmarks?.[currentUser.uid]);
  const isOwner = reel.authorUid === currentUser.uid;
  const isFollowing = Boolean(currentUser.following?.[reel.authorUid]);
  const comments = commentsByPost[reel.id] || [];

  const goPrev = () => setCurrentIdx((i) => (i - 1 + visibleReels.length) % visibleReels.length);
  const goNext = () => setCurrentIdx((i) => (i + 1) % visibleReels.length);

  return (
    <section className="relative flex-1 min-w-0 h-screen bg-[#0D0F0D] text-white overflow-hidden flex items-center justify-center">
      {/* Top mode switcher */}
      <div className="absolute top-0 inset-x-0 z-30 px-5 py-4 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent">
        <div className="flex items-center gap-5 text-[15px] font-semibold">
          <button
            type="button"
            onClick={() => {
              setFeedMode('untuk-anda');
              setCurrentIdx(0);
            }}
            className={feedMode === 'untuk-anda' ? 'text-white' : 'text-white/55'}
          >
            Untuk Anda
          </button>
          <button
            type="button"
            onClick={() => {
              setFeedMode('mengikuti');
              setCurrentIdx(0);
            }}
            className={feedMode === 'mengikuti' ? 'text-white' : 'text-white/55'}
          >
            Mengikuti
          </button>
        </div>

        <button
          type="button"
          onClick={onStartCreateReel}
          aria-label="Buat Reels"
          className="w-10 h-10 rounded-full bg-white/15 backdrop-blur flex items-center justify-center hover:bg-white/25"
        >
          <Camera className="w-5 h-5" />
        </button>
      </div>

      {/* Main video stage preserving original aspect ratio */}
      <div className="relative w-full h-full max-w-[460px] mx-auto bg-black flex items-center justify-center">
        {reel.mediaAsset?.url ? (
          <VideoPlayer
            key={reel.id}
            src={reel.mediaAsset.url}
            aspectRatio={reel.aspectRatio}
            autoPlayWhenVisible
            loop
            showFullscreen={false}
            mutedOverride={muted}
            onMutedChange={setMuted}
            className="w-full h-full"
          />
        ) : (
          <div className="p-8 text-center">
            <p className="text-[18px]">{reel.caption}</p>
          </div>
        )}

        {/* Right vertical action rail */}
        <div className="absolute right-3 bottom-24 lg:bottom-20 z-30 flex flex-col items-center gap-5">
          <button
            type="button"
            onClick={() => onToggleLike(reel)}
            className="flex flex-col items-center gap-1"
          >
            <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur flex items-center justify-center">
              <Heart
                className={`w-6 h-6 ${isLiked ? 'text-red-500 fill-current' : 'text-white'}`}
              />
            </span>
            <span className="font-mono text-[11px] tabular-nums drop-shadow">
              {formatCountId(Math.max(countKeys(reel.likes), reel.likesCount || 0))}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            className="flex flex-col items-center gap-1"
          >
            <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur flex items-center justify-center">
              <MessageCircle className="w-6 h-6 text-white" />
            </span>
            <span className="font-mono text-[11px] tabular-nums drop-shadow">
              {comments.length || reel.commentsCount || 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onToggleRepost(reel)}
            className="flex flex-col items-center gap-1"
          >
            <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur flex items-center justify-center">
              <Repeat2 className={`w-6 h-6 ${isReposted ? 'text-emerald-400' : 'text-white'}`} />
            </span>
            <span className="font-mono text-[11px] tabular-nums drop-shadow">
              {countKeys(reel.reposts)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSharePost(reel)}
            aria-label="Bagikan Reels"
            className="flex flex-col items-center gap-1"
          >
            <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur flex items-center justify-center">
              <Send className="w-5 h-5 text-white" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(reel)}
            aria-label="Simpan Reels"
            className="w-11 h-11 rounded-full bg-black/45 backdrop-blur flex items-center justify-center"
          >
            <Bookmark className={`w-5 h-5 ${isBookmarked ? 'fill-current text-white' : 'text-white'}`} />
          </button>
        </div>

        {/* Bottom-left metadata overlay */}
        <div className="pointer-events-none absolute left-4 right-20 bottom-20 lg:bottom-14 z-20 space-y-2">
          <div className="pointer-events-auto flex items-center gap-2.5">
            <SafeImage
              src={reel.authorAvatar}
              alt={reel.authorHandle}
              fallbackLabel={reel.authorHandle}
              isAvatar
              className="w-9 h-9 rounded-full object-cover border border-white/40"
            />
            <span className="font-semibold text-[14px] drop-shadow">@{reel.authorHandle}</span>
            {reel.verified && <BadgeCheck className="w-4 h-4 text-sky-400" />}
            {!isOwner && (
              <button
                type="button"
                onClick={() => onToggleFollowByUid(reel.authorUid, reel.authorHandle)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold border ${
                  isFollowing ? 'border-white/40 bg-black/35' : 'border-white bg-white text-black'
                }`}
              >
                {isFollowing ? 'Mengikuti' : 'Ikuti'}
              </button>
            )}
          </div>
          {reel.caption && (
            <p className="text-[13px] leading-snug text-white/95 line-clamp-3 drop-shadow">
              {reel.caption}
            </p>
          )}
          {reel.audioLabel && (
            <div className="inline-flex items-center gap-1.5 text-[11px] text-white/85 drop-shadow">
              <Music className="w-3.5 h-3.5" />
              <span className="truncate max-w-[200px]">{reel.audioLabel}</span>
            </div>
          )}
        </div>
      </div>

      {/* Desktop prev/next controls */}
      {visibleReels.length > 1 && (
        <div className="hidden lg:flex flex-col gap-2 absolute right-8 top-1/2 -translate-y-1/2 z-30">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Reels sebelumnya"
            className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
          >
            <ChevronUp className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Reels berikutnya"
            className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
          >
            <ChevronDown className="w-6 h-6" />
          </button>
        </div>
      )}

      {/* Comments Drawer */}
      {commentsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setCommentsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[75vh] rounded-t-3xl sm:rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
              <h3 className="font-semibold text-[15px]">Komentar ({comments.length})</h3>
              <button
                type="button"
                onClick={() => setCommentsOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <CommentsPanel
                comments={comments}
                currentUid={currentUser.uid}
                users={users}
                allowComments={reel.allowComments}
                onAddComment={(text, parentId) => onAddComment(reel, text, parentId)}
                onToggleLikeComment={
                  onToggleLikeComment ? (c) => onToggleLikeComment(reel, c) : undefined
                }
                onEditComment={
                  onEditComment ? (c, text) => onEditComment(reel, c, text) : undefined
                }
                onDeleteComment={
                  onDeleteComment ? (c) => onDeleteComment(reel, c) : undefined
                }
              />
            </div>
          </div>
        </div>
      )}

      <MobileBottomNav
        activeRoute="reels"
        onNavigate={onNavigate}
        avatar={currentUser.avatar}
        handle={currentUser.handle}
        cinema
      />
    </section>
  );
}
