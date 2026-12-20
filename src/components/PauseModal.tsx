/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Volume2, VolumeX, Play, RotateCcw, Home, Eye, Wrench, Smartphone, Keyboard, Target, QrCode, Cloud } from 'lucide-react';

import { ArenaBiome, BIOME_LIST, getSafeBiome } from '../game/biomes';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  cameraMode: 'fps' | 'tps';
  onToggleCamera: () => void;
  isOwner?: boolean;
  onOpenAdmin?: () => void;
  currentBiome?: ArenaBiome;
  onSetBiome?: (b: ArenaBiome) => void;
  isMobileMode?: boolean;
  onToggleMobileMode?: () => void;
  onOpenDailyChallenges?: () => void;
  onOpenQrShare?: () => void;
  onOpenCloudStorage?: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onReturnToTitle,
  isMuted,
  onToggleMute,
  cameraMode,
  onToggleCamera,
  isOwner,
  onOpenAdmin,
  currentBiome = 'cyber',
  onSetBiome,
  isMobileMode = false,
  onToggleMobileMode,
  onOpenDailyChallenges,
  onOpenQrShare,
  onOpenCloudStorage,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 select-none animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        {/* Title */}
        <div className="text-center">
          <h2 className="text-2xl font-black font-mono text-cyan-400 tracking-wider">GAME PAUSED</h2>
          <p className="text-xs text-slate-400 mt-1">Adjust battle settings or return to duel</p>
        </div>

        {/* Settings options */}
        <div className="flex flex-col gap-3 bg-slate-950/70 p-4 rounded-xl border border-slate-800">
          {/* Audio toggle */}
          <div className="flex justify-between items-center">
            <span className="text-xs font-mono font-bold text-slate-300">Sound Effects:</span>
            <button
              onClick={onToggleMute}
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-200 cursor-pointer"
            >
              {isMuted ? (
                <>
                  <VolumeX className="w-4 h-4 text-red-400" /> Muted
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-cyan-400" /> Enabled
                </>
              )}
            </button>
          </div>

          {/* Camera toggle */}
          <div className="flex justify-between items-center">
            <span className="text-xs font-mono font-bold text-slate-300">Camera View:</span>
            <button
              onClick={onToggleCamera}
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-200 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-amber-400" />
              {cameraMode === 'fps' ? 'First Person [V]' : 'Third Person [V]'}
            </button>
          </div>

          {/* Mobile Mode ON / OFF Switch (Touch <-> Keyboard & Mouse) */}
          {onToggleMobileMode && (
            <div className="flex justify-between items-center pt-1 border-t border-slate-800">
              <span className="text-xs font-mono font-bold text-slate-300 flex items-center gap-1.5">
                {isMobileMode ? (
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Keyboard className="w-3.5 h-3.5 text-cyan-400" />
                )}
                <span>Mobile Mode:</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isMobileMode}
                onClick={onToggleMobileMode}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono font-bold cursor-pointer transition-all ${
                  isMobileMode
                    ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                    : 'bg-slate-800 hover:bg-slate-700 border-cyan-500/40 text-cyan-200'
                }`}
              >
                <span>{isMobileMode ? 'ON (Touch)' : 'OFF (Keyboard)'}</span>
                <span
                  className={`relative inline-flex items-center w-9 h-4 rounded-full p-0.5 transition-colors ${
                    isMobileMode ? 'bg-emerald-500' : 'bg-slate-600'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full bg-white shadow transition-transform ${
                      isMobileMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </div>
          )}

          {/* Arena Dome / Biome Switcher */}
          {onSetBiome && (
            <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-800">
              <span className="text-xs font-mono font-bold text-slate-300">Arena Biome &amp; Dome:</span>
              <div className="grid grid-cols-5 gap-1">
                {BIOME_LIST.map((b) => {
                  const isCur = getSafeBiome(currentBiome).id === b.id;
                  return (
                    <button
                      key={b.id}
                      onClick={() => onSetBiome(b.id)}
                      className={`flex flex-col items-center p-1.5 rounded-lg border text-center transition-all cursor-pointer bg-gradient-to-b ${b.theme.gradient} ${
                        isCur
                          ? 'border-cyan-400 text-white font-bold'
                          : `${b.theme.border} text-slate-300 opacity-80 hover:opacity-100`
                      }`}
                      title={`${b.name} — ${b.subtitle}`}
                    >
                      <span className="text-base">{b.emoji}</span>
                      <span className="text-[9px] font-mono truncate w-full mt-0.5">
                        {b.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="flex flex-col gap-2.5">
          {/* Prominent Play / Resume Button */}
          <button
            onClick={onResume}
            className="flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500 hover:from-emerald-300 hover:to-blue-400 text-slate-950 font-black py-3.5 rounded-xl transition-all cursor-pointer shadow-lg shadow-cyan-500/20 uppercase tracking-wider text-sm border border-white/30"
          >
            <Play className="w-4 h-4 fill-slate-950" /> Resume Match [ESC]
          </button>

          {/* Daily Challenges Button */}
          {onOpenDailyChallenges && (
            <button
              onClick={onOpenDailyChallenges}
              className="flex items-center justify-center gap-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 font-black py-2.5 rounded-xl transition-colors cursor-pointer text-xs uppercase tracking-wider font-mono"
            >
              <Target className="w-4 h-4 text-amber-400" /> Daily Challenges &amp; Badges
            </button>
          )}

          {/* Share Game QR Code Button */}
          {onOpenQrShare && (
            <button
              onClick={onOpenQrShare}
              className="flex items-center justify-center gap-2 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 font-black py-2.5 rounded-xl transition-colors cursor-pointer text-xs uppercase tracking-wider font-mono"
            >
              <QrCode className="w-4 h-4 text-cyan-400" /> Share Game QR Code
            </button>
          )}

          {/* Server Database & File Cloud Button */}
          {onOpenCloudStorage && (
            <button
              onClick={onOpenCloudStorage}
              className="flex items-center justify-center gap-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 font-black py-2.5 rounded-xl transition-colors cursor-pointer text-xs uppercase tracking-wider font-mono"
            >
              <Cloud className="w-4 h-4 text-emerald-400" /> Server DB &amp; File Cloud
            </button>
          )}

          {/* Owner Admin Panel Button */}
          {isOwner && onOpenAdmin && (
            <button
              onClick={onOpenAdmin}
              className="flex items-center justify-center gap-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-300 font-black py-2.5 rounded-xl transition-colors cursor-pointer text-xs uppercase tracking-wider font-mono"
            >
              <Wrench className="w-4 h-4 text-amber-400" /> 👑 Open Owner Admin Panel [F2]
            </button>
          )}

          <button
            onClick={onRestart}
            className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-2.5 rounded-xl transition-colors cursor-pointer text-xs font-mono uppercase tracking-wider"
          >
            <RotateCcw className="w-4 h-4" /> Restart Match
          </button>

          <button
            onClick={onReturnToTitle}
            className="flex items-center justify-center gap-2 bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white font-bold py-2.5 rounded-xl transition-colors cursor-pointer text-xs font-mono uppercase tracking-wider"
          >
            <Home className="w-4 h-4" /> Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
