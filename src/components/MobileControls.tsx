/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { GameEngine, GameHUDState } from '../game/engine';
import { BuildPieceType } from '../game/building';
import { ELEMENTAL_POWERS } from '../game/elements';
import {
  Crosshair,
  ArrowUp,
  Box,
  Layers,
  Flame,
  RotateCcw,
  Eye,
  Pause,
  Maximize2,
  Minimize2,
  Sword,
  Shield,
  Zap,
  Keyboard,
} from 'lucide-react';

interface MobileControlsProps {
  engine: GameEngine | null;
  hud: GameHUDState;
  onPause: () => void;
  onOpenElementPicker?: () => void;
  onOpenWeaponPicker?: () => void;
  onSwitchToKeyboard?: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  engine,
  hud,
  onPause,
  onOpenElementPicker,
  onOpenWeaponPicker,
  onSwitchToKeyboard,
}) => {
  // Joystick State
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);
  const [isJoystickActive, setIsJoystickActive] = useState(false);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const joystickPointerId = useRef<number | null>(null);
  const joystickCenter = useRef({ x: 0, y: 0 });

  // Look Area State
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });

  // Action States
  const [isFiring, setIsFiring] = useState(false);
  const [isAiming, setIsAiming] = useState(false);

  // Joystick touch handlers
  const handleJoystickStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!joystickBaseRef.current || joystickPointerId.current !== null) return;

    const rect = joystickBaseRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joystickCenter.current = { x: cx, y: cy };
    joystickPointerId.current = e.pointerId;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);

    setIsJoystickActive(true);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joystickPointerId.current) return;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoystickEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joystickPointerId.current) return;
    joystickPointerId.current = null;
    setIsJoystickActive(false);
    setKnobPos({ x: 0, y: 0 });
    engine?.setTouchMoveDir(0, 0);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const maxRadius = 48; // Joystick radius
    const dx = clientX - joystickCenter.current.x;
    const dy = clientY - joystickCenter.current.y;
    const dist = Math.hypot(dx, dy);

    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);

    const knobX = Math.cos(angle) * clampedDist;
    const knobY = Math.sin(angle) * clampedDist;
    setKnobPos({ x: knobX, y: knobY });

    // Normalized move direction: X is strafe (-1 to 1), Y is forward (1 forward, -1 backward)
    const normX = clampedDist > 5 ? knobX / maxRadius : 0;
    const normY = clampedDist > 5 ? -knobY / maxRadius : 0;
    engine?.setTouchMoveDir(normX, normY);
  };

  // Look / Aim swipe area handlers
  const handleLookStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };

    if (engine) {
      engine.rotateCamera(dx * 0.004, dy * 0.004);
    }
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    lookPointerId.current = null;
  };

  // Fire / Build hold
  const handleFireDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    setIsFiring(true);
    engine?.setFiring(true);
  };

  const handleFireUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    setIsFiring(false);
    engine?.setFiring(false);
  };

  const handleJump = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.jump();
  };

  const handleAimToggle = (e: React.PointerEvent) => {
    e.stopPropagation();
    const nextAim = !isAiming;
    setIsAiming(nextAim);
    engine?.setAimingADS(nextAim);
  };

  const handleReload = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.reload();
  };

  const handleToggleBuild = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.toggleBuildMode();
  };

  const handleDash = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.triggerDash();
  };

  const handleSlide = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.triggerSlide(true);
  };

  const handleCrouch = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.toggleMobileCrouch();
  };

  const handleInspect = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.triggerInspect();
  };

  const handleCastElement = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castPlayerElementalPower();
  };

  const handleCastDomain = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castPlayerDomainExpansion();
  };

  const handleCastGojo = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castGojoPower();
  };

  const handleCastGojoBlue = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castGojoBlue();
  };

  const handleCastGojoRed = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castGojoRed();
  };

  const handleCastGojoInfinity = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castGojoInfinity();
  };

  const handleCastGojoDomain = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castGojoDomain();
  };

  const handleCastSukunaDismantle = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castSukunaDismantle();
  };

  const handleCastSukunaCleave = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castSukunaCleave();
  };

  const handleCastSukunaFuga = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castSukunaFuga();
  };

  const handleCastSukunaRCT = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castSukunaRCT();
  };

  const handleCastSukunaDomain = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.castSukunaDomain();
  };

  const handleActivateFinalForm = (e: React.PointerEvent) => {
    e.stopPropagation();
    engine?.activateSssFinalForm();
  };

  const elementDef = hud.playerElement ? ELEMENTAL_POWERS[hud.playerElement] : ELEMENTAL_POWERS.earth;
  const isCooldown = (hud.elementCooldown || 0) > 0;
  const isDomainCooldown = (hud.domainCooldown || 0) > 0;

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-30 flex flex-col justify-between overflow-hidden">
      {/* Top Mobile Quick Controls: Pause, Mobile ON/OFF Switch & Pickers */}
      <div className="flex justify-between items-center p-3 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            onClick={onPause}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/85 border border-slate-700/80 text-white font-mono text-xs font-bold shadow-lg active:scale-95 transition-all"
          >
            <Pause className="w-4 h-4 text-amber-400" />
            <span>PAUSE</span>
          </button>

          {onSwitchToKeyboard && (
            <button
              type="button"
              role="switch"
              aria-checked={true}
              onClick={onSwitchToKeyboard}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-950/90 hover:bg-slate-900 border border-emerald-400 text-emerald-200 font-mono text-xs font-bold shadow-lg active:scale-95 transition-all cursor-pointer"
              title="Turn Mobile Mode OFF and switch to Keyboard & Mouse controls"
            >
              <Keyboard className="w-3.5 h-3.5 text-cyan-300" />
              <span className="text-[11px]">MOBILE:</span>
              <span className="relative inline-flex items-center w-8 h-4 rounded-full bg-emerald-500 p-0.5">
                <span className="w-3 h-3 rounded-full bg-white shadow translate-x-4" />
              </span>
              <span className="text-[10px] font-black text-emerald-300">ON</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hud.studs !== undefined && (
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-950/80 border border-amber-500/40 text-amber-300 font-mono text-xs font-black">
              <span>🪙</span>
              <span>{hud.studs}</span>
            </div>
          )}

          <button
            onClick={() => onOpenWeaponPicker?.()}
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900/85 border border-cyan-500/50 text-cyan-200 font-mono text-xs active:scale-95 transition-all"
          >
            <span>🔫</span>
            <span className="font-bold">WEAPONS</span>
          </button>

          <button
            onClick={() => onOpenElementPicker?.()}
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900/80 border border-cyan-500/40 text-white font-mono text-xs"
          >
            <span>{elementDef?.emoji || '🔥'}</span>
            <span className="font-bold hidden xs:inline">{elementDef?.name || 'Gojo'}</span>
          </button>
        </div>
      </div>

      {/* Center Look Drag Zone (Right side touch swipe area) */}
      <div
        onPointerDown={handleLookStart}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
        className="absolute right-0 top-16 bottom-24 w-1/2 pointer-events-auto touch-none"
        title="Swipe here to aim"
      />

      {/* Bottom Controls Container */}
      <div className="relative w-full p-3 flex justify-between items-end pb-5 pointer-events-none">
        {/* Left Side: Virtual Movement Joystick */}
        <div className="pointer-events-auto pl-2 pb-2">
          <div
            ref={joystickBaseRef}
            onPointerDown={handleJoystickStart}
            onPointerMove={handleJoystickMove}
            onPointerUp={handleJoystickEnd}
            onPointerCancel={handleJoystickEnd}
            className="relative w-32 h-32 rounded-full bg-slate-950/75 border-2 border-slate-700/80 flex items-center justify-center touch-none shadow-[0_0_20px_rgba(0,0,0,0.6)]"
          >
            {/* Direction Arrows */}
            <span className="absolute top-2 text-[10px] font-mono text-slate-500">▲</span>
            <span className="absolute bottom-2 text-[10px] font-mono text-slate-500">▼</span>
            <span className="absolute left-2 text-[10px] font-mono text-slate-500">◀</span>
            <span className="absolute right-2 text-[10px] font-mono text-slate-500">▶</span>

            {/* Draggable Knob */}
            <div
              className={`w-14 h-14 rounded-full border-2 transition-transform duration-75 flex items-center justify-center shadow-lg ${
                isJoystickActive
                  ? 'bg-cyan-500/40 border-cyan-300 scale-110 shadow-[0_0_15px_rgba(6,182,212,0.6)]'
                  : 'bg-slate-800/80 border-slate-600'
              }`}
              style={{
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
              }}
            >
              <div className="w-5 h-5 rounded-full bg-white/70 shadow-inner" />
            </div>
          </div>
        </div>

        {/* Center: Mobile Weapon Quick-Switch Strip (Scrollable across all 10 weapons) */}
        <div className="pointer-events-auto flex items-center gap-1.5 pb-2 max-w-[38vw] sm:max-w-[50vw] overflow-x-auto touch-pan-x px-1">
          {hud.weapons?.map((w, idx) => {
            const isActive = hud.activeWeaponIndex === idx && !hud.isBuildMode;
            const isGodWeapon = w.id === 'godweapon';
            const isLockedGod = isGodWeapon && !engine?.isAdminOrOwner;
            const isMagical = w.id === 'staff' || w.id === 'grimoire';
            const isAntiFriction = w.id === 'antifriction' || w.id === 'artifact';
            const label =
              w.id === 'staff'
                ? '✨Staff'
                : w.id === 'grimoire'
                ? '📖Tome'
                : w.id === 'antifriction'
                ? '🌀Repuls'
                : w.id === 'artifact'
                ? '⚡Raygun'
                : w.id === 'godweapon'
                ? '👑God'
                : w.name.split(' ')[0];
            return (
              <button
                key={w.id}
                onClick={() => {
                  if (isLockedGod) {
                    onOpenWeaponPicker?.();
                  } else {
                    engine?.switchWeapon(idx);
                  }
                }}
                className={`shrink-0 flex flex-col items-center justify-center px-2 py-1.5 rounded-xl border transition-all active:scale-95 ${
                  isActive
                    ? isGodWeapon
                      ? 'bg-amber-950/95 border-amber-300 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.6)] scale-105'
                      : isMagical
                      ? 'bg-fuchsia-950/90 border-fuchsia-400 text-fuchsia-200 shadow-[0_0_12px_rgba(217,70,239,0.5)] scale-105'
                      : isAntiFriction
                      ? 'bg-emerald-950/90 border-teal-400 text-teal-200 shadow-[0_0_12px_rgba(20,184,166,0.5)] scale-105'
                      : 'bg-cyan-950/90 border-cyan-400 text-cyan-200 shadow-[0_0_12px_rgba(6,182,212,0.5)] scale-105'
                    : isGodWeapon
                    ? isLockedGod
                      ? 'bg-zinc-950/60 border-amber-700/35 text-amber-500/60'
                      : 'bg-amber-950/65 border-amber-500/70 text-amber-200'
                    : isMagical
                    ? 'bg-purple-950/60 border-purple-700/70 text-purple-200'
                    : isAntiFriction
                    ? 'bg-teal-950/60 border-teal-700/70 text-teal-200'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <span className="text-[10px] font-black uppercase font-mono whitespace-nowrap">
                  {label}
                </span>
                <span className="text-[9px] font-mono font-bold text-amber-300">
                  {isLockedGod ? '🔒' : w.id === 'katana' ? '∞' : w.clip}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Side: Action Buttons Cluster */}
        <div className="pointer-events-auto pr-2 pb-2 flex flex-col items-end gap-1.5">
          {/* SSS 3D Final Form Awakening Touch Trigger */}
          {hud.canUseFinalForm && (
            <button
              onPointerDown={handleActivateFinalForm}
              disabled={hud.finalFormActive || (hud.finalFormCooldown || 0) > 0}
              className={`px-3 py-1 rounded-xl border-2 font-mono font-black text-[10px] flex items-center gap-1.5 shadow-lg active:scale-95 transition-transform ${
                hud.finalFormActive
                  ? hud.finalFormVariant === 'sukuna'
                    ? 'bg-red-900 border-red-300 text-red-100'
                    : 'bg-indigo-900 border-cyan-300 text-cyan-100'
                  : (hud.finalFormCooldown || 0) > 0
                  ? 'bg-slate-900/75 border-slate-700 text-slate-400'
                  : hud.playerElement === 'sukuna'
                  ? 'bg-gradient-to-r from-red-600 to-orange-600 border-amber-300 text-white'
                  : 'bg-gradient-to-r from-cyan-600 to-purple-600 border-cyan-200 text-white'
              }`}
              title="Awaken 3D SSS Final Form"
            >
              <span>{hud.playerElement === 'sukuna' ? '⛩️' : '♾️'}</span>
              <span>
                {hud.finalFormActive
                  ? `FINAL ${Math.ceil(hud.finalFormTimeRemaining || 0)}s`
                  : (hud.finalFormCooldown || 0) > 0
                  ? `FINAL CD ${Math.ceil(hud.finalFormCooldown || 0)}s`
                  : '✨ 3D FINAL FORM'}
              </span>
            </button>
          )}

          {/* Row 1: All 5 Gojo Satoru Touch Powers (SSS Gojo or Admin/Owner only) */}
          {hud.canUseGojo && (
            <div className="flex items-center gap-1">
              {[
                { emoji: '🔵', label: 'BLUE', cd: hud.gojoBlueCooldown, handler: handleCastGojoBlue, style: 'from-sky-600 to-cyan-700 border-sky-300' },
                { emoji: '🔴', label: 'RED', cd: hud.gojoRedCooldown, handler: handleCastGojoRed, style: 'from-red-600 to-rose-700 border-red-300' },
                { emoji: '🟣', label: 'PURP', cd: hud.gojoCooldown, handler: handleCastGojo, style: 'from-purple-600 to-indigo-700 border-purple-300' },
                { emoji: '♾️', label: 'INF', cd: hud.gojoInfinityCooldown, handler: handleCastGojoInfinity, style: 'from-cyan-500 to-teal-700 border-cyan-200' },
                { emoji: '🌐', label: 'VOID', cd: hud.gojoDomainCooldown, handler: handleCastGojoDomain, style: 'from-sky-500 to-indigo-800 border-sky-200' },
              ].map((b) => {
                const onCd = (b.cd || 0) > 0;
                return (
                  <button
                    key={b.label}
                    onPointerDown={b.handler}
                    disabled={onCd}
                    className={`px-1.5 py-1 rounded-lg border font-mono font-black text-[8px] flex items-center gap-0.5 shadow-md active:scale-90 transition-transform ${
                      onCd
                        ? 'bg-slate-900/60 border-slate-800 text-slate-500 opacity-60'
                        : `bg-gradient-to-r ${b.style} text-white`
                    }`}
                  >
                    <span>{b.emoji}</span>
                    <span>{onCd ? `${Math.ceil(b.cd || 0)}s` : b.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Row 2: All 5 Ryomen Sukuna Touch Powers (SSS Sukuna or Admin/Owner only) */}
          {hud.canUseSukuna && (
            <div className="flex items-center gap-1">
              {[
                { emoji: '🔪', label: 'DISM', cd: hud.sukunaDismantleCooldown, handler: handleCastSukunaDismantle, style: 'from-rose-600 to-red-800 border-rose-300' },
                { emoji: '⚔️', label: 'CLEV', cd: hud.sukunaCleaveCooldown, handler: handleCastSukunaCleave, style: 'from-red-700 to-rose-900 border-red-300' },
                { emoji: '🔥', label: 'FUGA', cd: hud.sukunaFugaCooldown, handler: handleCastSukunaFuga, style: 'from-orange-600 to-red-700 border-amber-300' },
                { emoji: '💉', label: 'RCT', cd: hud.sukunaRctCooldown, handler: handleCastSukunaRCT, style: 'from-pink-600 to-rose-700 border-pink-300' },
                { emoji: '⛩️', label: 'SHRN', cd: hud.sukunaDomainCooldown, handler: handleCastSukunaDomain, style: 'from-rose-700 to-black border-red-400' },
              ].map((b) => {
                const onCd = (b.cd || 0) > 0;
                return (
                  <button
                    key={b.label}
                    onPointerDown={b.handler}
                    disabled={onCd}
                    className={`px-1.5 py-1 rounded-lg border font-mono font-black text-[8px] flex items-center gap-0.5 shadow-md active:scale-90 transition-transform ${
                      onCd
                        ? 'bg-slate-900/60 border-slate-800 text-slate-500 opacity-60'
                        : `bg-gradient-to-r ${b.style} text-white`
                    }`}
                  >
                    <span>{b.emoji}</span>
                    <span>{onCd ? `${Math.ceil(b.cd || 0)}s` : b.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Top action row: Reload, ADS Scope, Build Toggle, Elemental Cast, Domain */}
          <div className="flex items-center gap-2">
            {/* Reload Button */}
            <button
              onPointerDown={handleReload}
              className="w-12 h-12 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center font-mono font-bold text-xs shadow-lg active:scale-90 transition-transform"
              title="Reload Weapon"
            >
              <RotateCcw className="w-5 h-5 text-amber-400" />
            </button>

            {/* Aim Down Sights (ADS) Button */}
            <button
              onPointerDown={handleAimToggle}
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center font-mono font-bold text-xs shadow-lg active:scale-90 transition-transform ${
                isAiming
                  ? 'bg-blue-600 border-blue-400 text-white shadow-[0_0_15px_rgba(59,130,246,0.6)]'
                  : 'bg-slate-900/90 border-slate-700 text-slate-300'
              }`}
              title="Aim Scope"
            >
              <Eye className="w-5 h-5 text-sky-400" />
            </button>

            {/* Build Mode Toggle Button */}
            <button
              onPointerDown={handleToggleBuild}
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center font-mono font-bold text-xs shadow-lg active:scale-90 transition-transform ${
                hud.isBuildMode
                  ? 'bg-amber-600 border-amber-300 text-slate-950 shadow-[0_0_15px_rgba(245,158,11,0.6)]'
                  : 'bg-slate-900/90 border-slate-700 text-slate-300'
              }`}
              title="Toggle Build / Combat"
            >
              <Box className="w-5 h-5 text-amber-400" />
            </button>

            {/* Elemental Power Cast Button */}
            <button
              onPointerDown={handleCastElement}
              disabled={isCooldown}
              className={`w-13 h-13 rounded-2xl border-2 flex flex-col items-center justify-center font-mono font-bold text-xs shadow-lg active:scale-90 transition-transform ${
                isCooldown
                  ? 'bg-slate-900/60 border-slate-800 text-slate-500 opacity-60'
                  : 'bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 border-indigo-400 text-white shadow-[0_0_18px_rgba(168,85,247,0.6)] animate-pulse'
              }`}
              title="Cast Power [F]"
            >
              <span className="text-base">{elementDef?.emoji || '⚡'}</span>
              {isCooldown ? (
                <span className="text-[9px] font-black">{hud.elementCooldown?.toFixed(1)}s</span>
              ) : (
                <span className="text-[8px] font-black uppercase">CAST</span>
              )}
            </button>

            {/* Domain Expansion Cast Button */}
            <button
              onPointerDown={handleCastDomain}
              disabled={isDomainCooldown}
              className={`w-13 h-13 rounded-2xl border-2 flex flex-col items-center justify-center font-mono font-bold text-xs shadow-lg active:scale-90 transition-transform ${
                isDomainCooldown
                  ? 'bg-slate-900/60 border-slate-800 text-slate-500 opacity-60'
                  : hud.playerElement === 'sukuna'
                  ? 'bg-gradient-to-br from-red-700 via-rose-700 to-black border-red-400 text-white shadow-[0_0_20px_rgba(220,38,38,0.75)] animate-pulse'
                  : 'bg-gradient-to-br from-cyan-500 via-indigo-600 to-purple-700 border-cyan-300 text-white shadow-[0_0_20px_rgba(56,189,248,0.75)] animate-pulse'
              }`}
              title={`Domain Expansion [X]: ${elementDef?.domainName || 'Domain'}`}
            >
              <span className="text-base">
                {hud.playerElement === 'gojo' ? '♾️' : hud.playerElement === 'sukuna' ? '⛩️' : '🌐'}
              </span>
              {isDomainCooldown ? (
                <span className="text-[9px] font-black">{Math.ceil(hud.domainCooldown || 0)}s</span>
              ) : (
                <span className="text-[8px] font-black uppercase">DOMAIN</span>
              )}
            </button>
          </div>

          {/* If Build Mode is active: Wall, Floor, Ramp Quick Buttons */}
          {hud.isBuildMode && (
            <div className="flex items-center gap-2 animate-in fade-in slide-in-from-right-4 duration-150">
              {(
                [
                  { type: 'wall' as BuildPieceType, label: 'Wall', icon: '🧱' },
                  { type: 'floor' as BuildPieceType, label: 'Floor', icon: '🟫' },
                  { type: 'ramp' as BuildPieceType, label: 'Ramp', icon: '📐' },
                  { type: 'bouncePad' as BuildPieceType, label: 'Spring', icon: '🌀' },
                ] as const
              ).map((p) => {
                const isSelected = hud.activeBuildType === p.type;
                return (
                  <button
                    key={p.type}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engine?.selectBuildPiece(p.type);
                    }}
                    className={`px-3 py-1.5 rounded-xl border font-mono text-xs font-black flex items-center gap-1 active:scale-95 transition-all ${
                      isSelected
                        ? 'bg-amber-500 text-slate-950 border-white shadow-md'
                        : 'bg-slate-900/90 text-amber-200 border-amber-500/40'
                    }`}
                  >
                    <span>{p.icon}</span>
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Bottom Primary Action Row: Slide, Dash, Jump & Fire */}
          <div className="flex items-center gap-2">
            {/* Inspect Button */}
            <button
              onPointerDown={handleInspect}
              className={`w-11 h-11 rounded-2xl border flex flex-col items-center justify-center font-mono font-black text-[9px] shadow-lg active:scale-90 transition-transform ${
                hud.isInspecting
                  ? 'bg-cyan-500 border-cyan-200 text-slate-950'
                  : 'bg-slate-900/90 border-slate-700 text-slate-200'
              }`}
              title="Inspect Weapon"
            >
              <span>✨</span>
              <span>INSP</span>
            </button>

            {/* Crouch Stealth Toggle Button */}
            <button
              onPointerDown={handleCrouch}
              className={`w-12 h-12 rounded-2xl border-2 flex flex-col items-center justify-center font-mono font-black text-[8px] shadow-lg active:scale-90 transition-transform ${
                hud.isCrouching && !hud.isSliding
                  ? 'bg-amber-500 border-white text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.75)]'
                  : 'bg-slate-900/90 border-amber-500/50 text-amber-200'
              }`}
              title="Toggle Stealth Crouch"
            >
              <span>🧎</span>
              <span>CROUCH</span>
            </button>

            {/* Kinetic Knee-Slide Attack Button */}
            <button
              onPointerDown={handleSlide}
              className={`w-13 h-13 rounded-2xl border-2 flex flex-col items-center justify-center font-mono font-black text-[9px] shadow-lg active:scale-90 transition-transform ${
                hud.isSliding
                  ? 'bg-cyan-500 border-white text-slate-950 shadow-[0_0_14px_rgba(34,211,238,0.75)]'
                  : 'bg-slate-900/90 border-cyan-500/60 text-cyan-200'
              }`}
              title="Knee Slide Tackle & Boosted Slide Shot"
            >
              <span>🦵</span>
              <span>SLIDE</span>
            </button>

            {/* Quick Dash Button */}
            <button
              onPointerDown={handleDash}
              disabled={(hud.dashCharges ?? 2) <= 0}
              className={`w-13 h-13 rounded-2xl border-2 flex flex-col items-center justify-center font-mono font-black text-[9px] shadow-lg active:scale-90 transition-transform ${
                (hud.dashCharges ?? 2) > 0
                  ? 'bg-gradient-to-br from-sky-500 to-cyan-600 border-cyan-200 text-white shadow-[0_0_16px_rgba(56,189,248,0.65)]'
                  : 'bg-slate-900/70 border-slate-800 text-slate-500 opacity-70'
              }`}
              title="Quick Dash / Air-Dash"
            >
              <Zap className="w-4 h-4 fill-current" />
              <span>DASH {hud.dashCharges ?? 2}</span>
            </button>

            {/* Jump Button */}
            <button
              onPointerDown={handleJump}
              className="w-15 h-15 rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 border-2 border-emerald-400/80 text-white flex flex-col items-center justify-center font-mono font-black text-xs shadow-xl shadow-emerald-950/60 active:scale-90 transition-transform"
              title="Jump / Double Jump / Wall-Kick"
            >
              <ArrowUp className="w-6 h-6 stroke-[3]" />
              <span className="text-[9px] uppercase tracking-wider font-bold">JUMP</span>
            </button>

            {/* Big Primary Fire / Build Button */}
            <button
              onPointerDown={handleFireDown}
              onPointerUp={handleFireUp}
              onPointerCancel={handleFireUp}
              className={`w-20 h-20 rounded-3xl border-3 flex flex-col items-center justify-center font-mono font-black text-sm tracking-wider uppercase shadow-2xl transition-all ${
                hud.isBuildMode
                  ? 'bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 border-amber-300 text-slate-950 shadow-amber-500/50'
                  : isFiring
                  ? 'bg-gradient-to-br from-rose-500 to-red-700 border-white text-white scale-95 shadow-[0_0_30px_rgba(244,63,94,0.8)]'
                  : 'bg-gradient-to-br from-rose-600 via-red-600 to-rose-700 border-rose-400 text-white shadow-rose-900/60'
              }`}
              title="Fire Weapon or Place Build"
            >
              {hud.isBuildMode ? (
                <>
                  <Box className="w-8 h-8" />
                  <span className="text-[10px] mt-0.5">BUILD</span>
                </>
              ) : (
                <>
                  <Crosshair className="w-8 h-8 stroke-[2.5]" />
                  <span className="text-[10px] mt-0.5">FIRE</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
