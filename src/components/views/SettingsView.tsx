import { useState } from 'react';
import {
  ArrowLeft,
  Lock,
  Moon,
  Sun,
  Download,
  LogOut,
  SlidersHorizontal,
  User,
  Star,
  Archive,
  Bell,
  HelpCircle,
  Shield,
  FileText,
  Info,
  ChevronRight,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import type { AppRoute, UserPrefs, UserProfile } from '../../types/mova';
import { INTEREST_TOPICS } from '../../data/movaData';

interface SettingsViewProps {
  currentUser: UserProfile;
  prefs: UserPrefs;
  onTogglePrivate: () => Promise<void>;
  onToggleDark: () => Promise<void>;
  onToggleHiddenTopic: (topic: string) => Promise<void>;
  onToggleQuietHours: () => Promise<void>;
  onToggleLanguage: () => Promise<void>;
  onExportData: () => void;
  onSignOut: () => Promise<void>;
  onNavigate: (route: AppRoute) => void;
  onToast: (msg: string) => void;
}

export function SettingsView({
  currentUser,
  prefs,
  onTogglePrivate,
  onToggleDark,
  onToggleHiddenTopic,
  onToggleQuietHours,
  onToggleLanguage,
  onExportData,
  onSignOut,
  onNavigate,
  onToast,
}: SettingsViewProps) {
  const [infoModal, setInfoModal] = useState<'help' | 'terms' | 'privacy' | 'about' | null>(null);

  return (
    <section className="flex-1 min-w-0 max-w-2xl mx-auto w-full pb-28 lg:pb-12">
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
          <p className="text-[12px] text-light-on-surface-variant mt-0.5">
            @{currentUser.handle}
          </p>
        </div>
      </header>

      <div className="p-gutter-lg space-y-6">
        {/* Akun */}
        <div className="space-y-2">
          <h2 className="px-1 text-[12px] font-semibold uppercase tracking-wider text-light-on-surface-variant">
            Akun &amp; Story
          </h2>
          <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            <button
              type="button"
              onClick={() => onNavigate('edit-profile')}
              className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
            >
              <div className="flex items-center gap-3">
                <User className="w-5 h-5 text-light-on-surface-variant shrink-0" />
                <div>
                  <p className="text-[14px] font-semibold">Edit Profil</p>
                  <p className="text-[12px] text-light-on-surface-variant">
                    Foto profil, nama, username, bio, dan tautan.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-light-on-surface-variant" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('close-friends')}
              className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
            >
              <div className="flex items-center gap-3">
                <Star className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-[14px] font-semibold">Teman Dekat &amp; Privasi Story</p>
                  <p className="text-[12px] text-light-on-surface-variant">
                    Kelola daftar teman dekat dan akun yang disembunyikan.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-light-on-surface-variant" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('story-archive')}
              className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
            >
              <div className="flex items-center gap-3">
                <Archive className="w-5 h-5 text-light-on-surface-variant shrink-0" />
                <div>
                  <p className="text-[14px] font-semibold">Arsip Story</p>
                  <p className="text-[12px] text-light-on-surface-variant">
                    Lihat kembali Story lama dan buat Sorotan profil.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-light-on-surface-variant" />
            </button>

            {currentUser.email && (
              <div className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] text-light-on-surface-variant">Email Akun</p>
                  <p className="text-[13px] font-medium truncate">{currentUser.email}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-[11px] font-semibold">
                  Aktif
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Privasi, Notifikasi & Tampilan */}
        <div className="space-y-2">
          <h2 className="px-1 text-[12px] font-semibold uppercase tracking-wider text-light-on-surface-variant">
            Preferensi
          </h2>
          <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            <div className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Lock className="w-5 h-5 text-light-on-surface-variant shrink-0" />
                <div>
                  <p className="text-[14px] font-semibold">Akun Privat</p>
                  <p className="text-[12px] text-light-on-surface-variant">
                    Hanya pengikut yang disetujui dapat melihat konten Anda.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onTogglePrivate()}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors ${
                  currentUser.isPrivate
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant'
                }`}
              >
                {currentUser.isPrivate ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>

            <div className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Bell className="w-5 h-5 text-light-on-surface-variant shrink-0" />
                <div>
                  <p className="text-[14px] font-semibold">Mode Senyap Notifikasi</p>
                  <p className="text-[12px] text-light-on-surface-variant">
                    Jeda sementara pemberitahuan saat Anda ingin fokus.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onToggleQuietHours()}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors ${
                  prefs.quietHours
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant'
                }`}
              >
                {prefs.quietHours ? 'Aktif' : 'Nonaktif'}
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
                  <p className="text-[14px] font-semibold">Tampilan</p>
                  <p className="text-[12px] text-light-on-surface-variant">
                    Pilih tema terang atau gelap sesuai kenyamanan Anda.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onToggleDark()}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors ${
                  prefs.darkMode
                    ? 'bg-dark-primary text-dark-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant'
                }`}
              >
                {prefs.darkMode ? 'Gelap' : 'Terang'}
              </button>
            </div>

            <div className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Globe className="w-5 h-5 text-light-on-surface-variant shrink-0" />
                <div>
                  <p className="text-[14px] font-semibold">Bahasa Aplikasi</p>
                  <p className="text-[12px] text-light-on-surface-variant">
                    Bahasa antarmuka yang digunakan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onToggleLanguage()}
                className="px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface"
              >
                {prefs.language === 'en' ? 'English' : 'Indonesia'}
              </button>
            </div>
          </div>
        </div>

        {/* Filter Topik */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 space-y-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-light-on-surface-variant" />
            <h2 className="text-[14px] font-semibold">Sembunyikan Topik dari Beranda</h2>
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

        {/* Bantuan & Informasi */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
          <button
            type="button"
            onClick={onExportData}
            className="w-full p-4 flex items-center gap-3 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
          >
            <Download className="w-5 h-5 text-light-on-surface-variant" />
            <div>
              <p className="text-[14px] font-semibold">Unduh Salinan Data</p>
              <p className="text-[12px] text-light-on-surface-variant">
                Simpan profil dan daftar postingan Anda dalam satu file.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setInfoModal('help')}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <span className="flex items-center gap-3 text-[14px] font-semibold">
              <HelpCircle className="w-5 h-5 text-light-on-surface-variant" /> Pusat Bantuan
            </span>
            <ChevronRight className="w-4 h-4 text-light-on-surface-variant" />
          </button>

          <button
            type="button"
            onClick={() => setInfoModal('terms')}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <span className="flex items-center gap-3 text-[14px] font-semibold">
              <FileText className="w-5 h-5 text-light-on-surface-variant" /> Ketentuan Layanan
            </span>
            <ChevronRight className="w-4 h-4 text-light-on-surface-variant" />
          </button>

          <button
            type="button"
            onClick={() => setInfoModal('privacy')}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <span className="flex items-center gap-3 text-[14px] font-semibold">
              <Shield className="w-5 h-5 text-light-on-surface-variant" /> Kebijakan Privasi
            </span>
            <ChevronRight className="w-4 h-4 text-light-on-surface-variant" />
          </button>

          <button
            type="button"
            onClick={() => setInfoModal('about')}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <span className="flex items-center gap-3 text-[14px] font-semibold">
              <Info className="w-5 h-5 text-light-on-surface-variant" /> Tentang MOVA
            </span>
            <ChevronRight className="w-4 h-4 text-light-on-surface-variant" />
          </button>

          {currentUser.isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="w-full p-4 flex items-center gap-3 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
            >
              <ShieldCheck className="w-5 h-5 text-light-on-surface-variant" />
              <div>
                <p className="text-[14px] font-semibold">Panel Moderasi</p>
                <p className="text-[12px] text-light-on-surface-variant">
                  Tinjau laporan komunitas.
                </p>
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onToast('Keluar dari akun...');
              void onSignOut();
            }}
            className="w-full p-4 flex items-center gap-3 text-left text-light-secondary hover:bg-light-secondary/10 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <div>
              <p className="text-[14px] font-semibold">Keluar</p>
              <p className="text-[12px] opacity-80">Keluar dari akun @{currentUser.handle}</p>
            </div>
          </button>
        </div>
      </div>

      {infoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setInfoModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 space-y-3"
          >
            <h3 className="font-display text-[28px] leading-none">
              {infoModal === 'help'
                ? 'Pusat Bantuan'
                : infoModal === 'terms'
                  ? 'Ketentuan Layanan'
                  : infoModal === 'privacy'
                    ? 'Kebijakan Privasi'
                    : 'Tentang MOVA'}
            </h3>
            <p className="text-[13px] leading-relaxed text-light-on-surface-variant">
              {infoModal === 'help' &&
                'Gunakan menu Laporkan pada postingan jika menemukan konten yang melanggar. Untuk kendala akun, periksa pengaturan privasi atau keluar lalu masuk kembali.'}
              {infoModal === 'terms' &&
                'Dengan menggunakan MOVA, Anda setuju untuk membagikan konten yang menghormati sesama pengguna, bebas dari ujaran kebencian, dan mematuhi hak cipta.'}
              {infoModal === 'privacy' &&
                'Data profil, pesan, Story, dan preferensi Anda dilindungi sesuai pengaturan visibilitas akun yang Anda pilih. Anda dapat mengunduh salinan data kapan saja.'}
              {infoModal === 'about' &&
                'MOVA adalah ruang sosial visual editorial untuk berbagi momen, cerita 24 jam, video pendek, komunitas, dan percakapan langsung.'}
            </p>
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="mt-2 w-full py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
