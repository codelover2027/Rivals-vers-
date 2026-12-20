/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { GameEngine, GameState, GameMode, GameHUDState } from './game/engine';
import { ArenaBiome, getSafeBiome } from './game/biomes';
import { PRESET_SKINS, CharacterSkin } from './game/character';
import { soundManager } from './game/audio';
import { authManager, RankUnlockNotification, UserProfile } from './game/auth';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { PauseModal } from './components/PauseModal';
import { EndGameModal } from './components/EndGameModal';
import { LoginModal } from './components/LoginModal';
import { AdminPanel } from './components/AdminPanel';
import { AdminChatConsole } from './components/AdminChatConsole';
import { ElementalPickerModal } from './components/ElementalPickerModal';
import { WeaponPickerModal } from './components/WeaponPickerModal';
import { ServerRosterModal } from './components/ServerRosterModal';
import { ServerAccessGateModal } from './components/ServerAccessGateModal';
import { MobileControls } from './components/MobileControls';
import { DailyChallengesModal } from './components/DailyChallengesModal';
import { QrShareModal } from './components/QrShareModal';
import { CloudStorageModal } from './components/CloudStorageModal';
import { ElementType } from './game/elements';
import { COSMETIC_BADGES, DailyChallenge } from './game/dailyChallenges';
import { useFirebase } from './firebase';
import {
  DEFAULT_SERVER_ID,
  PlayerCloudPreferences,
  ensureServerState,
  loadOrCreatePlayerCloudData,
  recordMatchToServerDb,
  savePlayerCloudData,
} from './game/cloudService';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [playerSkin, setPlayerSkin] = useState<CharacterSkin>(() => {
    const p = authManager.getProfile();
    return {
      ...PRESET_SKINS.classic,
      name: p.username || PRESET_SKINS.classic.name,
      torsoColor: p.avatarColor || PRESET_SKINS.classic.torsoColor,
      headgear: p.headgear || (p.role === 'owner' ? 'crown' : PRESET_SKINS.classic.headgear),
    };
  });
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [cameraMode, setCameraMode] = useState<'fps' | 'tps'>('fps');
  const [lastGameMode, setLastGameMode] = useState<GameMode>('1v1');
  const [lastRivalId, setLastRivalId] = useState<string>('noobSlayer');
  const [lastBiome, setLastBiome] = useState<ArenaBiome>('cyber');

  // Mobile Touch Mode ON/OFF switch (auto-detects phones by default, persisted in localStorage)
  const [isMobileMode, setIsMobileMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('xzalia_mobile_mode');
      if (saved === 'true') return true;
      if (saved === 'false') return false;
      if (typeof navigator !== 'undefined') {
        const isTouchDevice =
          /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ||
          (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);
        return isTouchDevice;
      }
    } catch {
      // Safe fallback
    }
    return false;
  });

  // Auth & Admin state
  const [userProfile, setUserProfile] = useState<UserProfile>(authManager.getProfile());
  const [isLoginOpen, setIsLoginOpen] = useState<boolean>(false);
  const [loginModalTab, setLoginModalTab] = useState<'login' | 'create' | 'owner'>('login');
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [isElementPickerOpen, setIsElementPickerOpen] = useState<boolean>(false);
  const [isWeaponPickerOpen, setIsWeaponPickerOpen] = useState<boolean>(false);
  const [isServerRosterOpen, setIsServerRosterOpen] = useState<boolean>(false);
  const [isDailyChallengesOpen, setIsDailyChallengesOpen] = useState<boolean>(false);
  const { authReady, firebaseUser, isVerified } = useFirebase();
  const [isQrShareOpen, setIsQrShareOpen] = useState<boolean>(false);
  const [isCloudStorageOpen, setIsCloudStorageOpen] = useState<boolean>(false);
  const [dailyToast, setDailyToast] = useState<DailyChallenge | null>(null);
  const [dailyLoginBatch, setDailyLoginBatch] = useState<DailyChallenge[] | null>(() => {
    const batch = authManager.getRecentDailyLoginBatch();
    if (batch) authManager.clearRecentDailyLoginBatch();
    return batch;
  });
  const dailyToastTimerRef = useRef<number | null>(null);
  const cloudReadyUidRef = useRef<string | null>(null);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const firebaseAuthRef = useRef<{ user: typeof firebaseUser; isVerified: boolean }>({
    user: firebaseUser,
    isVerified,
  });
  firebaseAuthRef.current = { user: firebaseUser, isVerified };
  const prefsRef = useRef<PlayerCloudPreferences>({
    mobileMode: isMobileMode,
    cameraMode,
    muted: isMuted,
  });
  prefsRef.current = { mobileMode: isMobileMode, cameraMode, muted: isMuted };

  // Server Access Gate Password State: Always locked when opening or closing the app
  const [isAccessUnlocked, setIsAccessUnlocked] = useState<boolean>(false);
  const [isPasswordGateOpen, setIsPasswordGateOpen] = useState<boolean>(true);
  const [pendingMatch, setPendingMatch] = useState<{ mode: GameMode; rivalId: string; biome?: ArenaBiome } | null>(null);
  const [recentRankUnlock, setRecentRankUnlock] = useState<RankUnlockNotification | null>(null);

  const [hudState, setHudState] = useState<GameHUDState>({
    health: 100,
    maxHealth: 100,
    shield: 50,
    maxShield: 50,
    studs: 100,
    activeWeaponIndex: 0,
    weapons: [
      { id: 'rifle', name: 'Pulse Rifle', clip: 30, reserve: 150, isReloading: false },
      { id: 'shotgun', name: 'Heavy Pump Shotgun', clip: 6, reserve: 36, isReloading: false },
      { id: 'sniper', name: 'Bolt-Action Rail Sniper', clip: 5, reserve: 20, isReloading: false },
      { id: 'rocket', name: 'Havoc Rocket Launcher', clip: 4, reserve: 16, isReloading: false },
      { id: 'katana', name: 'Cyber Katana / Pickaxe', clip: 1, reserve: 999, isReloading: false },
      { id: 'staff', name: 'Arcane Starlight Staff', clip: 10, reserve: 60, isReloading: false },
      { id: 'grimoire', name: 'Mythic Spell Grimoire', clip: 8, reserve: 48, isReloading: false },
      { id: 'antifriction', name: 'Zero-Friction Repulsor', clip: 6, reserve: 30, isReloading: false },
      { id: 'artifact', name: 'Chrono-Artifact Raygun', clip: 36, reserve: 180, isReloading: false },
      { id: 'godweapon', name: 'Celestial Godslayer', clip: 999, reserve: 9999, isReloading: false },
    ],
    isBuildMode: false,
    activeBuildType: 'wall',
    playerScore: 0,
    rivalScore: 0,
    targetScore: 7,
    killfeed: [],
    recentChat: [],
    crosshairHit: false,
    crosshairCrit: false,
    isSniperScoped: false,
    mode: '1v1',
    cameraMode: 'fps',
    currentBiome: 'cyber',
    dashCharges: 2,
    maxDashCharges: 2,
    dashCooldownPct: 1,
    isSliding: false,
    isCrouching: false,
    isInspecting: false,
    reloadProgress: 0,
    weaponSpreadPx: 14,
    fps: 60,
    ping: 14,
    matchDuration: 0,
    activeRivalsCount: 1,
    playerElement: 'earth',
    unlockedRankIndex: 0,
    isPowerLocked: false,
    canUseGojo: false,
    canUseSukuna: false,
    canUseFinalForm: false,
    finalFormActive: false,
    finalFormTimeRemaining: 0,
    finalFormCooldown: 0,
    elementCooldown: 0,
    elementMaxCooldown: 5.5,
    domainCooldown: 0,
    domainMaxCooldown: 20.0,
    gojoCooldown: 0,
    gojoBlueCooldown: 0,
    gojoRedCooldown: 0,
    gojoInfinityCooldown: 0,
    gojoDomainCooldown: 0,
    playerInfinityTimer: 0,
    sukunaCooldown: 0,
    sukunaDismantleCooldown: 0,
    sukunaCleaveCooldown: 0,
    sukunaFugaCooldown: 0,
    sukunaRctCooldown: 0,
    sukunaDomainCooldown: 0,
    isPlayerFrozen: false,
    serverPlayers: [],
    isExtendedServer: false,
  });

  // Hydrate player cloud save & server database when Google user signs in
  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser || !isVerified) {
      cloudReadyUidRef.current = null;
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const res = await loadOrCreatePlayerCloudData(
          firebaseUser,
          authManager.getProfile(),
          prefsRef.current
        );
        if (cancelled) return;
        authManager.applyCloudProfile(res.profile);
        if (res.profile.equippedBiome) {
          setLastBiome(getSafeBiome(res.profile.equippedBiome).id);
        }
        setIsMobileMode(res.prefs.mobileMode);
        setCameraMode(res.prefs.cameraMode);
        setIsMuted(res.prefs.muted);
        soundManager.setMuted(res.prefs.muted);
        if (engineRef.current) {
          engineRef.current.setMobileMode(res.prefs.mobileMode);
          engineRef.current.setCameraMode(res.prefs.cameraMode);
        }
        await ensureServerState(firebaseUser, DEFAULT_SERVER_ID);
        if (!cancelled) {
          cloudReadyUidRef.current = firebaseUser.uid;
        }
      } catch (err) {
        console.error('Cloud hydration error:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, isVerified]);

  const scheduleCloudSync = (profileToSync: UserProfile) => {
    const activeUser = firebaseAuthRef.current.user;
    if (
      !activeUser ||
      !firebaseAuthRef.current.isVerified ||
      cloudReadyUidRef.current !== activeUser.uid
    ) {
      return;
    }
    if (cloudSyncTimerRef.current) {
      window.clearTimeout(cloudSyncTimerRef.current);
    }
    cloudSyncTimerRef.current = window.setTimeout(() => {
      void savePlayerCloudData(activeUser, profileToSync, prefsRef.current).catch((err) => {
        console.error('Background cloud save error:', err);
      });
    }, 1500);
  };

  // Subscribe to auth manager changes
  useEffect(() => {
    const unsub = authManager.subscribe((profile, skipCloudSync) => {
      setUserProfile(profile);
      setIsAccessUnlocked(authManager.isAccessUnlocked());

      const freshBatch = authManager.getRecentDailyLoginBatch();
      if (freshBatch && freshBatch.length > 0) {
        setDailyLoginBatch(freshBatch);
        authManager.clearRecentDailyLoginBatch();
      } else if (!profile.isLoggedIn) {
        setDailyLoginBatch(null);
      }

      const eqBadge = profile.equippedBadgeId ? COSMETIC_BADGES[profile.equippedBadgeId] : null;
      if (engineRef.current) {
        engineRef.current.setPlayerName(profile.username);
        engineRef.current.setPlayerCosmeticBadge(
          eqBadge ? `${eqBadge.emoji} ${eqBadge.shortTag}` : undefined
        );
        const isAdminOrOwner = profile.role === 'admin' || profile.role === 'owner';
        engineRef.current.setAdminOrOwner(isAdminOrOwner);
        engineRef.current.syncPowerProgression(
          authManager.getUnlockedRankIndex(profile),
          Boolean(profile.isPowerLocked),
          profile.elementalPower
        );
      }
      // Sync saved skin color & headgear from profile
      setPlayerSkin((prev) => {
        const nextName = profile.username;
        const nextColor = profile.avatarColor || (profile.role === 'owner' ? '#f59e0b' : prev.torsoColor);
        const nextHeadgear = profile.headgear || (profile.role === 'owner' ? 'crown' : prev.headgear);
        if (prev.name === nextName && prev.torsoColor === nextColor && prev.headgear === nextHeadgear) {
          return prev;
        }
        const nextSkin = {
          ...prev,
          name: nextName,
          torsoColor: nextColor,
          headgear: nextHeadgear,
        };
        if (engineRef.current) {
          engineRef.current.setPlayerSkin(nextSkin);
        }
        return nextSkin;
      });

      if (!skipCloudSync) {
        scheduleCloudSync(profile);
      }
    });
    return () => {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
      unsub();
    };
  }, []);

  const [webglError, setWebglError] = useState<string | null>(null);

  // Initialize Three.js Game Engine once
  useEffect(() => {
    if (!canvasRef.current) return;

    let engine: GameEngine;
    try {
      engine = new GameEngine(canvasRef.current);
      engineRef.current = engine;
      setWebglError(null);
    } catch (err) {
      console.warn('Game engine fallback notice:', err);
      setWebglError(err instanceof Error ? err.message : 'Graphics engine could not initialize.');
      return;
    }

    // Apply player name, skin, role authorization, mobile control mode & saved power
    const initialProfile = authManager.getProfile();
    engine.setPlayerName(initialProfile.username);
    engine.setPlayerSkin({
      ...PRESET_SKINS.classic,
      name: initialProfile.username,
      torsoColor: initialProfile.avatarColor || PRESET_SKINS.classic.torsoColor,
      headgear: initialProfile.headgear || (initialProfile.role === 'owner' ? 'crown' : PRESET_SKINS.classic.headgear),
    });
    const eqInitBadge = initialProfile.equippedBadgeId
      ? COSMETIC_BADGES[initialProfile.equippedBadgeId]
      : null;
    engine.setPlayerCosmeticBadge(
      eqInitBadge ? `${eqInitBadge.emoji} ${eqInitBadge.shortTag}` : undefined
    );
    engine.setAdminOrOwner(initialProfile.role === 'admin' || initialProfile.role === 'owner');
    engine.setMobileMode(isMobileMode);
    engine.syncPowerProgression(
      authManager.getUnlockedRankIndex(initialProfile),
      Boolean(initialProfile.isPowerLocked),
      initialProfile.elementalPower
    );

    const handleCompletedDailyChallenges = (completedList: DailyChallenge[]) => {
      if (completedList.length === 0) return;
      soundManager.playTaskComplete();
      const first = completedList[0];
      setDailyToast(first);
      if (dailyToastTimerRef.current) {
        window.clearTimeout(dailyToastTimerRef.current);
      }
      dailyToastTimerRef.current = window.setTimeout(() => {
        setDailyToast(null);
      }, 4500);
      completedList.forEach((c) => {
        engine.broadcastChat(
          '🎯 DAILY CHALLENGE',
          `Completed [${c.description}]! Claim +${c.rewardRankPoints} RP${c.rewardBadgeId ? ' + Cosmetic Badge' : ''} in Daily menu!`,
          'announcement',
          'system'
        );
      });
    };

    engine.onHUDUpdate = (newHud) => {
      setHudState(newHud);
    };

    engine.onPlayerKill = () => {
      const unlocked = authManager.recordKill();
      if (unlocked) {
        setRecentRankUnlock(unlocked);
      }
    };

    engine.onChallengeEvent = (type, amount) => {
      const completed = authManager.recordChallengeProgress(type, amount);
      handleCompletedDailyChallenges(completed);
    };

    engine.onStateChange = (newState) => {
      setGameState(newState);
      if (newState !== 'playing') {
        setIsWeaponPickerOpen(false);
        setIsElementPickerOpen(false);
      }
      if (newState === 'victory') {
        const unlocked = authManager.recordWin();
        if (unlocked) {
          setRecentRankUnlock(unlocked);
        }
        const completedWins = authManager.recordChallengeProgress('match_wins', 1);
        handleCompletedDailyChallenges(completedWins);
      }
      if (newState === 'victory' || newState === 'gameover') {
        const activeUser = firebaseAuthRef.current.user;
        if (activeUser && firebaseAuthRef.current.isVerified) {
          const snap = engine.getHUDStateSnapshot();
          const roster = snap.serverPlayers || [];
          const topWinner =
            newState === 'victory'
              ? authManager.getProfile().username
              : roster[0]?.name || 'Rival';
          void recordMatchToServerDb(activeUser, {
            hostName: authManager.getProfile().username,
            mode: snap.mode,
            biome: snap.currentBiome,
            winnerName: topWinner,
            isVictory: newState === 'victory',
            playerScore: snap.playerScore,
            rivalScore: snap.rivalScore,
            durationSec: snap.matchDuration,
            combatantCount: Math.max(1, roster.length),
          }).catch((err) => {
            console.error('Match log error:', err);
          });
        }
      }
    };

    engine.onToggleElementPicker = () => {
      setIsElementPickerOpen((prev) => !prev);
    };

    engine.onToggleWeaponPicker = () => {
      setIsWeaponPickerOpen((prev) => {
        const next = !prev;
        if (!next && engineRef.current && engineRef.current.gameState === 'playing') {
          engineRef.current.requestPointerLock();
        }
        return next;
      });
    };

    engine.onToggleServerRoster = () => {
      setIsServerRosterOpen((prev) => !prev);
    };

    // Keyboard shortcut F2 for Owner Admin Panel
    const handleAdminKey = (e: KeyboardEvent) => {
      if (e.code === 'F2') {
        e.preventDefault();
        if (authManager.isOwner()) {
          setIsAdminOpen((prev) => !prev);
          if (engineRef.current && engineRef.current.gameState === 'playing') {
            engineRef.current.exitPointerLock();
          }
        } else {
          setLoginModalTab('owner');
          setIsLoginOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleAdminKey);

    return () => {
      window.removeEventListener('keydown', handleAdminKey);
      if (dailyToastTimerRef.current) {
        window.clearTimeout(dailyToastTimerRef.current);
      }
      try {
        engine.dispose();
      } catch {
        // Safe disposal
      }
      engineRef.current = null;
    };
  }, []);

  // Lock game whenever the app or window is closed or unloaded
  useEffect(() => {
    const handleCloseOrUnload = () => {
      authManager.lockAccess();
      setIsAccessUnlocked(false);
      setIsPasswordGateOpen(true);
    };

    window.addEventListener('beforeunload', handleCloseOrUnload);
    window.addEventListener('pagehide', handleCloseOrUnload);

    return () => {
      window.removeEventListener('beforeunload', handleCloseOrUnload);
      window.removeEventListener('pagehide', handleCloseOrUnload);
    };
  }, []);

  const handleStartMatch = (mode: GameMode, rivalId: string, biome?: ArenaBiome) => {
    if (!authManager.isAccessUnlocked()) {
      setPendingMatch({ mode, rivalId, biome });
      setIsPasswordGateOpen(true);
      return;
    }

    setLastGameMode(mode);
    setLastRivalId(rivalId);
    const chosenBiome = getSafeBiome(biome || (mode === 'training' ? 'training' : lastBiome)).id;
    setLastBiome(chosenBiome);
    const currentProf = authManager.getProfile();
    if (currentProf.equippedBiome !== chosenBiome) {
      authManager.saveProfile({ ...currentProf, equippedBiome: chosenBiome });
    }
    authManager.clearRecentRankUnlock();
    setRecentRankUnlock(null);
    if (engineRef.current) {
      engineRef.current.setPlayerName(userProfile.username);
      engineRef.current.startMatch(mode, rivalId, chosenBiome);
      setGameState('playing');
    }
  };

  const handleSkinChange = (newSkin: CharacterSkin) => {
    setPlayerSkin(newSkin);
    authManager.updateAvatar(newSkin.torsoColor, newSkin.headgear);
    if (engineRef.current) {
      engineRef.current.setPlayerSkin(newSkin);
    }
  };

  const handlePlayerNameChange = (newName: string) => {
    authManager.setPlayerName(newName);
    if (engineRef.current) {
      engineRef.current.setPlayerName(newName);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    soundManager.setMuted(nextMuted);
  };

  const handleToggleCamera = () => {
    const nextMode = cameraMode === 'fps' ? 'tps' : 'fps';
    setCameraMode(nextMode);
    if (engineRef.current) {
      engineRef.current.setCameraMode(nextMode);
    }
  };

  const handleToggleMobileMode = (forcedValue?: boolean) => {
    setIsMobileMode((prev) => {
      const next = typeof forcedValue === 'boolean' ? forcedValue : !prev;
      try {
        localStorage.setItem('xzalia_mobile_mode', String(next));
      } catch {
        // Ignore storage restrictions
      }
      if (engineRef.current) {
        engineRef.current.setMobileMode(next);
        if (!next && engineRef.current.gameState === 'playing' && !isAdminOpen && !isElementPickerOpen && !isWeaponPickerOpen && !isServerRosterOpen) {
          engineRef.current.requestPointerLock();
        }
      }
      return next;
    });
  };

  const handleResume = () => {
    if (engineRef.current) {
      engineRef.current.gameState = 'playing';
      engineRef.current.requestPointerLock();
      setGameState('playing');
    }
  };

  const handleRestart = () => {
    handleStartMatch(lastGameMode, lastRivalId, lastBiome);
  };

  const handleReturnToTitle = () => {
    if (engineRef.current) {
      engineRef.current.gameState = 'title';
      engineRef.current.exitPointerLock();
      engineRef.current.setCameraMode('fps');
      engineRef.current.setTitleFinalFormPreview(null);
      setGameState('title');
    }
  };

  const handleOpenLogin = (tab: 'login' | 'create' | 'owner' = 'login') => {
    setLoginModalTab(tab);
    setIsLoginOpen(true);
  };

  const handleOpenAdminPanel = () => {
    if (authManager.isOwner()) {
      if (engineRef.current && engineRef.current.gameState === 'playing') {
        engineRef.current.exitPointerLock();
      }
      setIsAdminOpen(true);
    } else {
      setLoginModalTab('owner');
      setIsLoginOpen(true);
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans">
      {/* Isolated Three.js WebGL Canvas Mount Container */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full block touch-none outline-none"
        tabIndex={0}
      />

      {/* WebGL Context Error Recovery Banner */}
      {webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-6 text-center text-white">
          <div className="max-w-md w-full rounded-2xl border border-rose-500/40 bg-slate-900 p-8 shadow-2xl">
            <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-rose-500/20 text-rose-400 text-3xl">
              🎮
            </div>
            <h2 className="text-2xl font-black text-rose-400 mb-2">Graphics Context Alert</h2>
            <p className="text-sm text-slate-300 mb-6 leading-relaxed">
              {webglError}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => window.location.reload()}
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 font-bold text-slate-950 shadow-lg shadow-orange-500/30 hover:brightness-110 active:scale-95 transition-all cursor-pointer"
              >
                🔄 Reload Graphics Engine
              </button>
              <button
                onClick={() => setWebglError(null)}
                className="w-full py-2.5 px-6 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-slate-300 text-xs uppercase tracking-wider cursor-pointer"
              >
                Continue to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Viewport Game Shell Screens */}
      {gameState === 'title' && (
        <TitleScreen
          onStartMatch={handleStartMatch}
          playerSkin={playerSkin}
          onSkinChange={handleSkinChange}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          userProfile={userProfile}
          onOpenLogin={handleOpenLogin}
          onOpenAdmin={handleOpenAdminPanel}
          onPlayerNameChange={handlePlayerNameChange}
          isAccessUnlocked={isAccessUnlocked}
          onOpenPasswordGate={() => setIsPasswordGateOpen(true)}
          onLockAccess={() => {
            authManager.lockAccess();
            setIsAccessUnlocked(false);
            setIsPasswordGateOpen(true);
          }}
          isMobileMode={isMobileMode}
          onToggleMobileMode={() => handleToggleMobileMode()}
          onOpenDailyChallenges={() => setIsDailyChallengesOpen(true)}
          onOpenQrShare={() => setIsQrShareOpen(true)}
          onOpenCloudStorage={() => setIsCloudStorageOpen(true)}
          onPreviewFinalForm={(variant) => engineRef.current?.setTitleFinalFormPreview(variant)}
        />
      )}

      {/* Login Daily Challenges Welcome Banner (Shown on Title Screen when fresh daily tasks are generated) */}
      {gameState === 'title' && dailyLoginBatch && dailyLoginBatch.length > 0 && isAccessUnlocked && (
        <div className="fixed bottom-4 right-4 z-40 max-w-sm w-[calc(100%-2rem)] bg-slate-950 border-2 border-amber-400/80 rounded-2xl p-4 shadow-2xl font-mono">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                🎯 DAILY LOGIN BONUS
              </span>
              <h3 className="text-sm font-black text-white">
                3 Random Daily Challenges Assigned!
              </h3>
            </div>
            <button
              onClick={() => setDailyLoginBatch(null)}
              className="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded bg-slate-800 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <ul className="flex flex-col gap-1.5 text-[11px] text-slate-200 mb-3">
            {dailyLoginBatch.map((ch) => (
              <li key={ch.id} className="flex items-center justify-between gap-2 bg-slate-900 rounded-lg px-2.5 py-1.5 border border-slate-800">
                <span className="truncate">{ch.description}</span>
                <span className="text-amber-300 font-black shrink-0">+{ch.rewardRankPoints} RP</span>
              </li>
            ))}
          </ul>
          <button
            onClick={() => {
              setDailyLoginBatch(null);
              setIsDailyChallengesOpen(true);
            }}
            className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer"
          >
            View Challenges &amp; Rewards
          </button>
        </div>
      )}

      {gameState === 'playing' && (
        <>
          <GameHUD
            hud={hudState}
            userProfile={userProfile}
            onOpenAdmin={handleOpenAdminPanel}
            onToggleChat={() => setIsChatOpen((prev) => !prev)}
            onStartDrill={() => engineRef.current?.startReflexDrill()}
            onStopDrill={() => engineRef.current?.stopReflexDrill()}
            onToggleSpeed={() => engineRef.current?.toggleTargetSpeedMode()}
            onResetTargets={() => engineRef.current?.resetTrainingTargets()}
            onSetBiome={(b: ArenaBiome) => {
              setLastBiome(b);
              engineRef.current?.setBiome(b);
            }}
            onCastElement={() => engineRef.current?.castPlayerElementalPower()}
            onCastDomain={() => engineRef.current?.castPlayerDomainExpansion()}
            onCastGojo={() => engineRef.current?.castGojoPower()}
            onCastGojoBlue={() => engineRef.current?.castGojoBlue()}
            onCastGojoRed={() => engineRef.current?.castGojoRed()}
            onCastGojoInfinity={() => engineRef.current?.castGojoInfinity()}
            onCastGojoDomain={() => engineRef.current?.castGojoDomain()}
            onCastSukuna={() => engineRef.current?.castSukunaPower()}
            onCastSukunaDismantle={() => engineRef.current?.castSukunaDismantle()}
            onCastSukunaCleave={() => engineRef.current?.castSukunaCleave()}
            onCastSukunaFuga={() => engineRef.current?.castSukunaFuga()}
            onCastSukunaRCT={() => engineRef.current?.castSukunaRCT()}
            onCastSukunaDomain={() => engineRef.current?.castSukunaDomain()}
            onOpenElementPicker={() => {
              engineRef.current?.exitPointerLock();
              setIsElementPickerOpen(true);
            }}
            onOpenWeaponPicker={() => {
              engineRef.current?.exitPointerLock();
              setIsWeaponPickerOpen(true);
            }}
            onToggleServerRoster={() => {
              engineRef.current?.exitPointerLock();
              setIsServerRosterOpen((prev) => !prev);
            }}
            onRerollTask={() => engineRef.current?.rerollServerTask()}
            onSelectWeapon={(idx) => engineRef.current?.switchWeapon(idx)}
            onInspectWeapon={() => engineRef.current?.triggerInspect()}
            isMobileMode={isMobileMode}
            onToggleMobileMode={() => handleToggleMobileMode()}
            onOpenDailyChallenges={() => {
              engineRef.current?.exitPointerLock();
              setIsDailyChallengesOpen(true);
            }}
            dailyToast={dailyToast}
            onActivateFinalForm={(variant) => engineRef.current?.activateSssFinalForm(variant)}
          />

          {/* On-Screen Mobile Touch Controls (Shown only when Mobile Mode is ON) */}
          {isMobileMode && (
            <MobileControls
              engine={engineRef.current}
              hud={hudState}
              onPause={() => {
                if (engineRef.current) {
                  engineRef.current.gameState = 'paused';
                  engineRef.current.exitPointerLock();
                  setGameState('paused');
                }
              }}
              onOpenElementPicker={() => {
                engineRef.current?.exitPointerLock();
                setIsElementPickerOpen(true);
              }}
              onOpenWeaponPicker={() => {
                engineRef.current?.exitPointerLock();
                setIsWeaponPickerOpen(true);
              }}
              onSwitchToKeyboard={() => handleToggleMobileMode(false)}
            />
          )}
        </>
      )}

      {/* Local Arena Chat & Command Console (@ and / runner) */}
      {(gameState === 'playing' || gameState === 'paused') && (
        <AdminChatConsole
          engine={engineRef.current}
          userProfile={userProfile}
          recentChat={hudState.recentChat}
          isOpen={isChatOpen}
          onToggleOpen={() => setIsChatOpen((prev) => !prev)}
          onOpenAdminPanel={handleOpenAdminPanel}
        />
      )}

      {/* Elemental Power Selection Modal */}
      {isElementPickerOpen && (
        <ElementalPickerModal
          currentElement={hudState.playerElement || 'earth'}
          userProfile={userProfile}
          onSelectElement={(elem) => {
            const isOwnerOrAdmin = userProfile.role === 'admin' || userProfile.role === 'owner';
            engineRef.current?.setPlayerElement(elem, isOwnerOrAdmin, true);
          }}
          onClose={() => {
            setIsElementPickerOpen(false);
            if (engineRef.current && engineRef.current.gameState === 'playing') {
              engineRef.current.requestPointerLock();
            }
          }}
        />
      )}

      {/* In-Fight Weapon Armory & God Weapon Selector Modal */}
      <WeaponPickerModal
        isOpen={isWeaponPickerOpen}
        activeWeaponIndex={hudState.activeWeaponIndex}
        weapons={hudState.weapons}
        userProfile={userProfile}
        onSelectWeapon={(idx) => {
          engineRef.current?.switchWeapon(idx);
        }}
        onClose={() => {
          setIsWeaponPickerOpen(false);
          if (engineRef.current && engineRef.current.gameState === 'playing') {
            engineRef.current.requestPointerLock();
          }
        }}
      />

      {/* Local Arena Combatant Roster & Leaderboard Modal */}
      {isServerRosterOpen && (
        <ServerRosterModal
          players={hudState.serverPlayers || engineRef.current?.getServerPlayersRoster() || []}
          serverName="Xzalia Elvis Central Arena"
          onOpenCloudStorage={() => setIsCloudStorageOpen(true)}
          onClose={() => {
            setIsServerRosterOpen(false);
            if (engineRef.current && engineRef.current.gameState === 'playing') {
              engineRef.current.requestPointerLock();
            }
          }}
        />
      )}

      {gameState === 'paused' && (
        <PauseModal
          onResume={handleResume}
          onRestart={handleRestart}
          onReturnToTitle={handleReturnToTitle}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          cameraMode={cameraMode}
          onToggleCamera={handleToggleCamera}
          isOwner={userProfile.role === 'owner'}
          onOpenAdmin={handleOpenAdminPanel}
          currentBiome={hudState.currentBiome}
          onSetBiome={(b: ArenaBiome) => {
            setLastBiome(b);
            engineRef.current?.setBiome(b);
          }}
          isMobileMode={isMobileMode}
          onToggleMobileMode={() => handleToggleMobileMode()}
          onOpenDailyChallenges={() => setIsDailyChallengesOpen(true)}
          onOpenQrShare={() => setIsQrShareOpen(true)}
          onOpenCloudStorage={() => setIsCloudStorageOpen(true)}
        />
      )}

      {(gameState === 'victory' || gameState === 'gameover') && (
        <EndGameModal
          isVictory={gameState === 'victory'}
          playerScore={hudState.playerScore}
          rivalScore={hudState.rivalScore}
          userProfile={userProfile}
          recentRankUnlock={recentRankUnlock}
          onPlayAgain={handleRestart}
          onReturnToTitle={handleReturnToTitle}
          onOpenDailyChallenges={() => setIsDailyChallengesOpen(true)}
        />
      )}

      {/* Daily Challenges & Cosmetic Badges Modal */}
      <DailyChallengesModal
        isOpen={isDailyChallengesOpen}
        onClose={() => {
          setIsDailyChallengesOpen(false);
          if (engineRef.current && engineRef.current.gameState === 'playing') {
            engineRef.current.requestPointerLock();
          }
        }}
        userProfile={userProfile}
        onOpenLogin={handleOpenLogin}
      />

      {/* Scannable Website QR Code Modal */}
      <QrShareModal
        isOpen={isQrShareOpen}
        onClose={() => {
          setIsQrShareOpen(false);
          if (engineRef.current && engineRef.current.gameState === 'playing') {
            engineRef.current.requestPointerLock();
          }
        }}
      />

      {/* Account & Login / Create Account Modal */}
      <LoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        currentProfile={userProfile}
        initialTab={loginModalTab}
      />

      {/* Server Database, Data Storage & File Cloud Modal */}
      <CloudStorageModal
        isOpen={isCloudStorageOpen}
        onClose={() => {
          setIsCloudStorageOpen(false);
          if (engineRef.current && engineRef.current.gameState === 'playing') {
            engineRef.current.requestPointerLock();
          }
        }}
        userProfile={userProfile}
        playerSkin={playerSkin}
        prefs={{ mobileMode: isMobileMode, cameraMode, muted: isMuted }}
        currentBiome={lastBiome}
        currentMode={lastGameMode}
        onBiomeChange={(b) => {
          const safe = getSafeBiome(b).id;
          setLastBiome(safe);
          if (engineRef.current && engineRef.current.gameState === 'playing') {
            engineRef.current.setBiome(safe);
          }
        }}
        onSyncNow={async () => {
          if (!firebaseUser) return;
          const profileToSave = { ...authManager.getProfile(), equippedBiome: lastBiome };
          authManager.saveProfile(profileToSave, true);
          await savePlayerCloudData(firebaseUser, profileToSave, prefsRef.current);
        }}
        onRestoreFromCloud={async () => {
          if (!firebaseUser) return;
          const res = await loadOrCreatePlayerCloudData(
            firebaseUser,
            authManager.getProfile(),
            prefsRef.current
          );
          authManager.applyCloudProfile(res.profile);
          if (res.profile.equippedBiome) {
            setLastBiome(getSafeBiome(res.profile.equippedBiome).id);
          }
          setIsMobileMode(res.prefs.mobileMode);
          setCameraMode(res.prefs.cameraMode);
          setIsMuted(res.prefs.muted);
          soundManager.setMuted(res.prefs.muted);
          if (engineRef.current) {
            engineRef.current.setMobileMode(res.prefs.mobileMode);
            engineRef.current.setCameraMode(res.prefs.cameraMode);
          }
        }}
      />

      {/* Owner Admin Panel Modal */}
      <AdminPanel
        isOpen={isAdminOpen}
        onClose={() => {
          setIsAdminOpen(false);
          if (engineRef.current && engineRef.current.gameState === 'playing') {
            engineRef.current.requestPointerLock();
          }
        }}
        engine={engineRef.current}
      />

      {/* Server Access Password Gate Modal - Locks Entire Game Until PIN 2013 is entered */}
      <ServerAccessGateModal
        isOpen={!isAccessUnlocked || isPasswordGateOpen}
        canDismiss={isAccessUnlocked}
        onUnlock={() => {
          setIsAccessUnlocked(true);
          setIsPasswordGateOpen(false);
          if (pendingMatch) {
            const nextMatch = pendingMatch;
            setPendingMatch(null);
            handleStartMatch(nextMatch.mode, nextMatch.rivalId, nextMatch.biome);
          }
        }}
        onClose={() => {
          if (isAccessUnlocked) {
            setIsPasswordGateOpen(false);
            setPendingMatch(null);
          }
        }}
      />
    </div>
  );
}
