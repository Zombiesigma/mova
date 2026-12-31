import { useMemo, useState } from 'react';
import { X, Search, Check, Send, Link2, Share2, Loader2 } from 'lucide-react';
import type { SharedContentRef, UserProfile } from '../types/mova';
import { SafeImage } from './SafeImage';

interface ShareSheetModalProps {
  open: boolean;
  item: SharedContentRef | null;
  currentUser: UserProfile;
  users: UserProfile[];
  onClose: () => void;
  onSendToUsers: (
    recipientUids: string[],
    item: SharedContentRef,
    note: string
  ) => Promise<void>;
  onCopyLink?: (item: SharedContentRef) => void;
  onToast: (msg: string) => void;
}

export function ShareSheetModal({
  open,
  item,
  currentUser,
  users,
  onClose,
  onSendToUsers,
  onCopyLink,
  onToast,
}: ShareSheetModalProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users
      .filter((u) => u.uid !== currentUser.uid)
      .filter((u) => {
        if (!q) return true;
        return u.handle.toLowerCase().includes(q) || u.name.toLowerCase().includes(q);
      });
  }, [users, currentUser.uid, query]);

  if (!open || !item) return null;

  const toggleUser = (uid: string) => {
    setSelected((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSend = async () => {
    if (selected.length === 0 || sending) return;
    setSending(true);
    try {
      await onSendToUsers(selected, item, note.trim());
      setSelected([]);
      setNote('');
      setQuery('');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membagikan konten.');
    } finally {
      setSending(false);
    }
  };

  const handleNativeShare = async () => {
    const shareUrl = `${window.location.origin}/?${item.kind}=${encodeURIComponent(item.id)}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `MOVA · @${item.authorHandle}`,
          text: item.caption || `Lihat ${item.kind} dari @${item.authorHandle} di MOVA`,
          url: shareUrl,
        });
        return;
      } catch {
        // user canceled native share
      }
    }
    if (onCopyLink) {
      onCopyLink(item);
    } else {
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      onToast('Tautan disalin.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Bagikan konten"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
          <div>
            <h3 className="font-display text-[26px] leading-none text-light-on-surface dark:text-dark-on-surface">
              Bagikan ke Pesan
            </h3>
            <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 truncate">
              {item.kind === 'reel' ? 'Reels' : item.kind === 'story' ? 'Story' : 'Postingan'} dari @
              {item.authorHandle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content preview pill */}
        <div className="px-5 pt-3 flex items-center gap-3">
          {item.previewUrl ? (
            <div className="w-12 h-12 rounded-lg overflow-hidden bg-black shrink-0 border border-light-outline-variant dark:border-dark-outline-variant">
              {item.mediaKind === 'video' ? (
                <video src={item.previewUrl} muted playsInline className="w-full h-full object-cover" />
              ) : (
                <SafeImage src={item.previewUrl} alt="Pratinjau" className="w-full h-full object-cover" />
              )}
            </div>
          ) : (
            <div className="w-12 h-12 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center shrink-0 font-mono text-[10px] uppercase">
              {item.kind}
            </div>
          )}
          <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2 flex-1">
            {item.caption || `Bagikan ${item.kind} dari @${item.authorHandle}`}
          </p>
        </div>

        {/* Search */}
        <div className="px-5 py-3">
          <div className="relative">
            <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari pengguna..."
              className="w-full pl-9 pr-4 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-1 focus:ring-light-primary"
            />
          </div>
        </div>

        {/* User list */}
        <div className="flex-1 overflow-y-auto px-3 pb-2 space-y-0.5 min-h-[160px]">
          {candidates.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Pengguna tidak ditemukan.
            </p>
          ) : (
            candidates.map((u) => {
              const checked = selected.includes(u.uid);
              return (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => toggleUser(u.uid)}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                    checked
                      ? 'bg-light-primary/10 dark:bg-dark-primary/15'
                      : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={u.avatar}
                      alt={u.handle}
                      fallbackLabel={u.handle}
                      isAvatar
                      className="w-10 h-10 rounded-full object-cover shrink-0 border border-light-outline-variant dark:border-dark-outline-variant"
                    />
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                        {u.name}
                      </p>
                      <p className="font-mono text-[11px] text-light-on-surface-variant truncate">
                        @{u.handle}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-light-primary border-light-primary text-light-on-primary dark:bg-dark-primary dark:border-dark-primary dark:text-dark-on-primary'
                        : 'border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 py-3.5 border-t border-light-outline-variant dark:border-dark-outline-variant space-y-2.5 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
          {selected.length > 0 && (
            <div className="space-y-2">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Tambahkan pesan (opsional)..."
                className="w-full px-4 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleSend()}
                className="w-full py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Kirim ke {selected.length} penerima</span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (onCopyLink) onCopyLink(item);
                else {
                  const url = `${window.location.origin}/?${item.kind}=${encodeURIComponent(item.id)}`;
                  void navigator.clipboard?.writeText(url).catch(() => {});
                  onToast('Tautan disalin.');
                }
              }}
              className="flex-1 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
            >
              <Link2 className="w-3.5 h-3.5" />
              Salin tautan
            </button>
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="flex-1 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
            >
              <Share2 className="w-3.5 h-3.5" />
              Bagikan lainnya
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
