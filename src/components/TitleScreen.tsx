/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef } from 'react';
import { GameMode } from '../game/engine';
import { ArenaBiome, BIOME_LIST, getSafeBiome } from '../game/biomes';
import { BOT_CONFIGS } from '../game/botAI';
import { PRESET_SKINS, HeadgearType, CharacterSkin, SssFinalFormVariant } from '../game/character';
import { authManager, UserProfile, RANDOM_PLAYER_NAMES } from '../game/auth';
import {
  ELEMENTAL_POWERS,
  ElementType,
  POWER_RANK_META,
  POWER_RANK_ORDER,
  getSortedPowersByRank,
} from '../game/elements';
import { WEAPON_CONFIGS, WeaponId } from '../game/weapons';
import { SERVER_ROLES, ServerRoleId } from '../game/serverRoles';
import { CosmeticBadgeChip } from './CosmeticBadgeChip';
import { QrCodeGraphic, getDefaultGameWebsiteUrl } from './QrCodeGraphic';
import {
  Volume2,
  VolumeX,
  Shield,
  Swords,
  Box,
  Play,
  User,
  Crosshair,
  Wrench,
  LogIn,
  UserPlus,
  Dices,
  Edit3,
  Radio,
  Zap,
  Flame,
  Target,
  Globe,
  Mountain,
  Sparkles,
  Lock,
  Unlock,
  KeyRound,
  ChevronDown,
  ChevronUp,
  Smartphone,
  Keyboard,
  Gamepad2,
  Layers,
  ArrowUp,
  RotateCcw,
  Check,
  Award,
  Activity,
  Compass,
  BookOpen,
  QrCode,
  Cloud,
} from 'lucide-react';

interface TitleScreenProps {
  onStartMatch: (mode: GameMode, rivalId: string, biome?: ArenaBiome) => void;
  playerSkin: CharacterSkin;
  onSkinChange: (skin: CharacterSkin) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  userProfile: UserProfile;
  onOpenLogin: (tab?: 'login' | 'create' | 'owner') => void;
  onOpenAdmin: () => void;
  onPlayerNameChange: (newName: string) => void;
  isAccessUnlocked?: boolean;
  onOpenPasswordGate?: () => void;
  onLockAccess?: () => void;
  isMobileMode?: boolean;
  onToggleMobileMode?: () => void;
  onOpenDailyChallenges?: () => void;
  onOpenQrShare?: () => void;
  onOpenCloudStorage?: () => void;
  onPreviewFinalForm?: (variant: SssFinalFormVariant | null) => void;
}

