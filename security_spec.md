# MOVA Firestore Security Specification

## 1. Data Invariants
1. **PII Isolation**: Email addresses live exclusively in `/userPrivate/{userId}` and are readable/writable only by the owning user or verified admin. `/users/{userId}` contains public creator profile attributes only.
2. **Identity Integrity**: Every document carrying `uid`, `authorUid`, `ownerUid`, `senderUid`, `hostUid`, `creatorUid`, `reporterUid`, `actorUid`, `fromUid`, or `callerUid` must equal `request.auth.uid` on creation and remain immutable on update.
3. **Master Gate (Subcollections)**: Comments under `/posts/{postId}/comments/{commentId}` require the parent post to exist. Messages under `/threads/{threadId}/messages/{messageId}` require the caller to exist in the parent thread's `participantIds`. Live chat messages require the parent live room to exist and be `active == true`.
4. **Privilege Hardening**: Users cannot self-assign `verified: true`, create `/admins/{uid}`, or modify `/featureFlags/{flagId}` unless `isAdmin()` evaluates true (`admins/{uid}` exists or verified email equals `gunturfadilah140@gmail.com`).
5. **Terminal State Locking**: Once a `/calls/{callId}` reaches `status == 'ended'`, non-admin updates are rejected. Once a `/moderationQueue/{itemId}` leaves `pending`, only admins can modify it.
6. **Temporal Integrity & Bounds**: All `createdAt` fields must equal `request.time` on creation and stay immutable on update. All strings and arrays enforce strict size limits, and all path IDs match `isValidId()`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Post**: `POST /posts/p1` with `{ authorUid: "victim_uid", ... }` -> **PERMISSION_DENIED**.
2. **Self-Verification Escalation**: `PATCH /users/{myUid}` with `{ verified: true }` -> **PERMISSION_DENIED**.
3. **PII Cross-Read**: `GET /userPrivate/{otherUid}` by non-owner -> **PERMISSION_DENIED**.
4. **Shadow Ghost Field**: `POST /posts/p2` with extra field `{ isFeatured: true }` -> **PERMISSION_DENIED**.
5. **Thread Eavesdropping**: `GET /threads/{threadId}/messages/m1` where `request.auth.uid` is not in parent `participantIds` -> **PERMISSION_DENIED**.
6. **Unverified Admin Spoof**: Token has `email: "gunturfadilah140@gmail.com"` with `email_verified: false` writing `/featureFlags/f1` -> **PERMISSION_DENIED**.
7. **Orphaned Comment**: `POST /posts/nonexistent/comments/c1` -> **PERMISSION_DENIED**.
8. **ID Poisoning**: `POST /posts/<200-char-junk-id>` -> **PERMISSION_DENIED**.
9. **Client Timestamp Forgery**: `POST /posts/p3` with `{ createdAt: "2020-01-01T00:00:00Z" }` -> **PERMISSION_DENIED**.
10. **Terminal Call Re-open**: `PATCH /calls/{endedCallId}` changing `status: "active"` -> **PERMISSION_DENIED**.
11. **Oversized Caption**: `POST /posts/p4` with 5000-character caption -> **PERMISSION_DENIED**.
12. **Blanket List Scraping**: `LIST /calls` without `where('participantIds', 'array-contains', uid)` -> **PERMISSION_DENIED**.
