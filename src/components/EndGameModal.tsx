/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Trophy, Skull, RotateCcw, Home, Sparkles, Lock, Zap, Target } from 'lucide-react';
import { authManager, RankUnlockNotification, UserProfile } from '../game/auth';
import { ELEMENTAL_POWERS, POWER_RANK_META, POWER_RANK_ORDER } from '../game/elements';
import { CosmeticBadgeChip } from './CosmeticBadgeChip';

interface EndGameModalProps {
  isVictory: boolean;
  playerScore: number;
  rivalScore: number;
  userProfile?: UserProfile;
  recentRankUnlock?: RankUnlockNotification | null;
  onPlayAgain: () => void;
  onReturnToTitle: () => void;
  onOpenDailyChallenges?: () => void;
}

export const EndGameModal: React.FC<EndGameModalProps> = ({
  isVictory,
  playerScore,
  rivalScore,
  userProfile,
  recentRankUnlock,
  onPlayAgain,
  onReturnToTitle,
  onOpenDailyChallenges,
}) => {
  const unlockedIdx = userProfile ? authManager.getUnlockedRankIndex(userProfile) : 0;
  const currentRank = POWER_RANK_ORDER[unlockedIdx] || 'F';
  const currentMeta = POWER_RANK_META[currentRank];
  const boundDef = userProfile?.elementalPower
    ? ELEMENTAL_POWERS[userProfile.elementalPower]
    : null;
  const unlockedNewRankMeta = recentRankUnlock
    ? POWER_RANK_META[recentRankUnlock.toRank]
    : null;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 select-none">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 sm:p-10 max-w-md w-full shadow-2xl flex flex-col items-center gap-5 text-center">
        {/* Victory or Defeat Icon */}
        <div
          className={`w-20 h-20 rounded-2xl flex items-center justify-center shadow-lg ${
            isVictory
              ? 'bg-amber-500/20 border-2 border-amber-400 text-amber-400 shadow-amber-500/20'
              : 'bg-rose-500/20 border-2 border-rose-400 text-rose-400 shadow-rose-500/20'
          }`}
        >
          {isVictory ? <Trophy className="w-10 h-10" /> : <Skull className="w-10 h-10" />}
        </div>

        {/* Title */}
        <div>
          <h2
            className={`text-3xl font-black font-mono tracking-wider ${
              isVictory ? 'text-amber-400' : 'text-rose-400'
            }`}
          >
            {isVictory ? 'LEVEL COMPLETE!' : 'ELIMINATED!'}
          </h2>
          <p className="text-xs text-slate-400 mt-1 font-mono">
            {isVictory
              ? 'You finished the arena level and outplayed your rival!'
              : 'The rival got the better of this round. Ready for a rematch?'}
          </p>
        </div>

        {/* Match Scoreboard */}
        <div className="flex items-center justify-around w-full bg-slate-950/70 border border-slate-800 rounded-2xl p-4">
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">Your Score</span>
            <span className="text-3xl font-mono font-black text-cyan-400 tabular-nums">
              {playerScore}
            </span>
          </div>

          <span className="text-slate-600 font-mono font-bold text-xl">VS</span>

          <div className="flex flex-col items-center">
            <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">Rival Score</span>
            <span className="text-3xl font-mono font-black text-rose-400 tabular-nums">
              {rivalScore}
            </span>
          </div>
        </div>

        {/* New Power Rank Tier Unlocked Celebration */}
        {unlockedNewRankMeta && recentRankUnlock && (
          <div className="w-full bg-gradient-to-r from-amber-950/85 via-purple-950/80 to-cyan-950/85 border-2 border-amber-400 rounded-2xl p-3 flex flex-col items-center gap-1 shadow-[0_0_25px_rgba(251,191,36,0.3)] animate-pulse">
            <span className="text-[10px] font-mono font-black uppercase tracking-widest text-amber-300 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              NEW POWER TIER UNLOCKED!
            </span>
            <span className="text-sm font-mono font-black text-white">
              {recentRankUnlock.fromRank}-Class → {unlockedNewRankMeta.label} (+{unlockedNewRankMeta.masteryBonusPct}% Power DMG)
            </span>
          </div>
        )}

        {/* Profile Progression Summary */}
        {userProfile && (
          <div className="w-full bg-slate-950/80 border border-cyan-500/30 rounded-xl px-4 py-3 flex flex-col gap-2 text-xs font-mono">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                {isVictory ? '+250 XP · +100 Studs' : `+${playerScore * 35} XP`}
              </span>
              <span className="text-slate-300">
                Lv.{userProfile.level} · <strong className="text-emerald-400">{userProfile.wins}W</strong> / <strong className="text-rose-400">{userProfile.kills}K</strong>
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px]">
              <span className="text-slate-400">Unlocked Rank:</span>
              <span
                className={`px-2 py-0.5 rounded font-black border ${currentMeta.badgeBg} ${currentMeta.badgeBorder}`}
              >
                {currentMeta.label}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Rank Points &amp; Badge:</span>
              <div className="flex items-center gap-2">
                <span className="text-amber-300 font-black tabular-nums">{userProfile.rankPoints || 0} RP</span>
                {userProfile.equippedBadgeId && (
                  <CosmeticBadgeChip badgeId={userProfile.equippedBadgeId} size="xs" />
                )}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Power Class:</span>
              {userProfile.isPowerLocked && boundDef ? (
                <span className="flex items-center gap-1 text-amber-300 font-bold">
                  <Lock className="w-3 h-3" />
                  {boundDef.emoji} {boundDef.name} ({boundDef.rank})
                </span>
              ) : (
                <span className="text-emerald-300 font-bold">Unbound (Press [G] in arena to claim)</span>
              )}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-2.5 w-full">
          {onOpenDailyChallenges && (() => {
            const claimable = (userProfile?.dailyChallenges || []).filter((c) => c.completed && !c.claimed).length;
            return (
              <button
                onClick={onOpenDailyChallenges}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl font-mono font-black uppercase tracking-wider text-xs border transition-colors cursor-pointer ${
                  claimable > 0
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400 text-emerald-200'
                    : 'bg-slate-950 hover:bg-slate-800 border-amber-500/50 text-amber-300'
                }`}
              >
                <Target className="w-4 h-4 text-amber-400" />
                <span>
                  {claimable > 0
                    ? `🎁 Claim ${claimable} Daily Reward${claimable > 1 ? 's' : ''}!`
                    : 'Daily Challenges & Badges'}
                </span>
              </button>
            );
          })()}

          <button
            onClick={onPlayAgain}
            className={`flex items-center justify-center gap-2 py-3.5 rounded-xl font-black text-slate-950 uppercase tracking-wider text-sm transition-all cursor-pointer shadow-lg ${
              isVictory
                ? 'bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 shadow-amber-500/20'
                : 'bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 shadow-cyan-500/20'
            }`}
          >
            <RotateCcw className="w-4 h-4 fill-slate-950" /> Play Next Level
          </button>

          <button
            onClick={onReturnToTitle}
            className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold py-3 rounded-xl transition-colors cursor-pointer text-sm"
          >
            <Home className="w-4 h-4" /> Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
