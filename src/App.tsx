import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { Loader2, Phone, PhoneOff } from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  toMillis,
} from './lib/firebase';
import {
  extractMentions,
  mapCommentDoc,
  mapPostDoc,
  mapStoryDoc,
  mapUserDoc,
  normalizeAudience,
} from './lib/schemaMappers';
import { makeThreadId } from './data/movaData';
import type {
  ActiveCallSession,
  AppRoute,
  CommentItem,
  CommunityItem,
  CreateFormat,
  DmMessage,
  DmThread,
  DraftItem,
  FeatureFlag,
  FollowRequest,
  LiveChatMsg,
  LiveRoom,
  MediaAssetRef,
  ModerationItem,
  NotificationItem,
  PostItem,
  SharedContentRef,
  StoryHighlight,
  StoryOverlay,
  StorySlide,
  UserPrefs,
  UserProfile,
} from './types/mova';
import { DesktopLeftRail, MobileBottomNav } from './components/NavigationShell';
import { PostLightbox } from './components/PostLightbox';
import { ShareSheetModal } from './components/ShareSheetModal';
import { HighlightEditorModal } from './components/HighlightViewerModal';
import { ToastBanner } from './components/ToastBanner';
import { HomeFeedView } from './components/views/HomeFeedView';
import { ExploreView } from './components/views/ExploreView';
import { ReelsView } from './components/views/ReelsView';
import { StoryViewerView } from './components/views/StoryViewerView';
import { StoryEditorView, type StoryPublishDraft } from './components/views/StoryEditorView';
import { StoryArchiveView } from './components/views/StoryArchiveView';
import { CloseFriendsView } from './components/views/CloseFriendsView';
import { MessagesView } from './components/views/MessagesView';
import { CallView } from './components/views/CallView';
import { LiveView } from './components/views/LiveView';
import { NotificationsView } from './components/views/NotificationsView';
import { CreateView } from './components/views/CreateView';
import { ProfileView } from './components/views/ProfileView';
import { EditProfileView } from './components/views/EditProfileView';
import { SettingsView } from './components/views/SettingsView';
import { CreatorDashboardView } from './components/views/CreatorDashboardView';
import { AdminDashboardView } from './components/views/AdminDashboardView';
import { AuthView } from './components/views/AuthView';

const DEFAULT_PREFS: UserPrefs = {
  quietHours: false,
  darkMode: false,
  language: 'id',
  notifyLikes: true,
  notifyComments: true,
  notifyMessages: true,
  notifyStories: true,
  hiddenTopics: {},
  blockedUsers: {},
  drafts: {},
};

const BOOTSTRAP_ADMIN_EMAIL = 'gunturfadilah140@gmail.com';
const PUBLIC_AUDIENCES = ['public', 'Publik'];

