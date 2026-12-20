/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
  storage,
} from '../firebase';
import { ArenaBiome, BiomeId, getSafeBiome } from './biomes';

export { db, storage };
import { UserProfile, UserRole } from './auth';
import { HeadgearType } from './character';
import { CosmeticBadgeId, DailyChallenge } from './dailyChallenges';
import { ElementType, ELEMENTAL_POWERS } from './elements';
import { GameMode } from './engine';

export const DEFAULT_SERVER_ID = 'xzalia-central';
export const MAX_FIRESTORE_TEXT_CHARS = 350000;
export const MAX_SERVER_VAULT_BYTES = 8 * 1024 * 1024;

export type CloudFolder = 'loadouts' | 'arenas' | 'replays' | 'media' | 'scripts' | 'general';
export type CloudVisibility = 'private' | 'public';
export type CloudStorageKind = 'firestore_text' | 'server_vault';

const ALLOWED_HEADGEARS: HeadgearType[] = [
  'none',
  'headphones',
  'headband',
  'fedora',
  'crown',
  'helmet',
];
const ALLOWED_MODES: GameMode[] = ['1v1', 'ffa', 'extended', 'training', 'sandbox'];
const ALLOWED_FOLDERS: CloudFolder[] = [
  'loadouts',
  'arenas',
  'replays',
  'media',
  'scripts',
  'general',
];

export interface CloudPlayerRecord {
  uid: string;
  username: string;
  role: 'owner' | 'admin' | 'player';
  avatarColor: string;
  headgear: HeadgearType;
  title: string;
  level: number;
  xp: number;
  wins: number;
  kills: number;
  studs: number;
  rankPoints: number;
  unlockedRankIndex: number;
  elementalPower?: ElementType;
  isPowerLocked: boolean;
  serverRole?: string;
  equippedBadgeId?: CosmeticBadgeId | null;
  equippedBiome?: BiomeId;
  avatarUrl?: string;
  isPublicProfile: boolean;
  updatedAt?: Timestamp | null;
}

export interface PlayerProfile {
  uid: string;
  username: string;
  equippedBiome: BiomeId;
  powerClass: string;
  wins: number;
  eliminations: number;
  studs: number;
  avatarUrl?: string;
  updatedAt?: unknown;
}

export interface CloudServerState {
  serverId: string;
  name: string;
  motd: string;
  tickRate: number;
  maxPlayers: number;
  activeBiome: ArenaBiome;
  activeMode: GameMode;
  ownerUid: string;
  totalMatchesPlayed: number;
  isListed: boolean;
  updatedAt?: Timestamp | null;
}

export interface CloudMatchRecord {
  matchId: string;
  serverId: string;
  hostUid: string;
  hostName: string;
  mode: GameMode;
  biome: ArenaBiome;
  winnerName: string;
  isVictory: boolean;
  playerScore: number;
  rivalScore: number;
  durationSec: number;
  combatantCount: number;
  isPublicMatch: boolean;
  createdAt?: Timestamp | null;
}

export interface CloudAnnouncement {
  announcementId: string;
  serverId: string;
  authorUid: string;
  authorName: string;
  message: string;
  priority: 'normal' | 'event' | 'alert';
  isPublic: boolean;
  createdAt?: Timestamp | null;
}

