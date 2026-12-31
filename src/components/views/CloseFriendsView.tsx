import { useMemo, useState } from 'react';
import { ArrowLeft, Search, Star, EyeOff, Check } from 'lucide-react';
import type { UserProfile } from '../../types/mova';
import { SafeImage } from '../SafeImage';

interface CloseFriendsViewProps {
  currentUser: UserProfile;
  users: UserProfile[];
  initialTab?: 'close_friends' | 'hide_from';
  onToggleCloseFriend: (targetUid: string) => Promise<void>;
  onToggleHideStoryFrom: (targetUid: string) => Promise<void>;
  onBack: () => void;
}

export function CloseFriendsView({
  currentUser,
  users,
  initialTab = 'close_friends',
  onToggleCloseFriend,
  onToggleHideStoryFrom,
  onBack,
}: CloseFriendsViewProps) {
  const [tab, setTab] = useState<'close_friends' | 'hide_from'>(initialTab);
  const [query, setQuery] = useState('');

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users
      .filter((u) => u.uid !== currentUser.uid)
      .filter((u) => {
        if (!q) return true;
        return u.handle.toLowerCase().includes(q) || u.name.toLowerCase().includes(q);
      });
  }, [users, currentUser.uid, query]);

  const closeMap = currentUser.closeFriends || {};
  const hideMap = currentUser.hideStoryFrom || {};

  return (
    <section className="flex-1 min-w-0 max-w-2xl mx-auto w-full pb-24 lg:pb-12">
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="font-display text-[30px] leading-none">Audiens Story</h1>
          <p className="text-[12px] text-light-on-surface-variant mt-0.5">
            Atur siapa yang dapat melihat Story khusus Anda.
          </p>
        </div>
      </header>

      <div className="p-gutter-lg space-y-4">
        <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container">
          <button
            type="button"
            onClick={() => setTab('close_friends')}
            className={`py-2 rounded-full text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 ${
              tab === 'close_friends'
                ? 'bg-emerald-600 text-white'
                : 'text-light-on-surface-variant'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            Teman Dekat ({Object.keys(closeMap).length})
          </button>
          <button
            type="button"
            onClick={() => setTab('hide_from')}
            className={`py-2 rounded-full text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 ${
              tab === 'hide_from'
                ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            Sembunyikan ({Object.keys(hideMap).length})
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari pengguna..."
            className="w-full pl-9 pr-4 py-2.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-[13px] focus:outline-none focus:ring-1 focus:ring-light-primary"
          />
        </div>

        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
          {list.length === 0 ? (
            <p className="p-8 text-center text-[13px] text-light-on-surface-variant">
              Tidak ada pengguna yang cocok.
            </p>
          ) : (
            list.map((u) => {
              const active =
                tab === 'close_friends' ? Boolean(closeMap[u.uid]) : Boolean(hideMap[u.uid]);
              return (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() =>
                    void (tab === 'close_friends'
                      ? onToggleCloseFriend(u.uid)
                      : onToggleHideStoryFrom(u.uid))
                  }
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container text-left"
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
                      <p className="text-[13px] font-semibold truncate">{u.name}</p>
                      <p className="font-mono text-[11px] text-light-on-surface-variant truncate">
                        @{u.handle}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? tab === 'close_friends'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-light-secondary border-light-secondary text-white'
                        : 'border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
