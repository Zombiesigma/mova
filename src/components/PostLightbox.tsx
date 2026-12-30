import { useState, FormEvent } from 'react';
import { X, Heart, MessageCircle, Repeat2, Bookmark, Send, BadgeCheck, Trash2, Flag } from 'lucide-react';
import type { CommentItem, PostItem } from '../types/mova';
import { countKeys, formatCountId, formatRelativeTime } from '../data/movaData';
import { SafeImage } from './SafeImage';

interface PostLightboxProps {
  post: PostItem | null;
  comments: CommentItem[];
  currentUid: string;
  onClose: () => void;
  onToggleLike: (post: PostItem) => void;
  onToggleBookmark: (post: PostItem) => void;
  onToggleRepost: (post: PostItem) => void;
  onAddComment: (post: PostItem, text: string) => void;
  onDeletePost?: (post: PostItem) => void;
  onReportPost?: (post: PostItem) => void;
  onShare: (post: PostItem) => void;
}

export function PostLightbox({
  post,
  comments,
  currentUid,
  onClose,
  onToggleLike,
  onToggleBookmark,
  onToggleRepost,
  onAddComment,
  onDeletePost,
  onReportPost,
  onShare,
}: PostLightboxProps) {
  const [commentText, setCommentText] = useState('');

  if (!post) return null;

  const isLiked = Boolean(post.likes?.[currentUid]);
  const isReposted = Boolean(post.reposts?.[currentUid]);
  const isBookmarked = Boolean(post.bookmarks?.[currentUid]);
  const isOwner = post.authorUid === currentUid;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) return;
    onAddComment(post, trimmed);
    setCommentText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Postingan oleh ${post.authorHandle}`}
    >
      <div
        className="w-full max-w-[920px] max-h-[90vh] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
        onClick={(e) => e.stopPropagation()}
      >
        {post.mediaAsset ? (
          <div className="bg-dark-surface flex items-center justify-center min-h-[260px] max-h-[55vh] md:max-h-[90vh]">
            {post.mediaAsset.kind === 'video' ? (
              <video
                src={post.mediaAsset.url}
                controls
                playsInline
                className="w-full h-full max-h-[90vh] object-contain bg-black"
              />
            ) : (
              <SafeImage
                src={post.mediaAsset.url}
                alt={post.imageAlt || post.caption}
                className="w-full h-full object-cover"
              />
            )}
          </div>
        ) : (
          <div className="bg-light-surface-container-low dark:bg-dark-surface-container p-8 flex items-center justify-center">
            <p className="text-[18px] leading-relaxed text-light-on-surface dark:text-dark-on-surface">
              {post.caption}
            </p>
          </div>
        )}

        <div className="flex flex-col max-h-[50vh] md:max-h-[90vh]">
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
            <p className="text-[14px] leading-[21px] text-light-on-surface dark:text-dark-on-surface">
              <span className="font-semibold mr-1.5">@{post.authorHandle}</span>
              {post.caption}
            </p>

            {post.mediaAsset && (
              <p className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                ASSET ID: {post.mediaAsset.id} · {post.mediaAsset.repo}
              </p>
            )}

            <div className="border-t border-light-outline-variant dark:border-dark-outline-variant pt-3 flex flex-col gap-3">
              {comments.length === 0 ? (
                <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Belum ada komentar. Jadilah yang pertama membalas.
                </p>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="flex items-start gap-2.5">
                    <SafeImage
                      src={comment.authorAvatar}
                      alt={comment.authorHandle}
                      fallbackLabel={comment.authorHandle}
                      isAvatar
                      className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5 text-[10px]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] leading-[19px]">
                        <span className="font-semibold mr-1.5">@{comment.authorHandle}</span>
                        {comment.text}
                      </p>
                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {formatRelativeTime(comment.createdAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="border-t border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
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
                    {formatCountId(countKeys(post.likes))}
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

            {post.allowComments && (
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Tulis komentar..."
                  className="flex-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-4 py-2 text-[13px] focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                />
                <button
                  type="submit"
                  className="rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary px-4 py-2 text-[12px] font-semibold whitespace-nowrap"
                >
                  Kirim
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
