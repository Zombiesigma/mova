import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Search,
  SquarePen,
  Phone,
  Video,
  Image as ImageIcon,
  Paperclip,
  Mic,
  Square,
  SendHorizontal,
  Lock,
  FileText,
  Download,
  Loader2,
  X,
  MessageCircle,
} from 'lucide-react';
import type {
  AppRoute,
  DmMessage,
  DmThread,
  MediaAssetRef,
  SharedContentRef,
  UserProfile,
} from '../../types/mova';
import { formatClock, formatFileSize, formatRelativeTime } from '../../data/movaData';
import { uploadMedia } from '../../lib/mediaService';
import { SafeImage } from '../SafeImage';

interface MessagesViewProps {
  currentUser: UserProfile;
  users: Record<string, UserProfile>;
  threads: DmThread[];
  activeThreadId: string | null;
  messages: DmMessage[];
  onSelectThread: (threadId: string) => void;
  onStartDirectChat: (targetUid: string) => void;
  onSendMessage: (
    threadId: string,
    payload: {
      type: DmMessage['type'];
      text?: string;
      mediaAsset?: MediaAssetRef;
      sharedRef?: SharedContentRef;
      duration?: string;
    }
  ) => Promise<void>;
  onOpenSharedRef?: (ref: SharedContentRef) => void;
  onStartCall: (targetUser: UserProfile, mode: 'audio' | 'video') => void;
  onNavigate: (route: AppRoute) => void;
  onToast: (msg: string) => void;
}

