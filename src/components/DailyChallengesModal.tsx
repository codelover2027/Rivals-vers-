/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ALL_COSMETIC_BADGE_IDS,
  COSMETIC_BADGES,
  CosmeticBadgeId,
  RANK_POINTS_PER_TIER,
  getTimeUntilDailyReset,
  getTodayDateKey,
} from '../game/dailyChallenges';
import { authManager, DailyClaimResult, UserProfile } from '../game/auth';
import { POWER_RANK_META, POWER_RANK_ORDER } from '../game/elements';
import { soundManager } from '../game/audio';
import { CosmeticBadgeChip } from './CosmeticBadgeChip';
import {
  Award,
  Check,
  Clock,
  LogIn,
  RotateCcw,
  Shield,
  Sparkles,
  Target,
  Trophy,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';

interface DailyChallengesModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile: UserProfile;
  onOpenLogin: (tab?: 'login' | 'create' | 'owner') => void;
}

export const DailyChallengesModal: React.FC<DailyChallengesModalProps> = ({
  isOpen,
  onClose,
  userProfile,
  onOpenLogin,
}) => {
  const [activeTab, setActiveTab] = useState<'tasks' | 'badges'>('tasks');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!isOpen) return null;

  const isLoggedIn = Boolean(userProfile.isLoggedIn && userProfile.role !== 'guest');
  const challenges = userProfile.dailyChallenges || [];
  const unlockedBadges = userProfile.unlockedBadges || [];
  const equippedBadgeId = userProfile.equippedBadgeId || null;
  const rankPoints = userProfile.rankPoints || 0;

  const unlockedRankIdx = authManager.getUnlockedRankIndex(userProfile);
  const currentRank = POWER_RANK_ORDER[unlockedRankIdx] || 'F';
  const currentRankMeta = POWER_RANK_META[currentRank];
  const nextRankIdx = Math.min(POWER_RANK_ORDER.length - 1, unlockedRankIdx + 1);
  const nextRank = POWER_RANK_ORDER[nextRankIdx];
  const rpIntoTier = rankPoints % RANK_POINTS_PER_TIER;
  const isMaxRank = unlockedRankIdx >= POWER_RANK_ORDER.length - 1;
  const tierProgressPct = isMaxRank
    ? 100
    : Math.min(100, Math.round((rpIntoTier / RANK_POINTS_PER_TIER) * 100));

  const isAdmin = userProfile.role === 'admin' || userProfile.role === 'owner';
  const rerollsLeft = isAdmin ? 99 : Math.max(0, 1 - (userProfile.dailyRerollsUsed ?? 0));
  const claimableCount = challenges.filter((c) => c.completed && !c.claimed).length;
  const completedCount = challenges.filter((c) => c.completed).length;

  const handleClaim = (challengeId: string) => {
    const res: DailyClaimResult = authManager.claimDailyChallenge(challengeId);
    if (res.success) {
      soundManager.playLevelUp();
      setFeedback({ type: 'success', text: res.message });
    } else {
      soundManager.playError();
      setFeedback({ type: 'error', text: res.message });
    }
  };

  const handleReroll = (challengeId: string) => {
    const res = authManager.rerollDailyChallenge(challengeId);
    if (res.success) {
      soundManager.playButtonClick();
      setFeedback({ type: 'success', text: res.message });
    } else {
      soundManager.playError();
      setFeedback({ type: 'error', text: res.message });
    }
  };

  const handleEquipBadge = (badgeId: CosmeticBadgeId) => {
    soundManager.playButtonClick();
    if (equippedBadgeId === badgeId) {
      authManager.equipCosmeticBadge(null);
      setFeedback({ type: 'success', text: 'Cosmetic badge unequipped.' });
    } else {
      authManager.equipCosmeticBadge(badgeId);
      const badge = COSMETIC_BADGES[badgeId];
      setFeedback({ type: 'success', text: `Equipped [${badge.name}] badge!` });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 select-none">
      <div className="relative w-full max-w-3xl bg-slate-950 border-2 border-amber-500/50 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-amber-300">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black font-mono text-white tracking-wider uppercase">
                  DAILY CHALLENGES
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[10px] font-mono text-cyan-300 font-bold flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Resets in {getTimeUntilDailyReset()}
                </span>
              </div>
              <p className="text-xs font-mono text-slate-400 mt-0.5">
                {getTodayDateKey()} · Complete login tasks for Rank Points &amp; Special Cosmetic Badges
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundManager.playButtonClick();
              onClose();
            }}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
            title="Close Daily Challenges"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Rank Points & Equipped Badge Banner */}
        <div className="px-5 sm:px-6 py-3.5 bg-slate-900/70 border-b border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center font-mono">
          {/* Rank Points Progress */}
          <div className="flex flex-col gap-1.5 bg-slate-950 border border-slate-800 rounded-2xl p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-bold flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                RANK POINTS
              </span>
              <span className="text-amber-300 font-black tabular-nums text-sm">
                {rankPoints} RP
              </span>
            </div>

            <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-cyan-400 transition-all duration-200"
                style={{ width: `${tierProgressPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px]">
              <span
                className={`px-1.5 py-0.5 rounded font-black border ${currentRankMeta.badgeBg} ${currentRankMeta.badgeBorder}`}
              >
                {currentRankMeta.label}
              </span>
              <span className="text-slate-400 tabular-nums">
                {isMaxRank
                  ? 'MAX TIER UNLOCKED'
                  : `${rpIntoTier} / ${RANK_POINTS_PER_TIER} RP → ${nextRank}-CLASS`}
              </span>
            </div>
          </div>

          {/* Equipped Cosmetic Badge */}
          <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-2xl p-3">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-cyan-400" />
                Equipped Cosmetic Badge
              </span>
              {equippedBadgeId ? (
                <CosmeticBadgeChip badgeId={equippedBadgeId} size="md" showRarity />
              ) : (
                <span className="text-xs text-slate-500 font-semibold">
                  None equipped · Complete challenges to unlock!
                </span>
              )}
            </div>
            <button
              onClick={() => setActiveTab(activeTab === 'tasks' ? 'badges' : 'tasks')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-[11px] font-bold cursor-pointer shrink-0"
            >
              {activeTab === 'tasks' ? `Badges (${unlockedBadges.length}/8)` : 'View Tasks'}
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="px-5 sm:px-6 pt-3 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('tasks')}
              className={`px-4 py-2 rounded-xl font-mono text-xs font-black uppercase transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'tasks'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Today&apos;s Tasks ({completedCount}/{challenges.length || 3})</span>
              {claimableCount > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-emerald-600 text-white text-[10px]">
                  {claimableCount} READY
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('badges')}
              className={`px-4 py-2 rounded-xl font-mono text-xs font-black uppercase transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'badges'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Cosmetic Badges ({unlockedBadges.length}/{ALL_COSMETIC_BADGE_IDS.length})</span>
            </button>
          </div>

          {isLoggedIn && activeTab === 'tasks' && (
            <span className="text-[11px] font-mono text-slate-400">
              Rerolls left today: <strong className="text-amber-300 tabular-nums">{isAdmin ? '∞' : rerollsLeft}</strong>
            </span>
          )}
        </div>

        {/* Feedback Toast */}
        {feedback && (
          <div
            className={`mx-5 sm:mx-6 mt-3 px-4 py-2 rounded-xl border text-xs font-mono font-bold flex items-center justify-between ${
              feedback.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200'
                : 'bg-rose-950/90 border-rose-500/60 text-rose-200'
            }`}
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {feedback.text}
            </span>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Body Content */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {!isLoggedIn && activeTab === 'tasks' ? (
            <div className="bg-slate-900 border-2 border-cyan-500/40 rounded-2xl p-6 text-center flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center text-cyan-300">
                <Shield className="w-7 h-7" />
              </div>
              <div className="max-w-md">
                <h3 className="text-lg font-black font-mono text-white">
                  LOG IN TO UNLOCK DAILY CHALLENGES
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-1.5 leading-relaxed">
                  Every time you log in on a new day, you receive 3 randomly generated arena challenges (headshots, wall building, slide strikes, eliminations, and more) that reward <strong className="text-amber-300">Rank Points</strong> and <strong className="text-cyan-300">Special Cosmetic Badges</strong>.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  onClick={() => {
                    onClose();
                    onOpenLogin('login');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 font-mono font-black text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Log In Now</span>
                </button>
                <button
                  onClick={() => {
                    onClose();
                    onOpenLogin('create');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono font-black text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Create Account</span>
                </button>
              </div>
            </div>
          ) : activeTab === 'tasks' ? (
            <div className="flex flex-col gap-3">
              {challenges.map((ch) => {
                const pct = Math.min(100, Math.round((ch.currentCount / Math.max(1, ch.targetCount)) * 100));
                const difficultyStyle =
                  ch.difficulty === 'Elite'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-400/60'
                    : ch.difficulty === 'Veteran'
                    ? 'bg-purple-500/20 text-purple-300 border-purple-400/60'
                    : 'bg-cyan-500/20 text-cyan-300 border-cyan-400/60';

                return (
                  <div
                    key={ch.id}
                    className={`rounded-2xl border-2 p-4 transition-colors flex flex-col gap-3 ${
                      ch.claimed
                        ? 'bg-slate-900/50 border-slate-800 opacity-75'
                        : ch.completed
                        ? 'bg-emerald-950/35 border-emerald-400/80 shadow-lg shadow-emerald-950/30'
                        : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-black uppercase border ${difficultyStyle}`}>
                            {ch.difficulty}
                          </span>
                          <h3 className="text-sm sm:text-base font-black font-mono text-white">
                            {ch.title}
                          </h3>
                        </div>
                        <p className="text-xs font-mono text-slate-300">
                          {ch.description}
                        </p>
                      </div>

                      <div className="text-right font-mono">
                        <span className="text-sm font-black text-white tabular-nums">
                          {ch.currentCount} / {ch.targetCount}
                        </span>
                        <span className="block text-[10px] text-slate-400 tabular-nums">{pct}%</span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="h-2.5 w-full bg-slate-950 border border-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${
                          ch.completed
                            ? 'bg-gradient-to-r from-emerald-400 to-teal-400'
                            : 'bg-gradient-to-r from-cyan-500 to-amber-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {/* Rewards & Action Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-300 font-black">
                          +{ch.rewardRankPoints} Rank Points
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-amber-200 font-bold">
                          +{ch.rewardStuds} Studs
                        </span>
                        {ch.rewardBadgeId && (
                          <div className="flex items-center gap-1">
                            <span className="text-slate-400 text-[10px]">+ Badge:</span>
                            <CosmeticBadgeChip badgeId={ch.rewardBadgeId} size="sm" />
                          </div>
                        )}
                      </div>

                      <div>
                        {ch.claimed ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 text-emerald-400 font-mono text-xs font-black">
                            <Check className="w-3.5 h-3.5" /> CLAIMED
                          </span>
                        ) : ch.completed ? (
                          <button
                            onClick={() => handleClaim(ch.id)}
                            className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-110 text-slate-950 font-mono font-black text-xs uppercase tracking-wider cursor-pointer shadow-md"
                          >
                            🎁 Claim Reward
                          </button>
                        ) : (
                          <button
                            onClick={() => handleReroll(ch.id)}
                            disabled={rerollsLeft <= 0}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono text-xs font-bold transition-colors ${
                              rerollsLeft > 0
                                ? 'bg-slate-950 hover:bg-slate-800 border-slate-700 hover:border-amber-400 text-slate-300 hover:text-amber-300 cursor-pointer'
                                : 'bg-slate-950/60 border-slate-800 text-slate-600 cursor-not-allowed'
                            }`}
                            title="Replace this task with another random daily challenge"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reroll</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Cosmetic Badges Locker */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ALL_COSMETIC_BADGE_IDS.map((badgeId) => {
                const badge = COSMETIC_BADGES[badgeId];
                const isUnlocked = unlockedBadges.includes(badgeId) || isAdmin;
                const isEquipped = equippedBadgeId === badgeId;

                return (
                  <div
                    key={badgeId}
                    className={`rounded-2xl border-2 p-3.5 flex flex-col justify-between gap-3 font-mono ${
                      isEquipped
                        ? 'bg-cyan-950/35 border-cyan-400'
                        : isUnlocked
                        ? 'bg-slate-900 border-slate-700'
                        : 'bg-slate-950 border-slate-800/80 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col gap-1.5">
                        <CosmeticBadgeChip
                          badgeId={badgeId}
                          size="md"
                          showRarity
                          locked={!isUnlocked}
                        />
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          {badge.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px]">
                      <span className={isUnlocked ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                        {isUnlocked ? '✓ Unlocked' : '🔒 Earned via Daily Challenges'}
                      </span>
                      {isUnlocked && (
                        <button
                          onClick={() => handleEquipBadge(badgeId)}
                          className={`px-3 py-1 rounded-lg font-black text-[11px] uppercase cursor-pointer transition-colors ${
                            isEquipped
                              ? 'bg-amber-500/20 border border-amber-400/60 text-amber-200 hover:bg-amber-500/30'
                              : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                          }`}
                        >
                          {isEquipped ? 'Unequip' : 'Equip'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
