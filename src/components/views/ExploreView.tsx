import { useState, FormEvent } from 'react';
import { Search, PlayCircle, ArrowRight, AudioLines, Check, Plus, X } from 'lucide-react';
import type { CommunityItem, PostItem } from '../../types/mova';
import { countKeys } from '../../data/movaData';
import { SafeImage } from '../SafeImage';

interface ExploreViewProps {
  currentUid: string;
  posts: PostItem[];
  communities: CommunityItem[];
  onToggleCommunity: (community: CommunityItem) => void;
  onCreateCommunity: (name: string, description: string, kind: 'community' | 'audio') => void;
  onOpenPost: (post: PostItem) => void;
}

const FILTERS = ['Rekomendasi', 'Foto', 'Reels', 'Komunitas', 'Audio'] as const;

export function ExploreView({
  currentUid,
  posts,
  communities,
  onToggleCommunity,
  onCreateCommunity,
  onOpenPost,
}: ExploreViewProps) {
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<(typeof FILTERS)[number]>('Rekomendasi');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [comName, setComName] = useState('');
  const [comDesc, setComDesc] = useState('');
  const [comKind, setComKind] = useState<'community' | 'audio'>('community');

  const q = query.trim().toLowerCase();

  const mediaPosts = posts.filter((p) => {
    if (!p.mediaAsset) return false;
    const matchesQuery =
      !q ||
      p.caption.toLowerCase().includes(q) ||
      p.authorHandle.toLowerCase().includes(q) ||
      (p.location || '').toLowerCase().includes(q);
    if (!matchesQuery) return false;
    if (activeFilter === 'Foto') return p.kind === 'photo';
    if (activeFilter === 'Reels') return p.kind === 'reel';
    return true;
  });

  const filteredCommunities = communities.filter((item) => {
    const matchesQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.creatorHandle.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    if (activeFilter === 'Komunitas') return item.kind === 'community';
    if (activeFilter === 'Audio') return item.kind === 'audio';
    return true;
  });

  const handleSubmitCommunity = (e: FormEvent) => {
    e.preventDefault();
    if (!comName.trim()) return;
    onCreateCommunity(comName.trim(), comDesc.trim() || 'Ruang diskusi terbuka.', comKind);
    setComName('');
    setComDesc('');
    setShowCreateModal(false);
  };

  return (
    <div className="max-w-[960px] w-full mx-auto pb-24 lg:pb-12 flex flex-col">
      <header className="sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant pt-4 pb-3 flex flex-col gap-3 px-4 lg:px-0">
        <div className="flex items-center justify-between gap-4">
          <h1 className="hidden lg:block font-headline text-[34px] leading-none shrink-0">
            Jelajahi
          </h1>
          <label className="relative flex items-center w-full lg:max-w-md">
            <Search className="w-[18px] h-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3.5 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kreator, tagar, lokasi, komunitas..."
              className="w-full rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container pl-10 pr-4 py-2 text-[14px] placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
          </label>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {FILTERS.map((filter) => {
            const active = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                    : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low hover:bg-light-surface-container-low'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex flex-col gap-6 pt-3 lg:pt-6">
        <section aria-label="Galeri penemuan" className="grid grid-cols-3 gap-0.5 lg:gap-1.5 px-0">
          {mediaPosts.length === 0 ? (
            <div className="col-span-3 mx-4 lg:mx-0 py-14 text-center rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center gap-2">
              <p className="font-semibold text-[15px]">Belum ada media yang ditemukan</p>
              <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {q ? `Tidak ada hasil untuk "${query}".` : 'Unggah foto atau Reels untuk mulai mengisi galeri.'}
              </p>
            </div>
          ) : (
            mediaPosts.map((post, idx) => {
              const isFeatured = activeFilter === 'Rekomendasi' && !q && idx === 0;
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onOpenPost(post)}
                  className={`relative bg-light-surface-container-low dark:bg-dark-surface-container overflow-hidden group text-left ${
                    isFeatured ? 'col-span-2 row-span-2' : ''
                  }`}
                >
                  {post.mediaAsset?.kind === 'video' ? (
                    <video
                      src={post.mediaAsset.url}
                      muted
                      playsInline
                      className="w-full h-full aspect-square object-cover"
                    />
                  ) : (
                    <SafeImage
                      src={post.mediaAsset?.url}
                      alt={post.imageAlt || post.caption}
                      className="w-full h-full aspect-square object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  )}
                  {post.mediaAsset?.kind === 'video' && (
                    <span className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/45 text-white flex items-center justify-center">
                      <PlayCircle className="w-4 h-4" />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </section>

        <section className="px-4 lg:px-0 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-[18px]">Komunitas &amp; Audio</h2>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1 text-[12px] font-semibold hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Buat</span>
            </button>
          </div>

          {filteredCommunities.length === 0 ? (
            <div className="p-6 text-center rounded-lg border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Belum ada komunitas atau audio yang terdaftar. Klik &ldquo;Buat&rdquo; untuk memulai.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredCommunities.map((item) => {
                const joined = Boolean(item.members?.[currentUid]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleCommunity(item)}
                    className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex items-center justify-between gap-3 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors text-left"
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <h3 className="font-semibold text-[15px] truncate">{item.name}</h3>
                      <p className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {countKeys(item.members)} anggota · @{item.creatorHandle}
                      </p>
                    </div>
                    {joined ? (
                      <Check className="w-5 h-5 text-success shrink-0" />
                    ) : item.kind === 'audio' ? (
                      <AudioLines className="w-5 h-5 text-light-secondary dark:text-dark-secondary shrink-0" />
                    ) : (
                      <ArrowRight className="w-5 h-5 text-light-on-surface-variant shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setShowCreateModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitCommunity}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-[16px]">Buat Komunitas / Audio</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} aria-label="Tutup">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setComKind('community')}
                className={`rounded-full py-1.5 text-[12px] font-semibold ${
                  comKind === 'community'
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                    : 'border border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                Komunitas
              </button>
              <button
                type="button"
                onClick={() => setComKind('audio')}
                className={`rounded-full py-1.5 text-[12px] font-semibold ${
                  comKind === 'audio'
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                    : 'border border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                Audio Tren
              </button>
            </div>
            <input
              type="text"
              required
              value={comName}
              onChange={(e) => setComName(e.target.value)}
              placeholder="Nama komunitas atau judul audio"
              className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 text-[14px]"
            />
            <textarea
              rows={2}
              value={comDesc}
              onChange={(e) => setComDesc(e.target.value)}
              placeholder="Deskripsi singkat..."
              className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-3 py-2 text-[14px]"
            />
            <button
              type="submit"
              className="rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary py-2.5 text-[13px] font-semibold"
            >
              Simpan ke Database
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
