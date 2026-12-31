import {
  Home,
  Compass,
  Clapperboard,
  MessageCircle,
  Bell,
  BarChart3,
  PlusCircle,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  Moon,
} from 'lucide-react';
import type { AppRoute } from '../types/mova';
import { SafeImage } from './SafeImage';

interface DesktopRailProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  avatar?: string;
  handle: string;
  unreadMessages: number;
  unreadNotifications: number;
  darkMode: boolean;
  onToggleDark: () => void;
  isAdmin?: boolean;
}

export function DesktopLeftRail({
  activeRoute,
  onNavigate,
  avatar,
  handle,
  unreadMessages,
  unreadNotifications,
  darkMode,
  onToggleDark,
  isAdmin = false,
}: DesktopRailProps) {
  const itemBase =
    'flex items-center gap-gutter-md px-gutter-md py-2.5 rounded-full transition-colors whitespace-nowrap shrink-0 text-left w-full';
  const activeCls =
    'bg-light-surface-container-low text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface font-semibold';
  const idleCls =
    'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:bg-dark-surface-container dark:hover:text-dark-on-surface';

  return (
    <aside className="hidden lg:flex sticky top-0 h-screen py-gutter-xl pr-gutter-lg border-r border-light-outline-variant dark:border-dark-outline-variant flex-col justify-between shrink-0">
      <div className="flex flex-col gap-gutter-xl">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-[44px] leading-none tracking-[-0.5px] text-light-on-surface dark:text-dark-on-surface px-gutter-md text-left"
        >
          MOVA
        </button>

        <nav aria-label="Navigasi Web" className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-current={activeRoute === 'home' ? 'page' : undefined}
            className={`${itemBase} ${activeRoute === 'home' ? activeCls : idleCls}`}
          >
            <Home className="w-[21px] h-[21px] shrink-0" strokeWidth={activeRoute === 'home' ? 2.2 : 1.7} />
            <span className="text-[14px] leading-[18px]">Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('explore')}
            aria-current={activeRoute === 'explore' ? 'page' : undefined}
            className={`${itemBase} ${activeRoute === 'explore' ? activeCls : idleCls}`}
          >
            <Compass className="w-[21px] h-[21px] shrink-0" strokeWidth={activeRoute === 'explore' ? 2.2 : 1.7} />
            <span className="text-[14px] leading-[18px]">Jelajahi</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('reels')}
            aria-current={activeRoute === 'reels' ? 'page' : undefined}
            className={`${itemBase} ${activeRoute === 'reels' ? activeCls : idleCls}`}
          >
            <Clapperboard className="w-[21px] h-[21px] shrink-0" strokeWidth={activeRoute === 'reels' ? 2.2 : 1.7} />
            <span className="text-[14px] leading-[18px]">Reels</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('messages')}
            aria-current={activeRoute === 'messages' ? 'page' : undefined}
            className={`${itemBase} justify-between ${activeRoute === 'messages' ? activeCls : idleCls}`}
          >
            <span className="flex items-center gap-gutter-md">
              <MessageCircle
                className="w-[21px] h-[21px] shrink-0"
                strokeWidth={activeRoute === 'messages' ? 2.2 : 1.7}
              />
              <span className="text-[14px] leading-[18px]">Pesan</span>
            </span>
            {unreadMessages > 0 && (
              <span className="rounded-full bg-light-secondary text-light-on-secondary px-2 py-0.5 font-mono text-[11px] tabular-nums">
                {unreadMessages}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            aria-current={activeRoute === 'notifications' ? 'page' : undefined}
            className={`${itemBase} justify-between ${activeRoute === 'notifications' ? activeCls : idleCls}`}
          >
            <span className="flex items-center gap-gutter-md">
              <Bell className="w-[21px] h-[21px] shrink-0" strokeWidth={activeRoute === 'notifications' ? 2.2 : 1.7} />
              <span className="text-[14px] leading-[18px]">Notifikasi</span>
            </span>
            {unreadNotifications > 0 && (
              <span className="rounded-full bg-light-secondary text-light-on-secondary px-2 py-0.5 font-mono text-[11px] tabular-nums">
                {unreadNotifications}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('creator')}
            aria-current={activeRoute === 'creator' ? 'page' : undefined}
            className={`${itemBase} ${activeRoute === 'creator' ? activeCls : idleCls}`}
          >
            <BarChart3 className="w-[21px] h-[21px] shrink-0" strokeWidth={activeRoute === 'creator' ? 2.2 : 1.7} />
            <span className="text-[14px] leading-[18px]">Dashboard Kreator</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-current={activeRoute === 'profile' ? 'page' : undefined}
            className={`${itemBase} ${activeRoute === 'profile' ? activeCls : idleCls}`}
          >
            <SafeImage
              src={avatar}
              alt={handle}
              fallbackLabel={handle}
              isAvatar
              className={`w-6 h-6 rounded-full object-cover shrink-0 text-[10px] ${
                activeRoute === 'profile'
                  ? 'ring-2 ring-light-primary dark:ring-dark-primary'
                  : 'border border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            />
            <span className="text-[14px] leading-[18px]">Profil</span>
          </button>
        </nav>

        <button
          type="button"
          onClick={() => onNavigate('create')}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary px-5 py-3 hover:opacity-90 transition-opacity font-semibold text-[14px] whitespace-nowrap"
        >
          <PlusCircle className="w-[18px] h-[18px]" strokeWidth={1.8} />
          <span>Buat Postingan</span>
        </button>
      </div>

      <div className="flex flex-col gap-2 px-gutter-md">
        <div className="flex items-center justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {isAdmin ? (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
              title="Buka Panel Moderasi"
            >
              <ShieldCheck className="w-4 h-4" strokeWidth={1.7} />
              <span>Moderasi</span>
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? 'Mode terang' : 'Mode gelap'}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
            >
              {darkMode ? <Sun className="w-[17px] h-[17px]" /> : <Moon className="w-[17px] h-[17px]" />}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="Pengaturan"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
            >
              <Settings className="w-[17px] h-[17px]" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}

interface MobileBottomNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  avatar?: string;
  handle: string;
  cinema?: boolean;
}

export function MobileBottomNav({
  activeRoute,
  onNavigate,
  avatar,
  handle,
  cinema = false,
}: MobileBottomNavProps) {
  const navCls = cinema
    ? 'lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-dark-surface-container-lowest border-t border-dark-outline-variant px-3 py-2 grid grid-cols-5 items-center'
    : 'lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant dark:bg-dark-surface-container-lowest dark:border-dark-outline-variant px-3 py-2 grid grid-cols-5 items-center';

  const getItemCls = (route: AppRoute) => {
    const active = activeRoute === route;
    if (cinema) {
      return active ? 'text-dark-on-surface font-semibold' : 'text-dark-on-surface-variant';
    }
    return active
      ? 'text-light-on-surface dark:text-dark-on-surface font-semibold'
      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant';
  };

  return (
    <nav aria-label="Navigasi utama" className={navCls}>
      <button
        type="button"
        onClick={() => onNavigate('home')}
        aria-current={activeRoute === 'home' ? 'page' : undefined}
        className={`flex flex-col items-center gap-0.5 py-0.5 ${getItemCls('home')}`}
      >
        <Home className="w-[21px] h-[21px]" strokeWidth={activeRoute === 'home' ? 2.3 : 1.7} />
        <span className="text-[11px] leading-[14px]">Beranda</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('explore')}
        aria-current={activeRoute === 'explore' ? 'page' : undefined}
        className={`flex flex-col items-center gap-0.5 py-0.5 ${getItemCls('explore')}`}
      >
        <Compass className="w-[21px] h-[21px]" strokeWidth={activeRoute === 'explore' ? 2.3 : 1.7} />
        <span className="text-[11px] leading-[14px]">Jelajahi</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('create')}
        aria-label="Buat Postingan"
        className="flex flex-col items-center justify-center"
      >
        <span
          className={`w-10 h-10 rounded-full flex items-center justify-center ${
            cinema
              ? 'bg-dark-primary text-dark-on-primary'
              : 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
          }`}
        >
          <Plus className="w-[22px] h-[22px]" strokeWidth={2} />
        </span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('reels')}
        aria-current={activeRoute === 'reels' ? 'page' : undefined}
        className={`flex flex-col items-center gap-0.5 py-0.5 ${getItemCls('reels')}`}
      >
        <Clapperboard className="w-[21px] h-[21px]" strokeWidth={activeRoute === 'reels' ? 2.3 : 1.7} />
        <span className="text-[11px] leading-[14px]">Reels</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('profile')}
        aria-current={activeRoute === 'profile' ? 'page' : undefined}
        className={`flex flex-col items-center gap-0.5 py-0.5 ${getItemCls('profile')}`}
      >
        <SafeImage
          src={avatar}
          alt={handle}
          fallbackLabel={handle}
          isAvatar
          className={`w-6 h-6 rounded-full object-cover text-[9px] ${
            activeRoute === 'profile'
              ? cinema
                ? 'border-2 border-dark-primary'
                : 'border-2 border-light-primary dark:border-dark-primary'
              : cinema
                ? 'border border-dark-outline-variant'
                : 'border border-light-outline-variant dark:border-dark-outline-variant'
          }`}
        />
        <span className="text-[11px] leading-[14px]">Profil</span>
      </button>
    </nav>
  );
}
