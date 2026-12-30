import {
  ArrowLeft,
  Lock,
  Moon,
  Sun,
  Download,
  LogOut,
  ShieldCheck,
  MonitorSmartphone,
  SlidersHorizontal,
} from 'lucide-react';
import type { AppRoute, UserPrefs, UserProfile } from '../../types/mova';
import { INTEREST_TOPICS } from '../../data/movaData';

interface SettingsViewProps {
  currentUser: UserProfile;
  prefs: UserPrefs;
  onTogglePrivate: () => Promise<void>;
  onToggleDark: () => Promise<void>;
  onToggleHiddenTopic: (topic: string) => Promise<void>;
  onExportData: () => void;
  onSignOut: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export function SettingsView({
  currentUser,
  prefs,
  onTogglePrivate,
  onToggleDark,
  onToggleHiddenTopic,
  onExportData,
  onSignOut,
  onNavigate,
}: SettingsViewProps) {
  const browserInfo =
    typeof navigator !== 'undefined' ? navigator.userAgent : 'Browser saat ini';

  return (
    <section className="flex-1 min-w-0 max-w-2xl mx-auto w-full pb-24 lg:pb-12">
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          aria-label="Kembali"
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-display text-[30px] leading-none">Pengaturan</h1>
          <p className="font-mono text-[10px] text-light-on-surface-variant mt-1">
            PRIVASI & ALGORITMA · @{currentUser.handle}
          </p>
        </div>
      </header>

      <div className="p-gutter-lg space-y-6">
        {/* Privasi & Tampilan */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
          <div className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Lock className="w-5 h-5 text-light-on-surface-variant shrink-0" />
              <div>
                <p className="text-[14px] font-semibold">Akun Privat</p>
                <p className="text-[12px] text-light-on-surface-variant">
                  Hanya pengikut yang disetujui dapat mengikuti Anda.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onTogglePrivate()}
              className={`px-3.5 py-1.5 rounded-full font-mono text-[11px] font-semibold transition-colors ${
                currentUser.isPrivate
                  ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant'
              }`}
            >
              {currentUser.isPrivate ? 'AKTIF' : 'NONAKTIF'}
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {prefs.darkMode ? (
                <Moon className="w-5 h-5 text-light-on-surface-variant shrink-0" />
              ) : (
                <Sun className="w-5 h-5 text-light-on-surface-variant shrink-0" />
              )}
              <div>
                <p className="text-[14px] font-semibold">Tema Gelap</p>
                <p className="text-[12px] text-light-on-surface-variant">
                  Disinkronkan ke akun Firestore Anda.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onToggleDark()}
              className={`px-3.5 py-1.5 rounded-full font-mono text-[11px] font-semibold transition-colors ${
                prefs.darkMode
                  ? 'bg-dark-primary text-dark-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant'
              }`}
            >
              {prefs.darkMode ? 'GELAP' : 'TERANG'}
            </button>
          </div>
        </div>

        {/* Filter Algoritma */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 space-y-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-light-on-surface-variant" />
            <h2 className="text-[14px] font-semibold">Sembunyikan Topik dari Feed</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {INTEREST_TOPICS.map((topic) => {
              const hidden = Boolean(prefs.hiddenTopics?.[topic]);
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => void onToggleHiddenTopic(topic)}
                  className={`px-3.5 py-1.5 rounded-full text-[12px] border transition-colors ${
                    hidden
                      ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                      : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant hover:border-light-primary'
                  }`}
                >
                  {hidden ? `Disembunyikan: ${topic}` : topic}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sesi Browser Saat Ini */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 space-y-2">
          <div className="flex items-center gap-2">
            <MonitorSmartphone className="w-4 h-4 text-light-on-surface-variant" />
            <h2 className="text-[14px] font-semibold">Sesi Perangkat Ini</h2>
          </div>
          <p className="font-mono text-[11px] text-light-on-surface-variant break-all">
            {browserInfo}
          </p>
          <p className="text-[12px] text-light-on-surface-variant">
            Email terautentikasi: <span className="font-medium">{currentUser.email}</span>
          </p>
        </div>

        {/* Aksi */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
          <button
            type="button"
            onClick={onExportData}
            className="w-full p-4 flex items-center gap-3 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
          >
            <Download className="w-5 h-5 text-light-on-surface-variant" />
            <div>
              <p className="text-[14px] font-semibold">Unduh Data Akun (JSON)</p>
              <p className="text-[12px] text-light-on-surface-variant">
                Ekspor profil, postingan, dan preferensi asli Anda dari Firestore.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="w-full p-4 flex items-center gap-3 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
          >
            <ShieldCheck className="w-5 h-5 text-light-on-surface-variant" />
            <div>
              <p className="text-[14px] font-semibold">Konsol Admin & Moderasi</p>
              <p className="text-[12px] text-light-on-surface-variant">
                Tinjau laporan dan konfigurasi feature flag realtime.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full p-4 flex items-center gap-3 text-left text-light-secondary hover:bg-light-secondary/10 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <div>
              <p className="text-[14px] font-semibold">Keluar dari Akun</p>
              <p className="text-[12px] opacity-80">Akhiri sesi Firebase Authentication Anda.</p>
            </div>
          </button>
        </div>
      </div>
    </section>
  );
}
