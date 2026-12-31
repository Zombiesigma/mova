export type AppRoute =
  | 'home'
  | 'explore'
  | 'reels'
  | 'messages'
  | 'notifications'
  | 'creator'
  | 'profile'
  | 'edit-profile'
  | 'create'
  | 'story'
  | 'story-editor'
  | 'story-archive'
  | 'close-friends'
  | 'live'
  | 'call'
  | 'settings'
  | 'admin'
  | 'auth';

export type FeedTab = 'untuk-anda' | 'mengikuti' | 'favorit';
export type CreateFormat = 'post' | 'story' | 'reels';
export type AudienceKey = 'public' | 'followers' | 'close_friends';

export interface MediaAssetRef {
  id: string;
  ownerUid: string;
  path: string;
  repo?: string;
  branch?: string;
  sha?: string;
  url: string;
  downloadUrl?: string;
  mimeType: string;
  fileName: string;
  size: number;
  kind: 'image' | 'video' | 'audio' | 'file';
  width?: number;
  height?: number;
  durationSec?: number;
  createdAt: number;
}

export interface CommentItem {
  id: string;
  authorUid: string;
  authorHandle: string;
  authorName?: string;
  authorAvatar?: string;
  text: string;
  parentCommentId?: string | null;
  likes?: Record<string, true>;
  mentions?: string[];
  editedAt?: number;
  createdAt: number;
}

export interface PostItem {
  id: string;
  sourceCollection?: 'posts' | 'reels';
  authorUid: string;
  authorHandle: string;
  authorName: string;
  authorAvatar?: string;
  verified?: boolean;
  location?: string;
  communityLabel?: string;
  audience?: string;
  mediaAsset?: MediaAssetRef;
  mediaAssets?: MediaAssetRef[];
  taggedUsers?: string[];
  imageAlt?: string;
  caption: string;
  kind: 'photo' | 'text' | 'reel';
  audioLabel?: string;
  aspectRatio?: number;
  likes: Record<string, true>;
  likesCount?: number;
  reposts: Record<string, true>;
  bookmarks: Record<string, true>;
  viewsCount: number;
  allowComments: boolean;
  commentsCount?: number;
  createdAt: number;
}

export type StoryOverlayType =
  | 'text'
  | 'emoji'
  | 'mention'
  | 'location'
  | 'link'
  | 'music'
  | 'poll'
  | 'question'
  | 'quiz'
  | 'slider'
  | 'countdown';

export interface StoryOverlay {
  id: string;
  type: StoryOverlayType;
  /** Percentage coordinates relative to the media stage (0..100) */
  xPct: number;
  yPct: number;
  scale: number;
  rotation: number;
  layer: number;
  text?: string;
  fontFamily?: 'sans' | 'serif' | 'mono';
  fontSize?: number;
  textColor?: string;
  bgColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  handle?: string;
  mentionedUid?: string;
  locationName?: string;
  url?: string;
  linkLabel?: string;
  musicTitle?: string;
  musicArtist?: string;
  pollQuestion?: string;
  pollOptions?: { id: string; label: string }[];
  questionPrompt?: string;
  quizQuestion?: string;
  quizOptions?: { id: string; label: string }[];
  quizCorrectId?: string;
  sliderPrompt?: string;
  sliderEmoji?: string;
  countdownTitle?: string;
  countdownTargetAt?: number;
}

export interface StoryDrawingStroke {
  id: string;
  color: string;
  width: number;
  mode: 'pen' | 'eraser';
  /** Normalized SVG points in 0..100 coordinate space */
  points: { x: number; y: number }[];
}

export interface StorySlide {
  id: string;
  authorUid: string;
  authorHandle: string;
  authorName?: string;
  authorAvatar?: string;
  /** Supports photo/video OR text-only gradient story */
  mediaAsset?: MediaAssetRef;
  mediaKind?: 'image' | 'video' | 'text';
  backgroundStyle?: string;
  aspectRatio?: number;
  width?: number;
  height?: number;
  durationSec?: number;
  location?: string;
  isCloseFriends?: boolean;
  audience?: AudienceKey;
  allowReshare?: boolean;
  allowReplies?: boolean;
  hiddenFrom?: Record<string, true>;
  audioLabel?: string;
  caption?: string;
  overlays?: StoryOverlay[];
  drawings?: StoryDrawingStroke[];
  mentions?: string[];
  resharedFrom?: {
    type: 'story' | 'post' | 'reel';
    id: string;
    authorUid: string;
    authorHandle: string;
    previewUrl?: string;
    caption?: string;
  };
  /** Legacy quick poll compatibility */
  poll?: {
    question: string;
    options: { id: string; label: string }[];
    votes?: Record<string, string>;
  };
  likes?: Record<string, true>;
  viewsCount?: number;
  sharesCount?: number;
  archived?: boolean;
  createdAt: number;
  expiresAt: number;
}

export interface StoryViewRecord {
  uid: string;
  handle: string;
  name?: string;
  avatar?: string;
  viewedAt: number;
  liked?: boolean;
  reaction?: string;
  replied?: boolean;
}

export interface StoryQuestionResponse {
  id: string;
  authorUid: string;
  authorHandle: string;
  authorAvatar?: string;
  text: string;
  createdAt: number;
}

export interface StoryHighlight {
  id: string;
  ownerUid: string;
  title: string;
  coverUrl?: string;
  storyIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface SharedContentRef {
  kind: 'post' | 'reel' | 'story';
  id: string;
  sourceCollection?: 'posts' | 'reels' | 'stories';
  authorUid: string;
  authorHandle: string;
  authorAvatar?: string;
  previewUrl?: string;
  mediaKind?: 'image' | 'video' | 'text';
  caption?: string;
  expiresAt?: number;
}

export interface DmMessage {
  id: string;
  senderUid: string;
  senderHandle: string;
  type: 'text' | 'voice' | 'photo' | 'video' | 'file' | 'story_reply' | 'shared_content';
  text?: string;
  mediaAsset?: MediaAssetRef;
  sharedRef?: SharedContentRef;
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
  targetType: 'post' | 'comment' | 'user' | 'live' | 'story';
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
  location?: string;
  avatar?: string;
  avatarAssetId?: string;
  verified?: boolean;
  isPrivate: boolean;
  interests: string[];
  following: Record<string, true>;
  closeFriends?: Record<string, true>;
  hideStoryFrom?: Record<string, true>;
  isAdmin?: boolean;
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
  type:
    | 'like'
    | 'comment'
    | 'follow'
    | 'mention'
    | 'live'
    | 'security'
    | 'story_like'
    | 'story_reaction'
    | 'story_reply'
    | 'story_mention'
    | 'story_reshare';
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
  language?: 'id' | 'en';
  notifyLikes?: boolean;
  notifyComments?: boolean;
  notifyMessages?: boolean;
  notifyStories?: boolean;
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