export interface CloudFileMeta {
  fileId: string;
  ownerUid: string;
  ownerName: string;
  name: string;
  folder: CloudFolder;
  mimeType: string;
  sizeBytes: number;
  visibility: CloudVisibility;
  storageKind: CloudStorageKind;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PlayerCloudPreferences {
  mobileMode: boolean;
  cameraMode: 'fps' | 'tps';
  muted: boolean;
}

// =========================================================================
// SANITIZATION & PAYLOAD CONSTRAINTS (SYNCHRONIZED WITH firebase-blueprint.json)
// =========================================================================

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeId(raw: string, fallbackPrefix: string = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now()}`;
}

export function sanitizeUsername(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_ -]/g, '').trim().slice(0, 20);
  if (cleaned.length >= 3) return cleaned;
  return cleaned.length > 0 ? cleaned.padEnd(3, '_') : 'BloxRival';
}

function sanitizeAvatarColor(raw: string | undefined): string {
  if (raw && /^#[0-9a-fA-F]{6}$/.test(raw)) {
    return raw;
  }
  return '#2563eb';
}

function sanitizeHeadgear(raw: HeadgearType | undefined): HeadgearType {
  return raw && ALLOWED_HEADGEARS.includes(raw) ? raw : 'none';
}

function sanitizeBiome(raw: ArenaBiome | string | undefined): ArenaBiome {
  return getSafeBiome(raw).id;
}

function sanitizeMode(raw: GameMode | undefined): GameMode {
  return raw && ALLOWED_MODES.includes(raw) ? raw : 'ffa';
}

function sanitizeFolder(raw: CloudFolder | undefined): CloudFolder {
  return raw && ALLOWED_FOLDERS.includes(raw) ? raw : 'general';
}

function sanitizeDailyChallenges(list: DailyChallenge[] | undefined): DailyChallenge[] {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 3).map((ch) => {
    const clean: DailyChallenge = {
      id: String(ch.id || '').slice(0, 64),
      type: ch.type,
      title: String(ch.title || '').slice(0, 64),
      description: String(ch.description || '').slice(0, 140),
      targetCount: clampInt(ch.targetCount, 1, 100000, 1),
      currentCount: clampInt(ch.currentCount, 0, 100000, 0),
      completed: Boolean(ch.completed),
      claimed: Boolean(ch.claimed),
      rewardRankPoints: clampInt(ch.rewardRankPoints, 0, 10000, 50),
      rewardStuds: clampInt(ch.rewardStuds, 0, 10000, 50),
      difficulty: ch.difficulty || 'Standard',
      dateKey: String(ch.dateKey || '').slice(0, 16),
    };
    if (ch.rewardBadgeId) {
      clean.rewardBadgeId = ch.rewardBadgeId;
    }
    return clean;
  });
}

export function isVerifiedBootstrappedAdmin(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

// =========================================================================
// PLAYER DATA STORAGE & RBAC HYDRATION
// =========================================================================

export async function ensureBootstrappedAdminDoc(user: User): Promise<boolean> {
  if (!isVerifiedBootstrappedAdmin(user)) return false;
  const path = `admins/${user.uid}`;
  try {
    const ref = doc(db, 'admins', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: (user.email || BOOTSTRAPPED_ADMIN_EMAIL).slice(0, 180),
        role: 'owner',
        grantedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadOrCreatePlayerCloudData(
  user: User,
  localProfile: UserProfile,
  prefs: PlayerCloudPreferences
): Promise<{
  profile: UserProfile;
  prefs: PlayerCloudPreferences;
  isNewCloudProfile: boolean;
}> {
  if (!user.emailVerified) {
    throw new Error('Verified Google email required for Cloud Storage sync.');
  }

  const isBootAdmin = await ensureBootstrappedAdminDoc(user);
  const publicPath = `players/${user.uid}`;
  const privatePath = `players/${user.uid}/private/save`;

  let publicSnap;
  try {
    publicSnap = await getDoc(doc(db, 'players', user.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, publicPath);
  }

  let privateSnap;
  try {
    privateSnap = await getDoc(doc(db, 'players', user.uid, 'private', 'save'));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }

  if (publicSnap.exists() && privateSnap.exists()) {
    const pub = publicSnap.data() as CloudPlayerRecord;
    const priv = privateSnap.data() as {
      unlockedBadges?: CosmeticBadgeId[];
      dailyChallengesDate?: string;
      dailyRerollsUsed?: number;
      dailyChallenges?: DailyChallenge[];
      mobileMode?: boolean;
      cameraMode?: 'fps' | 'tps';
      muted?: boolean;
    };

    const resolvedRole: UserRole = isBootAdmin
      ? 'owner'
      : pub.role === 'owner' || pub.role === 'admin'
      ? pub.role
      : 'player';

    const hydrated: UserProfile = {
      id: user.uid,
      username: pub.username || sanitizeUsername(user.displayName || localProfile.username),
      role: resolvedRole,
      avatarColor: sanitizeAvatarColor(pub.avatarColor),
      headgear: sanitizeHeadgear(pub.headgear),
      title: pub.title || 'Competitive Rival',
      level: clampInt(pub.level, 1, 999, 1),
      xp: clampInt(pub.xp, 0, 10000000, 120),
      wins: clampInt(pub.wins, 0, 1000000, 0),
      kills: clampInt(pub.kills, 0, 1000000, 0),
      studs: clampInt(pub.studs, 0, 10000000, 150),
      rankPoints: clampInt(pub.rankPoints, 0, 1000000, 0),
      unlockedRankIndex: clampInt(pub.unlockedRankIndex, 0, 8, 0),
      elementalPower: pub.elementalPower,
      isPowerLocked: Boolean(pub.isPowerLocked),
      serverRole: pub.serverRole as UserProfile['serverRole'],
      equippedBadgeId: pub.equippedBadgeId ?? null,
      equippedBiome: getSafeBiome(pub.equippedBiome).id,
      avatarUrl: typeof pub.avatarUrl === 'string' ? pub.avatarUrl : undefined,
      unlockedBadges: Array.isArray(priv.unlockedBadges) ? priv.unlockedBadges : [],
      dailyChallengesDate: priv.dailyChallengesDate,
      dailyChallenges: Array.isArray(priv.dailyChallenges) ? priv.dailyChallenges : [],
      dailyRerollsUsed: clampInt(priv.dailyRerollsUsed, 0, 100, 0),
      isLoggedIn: true,
    };

    return {
      profile: hydrated,
      prefs: {
        mobileMode: typeof priv.mobileMode === 'boolean' ? priv.mobileMode : prefs.mobileMode,
        cameraMode: priv.cameraMode === 'tps' ? 'tps' : 'fps',
        muted: typeof priv.muted === 'boolean' ? priv.muted : prefs.muted,
      },
      isNewCloudProfile: false,
    };
  }

  // First-time cloud initialization for this Google user
  const resolvedRole: 'owner' | 'admin' | 'player' = isBootAdmin ? 'owner' : 'player';
  const mergedUsername = sanitizeUsername(
    localProfile.role !== 'guest' && localProfile.username
      ? localProfile.username
      : user.displayName || user.email?.split('@')[0] || 'BloxRival'
  );

  const mergedProfile: UserProfile = {
    ...localProfile,
    id: user.uid,
    username: mergedUsername,
    role: resolvedRole,
    title:
      resolvedRole === 'owner'
        ? 'Game Creator & Owner'
        : localProfile.title && localProfile.role !== 'guest'
        ? localProfile.title.slice(0, 48)
        : 'Competitive Rival',
    avatarColor: sanitizeAvatarColor(localProfile.avatarColor),
    headgear: sanitizeHeadgear(
      resolvedRole === 'owner' && (!localProfile.headgear || localProfile.headgear === 'none')
        ? 'crown'
        : localProfile.headgear
    ),
    isLoggedIn: true,
    level: clampInt(localProfile.level, 1, 999, resolvedRole === 'owner' ? 100 : 1),
    xp: clampInt(localProfile.xp, 0, 10000000, resolvedRole === 'owner' ? 99999 : 150),
    wins: clampInt(localProfile.wins, 0, 1000000, 0),
    kills: clampInt(localProfile.kills, 0, 1000000, 0),
    studs: clampInt(localProfile.studs, 0, 10000000, resolvedRole === 'owner' ? 99999 : 300),
    rankPoints: clampInt(localProfile.rankPoints, 0, 1000000, resolvedRole === 'owner' ? 2400 : 0),
    unlockedRankIndex: clampInt(
      localProfile.unlockedRankIndex,
      0,
      8,
      resolvedRole === 'owner' ? 8 : 0
    ),
    unlockedBadges: Array.isArray(localProfile.unlockedBadges)
      ? localProfile.unlockedBadges.slice(0, 16)
      : [],
    dailyChallenges: sanitizeDailyChallenges(localProfile.dailyChallenges),
    dailyChallengesDate: (localProfile.dailyChallengesDate || '').slice(0, 16),
    dailyRerollsUsed: clampInt(localProfile.dailyRerollsUsed, 0, 100, 0),
  };

  await savePlayerCloudData(user, mergedProfile, prefs, {
    publicExists: publicSnap.exists(),
    privateExists: privateSnap.exists(),
  });

  return {
    profile: mergedProfile,
    prefs,
    isNewCloudProfile: true,
  };
}

export async function savePlayerCloudData(
  user: User,
  profile: UserProfile,
  prefs: PlayerCloudPreferences,
  existenceHint?: { publicExists?: boolean; privateExists?: boolean }
): Promise<void> {
  if (!user.emailVerified) return;

  const publicRef = doc(db, 'players', user.uid);
  const privateRef = doc(db, 'players', user.uid, 'private', 'save');

  let publicExists = existenceHint?.publicExists;
  let privateExists = existenceHint?.privateExists;

  if (publicExists === undefined) {
    try {
      publicExists = (await getDoc(publicRef)).exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `players/${user.uid}`);
    }
  }
  if (privateExists === undefined) {
    try {
      privateExists = (await getDoc(privateRef)).exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `players/${user.uid}/private/save`);
    }
  }

  const isBootAdmin = isVerifiedBootstrappedAdmin(user);
  const safeRole: 'owner' | 'admin' | 'player' = isBootAdmin
    ? 'owner'
    : profile.role === 'owner' || profile.role === 'admin'
    ? profile.role
    : 'player';

  const publicCore: Record<string, unknown> = {
    username: sanitizeUsername(profile.username),
    avatarColor: sanitizeAvatarColor(profile.avatarColor),
    headgear: sanitizeHeadgear(profile.headgear),
    title: String(profile.title || 'Competitive Rival').replace(/[^\x20-\x7E]/g, '').trim().slice(0, 48) || 'Competitive Rival',
    level: clampInt(profile.level, 1, 999, 1),
    xp: clampInt(profile.xp, 0, 10000000, 0),
    wins: clampInt(profile.wins, 0, 1000000, 0),
    kills: clampInt(profile.kills, 0, 1000000, 0),
    studs: clampInt(profile.studs, 0, 10000000, 0),
    rankPoints: clampInt(profile.rankPoints, 0, 1000000, 0),
    unlockedRankIndex: clampInt(profile.unlockedRankIndex, 0, 8, 0),
    isPowerLocked: Boolean(profile.isPowerLocked),
    equippedBiome: getSafeBiome(profile.equippedBiome).id,
    isPublicProfile: true,
    updatedAt: serverTimestamp(),
  };

  if (profile.elementalPower && ELEMENTAL_POWERS[profile.elementalPower]) {
    publicCore.elementalPower = profile.elementalPower;
  }
  if (profile.serverRole) {
    publicCore.serverRole = String(profile.serverRole).slice(0, 32);
  }
  if (profile.equippedBadgeId) {
    publicCore.equippedBadgeId = String(profile.equippedBadgeId).slice(0, 40);
  }
  if (typeof profile.avatarUrl === 'string' && profile.avatarUrl.trim()) {
    publicCore.avatarUrl = profile.avatarUrl.trim().slice(0, 512);
  }

  try {
    if (!publicExists) {
      await setDoc(publicRef, {
        uid: user.uid,
        role: isBootAdmin ? 'owner' : 'player',
        ...publicCore,
        createdAt: serverTimestamp(),
      });
    } else {
      if (isBootAdmin) {
        publicCore.role = safeRole;
      }
      await updateDoc(publicRef, publicCore);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `players/${user.uid}`);
  }

  const privateCore: Record<string, unknown> = {
    email: String(user.email || '').slice(0, 180),
    unlockedBadges: Array.isArray(profile.unlockedBadges)
      ? profile.unlockedBadges.slice(0, 16).map((b) => String(b).slice(0, 40))
      : [],
    dailyChallengesDate: String(profile.dailyChallengesDate || '').slice(0, 16),
    dailyRerollsUsed: clampInt(profile.dailyRerollsUsed, 0, 100, 0),
    dailyChallenges: sanitizeDailyChallenges(profile.dailyChallenges),
    mobileMode: Boolean(prefs.mobileMode),
    cameraMode: prefs.cameraMode === 'tps' ? 'tps' : 'fps',
    muted: Boolean(prefs.muted),
    updatedAt: serverTimestamp(),
  };

  try {
    if (!privateExists) {
      await setDoc(privateRef, {
        uid: user.uid,
        ...privateCore,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privateRef, privateCore);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `players/${user.uid}/private/save`);
  }
}

export async function fetchLeaderboard(maxResults: number = 25): Promise<CloudPlayerRecord[]> {
  const path = 'players';
  try {
    const q = query(
      collection(db, path),
      where('isPublicProfile', '==', true),
      orderBy('rankPoints', 'desc'),
      limit(Math.min(50, maxResults))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CloudPlayerRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Load player data (with safe biome fallback)
export async function loadPlayerProfile(uid: string): Promise<PlayerProfile | null> {
  const safeUid = sanitizeId(uid, 'player');
  const path = `players/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'players', safeUid));
    if (!snap.exists()) return null;
    const data = snap.data() as CloudPlayerRecord;
    return {
      uid: data.uid || safeUid,
      username: data.username || 'BloxRival',
      equippedBiome: getSafeBiome(data.equippedBiome).id,
      powerClass: data.elementalPower || 'earth',
      wins: clampInt(data.wins, 0, 1000000, 0),
      eliminations: clampInt(data.kills, 0, 1000000, 0),
      studs: clampInt(data.studs, 0, 10000000, 0),
      avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
      updatedAt: data.updatedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// Create or update player profile from the form
export async function savePlayerProfile(
  profile: Omit<PlayerProfile, 'updatedAt'>
): Promise<void> {
  const safeUid = sanitizeId(profile.uid, 'player');
  const path = `players/${safeUid}`;
  const docRef = doc(db, 'players', safeUid);
  const safeBiome = getSafeBiome(profile.equippedBiome).id;
  const safeUsername = sanitizeUsername(profile.username);
  const safeWins = clampInt(profile.wins, 0, 1000000, 0);
  const safeKills = clampInt(profile.eliminations, 0, 1000000, 0);
  const safeStuds = clampInt(profile.studs, 0, 10000000, 0);
  const safePower =
    profile.powerClass && ELEMENTAL_POWERS[profile.powerClass as ElementType]
      ? (profile.powerClass as ElementType)
      : undefined;
  const safeAvatarUrl =
    typeof profile.avatarUrl === 'string' && profile.avatarUrl.trim()
      ? profile.avatarUrl.trim().slice(0, 512)
      : undefined;

  let exists = false;
  try {
    exists = (await getDoc(docRef)).exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  try {
    if (!exists) {
      const isBootAdmin = isVerifiedBootstrappedAdmin(auth.currentUser);
      const createPayload: Record<string, unknown> = {
        uid: safeUid,
        username: safeUsername,
        role: isBootAdmin ? 'owner' : 'player',
        avatarColor: '#2563eb',
        headgear: 'none',
        title: isBootAdmin ? 'Game Creator & Owner' : 'Competitive Rival',
        level: 1,
        xp: 120,
        wins: safeWins,
        kills: safeKills,
        studs: safeStuds,
        rankPoints: 0,
        unlockedRankIndex: 0,
        isPowerLocked: false,
        equippedBiome: safeBiome,
        isPublicProfile: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safePower) createPayload.elementalPower = safePower;
      if (safeAvatarUrl) createPayload.avatarUrl = safeAvatarUrl;
      await setDoc(docRef, createPayload);
    } else {
      const updatePayload: Record<string, unknown> = {
        username: safeUsername,
        equippedBiome: safeBiome,
        wins: safeWins,
        kills: safeKills,
        studs: safeStuds,
        updatedAt: serverTimestamp(),
      };
      if (safePower) updatePayload.elementalPower = safePower;
      if (safeAvatarUrl) updatePayload.avatarUrl = safeAvatarUrl;
      await updateDoc(docRef, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Atomically increment match stats after a game ends
export async function recordMatchResult(
  uid: string,
  won: boolean,
  elims: number,
  studsEarned: number
): Promise<void> {
  const safeUid = sanitizeId(uid, 'player');
  const path = `players/${safeUid}`;
  try {
    await updateDoc(doc(db, 'players', safeUid), {
      wins: increment(won ? 1 : 0),
      kills: increment(clampInt(elims, 0, 10000, 0)),
      studs: increment(clampInt(studsEarned, 0, 100000, 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Upload custom avatar/skin texture to Firebase Storage
export async function uploadPlayerAvatar(uid: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Avatar must be an image file.');
  }
  if (file.size >= 2 * 1024 * 1024) {
    throw new Error('Avatar image must be under 2 MB.');
  }

  const safeUid = sanitizeId(uid, 'player');
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'avatar.png';
  const fileRef = storageRef(storage, `avatars/${safeUid}/${Date.now()}_${safeFileName}`);
  await uploadBytes(fileRef, file);
  const url = await getDownloadURL(fileRef);

  const playerRef = doc(db, 'players', safeUid);
  const path = `players/${safeUid}`;
  try {
    const snap = await getDoc(playerRef);
    if (snap.exists()) {
      await updateDoc(playerRef, {
        avatarUrl: url.slice(0, 512),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  return url;
}

// =========================================================================
// SERVER DATABASE (SERVERS, MATCH HISTORY, ANNOUNCEMENTS)
// =========================================================================

export async function ensureServerState(
  user: User,
  serverId: string = DEFAULT_SERVER_ID
): Promise<CloudServerState> {
  const safeServerId = sanitizeId(serverId, 'xzalia');
  const path = `servers/${safeServerId}`;
  const ref = doc(db, 'servers', safeServerId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as CloudServerState;
    }

    if (!user.emailVerified) {
      throw new Error('Verified account required to initialize server database.');
    }

    const initial: Record<string, unknown> = {
      serverId: safeServerId,
      name: 'Xzalia Elvis Central Arena',
      motd: 'Welcome to Xzalia Elvis Cloud Server — Build, Duel & Sync Across Devices!',
      tickRate: 60,
      maxPlayers: 16,
      activeBiome: 'cyber',
      activeMode: 'ffa',
      ownerUid: user.uid,
      totalMatchesPlayed: 0,
      isListed: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, initial);
    const created = await getDoc(ref);
    return created.data() as CloudServerState;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchServerState(
  serverId: string = DEFAULT_SERVER_ID
): Promise<CloudServerState | null> {
  const safeServerId = sanitizeId(serverId, 'xzalia');
  const path = `servers/${safeServerId}`;
  try {
    const snap = await getDoc(doc(db, 'servers', safeServerId));
    return snap.exists() ? (snap.data() as CloudServerState) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateServerSettings(
  updates: Partial<Pick<CloudServerState, 'name' | 'motd' | 'tickRate' | 'maxPlayers' | 'activeBiome' | 'activeMode'>>,
  serverId: string = DEFAULT_SERVER_ID
): Promise<void> {
  const safeServerId = sanitizeId(serverId, 'xzalia');
  const path = `servers/${safeServerId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.name === 'string') {
    payload.name = updates.name.trim().slice(0, 64) || 'Xzalia Elvis Central Arena';
  }
  if (typeof updates.motd === 'string') {
    payload.motd = updates.motd.trim().slice(0, 200);
  }
  if (typeof updates.tickRate === 'number') {
    payload.tickRate = clampInt(updates.tickRate, 20, 128, 60);
  }
  if (typeof updates.maxPlayers === 'number') {
    payload.maxPlayers = clampInt(updates.maxPlayers, 2, 64, 16);
  }
  if (updates.activeBiome) {
    payload.activeBiome = sanitizeBiome(updates.activeBiome);
  }
  if (updates.activeMode) {
    payload.activeMode = sanitizeMode(updates.activeMode);
  }

  try {
    await updateDoc(doc(db, 'servers', safeServerId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordMatchToServerDb(
  user: User,
  params: {
    hostName: string;
    mode: GameMode;
    biome: ArenaBiome;
    winnerName: string;
    isVictory: boolean;
    playerScore: number;
    rivalScore: number;
    durationSec: number;
    combatantCount: number;
  },
  serverId: string = DEFAULT_SERVER_ID
): Promise<string> {
  if (!user.emailVerified) {
    throw new Error('Verified sign-in required to log match history.');
  }

  const safeServerId = sanitizeId(serverId, 'xzalia');
  const srv = await ensureServerState(user, safeServerId);

  const matchId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const matchPath = `servers/${safeServerId}/matches/${matchId}`;

  try {
    await setDoc(doc(db, 'servers', safeServerId, 'matches', matchId), {
      matchId,
      serverId: safeServerId,
      hostUid: user.uid,
      hostName: sanitizeUsername(params.hostName),
      mode: sanitizeMode(params.mode),
      biome: sanitizeBiome(params.biome),
      winnerName: String(params.winnerName || 'Rival').slice(0, 32) || 'Rival',
      isVictory: Boolean(params.isVictory),
      playerScore: clampInt(params.playerScore, 0, 1000, 0),
      rivalScore: clampInt(params.rivalScore, 0, 1000, 0),
      durationSec: clampInt(params.durationSec, 0, 86400, 0),
      combatantCount: clampInt(params.combatantCount, 1, 32, 2),
      isPublicMatch: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, matchPath);
  }

  if (srv.ownerUid === user.uid || isVerifiedBootstrappedAdmin(user)) {
    try {
      await updateDoc(doc(db, 'servers', safeServerId), {
        activeBiome: sanitizeBiome(params.biome),
        activeMode: sanitizeMode(params.mode),
        totalMatchesPlayed: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `servers/${safeServerId}`);
    }
  }

  return matchId;
}

export async function fetchServerMatches(
  serverId: string = DEFAULT_SERVER_ID,
  maxResults: number = 20
): Promise<CloudMatchRecord[]> {
  const safeServerId = sanitizeId(serverId, 'xzalia');
  const path = `servers/${safeServerId}/matches`;
  try {
    const q = query(
      collection(db, 'servers', safeServerId, 'matches'),
      where('isPublicMatch', '==', true),
      orderBy('createdAt', 'desc'),
      limit(Math.min(50, maxResults))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CloudMatchRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function postServerAnnouncement(
  user: User,
  authorName: string,
  message: string,
  priority: 'normal' | 'event' | 'alert' = 'normal',
  serverId: string = DEFAULT_SERVER_ID
): Promise<string> {
  const safeServerId = sanitizeId(serverId, 'xzalia');
  await ensureServerState(user, safeServerId);

  const announcementId = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `servers/${safeServerId}/announcements/${announcementId}`;

  try {
    await setDoc(doc(db, 'servers', safeServerId, 'announcements', announcementId), {
      announcementId,
      serverId: safeServerId,
      authorUid: user.uid,
      authorName: sanitizeUsername(authorName).slice(0, 32),
      message: message.trim().slice(0, 240),
      priority,
      isPublic: true,
      createdAt: serverTimestamp(),
    });
    return announcementId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchServerAnnouncements(
  serverId: string = DEFAULT_SERVER_ID,
  maxResults: number = 15
): Promise<CloudAnnouncement[]> {
  const safeServerId = sanitizeId(serverId, 'xzalia');
  const path = `servers/${safeServerId}/announcements`;
  try {
    const q = query(
      collection(db, 'servers', safeServerId, 'announcements'),
      where('isPublic', '==', true),
      orderBy('createdAt', 'desc'),
      limit(Math.min(30, maxResults))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CloudAnnouncement);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// =========================================================================
// FILE CLOUD (FIRESTORE TEXT VAULT + EXPRESS BINARY VAULT)
// =========================================================================

export function isTextCloudCompatible(fileName: string, mimeType: string, byteSize: number): boolean {
  if (byteSize > MAX_FIRESTORE_TEXT_CHARS) return false;
  const lower = fileName.toLowerCase();
  const textExts = ['.json', '.txt', '.md', '.cfg', '.ini', '.yaml', '.yml', '.ts', '.js', '.csv', '.log', '.xml'];
  if (textExts.some((ext) => lower.endsWith(ext))) return true;
  return (
    mimeType.startsWith('text/') ||
    mimeType === 'application/json' ||
    mimeType === 'application/xml'
  );
}

export async function uploadTextCloudFile(
  user: User,
  params: {
    name: string;
    folder: CloudFolder;
    content: string;
    mimeType?: string;
    visibility?: CloudVisibility;
    notes?: string;
    ownerName?: string;
  }
): Promise<CloudFileMeta> {
  if (!user.emailVerified) {
    throw new Error('Verified Google sign-in required for File Cloud uploads.');
  }
  if (params.content.length > MAX_FIRESTORE_TEXT_CHARS) {
    throw new Error(`Text file exceeds ${MAX_FIRESTORE_TEXT_CHARS} character limit.`);
  }

  const fileId = `cf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const safeName = params.name.trim().slice(0, 120) || `file_${Date.now()}.txt`;
  const safeFolder = sanitizeFolder(params.folder);
  const safeMime = (params.mimeType || 'text/plain').slice(0, 96);
  const safeVisibility: CloudVisibility = params.visibility === 'public' ? 'public' : 'private';
  const safeNotes = (params.notes || '').trim().slice(0, 300);
  const ownerName = sanitizeUsername(params.ownerName || user.displayName || 'Player').slice(0, 32);
  const sizeBytes = new TextEncoder().encode(params.content).length;

  const metaRef = doc(db, 'cloudFiles', fileId);
  const payloadRef = doc(db, 'cloudFiles', fileId, 'payload', 'content');

  const batch = writeBatch(db);
  batch.set(metaRef, {
    fileId,
    ownerUid: user.uid,
    ownerName,
    name: safeName,
    folder: safeFolder,
    mimeType: safeMime,
    sizeBytes: clampInt(sizeBytes, 0, MAX_SERVER_VAULT_BYTES, 0),
    visibility: safeVisibility,
    storageKind: 'firestore_text',
    notes: safeNotes,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(payloadRef, {
    fileId,
    ownerUid: user.uid,
    content: params.content,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cloudFiles/${fileId}`);
  }

  return {
    fileId,
    ownerUid: user.uid,
    ownerName,
    name: safeName,
    folder: safeFolder,
    mimeType: safeMime,
    sizeBytes,
    visibility: safeVisibility,
    storageKind: 'firestore_text',
    notes: safeNotes,
  };
}

export async function uploadBrowserFileToCloud(
  user: User,
  file: File,
  options: {
    folder: CloudFolder;
    visibility: CloudVisibility;
    notes?: string;
    ownerName?: string;
  }
): Promise<CloudFileMeta> {
  if (!user.emailVerified) {
    throw new Error('Verified Google sign-in required for File Cloud uploads.');
  }
  if (file.size > MAX_SERVER_VAULT_BYTES) {
    throw new Error('Maximum file size is 8 MB.');
  }

  const mime = file.type || 'application/octet-stream';
  if (isTextCloudCompatible(file.name, mime, file.size)) {
    const text = await file.text();
    if (text.length <= MAX_FIRESTORE_TEXT_CHARS) {
      return uploadTextCloudFile(user, {
        name: file.name,
        folder: options.folder,
        content: text,
        mimeType: mime,
        visibility: options.visibility,
        notes: options.notes,
        ownerName: options.ownerName,
      });
    }
  }

  // Upload binary / image / large file to authenticated Express File Cloud Vault
  const fileId = `cf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const safeName = file.name.trim().slice(0, 120) || `upload_${Date.now()}.bin`;
  const safeFolder = sanitizeFolder(options.folder);
  const safeVisibility: CloudVisibility = options.visibility === 'public' ? 'public' : 'private';
  const safeNotes = (options.notes || '').trim().slice(0, 300);
  const ownerName = sanitizeUsername(options.ownerName || user.displayName || 'Player').slice(0, 32);

  const idToken = await user.getIdToken();
  const buffer = await file.arrayBuffer();

  const res = await fetch(`/api/cloud-files/${encodeURIComponent(fileId)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/octet-stream',
      'x-file-mime': mime.slice(0, 96),
      'x-file-name': encodeURIComponent(safeName),
      'x-file-visibility': safeVisibility,
    },
    body: buffer,
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Server File Cloud upload failed (${res.status})`);
  }

  const metaRef = doc(db, 'cloudFiles', fileId);
  try {
    await setDoc(metaRef, {
      fileId,
      ownerUid: user.uid,
      ownerName,
      name: safeName,
      folder: safeFolder,
      mimeType: mime.slice(0, 96),
      sizeBytes: clampInt(file.size, 0, MAX_SERVER_VAULT_BYTES, 0),
      visibility: safeVisibility,
      storageKind: 'server_vault',
      notes: safeNotes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cloudFiles/${fileId}`);
  }

  return {
    fileId,
    ownerUid: user.uid,
    ownerName,
    name: safeName,
    folder: safeFolder,
    mimeType: mime.slice(0, 96),
    sizeBytes: file.size,
    visibility: safeVisibility,
    storageKind: 'server_vault',
    notes: safeNotes,
  };
}

export async function listMyCloudFiles(
  uid: string,
  maxResults: number = 40
): Promise<CloudFileMeta[]> {
  const path = 'cloudFiles';
  try {
    const q = query(
      collection(db, path),
      where('ownerUid', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(Math.min(50, maxResults))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CloudFileMeta);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listPublicCloudFiles(maxResults: number = 40): Promise<CloudFileMeta[]> {
  const path = 'cloudFiles';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      orderBy('updatedAt', 'desc'),
      limit(Math.min(50, maxResults))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CloudFileMeta);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCloudFileContent(
  meta: CloudFileMeta
): Promise<{ text?: string; blob?: Blob }> {
  if (meta.storageKind === 'firestore_text') {
    const path = `cloudFiles/${meta.fileId}/payload/content`;
    try {
      const snap = await getDoc(doc(db, 'cloudFiles', meta.fileId, 'payload', 'content'));
      if (!snap.exists()) {
        throw new Error('Cloud file payload not found.');
      }
      const data = snap.data() as { content: string };
      return { text: data.content };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Google to download vault files.');
  }
  const idToken = await user.getIdToken();
  const res = await fetch(`/api/cloud-files/${encodeURIComponent(meta.fileId)}?download=1`, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  return { blob };
}

export async function toggleCloudFileVisibility(
  meta: CloudFileMeta,
  nextVisibility: CloudVisibility
): Promise<void> {
  const path = `cloudFiles/${meta.fileId}`;
  try {
    await updateDoc(doc(db, 'cloudFiles', meta.fileId), {
      visibility: nextVisibility,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  if (meta.storageKind === 'server_vault' && auth.currentUser) {
    const idToken = await auth.currentUser.getIdToken();
    await fetch(`/api/cloud-files/${encodeURIComponent(meta.fileId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ visibility: nextVisibility }),
    }).catch(() => {});
  }
}

export async function deleteCloudFile(meta: CloudFileMeta): Promise<void> {
  if (meta.storageKind === 'firestore_text') {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'cloudFiles', meta.fileId, 'payload', 'content'));
    batch.delete(doc(db, 'cloudFiles', meta.fileId));
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `cloudFiles/${meta.fileId}`);
    }
    return;
  }

  if (auth.currentUser) {
    const idToken = await auth.currentUser.getIdToken();
    await fetch(`/api/cloud-files/${encodeURIComponent(meta.fileId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    }).catch(() => {});
  }

  try {
    await deleteDoc(doc(db, 'cloudFiles', meta.fileId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cloudFiles/${meta.fileId}`);
  }
}
