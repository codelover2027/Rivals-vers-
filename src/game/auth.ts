/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// User Authentication & Profile Management for Xzalia Elvis

import {
  ElementType,
  ELEMENTAL_POWERS,
  POWER_RANK_ORDER,
  PowerRank,
} from './elements';
import { ServerRoleId } from './serverRoles';
import { HeadgearType } from './character';
import {
  COSMETIC_BADGES,
  CosmeticBadge,
  CosmeticBadgeId,
  DailyChallenge,
  DailyChallengeType,
  RANK_POINTS_PER_TIER,
  generateDailyChallenges,
  getTodayDateKey,
  rerollSingleDailyChallenge,
} from './dailyChallenges';

import { BiomeId } from './biomes';

export type UserRole = 'owner' | 'admin' | 'player' | 'guest';

export interface UserProfile {
  id: string;
  username: string;
  role: UserRole;
  avatarColor: string;
  headgear?: HeadgearType;
  avatarUrl?: string;
  equippedBiome?: BiomeId;
  level: number;
  xp: number;
  wins: number;
  kills: number;
  studs: number;
  isLoggedIn: boolean;
  title: string;
  elementalPower?: ElementType;
  unlockedRankIndex?: number;
  isPowerLocked?: boolean;
  serverRole?: ServerRoleId;
  rankPoints?: number;
  dailyChallengesDate?: string;
  dailyChallenges?: DailyChallenge[];
  dailyRerollsUsed?: number;
  unlockedBadges?: CosmeticBadgeId[];
  equippedBadgeId?: CosmeticBadgeId | null;
}

const STORAGE_KEY = 'blox_rivals_user_profile';
const ACCOUNTS_KEY = 'blox_rivals_accounts_list';
const SERVER_PASS_KEY = 'xzalia_elvis_server_password';
const SERVER_UNLOCKED_KEY = 'xzalia_elvis_access_unlocked';
export const OWNER_PIN = '7777'; // Secret PIN for the owner / developer
export const MASTER_PIN = '2013'; // Secret PIN required to unlock
export const MASTER_PASSWORD = 'Xzaliaed2030!!!@@@###$/'; // Master password required to unlock
export const DEFAULT_SERVER_PASSWORD = MASTER_PASSWORD;

export const RANDOM_PLAYER_NAMES = [
  'PixelLegend99',
  'NeonStriker',
  'ShadowPhantom',
  'CyberKnight',
  'FrostBite_X',
  'TurboBrick',
  'ViperAim',
  'SpeedCranker',
  'ApexRival',
  'BlazeSniper',
  'PixelSamurai',
  'GhostBuilder',
];

export const DEFAULT_GUEST: UserProfile = {
  id: 'guest_user',
  username: 'Guest_Rival',
  role: 'guest',
  avatarColor: '#2563eb',
  headgear: 'none',
  level: 1,
  xp: 120,
  wins: 0,
  kills: 0,
  studs: 150,
  isLoggedIn: false,
  title: 'Rookie Builder',
  unlockedRankIndex: 0,
  isPowerLocked: false,
  rankPoints: 0,
  unlockedBadges: [],
  equippedBadgeId: null,
};

export const DEFAULT_OWNER: UserProfile = {
  id: 'owner_dev',
  username: 'Owner_Rival',
  role: 'owner',
  avatarColor: '#f59e0b',
  headgear: 'crown',
  level: 100,
  xp: 99999,
  wins: 250,
  kills: 1420,
  studs: 99999,
  isLoggedIn: true,
  title: 'Game Creator & Owner 👑',
  elementalPower: 'gojo',
  unlockedRankIndex: 8,
  isPowerLocked: false,
  rankPoints: 2400,
  unlockedBadges: ['crown_victor', 'celestial_paragon', 'arcane_sovereign'],
  equippedBadgeId: 'celestial_paragon',
};

export const DEFAULT_ADMIN: UserProfile = {
  id: 'admin_mod',
  username: 'Admin_Executor',
  role: 'admin',
  avatarColor: '#8b5cf6',
  level: 50,
  xp: 45000,
  wins: 120,
  kills: 880,
  studs: 50000,
  isLoggedIn: true,
  title: 'Arena Admin ⚡',
  elementalPower: 'gojo',
  unlockedRankIndex: 8,
  isPowerLocked: false,
  rankPoints: 1500,
  unlockedBadges: ['arcane_sovereign', 'crown_victor'],
  equippedBadgeId: 'arcane_sovereign',
};

