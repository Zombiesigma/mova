import { useCallback, useEffect, useMemo, useState } from 'react';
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
  updateDoc,
  where,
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
  StorySlide,
  UserPrefs,
  UserProfile,
} from './types/mova';
import { DesktopLeftRail, MobileBottomNav } from './components/NavigationShell';
import { PostLightbox } from './components/PostLightbox';
import { ToastBanner } from './components/ToastBanner';
import { HomeFeedView } from './components/views/HomeFeedView';
import { ExploreView } from './components/views/ExploreView';
import { ReelsView } from './components/views/ReelsView';
import { StoryViewerView } from './components/views/StoryViewerView';
import { MessagesView } from './components/views/MessagesView';
import { CallView } from './components/views/CallView';
import { LiveView } from './components/views/LiveView';
import { NotificationsView } from './components/views/NotificationsView';
import { CreateView } from './components/views/CreateView';
import { ProfileView } from './components/views/ProfileView';
import { SettingsView } from './components/views/SettingsView';
import { CreatorDashboardView } from './components/views/CreatorDashboardView';
import { AdminDashboardView } from './components/views/AdminDashboardView';
import { AuthView } from './components/views/AuthView';

const DEFAULT_PREFS: UserPrefs = {
  quietHours: false,
  darkMode: false,
  hiddenTopics: {},
  blockedUsers: {},
  drafts: {},
};

const BOOTSTRAP_ADMIN_EMAIL = 'gunturfadilah140@gmail.com';

function mapUserProfile(uid: string, d: DocumentData, emailFallback = ''): UserProfile {
  return {
    uid: String(d.uid || uid),
    email: String(d.email || emailFallback),
    handle: String(d.handle || ''),
    name: String(d.name || d.handle || 'Pengguna'),
    role: String(d.role || ''),
    bio: String(d.bio || ''),
    website: String(d.website || ''),
    ...(typeof d.avatar === 'string' && d.avatar ? { avatar: d.avatar } : {}),
    ...(typeof d.avatarAssetId === 'string' && d.avatarAssetId
      ? { avatarAssetId: d.avatarAssetId }
      : {}),
    verified: Boolean(d.verified),
    isPrivate: Boolean(d.isPrivate),
    interests: Array.isArray(d.interests) ? d.interests.map(String) : [],
    following: (d.following as Record<string, true>) || {},
    createdAt: toMillis(d.createdAt),
  };
}

