import { useMemo } from 'react';
import { ArrowLeft, Heart, MessageCircle, Repeat2, Eye, PlusCircle } from 'lucide-react';
import type { AppRoute, CommentItem, PostItem, UserProfile } from '../../types/mova';
import { countKeys, formatCountId, formatRelativeTime } from '../../data/movaData';

interface CreatorDashboardViewProps {
  currentUser: UserProfile;
  posts: PostItem[];
  commentsByPost: Record<string, CommentItem[]>;
  onNavigate: (route: AppRoute) => void;
}

export function CreatorDashboardView({
  currentUser,
  posts,
  commentsByPost,
  onNavigate,
}: CreatorDashboardViewProps) {
  const myPosts = useMemo(
    () =>
      posts
        .filter((p) => p.authorUid === currentUser.uid)
        .sort((a, b) => b.createdAt - a.createdAt),
    [posts, currentUser.uid]
  );

  const metrics = useMemo(() => {
    let totalLikes = 0;
    let totalComments = 0;
    let totalReposts = 0;
    let totalViews = 0;
    for (const p of myPosts) {
      totalLikes += countKeys(p.likes);
      totalReposts += countKeys(p.reposts);
      totalViews += p.viewsCount || 0;
      totalComments += commentsByPost[p.id]?.length || 0;
    }
    return { totalLikes, totalComments, totalReposts, totalViews };
  }, [myPosts, commentsByPost]);

  const dailyChart = useMemo(() => {
    const now = new Date();
    const days: { label: string; key: string; count: number; engagement: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      days.push({
        label: d.toLocaleDateString('id-ID', { weekday: 'short' }),
        key,
        count: 0,
        engagement: 0,
      });
    }
    const map = new Map(days.map((d) => [d.key, d]));
    for (const p of myPosts) {
      const d = new Date(p.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const bucket = map.get(key);
      if (bucket) {
        bucket.count += 1;
        bucket.engagement +=
          countKeys(p.likes) + countKeys(p.reposts) + (commentsByPost[p.id]?.length || 0);
      }
    }
    const maxVal = Math.max(1, ...days.map((d) => d.engagement || d.count));
    return { days, maxVal };
  }, [myPosts, commentsByPost]);

  return (
    <section className="flex-1 min-w-0 max-w-4xl mx-auto w-full pb-24 lg:pb-12">
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Kembali"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-[30px] leading-none">Dashboard Kreator</h1>
            <p className="font-mono text-[10px] text-light-on-surface-variant mt-1">
              STATISTIK ASLI · {myPosts.length} KARYA
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('create')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[12px] font-semibold"
        >
          <PlusCircle className="w-4 h-4" />
          Buat Karya
        </button>
      </header>

      <div className="p-gutter-lg space-y-6">
        {/* Real KPI grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Total Suka', value: metrics.totalLikes, icon: Heart },
            { label: 'Total Komentar', value: metrics.totalComments, icon: MessageCircle },
            { label: 'Total Repost', value: metrics.totalReposts, icon: Repeat2 },
            { label: 'Tayangan Tercatat', value: metrics.totalViews, icon: Eye },
          ].map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 space-y-2"
            >
              <div className="flex items-center justify-between text-light-on-surface-variant">
                <span className="font-mono text-[10px] uppercase">{label}</span>
                <Icon className="w-4 h-4" />
              </div>
              <p className="font-display text-[36px] leading-none tabular-nums">
                {formatCountId(value)}
              </p>
            </div>
          ))}
        </div>

        {/* 7-day real activity chart */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Aktivitas 7 Hari Terakhir</h2>
            <span className="font-mono text-[10px] text-light-on-surface-variant">
              DATA FIRESTORE
            </span>
          </div>
          <div className="grid grid-cols-7 gap-3 items-end h-40">
            {dailyChart.days.map((d) => {
              const score = d.engagement || d.count;
              const pct = Math.max(score > 0 ? 12 : 4, (score / dailyChart.maxVal) * 100);
              return (
                <div key={d.key} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="font-mono text-[10px] text-light-on-surface-variant tabular-nums">
                    {score}
                  </span>
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full rounded-t-lg transition-all ${
                      score > 0
                        ? 'bg-light-primary dark:bg-dark-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container'
                    }`}
                  />
                  <span className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent posts performance */}
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden">
          <div className="px-5 py-3.5 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <h2 className="text-[14px] font-semibold">Performa Per Karya</h2>
          </div>
          {myPosts.length === 0 ? (
            <div className="p-10 text-center text-[13px] text-light-on-surface-variant">
              Anda belum menerbitkan karya. Statistik akan otomatis terhitung setelah postingan
              pertama Anda tayang.
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {myPosts.map((p) => (
                <div key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold truncate">
                      {p.caption || `Karya ${p.kind}`}
                    </p>
                    <p className="font-mono text-[10px] text-light-on-surface-variant mt-0.5">
                      {p.kind.toUpperCase()} · {formatRelativeTime(p.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 font-mono text-[11px] tabular-nums shrink-0 text-light-on-surface-variant">
                    <span>{countKeys(p.likes)} suka</span>
                    <span>{commentsByPost[p.id]?.length || 0} kom</span>
                    <span>{countKeys(p.reposts)} rep</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