export interface RankUnlockNotification {
  fromRank: PowerRank;
  toRank: PowerRank;
  toIndex: number;
  timestamp: number;
}

export interface DailyClaimResult {
  success: boolean;
  rankPointsGained: number;
  studsGained: number;
  badgeUnlocked?: CosmeticBadge;
  rankUnlock?: RankUnlockNotification | null;
  message: string;
}

class AuthManager {
  private currentProfile: UserProfile;
  private listeners: Array<(profile: UserProfile, skipCloudSync?: boolean) => void> = [];
  private recentRankUnlock: RankUnlockNotification | null = null;
  private recentDailyLoginBatch: DailyChallenge[] | null = null;

  constructor() {
    this.currentProfile = this.ensureDailyChallengesForProfile(this.loadProfile(), false);
  }

  private loadProfile(): UserProfile {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_GUEST };
  }

  private ensureDailyChallengesForProfile(
    profile: UserProfile,
    flagNewBatch: boolean
  ): UserProfile {
    const safePower =
      profile.elementalPower && ELEMENTAL_POWERS[profile.elementalPower]
        ? profile.elementalPower
        : undefined;
    const safeBadge =
      profile.equippedBadgeId && COSMETIC_BADGES[profile.equippedBadgeId]
        ? profile.equippedBadgeId
        : null;
    const normalized: UserProfile = {
      ...profile,
      rankPoints: profile.rankPoints ?? 0,
      unlockedBadges: Array.isArray(profile.unlockedBadges)
        ? profile.unlockedBadges.filter((id) => Boolean(COSMETIC_BADGES[id]))
        : [],
      equippedBadgeId: safeBadge,
      elementalPower: safePower,
      isPowerLocked: Boolean(safePower && profile.isPowerLocked),
      dailyRerollsUsed: profile.dailyRerollsUsed ?? 0,
    };

    if (!normalized.isLoggedIn || normalized.role === 'guest') {
      return normalized;
    }

    const todayKey = getTodayDateKey();
    const needsNewChallenges =
      normalized.dailyChallengesDate !== todayKey ||
      !Array.isArray(normalized.dailyChallenges) ||
      normalized.dailyChallenges.length === 0;

    if (needsNewChallenges) {
      const generated = generateDailyChallenges(todayKey, normalized.unlockedBadges || []);
      normalized.dailyChallengesDate = todayKey;
      normalized.dailyChallenges = generated;
      normalized.dailyRerollsUsed = 0;
      if (flagNewBatch) {
        this.recentDailyLoginBatch = generated;
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // ignore
      }
    }
    return normalized;
  }

  public getSavedAccounts(): UserProfile[] {
    try {
      const stored = localStorage.getItem(ACCOUNTS_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // ignore
    }
    return [];
  }

  private saveAccountToList(profile: UserProfile) {
    if (!profile.isLoggedIn || profile.role === 'guest') return;
    try {
      const list = this.getSavedAccounts();
      const existingIdx = list.findIndex((a) => a.id === profile.id || a.username.toLowerCase() === profile.username.toLowerCase());
      if (existingIdx >= 0) {
        list[existingIdx] = profile;
      } else {
        list.push(profile);
      }
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
    } catch {
      // ignore
    }
  }

  public saveProfile(profile: UserProfile, skipCloudSync: boolean = false) {
    this.currentProfile = profile;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
    this.saveAccountToList(profile);
    this.notify(skipCloudSync);
  }

  public applyCloudProfile(cloudProfile: UserProfile): UserProfile {
    const normalized = this.ensureDailyChallengesForProfile(
      { ...cloudProfile, isLoggedIn: true },
      false
    );
    this.saveProfile(normalized, true);
    return normalized;
  }

  public getProfile(): UserProfile {
    return { ...this.currentProfile };
  }

  public isOwner(): boolean {
    return this.currentProfile.role === 'owner';
  }

  public isAdmin(): boolean {
    return this.currentProfile.role === 'owner' || this.currentProfile.role === 'admin';
  }

  public setRole(role: UserRole) {
    const updated: UserProfile = {
      ...this.currentProfile,
      role,
      title:
        role === 'owner'
          ? 'Game Creator & Owner 👑'
          : role === 'admin'
          ? 'Arena Admin ⚡'
          : 'Competitive Rival',
    };
    this.saveProfile(updated);
  }

  public getUnlockedRankIndex(profile: UserProfile = this.currentProfile): number {
    if (profile.role === 'owner' || profile.role === 'admin') {
      return POWER_RANK_ORDER.length - 1;
    }
    const fromLevel = Math.max(0, (profile.level || 1) - 1);
    const fromSaved = Math.max(0, profile.unlockedRankIndex ?? 0);
    const fromRankPoints = Math.floor((profile.rankPoints || 0) / RANK_POINTS_PER_TIER);
    return Math.min(POWER_RANK_ORDER.length - 1, Math.max(fromSaved, fromLevel, fromRankPoints));
  }

  public isRankUnlocked(rankIndex: number, profile: UserProfile = this.currentProfile): boolean {
    if (profile.role === 'owner' || profile.role === 'admin') return true;
    return rankIndex <= this.getUnlockedRankIndex(profile);
  }

  public getRecentRankUnlock(): RankUnlockNotification | null {
    return this.recentRankUnlock;
  }

  public clearRecentRankUnlock() {
    this.recentRankUnlock = null;
  }

  public canChangeElement(): boolean {
    if (this.isAdmin()) return true;
    return !this.currentProfile.isPowerLocked;
  }

  public setPermanentElement(
    element: ElementType,
    forceAdmin: boolean = false
  ): { success: boolean; message: string } {
    const def = ELEMENTAL_POWERS[element];
    if (!def) {
      return { success: false, message: '⚠️ Unknown power class.' };
    }

    const bypass = this.isAdmin() || (forceAdmin && this.isAdmin());

    if (!bypass) {
      if (this.currentProfile.isPowerLocked && this.currentProfile.elementalPower) {
        const boundDef = ELEMENTAL_POWERS[this.currentProfile.elementalPower];
        return {
          success: false,
          message: `🔒 Power Class [${boundDef?.rank || '?'}-Class · ${boundDef?.name || this.currentProfile.elementalPower}] is permanently bound and cannot be changed!`,
        };
      }
      if (!this.isRankUnlocked(def.rankIndex)) {
        return {
          success: false,
          message: `🔒 ${def.rank}-Class (${def.name}) is locked! Finish Level ${def.unlockLevel - 1} to unlock.`,
        };
      }
    }

    const updated: UserProfile = {
      ...this.currentProfile,
      elementalPower: element,
      unlockedRankIndex: this.getUnlockedRankIndex(this.currentProfile),
      isPowerLocked: bypass ? false : true,
    };
    this.saveProfile(updated);
    return {
      success: true,
      message: bypass
        ? `👑 Power equipped: [${def.rank}-CLASS] ${def.name}!`
        : `🔒 Permanently Bound [${def.rank}-CLASS] ${def.name}! Cannot be changed.`,
    };
  }

  private isSessionUnlocked: boolean = false;

  public getServerPassword(): string {
    try {
      const stored = localStorage.getItem(SERVER_PASS_KEY);
      if (stored && stored !== '1234' && stored !== '2013') return stored;
      if (stored === '1234' || stored === '2013') {
        localStorage.removeItem(SERVER_PASS_KEY);
      }
    } catch {
      // ignore
    }
    return DEFAULT_SERVER_PASSWORD;
  }

  public setServerPassword(newPass: string) {
    const clean = newPass.trim();
    if (!clean) return;
    try {
      localStorage.setItem(SERVER_PASS_KEY, clean);
    } catch {
      // ignore
    }
  }

  public isAccessUnlocked(): boolean {
    if (this.isOwner()) return true;
    if (this.isSessionUnlocked) return true;

    try {
      const unlocked = sessionStorage.getItem(SERVER_UNLOCKED_KEY);
      if (unlocked === 'true') {
        this.isSessionUnlocked = true;
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  }

  public verifyServerPassword(input: string): boolean {
    const clean = input.trim();
    const currentPass = this.getServerPassword();

    // Check against secret Master Password, Master PIN 2013, Owner PIN 7777, or custom pass
    if (
      clean === MASTER_PASSWORD ||
      clean === MASTER_PIN ||
      clean === OWNER_PIN ||
      clean === currentPass ||
      clean.toLowerCase() === currentPass.toLowerCase()
    ) {
      this.isSessionUnlocked = true;
      try {
        sessionStorage.setItem(SERVER_UNLOCKED_KEY, 'true');
      } catch {
        // ignore
      }
      return true;
    }
    return false;
  }

  public lockAccess() {
    this.isSessionUnlocked = false;
    try {
      sessionStorage.removeItem(SERVER_UNLOCKED_KEY);
      localStorage.removeItem(SERVER_UNLOCKED_KEY);
    } catch {
      // ignore
    }
  }

  // Player custom name change (instant selection)
  public setPlayerName(newName: string) {
    const clean = newName.trim();
    if (!clean) return;
    const updated: UserProfile = {
      ...this.currentProfile,
      username: clean,
    };
    this.saveProfile(updated);
  }

  // Save avatar color & headgear choices directly with the active profile
  public updateAvatar(avatarColor: string, headgear: HeadgearType) {
    if (
      this.currentProfile.avatarColor === avatarColor &&
      (this.currentProfile.headgear || 'none') === headgear
    ) {
      return;
    }
    const updated: UserProfile = {
      ...this.currentProfile,
      avatarColor,
      headgear,
    };
    this.saveProfile(updated);
  }

  // Create / Register new player account
  public createAccount(
    username: string,
    title: string = 'Competitive Rival',
    avatarColor: string = '#2563eb'
  ): UserProfile {
    const cleanName = username.trim() || 'BloxRival_' + Math.floor(Math.random() * 1000);
    const baseProfile: UserProfile = {
      id: 'acc_' + Date.now(),
      username: cleanName,
      role: 'player',
      avatarColor,
      level: 1,
      xp: 150,
      wins: 0,
      kills: 0,
      studs: 250, // Starting studs bonus
      isLoggedIn: true,
      title,
      unlockedRankIndex: 0,
      isPowerLocked: false,
      rankPoints: 0,
      unlockedBadges: [],
      equippedBadgeId: null,
    };
    const profile = this.ensureDailyChallengesForProfile(baseProfile, true);
    this.saveProfile(profile);
    return profile;
  }

  public loginAsOwner(pin: string): { success: boolean; message: string } {
    if (pin.trim() === OWNER_PIN || pin.trim().toLowerCase() === 'admin') {
      const savedOwner = this.getSavedAccounts().find(
        (a) => a.role === 'owner' || a.id === DEFAULT_OWNER.id
      );
      const baseOwner: UserProfile = savedOwner
        ? { ...DEFAULT_OWNER, ...savedOwner, role: 'owner', isLoggedIn: true }
        : { ...DEFAULT_OWNER, isLoggedIn: true };
      const ownerProfile = this.ensureDailyChallengesForProfile(baseOwner, true);
      this.saveProfile(ownerProfile);
      return { success: true, message: 'Welcome back, Owner! Admin panel & Daily Challenges unlocked.' };
    }
    return { success: false, message: 'Invalid Owner PIN. Access denied.' };
  }

  public loginAsPlayer(username: string, avatarColor: string = '#2563eb'): UserProfile {
    const cleanName = username.trim() || 'BloxRival';
    // Check if account already saved
    const saved = this.getSavedAccounts().find(
      (a) => a.username.toLowerCase() === cleanName.toLowerCase()
    );
    if (saved) {
      const refreshed = this.ensureDailyChallengesForProfile({ ...saved, isLoggedIn: true }, true);
      this.saveProfile(refreshed);
      return refreshed;
    }

    const baseProfile: UserProfile = {
      id: 'user_' + Date.now(),
      username: cleanName,
      role: 'player',
      avatarColor,
      level: 1,
      xp: 120,
      wins: 0,
      kills: 0,
      studs: 300,
      isLoggedIn: true,
      title: 'Competitive Rival',
      unlockedRankIndex: 0,
      isPowerLocked: false,
      rankPoints: 0,
      unlockedBadges: [],
      equippedBadgeId: null,
    };
    const profile = this.ensureDailyChallengesForProfile(baseProfile, true);
    this.saveProfile(profile);
    return profile;
  }

  public switchAccount(account: UserProfile) {
    const refreshed = this.ensureDailyChallengesForProfile({ ...account, isLoggedIn: true }, true);
    this.saveProfile(refreshed);
  }

  public loginAsGuest(): UserProfile {
    const profile: UserProfile = {
      ...DEFAULT_GUEST,
      isLoggedIn: false,
    };
    this.recentDailyLoginBatch = null;
    this.saveProfile(profile);
    return profile;
  }

  public logout() {
    this.recentDailyLoginBatch = null;
    this.saveProfile({ ...DEFAULT_GUEST });
  }

  public getRecentDailyLoginBatch(): DailyChallenge[] | null {
    return this.recentDailyLoginBatch;
  }

  public clearRecentDailyLoginBatch() {
    this.recentDailyLoginBatch = null;
  }

  public getEquippedBadge(profile: UserProfile = this.currentProfile): CosmeticBadge | null {
    if (!profile.equippedBadgeId) return null;
    return COSMETIC_BADGES[profile.equippedBadgeId] || null;
  }

  public equipCosmeticBadge(badgeId: CosmeticBadgeId | null) {
    if (badgeId !== null) {
      const owned = this.currentProfile.unlockedBadges || [];
      if (!owned.includes(badgeId) && !this.isAdmin()) return;
    }
    this.saveProfile({
      ...this.currentProfile,
      equippedBadgeId: badgeId,
    });
  }

  public recordChallengeProgress(type: DailyChallengeType, amount: number = 1): DailyChallenge[] {
    if (!this.currentProfile.isLoggedIn || amount <= 0) return [];
    const profile = this.ensureDailyChallengesForProfile(this.currentProfile, false);
    const list = profile.dailyChallenges || [];
    if (list.length === 0) return [];

    let changed = false;
    const newlyCompleted: DailyChallenge[] = [];

    const updatedList = list.map((ch) => {
      if (ch.type !== type || ch.completed) return ch;
      const nextCount = Math.min(ch.targetCount, ch.currentCount + amount);
      if (nextCount === ch.currentCount) return ch;
      changed = true;
      const nowCompleted = nextCount >= ch.targetCount;
      const updatedCh: DailyChallenge = {
        ...ch,
        currentCount: nextCount,
        completed: nowCompleted,
      };
      if (nowCompleted) {
        newlyCompleted.push(updatedCh);
      }
      return updatedCh;
    });

    if (changed) {
      this.saveProfile({
        ...profile,
        dailyChallenges: updatedList,
      });
    }
    return newlyCompleted;
  }

  public claimDailyChallenge(challengeId: string): DailyClaimResult {
    if (!this.currentProfile.isLoggedIn) {
      return {
        success: false,
        rankPointsGained: 0,
        studsGained: 0,
        message: 'Log in to claim Daily Challenge rewards.',
      };
    }

    const p = { ...this.currentProfile };
    const list = p.dailyChallenges || [];
    const target = list.find((c) => c.id === challengeId);
    if (!target) {
      return { success: false, rankPointsGained: 0, studsGained: 0, message: 'Challenge not found.' };
    }
    if (!target.completed) {
      return { success: false, rankPointsGained: 0, studsGained: 0, message: 'Challenge is not yet completed.' };
    }
    if (target.claimed) {
      return { success: false, rankPointsGained: 0, studsGained: 0, message: 'Reward already claimed.' };
    }

    const prevRankIdx = this.getUnlockedRankIndex(p);
    const ownedBadges = new Set<CosmeticBadgeId>(p.unlockedBadges || []);
    let unlockedBadge: CosmeticBadge | undefined;
    let bonusRankPoints = 0;

    if (target.rewardBadgeId) {
      if (!ownedBadges.has(target.rewardBadgeId)) {
        ownedBadges.add(target.rewardBadgeId);
        unlockedBadge = COSMETIC_BADGES[target.rewardBadgeId];
        if (!p.equippedBadgeId) {
          p.equippedBadgeId = target.rewardBadgeId;
        }
      } else {
        // Duplicate badge converts into +40 bonus Rank Points
        bonusRankPoints = 40;
      }
    }

    const totalRpGained = target.rewardRankPoints + bonusRankPoints;
    p.rankPoints = (p.rankPoints || 0) + totalRpGained;
    p.studs = (p.studs || 0) + target.rewardStuds;
    p.unlockedBadges = Array.from(ownedBadges);
    p.dailyChallenges = list.map((c) =>
      c.id === challengeId ? { ...c, claimed: true } : c
    );

    const nextRankIdx = this.getUnlockedRankIndex(p);
    p.unlockedRankIndex = nextRankIdx;

    let rankUnlock: RankUnlockNotification | null = null;
    if (!this.isAdmin() && nextRankIdx > prevRankIdx) {
      rankUnlock = {
        fromRank: POWER_RANK_ORDER[prevRankIdx],
        toRank: POWER_RANK_ORDER[nextRankIdx],
        toIndex: nextRankIdx,
        timestamp: Date.now(),
      };
      this.recentRankUnlock = rankUnlock;
    }

    this.saveProfile(p);
    return {
      success: true,
      rankPointsGained: totalRpGained,
      studsGained: target.rewardStuds,
      badgeUnlocked: unlockedBadge,
      rankUnlock,
      message: unlockedBadge
        ? `Claimed +${totalRpGained} RP, +${target.rewardStuds} Studs & Badge [${unlockedBadge.name}]!`
        : `Claimed +${totalRpGained} Rank Points & +${target.rewardStuds} Studs!`,
    };
  }

  public rerollDailyChallenge(challengeId: string): { success: boolean; message: string } {
    if (!this.currentProfile.isLoggedIn) {
      return { success: false, message: 'Log in to reroll Daily Challenges.' };
    }
    const maxRerolls = this.isAdmin() ? 99 : 1;
    const used = this.currentProfile.dailyRerollsUsed ?? 0;
    if (used >= maxRerolls) {
      return { success: false, message: 'Daily reroll already used today. Resets at midnight!' };
    }
    const list = this.currentProfile.dailyChallenges || [];
    const target = list.find((c) => c.id === challengeId);
    if (!target || target.completed || target.claimed) {
      return { success: false, message: 'Cannot reroll a completed or claimed challenge.' };
    }

    const updatedList = rerollSingleDailyChallenge(
      list,
      challengeId,
      this.currentProfile.unlockedBadges || []
    );
    this.saveProfile({
      ...this.currentProfile,
      dailyChallenges: updatedList,
      dailyRerollsUsed: used + 1,
    });
    return { success: true, message: 'New random Daily Challenge rolled!' };
  }

  public recordWin(): RankUnlockNotification | null {
    const p = { ...this.currentProfile };
    const prevRankIdx = this.getUnlockedRankIndex(p);
    p.wins += 1;
    p.xp += 250;
    p.studs += 100;
    while (p.xp >= p.level * 300) {
      p.level += 1;
    }
    const maxIdx = POWER_RANK_ORDER.length - 1;
    const nextRankIdx = this.isAdmin()
      ? maxIdx
      : Math.min(maxIdx, Math.max(prevRankIdx + 1, (p.level || 1) - 1));
    p.unlockedRankIndex = nextRankIdx;

    let unlockedNotif: RankUnlockNotification | null = null;
    if (!this.isAdmin() && nextRankIdx > prevRankIdx) {
      unlockedNotif = {
        fromRank: POWER_RANK_ORDER[prevRankIdx],
        toRank: POWER_RANK_ORDER[nextRankIdx],
        toIndex: nextRankIdx,
        timestamp: Date.now(),
      };
      this.recentRankUnlock = unlockedNotif;
    }

    this.saveProfile(p);
    return unlockedNotif;
  }

  public recordKill(): RankUnlockNotification | null {
    const p = { ...this.currentProfile };
    const prevRankIdx = this.getUnlockedRankIndex(p);
    p.kills += 1;
    p.xp += 35;
    p.studs += 15;
    while (p.xp >= p.level * 300) {
      p.level += 1;
    }
    const maxIdx = POWER_RANK_ORDER.length - 1;
    const nextRankIdx = this.isAdmin()
      ? maxIdx
      : Math.min(maxIdx, Math.max(prevRankIdx, (p.level || 1) - 1));
    p.unlockedRankIndex = nextRankIdx;

    let unlockedNotif: RankUnlockNotification | null = null;
    if (!this.isAdmin() && nextRankIdx > prevRankIdx) {
      unlockedNotif = {
        fromRank: POWER_RANK_ORDER[prevRankIdx],
        toRank: POWER_RANK_ORDER[nextRankIdx],
        toIndex: nextRankIdx,
        timestamp: Date.now(),
      };
      this.recentRankUnlock = unlockedNotif;
    }

    this.saveProfile(p);
    return unlockedNotif;
  }

  public subscribe(cb: (profile: UserProfile, skipCloudSync?: boolean) => void): () => void {
    this.listeners.push(cb);
    cb(this.currentProfile, true);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== cb);
    };
  }

  private notify(skipCloudSync: boolean = false) {
    this.listeners.forEach((cb) => cb(this.currentProfile, skipCloudSync));
  }
}

export const authManager = new AuthManager();
