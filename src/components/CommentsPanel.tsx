import { FormEvent, useMemo, useState } from 'react';
import { Heart, Pencil, Trash2, Check, X, CornerDownRight } from 'lucide-react';
import type { CommentItem, UserProfile } from '../types/mova';
import { countKeys, formatRelativeTime } from '../data/movaData';
import { SafeImage } from './SafeImage';

interface CommentsPanelProps {
  comments: CommentItem[];
  currentUid: string;
  users: UserProfile[];
  allowComments: boolean;
  onAddComment: (text: string, parentCommentId?: string | null) => Promise<void> | void;
  onToggleLikeComment?: (comment: CommentItem) => Promise<void> | void;
  onEditComment?: (comment: CommentItem, newText: string) => Promise<void> | void;
  onDeleteComment?: (comment: CommentItem) => Promise<void> | void;
  compact?: boolean;
}

const PAGE_SIZE = 15;

export function CommentsPanel({
  comments,
  currentUid,
  users,
  allowComments,
  onAddComment,
  onToggleLikeComment,
  onEditComment,
  onDeleteComment,
  compact = false,
}: CommentsPanelProps) {
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [submitting, setSubmitting] = useState(false);

  const topLevel = useMemo(
    () =>
      comments
        .filter((c) => !c.parentCommentId)
        .sort((a, b) => a.createdAt - b.createdAt),
    [comments]
  );

  const repliesByParent = useMemo(() => {
    const map: Record<string, CommentItem[]> = {};
    comments.forEach((c) => {
      if (c.parentCommentId) {
        if (!map[c.parentCommentId]) map[c.parentCommentId] = [];
        map[c.parentCommentId].push(c);
      }
    });
    Object.values(map).forEach((list) => list.sort((a, b) => a.createdAt - b.createdAt));
    return map;
  }, [comments]);

  // Mention autocomplete detection
  const mentionQuery = useMemo(() => {
    const m = draft.match(/(?:^|\s)@([a-zA-Z0-9._]{0,20})$/);
    return m ? m[1].toLowerCase() : null;
  }, [draft]);

  const mentionMatches = useMemo(() => {
    if (mentionQuery === null) return [];
    return users
      .filter((u) => u.handle.toLowerCase().includes(mentionQuery))
      .slice(0, 5);
  }, [users, mentionQuery]);

  const applyMention = (handle: string) => {
    setDraft((prev) => prev.replace(/(^|\s)@[a-zA-Z0-9._]{0,20}$/, `$1@${handle} `));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || submitting) return;
    setSubmitting(true);
    try {
      await onAddComment(clean, replyTo ? replyTo.parentCommentId || replyTo.id : null);
      setDraft('');
      setReplyTo(null);
    } finally {
      setSubmitting(false);
    }
  };

  const renderComment = (c: CommentItem, isReply = false) => {
    const isMine = c.authorUid === currentUid;
    const isLiked = Boolean(c.likes?.[currentUid]);
    const likeTotal = countKeys(c.likes);
    const isEditing = editingId === c.id;

    return (
      <div key={c.id} className={`flex items-start gap-2.5 ${isReply ? 'ml-9 mt-2.5' : ''}`}>
        <SafeImage
          src={c.authorAvatar}
          alt={c.authorHandle}
          fallbackLabel={c.authorHandle}
          isAvatar
          className={`${isReply ? 'w-6 h-6' : 'w-7 h-7'} rounded-full object-cover shrink-0 mt-0.5 text-[10px]`}
        />
        <div className="flex-1 min-w-0">
          {isEditing ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                autoFocus
                className="flex-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent px-3 py-1 text-[12px] focus:outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  const trimmed = editDraft.trim();
                  if (trimmed && onEditComment) await onEditComment(c, trimmed);
                  setEditingId(null);
                }}
                aria-label="Simpan komentar"
                className="p-1 text-emerald-600"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                aria-label="Batal"
                className="p-1 text-light-on-surface-variant"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <p className="text-[13px] leading-[19px] text-light-on-surface dark:text-dark-on-surface break-words">
              <span className="font-semibold mr-1.5">@{c.authorHandle}</span>
              {c.text.split(/(@[a-zA-Z0-9._]+)/g).map((part, idx) =>
                part.startsWith('@') ? (
                  <span key={idx} className="text-light-secondary dark:text-dark-secondary font-medium">
                    {part}
                  </span>
                ) : (
                  <span key={idx}>{part}</span>
                )
              )}
            </p>
          )}

          <div className="flex items-center gap-3 mt-1 font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span>
              {formatRelativeTime(c.createdAt)}
              {c.editedAt ? ' · diedit' : ''}
            </span>
            {allowComments && (
              <button
                type="button"
                onClick={() => {
                  setReplyTo(c);
                  if (!draft.startsWith(`@${c.authorHandle}`)) {
                    setDraft(`@${c.authorHandle} `);
                  }
                }}
                className="hover:text-light-on-surface dark:hover:text-dark-on-surface font-semibold"
              >
                Balas
              </button>
            )}
            {likeTotal > 0 && <span>{likeTotal} suka</span>}
            {isMine && onEditComment && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(c.id);
                  setEditDraft(c.text);
                }}
                aria-label="Edit komentar"
                className="hover:text-light-on-surface dark:hover:text-dark-on-surface"
              >
                <Pencil className="w-3 h-3" />
              </button>
            )}
            {isMine && onDeleteComment && (
              <button
                type="button"
                onClick={() => void onDeleteComment(c)}
                aria-label="Hapus komentar"
                className="hover:text-light-secondary"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {onToggleLikeComment && (
          <button
            type="button"
            onClick={() => void onToggleLikeComment(c)}
            aria-label={isLiked ? 'Batal suka komentar' : 'Suka komentar'}
            className="p-1 shrink-0 text-light-on-surface-variant hover:text-light-secondary"
          >
            <Heart
              className={`w-3.5 h-3.5 ${
                isLiked ? 'text-light-secondary dark:text-dark-secondary fill-current' : ''
              }`}
            />
          </button>
        )}
      </div>
    );
  };

  const visibleTop = topLevel.slice(0, visibleCount);

  return (
    <div className="flex flex-col gap-3">
      {topLevel.length === 0 ? (
        <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Belum ada komentar. Jadilah yang pertama menulis.
        </p>
      ) : (
        <div className="space-y-3.5">
          {visibleTop.map((c) => {
            const replies = repliesByParent[c.id] || [];
            return (
              <div key={c.id}>
                {renderComment(c, false)}
                {replies.map((r) => renderComment(r, true))}
              </div>
            );
          })}
          {topLevel.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
              className="text-[12px] font-semibold text-light-primary dark:text-dark-primary hover:underline"
            >
              Muat lebih banyak ({topLevel.length - visibleCount} tersisa)
            </button>
          )}
        </div>
      )}

      {allowComments && (
        <div className={`pt-2 ${compact ? '' : 'border-t border-light-outline-variant dark:border-dark-outline-variant'} space-y-2 relative`}>
          {replyTo && (
            <div className="flex items-center justify-between px-3 py-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container text-[11px] text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <CornerDownRight className="w-3 h-3" />
                Membalas <strong>@{replyTo.authorHandle}</strong>
              </span>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                aria-label="Batal balas"
                className="p-0.5 hover:text-light-on-surface"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {mentionMatches.length > 0 && (
            <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high shadow-md divide-y divide-light-outline-variant/50 overflow-hidden">
              {mentionMatches.map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => applyMention(u.handle)}
                  className="w-full px-3 py-2 flex items-center gap-2 text-left text-[12px] hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                >
                  <SafeImage
                    src={u.avatar}
                    alt={u.handle}
                    fallbackLabel={u.handle}
                    isAvatar
                    className="w-6 h-6 rounded-full object-cover"
                  />
                  <span className="font-semibold">@{u.handle}</span>
                  <span className="text-light-on-surface-variant truncate">{u.name}</span>
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={replyTo ? `Balas @${replyTo.authorHandle}...` : 'Tulis komentar...'}
              className="flex-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-4 py-2 text-[13px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
            <button
              type="submit"
              disabled={submitting || !draft.trim()}
              className="rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary px-4 py-2 text-[12px] font-semibold whitespace-nowrap disabled:opacity-50"
            >
              Kirim
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
