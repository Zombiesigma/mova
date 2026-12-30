// Pure UI constants & formatting helpers (zero dummy data)

export const INTEREST_TOPICS = [
  'Fotografi 35mm',
  'Musik Indie',
  'Desain & Arsitektur',
  'Kuliner Jalanan',
  'Film Pendek',
  'Kopi & Kerajinan',
];

export function formatCountId(num: number): string {
  if (num >= 10000) {
    return `${(num / 1000).toFixed(1).replace('.', ',')}rb`;
  }
  return num.toLocaleString('id-ID');
}

export function formatRelativeTime(timestamp: number): string {
  if (!timestamp) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hr`;
  return new Date(timestamp).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getInitials(nameOrHandle: string): string {
  const clean = (nameOrHandle || '?').replace(/^@/, '').trim();
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase() || '?';
}

export function countKeys(obj?: Record<string, unknown>): number {
  if (!obj || typeof obj !== 'object') return 0;
  return Object.keys(obj).length;
}

export function makeThreadId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('__');
}

export function isValidSafeUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('/api/media/file?')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
