import { toMillis } from './firebase';
import type {
  AudienceKey,
  CommentItem,
  MediaAssetRef,
  PostItem,
  StoryDrawingStroke,
  StoryOverlay,
  StorySlide,
  UserProfile,
} from '../types/mova';

export function normalizeAudience(raw?: unknown): AudienceKey {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'followers' || s === 'pengikut') return 'followers';
  if (s === 'close_friends' || s === 'teman dekat' || s === 'closefriends') return 'close_friends';
  return 'public';
}

export function audienceToLabel(audience?: unknown): string {
  const norm = normalizeAudience(audience);
  if (norm === 'followers') return 'Pengikut';
  if (norm === 'close_friends') return 'Teman Dekat';
  return 'Publik';
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9._]{2,30})/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}

function buildFallbackAsset(
  url: string,
  ownerUid: string,
  idPrefix: string,
  hintKind?: 'image' | 'video' | 'audio' | 'file'
): MediaAssetRef {
  const lower = url.toLowerCase();
  const inferredKind =
    hintKind ||
    (lower.includes('.mp4') ||
    lower.includes('.webm') ||
    lower.includes('.mov') ||
    lower.includes('video')
      ? 'video'
      : lower.includes('.mp3') || lower.includes('.m4a') || lower.includes('audio')
        ? 'audio'
        : 'image');

  return {
    id: `${idPrefix}_${url.length}`,
    ownerUid,
    path: '',
    url,
    downloadUrl: url,
    mimeType:
      inferredKind === 'video' ? 'video/mp4' : inferredKind === 'audio' ? 'audio/mpeg' : 'image/jpeg',
    fileName: inferredKind === 'video' ? 'video.mp4' : 'media.jpg',
    size: 0,
    kind: inferredKind,
    createdAt: Date.now(),
  };
}

function normalizeMediaAsset(raw: Record<string, unknown>, ownerUid: string, idPrefix: string): MediaAssetRef | undefined {
  const nested = raw.mediaAsset as Partial<MediaAssetRef> | undefined;
  if (nested && typeof nested.url === 'string' && nested.url.trim()) {
    return {
      id: nested.id || idPrefix,
      ownerUid: nested.ownerUid || ownerUid,
      path: nested.path || '',
      repo: nested.repo,
      branch: nested.branch,
      sha: nested.sha,
      url: nested.url,
      downloadUrl: nested.downloadUrl || nested.url,
      mimeType: nested.mimeType || (nested.kind === 'video' ? 'video/mp4' : 'image/jpeg'),
      fileName: nested.fileName || 'media',
      size: typeof nested.size === 'number' ? nested.size : 0,
      kind: nested.kind || 'image',
      width: nested.width,
      height: nested.height,
      durationSec: nested.durationSec,
      createdAt: toMillis(nested.createdAt) || Date.now(),
    };
  }

  // Mobile compatibility: videoUrl / imageUrl / mediaUrl / url
  const mediaTypeRaw = String(raw.mediaType || raw.type || '').toLowerCase();
  const isVideoHint = mediaTypeRaw.includes('video') || mediaTypeRaw.includes('reel');

  const candidateVideo =
    typeof raw.videoUrl === 'string' && raw.videoUrl.trim() ? raw.videoUrl.trim() : '';
  const candidateImage =
    typeof raw.imageUrl === 'string' && raw.imageUrl.trim() ? raw.imageUrl.trim() : '';
  const candidateMedia =
    typeof raw.mediaUrl === 'string' && raw.mediaUrl.trim() ? raw.mediaUrl.trim() : '';
  const candidateUrl = typeof raw.url === 'string' && raw.url.trim() ? raw.url.trim() : '';

  if (candidateVideo) return buildFallbackAsset(candidateVideo, ownerUid, idPrefix, 'video');
  if (candidateImage) return buildFallbackAsset(candidateImage, ownerUid, idPrefix, 'image');
  if (candidateMedia) {
    return buildFallbackAsset(candidateMedia, ownerUid, idPrefix, isVideoHint ? 'video' : undefined);
  }
  if (candidateUrl) {
    return buildFallbackAsset(candidateUrl, ownerUid, idPrefix, isVideoHint ? 'video' : undefined);
  }
  return undefined;
}

function normalizeMediaAssetsArray(
  raw: Record<string, unknown>,
  ownerUid: string,
  idPrefix: string
): MediaAssetRef[] {
  const result: MediaAssetRef[] = [];
  if (Array.isArray(raw.mediaAssets)) {
    raw.mediaAssets.forEach((item, idx) => {
      if (item && typeof item === 'object' && typeof (item as MediaAssetRef).url === 'string') {
        const mapped = normalizeMediaAsset({ mediaAsset: item }, ownerUid, `${idPrefix}_${idx}`);
        if (mapped) result.push(mapped);
      }
    });
  } else if (Array.isArray(raw.mediaUrls)) {
    raw.mediaUrls.forEach((u, idx) => {
      if (typeof u === 'string' && u.trim()) {
        result.push(buildFallbackAsset(u.trim(), ownerUid, `${idPrefix}_${idx}`));
      }
    });
  }
  if (result.length === 0) {
    const single = normalizeMediaAsset(raw, ownerUid, idPrefix);
    if (single) result.push(single);
  }
  return result;
}

