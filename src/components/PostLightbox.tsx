import { useState } from 'react';
import {
  X,
  Heart,
  MessageCircle,
  Repeat2,
  Bookmark,
  Send,
  BadgeCheck,
  Trash2,
  Flag,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { CommentItem, PostItem, UserProfile } from '../types/mova';
import { countKeys, formatCountId, formatRelativeTime } from '../data/movaData';
import { SafeImage } from './SafeImage';
import { VideoPlayer } from './VideoPlayer';
import { AdaptiveMediaFrame } from './AdaptiveMediaFrame';
import { CommentsPanel } from './CommentsPanel';

interface PostLightboxProps {
  post: PostItem | null;
  comments: CommentItem[];
  currentUid: string;
  users: UserProfile[];
  onClose: () => void;
  onToggleLike: (post: PostItem) => void;
  onToggleBookmark: (post: PostItem) => void;
  onToggleRepost: (post: PostItem) => void;
  onAddComment: (post: PostItem, text: string, parentCommentId?: string | null) => Promise<void> | void;
  onToggleLikeComment?: (post: PostItem, comment: CommentItem) => Promise<void> | void;
  onEditComment?: (post: PostItem, comment: CommentItem, text: string) => Promise<void> | void;
  onDeleteComment?: (post: PostItem, comment: CommentItem) => Promise<void> | void;
  onDeletePost?: (post: PostItem) => void;
  onReportPost?: (post: PostItem) => void;
  onShare: (post: PostItem) => void;
}

export function PostLightbox({
  post,
  comments,
  currentUid,
  users,
  onClose,
  onToggleLike,
  onToggleBookmark,
  onToggleRepost,
  onAddComment,
  onToggleLikeComment,
  onEditComment,
  onDeleteComment,
  onDeletePost,
  onReportPost,
  onShare,
}: PostLightboxProps) {
  const [slideIdx, setSlideIdx] = useState(0);

  if (!post) return null;

  const mediaList =
    post.mediaAssets && post.mediaAssets.length > 0
      ? post.mediaAssets
      : post.mediaAsset
        ? [post.mediaAsset]
        : [];
  const activeMedia = mediaList[Math.min(slideIdx, Math.max(0, mediaList.length - 1))];

  const isLiked = Boolean(post.likes?.[currentUid]);
  const isReposted = Boolean(post.reposts?.[currentUid]);
  const isBookmarked = Boolean(post.bookmarks?.[currentUid]);
  const isOwner = post.authorUid === currentUid;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Postingan oleh ${post.authorHandle}`}
    >
      <div
        className="w-full max-w-[960px] max-h-[92vh] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
        onClick={(e) => e.stopPropagation()}
      >
        {activeMedia ? (
          <div className="relative bg-neutral-950 flex items-center justify-center min-h-[260px] max-h-[52vh] md:max-h-[92vh]">
            {activeMedia.kind === 'video' ? (
              <VideoPlayer
                src={activeMedia.url}
                aspectRatio={post.aspectRatio}
                autoPlayWhenVisible
                className="w-full h-full max-h-[92vh]"
              />
            ) : (
              <AdaptiveMediaFrame
                src={activeMedia.url}
                alt={post.imageAlt || post.caption}
                aspectRatio={post.aspectRatio}
                containAlways
                maxHeightClass="max-h-[52vh] md:max-h-[92vh]"
                className="h-full bg-neutral-950"
              />
            )}

            {mediaList.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={slideIdx === 0}
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  aria-label="Sebelumnya"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center disabled:opacity-30"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  disabled={slideIdx >= mediaList.length - 1}
                  onClick={() => setSlideIdx((i) => Math.min(mediaList.length - 1, i + 1))}
                  aria-label="Berikutnya"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center disabled:opacity-30"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5">
                  {mediaList.map((m, i) => (
                    <span
                      key={m.id}
                      className={`w-2 h-2 rounded-full ${
                        i === slideIdx ? 'bg-white' : 'bg-white/40'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="bg-light-surface-container-low dark:bg-dark-surface-container p-8 flex items-center justify-center">
            <p className="text-[18px] leading-relaxed text-light-on-surface dark:text-dark-on-surface">
              {post.caption}
            </p>
          </div>
        )}

        <div className="flex flex-col max-h-[48vh] md:max-h-[92vh]">
          <div className="px-4 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <SafeImage
                src={post.authorAvatar}
                alt={post.authorHandle}
                fallbackLabel={post.authorHandle}
                isAvatar
                className="w-9 h-9 rounded-full object-cover shrink-0 text-[12px]"
              />
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-semibold text-[13px] truncate">@{post.authorHandle}</span>
                  {post.verified && (
                    <BadgeCheck className="w-3.5 h-3.5 text-light-secondary dark:text-dark-secondary shrink-0" />
                  )}
                </div>
                <span className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {post.location || formatRelativeTime(post.createdAt)}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {isOwner && onDeletePost && (
                <button
                  type="button"
                  onClick={() => {
                    onDeletePost(post);
                    onClose();
                  }}
                  aria-label="Hapus postingan"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-light-error hover:bg-light-error-container/50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              {!isOwner && onReportPost && (
                <button
                  type="button"
                  onClick={() => onReportPost(post)}
                  aria-label="Laporkan postingan"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low"
                >
                  <Flag className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
            {post.caption && (
              <p className="text-[14px] leading-[21px] text-light-on-surface dark:text-dark-on-surface">
                <span className="font-semibold mr-1.5">@{post.authorHandle}</span>
                {post.caption}
              </p>
            )}

            <div className="border-t border-light-outline-variant dark:border-dark-outline-variant pt-3">
              <CommentsPanel
                comments={comments}
                currentUid={currentUid}
                users={users}
                allowComments={post.allowComments}
                onAddComment={(text, parentId) => onAddComment(post, text, parentId)}
                onToggleLikeComment={
                  onToggleLikeComment ? (c) => onToggleLikeComment(post, c) : undefined
                }
                onEditComment={
                  onEditComment ? (c, text) => onEditComment(post, c, text) : undefined
                }
                onDeleteComment={
                  onDeleteComment ? (c) => onDeleteComment(post, c) : undefined
                }
              />
            </div>
          </div>

          <div className="border-t border-light-outline-variant dark:border-dark-outline-variant px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onToggleLike(post)}
                className="inline-flex items-center gap-1.5"
              >
                <Heart
                  className={`w-5 h-5 ${
                    isLiked ? 'text-light-secondary dark:text-dark-secondary fill-current' : ''
                  }`}
                />
                <span className="font-mono text-[12px] tabular-nums">
                  {formatCountId(Math.max(countKeys(post.likes), post.likesCount || 0))}
                </span>
              </button>
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="w-5 h-5" />
                <span className="font-mono text-[12px] tabular-nums">{comments.length}</span>
              </span>
              <button
                type="button"
                onClick={() => onToggleRepost(post)}
                className={`inline-flex items-center gap-1.5 ${
                  isReposted ? 'text-success font-semibold' : ''
                }`}
              >
                <Repeat2 className="w-5 h-5" />
                <span className="font-mono text-[12px] tabular-nums">
                  {countKeys(post.reposts)}
                </span>
              </button>
              <button type="button" onClick={() => onShare(post)} aria-label="Bagikan">
                <Send className="w-5 h-5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => onToggleBookmark(post)}
              aria-label="Simpan"
            >
              <Bookmark className={`w-5 h-5 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