function mapPost(id: string, d: DocumentData): PostItem {
  return {
    id: String(d.id || id),
    authorUid: String(d.authorUid || ''),
    authorHandle: String(d.authorHandle || ''),
    authorName: String(d.authorName || ''),
    ...(typeof d.authorAvatar === 'string' && d.authorAvatar
      ? { authorAvatar: d.authorAvatar }
      : {}),
    verified: Boolean(d.verified),
    ...(typeof d.location === 'string' ? { location: d.location } : {}),
    ...(typeof d.communityLabel === 'string' ? { communityLabel: d.communityLabel } : {}),
    ...(typeof d.audience === 'string' ? { audience: d.audience } : {}),
    ...(d.mediaAsset ? { mediaAsset: d.mediaAsset as MediaAssetRef } : {}),
    ...(typeof d.imageAlt === 'string' ? { imageAlt: d.imageAlt } : {}),
    caption: String(d.caption || ''),
    kind: (d.kind as PostItem['kind']) || 'text',
    ...(typeof d.audioLabel === 'string' ? { audioLabel: d.audioLabel } : {}),
    likes: (d.likes as Record<string, true>) || {},
    reposts: (d.reposts as Record<string, true>) || {},
    bookmarks: (d.bookmarks as Record<string, true>) || {},
    viewsCount: Number(d.viewsCount || 0),
    allowComments: d.allowComments !== false,
    createdAt: toMillis(d.createdAt),
  };
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [profileChecked, setProfileChecked] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);

  const [route, setRoute] = useState<AppRoute>('home');
  const [toast, setToast] = useState<string | null>(null);

  // Live Cloud Firestore states (zero dummy data)
  const [usersMap, setUsersMap] = useState<Record<string, UserProfile>>({});
  const [publicPostsMap, setPublicPostsMap] = useState<Record<string, PostItem>>({});
  const [ownPostsMap, setOwnPostsMap] = useState<Record<string, PostItem>>({});
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommentItem[]>>({});
  const [stories, setStories] = useState<StorySlide[]>([]);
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
  const [lightboxPostId, setLightboxPostId] = useState<string | null>(null);
  const [storyIndex, setStoryIndex] = useState(0);

  const showToast = useCallback((msg: string) => setToast(msg), []);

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
          setCurrentUser(mapUserProfile(uid, snap.data(), fbUser.email || ''));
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

    // Public user profiles (no PII; matches rule resource.data.isPrivate == false)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'users'), where('isPrivate', '==', false), limit(100)),
        (snap) => {
          const next: Record<string, UserProfile> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapUserProfile(docSnap.id, docSnap.data());
          });
          setUsersMap(next);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'users')
      )
    );

    // Public posts
    unsubs.push(
      onSnapshot(
        query(collection(db, 'posts'), where('audience', '==', 'Publik'), limit(80)),
        (snap) => {
          const next: Record<string, PostItem> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapPost(docSnap.id, docSnap.data());
          });
          setPublicPostsMap(next);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
      )
    );

    // Own posts (includes non-public posts authored by current user)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'posts'), where('authorUid', '==', currentUid), limit(80)),
        (snap) => {
          const next: Record<string, PostItem> = {};
          snap.forEach((docSnap) => {
            next[docSnap.id] = mapPost(docSnap.id, docSnap.data());
          });
          setOwnPostsMap(next);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
      )
    );

    // Active stories (expiresAt > now)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'stories'), where('expiresAt', '>', Date.now()), limit(60)),
        (snap) => {
          const list: StorySlide[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              authorUid: String(d.authorUid || ''),
              authorHandle: String(d.authorHandle || ''),
              ...(typeof d.authorAvatar === 'string' && d.authorAvatar
                ? { authorAvatar: d.authorAvatar }
                : {}),
              mediaAsset: d.mediaAsset as MediaAssetRef,
              ...(typeof d.location === 'string' ? { location: d.location } : {}),
              isCloseFriends: Boolean(d.isCloseFriends),
              ...(typeof d.audioLabel === 'string' ? { audioLabel: d.audioLabel } : {}),
              ...(typeof d.caption === 'string' ? { caption: d.caption } : {}),
              ...(d.poll ? { poll: d.poll as StorySlide['poll'] } : {}),
              createdAt: toMillis(d.createdAt),
              expiresAt: Number(d.expiresAt || 0),
            });
          });
          setStories(list.sort((a, b) => b.createdAt - a.createdAt));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'stories')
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

    // Moderation queue (admins see all; regular users see their own submitted reports)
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

  // Listen to comments for the active lightbox post (quota-efficient)
  useEffect(() => {
    if (!authReady || !currentUid || !lightboxPostId) return;
    const cPath = `posts/${lightboxPostId}/comments`;
    const unsub = onSnapshot(
      query(collection(db, 'posts', lightboxPostId, 'comments'), limit(100)),
      (snap) => {
        const list: CommentItem[] = [];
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
        setCommentsByPost((prev) => ({
          ...prev,
          [lightboxPostId]: list.sort((a, b) => a.createdAt - b.createdAt),
        }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, cPath)
    );
    return () => unsub();
  }, [authReady, currentUid, lightboxPostId]);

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

  // Merged posts & users (include self even if private)
  const mergedUsersMap = useMemo(() => {
    if (!currentUser) return usersMap;
    return { ...usersMap, [currentUser.uid]: currentUser };
  }, [usersMap, currentUser]);

  const usersList = useMemo(() => Object.values(mergedUsersMap), [mergedUsersMap]);

  const postsMap = useMemo(() => ({ ...publicPostsMap, ...ownPostsMap }), [publicPostsMap, ownPostsMap]);

  const allPosts = useMemo(
    () =>
      Object.values(postsMap)
        .filter((p) => {
          const hiddenKeys = Object.keys(prefs.hiddenTopics || {});
          if (hiddenKeys.length === 0) return true;
          const captionLower = (p.caption || '').toLowerCase();
          return !hiddenKeys.some((t) => captionLower.includes(t.toLowerCase()));
        })
        .sort((a, b) => b.createdAt - a.createdAt),
    [postsMap, prefs.hiddenTopics]
  );

  const reels = useMemo(() => allPosts.filter((p) => p.kind === 'reel'), [allPosts]);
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
  const lightboxPost = lightboxPostId ? postsMap[lightboxPostId] || null : null;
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
    if (!currentUser || targetUid === currentUser.uid) return;
    try {
      const colRef = collection(db, 'notifications', targetUid, 'items');
      const newDoc = await addDoc(colRef, {
        ...payload,
        read: false,
        createdAt: serverTimestamp(),
      });
      void newDoc;
    } catch {
      // Non-fatal notification failure
    }
  };

  // --- CRUD Mutations ---
  const handleToggleLike = async (post: PostItem) => {
    if (!currentUser) return;
    const already = Boolean(post.likes?.[currentUser.uid]);
    try {
      await updateDoc(doc(db, 'posts', post.id), {
        [`likes.${currentUser.uid}`]: already ? deleteField() : true,
      });
      if (!already) {
        await pushNotification(post.authorUid, {
          type: 'like',
          actorUid: currentUser.uid,
          actorHandle: currentUser.handle,
          ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
          text: 'menyukai postingan Anda.',
          targetId: post.id,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `posts/${post.id}`);
    }
  };

  const handleToggleBookmark = async (post: PostItem) => {
    if (!currentUser) return;
    const already = Boolean(post.bookmarks?.[currentUser.uid]);
    try {
      await updateDoc(doc(db, 'posts', post.id), {
        [`bookmarks.${currentUser.uid}`]: already ? deleteField() : true,
      });
      showToast(already ? 'Dihapus dari tersimpan.' : 'Disimpan ke profil.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `posts/${post.id}`);
    }
  };

  const handleToggleRepost = async (post: PostItem) => {
    if (!currentUser) return;
    const already = Boolean(post.reposts?.[currentUser.uid]);
    try {
      await updateDoc(doc(db, 'posts', post.id), {
        [`reposts.${currentUser.uid}`]: already ? deleteField() : true,
      });
      if (!already) showToast('Berhasil di-repost.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `posts/${post.id}`);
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

  const handleAddComment = async (post: PostItem, text: string) => {
    if (!currentUser || !text.trim()) return;
    const clean = text.trim().slice(0, 1000);
    const colRef = collection(db, 'posts', post.id, 'comments');
    try {
      const docRef = await addDoc(colRef, {
        authorUid: currentUser.uid,
        authorHandle: currentUser.handle,
        ...(currentUser.avatar ? { authorAvatar: currentUser.avatar } : {}),
        text: clean,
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
            ...(currentUser.avatar ? { authorAvatar: currentUser.avatar } : {}),
            text: clean,
            createdAt: Date.now(),
          },
        ],
      }));
      await pushNotification(post.authorUid, {
        type: 'comment',
        actorUid: currentUser.uid,
        actorHandle: currentUser.handle,
        ...(currentUser.avatar ? { actorAvatar: currentUser.avatar } : {}),
        text: `mengomentari: "${clean.slice(0, 48)}"`,
        targetId: post.id,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `posts/${post.id}/comments`);
    }
  };

  const handleDeletePost = async (post: PostItem) => {
    if (!currentUser || post.authorUid !== currentUser.uid) return;
    try {
      await deleteDoc(doc(db, 'posts', post.id));
      if (lightboxPostId === post.id) setLightboxPostId(null);
      showToast('Postingan dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `posts/${post.id}`);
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
      showToast('Laporan dikirim ke antrean moderasi.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'moderationQueue');
    }
  };

  const handleSharePost = async (post: PostItem) => {
    const shareText = `${post.caption || 'Lihat karya di MOVA'} — @${post.authorHandle}`;
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareText).catch(() => {});
    }
    showToast('Ringkasan postingan disalin.');
  };

  const handlePublish = async (payload: {
    format: CreateFormat;
    caption: string;
    location: string;
    audience: string;
    audioLabel?: string;
    allowComments: boolean;
    mediaAsset?: MediaAssetRef;
    pollQuestion?: string;
    pollOptA?: string;
    pollOptB?: string;
  }) => {
    if (!currentUser) return;
    const now = Date.now();
    if (payload.format === 'story' && payload.mediaAsset) {
      try {
        await addDoc(collection(db, 'stories'), {
          authorUid: currentUser.uid,
          authorHandle: currentUser.handle,
          ...(currentUser.avatar ? { authorAvatar: currentUser.avatar } : {}),
          mediaAsset: payload.mediaAsset,
          ...(payload.location ? { location: payload.location.slice(0, 120) } : {}),
          isCloseFriends: payload.audience === 'Teman Dekat',
          ...(payload.audioLabel ? { audioLabel: payload.audioLabel.slice(0, 120) } : {}),
          ...(payload.caption ? { caption: payload.caption.slice(0, 400) } : {}),
          ...(payload.pollQuestion && payload.pollOptA && payload.pollOptB
            ? {
                poll: {
                  question: payload.pollQuestion.slice(0, 140),
                  options: [
                    { id: 'a', label: payload.pollOptA.slice(0, 60) },
                    { id: 'b', label: payload.pollOptB.slice(0, 60) },
                  ],
                  votes: {},
                },
              }
            : {}),
          createdAt: serverTimestamp(),
          expiresAt: now + 24 * 60 * 60 * 1000,
        });
        showToast('Story 24 jam diterbitkan.');
        setRoute('home');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'stories');
      }
      return;
    }

    const kind: PostItem['kind'] =
      payload.format === 'reels' ? 'reel' : payload.mediaAsset ? 'photo' : 'text';
    try {
      await addDoc(collection(db, 'posts'), {
        authorUid: currentUser.uid,
        authorHandle: currentUser.handle,
        authorName: currentUser.name,
        ...(currentUser.avatar ? { authorAvatar: currentUser.avatar } : {}),
        verified: Boolean(currentUser.verified),
        ...(payload.location ? { location: payload.location.slice(0, 120) } : {}),
        audience: payload.audience as 'Publik' | 'Pengikut' | 'Teman Dekat',
        ...(payload.mediaAsset ? { mediaAsset: payload.mediaAsset } : {}),
        caption: payload.caption.slice(0, 2200),
        kind,
        ...(payload.audioLabel ? { audioLabel: payload.audioLabel.slice(0, 120) } : {}),
        likes: {},
        reposts: {},
        bookmarks: {},
        viewsCount: 0,
        allowComments: payload.allowComments,
        createdAt: serverTimestamp(),
      });
      showToast(kind === 'reel' ? 'Reels diterbitkan.' : 'Postingan diterbitkan.');
      setRoute(kind === 'reel' ? 'reels' : 'home');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'posts');
    }
  };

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

  const handleVotePoll = async (storyId: string, optionId: string) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'stories', storyId), {
        [`poll.votes.${currentUser.uid}`]: optionId,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stories/${storyId}`);
    }
  };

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
      setRoute('messages');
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
          : payload.type === 'voice'
            ? '🎤 Voice note'
            : payload.type === 'photo'
              ? '📷 Foto'
              : payload.type === 'video'
                ? '🎬 Video'
                : `📎 ${payload.mediaAsset?.fileName || 'File'}`;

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

  const handleReplyStory = async (story: StorySlide, text: string) => {
    if (!currentUser || !text.trim()) return;
    const tid = await ensureDirectThread(story.authorUid);
    await handleSendMessage(tid, { type: 'text', text: `[Balas Story] ${text.trim()}` });
    showToast(`Balasan terkirim ke @${story.authorHandle}.`);
  };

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
      setRoute('call');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'calls');
    }
  };

  const handleAcceptCall = async (callId: string) => {
    await updateDoc(doc(db, 'calls', callId), { status: 'active', startedAt: Date.now() });
    setActiveCallId(callId);
    setRoute('call');
  };

  const handleEndCall = async (callId?: string) => {
    if (callId) {
      await updateDoc(doc(db, 'calls', callId), { status: 'ended' }).catch(() => {});
    }
    setActiveCallId(null);
    setRoute('messages');
  };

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

  const handleUpdateModeration = async (item: ModerationItem, status: ModerationItem['status']) => {
    try {
      await updateDoc(doc(db, 'moderationQueue', item.id), { status });
      if (status === 'removed' && item.targetType === 'post') {
        await deleteDoc(doc(db, 'posts', item.targetId));
      }
      showToast(`Status moderasi diubah ke ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `moderationQueue/${item.id}`);
    }
  };

  const handleExportData = () => {
    if (!currentUser) return;
    const payload = {
      profile: currentUser,
      posts: allPosts.filter((p) => p.authorUid === currentUser.uid),
      prefs,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mova_${currentUser.handle}_export.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Data akun diekspor ke JSON.');
  };

  // --- Loading & Auth Gates ---
  if (!authReady || (fbUser && !profileChecked)) {
    return (
      <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-light-primary dark:text-dark-primary" />
        <p className="font-mono text-[11px] uppercase tracking-wider text-light-on-surface-variant">
          Menghubungkan ke Firestore MOVA...
        </p>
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

  const isImmersive = route === 'story' || route === 'live' || route === 'call';
  const showMobileBottom =
    !isImmersive &&
    (route === 'home' || route === 'explore' || route === 'profile' || route === 'notifications');

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex">
      {!isImmersive && (
        <div className="hidden lg:block w-[250px] shrink-0 px-3">
          <DesktopLeftRail
            activeRoute={route}
            onNavigate={setRoute}
            avatar={currentUser.avatar}
            handle={currentUser.handle}
            unreadMessages={unreadMessages}
            unreadNotifications={unreadNotifications}
            darkMode={prefs.darkMode}
            onToggleDark={() => void patchPrefs({ darkMode: !prefs.darkMode })}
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
            stories={stories}
            communities={communities}
            liveRooms={liveRooms}
            unreadMessages={unreadMessages}
            unreadNotifications={unreadNotifications}
            onNavigate={setRoute}
            onOpenStory={(idx) => {
              setStoryIndex(idx);
              setRoute('story');
            }}
            onOpenLive={(roomId) => {
              setActiveLiveRoomId(roomId);
              setRoute('live');
            }}
            onToggleLike={(p) => void handleToggleLike(p)}
            onToggleBookmark={(p) => void handleToggleBookmark(p)}
            onToggleRepost={(p) => void handleToggleRepost(p)}
            onToggleFollow={(u) => void handleToggleFollow(u)}
            onToggleCommunity={(c) => void handleToggleCommunity(c)}
            onAddComment={(p, t) => void handleAddComment(p, t)}
            onDeletePost={(p) => void handleDeletePost(p)}
            onReportPost={(p) => void handleReportPost(p)}
            onOpenPost={(p) => setLightboxPostId(p.id)}
            onSharePost={(p) => void handleSharePost(p)}
            onStartCreateStory={() => setRoute('create')}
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
            onOpenPost={(p) => setLightboxPostId(p.id)}
          />
        )}

        {route === 'reels' && (
          <ReelsView
            currentUser={currentUser}
            reels={reels}
            commentsByPost={commentsByPost}
            onNavigate={setRoute}
            onStartCreateReel={() => setRoute('create')}
            onToggleLike={(p) => void handleToggleLike(p)}
            onToggleBookmark={(p) => void handleToggleBookmark(p)}
            onToggleRepost={(p) => void handleToggleRepost(p)}
            onToggleFollowByUid={handleToggleFollowByUid}
            onAddComment={(p, t) => void handleAddComment(p, t)}
            onSharePost={(p) => void handleSharePost(p)}
          />
        )}

        {route === 'story' && (
          <StoryViewerView
            currentUid={currentUser.uid}
            stories={stories}
            initialIndex={storyIndex}
            onVotePoll={(sid, oid) => void handleVotePoll(sid, oid)}
            onReply={(s, t) => void handleReplyStory(s, t)}
            onClose={() => setRoute('home')}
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
            onStartCall={(u, m) => void handleStartCall(u, m)}
            onNavigate={setRoute}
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
            onNavigate={setRoute}
          />
        )}

        {route === 'create' && (
          <CreateView
            drafts={draftsList}
            onPublish={handlePublish}
            onSaveDraft={handleSaveDraft}
            onDeleteDraft={handleDeleteDraft}
            onCancel={() => setRoute('home')}
            onToast={showToast}
          />
        )}

        {route === 'profile' && (
          <ProfileView
            currentUser={currentUser}
            allUsers={mergedUsersMap}
            posts={allPosts}
            onUpdateProfile={async (patch) => {
              await updateDoc(doc(db, 'users', currentUser.uid), patch);
            }}
            onOpenPost={(p) => setLightboxPostId(p.id)}
            onNavigate={setRoute}
            onToast={showToast}
          />
        )}

        {route === 'settings' && (
          <SettingsView
            currentUser={currentUser}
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
            onExportData={handleExportData}
            onSignOut={async () => {
              await signOut(auth);
              setRoute('home');
            }}
            onNavigate={setRoute}
          />
        )}

        {route === 'creator' && (
          <CreatorDashboardView
            currentUser={currentUser}
            posts={allPosts}
            commentsByPost={commentsByPost}
            onNavigate={setRoute}
          />
        )}

        {route === 'admin' && (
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
            onNavigate={setRoute}
          />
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
              setRoute('home');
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
          onNavigate={setRoute}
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
        post={lightboxPost}
        comments={lightboxPost ? commentsByPost[lightboxPost.id] || [] : []}
        currentUid={currentUser.uid}
        onClose={() => setLightboxPostId(null)}
        onToggleLike={(p) => void handleToggleLike(p)}
        onToggleBookmark={(p) => void handleToggleBookmark(p)}
        onToggleRepost={(p) => void handleToggleRepost(p)}
        onAddComment={(p, t) => void handleAddComment(p, t)}
        onDeletePost={(p) => void handleDeletePost(p)}
        onReportPost={(p) => void handleReportPost(p)}
        onShare={(p) => void handleSharePost(p)}
      />

      <ToastBanner message={toast} />
    </div>
  );
}