function normalizeUidMap(raw: unknown): Record<string, true> {
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const map: Record<string, true> = {};
    raw.forEach((item) => {
      if (typeof item === 'string' && item.trim()) map[item.trim()] = true;
    });
    return map;
  }
  if (typeof raw === 'object') {
    const out: Record<string, true> = {};
    Object.entries(raw as Record<string, unknown>).forEach(([k, v]) => {
      if (v) out[k] = true;
    });
    return out;
  }
  return {};
}

export function mapUserDoc(id: string, raw: Record<string, unknown>): UserProfile {
  const handle = String(raw.username || raw.handle || raw.authorUsername || id).replace(/^@+/, '');
  const name = String(raw.displayName || raw.name || raw.fullName || handle);
  const avatar = String(raw.avatarUrl || raw.photoUrl || raw.photoURL || raw.avatar || '').trim() || undefined;
  return {
    uid: String(raw.uid || id),
    email: String(raw.email || ''),
    handle,
    name,
    role: String(raw.role || raw.profession || ''),
    bio: String(raw.bio || ''),
    website: String(raw.website || raw.link || ''),
    location: typeof raw.location === 'string' ? raw.location : undefined,
    avatar,
    avatarAssetId: typeof raw.avatarAssetId === 'string' ? raw.avatarAssetId : undefined,
    verified: Boolean(raw.verified || raw.isVerified),
    isPrivate: Boolean(raw.isPrivate),
    interests: Array.isArray(raw.interests) ? raw.interests.map(String) : [],
    following: normalizeUidMap(raw.following),
    closeFriends: normalizeUidMap(raw.closeFriends),
    hideStoryFrom: normalizeUidMap(raw.hideStoryFrom),
    isAdmin: Boolean(raw.isAdmin),
    createdAt: toMillis(raw.createdAt) || Date.now(),
  };
}

export function mapPostDoc(
  id: string,
  raw: Record<string, unknown>,
  sourceCollection: 'posts' | 'reels' = 'posts'
): PostItem {
  const authorUid = String(raw.authorId || raw.authorUid || raw.userId || raw.uid || '');
  const authorHandle = String(raw.authorUsername || raw.authorHandle || raw.username || 'pengguna').replace(/^@+/, '');
  const authorName = String(raw.authorName || raw.displayName || authorHandle);
  const authorAvatar = String(raw.authorAvatarUrl || raw.authorAvatar || raw.userAvatarUrl || '').trim() || undefined;

  const mediaAssets = normalizeMediaAssetsArray(raw, authorUid, `${sourceCollection}_${id}`);
  const primaryMedia = mediaAssets[0];

  const isReel =
    sourceCollection === 'reels' ||
    String(raw.kind || '').toLowerCase() === 'reel' ||
    String(raw.type || '').toLowerCase() === 'reel';

  const kind: PostItem['kind'] = isReel
    ? 'reel'
    : primaryMedia
      ? 'photo'
      : 'text';

  const likesMap = normalizeUidMap(raw.likes || raw.likedBy);
  const rawLikesCount = typeof raw.likesCount === 'number' ? raw.likesCount : typeof raw.likeCount === 'number' ? raw.likeCount : undefined;

  const rawRatio =
    typeof raw.aspectRatio === 'number' && raw.aspectRatio > 0
      ? raw.aspectRatio
      : primaryMedia?.width && primaryMedia?.height
        ? primaryMedia.width / primaryMedia.height
        : undefined;

  return {
    id,
    sourceCollection,
    authorUid,
    authorHandle,
    authorName,
    authorAvatar,
    verified: Boolean(raw.verified || raw.authorVerified),
    location: typeof raw.location === 'string' && raw.location.trim() ? raw.location.trim() : undefined,
    communityLabel: typeof raw.communityLabel === 'string' ? raw.communityLabel : undefined,
    audience: normalizeAudience(raw.audience),
    mediaAsset: primaryMedia,
    mediaAssets: mediaAssets.length > 0 ? mediaAssets : undefined,
    taggedUsers: Array.isArray(raw.taggedUsers) ? raw.taggedUsers.map(String) : undefined,
    imageAlt: typeof raw.imageAlt === 'string' ? raw.imageAlt : undefined,
    caption: String(raw.caption ?? raw.description ?? raw.text ?? ''),
    kind,
    audioLabel:
      typeof raw.audioLabel === 'string'
        ? raw.audioLabel
        : typeof raw.audioTitle === 'string'
          ? raw.audioTitle
          : undefined,
    aspectRatio: rawRatio,
    likes: likesMap,
    likesCount: rawLikesCount,
    reposts: normalizeUidMap(raw.reposts),
    bookmarks: normalizeUidMap(raw.bookmarks || raw.savedBy),
    viewsCount: typeof raw.viewsCount === 'number' ? raw.viewsCount : typeof raw.viewCount === 'number' ? raw.viewCount : 0,
    allowComments: raw.allowComments !== false,
    commentsCount:
      typeof raw.commentsCount === 'number'
        ? raw.commentsCount
        : typeof raw.commentCount === 'number'
          ? raw.commentCount
          : undefined,
    createdAt: toMillis(raw.createdAt || raw.timestamp) || Date.now(),
  };
}