const HERO_MODES: { id: GameMode; label: string; emoji: string; tag: string }[] = [
  { id: '1v1', label: '1v1 Duel', emoji: '🤺', tag: 'First to 7' },
  { id: 'ffa', label: '4-Bot FFA', emoji: '🔥', tag: 'First to 10' },
  { id: 'extended', label: '8-Bot Arena', emoji: '⚡', tag: 'First to 15' },
  { id: 'training', label: 'Target Range', emoji: '🎯', tag: 'Flick Drills' },
  { id: 'sandbox', label: 'Sandbox', emoji: '🏗️', tag: 'Infinite Builds' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartMatch,
  playerSkin,
  onSkinChange,
  isMuted,
  onToggleMute,
  userProfile,
  onOpenLogin,
  onOpenAdmin,
  onPlayerNameChange,
  isAccessUnlocked = false,
  onOpenPasswordGate,
  onLockAccess,
  isMobileMode = false,
  onToggleMobileMode,
  onOpenDailyChallenges,
  onOpenQrShare,
  onOpenCloudStorage,
  onPreviewFinalForm,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [selectedMode, setSelectedMode] = useState<GameMode>('1v1');
  const [selectedRivalId, setSelectedRivalId] = useState<string>('noobSlayer');
  const [selectedBiome, setSelectedBiome] = useState<ArenaBiome>('cyber');
  const [activeTab, setActiveTab] = useState<'arena' | 'customizer' | 'profile'>('arena');
  const [nameInputValue, setNameInputValue] = useState<string>(userProfile.username);
  const [previewFinalForm, setPreviewFinalForm] = useState<SssFinalFormVariant | null>(null);

  const activeBiome = getSafeBiome(selectedBiome);
  const activeModeObj = HERO_MODES.find((m) => m.id === selectedMode) || HERO_MODES[0];

  const handleToggleFinalFormPreview = (variant: SssFinalFormVariant | null) => {
    setPreviewFinalForm(variant);
    onPreviewFinalForm?.(variant);
  };

  useEffect(() => {
    setNameInputValue(userProfile.username);
  }, [userProfile.username]);

  useEffect(() => {
    if (userProfile.equippedBiome) {
      setSelectedBiome(getSafeBiome(userProfile.equippedBiome).id);
    }
  }, [userProfile.equippedBiome]);

  const handleLaunchWithPasswordCheck = (mode: GameMode, rivalId: string, biome?: ArenaBiome) => {
    if (!isAccessUnlocked) {
      onOpenPasswordGate?.();
      return;
    }
    onStartMatch(mode, rivalId, getSafeBiome(biome || selectedBiome).id);
  };

  // Keyboard shortcut for starting match
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isAccessUnlocked) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (e.code === 'Space' || e.code === 'Enter') {
        handleLaunchWithPasswordCheck(selectedMode, selectedRivalId, activeBiome.id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAccessUnlocked, onStartMatch, selectedMode, selectedRivalId, activeBiome.id]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop;
    setShowScrollTop(top > 400);
  };

  const scrollToTop = () => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToExtendedHub = () => {
    const el = document.getElementById('extended-hub');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleNameChange = (val: string) => {
    setNameInputValue(val);
    if (val.trim()) {
      onPlayerNameChange(val.trim());
    }
  };

  const rollRandomName = () => {
    const rand = RANDOM_PLAYER_NAMES[Math.floor(Math.random() * RANDOM_PLAYER_NAMES.length)];
    setNameInputValue(rand);
    onPlayerNameChange(rand);
  };

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className="absolute inset-0 overflow-y-auto overflow-x-hidden select-none z-20 scroll-smooth text-white"
    >
      {/* Dynamic Biome Atmospheric Backdrop (Light tint so 3D Stage & Final Form Previews shine clearly) */}
      <div
        className={`fixed inset-0 bg-gradient-to-br ${activeBiome.theme.gradient} opacity-35 pointer-events-none transition-all duration-500 -z-10`}
      />

      {/* ========================================================================= */}
      {/* HERO SECTION (Upgraded Tactical HUD & Interactive Biome Showcase) */}
      {/* ========================================================================= */}
      <section className="min-h-screen w-full flex flex-col items-center justify-between p-4 sm:p-6 md:p-8 relative">
        {/* Top Utility & Account Bar */}
        <header className="w-full max-w-6xl flex flex-wrap justify-between items-center gap-2.5 pointer-events-auto">
          <div className="flex items-center gap-2">
            <span className="text-sm font-mono font-black tracking-wider text-white whitespace-nowrap shrink-0">
              XZALIA ELVIS
            </span>
            <button
              onClick={() => handleLaunchWithPasswordCheck('ffa', 'noobSlayer', activeBiome.id)}
              className="flex items-center gap-1.5 bg-rose-950/90 hover:bg-rose-900 border border-rose-500/50 hover:border-rose-400 text-rose-100 rounded-xl px-3 py-1.5 text-xs font-mono font-bold cursor-pointer shadow-md transition-all active:scale-95 whitespace-nowrap shrink-0"
              title="Instant drop-in to a 4-Bot FFA AI Arena match"
            >
              <span>⚔️ 4-Bot FFA</span>
            </button>
          </div>

          {/* Action Icons & User Account Cluster */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Mobile Mode ON / OFF Switch (Touch <-> Keyboard) */}
            {onToggleMobileMode && (
              <button
                type="button"
                role="switch"
                aria-checked={isMobileMode}
                onClick={onToggleMobileMode}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border font-mono text-xs font-bold cursor-pointer shadow-md transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                  isMobileMode
                    ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                    : 'bg-black/45 border-white/15 text-slate-200 hover:border-white/40'
                }`}
                title="Switch between Mobile Touch Controls (ON) and Keyboard & Mouse (OFF)"
              >
                {isMobileMode ? (
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Keyboard className="w-3.5 h-3.5 text-cyan-400" />
                )}
                <span className="hidden xs:inline">{isMobileMode ? 'Mobile' : 'Keyboard'}</span>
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
              </button>
            )}

            {/* Server Password Access Lock/Unlock */}
            <button
              onClick={isAccessUnlocked ? onLockAccess : onOpenPasswordGate}
              className={`flex items-center gap-1.5 border rounded-xl px-3 py-1.5 text-xs font-mono font-bold cursor-pointer shadow-md transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                isAccessUnlocked
                  ? 'bg-emerald-950/85 border-emerald-500/50 text-emerald-300'
                  : 'bg-amber-950/90 border-amber-400 text-amber-200'
              }`}
              title={
                isAccessUnlocked
                  ? 'Server access is unlocked. Click to re-lock.'
                  : 'Server is password protected. Click to enter passcode.'
              }
            >
              {isAccessUnlocked ? (
                <>
                  <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Unlocked</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>Enter Password</span>
                </>
              )}
            </button>

            {/* Owner Admin Panel Button */}
            {userProfile.role === 'owner' && (
              <button
                onClick={onOpenAdmin}
                className="flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs font-mono px-3 py-1.5 rounded-xl shadow-md cursor-pointer transition-all whitespace-nowrap shrink-0"
                title="Open Owner Admin Panel (F2)"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Admin Panel</span>
              </button>
            )}

            {/* Daily Challenges Button */}
            {onOpenDailyChallenges && (() => {
              const challenges = userProfile.dailyChallenges || [];
              const claimable = challenges.filter((c) => c.completed && !c.claimed).length;
              const done = challenges.filter((c) => c.completed).length;
              return (
                <button
                  onClick={onOpenDailyChallenges}
                  className={`flex items-center gap-1.5 border rounded-xl px-3 py-1.5 text-xs font-mono font-bold cursor-pointer shadow-md transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                    claimable > 0
                      ? 'bg-emerald-950/95 border-emerald-400 text-emerald-200'
                      : 'bg-black/45 hover:bg-black/65 border-white/15 text-amber-200'
                  }`}
                  title="Open Daily Challenges & Cosmetic Badges"
                >
                  <Target className="w-3.5 h-3.5 text-amber-400" />
                  <span>Daily</span>
                  <span className="text-[11px] font-black tabular-nums opacity-90">
                    {userProfile.isLoggedIn
                      ? claimable > 0
                        ? `(${claimable} Claim)`
                        : `(${done}/${challenges.length || 3})`
                      : '(Login)'}
                  </span>
                </button>
              );
            })()}

            {/* Cloud Database & File Vault Button */}
            {onOpenCloudStorage && (
              <button
                onClick={onOpenCloudStorage}
                className="flex items-center gap-1.5 bg-black/45 hover:bg-black/65 border border-white/15 hover:border-emerald-400/60 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-emerald-200 hover:text-white cursor-pointer shadow-md transition-all whitespace-nowrap shrink-0"
                title="Open Server Database, Data Storage & File Cloud"
              >
                <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                <span>Cloud &amp; DB</span>
              </button>
            )}

            {/* QR Code Share Button */}
            {onOpenQrShare && (
              <button
                onClick={onOpenQrShare}
                className="flex items-center gap-1.5 bg-black/45 hover:bg-black/65 border border-white/15 hover:border-cyan-400/60 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-cyan-200 hover:text-white cursor-pointer shadow-md transition-all whitespace-nowrap shrink-0"
                title="Scan QR Code to open this game website on another device"
              >
                <QrCode className="w-3.5 h-3.5 text-cyan-400" />
                <span>QR</span>
              </button>
            )}

            {/* Log In Button */}
            <button
              onClick={() => onOpenLogin('login')}
              className="flex items-center gap-1.5 bg-black/45 hover:bg-black/65 border border-white/15 hover:border-white/40 rounded-xl px-3 py-1.5 text-xs font-mono font-bold text-slate-100 cursor-pointer shadow-md transition-all whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 text-cyan-400" />
              <span>{userProfile.isLoggedIn ? userProfile.username : 'Log In'}</span>
              {userProfile.equippedBadgeId && (
                <CosmeticBadgeChip badgeId={userProfile.equippedBadgeId} size="xs" />
              )}
            </button>

            {/* Register Button */}
            {!userProfile.isLoggedIn && (
              <button
                onClick={() => onOpenLogin('create')}
                className="flex items-center gap-1.5 bg-white text-slate-950 hover:bg-slate-200 font-black text-xs font-mono px-3 py-1.5 rounded-xl shadow-md cursor-pointer transition-all whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Register</span>
              </button>
            )}

            {/* Sound Mute Toggle */}
            <button
              onClick={onToggleMute}
              className="p-2 rounded-xl bg-black/45 border border-white/15 hover:border-white/40 text-slate-200 hover:text-white cursor-pointer transition-all shadow-md shrink-0"
              title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
            </button>
          </div>
        </header>

        {/* Center Tactical Title & Glassmorphic Main Control Card */}
        <div className="w-full max-w-5xl flex flex-col items-center my-4 sm:my-auto pointer-events-auto">
          {/* Top Biome & Engine Context Line */}
          <div className="mb-3 px-4 py-1.5 rounded-xl bg-slate-950/80 border border-white/15 text-xs font-semibold tracking-wider text-white/90 flex flex-wrap items-center justify-center gap-2">
            <span>Local Arena</span>
            <span aria-hidden="true" className="text-white/40">·</span>
            <span>60 FPS Engine</span>
            <span aria-hidden="true" className="text-white/40">·</span>
            <span style={{ color: activeBiome.theme.accentColor }}>
              {activeBiome.emoji} {activeBiome.name}
            </span>
          </div>

          {/* Main Title */}
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight text-center drop-shadow-[0_0_25px_rgba(255,255,255,0.2)]">
            XZALIA <span style={{ color: activeBiome.theme.accentColor }}>ELVIS</span>
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm md:text-base text-white/75 tracking-widest uppercase text-center">
            Block-Style Tactical 3D Arena · Build &amp; AI Duel
          </p>

          {/* Main Control Card */}
          <div className="mt-6 w-full bg-slate-950/82 border border-white/15 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-5">
            {/* Competitor Identity & Sub-Panel Switcher */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pb-4 border-b border-white/10">
              {/* Player Name Input */}
              <div className="flex items-center gap-2 bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 flex-1 max-w-md">
                <User className="w-4 h-4 shrink-0" style={{ color: activeBiome.theme.accentColor }} />
                <input
                  type="text"
                  value={nameInputValue}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Enter your competitor name..."
                  className="bg-transparent text-sm font-mono font-bold text-white focus:outline-none w-full"
                  maxLength={18}
                />
                <button
                  onClick={rollRandomName}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
                  title="Roll a random player name"
                >
                  <Dices className="w-4 h-4 text-amber-400" />
                </button>
              </div>

              {/* Clean Segmented Switcher: Arena Setup | Skin & Colors | Profile */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-black/45 border border-white/10 self-start md:self-auto">
                <button
                  onClick={() => setActiveTab('arena')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'arena'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Arena Setup
                </button>
                <button
                  onClick={() => setActiveTab('customizer')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'customizer'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Skin &amp; Colors
                </button>
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'profile'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Profile
                </button>
              </div>
            </div>

            {activeTab === 'arena' && (
              <>
                {/* 1. Mode Picker */}
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-widest text-white/60 mb-2.5">
                    1. Select Game Mode
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                    {HERO_MODES.map((m) => {
                      const isActive = selectedMode === m.id;
                      return (
                        <button
                          key={m.id}
                          onClick={() => setSelectedMode(m.id)}
                          className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                            isActive
                              ? 'bg-white/15 border-white/60 scale-[1.02] shadow-lg'
                              : 'bg-white/5 border-white/10 hover:bg-white/10'
                          }`}
                        >
                          <div className="text-2xl mb-1">{m.emoji}</div>
                          <div className="font-bold text-sm leading-tight text-white">{m.label}</div>
                          <div className="text-[11px] text-white/65 mt-0.5">{m.tag}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Biome Showcase */}
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-widest text-white/60 mb-2.5">
                    2. Choose Arena Biome
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {BIOME_LIST.map((biome) => {
                      const isEquipped = activeBiome.id === biome.id;
                      return (
                        <button
                          key={biome.id}
                          onClick={() => setSelectedBiome(biome.id)}
                          className={`relative p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                            isEquipped
                              ? `bg-white/15 ${biome.theme.border} ring-2 ring-white/45 scale-[1.02] shadow-xl`
                              : 'bg-white/5 border-white/10 hover:bg-white/10 opacity-85 hover:opacity-100'
                          }`}
                        >
                          {isEquipped && (
                            <span
                              className="absolute top-2.5 right-2.5 text-[10px] font-black uppercase px-2 py-0.5 rounded-md text-slate-950"
                              style={{ backgroundColor: biome.theme.accentColor }}
                            >
                              Equipped
                            </span>
                          )}
                          <div className="text-2xl mb-1.5">{biome.emoji}</div>
                          <div className="font-bold text-sm leading-snug text-white pr-10">
                            {biome.name}
                          </div>
                          <div className="text-[11px] text-white/65 mt-1 line-clamp-2">
                            {biome.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Rival Competitor Strip (when not Target Range) */}
                {selectedMode !== 'training' && (
                  <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-white/55 mr-1">
                      Rival:
                    </span>
                    {BOT_CONFIGS.map((bot) => {
                      const isGojo = bot.id === 'gojoSatoru';
                      const isSukuna = bot.id === 'ryomenSukuna';
                      const isRivalActive = selectedRivalId === bot.id;
                      return (
                        <button
                          key={bot.id}
                          onClick={() => setSelectedRivalId(bot.id)}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-mono font-bold transition-all cursor-pointer ${
                            isRivalActive
                              ? isGojo
                                ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200 shadow'
                                : isSukuna
                                ? 'bg-red-950/90 border-red-400 text-red-200 shadow'
                                : 'bg-white/20 border-white/60 text-white shadow'
                              : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          {isGojo ? '♾️ ' : isSukuna ? '⛩️ ' : ''}
                          {bot.skin.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* Tab 2: Customizer */}
            {activeTab === 'customizer' && (
              <div className="flex flex-col gap-3 w-full">
                <span className="text-xs font-bold uppercase tracking-widest text-white/60">
                  Torso Color
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    '#2563eb',
                    '#dc2626',
                    '#16a34a',
                    '#eab308',
                    '#9333ea',
                    '#06b6d4',
                    '#f97316',
                    '#ec4899',
                    '#1e293b',
                  ].map((color) => (
                    <button
                      key={color}
                      onClick={() => onSkinChange({ ...playerSkin, torsoColor: color })}
                      style={{ backgroundColor: color }}
                      className={`w-8 h-8 rounded-xl border-2 transition-all cursor-pointer ${
                        playerSkin.torsoColor === color ? 'border-white scale-110 shadow-lg' : 'border-white/20'
                      }`}
                    />
                  ))}
                </div>

                <span className="text-xs font-bold uppercase tracking-widest text-white/60 mt-2">
                  Headgear
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {(['none', 'headphones', 'headband', 'fedora', 'crown', 'helmet'] as HeadgearType[]).map((gear) => (
                    <button
                      key={gear}
                      onClick={() => onSkinChange({ ...playerSkin, headgear: gear })}
                      className={`p-2 rounded-xl border text-center text-xs capitalize font-bold transition-all cursor-pointer ${
                        playerSkin.headgear === gear
                          ? 'bg-white/20 border-white/60 text-white shadow'
                          : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      {gear}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 3: Player Profile */}
            {activeTab === 'profile' && (
              <div className="flex flex-col gap-3 w-full font-mono">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-lg text-white border-2 border-white/30 shadow-inner"
                      style={{ backgroundColor: playerSkin.torsoColor }}
                    >
                      {userProfile.username[0]?.toUpperCase() || 'P'}
                    </div>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-black text-white">{userProfile.username}</span>
                        <span className="text-xs text-cyan-300 font-bold uppercase">
                          · {userProfile.role}
                        </span>
                        {userProfile.equippedBadgeId && (
                          <CosmeticBadgeChip badgeId={userProfile.equippedBadgeId} size="xs" />
                        )}
                      </div>
                      <span className="text-xs text-white/65">
                        {userProfile.title} · Level {userProfile.level} ({userProfile.xp} XP)
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {onOpenCloudStorage && (
                      <button
                        onClick={onOpenCloudStorage}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-bold cursor-pointer transition-all"
                      >
                        ☁️ File Cloud &amp; DB
                      </button>
                    )}
                    {onOpenDailyChallenges && (
                      <button
                        onClick={onOpenDailyChallenges}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-bold cursor-pointer transition-all"
                      >
                        🎯 Daily &amp; Badges
                      </button>
                    )}
                    <button
                      onClick={() => onOpenLogin(userProfile.isLoggedIn ? 'login' : 'create')}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold cursor-pointer transition-all"
                    >
                      {userProfile.isLoggedIn ? 'Switch Account' : 'Save / Create Account'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="bg-black/40 border border-white/10 rounded-xl p-2.5">
                    <span className="text-[10px] text-white/55 block">WINS</span>
                    <span className="text-base font-black text-emerald-400 tabular-nums">{userProfile.wins}</span>
                  </div>
                  <div className="bg-black/40 border border-white/10 rounded-xl p-2.5">
                    <span className="text-[10px] text-white/55 block">ELIMINATIONS</span>
                    <span className="text-base font-black text-rose-400 tabular-nums">{userProfile.kills}</span>
                  </div>
                  <div className="bg-black/40 border border-white/10 rounded-xl p-2.5">
                    <span className="text-[10px] text-white/55 block">RANK POINTS</span>
                    <span className="text-base font-black text-cyan-300 tabular-nums">{userProfile.rankPoints || 0} RP</span>
                  </div>
                  <div className="bg-black/40 border border-white/10 rounded-xl p-2.5">
                    <span className="text-[10px] text-white/55 block">PROFILE STUDS</span>
                    <span className="text-base font-black text-amber-400 tabular-nums">{userProfile.studs}</span>
                  </div>
                </div>

                {/* Power Rank Tier & Permanent Class Binding Summary */}
                {(() => {
                  const isAdmin = userProfile.role === 'admin' || userProfile.role === 'owner';
                  const unlockedIdx = authManager.getUnlockedRankIndex(userProfile);
                  const highestRank = POWER_RANK_ORDER[unlockedIdx] || 'F';
                  const highestMeta = POWER_RANK_META[highestRank];
                  const boundElem = userProfile.elementalPower
                    ? ELEMENTAL_POWERS[userProfile.elementalPower] || null
                    : null;
                  return (
                    <div className="flex flex-col gap-2 bg-black/40 border border-amber-500/30 rounded-xl px-3 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-white/80 font-bold">Power Rank Tier (F → SSS):</span>
                        <span
                          className={`px-2 py-0.5 rounded font-black border ${highestMeta.badgeBg} ${highestMeta.badgeBorder}`}
                        >
                          {isAdmin ? '👑 ALL UNLOCKED (SSS)' : `${highestMeta.label} (+${highestMeta.masteryBonusPct}% DMG)`}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 flex-wrap">
                        {POWER_RANK_ORDER.map((r, idx) => {
                          const meta = POWER_RANK_META[r];
                          const unlocked = isAdmin || idx <= unlockedIdx;
                          return (
                            <span
                              key={r}
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${
                                unlocked
                                  ? `${meta.badgeBg} ${meta.badgeBorder}`
                                  : 'bg-black/50 border-white/10 text-white/35'
                              }`}
                            >
                              {unlocked ? '✓' : '🔒'} {r}
                            </span>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[11px]">
                        <span className="text-white/60">Bound Power Class:</span>
                        {userProfile.isPowerLocked && boundElem ? (
                          <span className="text-amber-300 font-black">
                            🔒 [{boundElem.rank}] {boundElem.emoji} {boundElem.name} (Permanent)
                          </span>
                        ) : isAdmin && boundElem ? (
                          <span className="text-cyan-300 font-bold">
                            👑 [{boundElem.rank}] {boundElem.emoji} {boundElem.name}
                          </span>
                        ) : (
                          <span className="text-emerald-300 font-bold">
                            Unassigned (Press [G] in match to bind)
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Primary Launch CTA Footer */}
            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-sm text-white/80 text-center sm:text-left">
                Active:{' '}
                <strong className="text-white">
                  {activeBiome.emoji} {activeBiome.name}
                </strong>{' '}
                <span className="text-white/50">·</span>{' '}
                <span className="text-white/70">{activeModeObj.label}</span>
              </div>

              <button
                onClick={() => handleLaunchWithPasswordCheck(selectedMode, selectedRivalId, activeBiome.id)}
                className="w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-base tracking-wider uppercase text-slate-950 shadow-xl transition-transform hover:scale-[1.03] active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                style={{ backgroundColor: activeBiome.theme.accentColor }}
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>
                  PLAY {selectedMode === 'training' ? 'RANGE' : selectedMode.toUpperCase()} →
                </span>
              </button>
            </div>
          </div>

          {/* 3D SSS FINAL FORM PREVIEW SWITCHER (Live 3D Stage Showcase) */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 bg-slate-950/82 border border-white/15 rounded-2xl px-3.5 py-2 shadow-xl">
            <span className="text-[11px] font-mono font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5 mr-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>3D SSS Final Form Preview:</span>
            </span>
            <button
              type="button"
              onClick={() => handleToggleFinalFormPreview(null)}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-mono font-bold cursor-pointer transition-all ${
                previewFinalForm === null
                  ? 'bg-white text-slate-950 border-white shadow'
                  : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
              }`}
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => handleToggleFinalFormPreview('gojo')}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-mono font-bold cursor-pointer transition-all ${
                previewFinalForm === 'gojo'
                  ? 'bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-500 text-white border-cyan-200 shadow-lg'
                  : 'bg-indigo-950/70 border-cyan-500/50 text-cyan-200 hover:border-cyan-300'
              }`}
            >
              ♾️ Gojo 3D Final Form
            </button>
            <button
              type="button"
              onClick={() => handleToggleFinalFormPreview('sukuna')}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-mono font-bold cursor-pointer transition-all ${
                previewFinalForm === 'sukuna'
                  ? 'bg-gradient-to-r from-red-600 via-rose-600 to-orange-500 text-white border-red-200 shadow-lg'
                  : 'bg-red-950/70 border-red-500/50 text-red-200 hover:border-red-300'
              }`}
            >
              ⛩️ Sukuna 3D Final Form
            </button>
          </div>
        </div>

        {/* Bottom Scroll-Down Teaser Bar */}
        <div className="w-full max-w-5xl flex flex-wrap items-center justify-between text-xs font-mono text-white/75 px-1 py-1 pointer-events-auto gap-2">
          <span className="flex items-center gap-1.5 text-emerald-300 font-semibold">
            <Zap className="w-3.5 h-3.5" /> 60 FPS Engine · Phone Touch Compatible
          </span>
          <button
            onClick={scrollToExtendedHub}
            className="flex items-center gap-1.5 text-white hover:opacity-80 font-bold cursor-pointer transition-opacity"
          >
            <span>Explore Extended Arenas, Weapons &amp; Powers</span>
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* EXTENDED HUB & CODEX (Scroll Down to Explore Extended App Content) */}
      {/* ========================================================================= */}
      <div id="extended-hub" className="relative w-full max-w-7xl mx-auto px-4 sm:px-8 py-12 flex flex-col gap-16 pointer-events-auto">
        {/* Hub Header */}
        <div className="text-center flex flex-col items-center gap-3">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-950/80 border border-cyan-500/40 text-cyan-300 font-mono text-xs font-bold uppercase tracking-widest">
            <Compass className="w-4 h-4" />
            <span>Xzalia Elvis Arena Archive &amp; Codex</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-black font-mono tracking-tight text-white">
            MASTER THE BATTLEFIELD
          </h2>
          <p className="text-sm sm:text-base font-mono text-slate-400 max-w-2xl">
            Everything you need to dominate the arena: competitive game modes, elemental spellcraft, high-tier weaponry, and mobile touch controls.
          </p>
        </div>

        {/* SECTION 1: ALL COMPETITIVE GAME MODES */}
        <section className="flex flex-col gap-6">
          <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
            <Swords className="w-6 h-6 text-cyan-400" />
            <h3 className="text-xl sm:text-2xl font-black font-mono text-white tracking-wide">
              ARENA GAME MODES
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                {
                  id: '1v1' as GameMode,
                  title: '1v1 Tactical Duel',
                  badge: 'Competitive Matchmaking',
                  icon: '🤺',
                  score: 'First to 7 Eliminations',
                  desc: 'High-stakes head-to-head tactical showdown with high-ground building, fast edits, and weapon switching.',
                  color: 'border-cyan-500/50 hover:border-cyan-400 bg-cyan-950/20',
                },
                {
                  id: 'ffa' as GameMode,
                  title: '4-Combatant Free For All',
                  badge: '⚔️ AI Arena Battle',
                  icon: '🔥',
                  score: 'First to 10 Eliminations',
                  desc: 'All-out chaotic battle royale. 4 rival competitors battle simultaneously in dynamic environmental biomes.',
                  color: 'border-rose-500/50 hover:border-rose-400 bg-rose-950/20',
                },
                {
                  id: 'extended' as GameMode,
                  title: '8-Player Extended Server',
                  badge: '⚡ Max Capacity Arena',
                  icon: '⚡',
                  score: 'First to 15 Eliminations',
                  desc: 'Expanded 8-player lobby packed with elemental burst spells, bounce-pad launches, and rapid building.',
                  color: 'border-amber-500/50 hover:border-amber-400 bg-amber-950/20',
                },
                {
                  id: 'training' as GameMode,
                  title: 'Aim & Reflex Drill Range',
                  badge: 'Practice Facility',
                  icon: '🎯',
                  score: 'Infinite Bullseye Targets',
                  desc: 'Hone your flick shots, recoil tracking, and sniper precision against reactive pop-up targets with timer drills.',
                  color: 'border-emerald-500/50 hover:border-emerald-400 bg-emerald-950/20',
                },
                {
                  id: 'sandbox' as GameMode,
                  title: 'Creative Sandbox',
                  badge: 'Infinite Studs & Free Build',
                  icon: '🏗️',
                  score: 'Endless Creation & Practice',
                  desc: 'Unlimited building studs, infinite ammo, and zero restrictions. Build complex fortresses and practice 90s.',
                  color: 'border-purple-500/50 hover:border-purple-400 bg-purple-950/20',
                },
              ] as const
            ).map((card) => (
              <div
                key={card.id}
                className={`rounded-2xl border-2 p-5 flex flex-col justify-between gap-4 transition-all hover:scale-[1.02] shadow-xl ${card.color}`}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-3xl">{card.icon}</span>
                    <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-slate-300">
                      {card.badge}
                    </span>
                  </div>
                  <h4 className="text-lg font-black font-mono text-white">{card.title}</h4>
                  <p className="text-xs font-mono text-amber-300 font-semibold">{card.score}</p>
                  <p className="text-xs font-mono text-slate-400 leading-relaxed">{card.desc}</p>
                </div>

                <button
                  onClick={() => handleLaunchWithPasswordCheck(card.id, selectedRivalId, activeBiome.id)}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-white text-white font-mono font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Launch Mode</span>
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 2: BIOME DOMES SHOWCASE */}
        <section className="flex flex-col gap-6">
          <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
            <Globe className="w-6 h-6 text-emerald-400" />
            <h3 className="text-xl sm:text-2xl font-black font-mono text-white tracking-wide">
              ENVIRONMENTAL BIOMES ({activeBiome.id.toUpperCase()} EQUIPPED)
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {BIOME_LIST.map((b) => {
              const isEquipped = activeBiome.id === b.id;
              return (
                <div
                  key={b.id}
                  className={`rounded-2xl border-2 p-5 flex flex-col justify-between gap-4 transition-all bg-gradient-to-br ${b.theme.gradient} ${
                    isEquipped ? 'border-cyan-400 ring-2 ring-cyan-500/30 shadow-lg' : `${b.theme.border} opacity-90 hover:opacity-100`
                  }`}
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-3xl">{b.emoji}</span>
                      {isEquipped ? (
                        <span className="text-[10px] font-mono font-black px-2.5 py-1 rounded-full bg-cyan-500 text-slate-950">
                          EQUIPPED
                        </span>
                      ) : (
                        <span
                          className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-950/60 border border-white/10"
                          style={{ color: b.theme.accentColor }}
                        >
                          Arena
                        </span>
                      )}
                    </div>
                    <h4 className="text-lg font-black font-mono text-white">{b.name}</h4>
                    <p className="text-xs font-mono" style={{ color: b.theme.accentColor }}>
                      {b.subtitle}
                    </p>
                    <p className="text-xs font-mono text-slate-300 leading-relaxed">{b.description}</p>
                  </div>

                  <button
                    onClick={() => setSelectedBiome(b.id)}
                    className={`w-full py-2.5 rounded-xl font-mono font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      isEquipped
                        ? 'bg-cyan-500 text-slate-950 shadow-md'
                        : 'bg-slate-950/75 hover:bg-slate-900 border border-white/15 text-white'
                    }`}
                  >
                    {isEquipped ? <Check className="w-3.5 h-3.5" /> : null}
                    <span>{isEquipped ? 'Arena Selected' : 'Equip This Arena'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 3: JUJUTSU & ELEMENTAL POWERS CODEX (F -> SSS) */}
        <section className="flex flex-col gap-6">
          <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
            <Flame className="w-6 h-6 text-amber-400" />
            <h3 className="text-xl sm:text-2xl font-black font-mono text-white tracking-wide">
              F → SSS POWER CLASS CODEX ([F] ABILITY · [X] DOMAIN)
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {getSortedPowersByRank().map((el) => {
              const rankMeta = POWER_RANK_META[el.rank];
              return (
                <div
                  key={el.id}
                  className="rounded-2xl border-2 border-slate-800 hover:border-slate-700 bg-slate-950/85 p-5 flex flex-col justify-between gap-4 shadow-lg"
                  style={{ borderLeftColor: el.themeColor, borderLeftWidth: 4 }}
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-3xl">{el.emoji}</span>
                        <div>
                          <h4 className="text-lg font-black font-mono text-white leading-tight">{el.name}</h4>
                          <span className="text-[10px] font-mono text-slate-400">{el.title}</span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`text-[10px] font-mono font-black px-2 py-0.5 rounded border ${rankMeta.badgeBg} ${rankMeta.badgeBorder}`}
                        >
                          {rankMeta.label}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-cyan-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                          {el.damage} DMG · Lv.{el.unlockLevel}
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-900/80 p-3 rounded-xl border border-slate-800 flex flex-col gap-1">
                      <span className="text-xs font-mono font-bold text-amber-300 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        <span>[F] Active: {el.abilityName}</span>
                      </span>
                      <p className="text-xs font-mono text-slate-300 leading-relaxed">{el.abilityDescription}</p>
                    </div>

                    <div
                      className="p-3 rounded-xl border flex flex-col gap-1"
                      style={{
                        backgroundColor: 'rgba(15, 23, 42, 0.75)',
                        borderColor: `${el.domainColor}66`,
                      }}
                    >
                      <span
                        className="text-xs font-mono font-bold flex items-center justify-between gap-1.5"
                        style={{ color: el.domainColor }}
                      >
                        <span>🌐 [X] Domain: {el.domainName}</span>
                        <span className="text-[10px] text-slate-400">{el.domainCooldown}s CD</span>
                      </span>
                      <p className="text-[11px] font-mono text-slate-300 leading-relaxed">{el.domainDescription}</p>
                    </div>

                    <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-800/80 flex flex-col gap-0.5">
                      <span className="text-[11px] font-mono font-bold text-emerald-300">
                        Passive: {el.passiveName}
                      </span>
                      <p className="text-[11px] font-mono text-slate-400">{el.passiveDescription}</p>
                    </div>

                    {el.finalFormName && el.finalFormDescription && (
                      <div
                        className="p-3 rounded-xl border flex flex-col gap-1"
                        style={{
                          backgroundColor:
                            el.id === 'sukuna' ? 'rgba(69, 10, 10, 0.72)' : 'rgba(15, 23, 66, 0.72)',
                          borderColor: `${el.themeColor}88`,
                        }}
                      >
                        <span className="text-xs font-mono font-black text-amber-300 flex items-center justify-between gap-1.5">
                          <span>✨ [F3 / ~] 3D Final Form: {el.finalFormName}</span>
                        </span>
                        <p className="text-[11px] font-mono text-slate-200 leading-relaxed">
                          {el.finalFormDescription}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 4: WEAPONS ARSENAL & STATS */}
        <section className="flex flex-col gap-6">
          <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
            <Crosshair className="w-6 h-6 text-cyan-400" />
            <h3 className="text-xl sm:text-2xl font-black font-mono text-white tracking-wide">
              WEAPONS ARSENAL &amp; COMBAT STATS
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(Object.keys(WEAPON_CONFIGS) as WeaponId[]).map((wId, idx) => {
              const wep = WEAPON_CONFIGS[wId];
              const isGod = wep.category === 'god';
              const isMagical = wep.category === 'magical';
              const isAntiFriction = wep.category === 'antifriction';
              const slotLabel = idx === 9 ? '0' : String(idx + 1);
              return (
                <div
                  key={wId}
                  className={`rounded-2xl border-2 p-5 flex flex-col justify-between gap-4 shadow-lg ${
                    isGod
                      ? 'border-amber-400/75 hover:border-amber-300 bg-gradient-to-br from-amber-950/50 via-yellow-950/30 to-slate-950/80 shadow-amber-500/20'
                      : isMagical
                      ? 'border-fuchsia-500/40 hover:border-fuchsia-400 bg-purple-950/30'
                      : isAntiFriction
                      ? 'border-teal-500/40 hover:border-teal-400 bg-teal-950/25'
                      : 'border-slate-800 hover:border-slate-700 bg-slate-950/70'
                  }`}
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-lg font-black font-mono text-white flex items-center gap-1.5">
                        <span className={`text-xs ${isGod ? 'text-amber-300' : 'text-slate-500'}`}>
                          [{slotLabel}]
                        </span>
                        <span>{isGod ? `👑 ${wep.name}` : wep.name}</span>
                      </h4>
                      <span
                        className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded border shrink-0 ${
                          isGod
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : isMagical
                            ? 'bg-fuchsia-950/80 border-fuchsia-400/60 text-fuchsia-300'
                            : isAntiFriction
                            ? 'bg-teal-950/80 border-teal-400/60 text-teal-300'
                            : 'bg-slate-900 border-slate-700 text-cyan-300'
                        }`}
                      >
                        {isGod
                          ? '👑 Admin & Owner Only'
                          : isMagical
                          ? '✨ Magical'
                          : isAntiFriction
                          ? '🌀 Anti-Friction'
                          : wep.category}
                      </span>
                    </div>

                    <p className="text-xs font-mono text-slate-400">{wep.description}</p>

                    {/* Stat Bars */}
                    <div className="flex flex-col gap-2 pt-2 border-t border-slate-800">
                      <div>
                        <div className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                          <span>Base Damage:</span>
                          <span className="font-bold text-amber-300">{wep.damage * wep.pelletCount}</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-amber-400 rounded-full"
                            style={{ width: `${Math.min(100, ((wep.damage * wep.pelletCount) / 120) * 100)}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                          <span>Magazine Clip:</span>
                          <span className="font-bold text-cyan-300">{wep.magazineSize} rds</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-cyan-400 rounded-full"
                            style={{ width: `${Math.min(100, (wep.magazineSize / 30) * 100)}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-mono text-slate-300 mb-1">
                          <span>Effective Range:</span>
                          <span className="font-bold text-emerald-300">{wep.range}m</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 rounded-full"
                            style={{ width: `${Math.min(100, (wep.range / 200) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 5: PHONE & MOBILE TOUCH CONTROLS GUIDE */}
        <section className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-3">
              <Smartphone className="w-6 h-6 text-sky-400" />
              <h3 className="text-xl sm:text-2xl font-black font-mono text-white tracking-wide">
                PHONE &amp; MOBILE TOUCH CONTROLS
              </h3>
            </div>
            {onToggleMobileMode && (
              <button
                type="button"
                role="switch"
                aria-checked={isMobileMode}
                onClick={onToggleMobileMode}
                className={`flex items-center gap-2.5 px-4 py-2 rounded-xl border font-mono text-xs font-black cursor-pointer transition-all active:scale-95 ${
                  isMobileMode
                    ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                    : 'bg-slate-900 border-cyan-500/60 text-cyan-200'
                }`}
              >
                <span>{isMobileMode ? '📱 Mobile Mode: ON' : '⌨️ Keyboard Mode (Mobile: OFF)'}</span>
                <span
                  className={`relative inline-flex items-center w-11 h-5 rounded-full p-0.5 transition-colors ${
                    isMobileMode ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                      isMobileMode ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-900/60 border border-slate-800 p-6 rounded-3xl shadow-2xl">
            <div className="flex flex-col gap-4">
              <h4 className="text-lg font-black font-mono text-cyan-300 flex items-center gap-2">
                <Gamepad2 className="w-5 h-5" />
                <span>On-Screen Touch Layout</span>
              </h4>
              <p className="text-xs font-mono text-slate-300 leading-relaxed">
                Xzalia Elvis is fully optimized for touchscreens. Play effortlessly on iPhones, Android phones, and tablets with seamless on-screen dual thumb controls.
              </p>

              <div className="flex flex-col gap-3 font-mono text-xs">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center text-cyan-300 shrink-0 font-bold">
                    🕹️
                  </div>
                  <div>
                    <span className="font-bold text-white block">Left Thumb: Virtual Movement Joystick</span>
                    <span className="text-slate-400 text-[11px]">
                      Drag the circular thumb knob in any direction for smooth 360° walking and strafing.
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-400/50 flex items-center justify-center text-purple-300 shrink-0 font-bold">
                    👆
                  </div>
                  <div>
                    <span className="font-bold text-white block">Right Thumb: Look &amp; Aim Drag Area</span>
                    <span className="text-slate-400 text-[11px]">
                      Swipe anywhere across the right half of the screen to smoothly rotate the camera and aim your crosshair.
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <div className="w-8 h-8 rounded-lg bg-rose-500/20 border border-rose-400/50 flex items-center justify-center text-rose-300 shrink-0 font-bold">
                    🔴
                  </div>
                  <div>
                    <span className="font-bold text-white block">Big Primary Fire / Build Trigger</span>
                    <span className="text-slate-400 text-[11px]">
                      Hold or tap the big red button to shoot weapons or instantly place walls, ramps, and bounce pads.
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300 shrink-0 font-bold">
                    🦘
                  </div>
                  <div>
                    <span className="font-bold text-white block">Jump &amp; Glider Launch</span>
                    <span className="text-slate-400 text-[11px]">
                      Tap once to jump, tap twice in the air for double-jump glider drift.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Tactical Building and Tips */}
            <div className="flex flex-col gap-4">
              <h4 className="text-lg font-black font-mono text-amber-300 flex items-center gap-2">
                <Box className="w-5 h-5" />
                <span>Tactical Building &amp; Mobility</span>
              </h4>
              <p className="text-xs font-mono text-slate-300 leading-relaxed">
                Use your earned Studs to construct tactical structures in real time to counter enemy fire and secure high ground.
              </p>

              <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-1">
                  <span className="font-black text-amber-400 flex items-center gap-1.5">
                    <span>🧱</span>
                    <span>Wall (10 Studs)</span>
                  </span>
                  <span className="text-slate-400 text-[11px]">
                    Instant bullet cover. Blocks sniper railguns and shotgun blasts.
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-1">
                  <span className="font-black text-amber-400 flex items-center gap-1.5">
                    <span>📐</span>
                    <span>Ramp (15 Studs)</span>
                  </span>
                  <span className="text-slate-400 text-[11px]">
                    Climb upward rapidly to gain vertical advantage over rivals.
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-1">
                  <span className="font-black text-amber-400 flex items-center gap-1.5">
                    <span>🟫</span>
                    <span>Floor (10 Studs)</span>
                  </span>
                  <span className="text-slate-400 text-[11px]">
                    Skybridge pathways and overhead ceiling protection.
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-1">
                  <span className="font-black text-amber-400 flex items-center gap-1.5">
                    <span>🌀</span>
                    <span>Bounce Pad (30 Studs)</span>
                  </span>
                  <span className="text-slate-400 text-[11px]">
                    High-impulse spring pad. Launches you into the air for glider trickshots.
                  </span>
                </div>
              </div>

              {/* Ready to Play CTA */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-cyan-950/90 to-blue-950/90 border border-cyan-500/40 flex items-center justify-between mt-auto">
                <div>
                  <span className="font-mono font-bold text-white text-sm block">Ready for combat?</span>
                  <span className="font-mono text-xs text-cyan-300">Tap below to jump into the arena now</span>
                </div>
                <button
                  onClick={() => handleLaunchWithPasswordCheck(selectedMode, selectedRivalId, selectedBiome)}
                  className="px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black font-mono text-xs uppercase tracking-wider shadow-lg shadow-cyan-400/30 cursor-pointer active:scale-95 transition-all"
                >
                  Enter Match
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: SERVER ROLES & CLASS ABILITIES */}
        <section className="flex flex-col gap-6">
          <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
            <Award className="w-6 h-6 text-amber-400" />
            <h3 className="text-xl sm:text-2xl font-black font-mono text-white tracking-wide">
              SERVER ROLES &amp; CHARACTER TASKS
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(Object.keys(SERVER_ROLES) as ServerRoleId[]).map((rId) => {
              const r = SERVER_ROLES[rId];
              return (
                <div
                  key={rId}
                  className="rounded-2xl border border-slate-800 bg-slate-950/85 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{r.emoji}</span>
                      <span className="text-[10px] font-mono font-bold text-slate-400 px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                        {r.badge}
                      </span>
                    </div>
                    <h4 className="text-base font-black font-mono text-white">{r.name}</h4>
                    <p className="text-xs font-mono text-slate-400 leading-relaxed">{r.description}</p>
                  </div>

                  <div className="bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 text-[11px] font-mono text-amber-300">
                    <span className="font-bold block text-slate-300 mb-0.5">Role Task:</span>
                    <span>{r.taskTemplate.title}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 7: LOCAL ENGINE SPECS & ARENA STATUS */}
        <section className="border border-slate-800/80 rounded-3xl p-6 bg-slate-950/70 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-black font-mono text-white">XZALIA ELVIS ENGINE</h4>
              <p className="text-xs font-mono text-slate-400">WebGL Three.js PBR Rendering · 60 FPS Fixed Tick</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 font-mono text-xs">
            <div className="flex flex-col">
              <span className="text-slate-500">ARENA STATUS</span>
              <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>LOCAL ARENA · READY</span>
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-500">BOT SIMULATION</span>
              <span className="font-bold text-cyan-300">Local AI Rivals (Instant Tick)</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-500">PLATFORMS</span>
              <span className="font-bold text-amber-300">Desktop &amp; Mobile Phones</span>
            </div>
          </div>
        </section>

        {/* SECTION 8: SCAN & SHARE GAME WEBSITE QR CODE */}
        <section className="border border-cyan-500/40 rounded-3xl p-6 sm:p-7 bg-slate-950 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="flex items-center gap-5 flex-col sm:flex-row text-center sm:text-left">
            <div className="shrink-0">
              <QrCodeGraphic url={getDefaultGameWebsiteUrl()} size={128} />
            </div>
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-black uppercase tracking-widest text-cyan-400">
                <QrCode className="w-3.5 h-3.5" />
                <span>SCAN TO PLAY ON ANY DEVICE</span>
              </div>
              <h4 className="text-xl font-black font-mono text-white">
                Share Xzalia Elvis Website QR Code
              </h4>
              <p className="text-xs font-mono text-slate-300 leading-relaxed">
                Point your phone or tablet camera at this QR code to open the game website right away and invite friends to play.
              </p>
              <p className="text-[11px] font-mono text-cyan-300 break-all">
                {getDefaultGameWebsiteUrl()}
              </p>
            </div>
          </div>

          {onOpenQrShare && (
            <button
              onClick={onOpenQrShare}
              className="shrink-0 flex items-center gap-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs font-mono px-5 py-3.5 rounded-2xl shadow-lg shadow-cyan-500/20 cursor-pointer uppercase tracking-wider transition-all active:scale-95"
            >
              <QrCode className="w-4 h-4" />
              <span>Open Large QR &amp; Download</span>
            </button>
          )}
        </section>

        {/* Footer */}
        <footer className="text-center text-xs font-mono text-slate-500 py-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-3">
          <span>Xzalia Elvis: Build &amp; Duel · Developed for Web &amp; Phones</span>
          <button
            onClick={scrollToTop}
            className="flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 font-bold cursor-pointer"
          >
            <span>Back to Launch Screen</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </footer>
      </div>

      {/* ========================================================================= */}
      {/* FLOATING QUICK PLAY BAR (Visible when scrolled down) */}
      {/* ========================================================================= */}
      {showScrollTop && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-40 flex items-center gap-3 bg-slate-950/95 border-2 border-cyan-500/60 p-2 sm:p-2.5 rounded-2xl shadow-[0_0_35px_rgba(6,182,212,0.4)] animate-in slide-in-from-bottom-5 duration-200 pointer-events-auto">
          {/* Active Mode info */}
          <div className="hidden xs:flex flex-col text-left pl-2">
            <span className="text-[10px] font-mono text-slate-400 uppercase">Selected Mode:</span>
            <span className="text-xs font-mono font-black text-cyan-300">
              {selectedMode.toUpperCase()} ({activeBiome.emoji} {activeBiome.name.split(' ')[0]})
            </span>
          </div>

          {/* Quick Play Button */}
          <button
            onClick={() => handleLaunchWithPasswordCheck(selectedMode, selectedRivalId, activeBiome.id)}
            className="flex items-center gap-2 bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-black text-xs font-mono px-4 py-2.5 rounded-xl shadow-lg shadow-cyan-500/25 cursor-pointer uppercase tracking-wider active:scale-95 transition-all"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>PLAY NOW</span>
          </button>

          {/* Back to Top */}
          <button
            onClick={scrollToTop}
            className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 cursor-pointer transition-colors"
            title="Scroll to Top"
          >
            <ChevronUp className="w-4 h-4 text-cyan-400" />
          </button>
        </div>
      )}
    </div>
  );
};
