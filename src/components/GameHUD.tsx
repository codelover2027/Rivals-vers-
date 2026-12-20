/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GameHUDState } from '../game/engine';
import { ArenaBiome, BIOME_LIST, getSafeBiome } from '../game/biomes';
import { BUILD_COSTS } from '../game/building';
import { UserProfile } from '../game/auth';
import { DailyChallenge } from '../game/dailyChallenges';
import { ELEMENTAL_POWERS, POWER_RANK_META, POWER_RANK_ORDER } from '../game/elements';
import { CosmeticBadgeChip } from './CosmeticBadgeChip';
import {
  Shield,
  Heart,
  Zap,
  Crosshair,
  Box,
  Layers,
  ArrowUpRight,
  Flame,
  Wrench,
  Radio,
  Wifi,
  Activity,
  Clock,
  X,
  Target,
  RotateCcw,
  FastForward,
  Trophy,
  Globe,
  Sparkles,
  MessageSquare,
  Terminal,
  Users,
  Smartphone,
  Keyboard,
} from 'lucide-react';

interface GameHUDProps {
  hud: GameHUDState;
  userProfile?: UserProfile;
  onOpenAdmin?: () => void;
  onToggleChat?: () => void;
  onStartDrill?: () => void;
  onStopDrill?: () => void;
  onToggleSpeed?: () => void;
  onResetTargets?: () => void;
  onSetBiome?: (b: ArenaBiome) => void;
  onCastElement?: () => void;
  onCastDomain?: () => void;
  onCastGojo?: () => void;
  onCastGojoBlue?: () => void;
  onCastGojoRed?: () => void;
  onCastGojoInfinity?: () => void;
  onCastGojoDomain?: () => void;
  onCastSukuna?: () => void;
  onCastSukunaDismantle?: () => void;
  onCastSukunaCleave?: () => void;
  onCastSukunaFuga?: () => void;
  onCastSukunaRCT?: () => void;
  onCastSukunaDomain?: () => void;
  onOpenElementPicker?: () => void;
  onOpenWeaponPicker?: () => void;
  onToggleServerRoster?: () => void;
  onRerollTask?: () => void;
  onSelectWeapon?: (index: number) => void;
  onInspectWeapon?: () => void;
  isMobileMode?: boolean;
  onToggleMobileMode?: () => void;
  onOpenDailyChallenges?: () => void;
  dailyToast?: DailyChallenge | null;
  onActivateFinalForm?: (variant?: 'gojo' | 'sukuna') => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  userProfile,
  onOpenAdmin,
  onToggleChat,
  onStartDrill,
  onStopDrill,
  onToggleSpeed,
  onResetTargets,
  onSetBiome,
  onCastElement,
  onCastDomain,
  onCastGojo,
  onCastGojoBlue,
  onCastGojoRed,
  onCastGojoInfinity,
  onCastGojoDomain,
  onCastSukuna,
  onCastSukunaDismantle,
  onCastSukunaCleave,
  onCastSukunaFuga,
  onCastSukunaRCT,
  onCastSukunaDomain,
  onOpenElementPicker,
  onOpenWeaponPicker,
  onToggleServerRoster,
  onRerollTask,
  onSelectWeapon,
  onInspectWeapon,
  isMobileMode = false,
  onToggleMobileMode,
  onOpenDailyChallenges,
  dailyToast,
  onActivateFinalForm,
}) => {
  const [showLiveTelemetry, setShowLiveTelemetry] = useState<boolean>(false);
  const [showBiomePicker, setShowBiomePicker] = useState<boolean>(false);

  const fallbackWeapon = {
    id: 'rifle' as const,
    name: 'Pulse Rifle',
    clip: 30,
    reserve: 150,
    isReloading: false,
  };
  const weaponsList = hud.weapons && hud.weapons.length > 0 ? hud.weapons : [fallbackWeapon];
  const activeWeapon = weaponsList[hud.activeWeaponIndex] || weaponsList[0] || fallbackWeapon;
  const isLowHealth = hud.health <= 30;
  const isOwner = userProfile?.role === 'owner';
  const isAdminOrOwner = userProfile?.role === 'owner' || userProfile?.role === 'admin';
  const admin = hud.adminState;

  const curElement = hud.playerElement || 'earth';
  const elemDef = ELEMENTAL_POWERS[curElement] || ELEMENTAL_POWERS.earth;
  const unlockedTierRank = POWER_RANK_ORDER[hud.unlockedRankIndex ?? 0] || 'F';

  const matchSecs = hud.matchDuration || 0;
  const mins = Math.floor(matchSecs / 60);
  const secs = matchSecs % 60;
  const formattedTime = `${mins}:${secs < 10 ? '0' : ''}${secs}`;

  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden z-10 flex flex-col justify-between p-4 sm:p-6">
      {/* Low Health Screen Vignette */}
      {isLowHealth && (
        <div className="absolute inset-0 pointer-events-none border-8 border-red-600/40 shadow-[inset_0_0_80px_rgba(220,38,38,0.5)] transition-opacity duration-300 animate-pulse" />
      )}

      {/* Frozen Status Banner */}
      {hud.isPlayerFrozen && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-blue-950/95 border-2 border-cyan-400 text-cyan-200 px-6 py-2.5 rounded-2xl shadow-[0_0_35px_rgba(56,189,248,0.7)] font-mono font-black text-sm uppercase tracking-wider animate-bounce flex items-center gap-2 z-40">
          <span className="text-xl">❄️</span>
          <span>FROZEN IN GLACIAL ICE! MOVEMENT LOCKED</span>
        </div>
      )}

      {/* Active Gojo Infinity Invulnerability Badge */}
      {(hud.playerInfinityTimer || 0) > 0 && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 bg-cyan-950/95 border-2 border-cyan-300 text-cyan-100 px-4 py-1 rounded-full shadow-[0_0_25px_rgba(56,189,248,0.8)] font-mono font-black text-xs uppercase tracking-wider flex items-center gap-2 z-30">
          <span>♾️ INFINITY BARRIER ACTIVE · INVULNERABLE</span>
          <span className="text-amber-300 tabular-nums">{hud.playerInfinityTimer.toFixed(1)}s</span>
        </div>
      )}

      {/* Active 3D SSS Final Form Status Badge */}
      {hud.finalFormActive && (
        <div
          className={`absolute top-20 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl border-2 font-mono font-black text-xs uppercase tracking-wider flex items-center gap-2.5 z-30 shadow-2xl ${
            hud.finalFormVariant === 'sukuna'
              ? 'bg-red-950 border-red-400 text-red-100 shadow-[0_0_25px_rgba(239,68,68,0.75)]'
              : 'bg-indigo-950 border-cyan-300 text-cyan-100 shadow-[0_0_25px_rgba(56,189,248,0.75)]'
          }`}
        >
          <span>{hud.finalFormVariant === 'sukuna' ? '⛩️' : '♾️'}</span>
          <span>
            {hud.finalFormVariant === 'sukuna'
              ? 'HEIAN TRUE FORM ACTIVE'
              : 'CELESTIAL LIMITLESS FORM ACTIVE'}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-black/60 text-amber-300 tabular-nums">
            {(hud.finalFormTimeRemaining || 0).toFixed(1)}s
          </span>
          <span className="hidden sm:inline text-[10px] text-emerald-300">
            +35% SPD · +40% DMG · 2x CD
          </span>
        </div>
      )}

      {/* Daily Challenge Completed Mid-Match Toast */}
      {dailyToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-slate-950/95 border-2 border-emerald-400 text-emerald-100 px-5 py-2.5 rounded-2xl shadow-2xl font-mono flex items-center gap-3 z-40">
          <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
          <div className="flex flex-col leading-tight">
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
              DAILY CHALLENGE COMPLETE!
            </span>
            <span className="text-xs font-bold text-white">
              {dailyToast.description} (+{dailyToast.rewardRankPoints} RP
              {dailyToast.rewardBadgeId ? ' + Badge' : ''})
            </span>
          </div>
          {onOpenDailyChallenges && (
            <button
              onClick={onOpenDailyChallenges}
              className="pointer-events-auto px-2.5 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[10px] font-black uppercase cursor-pointer"
            >
              Claim
            </button>
          )}
        </div>
      )}

      {/* Active Domain Expansion Banner */}
      {hud.activeDomainName && (
        <div
          className={`absolute top-24 sm:top-28 left-1/2 -translate-x-1/2 px-5 py-2 rounded-2xl border-2 font-mono flex items-center gap-3 z-30 shadow-2xl transition-all ${
            hud.activeDomainElement === 'sukuna'
              ? 'bg-gradient-to-r from-red-950/95 via-rose-950/95 to-black/95 border-red-500 text-red-200 shadow-[0_0_35px_rgba(220,38,38,0.7)]'
              : hud.activeDomainElement === 'gojo'
              ? 'bg-gradient-to-r from-indigo-950/95 via-sky-950/95 to-purple-950/95 border-cyan-400 text-cyan-100 shadow-[0_0_35px_rgba(56,189,248,0.7)]'
              : 'bg-slate-950/95 border-amber-400 text-amber-100 shadow-[0_0_30px_rgba(245,158,11,0.5)]'
          }`}
        >
          <span className="text-xl sm:text-2xl">
            {hud.activeDomainElement ? ELEMENTAL_POWERS[hud.activeDomainElement]?.emoji || '⛩️' : '⛩️'}
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-[10px] uppercase tracking-widest font-black opacity-85">
              DOMAIN EXPANSION · {hud.activeDomainOwner || 'CASTER'}
            </span>
            <span className="text-xs sm:text-sm font-black tracking-wide uppercase text-white">
              {hud.activeDomainName}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-lg bg-black/50 border border-white/20 text-xs font-black tabular-nums text-white">
            {(hud.activeDomainTimeRemaining || 0).toFixed(1)}s
          </span>
        </div>
      )}

      {/* Sniper ADS Scope Overlay */}
      {hud.isSniperScoped && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center bg-black/50">
          {/* Scope reticle */}
          <div className="relative w-80 h-80 sm:w-96 sm:h-96 rounded-full border-2 border-purple-500/80 shadow-[0_0_30px_rgba(168,85,247,0.4)] flex items-center justify-center">
            {/* Center crosshairs */}
            <div className="absolute w-full h-[1px] bg-purple-400/70" />
            <div className="absolute h-full w-[1px] bg-purple-400/70" />
            {/* Mil-dot indicators */}
            <div className="absolute w-3 h-3 rounded-full border border-purple-300" />
            <div className="absolute w-24 h-24 rounded-full border border-purple-400/30" />
            <div className="absolute top-2 text-[10px] font-mono text-purple-300 tracking-widest font-bold">
              RAIL SNIPER · 4X MAG
            </div>
          </div>
        </div>
      )}

      {/* TOP ROW: Status Clusters & Score Bar */}
      <div className="flex justify-between items-start w-full">
        {/* Top-Left: Player Vitals (Health & Shield) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-col gap-1.5 bg-slate-950/85 border border-slate-700/80 rounded-2xl p-3 w-56 sm:w-64 shadow-lg shadow-black/40">
            {/* Health Bar */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-center text-xs font-mono font-bold">
                <span className="flex items-center gap-1 text-emerald-400">
                  <Heart className="w-3.5 h-3.5 fill-emerald-400" /> HEALTH
                </span>
                <span className="text-emerald-300 tabular-nums font-bold">
                  {hud.health} / {hud.maxHealth}
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-green-400 rounded-full transition-all duration-150"
                  style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
                />
              </div>
            </div>

            {/* Shield Bar */}
            <div className="flex flex-col gap-1 mt-0.5">
              <div className="flex justify-between items-center text-xs font-mono font-bold">
                <span className="flex items-center gap-1 text-cyan-400">
                  <Shield className="w-3.5 h-3.5 fill-cyan-400" /> SHIELD
                </span>
                <span className="text-cyan-300 tabular-nums font-bold">
                  {hud.shield} / {hud.maxShield}
                </span>
              </div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-sky-400 rounded-full transition-all duration-150"
                  style={{ width: `${(hud.shield / hud.maxShield) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Dual Sorcerer Passives Badge */}
          <div className="bg-slate-950/80 border border-cyan-500/35 rounded-xl px-2.5 py-1 text-[10px] font-mono text-cyan-200 w-56 sm:w-64 flex items-center justify-between shadow">
            <span>♾️ -35% DMG</span>
            <span className="text-rose-300">⛩️ +3 HP/2s</span>
            <span className="text-amber-300">⚡ +20% SPD</span>
          </div>

          {/* Equipped Cosmetic Badge & Rank Points Strip */}
          {userProfile?.isLoggedIn && (userProfile.equippedBadgeId || (userProfile.rankPoints || 0) > 0) && (
            <div className="bg-slate-950/85 border border-amber-500/35 rounded-xl px-2.5 py-1 text-[10px] font-mono w-56 sm:w-64 flex items-center justify-between gap-1.5 shadow">
              {userProfile.equippedBadgeId ? (
                <CosmeticBadgeChip badgeId={userProfile.equippedBadgeId} size="xs" />
              ) : (
                <span className="text-slate-400">No Badge</span>
              )}
              <span className="text-amber-300 font-black tabular-nums">
                {userProfile.rankPoints || 0} RP
              </span>
            </div>
          )}

          {/* Active Admin Cheats Indicators (if any active) */}
          {admin && (admin.godMode || admin.infiniteAmmo || admin.instaKill || admin.freezeBots || admin.superSpeed > 1) && (
            <div className="flex flex-wrap gap-1 max-w-64">
              {admin.godMode && (
                <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[9px] font-mono px-2 py-0.5 rounded-md font-bold">
                  🛡️ GOD
                </span>
              )}
              {admin.infiniteAmmo && (
                <span className="bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[9px] font-mono px-2 py-0.5 rounded-md font-bold">
                  ♾️ AMMO
                </span>
              )}
              {admin.instaKill && (
                <span className="bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[9px] font-mono px-2 py-0.5 rounded-md font-bold">
                  ⚡ 9999
                </span>
              )}
              {admin.freezeBots && (
                <span className="bg-blue-500/20 text-blue-300 border border-blue-500/40 text-[9px] font-mono px-2 py-0.5 rounded-md font-bold">
                  ❄️ FROZEN
                </span>
              )}
              {admin.superSpeed > 1 && (
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9px] font-mono px-2 py-0.5 rounded-md font-bold">
                  🏃 {admin.superSpeed}x
                </span>
              )}
            </div>
          )}

          {/* Active Server Role & Quest / Task */}
          {hud.playerServerTask && (
            <div className="bg-slate-950/90 border border-cyan-500/40 rounded-2xl p-2.5 w-56 sm:w-64 shadow-lg font-mono">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold text-cyan-300 flex items-center gap-1">
                  <span>{hud.playerServerRole?.badge || '🎖️'}</span>
                  <span className="truncate">{hud.playerServerRole?.name || 'Gladiator'}</span>
                </span>
                {onRerollTask && (
                  <button
                    onClick={onRerollTask}
                    className="pointer-events-auto text-[10px] text-zinc-400 hover:text-amber-400 transition-colors flex items-center gap-0.5 cursor-pointer"
                    title="Reroll Server Task"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Reroll</span>
                  </button>
                )}
              </div>
              <div className="text-[11px] text-white font-semibold mb-1 truncate">
                {hud.playerServerTask.title}
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mb-1">
                <div
                  className={`h-full ${hud.playerServerTask.isCompleted ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                  style={{
                    width: `${Math.min(100, (hud.playerServerTask.currentCount / hud.playerServerTask.targetCount) * 100)}%`,
                  }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] text-zinc-400">
                <span>
                  {hud.playerServerTask.currentCount} / {hud.playerServerTask.targetCount}
                </span>
                <span className="text-amber-400 font-bold">
                  +{hud.playerServerTask.rewardStuds} Studs
                </span>
              </div>
            </div>
          )}

          {/* Compact Daily Challenges Mini-Tracker */}
          {userProfile?.isLoggedIn && (userProfile.dailyChallenges?.length || 0) > 0 && (
            <button
              type="button"
              onClick={onOpenDailyChallenges}
              className="pointer-events-auto text-left bg-slate-950/90 hover:bg-slate-900 border border-amber-500/40 rounded-2xl p-2.5 w-56 sm:w-64 shadow-lg font-mono cursor-pointer transition-colors"
              title="Open Daily Challenges & Claim Rewards"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-black text-amber-300 uppercase tracking-wider flex items-center gap-1">
                  <Target className="w-3 h-3 text-amber-400" />
                  DAILY CHALLENGES
                </span>
                <span className="text-[10px] text-cyan-300 font-bold tabular-nums">
                  {userProfile.dailyChallenges!.filter((c) => c.completed).length}/
                  {userProfile.dailyChallenges!.length}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                {userProfile.dailyChallenges!.slice(0, 3).map((ch) => (
                  <div key={ch.id} className="flex items-center justify-between gap-2 text-[10px]">
                    <span
                      className={`truncate ${
                        ch.claimed
                          ? 'text-slate-500 line-through'
                          : ch.completed
                          ? 'text-emerald-300 font-bold'
                          : 'text-slate-300'
                      }`}
                    >
                      {ch.completed ? '✓ ' : '• '}
                      {ch.description}
                    </span>
                    <span
                      className={`shrink-0 tabular-nums font-bold ${
                        ch.claimed
                          ? 'text-slate-500'
                          : ch.completed
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {ch.claimed ? 'DONE' : ch.completed ? 'CLAIM' : `${ch.currentCount}/${ch.targetCount}`}
                    </span>
                  </div>
                ))}
              </div>
            </button>
          )}
        </div>

        {/* Top-Center: Score Tracker, Match Stats, Biome Switcher & Training Controls */}
        <div className="flex flex-col items-center gap-1.5 relative">
          {/* Top Pill Controls Row */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {/* Local Match Performance Stats Toggle */}
            <button
              onClick={() => {
                setShowLiveTelemetry((v) => !v);
                setShowBiomePicker(false);
              }}
              className="pointer-events-auto flex items-center gap-1.5 bg-rose-950/90 hover:bg-rose-900 border border-rose-500/70 hover:border-rose-400 text-rose-200 rounded-full px-3 py-1 text-xs font-mono font-bold shadow-lg shadow-rose-950/50 cursor-pointer transition-all active:scale-95"
              title="Toggle local match performance stats"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"></span>
              <span className="text-white font-black tracking-wider">MATCH</span>
              <span className="text-rose-300 font-bold tabular-nums">{hud.fps || 60} FPS</span>
            </button>

            {/* DOME / BIOME SELECTOR BUTTON */}
            <button
              onClick={() => {
                setShowBiomePicker((v) => !v);
                setShowLiveTelemetry(false);
              }}
              className="pointer-events-auto flex items-center gap-1.5 bg-slate-950/90 hover:bg-slate-800 border border-slate-700 hover:border-cyan-400 text-slate-200 rounded-full px-3 py-1 text-xs font-mono font-bold shadow-md cursor-pointer transition-all active:scale-95"
              title="Change Arena Dome & Biome"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-400" />
              <span>{getSafeBiome(hud.currentBiome).emoji}</span>
              <span className="text-slate-200 hidden sm:inline">
                {getSafeBiome(hud.currentBiome).name.split(' ')[0]} Dome
              </span>
            </button>

            {/* Match Clock Pill */}
            <div className="flex items-center gap-1 bg-slate-950/80 border border-slate-700/80 text-slate-300 rounded-full px-2.5 py-1 text-[11px] font-mono tabular-nums">
              <Clock className="w-3 h-3 text-cyan-400" />
              <span>{formattedTime}</span>
            </div>

            {/* In-Game Chat & Admin Console Button */}
            {onToggleChat && (
              <button
                onClick={onToggleChat}
                className="pointer-events-auto flex items-center gap-1.5 bg-slate-950/90 hover:bg-slate-800 border border-slate-700 hover:border-amber-400 text-slate-200 rounded-full px-3 py-1 text-xs font-mono font-bold shadow-md cursor-pointer transition-all active:scale-95"
                title="Open Chat & Admin Console (Hotkey: '/' or '@')"
              >
                <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-white font-bold">CHAT &amp; CMDS</span>
                <span className="text-[10px] bg-slate-800 text-amber-300 px-1 rounded font-mono">
                  / @
                </span>
              </button>
            )}

            {/* Elemental Powers Selector Button */}
            {onOpenElementPicker && (
              <button
                onClick={onOpenElementPicker}
                className="pointer-events-auto flex items-center gap-1.5 bg-slate-950/90 hover:bg-slate-800 border border-amber-500/50 hover:border-amber-400 text-amber-300 rounded-full px-3 py-1 text-xs font-mono font-bold shadow-md cursor-pointer transition-all active:scale-95"
                title="Power Class Awakening (F → SSS) [Hotkey: G]"
              >
                <span>{elemDef?.emoji || '⚡'}</span>
                <span className="text-[10px] px-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 font-black">
                  {elemDef?.rank || 'F'}
                </span>
                <span>{hud.isPowerLocked && !isAdminOrOwner ? 'POWER 🔒' : 'POWERS'}</span>
                <span className="text-[10px] bg-slate-800 text-amber-300 px-1 rounded font-mono">
                  G
                </span>
              </button>
            )}

            {/* In-Fight Weapon Armory Selector Button */}
            {onOpenWeaponPicker && (
              <button
                onClick={onOpenWeaponPicker}
                className="pointer-events-auto flex items-center gap-1.5 bg-slate-950/90 hover:bg-slate-800 border border-cyan-500/60 hover:border-cyan-400 text-cyan-300 rounded-full px-3 py-1 text-xs font-mono font-bold shadow-md cursor-pointer transition-all active:scale-95"
                title="Choose Weapon During Fight (Hotkey: U)"
              >
                <span>🔫</span>
                <span>WEAPONS</span>
                <span className="text-[10px] bg-slate-800 text-cyan-300 px-1 rounded font-mono">
                  U
                </span>
              </button>
            )}

            {/* Server Roster Modal Button */}
            {onToggleServerRoster && (
              <button
                onClick={onToggleServerRoster}
                className="pointer-events-auto flex items-center gap-1.5 bg-slate-950/90 hover:bg-slate-800 border border-cyan-500/50 hover:border-cyan-400 text-cyan-300 rounded-full px-3 py-1 text-xs font-mono font-bold shadow-md cursor-pointer transition-all active:scale-95"
                title="View Server Players & Leaderboard (Hotkey: TAB)"
              >
                <Users className="w-3.5 h-3.5 text-cyan-400" />
                <span>ROSTER</span>
                <span className="text-[10px] bg-slate-800 text-cyan-300 px-1 rounded font-mono">
                  TAB
                </span>
              </button>
            )}

            {/* Daily Challenges Modal Button */}
            {onOpenDailyChallenges && (() => {
              const challenges = userProfile?.dailyChallenges || [];
              const claimable = challenges.filter((c) => c.completed && !c.claimed).length;
              const done = challenges.filter((c) => c.completed).length;
              return (
                <button
                  onClick={onOpenDailyChallenges}
                  className={`pointer-events-auto flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono font-bold shadow-md cursor-pointer transition-all active:scale-95 border ${
                    claimable > 0
                      ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
                      : 'bg-slate-950/90 hover:bg-slate-800 border-amber-500/60 hover:border-amber-400 text-amber-300'
                  }`}
                  title="View Daily Challenges & Cosmetic Badges"
                >
                  <Target className="w-3.5 h-3.5 text-amber-400" />
                  <span>DAILY</span>
                  <span
                    className={`text-[10px] px-1.5 rounded font-mono font-black tabular-nums ${
                      claimable > 0
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {claimable > 0 ? `${claimable}!` : userProfile?.isLoggedIn ? `${done}/${challenges.length || 3}` : 'LOGIN'}
                  </span>
                </button>
              );
            })()}

            {/* Mobile Mode ON / OFF Toggle Switch (Switch between Touch & Keyboard) */}
            {onToggleMobileMode && (
              <button
                type="button"
                role="switch"
                aria-checked={isMobileMode}
                onClick={onToggleMobileMode}
                className={`pointer-events-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-mono font-bold shadow-md cursor-pointer transition-all active:scale-95 border ${
                  isMobileMode
                    ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                    : 'bg-slate-950/90 hover:bg-slate-800 border-slate-700 hover:border-cyan-400 text-slate-200'
                }`}
                title="Switch between Mobile Touch Mode (ON) and Keyboard & Mouse (OFF)"
              >
                {isMobileMode ? (
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Keyboard className="w-3.5 h-3.5 text-cyan-400" />
                )}
                <span>{isMobileMode ? 'MOBILE' : 'KEYS'}</span>
                <span
                  className={`relative inline-flex items-center w-9 h-4 rounded-full p-0.5 transition-colors ${
                    isMobileMode ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full bg-white shadow transition-transform ${
                      isMobileMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span className={`text-[10px] font-black ${isMobileMode ? 'text-emerald-300' : 'text-slate-400'}`}>
                  {isMobileMode ? 'ON' : 'OFF'}
                </span>
              </button>
            )}
          </div>

          {/* Interactive Match Performance Stats Card */}
          {showLiveTelemetry && (
            <div className="absolute top-10 pointer-events-auto bg-slate-950/95 border border-rose-500/50 rounded-2xl p-3.5 shadow-2xl shadow-black/80 w-72 z-30 flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                <span className="flex items-center gap-1.5 text-xs font-mono font-bold text-rose-300">
                  <Radio className="w-3.5 h-3.5 text-rose-400" /> MATCH PERFORMANCE
                </span>
                <button
                  onClick={() => setShowLiveTelemetry(false)}
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="bg-slate-900/90 border border-slate-800 p-2 rounded-xl flex flex-col">
                  <span className="text-[10px] text-slate-400">FRAME RATE</span>
                  <span className="text-base font-black text-emerald-400 tabular-nums">
                    {hud.fps || 60} FPS
                  </span>
                  <span className="text-[9px] text-slate-400">Zero-Lag PBR</span>
                </div>

                <div className="bg-slate-900/90 border border-slate-800 p-2 rounded-xl flex flex-col">
                  <span className="text-[10px] text-slate-400">ARENA MODE</span>
                  <span className="text-base font-black text-cyan-400 tabular-nums">
                    LOCAL
                  </span>
                  <span className="text-[9px] text-slate-400">AI Simulation</span>
                </div>

                <div className="bg-slate-900/90 border border-slate-800 p-2 rounded-xl flex flex-col">
                  <span className="text-[10px] text-slate-400">MATCH TIME</span>
                  <span className="text-base font-black text-amber-400 tabular-nums">
                    {formattedTime}
                  </span>
                  <span className="text-[9px] text-slate-400">Elapsed</span>
                </div>

                <div className="bg-slate-900/90 border border-slate-800 p-2 rounded-xl flex flex-col">
                  <span className="text-[10px] text-slate-400">AI RIVALS ACTIVE</span>
                  <span className="text-base font-black text-purple-400 tabular-nums">
                    {hud.activeRivalsCount || 1} ALIVE
                  </span>
                  <span className="text-[9px] text-slate-400">In Battle</span>
                </div>
              </div>

              <div className="text-[10px] font-mono text-slate-400 bg-slate-900/80 p-2 rounded-xl border border-slate-800 flex flex-col gap-1">
                <span className="text-emerald-400 font-semibold">⚡ Max Gameplay Optimizations Active:</span>
                <span>• State Throttled at 13.3Hz (Eliminated DOM Stutters)</span>
                <span>• Zero-GC Vector Math &amp; Pre-Cached Hit FX</span>
                <span>• 1024 PCF Soft Shadows &amp; Synchronous Projectiles</span>
              </div>
            </div>
          )}

          {/* Interactive In-Game Biome & Dome Switcher Menu */}
          {showBiomePicker && (
            <div className="absolute top-10 pointer-events-auto bg-slate-950/95 border border-cyan-500/50 rounded-2xl p-3.5 shadow-2xl shadow-black/80 w-80 z-30 flex flex-col gap-2.5 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                <span className="flex items-center gap-1.5 text-xs font-mono font-bold text-cyan-300">
                  <Globe className="w-3.5 h-3.5 text-cyan-400" /> CHANGE ARENA DOME &amp; BIOME
                </span>
                <button
                  onClick={() => setShowBiomePicker(false)}
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-1.5 max-h-64 overflow-y-auto">
                {BIOME_LIST.map((b) => {
                  const isCurrent = getSafeBiome(hud.currentBiome).id === b.id;
                  return (
                    <button
                      key={b.id}
                      onClick={() => {
                        onSetBiome?.(b.id);
                        setShowBiomePicker(false);
                      }}
                      className={`flex items-center gap-2.5 p-2 rounded-xl border text-left cursor-pointer transition-all bg-gradient-to-r ${b.theme.gradient} ${
                        isCurrent
                          ? 'border-cyan-400 ring-1 ring-cyan-400 text-white font-bold'
                          : `${b.theme.border} text-slate-300 opacity-85 hover:opacity-100`
                      }`}
                    >
                      <span className="text-xl">{b.emoji}</span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-bold leading-tight flex items-center gap-1">
                          {b.name}
                          {isCurrent && <span className="text-[9px] bg-cyan-500 text-slate-950 px-1 rounded font-black">ACTIVE</span>}
                        </span>
                        <span className="text-[10px] text-slate-300 truncate">{b.subtitle}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* DEDICATED TRAINING GROUND HUD or STANDARD MATCH SCORE */}
          {hud.mode === 'training' ? (
            <div className="pointer-events-auto flex flex-col items-center bg-slate-950/90 border border-emerald-500/50 rounded-2xl p-3 shadow-xl shadow-black/50 gap-2 w-full max-w-md sm:max-w-lg">
              <div className="flex items-center justify-between w-full border-b border-slate-800 pb-1.5">
                <span className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-400">
                  <Target className="w-4 h-4 text-emerald-400" />
                  <span>AIM PRACTICE &amp; REFLEX RANGE</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  10M · 25M · 45M LANES
                </span>
              </div>

              {/* Training Stats Bar: Accuracy, Hits, Headshots */}
              <div className="grid grid-cols-3 gap-2 w-full font-mono text-center">
                <div className="bg-slate-900/80 p-1.5 rounded-xl border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">ACCURACY</span>
                  <span className="text-base font-black text-cyan-300 tabular-nums">
                    {hud.trainingStats?.accuracy || 0}%
                  </span>
                  <span className="text-[9px] text-slate-400 block">
                    {hud.trainingStats?.targetsHit || 0} / {hud.trainingStats?.totalShots || 0}
                  </span>
                </div>

                <div className="bg-slate-900/80 p-1.5 rounded-xl border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">BULLSEYES</span>
                  <span className="text-base font-black text-amber-400 tabular-nums">
                    {hud.trainingStats?.headshots || 0}
                  </span>
                  <span className="text-[9px] text-slate-400 block">Crit 100 DMG</span>
                </div>

                <div className="bg-slate-900/80 p-1.5 rounded-xl border border-slate-800">
                  <span className="text-[9px] text-slate-400 block">DRILL SCORE</span>
                  <span className="text-base font-black text-rose-400 tabular-nums">
                    {hud.trainingStats?.drillScore || 0}
                  </span>
                  <span className="text-[9px] text-slate-400 block">
                    {hud.trainingStats?.drillActive ? `⏱️ ${hud.trainingStats?.drillTimeRemaining}s` : 'Ready'}
                  </span>
                </div>
              </div>

              {/* Training Action Buttons Row */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 w-full">
                {/* 30s Reflex Drill Button */}
                {hud.trainingStats?.drillActive ? (
                  <button
                    onClick={onStopDrill}
                    className="flex items-center gap-1 bg-red-600 hover:bg-red-500 text-white font-mono font-bold text-xs px-3 py-1.5 rounded-xl shadow-lg animate-pulse cursor-pointer transition-all"
                  >
                    <span>⏱️ STOP DRILL ({hud.trainingStats.drillTimeRemaining}s)</span>
                  </button>
                ) : (
                  <button
                    onClick={onStartDrill}
                    className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-mono font-black text-xs px-3.5 py-1.5 rounded-xl shadow-md cursor-pointer transition-all active:scale-95"
                    title="Start 30-Second Timed Target Challenge"
                  >
                    <Trophy className="w-3.5 h-3.5 fill-slate-950" />
                    <span>START 30s DRILL</span>
                  </button>
                )}

                {/* Target Speed Toggle */}
                <button
                  onClick={onToggleSpeed}
                  className="flex items-center gap-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-slate-500 text-slate-300 font-mono text-xs px-2.5 py-1.5 rounded-xl cursor-pointer transition-all"
                  title="Toggle target speed: Static, Strafing, or Rapid Flick"
                >
                  <FastForward className="w-3 h-3 text-cyan-400" />
                  <span className="capitalize text-[11px]">
                    Motion: <strong className="text-cyan-300">{hud.trainingStats?.targetSpeedMode || 'moving'}</strong>
                  </span>
                </button>

                {/* Reset Targets & Builds */}
                <button
                  onClick={onResetTargets}
                  className="flex items-center gap-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-slate-500 text-slate-400 hover:text-white font-mono text-xs px-2.5 py-1.5 rounded-xl cursor-pointer transition-all"
                  title="Reset all targets and wipe placed building pieces"
                >
                  <RotateCcw className="w-3 h-3 text-amber-400" />
                  <span className="text-[11px]">Reset Range</span>
                </button>
              </div>

              {/* Last Drill Result Banner */}
              {hud.trainingStats?.lastDrillResult && !hud.trainingStats?.drillActive && (
                <div className="flex items-center justify-between w-full bg-slate-900/90 border border-amber-500/40 px-2.5 py-1 rounded-xl text-[10px] font-mono">
                  <span className="text-slate-300">
                    Last Drill: <strong className="text-amber-400">{hud.trainingStats.lastDrillResult.score} PTS</strong> ({hud.trainingStats.lastDrillResult.accuracy}%)
                  </span>
                  <span className="bg-amber-500 text-slate-950 font-black px-1.5 py-0.5 rounded text-[10px]">
                    {hud.trainingStats.lastDrillResult.rank}-RANK
                  </span>
                </div>
              )}
            </div>
          ) : (
            /* Standard Central Score Card */
            <div className="flex flex-col items-center bg-slate-950/85 border border-slate-700/80 rounded-2xl px-5 py-2 shadow-lg shadow-black/40">
              <div className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-bold">
                {hud.mode === '1v1' ? '1v1 RIVAL DUEL' : hud.mode === 'ffa' ? 'FFA ARENA' : 'BUILD SANDBOX'}
              </div>
              <div className="flex items-center gap-3 font-mono text-xl sm:text-2xl font-black mt-0.5">
                <span className="text-cyan-400 tabular-nums">{hud.playerScore}</span>
                <span className="text-slate-600 text-sm font-normal">VS</span>
                <span className="text-rose-400 tabular-nums">{hud.rivalScore}</span>
              </div>
              {hud.mode !== 'sandbox' && (
                <div className="text-[10px] font-mono text-slate-400">
                  First to <span className="text-amber-400 font-bold">{hud.targetScore}</span> wins
                </div>
              )}
            </div>
          )}

          {/* Owner Admin Panel In-Game Quick Button */}
          {isOwner && onOpenAdmin && (
            <button
              onClick={onOpenAdmin}
              className="pointer-events-auto bg-amber-500 hover:bg-amber-400 text-slate-950 font-black font-mono text-[11px] px-3 py-1 rounded-full shadow-md flex items-center gap-1.5 cursor-pointer uppercase tracking-wider transition-transform active:scale-95"
            >
              <Wrench className="w-3 h-3" />
              <span>👑 ADMIN [F2]</span>
            </button>
          )}
        </div>

        {/* Top-Right: Killfeed & Rival Banter */}
        <div className="flex flex-col items-end gap-1.5 w-60 sm:w-72">
          {/* Killfeed items */}
          {hud.killfeed.map((entry) => (
            <div
              key={entry.id}
              className="bg-slate-950/90 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs font-mono flex items-center gap-2 shadow-md"
            >
              <span className="font-bold text-cyan-400">{entry.killer}</span>
              <span className="text-slate-400">eliminated</span>
              <span className="font-bold text-rose-400">{entry.victim}</span>
              {entry.isHeadshot && (
                <span className="bg-red-500/20 text-red-300 text-[9px] px-1.5 py-0.5 rounded font-bold">
                  HEADSHOT
                </span>
              )}
            </div>
          ))}

          {/* Rival Banter Chat */}
          {hud.recentChat.slice(-2).map((chat) => (
            <div
              key={chat.id}
              className="bg-amber-950/80 border border-amber-600/50 text-amber-200 rounded-xl px-3 py-1 text-xs font-mono shadow-md max-w-full truncate"
            >
              <span className="font-bold text-amber-300">{chat.sender}:</span> "{chat.text}"
            </div>
          ))}
        </div>
      </div>

      {/* CENTER: Dynamic RIVALS Crosshair & Crit Hitmarker */}
      {!hud.isSniperScoped && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            {/* Center Precision Dot */}
            <div
              className={`w-1.5 h-1.5 rounded-full transition-transform ${
                hud.crosshairCrit
                  ? 'bg-amber-400 scale-150 shadow-[0_0_10px_rgba(251,191,36,0.95)]'
                  : hud.crosshairHit
                  ? 'bg-red-500 scale-150'
                  : 'bg-cyan-400'
              }`}
            />

            {/* 4 Dynamic Spread Reticle Ticks */}
            {(() => {
              const gap = Math.max(6, Math.min(34, hud.weaponSpreadPx ?? 12));
              const tickColor = hud.crosshairCrit
                ? 'bg-amber-400'
                : hud.crosshairHit
                ? 'bg-rose-400'
                : hud.isSliding
                ? 'bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                : 'bg-white/85';
              return (
                <>
                  <div
                    className={`absolute w-0.5 h-2 rounded-full transition-transform duration-75 ${tickColor}`}
                    style={{ transform: `translateY(-${gap}px)` }}
                  />
                  <div
                    className={`absolute w-0.5 h-2 rounded-full transition-transform duration-75 ${tickColor}`}
                    style={{ transform: `translateY(${gap}px)` }}
                  />
                  <div
                    className={`absolute h-0.5 w-2 rounded-full transition-transform duration-75 ${tickColor}`}
                    style={{ transform: `translateX(-${gap}px)` }}
                  />
                  <div
                    className={`absolute h-0.5 w-2 rounded-full transition-transform duration-75 ${tickColor}`}
                    style={{ transform: `translateX(${gap}px)` }}
                  />
                </>
              );
            })()}

            {/* Hitmarker X Burst (Gold for Headshot/Crit, Red for Body Hit) */}
            {hud.crosshairHit && (
              <div
                className={`absolute w-6 h-6 border-2 rotate-45 scale-125 animate-ping opacity-90 ${
                  hud.crosshairCrit ? 'border-amber-400' : 'border-red-500'
                }`}
              />
            )}

            {/* Under-Crosshair Reload Progress Bar */}
            {activeWeapon.isReloading && !admin?.infiniteAmmo && (
              <div className="absolute top-8 flex flex-col items-center gap-0.5">
                <div className="w-16 h-1.5 bg-slate-950/90 border border-amber-400/60 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-75"
                    style={{ width: `${Math.round((hud.reloadProgress || 0) * 100)}%` }}
                  />
                </div>
                <span className="text-[9px] font-mono font-black text-amber-300 tracking-wider">
                  RELOADING
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* BOTTOM ROW: Hotbars & Ammo readout */}
      <div className="flex justify-between items-end w-full">
        {/* Bottom-Left: RIVALS Mobility Charges & Camera Tips */}
        <div className="flex flex-col gap-1.5 bg-slate-950/85 border border-slate-700/80 rounded-xl px-3 py-2 text-xs font-mono text-slate-300 shadow-md">
          {/* Dash Charges Gauge */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black text-cyan-300 flex items-center gap-1">
              <Zap className="w-3 h-3 text-cyan-400 fill-cyan-400" />
              DASH [CTRL]
            </span>
            <div className="flex items-center gap-1">
              {Array.from({ length: hud.maxDashCharges ?? 2 }).map((_, i) => {
                const filled = i < (hud.dashCharges ?? 2);
                const recharging = i === (hud.dashCharges ?? 2);
                return (
                  <div
                    key={i}
                    className={`w-6 h-2 rounded-full overflow-hidden border ${
                      filled
                        ? 'bg-cyan-400 border-cyan-200 shadow-[0_0_8px_rgba(34,211,238,0.7)]'
                        : 'bg-slate-800 border-slate-700'
                    }`}
                  >
                    {!filled && recharging && (
                      <div
                        className="h-full bg-cyan-500/70 transition-all duration-75"
                        style={{ width: `${Math.round((hud.dashCooldownPct || 0) * 100)}%` }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[10px]">
            <span
              className={`px-1.5 py-0.5 rounded font-black ${
                hud.isSliding
                  ? 'bg-cyan-500 text-slate-950 shadow-[0_0_10px_rgba(6,182,212,0.75)]'
                  : hud.isCrouching
                  ? 'bg-amber-500/90 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {hud.isSliding
                ? 'SLIDE ATK +30%'
                : hud.isCrouching
                ? 'CROUCH STEALTH'
                : 'HOLD SHIFT: SLIDE/CROUCH'}
            </span>
            <span className="bg-slate-800 px-1.5 py-0.5 rounded text-amber-400 font-bold uppercase">
              {hud.cameraMode} [V]
            </span>
          </div>
          <div className="text-[9px] text-slate-400">
            RMB: ADS/Deflect · ALT: Inspect · Wall-Kick
          </div>
        </div>

        {/* Bottom-Center: Hotbars (Gojo/Sukuna Jujutsu Bar, Weapons & Building) */}
        <div className="flex flex-col items-center gap-2">
          {/* Active Power Rank Badge + Authorized SSS Gojo / Sukuna Sorcerer Dock */}
          <div className={`${isMobileMode ? 'hidden sm:flex' : 'flex'} flex-col gap-1 bg-slate-950/90 border border-slate-700/90 rounded-2xl px-2.5 py-1.5 shadow-xl shadow-black/50 pointer-events-auto`}>
            {/* Compact Power Rank Status Row */}
            <div className="flex items-center justify-center gap-2 text-[10px] font-mono">
              <span
                className={`px-1.5 py-0.5 rounded font-black border ${
                  POWER_RANK_META[elemDef.rank].badgeBg
                } ${POWER_RANK_META[elemDef.rank].badgeBorder}`}
              >
                {elemDef.rank}-CLASS
              </span>
              <span className="font-bold text-white">
                {elemDef?.emoji || '⚡'} {elemDef?.name || 'Earth'}
              </span>
              <span className="text-slate-400">
                {isAdminOrOwner
                  ? '👑 Admin Unlocked'
                  : hud.isPowerLocked
                  ? '🔒 Bound Forever'
                  : `🔓 Unlocked: ${unlockedTierRank}-Class`}
              </span>
            </div>

            {/* Row 1: All 5 Gojo Satoru Limitless Powers (SSS Gojo or Admin/Owner only) */}
            {(hud.canUseGojo || isAdminOrOwner) && (
              <div className="flex items-center justify-center gap-1 flex-wrap">
                <span className="text-[10px] font-mono font-black uppercase tracking-wider text-cyan-300 pr-1">
                  ♾️ GOJO:
                </span>

                {[
                  { key: 'T', label: '🔵 Blue', cd: hud.gojoBlueCooldown, onClick: onCastGojoBlue, style: 'from-sky-950/95 to-cyan-900/90 border-sky-400 text-sky-200', title: 'Lapse: Blue — Gravity Pull Vortex [Key T]' },
                  { key: 'I', label: '🔴 Red', cd: hud.gojoRedCooldown, onClick: onCastGojoRed, style: 'from-red-950/95 to-rose-900/90 border-red-400 text-red-200', title: 'Reversal: Red — Repulsion Shockwave [Key I]' },
                  { key: 'H', label: '🟣 Purple', cd: hud.gojoCooldown, onClick: onCastGojo, style: 'from-purple-950/95 to-indigo-900/90 border-purple-400 text-purple-200', title: 'Hollow Technique: Purple 200% [Key H]' },
                  { key: 'O', label: '♾️ Infinity', cd: hud.gojoInfinityCooldown, onClick: onCastGojoInfinity, style: 'from-cyan-950/95 to-teal-900/90 border-cyan-300 text-cyan-100', title: 'Infinity Barrier (5s Invulnerability + Repel) [Key O]' },
                  { key: 'Y', label: '🌐 Void', cd: hud.gojoDomainCooldown, onClick: onCastGojoDomain, style: 'from-sky-600/35 to-indigo-700/45 border-sky-300 text-white', title: 'Domain Expansion: Infinite Void [Key Y]' },
                ].map((p) => {
                  const onCd = (p.cd || 0) > 0;
                  return (
                    <button
                      key={p.key}
                      onClick={() => p.onClick?.()}
                      disabled={hud.isPlayerFrozen || onCd}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-mono font-bold transition-all ${
                        onCd
                          ? 'bg-zinc-900/80 border-zinc-800 text-zinc-500 cursor-not-allowed'
                          : `bg-gradient-to-r ${p.style} hover:brightness-125 cursor-pointer`
                      }`}
                      title={p.title}
                    >
                      <span className="text-[9px] px-1 rounded bg-slate-900 text-cyan-300 font-black">{p.key}</span>
                      <span>{p.label}</span>
                      {onCd && <span className="text-amber-300 font-black">{Math.ceil(p.cd || 0)}s</span>}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Row 2: All 5 Ryomen Sukuna Shrine Powers (SSS Sukuna or Admin/Owner only) */}
            {(hud.canUseSukuna || isAdminOrOwner) && (
              <div className="flex items-center justify-center gap-1 flex-wrap">
                <span className="text-[10px] font-mono font-black uppercase tracking-wider text-rose-400 pr-1">
                  ⛩️ SUKUNA:
                </span>

                {[
                  { key: 'N', label: '🔪 Dismantle', cd: hud.sukunaDismantleCooldown, onClick: onCastSukunaDismantle, style: 'from-rose-950/95 to-red-900/90 border-rose-400 text-rose-200', title: 'Dismantle Triple Slash [Key N]' },
                  { key: 'M', label: '⚔️ Cleave', cd: hud.sukunaCleaveCooldown, onClick: onCastSukunaCleave, style: 'from-red-950/95 to-crimson-900/90 border-red-400 text-red-200', title: 'Cleave Adaptive Slash Burst [Key M]' },
                  { key: 'P', label: '🔥 Fuga', cd: hud.sukunaFugaCooldown, onClick: onCastSukunaFuga, style: 'from-orange-950/95 to-red-900/90 border-orange-400 text-amber-200', title: 'Divine Flame: Open (Fuga) [Key P]' },
                  { key: 'L', label: '💉 RCT Heal', cd: hud.sukunaRctCooldown, onClick: onCastSukunaRCT, style: 'from-pink-950/95 to-rose-900/90 border-pink-400 text-pink-200', title: 'Reverse Cursed Technique (+85 HP + Cleanse) [Key L]' },
                  { key: 'K', label: '⛩️ Shrine', cd: hud.sukunaDomainCooldown, onClick: onCastSukunaDomain, style: 'from-red-700/45 to-black/85 border-red-400 text-white', title: 'Domain Expansion: Malevolent Shrine [Key K]' },
                ].map((p) => {
                  const onCd = (p.cd || 0) > 0;
                  const disabled = (p.key !== 'L' && hud.isPlayerFrozen) || onCd;
                  return (
                    <button
                      key={p.key}
                      onClick={() => p.onClick?.()}
                      disabled={disabled}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-mono font-bold transition-all ${
                        onCd
                          ? 'bg-zinc-900/80 border-zinc-800 text-zinc-500 cursor-not-allowed'
                          : `bg-gradient-to-r ${p.style} hover:brightness-125 cursor-pointer`
                      }`}
                      title={p.title}
                    >
                      <span className="text-[9px] px-1 rounded bg-slate-900 text-rose-300 font-black">{p.key}</span>
                      <span>{p.label}</span>
                      {onCd && <span className="text-amber-300 font-black">{Math.ceil(p.cd || 0)}s</span>}
                    </button>
                  );
                })}

                <button
                  onClick={() => onCastSukuna?.()}
                  disabled={hud.isPlayerFrozen || (hud.sukunaCooldown || 0) > 0}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded-lg border text-[9px] font-mono font-bold transition-all ${
                    (hud.sukunaCooldown || 0) > 0
                      ? 'bg-zinc-900/80 border-zinc-800 text-zinc-500 cursor-not-allowed'
                      : 'bg-red-950/80 border-red-500/60 text-red-200 hover:brightness-125 cursor-pointer'
                  }`}
                  title="Sukuna Combo: Dismantle + Fuga [Key J]"
                >
                  <span className="text-rose-300 font-black">J</span>
                  <span>Combo</span>
                </button>
              </div>
            )}

            {/* Row 3: 3D SSS Final Form Transformation Awakening */}
            {(hud.canUseFinalForm || isAdminOrOwner) && (
              <div className="flex items-center justify-center gap-1.5 flex-wrap pt-0.5 border-t border-slate-800/80">
                {hud.finalFormActive ? (
                  <div
                    className={`flex items-center gap-2 px-3 py-1 rounded-lg border text-[10px] font-mono font-black ${
                      hud.finalFormVariant === 'sukuna'
                        ? 'bg-red-950 border-red-400 text-red-100'
                        : 'bg-cyan-950 border-cyan-300 text-cyan-100'
                    }`}
                  >
                    <span>{hud.finalFormVariant === 'sukuna' ? '⛩️' : '♾️'}</span>
                    <span>
                      3D FINAL FORM ACTIVE · {(hud.finalFormTimeRemaining || 0).toFixed(1)}s
                    </span>
                    <span className="text-emerald-300">+6 HP/s · 2x CD</span>
                  </div>
                ) : isAdminOrOwner ? (
                  <>
                    <span className="text-[10px] font-mono font-black uppercase tracking-wider text-amber-300">
                      ✨ FINAL FORM [F3 / ~]:
                    </span>
                    <button
                      onClick={() => onActivateFinalForm?.('gojo')}
                      disabled={hud.isPlayerFrozen || (hud.finalFormCooldown || 0) > 0}
                      className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[10px] font-mono font-black transition-all ${
                        (hud.finalFormCooldown || 0) > 0
                          ? 'bg-zinc-900 border-zinc-800 text-zinc-500 cursor-not-allowed'
                          : 'bg-gradient-to-r from-sky-700 via-indigo-700 to-purple-700 border-cyan-300 text-white hover:brightness-125 cursor-pointer'
                      }`}
                      title="Unleash Gojo Six-Eyes Celestial 3D Final Form [F3 / ~ / ]]"
                    >
                      <span>♾️ Gojo 3D Form</span>
                      {(hud.finalFormCooldown || 0) > 0 && (
                        <span className="text-amber-300">{Math.ceil(hud.finalFormCooldown || 0)}s</span>
                      )}
                    </button>
                    <button
                      onClick={() => onActivateFinalForm?.('sukuna')}
                      disabled={hud.isPlayerFrozen || (hud.finalFormCooldown || 0) > 0}
                      className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[10px] font-mono font-black transition-all ${
                        (hud.finalFormCooldown || 0) > 0
                          ? 'bg-zinc-900 border-zinc-800 text-zinc-500 cursor-not-allowed'
                          : 'bg-gradient-to-r from-red-700 via-rose-800 to-orange-700 border-red-400 text-white hover:brightness-125 cursor-pointer'
                      }`}
                      title="Unleash Sukuna Heian Quad-Arm 3D Final Form [F3 / ~ / ]]"
                    >
                      <span>⛩️ Sukuna 3D Form</span>
                      {(hud.finalFormCooldown || 0) > 0 && (
                        <span className="text-amber-300">{Math.ceil(hud.finalFormCooldown || 0)}s</span>
                      )}
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => onActivateFinalForm?.()}
                    disabled={hud.isPlayerFrozen || (hud.finalFormCooldown || 0) > 0}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-lg border text-[10px] font-mono font-black transition-all ${
                      (hud.finalFormCooldown || 0) > 0
                        ? 'bg-zinc-900 border-zinc-800 text-zinc-500 cursor-not-allowed'
                        : hud.playerElement === 'sukuna'
                        ? 'bg-gradient-to-r from-red-700 via-rose-700 to-orange-600 border-red-300 text-white hover:brightness-125 cursor-pointer'
                        : 'bg-gradient-to-r from-sky-600 via-indigo-600 to-purple-600 border-cyan-300 text-white hover:brightness-125 cursor-pointer'
                    }`}
                    title="Awaken 3D SSS Final Form [F3 / ~ / ]]"
                  >
                    <span className="text-[9px] px-1 rounded bg-slate-900 text-amber-300 font-black">F3 / ~</span>
                    <span>
                      {hud.playerElement === 'sukuna'
                        ? '⛩️ AWAKEN HEIAN 3D FINAL FORM'
                        : '♾️ AWAKEN CELESTIAL 3D FINAL FORM'}
                    </span>
                    {(hud.finalFormCooldown || 0) > 0 && (
                      <span className="text-amber-300">{Math.ceil(hud.finalFormCooldown || 0)}s</span>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Studs Resource Display */}
          <div className="flex items-center gap-2 bg-slate-950/90 border border-amber-500/60 rounded-full px-4 py-1 shadow-md shadow-amber-500/10">
            <div className="w-3.5 h-3.5 rounded-full bg-amber-400 border border-amber-200 flex items-center justify-center text-[9px] font-black text-slate-950">
              S
            </div>
            <span className="text-amber-300 font-mono font-bold text-xs tabular-nums">
              {hud.mode === 'sandbox' || admin?.infiniteStuds ? '∞' : hud.studs} STUDS
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              {hud.isBuildMode ? '(BUILD MODE ON [B])' : '(Q/E/C/Z to build)'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 bg-slate-950/85 border border-slate-700/80 rounded-2xl p-2 shadow-xl shadow-black/50">
            {/* Weapon Hotbar Slots 1-9 & 0 (God Weapon) */}
            <div className="flex flex-wrap sm:flex-nowrap justify-center gap-1 sm:gap-1.5 max-w-[92vw] sm:max-w-none overflow-x-auto">
              {weaponsList.map((wep, idx) => {
                const isActive = !hud.isBuildMode && hud.activeWeaponIndex === idx;
                const isGodWeapon = wep.id === 'godweapon';
                const isLockedGod = isGodWeapon && !isAdminOrOwner;
                const isMagical = wep.id === 'staff' || wep.id === 'grimoire';
                const isAntiFriction = wep.id === 'antifriction' || wep.id === 'artifact';
                const keyDigit = idx === 9 ? '0' : String(idx + 1);
                const shortLabel =
                  wep.id === 'rifle'
                    ? 'Rifle'
                    : wep.id === 'shotgun'
                    ? 'Shotgun'
                    : wep.id === 'sniper'
                    ? 'Sniper'
                    : wep.id === 'rocket'
                    ? 'Rocket'
                    : wep.id === 'katana'
                    ? 'Katana'
                    : wep.id === 'staff'
                    ? '✨ Staff'
                    : wep.id === 'grimoire'
                    ? '📖 Tome'
                    : wep.id === 'antifriction'
                    ? '🌀 Repuls'
                    : wep.id === 'artifact'
                    ? '⚡ Raygun'
                    : '👑 God';

                const activeStyle = isGodWeapon
                  ? 'bg-gradient-to-b from-amber-900/95 to-yellow-950/95 border-amber-300 ring-2 ring-amber-400/70 scale-105 shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                  : isMagical
                  ? 'bg-fuchsia-950/95 border-fuchsia-400 ring-2 ring-fuchsia-500/40 scale-105'
                  : isAntiFriction
                  ? 'bg-emerald-950/95 border-teal-400 ring-2 ring-teal-400/40 scale-105'
                  : 'bg-cyan-950/90 border-cyan-400 ring-2 ring-cyan-500/40 scale-105';

                const idleStyle = isGodWeapon
                  ? isLockedGod
                    ? 'bg-zinc-950/60 border-amber-700/35 opacity-55 hover:opacity-80'
                    : 'bg-amber-950/60 border-amber-500/65 opacity-90 hover:opacity-100'
                  : isMagical
                  ? 'bg-purple-950/50 border-purple-700/70 opacity-85 hover:opacity-100'
                  : isAntiFriction
                  ? 'bg-teal-950/50 border-teal-700/70 opacity-85 hover:opacity-100'
                  : 'bg-slate-900/80 border-slate-700/80 opacity-75 hover:opacity-100';

                return (
                  <button
                    type="button"
                    key={wep.id}
                    onClick={() => {
                      if (isLockedGod) {
                        onOpenWeaponPicker?.();
                      } else {
                        onSelectWeapon?.(idx);
                      }
                    }}
                    title={
                      isLockedGod
                        ? `${wep.name} (Admin & Owner Exclusive)`
                        : `${wep.name} [Key ${keyDigit}]`
                    }
                    className={`pointer-events-auto cursor-pointer flex flex-col items-center justify-between p-1 sm:p-1.5 rounded-xl border w-11 sm:w-14 h-13 sm:h-16 transition-all shrink-0 ${
                      isActive ? activeStyle : idleStyle
                    }`}
                  >
                    <div className="flex justify-between items-center w-full">
                      <span
                        className={`text-[9px] sm:text-[10px] font-mono font-black ${
                          isGodWeapon ? 'text-amber-300' : 'text-slate-400'
                        }`}
                      >
                        {keyDigit}
                      </span>
                      {isActive && (
                        <div
                          className={`w-1.5 h-1.5 rounded-full animate-ping ${
                            isGodWeapon
                              ? 'bg-amber-300'
                              : isMagical
                              ? 'bg-fuchsia-400'
                              : isAntiFriction
                              ? 'bg-emerald-400'
                              : 'bg-cyan-400'
                          }`}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[9px] sm:text-[10px] font-bold text-center truncate w-full ${
                        isGodWeapon ? 'text-amber-200' : 'text-slate-100'
                      }`}
                    >
                      {shortLabel}
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-mono text-slate-300 tabular-nums">
                      {isLockedGod ? '🔒' : wep.id === 'katana' ? '∞' : `${wep.clip}`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:block w-[1px] bg-slate-700 my-1" />

            {/* Tactical Build Hotbar Slots (Q, E, C, Z) */}
            <div className="flex gap-1.5">
              {[
                { type: 'wall', key: 'Q', name: 'Wall', cost: BUILD_COSTS.wall, icon: Box },
                { type: 'ramp', key: 'E', name: 'Ramp', cost: BUILD_COSTS.ramp, icon: ArrowUpRight },
                { type: 'floor', key: 'C', name: 'Floor', cost: BUILD_COSTS.floor, icon: Layers },
                { type: 'bouncePad', key: 'Z', name: 'Pad', cost: BUILD_COSTS.bouncePad, icon: Zap },
              ].map((item) => {
                const isSelected = hud.isBuildMode && hud.activeBuildType === item.type;
                const Icon = item.icon;
                return (
                  <div
                    key={item.type}
                    className={`flex flex-col items-center justify-between p-1.5 sm:p-2 rounded-xl border w-12 sm:w-16 h-14 sm:h-16 transition-all ${
                      isSelected
                        ? 'bg-amber-950/90 border-amber-400 ring-2 ring-amber-500/40 scale-105'
                        : 'bg-slate-900/80 border-slate-700/80 opacity-75'
                    }`}
                  >
                    <div className="flex justify-between items-center w-full">
                      <span className="text-[10px] font-mono font-black text-amber-400">{item.key}</span>
                      <Icon className="w-3 h-3 text-slate-400" />
                    </div>
                    <span className="text-[11px] font-bold text-slate-200">{item.name}</span>
                    <span className="text-[10px] font-mono text-amber-400 font-bold">{item.cost}S</span>
                  </div>
                );
              })}
            </div>

            <div className="hidden sm:block w-[1px] bg-slate-700 my-1" />

            {/* Elemental Power Ability Slot (F) */}
            <button
              onClick={() => onCastElement?.()}
              disabled={hud.isPlayerFrozen || (hud.elementCooldown || 0) > 0}
              className={`pointer-events-auto relative flex flex-col items-center justify-between p-1.5 sm:p-2 rounded-xl border w-12 sm:w-16 h-14 sm:h-16 transition-all ${
                (hud.elementCooldown || 0) > 0
                  ? 'bg-zinc-900/90 border-zinc-700 opacity-80 cursor-not-allowed'
                  : 'bg-gradient-to-b from-amber-500/25 to-orange-500/25 border-amber-400 ring-2 ring-amber-500/40 hover:scale-105 active:scale-95 cursor-pointer shadow-lg shadow-amber-500/20'
              }`}
              title={`Cast Power [F]: ${elemDef?.abilityName || 'Magic'}`}
            >
              <div className="flex justify-between items-center w-full">
                <span className="text-[10px] font-mono font-black text-amber-400">F</span>
                <span className="text-xs">{elemDef?.emoji || '⚡'}</span>
              </div>
              <span
                className="text-[10px] font-black truncate w-full text-center uppercase"
                style={{ color: elemDef?.color || '#f59e0b' }}
              >
                {elemDef?.name.split(':')[0] || 'Power'}
              </span>
              <span className="text-[9px] font-mono font-bold text-zinc-300">
                {(hud.elementCooldown || 0) > 0
                  ? `${Math.ceil(hud.elementCooldown || 0)}s`
                  : 'READY'}
              </span>
              {(hud.elementCooldown || 0) > 0 && (
                <div className="absolute inset-0 bg-black/65 rounded-xl flex items-center justify-center font-mono font-black text-amber-300 text-xs sm:text-sm">
                  {Math.ceil(hud.elementCooldown || 0)}s
                </div>
              )}
            </button>

            {/* Domain Expansion Ultimate Slot (X) */}
            <button
              onClick={() => onCastDomain?.()}
              disabled={hud.isPlayerFrozen || (hud.domainCooldown || 0) > 0}
              className={`pointer-events-auto relative flex flex-col items-center justify-between p-1.5 sm:p-2 rounded-xl border w-12 sm:w-16 h-14 sm:h-16 transition-all ${
                (hud.domainCooldown || 0) > 0
                  ? 'bg-zinc-900/90 border-zinc-700 opacity-80 cursor-not-allowed'
                  : curElement === 'sukuna'
                  ? 'bg-gradient-to-b from-red-600/40 to-rose-950/80 border-red-400 ring-2 ring-red-500/50 hover:scale-105 active:scale-95 cursor-pointer shadow-lg shadow-red-600/30'
                  : curElement === 'gojo'
                  ? 'bg-gradient-to-b from-cyan-500/35 to-purple-900/80 border-cyan-300 ring-2 ring-purple-500/50 hover:scale-105 active:scale-95 cursor-pointer shadow-lg shadow-cyan-500/30'
                  : 'bg-gradient-to-b from-purple-500/30 to-indigo-900/70 border-purple-400 ring-2 ring-purple-500/40 hover:scale-105 active:scale-95 cursor-pointer shadow-lg shadow-purple-500/25'
              }`}
              title={`Domain Expansion [X]: ${elemDef?.domainName || 'Domain Expansion'}`}
            >
              <div className="flex justify-between items-center w-full">
                <span className="text-[10px] font-mono font-black text-cyan-300">X</span>
                <span className="text-xs">
                  {curElement === 'gojo' ? '♾️' : curElement === 'sukuna' ? '⛩️' : '🌐'}
                </span>
              </div>
              <span className="text-[9px] font-black truncate w-full text-center uppercase text-white">
                {curElement === 'gojo' ? 'VOID' : curElement === 'sukuna' ? 'SHRINE' : 'DOMAIN'}
              </span>
              <span className="text-[9px] font-mono font-bold text-cyan-200">
                {(hud.domainCooldown || 0) > 0
                  ? `${Math.ceil(hud.domainCooldown || 0)}s`
                  : 'READY'}
              </span>
              {(hud.domainCooldown || 0) > 0 && (
                <div className="absolute inset-0 bg-black/70 rounded-xl flex items-center justify-center font-mono font-black text-cyan-300 text-xs sm:text-sm">
                  {Math.ceil(hud.domainCooldown || 0)}s
                </div>
              )}
            </button>
          </div>
        </div>

        {/* Bottom-Right: Active Weapon Ammo Readout & Inspect */}
        <div className="flex flex-col items-end bg-slate-950/85 border border-slate-700/80 rounded-2xl p-3 sm:p-4 min-w-[155px] shadow-lg shadow-black/40">
          <div className="flex items-center justify-between gap-2 w-full">
            {onInspectWeapon && !hud.isBuildMode && (
              <button
                type="button"
                onClick={onInspectWeapon}
                className={`pointer-events-auto cursor-pointer px-1.5 py-0.5 rounded text-[9px] font-mono font-black border transition-all ${
                  hud.isInspecting
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                }`}
                title="Inspect Weapon [Left Alt or Middle-Click]"
              >
                ✨ ALT
              </button>
            )}
            <div className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wider truncate max-w-[140px]">
              {activeWeapon.name}
            </div>
          </div>
          <div className="flex items-baseline gap-1 mt-1 font-mono">
            {activeWeapon.id === 'katana' ? (
              <span className="text-2xl sm:text-3xl font-black text-cyan-300">DEFLECT</span>
            ) : (
              <>
                <span className="text-3xl sm:text-4xl font-black text-white tabular-nums">
                  {admin?.infiniteAmmo ? '∞' : activeWeapon.clip}
                </span>
                <span className="text-slate-500 font-bold text-lg">/</span>
                <span className="text-slate-400 text-sm font-semibold tabular-nums">
                  {admin?.infiniteAmmo ? '∞' : activeWeapon.reserve}
                </span>
              </>
            )}
          </div>
          {activeWeapon.isReloading && !admin?.infiniteAmmo && (
            <div className="w-full mt-1">
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{ width: `${Math.round((hud.reloadProgress || 0) * 100)}%` }}
                />
              </div>
              <div className="text-[10px] font-mono text-amber-400 font-bold text-right mt-0.5">
                RELOADING... [R]
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