export function mapStoryDoc(id: string, raw: Record<string, unknown>): StorySlide {
  const authorUid = String(raw.authorId || raw.authorUid || raw.userId || raw.uid || '');
  const authorHandle = String(raw.authorUsername || raw.authorHandle || raw.username || 'pengguna').replace(/^@+/, '');
  const authorName = String(raw.authorName || raw.displayName || authorHandle);
  const authorAvatar = String(raw.authorAvatarUrl || raw.authorAvatar || '').trim() || undefined;
  const mediaAsset = normalizeMediaAsset(raw, authorUid, `story_${id}`);

  const createdAt = toMillis(raw.createdAt || raw.timestamp) || Date.now();
  const expiresAt = toMillis(raw.expiresAt) || createdAt + 24 * 60 * 60 * 1000;

  const mediaKind: StorySlide['mediaKind'] =
    raw.mediaKind === 'text' || (!mediaAsset && (raw.backgroundStyle || raw.caption || raw.overlays))
      ? 'text'
      : mediaAsset?.kind === 'video'
        ? 'video'
        : 'image';

  const audience = raw.isCloseFriends
    ? 'close_friends'
    : normalizeAudience(raw.audience);

  return {
    id,
    authorUid,
    authorHandle,
    authorName,
    authorAvatar,
    mediaAsset,
    mediaKind,
    backgroundStyle: typeof raw.backgroundStyle === 'string' ? raw.backgroundStyle : undefined,
    aspectRatio:
      typeof raw.aspectRatio === 'number' && raw.aspectRatio > 0
        ? raw.aspectRatio
        : mediaAsset?.width && mediaAsset?.height
          ? mediaAsset.width / mediaAsset.height
          : undefined,
    width: typeof raw.width === 'number' ? raw.width : mediaAsset?.width,
    height: typeof raw.height === 'number' ? raw.height : mediaAsset?.height,
    durationSec:
      typeof raw.durationSec === 'number' ? raw.durationSec : mediaAsset?.durationSec || undefined,
    location: typeof raw.location === 'string' && raw.location.trim() ? raw.location.trim() : undefined,
    isCloseFriends: audience === 'close_friends' || Boolean(raw.isCloseFriends),
    audience,
    allowReshare: raw.allowReshare !== false,
    allowReplies: raw.allowReplies !== false,
    hiddenFrom: normalizeUidMap(raw.hiddenFrom),
    audioLabel: typeof raw.audioLabel === 'string' ? raw.audioLabel : undefined,
    caption: typeof raw.caption === 'string' ? raw.caption : undefined,
    overlays: Array.isArray(raw.overlays) ? (raw.overlays as StoryOverlay[]) : undefined,
    drawings: Array.isArray(raw.drawings) ? (raw.drawings as StoryDrawingStroke[]) : undefined,
    mentions: Array.isArray(raw.mentions) ? raw.mentions.map(String) : undefined,
    resharedFrom:
      raw.resharedFrom && typeof raw.resharedFrom === 'object'
        ? (raw.resharedFrom as StorySlide['resharedFrom'])
        : undefined,
    poll: raw.poll && typeof raw.poll === 'object' ? (raw.poll as StorySlide['poll']) : undefined,
    likes: normalizeUidMap(raw.likes),
    viewsCount: typeof raw.viewsCount === 'number' ? raw.viewsCount : undefined,
    sharesCount: typeof raw.sharesCount === 'number' ? raw.sharesCount : undefined,
    archived: Boolean(raw.archived),
    createdAt,
    expiresAt,
  };
}

export function mapCommentDoc(id: string, raw: Record<string, unknown>): CommentItem {
  return {
    id,
    authorUid: String(raw.authorId || raw.authorUid || raw.userId || ''),
    authorHandle: String(raw.authorUsername || raw.authorHandle || raw.username || 'pengguna').replace(/^@+/, ''),
    authorName: typeof raw.authorName === 'string' ? raw.authorName : undefined,
    authorAvatar: String(raw.authorAvatarUrl || raw.authorAvatar || '').trim() || undefined,
    text: String(raw.text || raw.content || raw.comment || ''),
    parentCommentId: typeof raw.parentCommentId === 'string' && raw.parentCommentId ? raw.parentCommentId : null,
    likes: normalizeUidMap(raw.likes),
    mentions: Array.isArray(raw.mentions) ? raw.mentions.map(String) : undefined,
    editedAt: toMillis(raw.editedAt) || undefined,
    createdAt: toMillis(raw.createdAt || raw.timestamp) || Date.now(),
  };
}
