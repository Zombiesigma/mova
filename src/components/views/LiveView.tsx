import { useState } from 'react';
import {
  ArrowLeft,
  Radio,
  Users,
  Heart,
  Pin,
  SendHorizontal,
  Plus,
  Square,
} from 'lucide-react';
import type { LiveChatMsg, LiveRoom, UserProfile } from '../../types/mova';
import { countKeys, formatClock } from '../../data/movaData';
import { SafeImage } from '../SafeImage';

interface LiveViewProps {
  currentUser: UserProfile;
  liveRooms: LiveRoom[];
  activeRoom: LiveRoom | null;
  comments: LiveChatMsg[];
  onSelectRoom: (roomId: string | null) => void;
  onStartRoom: (title: string) => Promise<void>;
  onEndRoom: (roomId: string) => Promise<void>;
  onSendComment: (roomId: string, text: string) => Promise<void>;
  onSendHeart: (roomId: string) => Promise<void>;
  onPinComment: (roomId: string, text: string) => Promise<void>;
  onClose: () => void;
}

export function LiveView({
  currentUser,
  liveRooms,
  activeRoom,
  comments,
  onSelectRoom,
  onStartRoom,
  onEndRoom,
  onSendComment,
  onSendHeart,
  onPinComment,
  onClose,
}: LiveViewProps) {
  const [title, setTitle] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [creating, setCreating] = useState(false);

  const activeRooms = liveRooms.filter((r) => r.active);
  const isHost = activeRoom?.hostUid === currentUser.uid;

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setCreating(true);
    try {
      await onStartRoom(clean);
      setTitle('');
    } finally {
      setCreating(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');
    await onSendComment(activeRoom.id, text);
  };

  if (!activeRoom) {
    return (
      <section className="flex-1 min-h-screen bg-dark-surface text-dark-on-surface flex flex-col">
        <header className="px-gutter-lg py-gutter-md border-b border-dark-outline-variant flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Kembali"
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-dark-surface-container"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display text-[30px] leading-none">Siaran Langsung</h1>
              <p className="font-mono text-[10px] text-dark-on-surface-variant mt-1">
                {activeRooms.length} RUANG AKTIF
              </p>
            </div>
          </div>
        </header>

        <div className="max-w-3xl w-full mx-auto p-gutter-lg space-y-gutter-xl">
          {/* Start a new live room */}
          <form
            onSubmit={handleStart}
            className="rounded-2xl border border-dark-outline-variant bg-dark-surface-container-low p-gutter-lg space-y-4"
          >
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-dark-secondary" />
              <h2 className="text-[15px] font-semibold">Mulai Siaran Langsung Anda</h2>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul siaran, misal: Ngobrol fotografi malam..."
                className="flex-1 px-4 py-2.5 rounded-full bg-dark-surface-container border border-dark-outline-variant text-[13px] placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-1 focus:ring-dark-primary"
              />
              <button
                type="submit"
                disabled={creating || !title.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-dark-secondary text-dark-on-secondary text-[13px] font-semibold disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>Mulai Live</span>
              </button>
            </div>
          </form>

          {/* Active rooms list */}
          <div className="space-y-3">
            <h3 className="font-mono text-[11px] uppercase tracking-wider text-dark-on-surface-variant">
              Sedang Tayang Sekarang
            </h3>
            {activeRooms.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-dark-outline-variant p-10 text-center space-y-2">
                <Radio className="w-7 h-7 mx-auto text-dark-on-surface-variant opacity-60" />
                <p className="text-[14px] font-semibold">Belum ada siaran langsung aktif</p>
                <p className="text-[12px] text-dark-on-surface-variant">
                  Jadilah yang pertama membuka ruang siaran langsung di MOVA.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {activeRooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => onSelectRoom(room.id)}
                    className="rounded-2xl border border-dark-outline-variant bg-dark-surface-container-low p-5 text-left hover:border-dark-primary transition-colors space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-dark-secondary text-dark-on-secondary px-2.5 py-0.5 font-mono text-[10px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        LIVE
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-dark-on-surface-variant">
                        <Users className="w-3.5 h-3.5" />
                        {countKeys(room.viewers)}
                      </span>
                    </div>
                    <p className="font-display text-[26px] leading-tight line-clamp-2">
                      {room.title}
                    </p>
                    <div className="flex items-center gap-2">
                      <SafeImage
                        src={room.hostAvatar}
                        alt={room.hostHandle}
                        fallbackLabel={room.hostHandle}
                        isAvatar
                        className="w-7 h-7 rounded-full object-cover text-[10px]"
                      />
                      <span className="font-mono text-[11px] text-dark-on-surface-variant">
                        @{room.hostHandle}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="fixed inset-0 z-50 bg-[#0D0F0D] text-dark-on-surface flex flex-col lg:flex-row">
      {/* Stage */}
      <div className="flex-1 flex flex-col justify-between p-5 lg:p-8 relative bg-gradient-to-b from-[#1A1C1A] to-[#0D0F0D]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onSelectRoom(null)}
              aria-label="Kembali ke daftar live"
              className="w-9 h-9 rounded-full bg-black/40 flex items-center justify-center hover:bg-black/60"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <SafeImage
              src={activeRoom.hostAvatar}
              alt={activeRoom.hostHandle}
              fallbackLabel={activeRoom.hostHandle}
              isAvatar
              className="w-10 h-10 rounded-full object-cover border border-dark-secondary"
            />
            <div className="min-w-0">
              <p className="text-[14px] font-semibold truncate">@{activeRoom.hostHandle}</p>
              <p className="text-[12px] text-dark-on-surface-variant truncate">{activeRoom.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-dark-secondary text-dark-on-secondary px-2.5 py-1 font-mono text-[10px]">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              LIVE
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 font-mono text-[11px] tabular-nums">
              <Users className="w-3.5 h-3.5" />
              {countKeys(activeRoom.viewers)}
            </span>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 px-4">
          <div className="w-24 h-24 rounded-full border-2 border-dark-secondary/60 flex items-center justify-center">
            <Radio className="w-10 h-10 text-dark-secondary animate-pulse" />
          </div>
          <h2 className="font-display text-[36px] lg:text-[48px] leading-tight max-w-xl">
            {activeRoom.title}
          </h2>
          <p className="font-mono text-[11px] text-dark-on-surface-variant">
            {activeRoom.likesCount || 0} SUKA · RUANG FIRESTORE
          </p>
        </div>

        <div className="flex items-center justify-between gap-3">
          {activeRoom.pinnedComment ? (
            <div className="inline-flex items-center gap-2 rounded-full bg-black/50 border border-dark-outline-variant px-4 py-2 text-[12px] max-w-[70%] truncate">
              <Pin className="w-3.5 h-3.5 text-dark-primary shrink-0" />
              <span className="truncate">{activeRoom.pinnedComment}</span>
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void onSendHeart(activeRoom.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-dark-surface-container-high hover:bg-dark-secondary transition-colors text-[12px] font-semibold"
            >
              <Heart className="w-4 h-4 fill-current text-dark-secondary" />
              <span className="font-mono tabular-nums">{activeRoom.likesCount || 0}</span>
            </button>
            {isHost && (
              <button
                type="button"
                onClick={() => void onEndRoom(activeRoom.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-secondary text-light-on-secondary text-[12px] font-semibold"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Akhiri Siaran</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Chat */}
      <aside className="w-full lg:w-[360px] h-[42vh] lg:h-full border-t lg:border-t-0 lg:border-l border-dark-outline-variant bg-dark-surface-container-lowest flex flex-col">
        <div className="px-4 py-3 border-b border-dark-outline-variant font-mono text-[11px] uppercase tracking-wider text-dark-on-surface-variant">
          Obrolan Langsung ({comments.length})
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {comments.length === 0 ? (
            <p className="text-[12px] text-dark-on-surface-variant text-center mt-8">
              Belum ada komentar. Mulai percakapan di ruang siaran ini.
            </p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex items-start gap-2.5 group">
                <SafeImage
                  src={c.authorAvatar}
                  alt={c.authorHandle}
                  fallbackLabel={c.authorHandle}
                  isAvatar
                  className="w-7 h-7 rounded-full object-cover text-[9px] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[12px] font-semibold">@{c.authorHandle}</span>
                    <span className="font-mono text-[9px] text-dark-on-surface-variant">
                      {formatClock(c.createdAt)}
                    </span>
                  </div>
                  <p className="text-[13px] text-dark-on-surface/90 break-words">{c.text}</p>
                </div>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => void onPinComment(activeRoom.id, `${c.authorHandle}: ${c.text}`)}
                    title="Sematkan komentar"
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-dark-surface-container"
                  >
                    <Pin className="w-3.5 h-3.5 text-dark-primary" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
        <form onSubmit={handleSend} className="p-3 border-t border-dark-outline-variant flex gap-2">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Tulis komentar..."
            className="flex-1 min-w-0 px-4 py-2 rounded-full bg-dark-surface-container text-[13px] placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-1 focus:ring-dark-primary"
          />
          <button
            type="submit"
            disabled={!chatInput.trim()}
            className="w-9 h-9 rounded-full bg-dark-primary text-dark-on-primary flex items-center justify-center disabled:opacity-40"
          >
            <SendHorizontal className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </section>
  );
}
