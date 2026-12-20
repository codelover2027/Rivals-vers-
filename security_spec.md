# Security Specification — Xzalia Elvis Server Database, Player Data Storage & File Cloud

## 1. Data Invariants

1. **Authentication & Verification**: All database writes require a verified Google-authenticated Firebase user (`request.auth != null && request.auth.token.email_verified == true`).
2. **RBAC Integrity**: Non-admin players can never self-assign `role: 'owner'` or `role: 'admin'` on `/players/{playerUid}` or write to `/admins/{adminUid}`. Only the verified bootstrapped admin (`magymaina2013@gmail.com`) or an existing `/admins/{uid}` document holder can manage admin grants or change player roles.
3. **PII Isolation (Split Collection)**: Private user account details (`email`, daily challenge progress, unlocked cosmetic badges, device preferences) reside exclusively in `/players/{playerUid}/private/save`, readable and writable only by the owning player (`request.auth.uid == playerUid`) or an admin. Public roster/leaderboard docs (`/players/{playerUid}`) contain zero email/PII.
4. **Master Gate & Relational Integrity**:
   - Every `/servers/{serverId}/matches/{matchId}` requires an existing parent `/servers/{serverId}` and `hostUid == request.auth.uid`.
   - Every `/servers/{serverId}/announcements/{announcementId}` requires an existing parent `/servers/{serverId}`, `authorUid == request.auth.uid`, and `isAdmin()`.
   - Every `/cloudFiles/{fileId}/payload/{partId}` requires the parent `/cloudFiles/{fileId}` (verified via `getAfter` / `get`) to belong to `request.auth.uid` (or admin for deletes).
5. **Temporal & Immutable Fields**: All `createdAt` fields must equal `request.time` on create and remain strictly immutable on update. All `updatedAt` fields must equal `request.time` on update. Ownership fields (`uid`, `ownerUid`, `hostUid`, `authorUid`, `fileId`, `serverId`, `matchId`) are strictly immutable.
6. **Payload Boundaries & No Unbounded Blobs**: All strings enforce exact `.size()` bounds (`isValidId` <= 128 chars matching `^[a-zA-Z0-9_\-]+$`), arrays enforce `.size() <= MAX` and element checks, and `cloudFiles/{fileId}/payload/content` caps UTF-8 text/JSON payloads at `350,000` bytes (large binary/media files live in the authenticated Express File Cloud vault, never in Firestore documents).
7. **Secure List Queries**: Every `allow list` rule evaluates `resource.data` visibility (`isPublicProfile == true`, `isPublicMatch == true`, `visibility == 'public'`, or `ownerUid == request.auth.uid`), preventing unscoped query scraping.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Privilege Escalation Create** (`/players/attacker1`): `{ uid: "attacker1", role: "owner", ... }` by a standard non-admin user -> **DENIED**.
2. **Privilege Escalation Update** (`/players/attacker1`): Standard player attempts to update `{ role: "admin" }` -> **DENIED**.
3. **Cross-User PII Read** (`/players/victimUid/private/save`): Authenticated non-owner reads another user's private save -> **DENIED**.
4. **Spoofed Unverified Admin Email** (`/admins/spoofUid`): Token has `email: "magymaina2013@gmail.com"` with `email_verified: false` -> **DENIED**.
5. **Shadow Ghost Field Injection** (`/players/u1`): Create or update includes unwhitelisted ghost key `isVerifiedAdmin: true` -> **DENIED**.
6. **ID Poisoning** (`/cloudFiles/../../../evil` or 2KB ID): Invalid characters or oversized document ID -> **DENIED**.
7. **Client Timestamp Tampering** (`/cloudFiles/file_1`): `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> **DENIED**.
8. **Orphaned Match Record** (`/servers/nonexistent_srv/matches/m1`): Parent server doc does not exist -> **DENIED**.
9. **Identity Spoofing on Upload** (`/cloudFiles/file_2`): `ownerUid: "victimUid"` submitted by `attackerUid` -> **DENIED**.
10. **Unscoped Private File Listing** (`list /cloudFiles` without `visibility == 'public'` or `ownerUid == auth.uid` constraint when private files exist) -> **DENIED**.
11. **Payload Oversize Denial-of-Wallet** (`/cloudFiles/f1/payload/content`): `content` string > 350,000 chars -> **DENIED**.
12. **Immutability Violation on Update** (`/cloudFiles/f1`): Owner attempts to change `ownerUid` or `createdAt` or `storageKind` -> **DENIED**.