function postKey(post: PostItem): string {
  return `${post.sourceCollection || 'posts'}:${post.id}`;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [profileChecked, setProfileChecked] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);

  const [route, setRoute] = useState<AppRoute>('home');
  const [toast, setToast] = useState<string | null>(null);

  // Live Cloud Firestore states
  const [usersMap, setUsersMap] = useState<Record<string, UserProfile>>({});
  const [publicPostsMap, setPublicPostsMap] = useState<Record<string, PostItem>>({});
  const [ownPostsWebMap, setOwnPostsWebMap] = useState<Record<string, PostItem>>({});
  const [ownPostsMobileMap, setOwnPostsMobileMap] = useState<Record<string, PostItem>>({});
  const [ownPostsUserIdMap, setOwnPostsUserIdMap] = useState<Record<string, PostItem>>({});
  const [publicReelsMap, setPublicReelsMap] = useState<Record<string, PostItem>>({});
  const [ownReelsWebMap, setOwnReelsWebMap] = useState<Record<string, PostItem>>({});
  const [ownReelsMobileMap, setOwnReelsMobileMap] = useState<Record<string, PostItem>>({});
  const [ownReelsUserIdMap, setOwnReelsUserIdMap] = useState<Record<string, PostItem>>({});
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommentItem[]>>({});
  const [allStoriesMap, setAllStoriesMap] = useState<Record<string, StorySlide>>({});
  const [allStoriesTsMap, setAllStoriesTsMap] = useState<Record<string, StorySlide>>({});
  const [ownStoriesWebMap, setOwnStoriesWebMap] = useState<Record<string, StorySlide>>({});
  const [ownStoriesMobileMap, setOwnStoriesMobileMap] = useState<Record<string, StorySlide>>({});
  const [ownStoriesUserIdMap, setOwnStoriesUserIdMap] = useState<Record<string, StorySlide>>({});
  const [seenStoryIds, setSeenStoryIds] = useState<Record<string, true>>({});
  const [storyHighlights, setStoryHighlights] = useState<StoryHighlight[]>([]);
  const [communities, setCommunities] = useState<CommunityItem[]>([]);
  const [threads, setThreads] = useState<DmThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<DmMessage[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [followRequests, setFollowRequests] = useState<FollowRequest[]>([]);
  const [liveRooms, setLiveRooms] = useState<LiveRoom[]>([]);
  const [activeLiveRoomId, setActiveLiveRoomId] = useState<string | null>(null);
  const [liveComments, setLiveComments] = useState<LiveChatMsg[]>([]);
  const [moderationQueue, setModerationQueue] = useState<ModerationItem[]>([]);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlag[]>([]);
  const [prefs, setPrefs] = useState<UserPrefs>(DEFAULT_PREFS);
  const [callsMap, setCallsMap] = useState<Record<string, ActiveCallSession>>({});
  const [activeCallId, setActiveCallId] = useState<string | null>(null);

  // Transient UI states
  const [lightboxPost, setLightboxPost] = useState<PostItem | null>(null);
  const [lightboxSubLiked, setLightboxSubLiked] = useState(false);
  const [storyViewerItems, setStoryViewerItems] = useState<StorySlide[] | null>(null);
  const [storyIndex, setStoryIndex] = useState(0);
  const [shareItem, setShareItem] = useState<SharedContentRef | null>(null);
  const [highlightModalOpen, setHighlightModalOpen] = useState(false);
  const [editingHighlight, setEditingHighlight] = useState<StoryHighlight | null>(null);
  const [highlightPreselectStoryId, setHighlightPreselectStoryId] = useState<string | null>(null);
  const [closeFriendsTab, setCloseFriendsTab] = useState<'close_friends' | 'hide_from'>('close_friends');

  // Navigation history stack for mobile hardware / browser Back button
  const routeStackRef = useRef<AppRoute[]>([]);
  const isPoppingRef = useRef(false);
  const uiSnapshotRef = useRef({
    route: 'home' as AppRoute,
    hasShare: false,
    hasHighlight: false,
    hasLightbox: false,
    isHostLive: false,
    isSignedIn: false,
  });

  const showToast = useCallback((msg: string) => setToast(msg), []);

  const navigateTo = useCallback((nextRoute: AppRoute, options?: { replace?: boolean }) => {
    setRoute((prev) => {
      if (prev === nextRoute) return prev;
      if (typeof window !== 'undefined') {
        if (options?.replace) {
          window.history.replaceState({ mova: true, route: nextRoute }, '');
        } else if (!isPoppingRef.current) {
          if (nextRoute === 'home') {
            routeStackRef.current = [];
            window.history.pushState({ mova: true, route: 'home' }, '');
          } else {
            routeStackRef.current = [...routeStackRef.current.slice(-24), prev];
            window.history.pushState({ mova: true, route: nextRoute }, '');
          }
        }
      }
      return nextRoute;
    });
  }, []);

  const goBackRoute = useCallback((fallback: AppRoute = 'home') => {
    const stack = routeStackRef.current;
    if (stack.length > 0) {
      const prevRoute = stack[stack.length - 1];
      routeStackRef.current = stack.slice(0, -1);
      isPoppingRef.current = true;
      setRoute(prevRoute);
      window.setTimeout(() => {
        isPoppingRef.current = false;
      }, 0);
    } else {
      setRoute(fallback);
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', Boolean(prefs.darkMode));
  }, [prefs.darkMode]);

  // 1. Auth state gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (!user) {
        setCurrentUser(null);
        setIsAdminUser(false);
        setProfileChecked(true);
      } else {
        setProfileChecked(false);
      }
    });
    return () => unsub();
  }, []);

  // 2. Current user profile & admin marker check
  useEffect(() => {
    if (!fbUser) return;
    const uid = fbUser.uid;
    const emailMatchesBootstrap =
      fbUser.email === BOOTSTRAP_ADMIN_EMAIL && fbUser.emailVerified;

    if (emailMatchesBootstrap) {
      setIsAdminUser(true);
    } else {
      getDoc(doc(db, 'admins', uid))
        .then((snap) => setIsAdminUser(snap.exists()))
        .catch(() => setIsAdminUser(false));
    }

    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const mapped = mapUserDoc(uid, snap.data() as Record<string, unknown>);
          setCurrentUser({
            ...mapped,
            email: mapped.email || fbUser.email || '',
            isAdmin: emailMatchesBootstrap || mapped.isAdmin,
          });
        } else {
          setCurrentUser(null);
        }
        setProfileChecked(true);
      },
      (err) => {
        console.warn('Profile read warning:', err.message);
        setProfileChecked(true);
      }
    );
    return () => unsub();
  }, [fbUser]);

  // 3. Global & scoped Firestore listeners once authenticated with profile
  const currentUid = currentUser?.uid;
  useEffect(() => {
    if (!authReady || !currentUid) return;
    const unsubs: (() => void)[] = [];

    // Public user profiles (omitting isPrivate filter so mobile docs missing isPrivate still appear)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'users'), limit(120)),
        (snap) => {
          const next: Record<string, UserProfile> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapUserDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
          });
          setUsersMap(next);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'users')
      )
    );

    // Public posts (both mobile 'public' and legacy web 'Publik')
    unsubs.push(
      onSnapshot(
        query(collection(db, 'posts'), where('audience', 'in', PUBLIC_AUDIENCES), limit(80)),
        (snap) => {
          const next: Record<string, PostItem> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapPostDoc(docSnap.id, docSnap.data() as Record<string, unknown>, 'posts');
          });
          setPublicPostsMap(next);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
      )
    );

    // Own posts (web authorUid, mobile authorId, legacy userId)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'posts'), where('authorUid', '==', currentUid), limit(80)),
        (snap) => {
          const next: Record<string, PostItem> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapPostDoc(docSnap.id, docSnap.data() as Record<string, unknown>, 'posts');
          });
          setOwnPostsWebMap(next);
        },
        (err) => console.warn('own posts (authorUid) query warning:', err.message)
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'posts'), where('authorId', '==', currentUid), limit(80)),
        (snap) => {
          const next: Record<string, PostItem> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapPostDoc(docSnap.id, docSnap.data() as Record<string, unknown>, 'posts');
          });
          setOwnPostsMobileMap(next);
        },
        (err) => console.warn('own posts (authorId) query warning:', err.message)
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'posts'), where('userId', '==', currentUid), limit(80)),
        (snap) => {
          const next: Record<string, PostItem> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapPostDoc(docSnap.id, docSnap.data() as Record<string, unknown>, 'posts');
          });
          setOwnPostsUserIdMap(next);
        },
        (err) => console.warn('own posts (userId) query warning:', err.message)
      )
    );

    // Top-level Reels collection (shared with Android mobile app)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'reels'), where('audience', 'in', PUBLIC_AUDIENCES), limit(60)),
        (snap) => {
          const next: Record<string, PostItem> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapPostDoc(docSnap.id, docSnap.data() as Record<string, unknown>, 'reels');
          });
          setPublicReelsMap(next);
        },
        (err) => console.warn('public reels query warning:', err.message)
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'reels'), where('authorUid', '==', currentUid), limit(60)),
        (snap) => {
          const next: Record<string, PostItem> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapPostDoc(docSnap.id, docSnap.data() as Record<string, unknown>, 'reels');
          });
          setOwnReelsWebMap(next);
        },
        (err) => console.warn('own reels (authorUid) query warning:', err.message)
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'reels'), where('authorId', '==', currentUid), limit(60)),
        (snap) => {
          const next: Record<string, PostItem> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapPostDoc(docSnap.id, docSnap.data() as Record<string, unknown>, 'reels');
          });
          setOwnReelsMobileMap(next);
        },
        (err) => console.warn('own reels (authorId) query warning:', err.message)
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'reels'), where('userId', '==', currentUid), limit(60)),
        (snap) => {
          const next: Record<string, PostItem> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapPostDoc(docSnap.id, docSnap.data() as Record<string, unknown>, 'reels');
          });
          setOwnReelsUserIdMap(next);
        },
        (err) => console.warn('own reels (userId) query warning:', err.message)
      )
    );

    // Active stories — listen to BOTH numeric epoch-ms AND Firestore Timestamp expiresAt
    const nowMs = Date.now();
    unsubs.push(
      onSnapshot(
        query(collection(db, 'stories'), where('expiresAt', '>', nowMs), limit(80)),
        (snap) => {
          const next: Record<string, StorySlide> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapStoryDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
          });
          setAllStoriesMap(next);
        },
        (err) => console.warn('active stories (number) query warning:', err.message)
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'stories'), where('expiresAt', '>', Timestamp.fromMillis(nowMs)), limit(80)),
        (snap) => {
          const next: Record<string, StorySlide> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapStoryDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
          });
          setAllStoriesTsMap(next);
        },
        (err) => console.warn('active stories (timestamp) query warning:', err.message)
      )
    );

    // Own stories (active + expired archive, authorUid / authorId / userId)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'stories'), where('authorUid', '==', currentUid), limit(100)),
        (snap) => {
          const next: Record<string, StorySlide> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapStoryDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
          });
          setOwnStoriesWebMap(next);
        },
        (err) => console.warn('own stories (authorUid) query warning:', err.message)
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'stories'), where('authorId', '==', currentUid), limit(100)),
        (snap) => {
          const next: Record<string, StorySlide> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapStoryDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
          });
          setOwnStoriesMobileMap(next);
        },
        (err) => console.warn('own stories (authorId) query warning:', err.message)
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'stories'), where('userId', '==', currentUid), limit(100)),
        (snap) => {
          const next: Record<string, StorySlide> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapStoryDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
          });
          setOwnStoriesUserIdMap(next);
        },
        (err) => console.warn('own stories (userId) query warning:', err.message)
      )
    );

    // Story Highlights
    unsubs.push(
      onSnapshot(
        query(collection(db, 'storyHighlights'), limit(60)),
        (snap) => {
          const list: StoryHighlight[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              ownerUid: String(d.ownerUid || ''),
              title: String(d.title || 'Sorotan'),
              coverUrl: typeof d.coverUrl === 'string' && d.coverUrl ? d.coverUrl : undefined,
              storyIds: Array.isArray(d.storyIds) ? d.storyIds.map(String) : [],
              createdAt: toMillis(d.createdAt),
              updatedAt: toMillis(d.updatedAt),
            });
          });
          setStoryHighlights(list.sort((a, b) => b.updatedAt - a.updatedAt));
        },
        () => {}
      )
    );

    // Communities & audio rooms
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'communities'),
          where('kind', 'in', ['community', 'audio']),
          limit(50)
        ),
        (snap) => {
          const list: CommunityItem[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              name: String(d.name || ''),
              description: String(d.description || ''),
              kind: (d.kind as CommunityItem['kind']) || 'community',
              creatorUid: String(d.creatorUid || ''),
              creatorHandle: String(d.creatorHandle || ''),
              members: (d.members as Record<string, true>) || {},
              createdAt: toMillis(d.createdAt),
            });
          });
          setCommunities(list.sort((a, b) => b.createdAt - a.createdAt));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'communities')
      )
    );

    // Direct message threads scoped to participantIds
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'threads'),
          where('participantIds', 'array-contains', currentUid),
          limit(50)
        ),
        (snap) => {
          const list: DmThread[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              participantUids: (d.participantUids as Record<string, true>) || {},
              isGroup: Boolean(d.isGroup),
              ...(typeof d.name === 'string' ? { name: d.name } : {}),
              lastMessageText: String(d.lastMessageText || ''),
              lastMessageAt: Number(d.lastMessageAt || 0),
              ...(typeof d.lastSenderUid === 'string' ? { lastSenderUid: d.lastSenderUid } : {}),
              unreadBy: (d.unreadBy as Record<string, number>) || {},
            });
          });
          setThreads(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'threads')
      )
    );

    // Notifications scoped to currentUid
    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications', currentUid, 'items'), limit(50)),
        (snap) => {
          const list: NotificationItem[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              type: (d.type as NotificationItem['type']) || 'mention',
              actorUid: String(d.actorUid || ''),
              actorHandle: String(d.actorHandle || ''),
              ...(typeof d.actorAvatar === 'string' && d.actorAvatar
                ? { actorAvatar: d.actorAvatar }
                : {}),
              text: String(d.text || ''),
              ...(typeof d.targetId === 'string' ? { targetId: d.targetId } : {}),
              read: Boolean(d.read),
              createdAt: toMillis(d.createdAt),
            });
          });
          setNotifications(list.sort((a, b) => b.createdAt - a.createdAt));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `notifications/${currentUid}/items`)
      )
    );

    // Follow requests targeting currentUid
    unsubs.push(
      onSnapshot(
        query(collection(db, 'followRequests', currentUid, 'items'), limit(50)),
        (snap) => {
          const list: FollowRequest[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              fromUid: String(d.fromUid || docSnap.id),
              handle: String(d.handle || ''),
              name: String(d.name || ''),
              ...(typeof d.avatar === 'string' && d.avatar ? { avatar: d.avatar } : {}),
              createdAt: toMillis(d.createdAt),
            });
          });
          setFollowRequests(list.sort((a, b) => b.createdAt - a.createdAt));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `followRequests/${currentUid}/items`)
      )
    );

    // Active live rooms
    unsubs.push(
      onSnapshot(
        query(collection(db, 'liveRooms'), where('active', '==', true), limit(30)),
        (snap) => {
          const list: LiveRoom[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              hostUid: String(d.hostUid || ''),
              hostHandle: String(d.hostHandle || ''),
              ...(typeof d.hostAvatar === 'string' && d.hostAvatar
                ? { hostAvatar: d.hostAvatar }
                : {}),
              title: String(d.title || ''),
              active: Boolean(d.active),
              viewers: (d.viewers as Record<string, true>) || {},
              ...(typeof d.pinnedComment === 'string' ? { pinnedComment: d.pinnedComment } : {}),
              likesCount: Number(d.likesCount || 0),
              createdAt: toMillis(d.createdAt),
            });
          });
          setLiveRooms(list.sort((a, b) => b.createdAt - a.createdAt));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'liveRooms')
      )
    );

    // Moderation queue (admins see all; regular users see own submitted reports)
    const modQuery = isAdminUser
      ? query(collection(db, 'moderationQueue'), limit(50))
      : query(
          collection(db, 'moderationQueue'),
          where('reporterUid', '==', currentUid),
          limit(50)
        );
    unsubs.push(
      onSnapshot(
        modQuery,
        (snap) => {
          const list: ModerationItem[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              reporterUid: String(d.reporterUid || ''),
              targetType: (d.targetType as ModerationItem['targetType']) || 'post',
              targetId: String(d.targetId || ''),
              title: String(d.title || ''),
              badge: String(d.badge || 'LAPORAN'),
              badgeTone: (d.badgeTone as ModerationItem['badgeTone']) || 'neutral',
              detail: String(d.detail || ''),
              status: (d.status as ModerationItem['status']) || 'pending',
              createdAt: toMillis(d.createdAt),
            });
          });
          setModerationQueue(list.sort((a, b) => b.createdAt - a.createdAt));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'moderationQueue')
      )
    );

    // Feature flags
    unsubs.push(
      onSnapshot(
        query(collection(db, 'featureFlags'), where('enabled', 'in', [true, false]), limit(50)),
        (snap) => {
          const list: FeatureFlag[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              name: String(d.name || ''),
              meta: String(d.meta || ''),
              enabled: Boolean(d.enabled),
            });
          });
          setFeatureFlags(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'featureFlags')
      )
    );

    // User prefs
    unsubs.push(
      onSnapshot(
        doc(db, 'userPrefs', currentUid),
        (snap) => {
          const val = (snap.data() as Partial<UserPrefs>) || {};
          setPrefs({
            quietHours: Boolean(val.quietHours),
            darkMode: Boolean(val.darkMode),
            language: val.language === 'en' ? 'en' : 'id',
            notifyLikes: val.notifyLikes !== false,
            notifyComments: val.notifyComments !== false,
            notifyMessages: val.notifyMessages !== false,
            notifyStories: val.notifyStories !== false,
            hiddenTopics: val.hiddenTopics || {},
            blockedUsers: val.blockedUsers || {},
            drafts: val.drafts || {},
          });
        },
        (err) => handleFirestoreError(err, OperationType.GET, `userPrefs/${currentUid}`)
      )
    );

    // Call signaling scoped to participantIds
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'calls'),
          where('participantIds', 'array-contains', currentUid),
          limit(20)
        ),
        (snap) => {
          const next: Record<string, ActiveCallSession> = {};
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            next[docSnap.id] = {
              id: docSnap.id,
              callerUid: String(d.callerUid || ''),
              callerHandle: String(d.callerHandle || ''),
              ...(typeof d.callerAvatar === 'string' && d.callerAvatar
                ? { callerAvatar: d.callerAvatar }
                : {}),
              calleeUid: String(d.calleeUid || ''),
              calleeHandle: String(d.calleeHandle || ''),
              ...(typeof d.calleeAvatar === 'string' && d.calleeAvatar
                ? { calleeAvatar: d.calleeAvatar }
                : {}),
              mode: (d.mode as ActiveCallSession['mode']) || 'audio',
              status: (d.status as ActiveCallSession['status']) || 'ended',
              startedAt: Number(d.startedAt || 0),
            };
          });
          setCallsMap(next);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'calls')
      )
    );

    return () => unsubs.forEach((u) => u());
  }, [authReady, currentUid, isAdminUser]);

  // Check seen status once per active story ID via lightweight getDoc (quota-efficient)
  useEffect(() => {
    if (!currentUid) return;
    const activeIds = Object.values(allStoriesMap)
      .filter((s) => s.authorUid !== currentUid && s.expiresAt > Date.now())
      .map((s) => s.id);
    const missing = activeIds.filter((id) => !seenStoryIds[id]);
    if (missing.length === 0) return;

    let cancelled = false;
    Promise.all(
      missing.slice(0, 30).map(async (sid) => {
        try {
          const snap = await getDoc(doc(db, 'stories', sid, 'views', currentUid));
          return snap.exists() ? sid : null;
        } catch {
          return null;
        }
      })
    ).then((found) => {
      if (cancelled) return;
      const updates: Record<string, true> = {};
      found.forEach((id) => {
        if (id) updates[id] = true;
      });
      if (Object.keys(updates).length > 0) {
        setSeenStoryIds((prev) => ({ ...prev, ...updates }));
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUid, Object.keys(allStoriesMap).join(',')]);

  // Listen to comments & verify subcollection like marker for the active lightbox post/reel
  useEffect(() => {
    if (!authReady || !currentUid || !lightboxPost) {
      setLightboxSubLiked(false);
      return;
    }
    const colName = lightboxPost.sourceCollection || 'posts';
    const cPath = `${colName}/${lightboxPost.id}/comments`;
    const unsub = onSnapshot(
      query(collection(db, colName, lightboxPost.id, 'comments'), limit(120)),
      (snap) => {
        const list: CommentItem[] = [];
        snap.forEach((docSnap) => {
          list.push(mapCommentDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
        });
        setCommentsByPost((prev) => ({
          ...prev,
          [lightboxPost.id]: list.sort((a, b) => a.createdAt - b.createdAt),
        }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, cPath)
    );
    let cancelled = false;
    getDoc(doc(db, colName, lightboxPost.id, 'likes', currentUid))
      .then((snap) => {
        if (!cancelled) setLightboxSubLiked(snap.exists());
      })
      .catch(() => {
        if (!cancelled) setLightboxSubLiked(false);
      });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, currentUid, lightboxPost?.id, lightboxPost?.sourceCollection]);

  // Active DM thread messages
  useEffect(() => {
    if (!authReady || !currentUid || !activeThreadId) {
      setMessages([]);
      return;
    }
    const msgPath = `threads/${activeThreadId}/messages`;
    const unsub = onSnapshot(
      query(collection(db, 'threads', activeThreadId, 'messages'), limit(100)),
      (snap) => {
        const list: DmMessage[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            senderUid: String(d.senderUid || ''),
            senderHandle: String(d.senderHandle || ''),
            type: (d.type as DmMessage['type']) || 'text',
            ...(typeof d.text === 'string' ? { text: d.text } : {}),
            ...(d.mediaAsset ? { mediaAsset: d.mediaAsset as MediaAssetRef } : {}),
            ...(d.sharedRef ? { sharedRef: d.sharedRef as SharedContentRef } : {}),
            ...(typeof d.duration === 'string' ? { duration: d.duration } : {}),
            readBy: (d.readBy as Record<string, true>) || {},
            createdAt: toMillis(d.createdAt),
          });
        });
        setMessages(list.sort((a, b) => a.createdAt - b.createdAt));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath)
    );

    void updateDoc(doc(db, 'threads', activeThreadId), {
      [`unreadBy.${currentUid}`]: 0,
    }).catch(() => {});

    return () => unsub();
  }, [authReady, currentUid, activeThreadId]);

  // Active Live Room comments & viewer presence
  useEffect(() => {
    if (!authReady || !currentUid || !activeLiveRoomId) {
      setLiveComments([]);
      return;
    }
    const roomRef = doc(db, 'liveRooms', activeLiveRoomId);
    void updateDoc(roomRef, { [`viewers.${currentUid}`]: true }).catch(() => {});

    const unsub = onSnapshot(
      query(collection(db, 'liveRooms', activeLiveRoomId, 'comments'), limit(100)),
      (snap) => {
        const list: LiveChatMsg[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          list.push({
            id: docSnap.id,
            authorUid: String(d.authorUid || ''),
            authorHandle: String(d.authorHandle || ''),
            ...(typeof d.authorAvatar === 'string' && d.authorAvatar
              ? { authorAvatar: d.authorAvatar }
              : {}),
            text: String(d.text || ''),
            createdAt: toMillis(d.createdAt),
          });
        });
        setLiveComments(list.sort((a, b) => a.createdAt - b.createdAt));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `liveRooms/${activeLiveRoomId}/comments`)
    );

    return () => {
      unsub();
      void updateDoc(roomRef, { [`viewers.${currentUid}`]: deleteField() }).catch(() => {});
    };
  }, [authReady, currentUid, activeLiveRoomId]);

  // Merged users, posts, reels & stories
  const mergedUsersMap = useMemo(() => {
    if (!currentUser) return usersMap;
    return { ...usersMap, [currentUser.uid]: currentUser };
  }, [usersMap, currentUser]);

  const usersList = useMemo(() => Object.values(mergedUsersMap), [mergedUsersMap]);

  const mergedContentMap = useMemo(() => {
    const out: Record<string, PostItem> = {};
    [
      publicPostsMap,
      ownPostsWebMap,
      ownPostsMobileMap,
      ownPostsUserIdMap,
      publicReelsMap,
      ownReelsWebMap,
      ownReelsMobileMap,
      ownReelsUserIdMap,
    ].forEach((bucket) => {
      Object.values(bucket).forEach((item) => {
        out[postKey(item)] = item;
      });
    });
    return out;
  }, [
    publicPostsMap,
    ownPostsWebMap,
    ownPostsMobileMap,
    ownPostsUserIdMap,
    publicReelsMap,
    ownReelsWebMap,
    ownReelsMobileMap,
    ownReelsUserIdMap,
  ]);

  const allPosts = useMemo(
    () =>
      Object.values(mergedContentMap)
        .filter((p) => {
          const hiddenKeys = Object.keys(prefs.hiddenTopics || {});
          if (hiddenKeys.length === 0) return true;
          const captionLower = (p.caption || '').toLowerCase();
          return !hiddenKeys.some((t) => captionLower.includes(t.toLowerCase()));
        })
        .sort((a, b) => b.createdAt - a.createdAt),
    [mergedContentMap, prefs.hiddenTopics]
  );

  const reels = useMemo(() => allPosts.filter((p) => p.kind === 'reel'), [allPosts]);

  // Keep open lightbox synced with live Firestore updates & subcollection like status
  const liveLightboxPost = useMemo(() => {
    if (!lightboxPost) return null;
    const base = mergedContentMap[postKey(lightboxPost)] || lightboxPost;
    if (lightboxSubLiked && currentUid && !base.likes?.[currentUid]) {
      return { ...base, likes: { ...(base.likes || {}), [currentUid]: true as const } };
    }
    return base;
  }, [lightboxPost, mergedContentMap, lightboxSubLiked, currentUid]);

  // Combined stories (numeric + Timestamp expiresAt + own archive)
  const combinedStoriesMap = useMemo(
    () => ({
      ...allStoriesMap,
      ...allStoriesTsMap,
      ...ownStoriesWebMap,
      ...ownStoriesMobileMap,
      ...ownStoriesUserIdMap,
    }),
    [allStoriesMap, allStoriesTsMap, ownStoriesWebMap, ownStoriesMobileMap, ownStoriesUserIdMap]
  );

  const activeStories = useMemo(() => {
    const now = Date.now();
    return Object.values(combinedStoriesMap)
      .filter((s) => s.expiresAt > now && !s.archived)
      .filter((s) => {
        if (!currentUid) return false;
        if (s.authorUid === currentUid) return true;
        if (s.hiddenFrom?.[currentUid]) return false;
        const author = mergedUsersMap[s.authorUid];
        if (author?.hideStoryFrom?.[currentUid]) return false;
        if (s.isCloseFriends || s.audience === 'close_friends') {
          return Boolean(author?.closeFriends?.[currentUid]);
        }
        return true;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [combinedStoriesMap, currentUid, mergedUsersMap]);

  const ownAllStories = useMemo(() => {
    if (!currentUid) return [];
    return Object.values(combinedStoriesMap)
      .filter((s) => s.authorUid === currentUid)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [combinedStoriesMap, currentUid]);

  const ownArchivedStories = useMemo(() => {
    const now = Date.now();
    return ownAllStories.filter((s) => s.expiresAt <= now || s.archived);
  }, [ownAllStories]);

  const ownHighlights = useMemo(() => {
    if (!currentUid) return [];
    return storyHighlights.filter((h) => h.ownerUid === currentUid);
  }, [storyHighlights, currentUid]);

  // Sync storyViewerItems with live Firestore updates
  const resolvedStoryViewerItems = useMemo(() => {
    if (!storyViewerItems) return activeStories;
    return storyViewerItems
      .map((s) => combinedStoriesMap[s.id] || s)
      .filter(Boolean);
  }, [storyViewerItems, activeStories, combinedStoriesMap]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );
  const unreadMessages = useMemo(() => {
    if (!currentUid) return 0;
    return threads.reduce((sum, t) => sum + (t.unreadBy?.[currentUid] || 0), 0);
  }, [threads, currentUid]);

  const incomingCall = useMemo(() => {
    if (!currentUid || activeCallId) return null;
    return (
      Object.values(callsMap).find(
        (c) => c.calleeUid === currentUid && c.status === 'ringing'
      ) || null
    );
  }, [callsMap, currentUid, activeCallId]);

  const activeCall = activeCallId ? callsMap[activeCallId] || null : null;
  const activeLiveRoom = activeLiveRoomId
    ? liveRooms.find((r) => r.id === activeLiveRoomId) || null
    : null;
  const draftsList = useMemo(
    () =>
      Object.entries(prefs.drafts || {})
        .map(([k, v]) => ({ ...v, id: v.id || k }))
        .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)),
    [prefs.drafts]
  );

  // Helper: persist user prefs safely
  const patchPrefs = async (patch: Record<string, unknown>) => {
    if (!currentUser) return;
    const pRef = doc(db, 'userPrefs', currentUser.uid);
    try {
      await setDoc(
        pRef,
        {
          quietHours: prefs.quietHours,
          darkMode: prefs.darkMode,
          language: prefs.language || 'id',
          notifyLikes: prefs.notifyLikes !== false,
          notifyComments: prefs.notifyComments !== false,
          notifyMessages: prefs.notifyMessages !== false,
          notifyStories: prefs.notifyStories !== false,
          hiddenTopics: prefs.hiddenTopics || {},
          blockedUsers: prefs.blockedUsers || {},
          drafts: prefs.drafts || {},
          ...patch,
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `userPrefs/${currentUser.uid}`);
    }
  };

  // Helper: push notification
  const pushNotification = async (
    targetUid: string,
    payload: Omit<NotificationItem, 'id' | 'createdAt' | 'read'>
  ) => {
    if (!currentUser || !targetUid || targetUid === currentUser.uid) return;
    try {
      await addDoc(collection(db, 'notifications', targetUid, 'items'), {
        ...payload,
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal notification failure
    }
  };

  const notifyMentions = async (
    text: string,
    type: 'mention' | 'story_mention',
    targetId: string,
    label: string
  ) => {
    if (!currentUser) return;
    const handles = extractMentions(text);
    for (const h of handles) {
      const target = usersList.find((u) => u.handle.toLowerCase() === h);
      if (target && target.uid !== currentUser.uid) {
        await pushNotification(target.uid, {
          type,
          actorUid: currentUser.uid,
          actorHandle: currentUser.handle,
          ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
          text: label,
          targetId,
        });
      }
    }
  };

  // Helper: build SharedContentRef
  const buildPostShareRef = (post: PostItem): SharedContentRef => ({
    kind: post.kind === 'reel' ? 'reel' : 'post',
    id: post.id,
    sourceCollection: post.sourceCollection || (post.kind === 'reel' ? 'reels' : 'posts'),
    authorUid: post.authorUid,
    authorHandle: post.authorHandle,
    ...(post.authorAvatar ? { authorAvatar: post.authorAvatar } : {}),
    ...(post.mediaAsset?.url ? { previewUrl: post.mediaAsset.url } : {}),
    mediaKind: post.mediaAsset?.kind === 'video' ? 'video' : post.mediaAsset ? 'image' : 'text',
    caption: (post.caption || '').slice(0, 140),
  });

  const buildStoryShareRef = (story: StorySlide): SharedContentRef => ({
    kind: 'story',
    id: story.id,
    sourceCollection: 'stories',
    authorUid: story.authorUid,
    authorHandle: story.authorHandle,
    ...(story.authorAvatar ? { authorAvatar: story.authorAvatar } : {}),
    ...(story.mediaAsset?.url ? { previewUrl: story.mediaAsset.url } : {}),
    mediaKind: story.mediaKind || (story.mediaAsset?.kind === 'video' ? 'video' : 'image'),
    caption: (story.caption || '').slice(0, 140),
    expiresAt: story.expiresAt,
  });

  // --- Profile Mutations ---
  const handleSaveProfile = async (patch: Partial<UserProfile>, newHandle?: string) => {
    if (!currentUser) return;
    const uid = currentUser.uid;
    const firestorePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };

    if (patch.name !== undefined) {
      firestorePatch.name = patch.name.slice(0, 80);
      firestorePatch.displayName = patch.name.slice(0, 80);
    }
    if (patch.role !== undefined) firestorePatch.role = patch.role.slice(0, 80);
    if (patch.bio !== undefined) firestorePatch.bio = patch.bio.slice(0, 300);
    if (patch.website !== undefined) firestorePatch.website = patch.website.slice(0, 200);
    if (patch.location !== undefined) firestorePatch.location = patch.location.slice(0, 120);
    if (patch.avatar !== undefined) {
      firestorePatch.avatar = patch.avatar.slice(0, 1000);
      firestorePatch.avatarUrl = patch.avatar.slice(0, 1000);
    }
    if (patch.avatarAssetId !== undefined) {
      firestorePatch.avatarAssetId = patch.avatarAssetId.slice(0, 128);
    }

    try {
      if (newHandle && newHandle !== currentUser.handle) {
        const clean = newHandle.toLowerCase().replace(/^@+/, '').slice(0, 32);
        const batch = writeBatch(db);
        const newRef = doc(db, 'usernames', clean);
        const oldRef = doc(db, 'usernames', currentUser.handle);
        const oldSnap = await getDoc(oldRef);
        batch.set(newRef, { uid, handle: clean, createdAt: serverTimestamp() });
        if (oldSnap.exists() && oldSnap.data().uid === uid) {
          batch.delete(oldRef);
        }
        firestorePatch.handle = clean;
        firestorePatch.username = clean;
        batch.update(doc(db, 'users', uid), firestorePatch);
        await batch.commit();
      } else {
        await updateDoc(doc(db, 'users', uid), firestorePatch);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      throw err;
    }
  };

  // --- Mobile Back Button History Sync ---
  const activeLiveRoomForBack = activeLiveRoomId
    ? liveRooms.find((r) => r.id === activeLiveRoomId) || null
    : null;
  const isHostLive = route === 'live' && activeLiveRoomForBack?.hostUid === currentUid;

  useEffect(() => {
    uiSnapshotRef.current = {
      route,
      hasShare: Boolean(shareItem),
      hasHighlight: highlightModalOpen,
      hasLightbox: Boolean(lightboxPost),
      isHostLive,
      isSignedIn: Boolean(currentUser),
    };
  }, [route, shareItem, highlightModalOpen, lightboxPost, isHostLive, currentUser]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.history.replaceState({ mova: true, route: 'home' }, '');

    const onPopState = () => {
      const snap = uiSnapshotRef.current;
      if (!snap.isSignedIn) return;

      // 1. Close top-most modal/overlay first without leaving the current page
      if (snap.hasShare) {
        setShareItem(null);
        window.history.pushState({ mova: true, route: snap.route }, '');
        return;
      }
      if (snap.hasHighlight) {
        setHighlightModalOpen(false);
        setEditingHighlight(null);
        setHighlightPreselectStoryId(null);
        window.history.pushState({ mova: true, route: snap.route }, '');
        return;
      }
      if (snap.hasLightbox) {
        setLightboxPost(null);
        window.history.pushState({ mova: true, route: snap.route }, '');
        return;
      }

      // 2. Exceptions: never accidentally leave an active call or active host livestream via back button
      if (snap.route === 'call') {
        window.history.pushState({ mova: true, route: 'call' }, '');
        showToast('Gunakan tombol Akhiri Panggilan untuk keluar.');
        return;
      }
      if (snap.isHostLive) {
        window.history.pushState({ mova: true, route: 'live' }, '');
        showToast('Akhiri siaran langsung terlebih dahulu.');
        return;
      }

      // 3. Pop back to the previously opened page if history stack has entries
      if (routeStackRef.current.length > 0) {
        const prevRoute = routeStackRef.current[routeStackRef.current.length - 1];
        routeStackRef.current = routeStackRef.current.slice(0, -1);
        isPoppingRef.current = true;
        setRoute(prevRoute);
        window.setTimeout(() => {
          isPoppingRef.current = false;
        }, 0);
        return;
      }

      // 4. If not on root 'home', return cleanly to 'home' once; at root allow browser default exit
      if (snap.route !== 'home') {
        isPoppingRef.current = true;
        setRoute('home');
        window.setTimeout(() => {
          isPoppingRef.current = false;
        }, 0);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [showToast]);

  // --- Post / Reel CRUD Mutations ---
  const handleToggleLike = async (post: PostItem) => {
    if (!currentUser) return;
    const colName = post.sourceCollection || 'posts';
    const isLightboxTarget = lightboxPost?.id === post.id;
    const already =
      Boolean(post.likes?.[currentUser.uid]) || (isLightboxTarget && lightboxSubLiked);
    const currentCount = Math.max(Object.keys(post.likes || {}).length, post.likesCount || 0);
    const nextCount = already ? Math.max(0, currentCount - 1) : currentCount + 1;

    try {
      await updateDoc(doc(db, colName, post.id), {
        [`likes.${currentUser.uid}`]: already ? deleteField() : true,
        likesCount: nextCount,
      });
      await (already
        ? deleteDoc(doc(db, colName, post.id, 'likes', currentUser.uid))
        : setDoc(doc(db, colName, post.id, 'likes', currentUser.uid), {
            uid: currentUser.uid,
            userId: currentUser.uid,
            createdAt: serverTimestamp(),
          })
      ).catch(() => {});
      if (isLightboxTarget) setLightboxSubLiked(!already);
      if (!already) {
        await pushNotification(post.authorUid, {
          type: 'like',
          actorUid: currentUser.uid,
          actorHandle: currentUser.handle,
          ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
          text: post.kind === 'reel' ? 'menyukai Reels Anda.' : 'menyukai postingan Anda.',
          targetId: post.id,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${colName}/${post.id}`);
    }
  };

  const handleToggleBookmark = async (post: PostItem) => {
    if (!currentUser) return;
    const colName = post.sourceCollection || 'posts';
    const already = Boolean(post.bookmarks?.[currentUser.uid]);
    try {
      await updateDoc(doc(db, colName, post.id), {
        [`bookmarks.${currentUser.uid}`]: already ? deleteField() : true,
      });
      showToast(already ? 'Dihapus dari tersimpan.' : 'Disimpan ke profil.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${colName}/${post.id}`);
    }
  };

  const handleToggleRepost = async (post: PostItem) => {
    if (!currentUser) return;
    const colName = post.sourceCollection || 'posts';
    const already = Boolean(post.reposts?.[currentUser.uid]);
    try {
      await updateDoc(doc(db, colName, post.id), {
        [`reposts.${currentUser.uid}`]: already ? deleteField() : true,
      });
      if (!already) showToast('Berhasil di-repost.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${colName}/${post.id}`);
    }
  };

  const handleToggleFollow = async (targetUser: UserProfile) => {
    if (!currentUser || targetUser.uid === currentUser.uid) return;
    const already = Boolean(currentUser.following?.[targetUser.uid]);
    try {
      if (already) {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          [`following.${targetUser.uid}`]: deleteField(),
        });
        showToast(`Berhenti mengikuti @${targetUser.handle}.`);
        return;
      }
      if (targetUser.isPrivate) {
        await setDoc(doc(db, 'followRequests', targetUser.uid, 'items', currentUser.uid), {
          fromUid: currentUser.uid,
          handle: currentUser.handle,
          name: currentUser.name,
          ...(currentUser.avatar ? { avatar: currentUser.avatar } : {}),
          createdAt: serverTimestamp(),
        });
        showToast(`Permintaan mengikuti dikirim ke @${targetUser.handle}.`);
      } else {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          [`following.${targetUser.uid}`]: true,
        });
        await pushNotification(targetUser.uid, {
          type: 'follow',
          actorUid: currentUser.uid,
          actorHandle: currentUser.handle,
          ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
          text: 'mulai mengikuti Anda.',
        });
        showToast(`Mengikuti @${targetUser.handle}.`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const handleToggleFollowByUid = (uid: string, handle: string) => {
    const target = mergedUsersMap[uid];
    if (target) {
      void handleToggleFollow(target);
    } else if (currentUser) {
      const already = Boolean(currentUser.following?.[uid]);
      void updateDoc(doc(db, 'users', currentUser.uid), {
        [`following.${uid}`]: already ? deleteField() : true,
      }).then(() => {
        if (!already) showToast(`Mengikuti @${handle}.`);
      });
    }
  };

  const handleAddComment = async (
    post: PostItem,
    text: string,
    parentCommentId?: string | null
  ) => {
    if (!currentUser || !text.trim()) return;
    const colName = post.sourceCollection || 'posts';
    const clean = text.trim().slice(0, 1000);
    const mentions = extractMentions(clean);
    const colRef = collection(db, colName, post.id, 'comments');
    try {
      const docRef = await addDoc(colRef, {
        authorId: currentUser.uid,
        authorUid: currentUser.uid,
        authorUsername: currentUser.handle,
        authorHandle: currentUser.handle,
        authorName: currentUser.name,
        ...(currentUser.avatar
          ? { authorAvatar: currentUser.avatar, authorAvatarUrl: currentUser.avatar }
          : {}),
        text: clean,
        parentCommentId: parentCommentId || null,
        likes: {},
        mentions,
        createdAt: serverTimestamp(),
      });
      setCommentsByPost((prev) => ({
        ...prev,
        [post.id]: [
          ...(prev[post.id] || []),
          {
            id: docRef.id,
            authorUid: currentUser.uid,
            authorHandle: currentUser.handle,
            authorName: currentUser.name,
            ...(currentUser.avatar ? { authorAvatar: currentUser.avatar } : {}),
            text: clean,
            parentCommentId: parentCommentId || null,
            likes: {},
            mentions,
            createdAt: Date.now(),
          },
        ],
      }));
      void updateDoc(doc(db, colName, post.id), {
        commentsCount: increment(1),
      }).catch(() => {});
      await pushNotification(post.authorUid, {
        type: 'comment',
        actorUid: currentUser.uid,
        actorHandle: currentUser.handle,
        ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
        text: `mengomentari: "${clean.slice(0, 48)}"`,
        targetId: post.id,
      });
      await notifyMentions(clean, 'mention', post.id, `menyebut Anda dalam komentar.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `${colName}/${post.id}/comments`);
    }
  };

  const handleToggleLikeComment = async (post: PostItem, comment: CommentItem) => {
    if (!currentUser) return;
    const colName = post.sourceCollection || 'posts';
    const already = Boolean(comment.likes?.[currentUser.uid]);
    try {
      await updateDoc(doc(db, colName, post.id, 'comments', comment.id), {
        [`likes.${currentUser.uid}`]: already ? deleteField() : true,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${colName}/${post.id}/comments/${comment.id}`);
    }
  };

  const handleEditComment = async (post: PostItem, comment: CommentItem, text: string) => {
    if (!currentUser || comment.authorUid !== currentUser.uid) return;
    const colName = post.sourceCollection || 'posts';
    const clean = text.trim().slice(0, 1000);
    if (!clean) return;
    try {
      await updateDoc(doc(db, colName, post.id, 'comments', comment.id), {
        text: clean,
        mentions: extractMentions(clean),
        editedAt: serverTimestamp(),
      });
      showToast('Komentar diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${colName}/${post.id}/comments/${comment.id}`);
    }
  };

  const handleDeleteComment = async (post: PostItem, comment: CommentItem) => {
    if (!currentUser || comment.authorUid !== currentUser.uid) return;
    const colName = post.sourceCollection || 'posts';
    try {
      await deleteDoc(doc(db, colName, post.id, 'comments', comment.id));
      void updateDoc(doc(db, colName, post.id), {
        commentsCount: increment(-1),
      }).catch(() => {});
      showToast('Komentar dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${colName}/${post.id}/comments/${comment.id}`);
    }
  };

  const handleDeletePost = async (post: PostItem) => {
    if (!currentUser || post.authorUid !== currentUser.uid) return;
    const colName = post.sourceCollection || 'posts';
    try {
      await deleteDoc(doc(db, colName, post.id));
      if (lightboxPost?.id === post.id) setLightboxPost(null);
      showToast(post.kind === 'reel' ? 'Reels dihapus.' : 'Postingan dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${colName}/${post.id}`);
    }
  };

  const handleReportPost = async (post: PostItem) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'moderationQueue'), {
        reporterUid: currentUser.uid,
        targetType: 'post',
        targetId: post.id,
        title: `Laporan postingan @${post.authorHandle}`.slice(0, 160),
        badge: 'LAPORAN',
        badgeTone: 'error',
        detail: (post.caption || '(Media tanpa caption)').slice(0, 500),
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      showToast('Laporan berhasil dikirim.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'moderationQueue');
    }
  };

  const handlePublish = async (payload: {
    format: CreateFormat;
    caption: string;
    location: string;
    audience: string;
    audioLabel?: string;
    allowComments: boolean;
    taggedUsers?: string[];
    mediaAsset?: MediaAssetRef;
    mediaAssets?: MediaAssetRef[];
  }) => {
    if (!currentUser) return;
    if (payload.format === 'story') {
      navigateTo('story-editor');
      return;
    }

    const isReel = payload.format === 'reels';
    const colName = isReel ? 'reels' : 'posts';
    const mediaList =
      payload.mediaAssets && payload.mediaAssets.length > 0
        ? payload.mediaAssets
        : payload.mediaAsset
          ? [payload.mediaAsset]
          : [];
    const primaryMedia = mediaList[0];
    const kind: PostItem['kind'] = isReel ? 'reel' : primaryMedia ? 'photo' : 'text';
    const audienceKey = normalizeAudience(payload.audience);

    try {
      const created = await addDoc(collection(db, colName), {
        authorId: currentUser.uid,
        authorUid: currentUser.uid,
        authorUsername: currentUser.handle,
        authorHandle: currentUser.handle,
        authorName: currentUser.name,
        ...(currentUser.avatar
          ? { authorAvatar: currentUser.avatar, authorAvatarUrl: currentUser.avatar }
          : {}),
        verified: Boolean(currentUser.verified),
        ...(payload.location ? { location: payload.location.slice(0, 120) } : {}),
        audience: audienceKey,
        ...(primaryMedia ? { mediaAsset: primaryMedia, mediaUrl: primaryMedia.url } : {}),
        ...(primaryMedia?.kind === 'video' ? { videoUrl: primaryMedia.url } : {}),
        ...(primaryMedia?.kind === 'image' ? { imageUrl: primaryMedia.url } : {}),
        ...(mediaList.length > 0
          ? { mediaAssets: mediaList, mediaUrls: mediaList.map((m) => m.url) }
          : {}),
        ...(payload.taggedUsers && payload.taggedUsers.length > 0
          ? { taggedUsers: payload.taggedUsers.slice(0, 20) }
          : {}),
        ...(primaryMedia?.width && primaryMedia?.height
          ? { aspectRatio: primaryMedia.width / primaryMedia.height }
          : {}),
        caption: payload.caption.slice(0, 2200),
        kind,
        ...(payload.audioLabel ? { audioLabel: payload.audioLabel.slice(0, 120) } : {}),
        likes: {},
        likesCount: 0,
        reposts: {},
        bookmarks: {},
        viewsCount: 0,
        commentsCount: 0,
        allowComments: payload.allowComments,
        createdAt: serverTimestamp(),
      });
      await notifyMentions(
        payload.caption,
        'mention',
        created.id,
        isReel ? 'menyebut Anda di Reels.' : 'menyebut Anda di postingan.'
      );
      showToast(isReel ? 'Reels berhasil diterbitkan.' : 'Postingan berhasil diterbitkan.');
      navigateTo(isReel ? 'reels' : 'home', { replace: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, colName);
      throw err;
    }
  };

  // --- Stories Ecosystem Mutations ---
  const handlePublishStory = async (draft: StoryPublishDraft) => {
    if (!currentUser) return;
    const now = Date.now();
    const isClose = draft.audience === 'close_friends';
    try {
      const created = await addDoc(collection(db, 'stories'), {
        authorId: currentUser.uid,
        authorUid: currentUser.uid,
        authorUsername: currentUser.handle,
        authorHandle: currentUser.handle,
        authorName: currentUser.name,
        ...(currentUser.avatar
          ? { authorAvatar: currentUser.avatar, authorAvatarUrl: currentUser.avatar }
          : {}),
        ...(draft.mediaAsset ? { mediaAsset: draft.mediaAsset, mediaUrl: draft.mediaAsset.url } : {}),
        ...(draft.mediaAsset?.kind === 'video' ? { videoUrl: draft.mediaAsset.url } : {}),
        ...(draft.mediaAsset?.kind === 'image' ? { imageUrl: draft.mediaAsset.url } : {}),
        mediaKind: draft.mediaKind,
        ...(draft.backgroundStyle ? { backgroundStyle: draft.backgroundStyle } : {}),
        ...(draft.aspectRatio ? { aspectRatio: draft.aspectRatio } : {}),
        ...(draft.width ? { width: draft.width } : {}),
        ...(draft.height ? { height: draft.height } : {}),
        ...(draft.durationSec ? { durationSec: draft.durationSec } : {}),
        ...(draft.location ? { location: draft.location.slice(0, 120) } : {}),
        ...(draft.audioLabel ? { audioLabel: draft.audioLabel.slice(0, 120) } : {}),
        ...(draft.caption ? { caption: draft.caption.slice(0, 600) } : {}),
        audience: draft.audience,
        isCloseFriends: isClose,
        allowReshare: draft.allowReshare,
        allowReplies: draft.allowReplies,
        overlays: draft.overlays.slice(0, 30),
        drawings: draft.drawings.slice(0, 60),
        mentions: draft.mentions.slice(0, 20),
        likes: {},
        viewsCount: 0,
        sharesCount: 0,
        archived: false,
        createdAt: serverTimestamp(),
        expiresAt: now + 24 * 60 * 60 * 1000,
      });

      for (const h of draft.mentions) {
        const target = usersList.find((u) => u.handle.toLowerCase() === h.toLowerCase());
        if (target && target.uid !== currentUser.uid) {
          await pushNotification(target.uid, {
            type: 'story_mention',
            actorUid: currentUser.uid,
            actorHandle: currentUser.handle,
            ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
            text: 'menyebut Anda dalam Story.',
            targetId: created.id,
          });
        }
      }

      showToast('Story 24 jam berhasil diterbitkan.');
      navigateTo('home', { replace: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'stories');
      throw err;
    }
  };

  const handleMarkStoryViewed = useCallback(
    async (story: StorySlide) => {
      if (!currentUser || story.authorUid === currentUser.uid) return;
      if (seenStoryIds[story.id]) return;
      setSeenStoryIds((prev) => ({ ...prev, [story.id]: true }));
      try {
        const vRef = doc(db, 'stories', story.id, 'views', currentUser.uid);
        const existing = await getDoc(vRef);
        if (!existing.exists()) {
          await setDoc(vRef, {
            uid: currentUser.uid,
            handle: currentUser.handle,
            name: currentUser.name,
            ...(currentUser.avatar ? { avatar: currentUser.avatar } : {}),
            viewedAt: Date.now(),
          });
          void updateDoc(doc(db, 'stories', story.id), {
            viewsCount: increment(1),
          }).catch(() => {});
        }
      } catch {
        // Non-fatal view recording
      }
    },
    [currentUser, seenStoryIds]
  );

  const handleToggleStoryLike = async (story: StorySlide) => {
    if (!currentUser) return;
    const already = Boolean(story.likes?.[currentUser.uid]);
    try {
      await updateDoc(doc(db, 'stories', story.id), {
        [`likes.${currentUser.uid}`]: already ? deleteField() : true,
      });
      if (story.authorUid !== currentUser.uid) {
        await setDoc(
          doc(db, 'stories', story.id, 'views', currentUser.uid),
          {
            uid: currentUser.uid,
            handle: currentUser.handle,
            name: currentUser.name,
            ...(currentUser.avatar ? { avatar: currentUser.avatar } : {}),
            viewedAt: Date.now(),
            liked: !already,
          },
          { merge: true }
        ).catch(() => {});
      }
      if (!already) {
        await pushNotification(story.authorUid, {
          type: 'story_like',
          actorUid: currentUser.uid,
          actorHandle: currentUser.handle,
          ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
          text: 'menyukai Story Anda.',
          targetId: story.id,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stories/${story.id}`);
    }
  };

  const handleSendStoryReaction = async (story: StorySlide, emoji: string) => {
    if (!currentUser || story.authorUid === currentUser.uid) return;
    try {
      await setDoc(
        doc(db, 'stories', story.id, 'views', currentUser.uid),
        {
          uid: currentUser.uid,
          handle: currentUser.handle,
          name: currentUser.name,
          ...(currentUser.avatar ? { avatar: currentUser.avatar } : {}),
          viewedAt: Date.now(),
          reaction: emoji,
        },
        { merge: true }
      ).catch(() => {});
      await pushNotification(story.authorUid, {
        type: 'story_reaction',
        actorUid: currentUser.uid,
        actorHandle: currentUser.handle,
        ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
        text: `bereaksi ${emoji} pada Story Anda.`,
        targetId: story.id,
      });
      showToast(`Reaksi ${emoji} terkirim.`);
    } catch {
      showToast('Gagal mengirim reaksi.');
    }
  };

  const handleReplyStory = async (story: StorySlide, text: string) => {
    if (!currentUser || !text.trim()) return;
    const tid = await ensureDirectThread(story.authorUid);
    await handleSendMessage(tid, {
      type: 'story_reply',
      text: text.trim(),
      sharedRef: buildStoryShareRef(story),
    });
    if (story.authorUid !== currentUser.uid) {
      await setDoc(
        doc(db, 'stories', story.id, 'views', currentUser.uid),
        {
          uid: currentUser.uid,
          handle: currentUser.handle,
          name: currentUser.name,
          ...(currentUser.avatar ? { avatar: currentUser.avatar } : {}),
          viewedAt: Date.now(),
          replied: true,
        },
        { merge: true }
      ).catch(() => {});
      await pushNotification(story.authorUid, {
        type: 'story_reply',
        actorUid: currentUser.uid,
        actorHandle: currentUser.handle,
        ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
        text: `membalas Story Anda: "${text.trim().slice(0, 48)}"`,
        targetId: story.id,
      });
    }
    showToast(`Balasan terkirim ke @${story.authorHandle}.`);
  };

  const handleReshareToStory = async (story: StorySlide) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'stories'), {
        authorId: currentUser.uid,
        authorUid: currentUser.uid,
        authorUsername: currentUser.handle,
        authorHandle: currentUser.handle,
        authorName: currentUser.name,
        ...(currentUser.avatar
          ? { authorAvatar: currentUser.avatar, authorAvatarUrl: currentUser.avatar }
          : {}),
        ...(story.mediaAsset ? { mediaAsset: story.mediaAsset, mediaUrl: story.mediaAsset.url } : {}),
        mediaKind: story.mediaKind || 'image',
        ...(story.backgroundStyle ? { backgroundStyle: story.backgroundStyle } : {}),
        ...(story.aspectRatio ? { aspectRatio: story.aspectRatio } : {}),
        caption: story.caption || '',
        audience: 'public',
        isCloseFriends: false,
        allowReshare: true,
        allowReplies: true,
        resharedFrom: {
          type: 'story',
          id: story.id,
          authorUid: story.authorUid,
          authorHandle: story.authorHandle,
          ...(story.mediaAsset?.url ? { previewUrl: story.mediaAsset.url } : {}),
          ...(story.caption ? { caption: story.caption.slice(0, 120) } : {}),
        },
        likes: {},
        viewsCount: 0,
        sharesCount: 0,
        archived: false,
        createdAt: serverTimestamp(),
        expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      });
      await pushNotification(story.authorUid, {
        type: 'story_reshare',
        actorUid: currentUser.uid,
        actorHandle: currentUser.handle,
        ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
        text: 'membagikan ulang Story Anda.',
        targetId: story.id,
      });
      showToast('Berhasil ditambahkan ke Story Anda.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'stories');
    }
  };

  const handleVoteOverlayPoll = async (
    story: StorySlide,
    overlay: StoryOverlay,
    optionId: string
  ) => {
    if (!currentUser) return;
    const voteDocId = `${overlay.id}_${currentUser.uid}`;
    await setDoc(doc(db, 'stories', story.id, 'pollVotes', voteDocId), {
      uid: currentUser.uid,
      overlayId: overlay.id,
      optionId,
      createdAt: serverTimestamp(),
    });
  };

  const handleSubmitStoryQuestion = async (
    story: StorySlide,
    overlay: StoryOverlay,
    text: string
  ) => {
    if (!currentUser || !text.trim()) return;
    await addDoc(collection(db, 'stories', story.id, 'questionResponses'), {
      overlayId: overlay.id,
      authorUid: currentUser.uid,
      authorHandle: currentUser.handle,
      ...(currentUser.avatar ? { authorAvatar: currentUser.avatar } : {}),
      text: text.trim().slice(0, 300),
      createdAt: serverTimestamp(),
    });
    showToast('Jawaban Anda terkirim.');
  };

  const handleAnswerQuiz = async (
    story: StorySlide,
    overlay: StoryOverlay,
    optionId: string
  ) => {
    if (!currentUser) return;
    const docId = `${overlay.id}_${currentUser.uid}`;
    await setDoc(doc(db, 'stories', story.id, 'quizAnswers', docId), {
      uid: currentUser.uid,
      overlayId: overlay.id,
      optionId,
      isCorrect: optionId === overlay.quizCorrectId,
      createdAt: serverTimestamp(),
    });
  };

  const handleSubmitSlider = async (
    story: StorySlide,
    overlay: StoryOverlay,
    value: number
  ) => {
    if (!currentUser) return;
    const docId = `${overlay.id}_${currentUser.uid}`;
    await setDoc(doc(db, 'stories', story.id, 'sliderResponses', docId), {
      uid: currentUser.uid,
      overlayId: overlay.id,
      value: Math.min(100, Math.max(0, Math.round(value))),
      createdAt: serverTimestamp(),
    });
  };

  const handleToggleCountdownSub = async (story: StorySlide, overlay: StoryOverlay) => {
    if (!currentUser) return;
    const subId = `${overlay.id}_${currentUser.uid}`;
    const ref = doc(db, 'stories', story.id, 'countdownSubs', subId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await deleteDoc(ref);
      showToast('Pengingat dibatalkan.');
    } else {
      await setDoc(ref, {
        uid: currentUser.uid,
        overlayId: overlay.id,
        createdAt: serverTimestamp(),
      });
      showToast('Pengingat aktif.');
    }
  };

  const handleUpdateStoryPrivacy = async (
    story: StorySlide,
    patch: { isCloseFriends?: boolean; allowReshare?: boolean; allowReplies?: boolean }
  ) => {
    if (!currentUser || story.authorUid !== currentUser.uid) return;
    try {
      await updateDoc(doc(db, 'stories', story.id), {
        ...patch,
        ...(patch.isCloseFriends !== undefined
          ? { audience: patch.isCloseFriends ? 'close_friends' : 'public' }
          : {}),
      });
      showToast('Pengaturan Story diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stories/${story.id}`);
    }
  };

  const handleDeleteStory = async (story: StorySlide) => {
    if (!currentUser || story.authorUid !== currentUser.uid) return;
    try {
      await deleteDoc(doc(db, 'stories', story.id));
      showToast('Story dihapus.');
      if (route === 'story') goBackRoute('home');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `stories/${story.id}`);
    }
  };

  // --- Highlights & Close Friends Mutations ---
  const handleSaveHighlight = async (payload: {
    id?: string;
    title: string;
    storyIds: string[];
    coverUrl?: string;
  }) => {
    if (!currentUser) return;
    try {
      if (payload.id) {
        await updateDoc(doc(db, 'storyHighlights', payload.id), {
          title: payload.title.slice(0, 40),
          storyIds: payload.storyIds.slice(0, 100),
          ...(payload.coverUrl ? { coverUrl: payload.coverUrl } : {}),
          updatedAt: serverTimestamp(),
        });
        showToast('Sorotan diperbarui.');
      } else {
        await addDoc(collection(db, 'storyHighlights'), {
          ownerUid: currentUser.uid,
          title: payload.title.slice(0, 40),
          storyIds: payload.storyIds.slice(0, 100),
          ...(payload.coverUrl ? { coverUrl: payload.coverUrl } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Sorotan ditambahkan ke profil.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storyHighlights');
    }
  };

  const handleDeleteHighlight = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'storyHighlights', id));
      showToast('Sorotan dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `storyHighlights/${id}`);
    }
  };

  const handleToggleCloseFriend = async (targetUid: string) => {
    if (!currentUser) return;
    const already = Boolean(currentUser.closeFriends?.[targetUid]);
    await updateDoc(doc(db, 'users', currentUser.uid), {
      [`closeFriends.${targetUid}`]: already ? deleteField() : true,
    });
  };

  const handleToggleHideStoryFrom = async (targetUid: string) => {
    if (!currentUser) return;
    const already = Boolean(currentUser.hideStoryFrom?.[targetUid]);
    await updateDoc(doc(db, 'users', currentUser.uid), {
      [`hideStoryFrom.${targetUid}`]: already ? deleteField() : true,
    });
  };

  // --- Drafts ---
  const handleSaveDraft = async (draft: Omit<DraftItem, 'id' | 'savedAt'>) => {
    const id = `d_${Date.now()}`;
    await patchPrefs({
      drafts: {
        ...(prefs.drafts || {}),
        [id]: { ...draft, id, savedAt: Date.now() },
      },
    });
  };

  const handleDeleteDraft = async (draftId: string) => {
    if (!currentUser) return;
    await updateDoc(doc(db, 'userPrefs', currentUser.uid), {
      [`drafts.${draftId}`]: deleteField(),
    });
  };

  // --- DM & Share ---
  const ensureDirectThread = async (targetUid: string): Promise<string> => {
    if (!currentUser) throw new Error('Belum masuk.');
    const tid = makeThreadId(currentUser.uid, targetUid);
    const tRef = doc(db, 'threads', tid);
    const snap = await getDoc(tRef);
    if (!snap.exists()) {
      await setDoc(tRef, {
        id: tid,
        participantIds: [currentUser.uid, targetUid].sort(),
        participantUids: { [currentUser.uid]: true, [targetUid]: true },
        isGroup: false,
        lastMessageText: '',
        lastMessageAt: Date.now(),
        unreadBy: { [currentUser.uid]: 0, [targetUid]: 0 },
        createdAt: serverTimestamp(),
      });
    }
    return tid;
  };

  const handleStartDirectChat = async (targetUid: string) => {
    if (!currentUser || targetUid === currentUser.uid) return;
    try {
      const tid = await ensureDirectThread(targetUid);
      setActiveThreadId(tid);
      navigateTo('messages');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'threads');
    }
  };

  const handleSendMessage = async (
    threadId: string,
    payload: {
      type: DmMessage['type'];
      text?: string;
      mediaAsset?: MediaAssetRef;
      sharedRef?: SharedContentRef;
      duration?: string;
    }
  ) => {
    if (!currentUser) return;
    const now = Date.now();
    try {
      await addDoc(collection(db, 'threads', threadId, 'messages'), {
        senderUid: currentUser.uid,
        senderHandle: currentUser.handle,
        type: payload.type,
        ...(payload.text ? { text: payload.text.slice(0, 2000) } : {}),
        ...(payload.mediaAsset ? { mediaAsset: payload.mediaAsset } : {}),
        ...(payload.sharedRef ? { sharedRef: payload.sharedRef } : {}),
        ...(payload.duration ? { duration: payload.duration.slice(0, 16) } : {}),
        readBy: { [currentUser.uid]: true },
        createdAt: serverTimestamp(),
      });

      const thread = threads.find((t) => t.id === threadId);
      const peerUid = Object.keys(thread?.participantUids || {}).find(
        (id) => id !== currentUser.uid
      );
      const preview =
        payload.type === 'text'
          ? (payload.text || '').slice(0, 120)
          : payload.type === 'story_reply'
            ? `Membalas Story: ${(payload.text || '').slice(0, 80)}`
            : payload.type === 'shared_content'
              ? `Membagikan ${payload.sharedRef?.kind === 'reel' ? 'Reels' : payload.sharedRef?.kind === 'story' ? 'Story' : 'postingan'}`
              : payload.type === 'voice'
                ? 'Pesan suara'
                : payload.type === 'photo'
                  ? 'Foto'
                  : payload.type === 'video'
                    ? 'Video'
                    : payload.mediaAsset?.fileName || 'Lampiran';

      const updates: Record<string, unknown> = {
        lastMessageText: preview,
        lastMessageAt: now,
        lastSenderUid: currentUser.uid,
      };
      if (peerUid) {
        updates[`unreadBy.${peerUid}`] = increment(1);
      }
      await updateDoc(doc(db, 'threads', threadId), updates);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `threads/${threadId}/messages`);
    }
  };

  const handleSendShareToUsers = async (
    recipientUids: string[],
    item: SharedContentRef,
    note: string
  ) => {
    if (!currentUser) return;
    for (const uid of recipientUids) {
      const tid = await ensureDirectThread(uid);
      await handleSendMessage(tid, {
        type: 'shared_content',
        text: note || undefined,
        sharedRef: item,
      });
    }
    if (item.kind === 'story') {
      void updateDoc(doc(db, 'stories', item.id), {
        sharesCount: increment(recipientUids.length),
      }).catch(() => {});
    }
    showToast(`Dibagikan ke ${recipientUids.length} teman.`);
  };

  const handleOpenSharedRef = async (ref: SharedContentRef) => {
    if (ref.kind === 'story') {
      if (ref.expiresAt && ref.expiresAt <= Date.now()) {
        showToast('Story ini sudah kedaluwarsa.');
        return;
      }
      const inMemory = combinedStoriesMap[ref.id];
      if (inMemory) {
        setStoryViewerItems([inMemory]);
        setStoryIndex(0);
        navigateTo('story');
        return;
      }
      try {
        const snap = await getDoc(doc(db, 'stories', ref.id));
        if (!snap.exists()) {
          showToast('Story tidak lagi tersedia.');
          return;
        }
        const s = mapStoryDoc(snap.id, snap.data() as Record<string, unknown>);
        if (s.expiresAt <= Date.now() && s.authorUid !== currentUid) {
          showToast('Story ini sudah kedaluwarsa.');
          return;
        }
        setStoryViewerItems([s]);
        setStoryIndex(0);
        navigateTo('story');
      } catch {
        showToast('Story tidak dapat diakses.');
      }
      return;
    }

    const colName = ref.sourceCollection || (ref.kind === 'reel' ? 'reels' : 'posts');
    const cached = mergedContentMap[`${colName}:${ref.id}`];
    if (cached) {
      setLightboxPost(cached);
      return;
    }
    try {
      const snap = await getDoc(doc(db, colName, ref.id));
      if (!snap.exists()) {
        showToast('Konten ini tidak lagi tersedia.');
        return;
      }
      setLightboxPost(mapPostDoc(snap.id, snap.data() as Record<string, unknown>, colName as 'posts' | 'reels'));
    } catch {
      showToast('Konten ini tidak dapat diakses.');
    }
  };

  // --- Calls ---
  const handleStartCall = async (targetUser: UserProfile, mode: 'audio' | 'video') => {
    if (!currentUser) return;
    try {
      const cRef = await addDoc(collection(db, 'calls'), {
        participantIds: [currentUser.uid, targetUser.uid],
        callerUid: currentUser.uid,
        callerHandle: currentUser.handle,
        ...(currentUser.avatar ? { callerAvatar: currentUser.avatar } : {}),
        calleeUid: targetUser.uid,
        calleeHandle: targetUser.handle,
        ...(targetUser.avatar ? { calleeAvatar: targetUser.avatar } : {}),
        mode,
        status: 'ringing',
        startedAt: Date.now(),
        createdAt: serverTimestamp(),
      });
      setActiveCallId(cRef.id);
      navigateTo('call');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'calls');
    }
  };

  const handleAcceptCall = async (callId: string) => {
    await updateDoc(doc(db, 'calls', callId), { status: 'active', startedAt: Date.now() });
    setActiveCallId(callId);
    navigateTo('call');
  };

  const handleEndCall = async (callId?: string) => {
    if (callId) {
      await updateDoc(doc(db, 'calls', callId), { status: 'ended' }).catch(() => {});
    }
    setActiveCallId(null);
    goBackRoute('messages');
  };

  // --- Communities ---
  const handleCreateCommunity = async (
    name: string,
    description: string,
    kind: 'community' | 'audio'
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'communities'), {
        name: name.slice(0, 80),
        description: description.slice(0, 300),
        kind,
        creatorUid: currentUser.uid,
        creatorHandle: currentUser.handle,
        members: { [currentUser.uid]: true },
        createdAt: serverTimestamp(),
      });
      showToast(`${kind === 'audio' ? 'Ruang Audio' : 'Komunitas'} dibuat.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'communities');
    }
  };

  const handleToggleCommunity = async (community: CommunityItem) => {
    if (!currentUser) return;
    const joined = Boolean(community.members?.[currentUser.uid]);
    try {
      await updateDoc(doc(db, 'communities', community.id), {
        [`members.${currentUser.uid}`]: joined ? deleteField() : true,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `communities/${community.id}`);
    }
  };

  // --- Live Rooms ---
  const handleStartLiveRoom = async (title: string) => {
    if (!currentUser) return;
    try {
      const rRef = await addDoc(collection(db, 'liveRooms'), {
        hostUid: currentUser.uid,
        hostHandle: currentUser.handle,
        ...(currentUser.avatar ? { hostAvatar: currentUser.avatar } : {}),
        title: title.slice(0, 140),
        active: true,
        viewers: { [currentUser.uid]: true },
        likesCount: 0,
        createdAt: serverTimestamp(),
      });
      setActiveLiveRoomId(rRef.id);
      showToast('Siaran langsung dimulai.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'liveRooms');
    }
  };

  const handleEndLiveRoom = async (roomId: string) => {
    await updateDoc(doc(db, 'liveRooms', roomId), { active: false });
    setActiveLiveRoomId(null);
    showToast('Siaran langsung diakhiri.');
  };

  const handleSendLiveComment = async (roomId: string, text: string) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'liveRooms', roomId, 'comments'), {
        authorUid: currentUser.uid,
        authorHandle: currentUser.handle,
        ...(currentUser.avatar ? { authorAvatar: currentUser.avatar } : {}),
        text: text.slice(0, 400),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `liveRooms/${roomId}/comments`);
    }
  };

  const handleSendLiveHeart = async (roomId: string) => {
    await updateDoc(doc(db, 'liveRooms', roomId), { likesCount: increment(1) });
  };

  const handlePinLiveComment = async (roomId: string, text: string) => {
    await updateDoc(doc(db, 'liveRooms', roomId), { pinnedComment: text.slice(0, 300) });
    showToast('Komentar disematkan.');
  };

  // --- Notifications & Requests ---
  const handleMarkAllNotifRead = () => {
    if (!currentUser) return;
    notifications.forEach((n) => {
      if (!n.read) {
        void updateDoc(doc(db, 'notifications', currentUser.uid, 'items', n.id), {
          read: true,
        }).catch(() => {});
      }
    });
  };

  const handleAcceptFollowRequest = async (req: FollowRequest) => {
    if (!currentUser) return;
    await updateDoc(doc(db, 'users', req.fromUid), {
      [`following.${currentUser.uid}`]: true,
    });
    await deleteDoc(doc(db, 'followRequests', currentUser.uid, 'items', req.fromUid));
    showToast(`@${req.handle} sekarang mengikuti Anda.`);
  };

  const handleDismissFollowRequest = async (fromUid: string) => {
    if (!currentUser) return;
    await deleteDoc(doc(db, 'followRequests', currentUser.uid, 'items', fromUid));
  };

  // --- Moderation ---
  const handleUpdateModeration = async (item: ModerationItem, status: ModerationItem['status']) => {
    try {
      await updateDoc(doc(db, 'moderationQueue', item.id), { status });
      if (status === 'removed' && (item.targetType === 'post' || item.targetType === 'story')) {
        const col = item.targetType === 'story' ? 'stories' : 'posts';
        await deleteDoc(doc(db, col, item.targetId)).catch(() => {});
      }
      showToast('Status laporan diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `moderationQueue/${item.id}`);
    }
  };

  // --- Export ---
  const handleExportData = () => {
    if (!currentUser) return;
    const payload = {
      profile: currentUser,
      posts: allPosts.filter((p) => p.authorUid === currentUser.uid),
      stories: ownAllStories,
      highlights: ownHighlights,
      prefs,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mova_${currentUser.handle}_data.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Salinan data akun berhasil diunduh.');
  };

  // --- Loading & Auth Gates ---
  if (!authReady || (fbUser && !profileChecked)) {
    return (
      <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-light-primary dark:text-dark-primary" />
        <p className="text-[12px] text-light-on-surface-variant">Memuat MOVA...</p>
      </div>
    );
  }

  if (!fbUser || !currentUser) {
    return (
      <>
        <AuthView
          pendingFirebaseUser={fbUser}
          onProfileReady={(profile) => {
            setCurrentUser(profile);
            setRoute('home');
          }}
          onToast={showToast}
        />
        <ToastBanner message={toast} />
      </>
    );
  }

  const isImmersive =
    route === 'story' || route === 'story-editor' || route === 'live' || route === 'call';
  const showMobileBottom =
    !isImmersive &&
    (route === 'home' || route === 'explore' || route === 'profile' || route === 'notifications');

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex">
      {!isImmersive && (
        <div className="hidden lg:block w-[250px] shrink-0 px-3">
          <DesktopLeftRail
            activeRoute={route}
            onNavigate={navigateTo}
            avatar={currentUser.avatar}
            handle={currentUser.handle}
            unreadMessages={unreadMessages}
            unreadNotifications={unreadNotifications}
            darkMode={prefs.darkMode}
            onToggleDark={() => void patchPrefs({ darkMode: !prefs.darkMode })}
            isAdmin={isAdminUser}
          />
        </div>
      )}

      <main className="flex-1 min-w-0 flex flex-col">
        {route === 'home' && (
          <HomeFeedView
            currentUser={currentUser}
            users={usersList}
            posts={allPosts}
            commentsByPost={commentsByPost}
            stories={activeStories}
            seenStoryIds={seenStoryIds}
            communities={communities}
            liveRooms={liveRooms}
            unreadMessages={unreadMessages}
            unreadNotifications={unreadNotifications}
            onNavigate={navigateTo}
            onOpenStory={(idx) => {
              setStoryViewerItems(null);
              setStoryIndex(idx);
              navigateTo('story');
            }}
            onOpenLive={(roomId) => {
              setActiveLiveRoomId(roomId);
              navigateTo('live');
            }}
            onToggleLike={(p) => void handleToggleLike(p)}
            onToggleBookmark={(p) => void handleToggleBookmark(p)}
            onToggleRepost={(p) => void handleToggleRepost(p)}
            onToggleFollow={(u) => void handleToggleFollow(u)}
            onToggleCommunity={(c) => void handleToggleCommunity(c)}
            onAddComment={(p, t) => void handleAddComment(p, t)}
            onDeletePost={(p) => void handleDeletePost(p)}
            onReportPost={(p) => void handleReportPost(p)}
            onOpenPost={(p) => setLightboxPost(p)}
            onSharePost={(p) => setShareItem(buildPostShareRef(p))}
            onStartCreateStory={() => navigateTo('story-editor')}
            onStartDmWith={(u) => void handleStartDirectChat(u.uid)}
          />
        )}

        {route === 'explore' && (
          <ExploreView
            currentUid={currentUser.uid}
            posts={allPosts}
            communities={communities}
            onToggleCommunity={(c) => void handleToggleCommunity(c)}
            onCreateCommunity={(n, d, k) => void handleCreateCommunity(n, d, k)}
            onOpenPost={(p) => setLightboxPost(p)}
          />
        )}

        {route === 'reels' && (
          <ReelsView
            currentUser={currentUser}
            users={usersList}
            reels={reels}
            commentsByPost={commentsByPost}
            onNavigate={navigateTo}
            onStartCreateReel={() => navigateTo('create')}
            onToggleLike={(p) => void handleToggleLike(p)}
            onToggleBookmark={(p) => void handleToggleBookmark(p)}
            onToggleRepost={(p) => void handleToggleRepost(p)}
            onToggleFollowByUid={handleToggleFollowByUid}
            onAddComment={handleAddComment}
            onToggleLikeComment={handleToggleLikeComment}
            onEditComment={handleEditComment}
            onDeleteComment={handleDeleteComment}
            onSharePost={(p) => setShareItem(buildPostShareRef(p))}
          />
        )}

        {route === 'story' && (
          <StoryViewerView
            stories={resolvedStoryViewerItems}
            initialIndex={storyIndex}
            currentUser={currentUser}
            users={usersList}
            onClose={() => {
              setStoryViewerItems(null);
              goBackRoute('home');
            }}
            onMarkViewed={(s) => void handleMarkStoryViewed(s)}
            onToggleLike={handleToggleStoryLike}
            onSendReaction={handleSendStoryReaction}
            onReply={handleReplyStory}
            onShareStory={(s) => setShareItem(buildStoryShareRef(s))}
            onReshareToStory={handleReshareToStory}
            onVoteOverlayPoll={handleVoteOverlayPoll}
            onSubmitQuestion={handleSubmitStoryQuestion}
            onAnswerQuiz={handleAnswerQuiz}
            onSubmitSlider={handleSubmitSlider}
            onToggleCountdownSub={handleToggleCountdownSub}
            onAddToHighlight={(s) => {
              setEditingHighlight(null);
              setHighlightPreselectStoryId(s.id);
              setHighlightModalOpen(true);
            }}
            onUpdateStoryPrivacy={handleUpdateStoryPrivacy}
            onDeleteStory={handleDeleteStory}
            onOpenHideFrom={() => {
              setCloseFriendsTab('hide_from');
              navigateTo('close-friends');
            }}
            onToast={showToast}
          />
        )}

        {route === 'story-editor' && (
          <StoryEditorView
            currentUser={currentUser}
            users={usersList}
            onPublish={handlePublishStory}
            onCancel={() => goBackRoute('home')}
            onToast={showToast}
          />
        )}

        {route === 'story-archive' && (
          <StoryArchiveView
            archivedStories={ownArchivedStories}
            onBack={() => goBackRoute('profile')}
            onOpenStory={(s) => {
              setStoryViewerItems(ownArchivedStories);
              const idx = ownArchivedStories.findIndex((x) => x.id === s.id);
              setStoryIndex(Math.max(0, idx));
              navigateTo('story');
            }}
            onCreateHighlightFromStory={(s) => {
              setEditingHighlight(null);
              setHighlightPreselectStoryId(s.id);
              setHighlightModalOpen(true);
            }}
            onDeleteStory={handleDeleteStory}
            onCreateNewStory={() => navigateTo('story-editor')}
          />
        )}

        {route === 'close-friends' && (
          <CloseFriendsView
            currentUser={currentUser}
            users={usersList}
            initialTab={closeFriendsTab}
            onToggleCloseFriend={handleToggleCloseFriend}
            onToggleHideStoryFrom={handleToggleHideStoryFrom}
            onBack={() => goBackRoute('settings')}
          />
        )}

        {route === 'messages' && (
          <MessagesView
            currentUser={currentUser}
            users={mergedUsersMap}
            threads={threads}
            activeThreadId={activeThreadId}
            messages={messages}
            onSelectThread={(tid) => setActiveThreadId(tid)}
            onStartDirectChat={(uid) => void handleStartDirectChat(uid)}
            onSendMessage={handleSendMessage}
            onOpenSharedRef={(ref) => void handleOpenSharedRef(ref)}
            onStartCall={(u, m) => void handleStartCall(u, m)}
            onNavigate={navigateTo}
            onToast={showToast}
          />
        )}

        {route === 'notifications' && (
          <NotificationsView
            notifications={notifications}
            followRequests={followRequests}
            quietHours={prefs.quietHours}
            onToggleQuietHours={() => void patchPrefs({ quietHours: !prefs.quietHours })}
            onMarkAllRead={handleMarkAllNotifRead}
            onAcceptRequest={(r) => void handleAcceptFollowRequest(r)}
            onDismissRequest={(uid) => void handleDismissFollowRequest(uid)}
            onNavigate={navigateTo}
          />
        )}

        {route === 'create' && (
          <CreateView
            drafts={draftsList}
            onPublish={handlePublish}
            onSaveDraft={handleSaveDraft}
            onDeleteDraft={handleDeleteDraft}
            onOpenStoryEditor={() => navigateTo('story-editor')}
            onCancel={() => goBackRoute('home')}
            onToast={showToast}
          />
        )}

        {route === 'profile' && (
          <ProfileView
            currentUser={currentUser}
            allUsers={mergedUsersMap}
            posts={allPosts}
            highlights={ownHighlights}
            onOpenPost={(p) => setLightboxPost(p)}
            onOpenHighlight={(hl) => {
              const items = hl.storyIds
                .map((sid) => combinedStoriesMap[sid])
                .filter((s): s is StorySlide => Boolean(s));
              if (items.length === 0) {
                showToast('Sorotan ini belum memiliki Story.');
                return;
              }
              setStoryViewerItems(items);
              setStoryIndex(0);
              navigateTo('story');
            }}
            onCreateHighlight={() => {
              setEditingHighlight(null);
              setHighlightPreselectStoryId(null);
              setHighlightModalOpen(true);
            }}
            onNavigate={navigateTo}
          />
        )}

        {route === 'edit-profile' && (
          <EditProfileView
            currentUser={currentUser}
            onSaveProfile={handleSaveProfile}
            onBack={() => goBackRoute('profile')}
            onToast={showToast}
          />
        )}

        {route === 'settings' && (
          <SettingsView
            currentUser={{ ...currentUser, isAdmin: isAdminUser }}
            prefs={prefs}
            onTogglePrivate={async () => {
              await updateDoc(doc(db, 'users', currentUser.uid), {
                isPrivate: !currentUser.isPrivate,
              });
            }}
            onToggleDark={async () => {
              await patchPrefs({ darkMode: !prefs.darkMode });
            }}
            onToggleHiddenTopic={async (topic) => {
              const hidden = Boolean(prefs.hiddenTopics?.[topic]);
              const next = { ...(prefs.hiddenTopics || {}) };
              if (hidden) delete next[topic];
              else next[topic] = true;
              await patchPrefs({ hiddenTopics: next });
            }}
            onToggleQuietHours={async () => {
              await patchPrefs({ quietHours: !prefs.quietHours });
            }}
            onToggleLanguage={async () => {
              const next = prefs.language === 'en' ? 'id' : 'en';
              await patchPrefs({ language: next });
              showToast(next === 'en' ? 'Bahasa diubah ke English.' : 'Bahasa diubah ke Indonesia.');
            }}
            onExportData={handleExportData}
            onSignOut={async () => {
              await signOut(auth);
              routeStackRef.current = [];
              navigateTo('home', { replace: true });
            }}
            onNavigate={navigateTo}
            onToast={showToast}
          />
        )}

        {route === 'creator' && (
          <CreatorDashboardView
            currentUser={currentUser}
            posts={allPosts}
            commentsByPost={commentsByPost}
            onNavigate={navigateTo}
          />
        )}

        {route === 'admin' && isAdminUser && (
          <AdminDashboardView
            users={mergedUsersMap}
            liveRooms={liveRooms}
            moderationQueue={moderationQueue}
            featureFlags={featureFlags}
            onUpdateModeration={handleUpdateModeration}
            onToggleFlag={async (flag) => {
              await updateDoc(doc(db, 'featureFlags', flag.id), { enabled: !flag.enabled });
            }}
            onCreateFlag={async (name, meta) => {
              await addDoc(collection(db, 'featureFlags'), {
                name: name.slice(0, 80),
                meta: meta.slice(0, 200),
                enabled: true,
                createdAt: serverTimestamp(),
              });
            }}
            onDeleteFlag={async (id) => {
              await deleteDoc(doc(db, 'featureFlags', id));
            }}
            onNavigate={navigateTo}
          />
        )}

        {route === 'admin' && !isAdminUser && (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center gap-3">
            <p className="text-[15px] font-semibold">Akses terbatas</p>
            <p className="text-[13px] text-light-on-surface-variant">
              Halaman ini hanya tersedia untuk moderator.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('home', { replace: true })}
              className="mt-2 px-5 py-2 rounded-full bg-light-primary text-light-on-primary text-[13px] font-semibold"
            >
              Kembali ke Beranda
            </button>
          </div>
        )}

        {route === 'live' && (
          <LiveView
            currentUser={currentUser}
            liveRooms={liveRooms}
            activeRoom={activeLiveRoom}
            comments={liveComments}
            onSelectRoom={setActiveLiveRoomId}
            onStartRoom={handleStartLiveRoom}
            onEndRoom={handleEndLiveRoom}
            onSendComment={handleSendLiveComment}
            onSendHeart={handleSendLiveHeart}
            onPinComment={handlePinLiveComment}
            onClose={() => {
              setActiveLiveRoomId(null);
              goBackRoute('home');
            }}
          />
        )}

        {route === 'call' && (
          <CallView
            call={activeCall}
            currentUid={currentUser.uid}
            onAccept={(id) => void handleAcceptCall(id)}
            onEndCall={(id) => void handleEndCall(id)}
          />
        )}
      </main>

      {showMobileBottom && (
        <MobileBottomNav
          activeRoute={route}
          onNavigate={navigateTo}
          avatar={currentUser.avatar}
          handle={currentUser.handle}
        />
      )}

      {incomingCall && (
        <div className="fixed top-4 right-4 z-50 rounded-2xl bg-dark-surface text-dark-on-surface border border-dark-outline-variant px-4 py-3 flex items-center gap-4 shadow-xl">
          <div>
            <p className="font-mono text-[10px] text-dark-secondary uppercase">
              Panggilan {incomingCall.mode} masuk
            </p>
            <p className="text-[14px] font-semibold">@{incomingCall.callerHandle}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleAcceptCall(incomingCall.id)}
              className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleEndCall(incomingCall.id)}
              className="w-9 h-9 rounded-full bg-light-secondary text-white flex items-center justify-center"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <PostLightbox
        post={liveLightboxPost}
        comments={liveLightboxPost ? commentsByPost[liveLightboxPost.id] || [] : []}
        currentUid={currentUser.uid}
        users={usersList}
        onClose={() => setLightboxPost(null)}
        onToggleLike={(p) => void handleToggleLike(p)}
        onToggleBookmark={(p) => void handleToggleBookmark(p)}
        onToggleRepost={(p) => void handleToggleRepost(p)}
        onAddComment={handleAddComment}
        onToggleLikeComment={handleToggleLikeComment}
        onEditComment={handleEditComment}
        onDeleteComment={handleDeleteComment}
        onDeletePost={(p) => void handleDeletePost(p)}
        onReportPost={(p) => void handleReportPost(p)}
        onShare={(p) => setShareItem(buildPostShareRef(p))}
      />

      <ShareSheetModal
        open={Boolean(shareItem)}
        item={shareItem}
        currentUser={currentUser}
        users={usersList}
        onClose={() => setShareItem(null)}
        onSendToUsers={handleSendShareToUsers}
        onCopyLink={(item) => {
          const text = `${item.caption || 'Lihat karya di MOVA'} — @${item.authorHandle}`;
          void navigator.clipboard?.writeText(text).catch(() => {});
          showToast('Tautan disalin.');
        }}
        onToast={showToast}
      />

      <HighlightEditorModal
        open={highlightModalOpen}
        initialHighlight={editingHighlight}
        preselectedStoryId={highlightPreselectStoryId}
        availableStories={ownAllStories}
        onClose={() => {
          setHighlightModalOpen(false);
          setEditingHighlight(null);
          setHighlightPreselectStoryId(null);
        }}
        onSave={handleSaveHighlight}
        onDelete={handleDeleteHighlight}
      />

      <ToastBanner message={toast} />
    </div>
  );
}
