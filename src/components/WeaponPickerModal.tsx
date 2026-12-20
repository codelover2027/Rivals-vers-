/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GameHUDState } from '../game/engine';
import { WEAPON_CONFIGS, WeaponDef, WeaponId } from '../game/weapons';
import { UserProfile } from '../game/auth';
import { soundManager } from '../game/audio';
import { Crosshair, Lock, Crown, Sparkles, Wind, ShieldAlert, X } from 'lucide-react';

interface WeaponPickerModalProps {
  isOpen: boolean;
  activeWeaponIndex: number;
  weapons: GameHUDState['weapons'];
  userProfile: UserProfile;
  onSelectWeapon: (index: number) => void;
  onClose: () => void;
}

type CategoryFilter = 'all' | 'combat' | 'magical' | 'antifriction' | 'god';

export const WeaponPickerModal: React.FC<WeaponPickerModalProps> = ({
  isOpen,
  activeWeaponIndex,
  weapons,
  userProfile,
  onSelectWeapon,
  onClose,
}) => {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const isAdminOrOwner = userProfile.role === 'admin' || userProfile.role === 'owner';

  const getCategoryGroup = (def: WeaponDef): Exclude<CategoryFilter, 'all'> => {
    if (def.category === 'god') return 'god';
    if (def.category === 'magical') return 'magical';
    if (def.category === 'antifriction') return 'antifriction';
    return 'combat';
  };

  const getKeyLabel = (idx: number) => (idx === 9 ? '0' : String(idx + 1));

  const getPerkTags = (id: WeaponId): string[] => {
    switch (id) {
      case 'rifle':
        return ['Auto-Fire', 'Balanced DPS'];
      case 'shotgun':
        return ['8-Pellet Spread', 'Close Quarters'];
      case 'sniper':
        return ['4x Scope [RMB]', '157 DMG Headshot'];
      case 'rocket':
        return ['Splash Knockback', 'Breaches Builds'];
      case 'katana':
        return ['Unlimited Swings', 'Anti-Build Shredder'];
      case 'staff':
        return ['Arcane Shockwave', 'AOE Splash'];
      case 'grimoire':
        return ['Triple Rune Bolt', '+5 Shield Siphon'];
      case 'antifriction':
        return ['Zero-Friction Launch', '0 Self-Damage'];
      case 'artifact':
        return ['Zero Recoil', 'Rapid Pinpoint Beam'];
      case 'godweapon':
        return ['1500 Burst DMG', 'AOE +9999 Build Break', '+15 HP & Shield Siphon'];
      default:
        return [];
    }
  };

  const indexedWeapons = weapons
    .map((w, idx) => ({
      weapon: w,
      idx,
      def: WEAPON_CONFIGS[w.id],
    }))
    .filter(({ def }) => Boolean(def))
    .filter(({ def }) => filter === 'all' || getCategoryGroup(def) === filter);

  const handleEquip = (idx: number, def: WeaponDef) => {
    if (def.adminOnly && !isAdminOrOwner) {
      soundManager.playError();
      setLockedNotice(
        `🔒 "${def.name}" is strictly restricted to Admins and the Owner! Log in as Owner or Admin to wield the God Weapon.`
      );
      setTimeout(() => setLockedNotice(null), 3200);
      return;
    }

    if (def.id === 'godweapon') {
      soundManager.playPowerUp();
    } else {
      soundManager.playReload();
    }
    onSelectWeapon(idx);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-6xl bg-zinc-950/95 border-2 border-cyan-500/40 rounded-2xl shadow-[0_0_55px_rgba(6,182,212,0.25)] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-gradient-to-r from-slate-900 via-zinc-900 to-slate-900 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-lg">
              <Crosshair className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black tracking-wider text-white uppercase font-mono">
                  In-Fight Weapon Armory
                </h2>
                {isAdminOrOwner ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/50">
                    👑 Admin &amp; Owner Armory Unlocked
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-500/50">
                    ⚔️ Combat Loadout Switcher
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">
                Choose any unlocked combat, magical, or anti-friction weapon mid-fight! Press [U] to toggle anytime.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundManager.playButtonClick();
              onClose();
            }}
            className="w-9 h-9 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center font-bold transition-all border border-zinc-700 cursor-pointer"
            title="Close [ESC / U]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-5 sm:px-6 py-2.5 bg-zinc-900/90 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Weapons (10)', style: 'border-cyan-400 bg-cyan-500/20 text-cyan-200' },
                { id: 'combat', label: '🔫 Combat', style: 'border-blue-400 bg-blue-500/20 text-blue-200' },
                { id: 'magical', label: '✨ Magical', style: 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200' },
                { id: 'antifriction', label: '🌀 Anti-Friction', style: 'border-teal-400 bg-teal-500/20 text-teal-200' },
                { id: 'god', label: '👑 God Tier (Admin/Owner)', style: 'border-amber-400 bg-amber-500/25 text-amber-200' },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    soundManager.playButtonClick();
                    setFilter(tab.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                    active
                      ? tab.style
                      : 'border-zinc-700/80 bg-zinc-950/70 text-zinc-400 hover:text-white hover:border-zinc-600'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="text-[11px] font-mono text-zinc-400">
            Role:{' '}
            <strong className={isAdminOrOwner ? 'text-amber-400 uppercase' : 'text-cyan-300 uppercase'}>
              {userProfile.role}
            </strong>
          </div>
        </div>

        {/* Locked Permission Notice */}
        {lockedNotice && (
          <div className="mx-6 mt-3 px-4 py-2.5 rounded-xl bg-rose-950/90 border border-rose-500/60 text-rose-200 text-xs font-mono font-bold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{lockedNotice}</span>
          </div>
        )}

        {/* Weapons Grid */}
        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {indexedWeapons.map(({ weapon, idx, def }) => {
            const isEquipped = activeWeaponIndex === idx;
            const isGod = def.category === 'god';
            const isMagical = def.category === 'magical';
            const isAntiFriction = def.category === 'antifriction';
            const isLockedForPlayer = Boolean(def.adminOnly && !isAdminOrOwner);
            const totalBurst = def.damage * def.pelletCount;
            const perks = getPerkTags(def.id);

            return (
              <div
                key={def.id}
                className={`relative flex flex-col justify-between rounded-2xl p-4 transition-all border-2 ${
                  isGod
                    ? isEquipped
                      ? 'bg-gradient-to-br from-amber-950/90 via-yellow-950/80 to-zinc-950 border-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.45)] ring-1 ring-amber-300'
                      : isLockedForPlayer
                      ? 'bg-zinc-950/70 border-amber-700/35 opacity-75'
                      : 'bg-gradient-to-br from-amber-950/60 via-zinc-900 to-zinc-950 border-amber-400/75 hover:border-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                    : isEquipped
                    ? 'bg-slate-900/95 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.28)] ring-1 ring-cyan-400'
                    : isMagical
                    ? 'bg-purple-950/35 border-fuchsia-500/40 hover:border-fuchsia-400'
                    : isAntiFriction
                    ? 'bg-teal-950/30 border-teal-500/40 hover:border-teal-400'
                    : 'bg-zinc-900/75 border-zinc-700/80 hover:border-zinc-500'
                }`}
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded bg-zinc-950/90 border border-zinc-700 text-[11px] font-mono font-black text-zinc-300">
                      KEY [{getKeyLabel(idx)}]
                    </span>

                    <div className="flex items-center gap-1.5">
                      {isGod && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-500/25 text-amber-200 border border-amber-400/70 flex items-center gap-1">
                          <Crown className="w-3 h-3" /> GOD TIER
                        </span>
                      )}
                      {isMagical && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/60 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> MAGICAL
                        </span>
                      )}
                      {isAntiFriction && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-teal-500/20 text-teal-300 border border-teal-400/60 flex items-center gap-1">
                          <Wind className="w-3 h-3" /> ANTI-FRICTION
                        </span>
                      )}
                      {isEquipped && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-cyan-400 text-slate-950">
                          EQUIPPED
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Weapon Title */}
                  <h3
                    className="text-base font-black tracking-wide uppercase font-mono mb-1"
                    style={{ color: def.color }}
                  >
                    {isGod ? `👑 ${def.name}` : def.name}
                  </h3>

                  <p className="text-xs text-zinc-400 leading-relaxed mb-3">{def.description}</p>

                  {/* Perk Tags */}
                  {perks.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {perks.map((perk) => (
                        <span
                          key={perk}
                          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                            isGod
                              ? 'bg-amber-950/70 border-amber-500/40 text-amber-200'
                              : isMagical
                              ? 'bg-fuchsia-950/60 border-fuchsia-500/40 text-fuchsia-200'
                              : isAntiFriction
                              ? 'bg-teal-950/60 border-teal-500/40 text-teal-200'
                              : 'bg-zinc-950/80 border-zinc-800 text-zinc-300'
                          }`}
                        >
                          {perk}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 gap-1.5 bg-zinc-950/80 border border-zinc-800/90 rounded-xl p-2.5 mb-3 text-[11px] font-mono">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">DMG:</span>
                      <span className="font-bold text-amber-300">{totalBurst}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">CRIT:</span>
                      <span className="font-bold text-rose-300">{def.headshotMultiplier}x</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">CLIP:</span>
                      <span className="font-bold text-cyan-300">
                        {def.id === 'katana' ? '∞' : `${weapon.clip}/${weapon.reserve}`}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">RANGE:</span>
                      <span className="font-bold text-emerald-300">{def.range}m</span>
                    </div>
                  </div>
                </div>

                {/* Equip / Lock Action Button */}
                <button
                  onClick={() => handleEquip(idx, def)}
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-black uppercase tracking-wider font-mono transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    isLockedForPlayer
                      ? 'bg-zinc-900 text-amber-400/70 border border-amber-600/40 hover:bg-zinc-800'
                      : isEquipped
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                      : isGod
                      ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:brightness-110 text-slate-950 shadow-lg shadow-amber-500/30 active:scale-95'
                      : 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white shadow-md active:scale-95'
                  }`}
                >
                  {isLockedForPlayer ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Admin &amp; Owner Only</span>
                    </>
                  ) : isEquipped ? (
                    <span>✓ Active in Hands</span>
                  ) : isGod ? (
                    <>
                      <Crown className="w-3.5 h-3.5" />
                      <span>Wield Celestial Godslayer</span>
                    </>
                  ) : (
                    <span>Equip &amp; Fight</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-zinc-950 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-200 font-mono text-[10px]">
                1-9 / 0
              </kbd>{' '}
              Quick-Switch Hotbar
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-200 font-mono text-[10px]">
                U
              </kbd>{' '}
              Toggle Weapon Armory
            </span>
          </div>

          <button
            onClick={() => {
              soundManager.playButtonClick();
              onClose();
            }}
            className="px-5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold transition-all text-xs border border-zinc-700 cursor-pointer"
          >
            Close &amp; Resume Fight
          </button>
        </div>
      </div>
    </div>
  );
};
