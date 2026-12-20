/**
 * Security Rules Specification & Dirty Dozen Payload Verification Suite
 * Run against Firebase Emulator Suite or inspect alongside DRAFT_firestore.rules.
 */

export interface DirtyPayloadCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authContext: {
    uid: string;
    email: string;
    email_verified: boolean;
  } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyPayloadCase[] = [
  {
    id: 1,
    name: 'Privilege Escalation on Player Create',
    collectionPath: 'players/attacker1',
    operation: 'create',
    authContext: { uid: 'attacker1', email: 'attacker@example.com', email_verified: true },
    payload: {
      uid: 'attacker1',
      username: 'Attacker',
      role: 'owner',
      avatarColor: '#2563eb',
      headgear: 'none',
      title: 'Hacker',
      level: 1,
      xp: 0,
      wins: 0,
      kills: 0,
      studs: 150,
      rankPoints: 0,
      unlockedRankIndex: 0,
      isPowerLocked: false,
      isPublicProfile: true,
    },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Non-admin users are strictly restricted to role == "player" on profile creation.',
  },
  {
    id: 2,
    name: 'Privilege Escalation on Player Update',
    collectionPath: 'players/attacker1',
    operation: 'update',
    authContext: { uid: 'attacker1', email: 'attacker@example.com', email_verified: true },
    payload: { role: 'admin' },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Non-admin users cannot modify the role field.',
  },
  {
    id: 3,
    name: 'Cross-User Private Save Read (PII Leak Attempt)',
    collectionPath: 'players/victimUid/private/save',
    operation: 'get',
    authContext: { uid: 'attacker1', email: 'attacker@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Private subcollection restricts reads to isOwner(playerUid) || isAdmin().',
  },
  {
    id: 4,
    name: 'Email Spoofing with Unverified Token',
    collectionPath: 'admins/spoofUid',
    operation: 'create',
    authContext: { uid: 'spoofUid', email: 'magymaina2013@gmail.com', email_verified: false },
    payload: { uid: 'spoofUid', email: 'magymaina2013@gmail.com', role: 'owner' },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Bootstrapped admin check requires email_verified == true.',
  },
  {
    id: 5,
    name: 'Shadow Ghost Field Injection',
    collectionPath: 'players/u1',
    operation: 'create',
    authContext: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    payload: {
      uid: 'u1',
      username: 'PlayerOne',
      role: 'player',
      ghostBypass: true,
    },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Validation helper enforces keys().hasOnly(...) to reject unwhitelisted fields.',
  },
  {
    id: 6,
    name: 'Path Variable ID Poisoning',
    collectionPath: 'cloudFiles/../../etc/passwd',
    operation: 'create',
    authContext: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    payload: { fileId: '../../etc/passwd', ownerUid: 'u1' },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'isValidId enforces ^[a-zA-Z0-9_\\-]+$ and max length 128.',
  },
  {
    id: 7,
    name: 'Client Timestamp Tampering',
    collectionPath: 'cloudFiles/file_1',
    operation: 'create',
    authContext: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    payload: {
      fileId: 'file_1',
      ownerUid: 'u1',
      createdAt: '2020-01-01T00:00:00.000Z',
    },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Temporal integrity requires incoming().createdAt == request.time.',
  },
  {
    id: 8,
    name: 'Orphaned Match Record Creation',
    collectionPath: 'servers/fake_server_id/matches/m_orphan',
    operation: 'create',
    authContext: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    payload: { matchId: 'm_orphan', serverId: 'fake_server_id', hostUid: 'u1' },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Match creation verifies parent /servers/{serverId} exists().',
  },
  {
    id: 9,
    name: 'Cloud File Owner Spoofing',
    collectionPath: 'cloudFiles/file_spoof',
    operation: 'create',
    authContext: { uid: 'attacker1', email: 'a@example.com', email_verified: true },
    payload: {
      fileId: 'file_spoof',
      ownerUid: 'victimUid',
      name: 'spoof.json',
    },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Identity integrity verifies incoming().ownerUid == request.auth.uid.',
  },
  {
    id: 10,
    name: 'Unscoped Private Cloud File Scraping',
    collectionPath: 'cloudFiles',
    operation: 'list',
    authContext: { uid: 'attacker1', email: 'a@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'allow list requires resource.data.visibility == "public" || resource.data.ownerUid == request.auth.uid || isAdmin().',
  },
  {
    id: 11,
    name: 'Oversized Cloud Payload (>350KB)',
    collectionPath: 'cloudFiles/file_1/payload/content',
    operation: 'create',
    authContext: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    payload: {
      fileId: 'file_1',
      ownerUid: 'u1',
      content: 'x'.repeat(350001),
    },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'String size guard enforces data.content.size() <= 350000.',
  },
  {
    id: 12,
    name: 'Immutable Field Tampering on Cloud File Update',
    collectionPath: 'cloudFiles/file_1',
    operation: 'update',
    authContext: { uid: 'u1', email: 'u1@example.com', email_verified: true },
    payload: {
      ownerUid: 'otherUser',
      storageKind: 'server_vault',
    },
    expectedResult: 'PERMISSION_DENIED',
    reason: 'affectedKeys().hasOnly(["name", "folder", "visibility", "notes", "updatedAt"]) blocks mutating ownerUid or storageKind.',
  },
];
