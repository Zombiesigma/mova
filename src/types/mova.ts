export type AppRoute =
  | 'home'
  | 'explore'
  | 'reels'
  | 'messages'
  | 'notifications'
  | 'creator'
  | 'profile'
  | 'create'
  | 'story'
  | 'live'
  | 'call'
  | 'settings'
  | 'admin'
  | 'auth';

export type FeedTab = 'untuk-anda' | 'mengikuti' | 'favorit';
export type CreateFormat = 'post' | 'story' | 'reels';

export interface MediaAssetRef {
  id: string;
  ownerUid: string;
  path: string;
  repo: string;
  branch: string;
  sha: string;
  url: string;
  downloadUrl?: string;
  mimeType: string;
  fileName: string;
  size: number;
  kind: 'image' | 'video' | 'audio' | 'file';
  createdAt: number;
}

export interface CommentItem {
  id: string;
  authorUid: string;
  authorHandle: string;
  authorAvatar?: string;
  text: string;
  createdAt: number;
}

export interface PostItem {
  id: string;
  authorUid: string;
  authorHandle: string;
  authorName: string;
  authorAvatar?: string;
  verified?: boolean;
  location?: string;
  communityLabel?: string;
  audience?: string;
  mediaAsset?: MediaAssetRef;
  imageAlt?: string;
  caption: string;
  kind: 'photo' | 'text' | 'reel';
  audioLabel?: string;
  likes: Record<string, true>;
  reposts: Record<string, true>;
  bookmarks: Record<string, true>;
  viewsCount: number;
  allowComments: boolean;
  createdAt: number;
}

export interface StorySlide {
  id: string;
  authorUid: string;
  authorHandle: string;
  authorAvatar?: string;
  mediaAsset: MediaAssetRef;
  location?: string;
  isCloseFriends?: boolean;
  audioLabel?: string;
  caption?: string;
  poll?: {
    question: string;
    options: { id: string; label: string }[];
    votes?: Record<string, string>;
  };
  createdAt: number;
  expiresAt: number;
}

export interface DmMessage {
  id: string;
  senderUid: string;
  senderHandle: string;
  type: 'text' | 'voice' | 'photo' | 'video' | 'file';
  text?: string;
  mediaAsset?: MediaAssetRef;
  duration?: string;
  createdAt: number;
  readBy?: Record<string, true>;
}

export interface DmThread {
  id: string;
  participantUids: Record<string, true>;
  isGroup?: boolean;
  name?: string;
  lastMessageText: string;
  lastMessageAt: number;
  lastSenderUid?: string;
  unreadBy?: Record<string, number>;
}

export interface ModerationItem {
  id: string;
  reporterUid: string;
  targetType: 'post' | 'comment' | 'user' | 'live';
  targetId: string;
  title: string;
  badge: string;
  badgeTone: 'error' | 'neutral';
  detail: string;
  status: 'pending' | 'approved' | 'dismissed' | 'removed' | 'restricted';
  createdAt: number;
}

export interface FeatureFlag {
  id: string;
  name: string;
  meta: string;
  enabled: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  handle: string;
  name: string;
  role: string;
  bio: string;
  website: string;
  avatar?: string;
  avatarAssetId?: string;
  verified?: boolean;
  isPrivate: boolean;
  interests: string[];
  following: Record<string, true>;
  createdAt: number;
}

export interface FollowRequest {
  fromUid: string;
  handle: string;
  name: string;
  avatar?: string;
  createdAt: number;
}

export interface NotificationItem {
  id: string;
  type: 'like' | 'comment' | 'follow' | 'mention' | 'live' | 'security';
  actorUid: string;
  actorHandle: string;
  actorAvatar?: string;
  text: string;
  targetId?: string;
  read: boolean;
  createdAt: number;
}

export interface CommunityItem {
  id: string;
  name: string;
  description: string;
  kind: 'community' | 'audio';
  creatorUid: string;
  creatorHandle: string;
  members: Record<string, true>;
  createdAt: number;
}

export interface LiveRoom {
  id: string;
  hostUid: string;
  hostHandle: string;
  hostAvatar?: string;
  title: string;
  active: boolean;
  viewers: Record<string, true>;
  pinnedComment?: string;
  likesCount: number;
  createdAt: number;
}

export interface LiveChatMsg {
  id: string;
  authorUid: string;
  authorHandle: string;
  authorAvatar?: string;
  text: string;
  createdAt: number;
}

export interface DraftItem {
  id: string;
  format: CreateFormat;
  caption: string;
  location: string;
  audience: string;
  savedAt: number;
}

export interface UserPrefs {
  quietHours: boolean;
  darkMode: boolean;
  hiddenTopics: Record<string, true>;
  blockedUsers: Record<string, true>;
  drafts: Record<string, DraftItem>;
}

export interface ActiveCallSession {
  id: string;
  callerUid: string;
  callerHandle: string;
  callerAvatar?: string;
  calleeUid: string;
  calleeHandle: string;
  calleeAvatar?: string;
  mode: 'audio' | 'video';
  status: 'ringing' | 'active' | 'ended';
  startedAt: number;
}
