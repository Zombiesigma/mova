import { useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Users,
  Radio,
  AlertTriangle,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type {
  AppRoute,
  FeatureFlag,
  LiveRoom,
  ModerationItem,
  UserProfile,
} from '../../types/mova';
import { formatRelativeTime } from '../../data/movaData';

interface AdminDashboardViewProps {
  users: Record<string, UserProfile>;
  liveRooms: LiveRoom[];
  moderationQueue: ModerationItem[];
  featureFlags: FeatureFlag[];
  onUpdateModeration: (item: ModerationItem, status: ModerationItem['status']) => Promise<void>;
  onToggleFlag: (flag: FeatureFlag) => Promise<void>;
  onCreateFlag: (name: string, meta: string) => Promise<void>;
  onDeleteFlag: (id: string) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export function AdminDashboardView({
  users,
  liveRooms,
  moderationQueue,
  featureFlags,
  onUpdateModeration,
  onToggleFlag,
  onCreateFlag,
  onDeleteFlag,
  onNavigate,
}: AdminDashboardViewProps) {
  const [flagName, setFlagName] = useState('');
  const [flagMeta, setFlagMeta] = useState('');

  const userList = Object.values(users);
  const pendingCount = moderationQueue.filter((m) => m.status === 'pending').length;
  const activeLives = liveRooms.filter((r) => r.active).length;

  const handleAddFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagName.trim()) return;
    await onCreateFlag(flagName.trim(), flagMeta.trim() || 'Aktif di Firestore');
    setFlagName('');
    setFlagMeta('');
  };

  return (
    <section className="flex-1 min-w-0 max-w-5xl mx-auto w-full pb-24 lg:pb-12">
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="Kembali"
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-display text-[30px] leading-none">Admin & Moderasi</h1>
          <p className="font-mono text-[10px] text-light-on-surface-variant mt-1">
            REALTIME FIREBASE DATABASE CONSOLE
          </p>
        </div>
      </header>

      <div className="p-gutter-lg space-y-6">
        {/* Live system KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                Pengguna Terdaftar
              </p>
              <p className="font-display text-[38px] leading-none mt-1 tabular-nums">
                {userList.length}
              </p>
            </div>
            <Users className="w-6 h-6 text-light-on-surface-variant" />
          </div>

          <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                Laporan Pending
              </p>
              <p className="font-display text-[38px] leading-none mt-1 tabular-nums text-light-secondary">
                {pendingCount}
              </p>
            </div>
            <AlertTriangle className="w-6 h-6 text-light-secondary" />
          </div>

          <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                Live Room Aktif
              </p>
              <p className="font-display text-[38px] leading-none mt-1 tabular-nums">
                {activeLives}
              </p>
            </div>
            <Radio className="w-6 h-6 text-light-on-surface-variant" />
          </div>
        </div>

        {/* Moderation queue */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden">
          <div className="px-5 py-3.5 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-light-primary dark:text-dark-primary" />
            <h2 className="text-[14px] font-semibold">Antrean Moderasi ({moderationQueue.length})</h2>
          </div>
          {moderationQueue.length === 0 ? (
            <p className="p-8 text-center text-[13px] text-light-on-surface-variant">
              Belum ada laporan masuk. Semua bersih.
            </p>
          ) : (
            <div className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {moderationQueue.map((item) => (
                <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-[10px] uppercase ${
                          item.badgeTone === 'error'
                            ? 'bg-light-secondary/15 text-light-secondary'
                            : 'bg-light-surface-container text-light-on-surface-variant'
                        }`}
                      >
                        {item.badge}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                        STATUS: {item.status} · {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-[14px] font-semibold">{item.title}</p>
                    <p className="text-[12px] text-light-on-surface-variant">{item.detail}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onUpdateModeration(item, 'approved')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[12px] hover:bg-light-surface-container-low"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Biarkan
                    </button>
                    <button
                      type="button"
                      onClick={() => void onUpdateModeration(item, 'removed')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-secondary text-light-on-secondary text-[12px]"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Feature flags */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden">
          <div className="px-5 py-3.5 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <h2 className="text-[14px] font-semibold">Feature Flags (Firestore)</h2>
          </div>

          <form onSubmit={handleAddFlag} className="p-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={flagName}
              onChange={(e) => setFlagName(e.target.value)}
              placeholder="Nama flag, misal: reels_hd_upload"
              className="flex-1 px-3.5 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] focus:outline-none"
            />
            <input
              type="text"
              value={flagMeta}
              onChange={(e) => setFlagMeta(e.target.value)}
              placeholder="Keterangan singkat..."
              className="flex-1 px-3.5 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!flagName.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[12px] font-semibold disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              Tambah
            </button>
          </form>

          {featureFlags.length === 0 ? (
            <p className="p-6 text-center text-[13px] text-light-on-surface-variant">
              Belum ada feature flag. Tambahkan flag baru di atas.
            </p>
          ) : (
            <div className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {featureFlags.map((flag) => (
                <div key={flag.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[13px] font-semibold truncate">{flag.name}</p>
                    <p className="text-[12px] text-light-on-surface-variant truncate">{flag.meta}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onToggleFlag(flag)}
                      className={`px-3 py-1 rounded-full font-mono text-[10px] font-semibold ${
                        flag.enabled
                          ? 'bg-emerald-600 text-white'
                          : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      {flag.enabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteFlag(flag.id)}
                      aria-label="Hapus flag"
                      className="p-1.5 rounded-full hover:bg-light-surface-container-low text-light-on-surface-variant hover:text-light-secondary"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Registered users */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden">
          <div className="px-5 py-3.5 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <h2 className="text-[14px] font-semibold">Pengguna Terdaftar ({userList.length})</h2>
          </div>
          {userList.length === 0 ? (
            <p className="p-6 text-center text-[13px] text-light-on-surface-variant">
              Belum ada data pengguna.
            </p>
          ) : (
            <div className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {userList.map((u) => (
                <div key={u.uid} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold truncate">{u.name}</p>
                    <p className="font-mono text-[11px] text-light-on-surface-variant truncate">
                      @{u.handle} · {u.email}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] text-light-on-surface-variant shrink-0">
                    {u.isPrivate ? 'PRIVAT' : 'PUBLIK'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
