import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Heart,
  MessageCircle,
  UserPlus,
  Radio,
  ShieldAlert,
  Moon,
  Check,
  X,
} from 'lucide-react';
import type { AppRoute, FollowRequest, NotificationItem } from '../../types/mova';
import { formatRelativeTime } from '../../data/movaData';
import { SafeImage } from '../SafeImage';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  followRequests: FollowRequest[];
  quietHours: boolean;
  onToggleQuietHours: () => void;
  onMarkAllRead: () => void;
  onAcceptRequest: (req: FollowRequest) => void;
  onDismissRequest: (fromUid: string) => void;
  onNavigate: (route: AppRoute) => void;
}

type NotifFilter = 'semua' | 'interaksi' | 'mengikuti' | 'sistem';

export function NotificationsView({
  notifications,
  followRequests,
  quietHours,
  onToggleQuietHours,
  onMarkAllRead,
  onAcceptRequest,
  onDismissRequest,
  onNavigate,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<NotifFilter>('semua');

  const filtered = useMemo(() => {
    const sorted = [...notifications].sort((a, b) => b.createdAt - a.createdAt);
    if (filter === 'semua') return sorted;
    if (filter === 'interaksi') {
      return sorted.filter((n) => n.type === 'like' || n.type === 'comment' || n.type === 'mention');
    }
    if (filter === 'mengikuti') {
      return sorted.filter((n) => n.type === 'follow');
    }
    return sorted.filter((n) => n.type === 'security' || n.type === 'live');
  }, [notifications, filter]);

  const iconFor = (type: NotificationItem['type']) => {
    if (type === 'like') return <Heart className="w-4 h-4 text-light-secondary" />;
    if (type === 'comment' || type === 'mention')
      return <MessageCircle className="w-4 h-4 text-light-primary dark:text-dark-primary" />;
    if (type === 'follow') return <UserPlus className="w-4 h-4 text-light-on-surface dark:text-dark-on-surface" />;
    if (type === 'live') return <Radio className="w-4 h-4 text-light-secondary" />;
    return <ShieldAlert className="w-4 h-4 text-light-on-surface-variant" />;
  };

  return (
    <section className="flex-1 min-w-0 max-w-3xl mx-auto w-full pb-24 lg:pb-12">
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="Kembali"
            className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-[30px] leading-none text-light-on-surface dark:text-dark-on-surface">
              Notifikasi
            </h1>
            <p className="font-mono text-[10px] text-light-on-surface-variant mt-1">
              AKTIVITAS REALTIME
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleQuietHours}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono border transition-colors ${
              quietHours
                ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-dark-primary dark:text-dark-on-primary dark:border-dark-primary'
                : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>{quietHours ? 'SENYAP ON' : 'SENYAP OFF'}</span>
          </button>
          {notifications.some((n) => !n.read) && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-[12px] font-semibold text-light-primary dark:text-dark-primary hover:underline px-2"
            >
              Tandai Dibaca
            </button>
          )}
        </div>
      </header>

      <div className="px-gutter-lg pt-gutter-md flex items-center gap-2 overflow-x-auto no-scrollbar">
        {(
          [
            ['semua', 'Semua'],
            ['interaksi', 'Interaksi'],
            ['mengikuti', 'Pengikut'],
            ['sistem', 'Sistem & Live'],
          ] as [NotifFilter, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-4 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors ${
              filter === key
                ? 'bg-light-on-surface text-light-surface dark:bg-dark-on-surface dark:text-dark-surface'
                : 'bg-light-surface-container-low text-light-on-surface-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Follow requests */}
      {followRequests.length > 0 && (
        <div className="px-gutter-lg pt-gutter-lg space-y-2">
          <h2 className="font-mono text-[11px] uppercase tracking-wider text-light-on-surface-variant">
            Permintaan Mengikuti ({followRequests.length})
          </h2>
          <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {followRequests.map((req) => (
              <div key={req.fromUid} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <SafeImage
                    src={req.avatar}
                    alt={req.handle}
                    fallbackLabel={req.handle}
                    isAvatar
                    className="w-10 h-10 rounded-full object-cover shrink-0 border border-light-outline-variant dark:border-dark-outline-variant"
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold truncate">{req.name}</p>
                    <p className="font-mono text-[11px] text-light-on-surface-variant truncate">
                      @{req.handle}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAcceptRequest(req)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[12px] font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Terima
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissRequest(req.fromUid)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[12px]"
                  >
                    <X className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* List */}
      <div className="px-gutter-lg pt-gutter-lg">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-12 text-center space-y-2">
            <Bell className="w-7 h-7 mx-auto text-light-on-surface-variant opacity-60" />
            <p className="text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface">
              Belum ada notifikasi
            </p>
            <p className="text-[12px] text-light-on-surface-variant">
              Interaksi suka, komentar, dan pengikut baru akan muncul di sini secara realtime.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
            {filtered.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start gap-3 ${
                  !n.read ? 'bg-light-primary/5 dark:bg-dark-primary/10' : ''
                }`}
              >
                <div className="relative shrink-0">
                  <SafeImage
                    src={n.actorAvatar}
                    alt={n.actorHandle}
                    fallbackLabel={n.actorHandle}
                    isAvatar
                    className="w-10 h-10 rounded-full object-cover border border-light-outline-variant dark:border-dark-outline-variant"
                  />
                  <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low flex items-center justify-center border border-light-outline-variant dark:border-dark-outline-variant">
                    {iconFor(n.type)}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-light-on-surface dark:text-dark-on-surface">
                    <span className="font-semibold">@{n.actorHandle}</span> {n.text}
                  </p>
                  <p className="font-mono text-[10px] text-light-on-surface-variant mt-1">
                    {formatRelativeTime(n.createdAt)}
                  </p>
                </div>
                {!n.read && (
                  <span className="w-2 h-2 rounded-full bg-light-secondary shrink-0 mt-2" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
