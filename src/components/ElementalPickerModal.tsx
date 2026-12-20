/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ElementType,
  ELEMENTAL_POWERS,
  POWER_RANK_ORDER,
  POWER_RANK_META,
  getSortedPowersByRank,
} from '../game/elements';
import { authManager, UserProfile } from '../game/auth';
import { soundManager } from '../game/audio';

interface ElementalPickerModalProps {
  currentElement: ElementType;
  userProfile: UserProfile;
  onSelectElement: (element: ElementType) => void;
  onClose: () => void;
}

export const ElementalPickerModal: React.FC<ElementalPickerModalProps> = ({
  currentElement,
  userProfile,
  onSelectElement,
  onClose,
}) => {
  const isAdminOrOwner = userProfile.role === 'admin' || userProfile.role === 'owner';
  const unlockedRankIndex = authManager.getUnlockedRankIndex(userProfile);
  const isPowerLocked = !isAdminOrOwner && Boolean(userProfile.isPowerLocked);
  const boundElement = userProfile.elementalPower;
  const activeRankMeta = POWER_RANK_META[POWER_RANK_ORDER[unlockedRankIndex] || 'F'];

  const [pendingConfirmElem, setPendingConfirmElem] = useState<ElementType | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; isError: boolean } | null>(null);

  const elementsList = getSortedPowersByRank();

  const handleConfirmBind = (elem: ElementType) => {
    const res = authManager.setPermanentElement(elem, isAdminOrOwner);
    if (res.success) {
      soundManager.playPowerUp();
      setFeedbackMsg({ text: res.message, isError: false });
      setPendingConfirmElem(null);
      onSelectElement(elem);
    } else {
      soundManager.playError();
      setFeedbackMsg({ text: res.message, isError: true });
      setPendingConfirmElem(null);
    }
  };

  const handleCardAction = (elem: ElementType) => {
    const def = ELEMENTAL_POWERS[elem];
    if (isAdminOrOwner) {
      handleConfirmBind(elem);
      return;
    }

    if (isPowerLocked) {
      soundManager.playError();
      const boundDef =
        (boundElement ? ELEMENTAL_POWERS[boundElement] : undefined) ||
        ELEMENTAL_POWERS[currentElement] ||
        ELEMENTAL_POWERS.earth;
      setFeedbackMsg({
        text: `🔒 Your Power Class (${boundDef.rank}-Class · ${boundDef.name}) is permanently bound and cannot be changed!`,
        isError: true,
      });
      return;
    }

    if (def.rankIndex > unlockedRankIndex) {
      soundManager.playError();
      setFeedbackMsg({
        text: `🔒 ${def.rank}-Class (${def.name}) is locked! Finish Level ${def.unlockLevel - 1} (or reach Level ${def.unlockLevel}) to unlock.`,
        isError: true,
      });
      return;
    }

    // Two-step confirmation for permanent binding
    soundManager.playButtonClick();
    setFeedbackMsg(null);
    setPendingConfirmElem(elem);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl bg-zinc-950/95 border-2 border-amber-500/40 rounded-2xl shadow-[0_0_50px_rgba(245,158,11,0.25)] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 via-purple-600 to-rose-600 flex items-center justify-center text-xl shadow-lg">
              ⚡
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-black tracking-wider text-white uppercase">
                  Power Class Awakening (F → SSS)
                </h2>
                {isAdminOrOwner ? (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/50">
                    👑 Admin / Owner · All Ranks Unlocked
                  </span>
                ) : isPowerLocked ? (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase bg-rose-500/20 text-rose-300 border border-rose-500/50">
                    🔒 Class Permanently Bound
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/50">
                    ✨ Unlocked Up To {activeRankMeta.label} (+{activeRankMeta.masteryBonusPct}% DMG)
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">
                Finish arena levels to unlock higher ranks from F-Class to SSS-Class. Warning: once you bind a Power Class, it is permanent!
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundManager.playButtonClick();
              onClose();
            }}
            className="w-9 h-9 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center font-bold transition-all border border-zinc-700 cursor-pointer"
            title="Close [ESC]"
          >
            ✕
          </button>
        </div>

        {/* F → SSS Rank Progression Ladder */}
        <div className="px-6 py-2.5 bg-zinc-900/95 border-b border-zinc-800 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {POWER_RANK_ORDER.map((rank, idx) => {
                const meta = POWER_RANK_META[rank];
                const isUnlocked = isAdminOrOwner || idx <= unlockedRankIndex;
                const isHighest = !isAdminOrOwner && idx === unlockedRankIndex;
                return (
                  <span
                    key={rank}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-black border transition-all ${
                      isUnlocked
                        ? `${meta.badgeBg} ${meta.badgeBorder} ${isHighest ? 'ring-1 ring-white/60 scale-105' : ''}`
                        : 'bg-zinc-950 border-zinc-800 text-zinc-600'
                    }`}
                    title={
                      isUnlocked
                        ? `${meta.label} Unlocked (+${meta.masteryBonusPct}% Mastery DMG)`
                        : `Finish Level ${meta.unlockLevel - 1} to unlock ${meta.label}`
                    }
                  >
                    {isUnlocked ? '✓' : '🔒'} {rank}
                  </span>
                );
              })}
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              Lv.{userProfile.level} · {userProfile.wins} Wins · Mastery Bonus:{' '}
              <strong className="text-amber-300">+{activeRankMeta.masteryBonusPct}% DMG</strong>
            </span>
          </div>

          {feedbackMsg && (
            <div
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border ${
                feedbackMsg.isError
                  ? 'bg-rose-950/70 border-rose-500/60 text-rose-200'
                  : 'bg-emerald-950/70 border-emerald-500/60 text-emerald-200'
              }`}
            >
              {feedbackMsg.text}
            </div>
          )}

          {/* Two-step Permanent Bind Confirmation Banner */}
          {pendingConfirmElem && (
            <div className="px-4 py-2.5 rounded-xl bg-amber-950/85 border-2 border-amber-400 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-150">
              <div className="text-xs font-mono text-amber-100">
                <strong className="text-amber-300">⚠️ PERMANENT POWER BIND:</strong> Claiming{' '}
                <strong>
                  [{ELEMENTAL_POWERS[pendingConfirmElem].rank}-CLASS] {ELEMENTAL_POWERS[pendingConfirmElem].name}
                </strong>{' '}
                locks your profile to this Power Class forever! Or wait until you finish higher levels to claim A–SSS Class.
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleConfirmBind(pendingConfirmElem)}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-xs uppercase cursor-pointer shadow"
                >
                  🔒 Confirm Permanent Bind
                </button>
                <button
                  onClick={() => setPendingConfirmElem(null)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs cursor-pointer"
                >
                  Wait &amp; Keep Training
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Elements Grid (Sorted F → SSS) */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {elementsList.map((el) => {
            const rankMeta = POWER_RANK_META[el.rank];
            const isRankUnlocked = isAdminOrOwner || el.rankIndex <= unlockedRankIndex;
            const isBoundToThis = isPowerLocked && boundElement === el.id;
            const isBlockedByPermanentLock = isPowerLocked && boundElement !== el.id;
            const isEquipped = isAdminOrOwner
              ? currentElement === el.id
              : isPowerLocked
              ? boundElement === el.id
              : currentElement === el.id;
            const isGojo = el.id === 'gojo';
            const isSukuna = el.id === 'sukuna';

            return (
              <div
                key={el.id}
                className={`relative flex flex-col justify-between rounded-xl p-4 transition-all duration-200 border-2 ${
                  !isRankUnlocked
                    ? 'bg-zinc-950/80 border-zinc-800/80 opacity-65'
                    : isEquipped
                    ? 'bg-zinc-900/95 border-amber-400 shadow-[0_0_22px_rgba(245,158,11,0.32)] ring-1 ring-amber-400'
                    : isGojo
                    ? 'bg-gradient-to-b from-sky-950/60 via-indigo-950/40 to-zinc-950/90 border-cyan-500/60 hover:border-cyan-300'
                    : isSukuna
                    ? 'bg-gradient-to-b from-red-950/60 via-rose-950/40 to-zinc-950/90 border-red-500/60 hover:border-red-400'
                    : 'bg-zinc-900/65 border-zinc-700/80 hover:border-zinc-500 hover:bg-zinc-900/90'
                }`}
              >
                {/* Element Header Badge */}
                <div>
                  <div className="flex items-center justify-between mb-2 gap-1">
                    <span className="text-3xl filter drop-shadow">{el.emoji}</span>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-black uppercase border ${rankMeta.badgeBg} ${rankMeta.badgeBorder}`}
                      >
                        {rankMeta.label}
                      </span>
                      {isBoundToThis ? (
                        <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-amber-500 text-zinc-950">
                          🔒 BOUND
                        </span>
                      ) : isEquipped ? (
                        <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-emerald-400 text-zinc-950">
                          {isAdminOrOwner ? 'ACTIVE' : 'PREVIEW'}
                        </span>
                      ) : !isRankUnlocked ? (
                        <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-zinc-800 text-zinc-400 border border-zinc-700">
                          🔒 Lv.{el.unlockLevel}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <h3
                    className="text-base font-black tracking-wide uppercase mb-1"
                    style={{ color: el.color }}
                  >
                    {el.name}
                  </h3>

                  <div className="text-[11px] font-bold text-zinc-200 mb-2">
                    ⚡ [F] {el.abilityName}
                  </div>

                  <p className="text-xs text-zinc-400 leading-relaxed mb-3">
                    {el.description}
                  </p>

                  {/* Domain Expansion Info Box */}
                  <div
                    className="rounded-lg p-2.5 mb-2.5 border"
                    style={{
                      backgroundColor: 'rgba(9, 9, 11, 0.85)',
                      borderColor: `${el.domainColor}55`,
                    }}
                  >
                    <div
                      className="text-[10px] font-black uppercase mb-0.5 flex items-center justify-between"
                      style={{ color: el.domainColor }}
                    >
                      <span>🌐 [X] Domain Expansion</span>
                      <span className="text-zinc-400">{el.domainCooldown}s</span>
                    </div>
                    <div className="text-[11px] font-bold text-white mb-0.5">
                      {el.domainName}
                    </div>
                    <div className="text-[10px] text-zinc-400 leading-snug">
                      {el.domainDescription}
                    </div>
                  </div>

                  <div className="bg-zinc-950/80 rounded-lg p-2.5 mb-3 border border-zinc-800/80">
                    <div className="text-[10px] font-black uppercase text-amber-400 mb-0.5">
                      Passive Perk
                    </div>
                    <div className="text-[11px] text-zinc-300 leading-snug">
                      {el.passive}
                    </div>
                  </div>

                  {/* Stats bars */}
                  <div className="space-y-1.5 mb-4 text-[11px]">
                    <div className="flex items-center justify-between text-zinc-400">
                      <span>Base Power</span>
                      <span className="font-bold text-amber-300">{el.damage} DMG</span>
                    </div>
                    <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, (el.damage / 280) * 100)}%`,
                          backgroundColor: el.color,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-zinc-400">
                      <span>Blast Radius / CD</span>
                      <span className="font-bold text-zinc-200">{el.blastRadius}m · {el.cooldownSeconds}s</span>
                    </div>
                  </div>
                </div>

                {/* Selection Action Button */}
                <button
                  disabled={
                    isAdminOrOwner
                      ? isEquipped
                      : !isRankUnlocked || isBlockedByPermanentLock || isBoundToThis
                  }
                  onClick={() => handleCardAction(el.id)}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                    isBoundToThis
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 cursor-default'
                      : isBlockedByPermanentLock
                      ? 'bg-zinc-900 text-zinc-500 border border-zinc-800 cursor-not-allowed'
                      : !isRankUnlocked
                      ? 'bg-zinc-900 text-zinc-500 border border-zinc-800 cursor-not-allowed'
                      : isAdminOrOwner && isEquipped
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 cursor-default'
                      : isGojo
                      ? 'bg-gradient-to-r from-cyan-400 to-purple-500 hover:from-cyan-300 hover:to-purple-400 text-zinc-950 shadow-md active:scale-95 cursor-pointer'
                      : isSukuna
                      ? 'bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-400 hover:to-rose-500 text-white shadow-md active:scale-95 cursor-pointer'
                      : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-zinc-950 shadow-md active:scale-95 cursor-pointer'
                  }`}
                >
                  {isBoundToThis
                    ? '🔒 Permanently Bound'
                    : isBlockedByPermanentLock
                    ? '🔒 Locked (Class Chosen)'
                    : !isRankUnlocked
                    ? `🔒 Finish Lv.${el.unlockLevel - 1}`
                    : isAdminOrOwner
                    ? isEquipped
                      ? '✓ Equipped'
                      : '👑 Equip Power'
                    : '⚡ Bind Class Forever'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer with Controls reminder */}
        <div className="px-6 py-3 bg-zinc-950 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 border border-cyan-500/60 text-cyan-300 font-mono text-[10px]">
                T/I/H/O/Y
              </kbd>{' '}
              SSS Gojo Arsenal
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 border border-red-500/60 text-red-300 font-mono text-[10px]">
                N/M/P/L/K
              </kbd>{' '}
              SSS Sukuna Arsenal
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-200 font-mono text-[10px]">
                F / X
              </kbd>{' '}
              Power Ability / Domain
            </span>
          </div>

          <button
            onClick={() => {
              soundManager.playButtonClick();
              onClose();
            }}
            className="px-5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold transition-all text-xs border border-zinc-700 cursor-pointer"
          >
            Close &amp; Resume Game
          </button>
        </div>
      </div>
    </div>
  );
};