export function MessagesView({
  currentUser,
  users,
  threads,
  activeThreadId,
  messages,
  onSelectThread,
  onStartDirectChat,
  onSendMessage,
  onOpenSharedRef,
  onStartCall,
  onNavigate,
  onToast,
}: MessagesViewProps) {
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(activeThreadId));
  const [showNewChat, setShowNewChat] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeThreadId]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  const getOtherUser = (thread: DmThread): UserProfile | null => {
    const otherUid = Object.keys(thread.participantUids || {}).find((id) => id !== currentUser.uid);
    return otherUid ? users[otherUid] || null : null;
  };

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  const activePeer = activeThread ? getOtherUser(activeThread) : null;

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...threads]
      .sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0))
      .filter((t) => {
        if (!q) return true;
        const peer = getOtherUser(t);
        const name = (t.name || peer?.name || peer?.handle || '').toLowerCase();
        return name.includes(q) || (t.lastMessageText || '').toLowerCase().includes(q);
      });
  }, [threads, search, users, currentUser.uid]);

  const availableUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return Object.values(users).filter((u) => {
      if (u.uid === currentUser.uid) return false;
      if (!q) return true;
      return (
        u.handle.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, currentUser.uid]);

  const handleSendText = async () => {
    const trimmed = draft.trim();
    if (!trimmed || !activeThread) return;
    setDraft('');
    try {
      await onSendMessage(activeThread.id, { type: 'text', text: trimmed });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    }
  };

  const handleUploadAttachment = async (file: File, forceKind?: 'media' | 'file') => {
    if (!activeThread) return;
    setUploading(true);
    try {
      const isImage = file.type.startsWith('image/');
      const isVideo = file.type.startsWith('video/');
      const isAudio = file.type.startsWith('audio/');
      const folder =
        forceKind === 'file'
          ? 'files'
          : isAudio
            ? 'voice'
            : isImage || isVideo
              ? 'messages'
              : 'files';

      const asset = await uploadMedia(file, folder, file.name);
      const msgType: DmMessage['type'] = isImage
        ? 'photo'
        : isVideo
          ? 'video'
          : isAudio
            ? 'voice'
            : 'file';

      await onSendMessage(activeThread.id, {
        type: msgType,
        mediaAsset: asset,
        text: msgType === 'file' ? file.name : undefined,
      });
      onToast('Lampiran terkirim.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunggah lampiran.');
    } finally {
      setUploading(false);
    }
  };

  const startVoiceRecording = async () => {
    if (!activeThread || isRecording || uploading) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const elapsed = recordSeconds;
        setIsRecording(false);
        setRecordSeconds(0);

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) return;

        const mm = String(Math.floor(elapsed / 60)).padStart(1, '0');
        const ss = String(elapsed % 60).padStart(2, '0');
        setUploading(true);
        try {
          const ext = (recorder.mimeType || '').includes('mp4') ? 'm4a' : 'webm';
          const asset = await uploadMedia(blob, 'voice', `voice_${Date.now()}.${ext}`);
          await onSendMessage(activeThread.id, {
            type: 'voice',
            mediaAsset: asset,
            duration: `${mm}:${ss}`,
          });
          onToast('Pesan suara terkirim.');
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Gagal mengirim voice note.');
        } finally {
          setUploading(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      onToast('Izin mikrofon ditolak atau perangkat tidak tersedia.');
    }
  };

  const stopVoiceRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  return (
    <section className="flex flex-1 min-w-0 h-screen lg:h-screen bg-light-surface dark:bg-dark-surface overflow-hidden">
      {/* Thread list */}
      <aside
        className={`${
          mobileShowChat ? 'hidden lg:flex' : 'flex'
        } flex-col w-full lg:w-[340px] shrink-0 border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest`}
      >
        <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              aria-label="Kembali ke Beranda"
              className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display text-[28px] leading-none text-light-on-surface dark:text-dark-on-surface">
                Pesan
              </h1>
              <p className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                @{currentUser.handle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowNewChat(true)}
            aria-label="Mulai percakapan baru"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary hover:opacity-90 transition-opacity"
          >
            <SquarePen className="w-4 h-4" />
          </button>
        </header>

        <div className="p-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div className="relative">
            <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari percakapan..."
              className="w-full pl-9 pr-3 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-1 focus:ring-light-primary"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
          {filteredThreads.length === 0 ? (
            <div className="p-gutter-xl flex flex-col items-center justify-center text-center gap-3 mt-10">
              <div className="w-12 h-12 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center">
                <MessageCircle className="w-5 h-5 text-light-on-surface-variant" />
              </div>
              <p className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                Belum ada percakapan
              </p>
              <p className="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-[220px]">
                Mulai obrolan baru dengan pengguna terdaftar di MOVA.
              </p>
              <button
                type="button"
                onClick={() => setShowNewChat(true)}
                className="mt-1 px-4 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[12px] font-semibold"
              >
                Cari Pengguna
              </button>
            </div>
          ) : (
            filteredThreads.map((t) => {
              const peer = getOtherUser(t);
              const isSelected = t.id === activeThreadId;
              const unread = t.unreadBy?.[currentUser.uid] || 0;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectThread(t.id);
                    setMobileShowChat(true);
                  }}
                  className={`w-full px-gutter-lg py-gutter-md flex items-center gap-3 text-left transition-colors ${
                    isSelected
                      ? 'bg-light-surface-container-low dark:bg-dark-surface-container-high'
                      : 'hover:bg-light-surface-container-low/60 dark:hover:bg-dark-surface-container/60'
                  }`}
                >
                  <SafeImage
                    src={peer?.avatar}
                    alt={peer?.handle || t.name || 'chat'}
                    fallbackLabel={peer?.handle || t.name || '?'}
                    isAvatar
                    className="w-11 h-11 rounded-full object-cover shrink-0 border border-light-outline-variant dark:border-dark-outline-variant"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                        {t.name || peer?.name || peer?.handle || 'Pengguna'}
                      </span>
                      <span className="font-mono text-[10px] text-light-on-surface-variant shrink-0">
                        {formatRelativeTime(t.lastMessageAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className="text-[12px] text-light-on-surface-variant truncate">
                        {t.lastMessageText || 'Belum ada pesan'}
                      </p>
                      {unread > 0 && (
                        <span className="rounded-full bg-light-secondary text-light-on-secondary px-1.5 py-0.5 font-mono text-[10px] tabular-nums shrink-0">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Chat Panel */}
      <div
        className={`${
          mobileShowChat ? 'flex' : 'hidden lg:flex'
        } flex-1 flex-col min-w-0 h-full bg-light-surface dark:bg-dark-surface`}
      >
        {!activeThread ? (
          <div className="flex-1 flex flex-col items-center justify-center p-gutter-xl text-center gap-3">
            <div className="w-14 h-14 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center">
              <MessageCircle className="w-6 h-6 text-light-on-surface-variant" />
            </div>
            <h2 className="font-display text-[32px] leading-tight text-light-on-surface dark:text-dark-on-surface">
              Pilih Percakapan
            </h2>
            <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
              Kirim pesan teks, foto, video, pesan suara, atau bagikan postingan secara langsung.
            </p>
            <button
              type="button"
              onClick={() => setShowNewChat(true)}
              className="mt-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold"
            >
              Mulai Chat Baru
            </button>
          </div>
        ) : (
          <>
            <header className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  aria-label="Kembali ke daftar pesan"
                  className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <SafeImage
                  src={activePeer?.avatar}
                  alt={activePeer?.handle || 'chat'}
                  fallbackLabel={activePeer?.handle || activeThread.name || '?'}
                  isAvatar
                  className="w-10 h-10 rounded-full object-cover shrink-0 border border-light-outline-variant dark:border-dark-outline-variant"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                    {activeThread.name || activePeer?.name || activePeer?.handle || 'Percakapan'}
                  </p>
                  <p className="flex items-center gap-1 font-mono text-[10px] text-light-on-surface-variant truncate">
                    <Lock className="w-3 h-3" />
                    <span>@{activePeer?.handle || 'pengguna'}</span>
                  </p>
                </div>
              </div>

              {activePeer && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartCall(activePeer, 'audio')}
                    aria-label="Panggilan suara"
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface"
                  >
                    <Phone className="w-[18px] h-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCall(activePeer, 'video')}
                    aria-label="Panggilan video"
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface"
                  >
                    <Video className="w-[18px] h-[18px]" />
                  </button>
                </div>
              )}
            </header>

            {/* Messages list */}
            <div className="flex-1 overflow-y-auto px-gutter-lg py-gutter-lg space-y-3">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center">
                  <p className="text-[13px] text-light-on-surface-variant">
                    Belum ada pesan di sini. Sapa @{activePeer?.handle || 'teman'} sekarang.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const mine = msg.senderUid === currentUser.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[78%] sm:max-w-[65%] rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed ${
                          mine
                            ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary rounded-br-sm'
                            : 'bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container dark:text-dark-on-surface rounded-bl-sm'
                        }`}
                      >
                        {(msg.type === 'story_reply' || msg.type === 'shared_content') && msg.sharedRef && (
                          <button
                            type="button"
                            onClick={() => onOpenSharedRef?.(msg.sharedRef!)}
                            className={`mb-2 w-full rounded-xl overflow-hidden text-left border ${
                              mine ? 'border-white/25 bg-black/15' : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container-low'
                            }`}
                          >
                            <div className="px-3 py-1.5 text-[10px] font-mono uppercase opacity-80">
                              {msg.type === 'story_reply'
                                ? `Membalas Story @${msg.sharedRef.authorHandle}`
                                : msg.sharedRef.kind === 'reel'
                                  ? `Reels · @${msg.sharedRef.authorHandle}`
                                  : msg.sharedRef.kind === 'story'
                                    ? `Story · @${msg.sharedRef.authorHandle}`
                                    : `Postingan · @${msg.sharedRef.authorHandle}`}
                            </div>
                            {msg.sharedRef.previewUrl && (
                              <div className="max-h-48 overflow-hidden bg-black">
                                {msg.sharedRef.mediaKind === 'video' ? (
                                  <video
                                    src={msg.sharedRef.previewUrl}
                                    muted
                                    playsInline
                                    className="w-full max-h-48 object-cover"
                                  />
                                ) : (
                                  <SafeImage
                                    src={msg.sharedRef.previewUrl}
                                    alt=""
                                    className="w-full max-h-48 object-cover"
                                  />
                                )}
                              </div>
                            )}
                            {msg.sharedRef.caption && (
                              <p className="px-3 py-2 text-[12px] line-clamp-2 opacity-90">
                                {msg.sharedRef.caption}
                              </p>
                            )}
                          </button>
                        )}

                        {msg.type === 'photo' && msg.mediaAsset && (
                          <SafeImage
                            src={msg.mediaAsset.url}
                            alt={msg.mediaAsset.fileName}
                            className="rounded-xl max-h-72 w-full object-contain bg-black/10"
                          />
                        )}

                        {msg.type === 'video' && msg.mediaAsset && (
                          <video
                            src={msg.mediaAsset.url}
                            controls
                            playsInline
                            className="rounded-xl max-h-72 w-full bg-black object-contain"
                          />
                        )}

                        {msg.type === 'voice' && msg.mediaAsset && (
                          <div className="space-y-1.5 min-w-[220px]">
                            <div className="flex items-center justify-between font-mono text-[10px] opacity-80">
                              <span>VOICE NOTE</span>
                              <span>{msg.duration || 'AUDIO'}</span>
                            </div>
                            <audio src={msg.mediaAsset.url} controls className="w-full h-9" />
                          </div>
                        )}

                        {msg.type === 'file' && msg.mediaAsset && (
                          <a
                            href={msg.mediaAsset.url}
                            download={msg.mediaAsset.fileName}
                            className="flex items-center gap-3 py-1 hover:opacity-85 transition-opacity"
                          >
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                mine
                                  ? 'bg-white/15'
                                  : 'bg-light-surface-container-highest dark:bg-dark-surface-container-high'
                              }`}
                            >
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[12px] font-semibold truncate">
                                {msg.mediaAsset.fileName}
                              </p>
                              <p className="font-mono text-[10px] opacity-75">
                                {formatFileSize(msg.mediaAsset.size)}
                              </p>
                            </div>
                            <Download className="w-4 h-4 shrink-0 opacity-80" />
                          </a>
                        )}

                        {msg.text && msg.type !== 'file' && <p className="break-words">{msg.text}</p>}
                      </div>
                      <span className="font-mono text-[10px] text-light-on-surface-variant mt-1 px-1">
                        {formatClock(msg.createdAt)}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <div className="px-gutter-md py-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
              {uploading && (
                <div className="mb-2 flex items-center gap-2 font-mono text-[11px] text-light-primary dark:text-dark-primary">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Mengirim media...</span>
                </div>
              )}

              <input
                ref={mediaInputRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleUploadAttachment(file, 'media');
                }}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.zip,.json,.doc,.docx,.xls,.xlsx,audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleUploadAttachment(file, 'file');
                }}
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={uploading || isRecording}
                  onClick={() => mediaInputRef.current?.click()}
                  aria-label="Kirim foto atau video"
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container text-light-on-surface-variant disabled:opacity-40"
                >
                  <ImageIcon className="w-[18px] h-[18px]" />
                </button>
                <button
                  type="button"
                  disabled={uploading || isRecording}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Kirim file"
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container text-light-on-surface-variant disabled:opacity-40"
                >
                  <Paperclip className="w-[18px] h-[18px]" />
                </button>

                {isRecording ? (
                  <div className="flex-1 flex items-center justify-between px-4 py-2 rounded-full bg-light-secondary/15 text-light-secondary">
                    <span className="font-mono text-[12px] flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-light-secondary animate-pulse" />
                      Merekam {Math.floor(recordSeconds / 60)}:
                      {String(recordSeconds % 60).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={stopVoiceRecording}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-secondary text-light-on-secondary text-[12px] font-semibold"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Kirim
                    </button>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendText();
                      }
                    }}
                    placeholder="Tulis pesan..."
                    className="flex-1 min-w-0 px-4 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-1 focus:ring-light-primary"
                  />
                )}

                {!isRecording && !draft.trim() ? (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => void startVoiceRecording()}
                    aria-label="Rekam voice note"
                    className="w-9 h-9 rounded-full flex items-center justify-center bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface hover:bg-light-secondary hover:text-light-on-secondary transition-colors disabled:opacity-40"
                  >
                    <Mic className="w-[18px] h-[18px]" />
                  </button>
                ) : !isRecording ? (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => void handleSendText()}
                    aria-label="Kirim pesan"
                    className="w-9 h-9 rounded-full flex items-center justify-center bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary hover:opacity-90 disabled:opacity-40"
                  >
                    <SendHorizontal className="w-[17px] h-[17px]" />
                  </button>
                ) : null}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modal: New Chat */}
      {showNewChat && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
            <div className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
              <h3 className="font-display text-[26px] leading-none text-light-on-surface dark:text-dark-on-surface">
                Pesan Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowNewChat(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-b border-light-outline-variant dark:border-dark-outline-variant">
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Cari username atau nama..."
                className="w-full px-4 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] focus:outline-none focus:ring-1 focus:ring-light-primary"
              />
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {availableUsers.length === 0 ? (
                <p className="p-6 text-center text-[13px] text-light-on-surface-variant">
                  Belum ada pengguna lain yang ditemukan.
                </p>
              ) : (
                availableUsers.map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => {
                      setShowNewChat(false);
                      setMobileShowChat(true);
                      onStartDirectChat(u.uid);
                    }}
                    className="w-full px-5 py-3 flex items-center gap-3 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
                  >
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
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
