/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GameEngine } from '../game/engine';
import { soundManager } from '../game/audio';
import {
  Shield,
  Zap,
  Flame,
  Infinity as InfinityIcon,
  Snowflake,
  Wind,
  Heart,
  RotateCcw,
  Trophy,
  MapPin,
  Megaphone,
  UserPlus,
  Trash2,
  X,
  Gauge,
  Crown,
} from 'lucide-react';

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  engine: GameEngine | null;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ isOpen, onClose, engine }) => {
  const [announcementText, setAnnouncementText] = useState('');
  const [feedback, setFeedback] = useState('');

  if (!isOpen || !engine) return null;

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 1800);
  };

  // Cheats
  const toggleGodMode = () => {
    engine.adminGodMode = !engine.adminGodMode;
    if (engine.adminGodMode) {
      engine.healPlayerFull();
    }
    showToast(`God Mode: ${engine.adminGodMode ? 'ENABLED 🛡️' : 'DISABLED'}`);
  };

  const toggleInfiniteAmmo = () => {
    engine.adminInfiniteAmmo = !engine.adminInfiniteAmmo;
    if (engine.adminInfiniteAmmo) {
      engine.refillAllWeapons();
    }
    showToast(`Infinite Ammo: ${engine.adminInfiniteAmmo ? 'ENABLED ♾️' : 'DISABLED'}`);
  };

  const toggleInstaKill = () => {
    engine.adminInstaKill = !engine.adminInstaKill;
    showToast(`Insta-Kill 9999x Damage: ${engine.adminInstaKill ? 'ENABLED ⚡' : 'DISABLED'}`);
  };

  const toggleInfiniteStuds = () => {
    engine.adminInfiniteStuds = !engine.adminInfiniteStuds;
    if (engine.adminInfiniteStuds) {
      engine.playerStuds = 99999;
    }
    showToast(`Infinite Studs: ${engine.adminInfiniteStuds ? 'ENABLED 💰' : 'DISABLED'}`);
  };

  const toggleLowGravity = () => {
    engine.adminLowGravity = !engine.adminLowGravity;
    showToast(`Low Gravity: ${engine.adminLowGravity ? 'ENABLED 🚀' : 'NORMAL'}`);
  };

  const toggleFlyMode = () => {
    const next = engine.setFlyMode();
    showToast(`Flight Mode: ${next ? 'ENABLED 🪽' : 'DISABLED'}`);
  };

  const toggleFreezeBots = () => {
    engine.adminFreezeBots = !engine.adminFreezeBots;
    showToast(`Freeze Bots: ${engine.adminFreezeBots ? 'FROZEN ❄️' : 'ACTIVE'}`);
  };

  const setSpeed = (spd: number) => {
    engine.adminSuperSpeed = spd;
    showToast(`Speed set to ${spd}x 🏃`);
  };

  const setJump = (jmp: number) => {
    engine.adminSuperJump = jmp;
    showToast(`Jump multiplier set to ${jmp}x 🦘`);
  };

  // Instant actions
  const handleFullHeal = () => {
    engine.healPlayerFull();
    showToast('Health & Shield fully restored 💖');
  };

  const handleRefillWeapons = () => {
    engine.refillAllWeapons();
    showToast('All weapon magazines refilled 🔄');
  };

  const handleClearStructures = () => {
    engine.clearAllStructures();
    showToast('Arena wiped of all build structures 💥');
  };

  const handleForceVictory = () => {
    engine.forceVictory();
    showToast('Force Victory Triggered! 🏆');
    onClose();
  };

  const handleSpawnBot = () => {
    engine.spawnExtraRival();
    showToast('Extra rival bot spawned! 🤖');
  };

  const handleEquipGodWeapon = () => {
    const equipped = engine.giveWeapon('godweapon');
    if (equipped) {
      soundManager.playGodWeaponShoot();
      showToast('👑 Celestial Godslayer God Weapon Equipped! (1500 Burst DMG)');
    } else {
      soundManager.playError();
      showToast('🔒 Only Admins & Owners can equip the God Weapon!');
    }
  };

  // Teleports
  const handleTeleport = (name: string, x: number, y: number, z: number) => {
    engine.teleportPlayer(x, y, z);
    showToast(`Teleported to ${name} 📍`);
  };

  // Announcement
  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementText.trim()) return;
    engine.sendAdminAnnouncement(announcementText.trim());
    showToast('Announcement sent to match! 📢');
    setAnnouncementText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 select-none animate-fadeIn">
      <div className="bg-slate-900 border-2 border-amber-500/80 rounded-3xl p-6 sm:p-7 max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl flex flex-col gap-5 relative">
        {/* Header */}
        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/50 flex items-center justify-center font-black">
              👑
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black font-mono text-white tracking-wider flex items-center gap-2">
                OWNER ADMIN PANEL
                <span className="text-[10px] bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full font-bold">
                  DEV MODE
                </span>
              </h2>
              <p className="text-xs text-amber-300/80 font-mono">
                Active match control, cheat toggles, and arena commands
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-2 rounded-xl bg-slate-800 border border-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Feedback Toast */}
        {feedback && (
          <div className="bg-amber-950 border border-amber-500 text-amber-300 text-xs px-3.5 py-2 rounded-xl text-center font-mono font-bold animate-pulse">
            {feedback}
          </div>
        )}

        {/* SECTION 1: Player Cheats */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" /> Player Cheats &amp; Powers
          </span>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              onClick={toggleGodMode}
              className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 font-mono text-xs font-bold transition-all cursor-pointer ${
                engine.adminGodMode
                  ? 'bg-amber-950 border-amber-400 text-amber-300 ring-2 ring-amber-400/40 shadow-md'
                  : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Shield className="w-5 h-5 text-amber-400" />
              <span>God Mode</span>
              <span className="text-[10px] text-slate-400">
                {engine.adminGodMode ? '🟢 ACTIVE' : '⚪ OFF'}
              </span>
            </button>

            <button
              onClick={toggleInfiniteAmmo}
              className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 font-mono text-xs font-bold transition-all cursor-pointer ${
                engine.adminInfiniteAmmo
                  ? 'bg-cyan-950 border-cyan-400 text-cyan-300 ring-2 ring-cyan-400/40 shadow-md'
                  : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <InfinityIcon className="w-5 h-5 text-cyan-400" />
              <span>Infinite Ammo</span>
              <span className="text-[10px] text-slate-400">
                {engine.adminInfiniteAmmo ? '🟢 ACTIVE' : '⚪ OFF'}
              </span>
            </button>

            <button
              onClick={toggleInstaKill}
              className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 font-mono text-xs font-bold transition-all cursor-pointer ${
                engine.adminInstaKill
                  ? 'bg-rose-950 border-rose-400 text-rose-300 ring-2 ring-rose-400/40 shadow-md'
                  : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Flame className="w-5 h-5 text-rose-400" />
              <span>Insta-Kill (9999)</span>
              <span className="text-[10px] text-slate-400">
                {engine.adminInstaKill ? '🟢 ACTIVE' : '⚪ OFF'}
              </span>
            </button>

            <button
              onClick={toggleInfiniteStuds}
              className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 font-mono text-xs font-bold transition-all cursor-pointer ${
                engine.adminInfiniteStuds
                  ? 'bg-yellow-950 border-yellow-400 text-yellow-300 ring-2 ring-yellow-400/40 shadow-md'
                  : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <span className="text-xl">💰</span>
              <span>Infinite Studs</span>
              <span className="text-[10px] text-slate-400">
                {engine.adminInfiniteStuds ? '🟢 ACTIVE' : '⚪ OFF'}
              </span>
            </button>

            <button
              onClick={toggleFreezeBots}
              className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 font-mono text-xs font-bold transition-all cursor-pointer ${
                engine.adminFreezeBots
                  ? 'bg-blue-950 border-blue-400 text-blue-300 ring-2 ring-blue-400/40 shadow-md'
                  : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Snowflake className="w-5 h-5 text-blue-400" />
              <span>Freeze All Bots</span>
              <span className="text-[10px] text-slate-400">
                {engine.adminFreezeBots ? '❄️ FROZEN' : '⚪ ACTIVE'}
              </span>
            </button>

            <button
              onClick={toggleLowGravity}
              className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 font-mono text-xs font-bold transition-all cursor-pointer ${
                engine.adminLowGravity
                  ? 'bg-purple-950 border-purple-400 text-purple-300 ring-2 ring-purple-400/40 shadow-md'
                  : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Wind className="w-5 h-5 text-purple-400" />
              <span>Low Gravity</span>
              <span className="text-[10px] text-slate-400">
                {engine.adminLowGravity ? '🟢 LOW' : '⚪ NORMAL'}
              </span>
            </button>

            <button
              onClick={toggleFlyMode}
              className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 font-mono text-xs font-bold transition-all cursor-pointer ${
                engine.adminFlyMode
                  ? 'bg-sky-950 border-sky-400 text-sky-300 ring-2 ring-sky-400/40 shadow-md'
                  : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <span className="text-xl">🪽</span>
              <span>Flight Mode</span>
              <span className="text-[10px] text-slate-400">
                {engine.adminFlyMode ? '🟢 FLYING' : '⚪ OFF'}
              </span>
            </button>
          </div>

          {/* Speed & Jump Multipliers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between">
              <span className="text-xs font-mono text-slate-300 flex items-center gap-1.5 font-bold">
                <Gauge className="w-3.5 h-3.5 text-cyan-400" /> Speed:
              </span>
              <div className="flex gap-1">
                {[1.0, 1.5, 2.0, 3.0].map((s) => (
                  <button
                    key={s}
                    onClick={() => setSpeed(s)}
                    className={`px-2 py-1 rounded text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                      engine.adminSuperSpeed === s
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between">
              <span className="text-xs font-mono text-slate-300 flex items-center gap-1.5 font-bold">
                🦘 Jump Power:
              </span>
              <div className="flex gap-1">
                {[1.0, 1.5, 2.0, 2.5].map((j) => (
                  <button
                    key={j}
                    onClick={() => setJump(j)}
                    className={`px-2 py-1 rounded text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                      engine.adminSuperJump === j
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {j}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 2: Instant Actions & Match Controls */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">
            Instant Match &amp; Arena Actions
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <button
              onClick={handleFullHeal}
              className="p-2.5 rounded-xl bg-slate-950 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/50 flex flex-col items-center gap-1 text-xs font-mono font-bold transition-colors cursor-pointer"
            >
              <Heart className="w-4 h-4 text-emerald-400 fill-emerald-400" />
              <span>Full Heal</span>
            </button>

            <button
              onClick={handleRefillWeapons}
              className="p-2.5 rounded-xl bg-slate-950 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-950/50 flex flex-col items-center gap-1 text-xs font-mono font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-cyan-400" />
              <span>Refill Ammo</span>
            </button>

            <button
              onClick={handleClearStructures}
              className="p-2.5 rounded-xl bg-slate-950 border border-rose-500/40 text-rose-300 hover:bg-rose-950/50 flex flex-col items-center gap-1 text-xs font-mono font-bold transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4 text-rose-400" />
              <span>Nuke Builds</span>
            </button>

            <button
              onClick={handleSpawnBot}
              className="p-2.5 rounded-xl bg-slate-950 border border-purple-500/40 text-purple-300 hover:bg-purple-950/50 flex flex-col items-center gap-1 text-xs font-mono font-bold transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-purple-400" />
              <span>Spawn Bot</span>
            </button>

            <button
              onClick={handleForceVictory}
              className="p-2.5 rounded-xl bg-slate-950 border border-amber-500/40 text-amber-300 hover:bg-amber-950/50 flex flex-col items-center gap-1 text-xs font-mono font-bold transition-colors cursor-pointer col-span-2 sm:col-span-1"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Force Win</span>
            </button>
          </div>

          {/* Admin & Owner Exclusive God Weapon Equip Button */}
          <button
            onClick={handleEquipGodWeapon}
            className="w-full p-3 rounded-xl bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-orange-500/25 border-2 border-amber-400 hover:border-amber-300 text-amber-200 hover:text-white flex items-center justify-center gap-2 text-xs font-mono font-black uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all cursor-pointer active:scale-[0.99]"
          >
            <Crown className="w-4 h-4 text-amber-300" />
            <span>👑 Equip God Weapon (Celestial Godslayer)</span>
          </button>
        </div>

        {/* SECTION 3: Teleportation Hub */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-cyan-400" /> Arena Teleportation Hub
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              onClick={() => handleTeleport('Center Arena', 0, 3, 0)}
              className="p-2 bg-slate-950 border border-slate-800 hover:border-cyan-400 rounded-xl text-xs font-mono font-bold text-slate-300 hover:text-white transition-colors cursor-pointer text-center"
            >
              📍 Center Monument
            </button>
            <button
              onClick={() => handleTeleport('North Tower', 0, 7, 22)}
              className="p-2 bg-slate-950 border border-slate-800 hover:border-red-400 rounded-xl text-xs font-mono font-bold text-slate-300 hover:text-white transition-colors cursor-pointer text-center"
            >
              🔴 North Perch
            </button>
            <button
              onClick={() => handleTeleport('South Tower', 0, 7, -22)}
              className="p-2 bg-slate-950 border border-slate-800 hover:border-blue-400 rounded-xl text-xs font-mono font-bold text-slate-300 hover:text-white transition-colors cursor-pointer text-center"
            >
              🔵 South Perch
            </button>
            <button
              onClick={() => handleTeleport('Sky Drop', 0, 24, 0)}
              className="p-2 bg-slate-950 border border-slate-800 hover:border-purple-400 rounded-xl text-xs font-mono font-bold text-slate-300 hover:text-white transition-colors cursor-pointer text-center"
            >
              ☁️ Sky High Drop
            </button>
          </div>
        </div>

        {/* SECTION 4: Arena Announcement */}
        <form onSubmit={handleSendBroadcast} className="flex flex-col gap-2 border-t border-slate-800 pt-3">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5 text-amber-400" /> Broadcast Arena Message
          </span>
          <div className="flex gap-2">
            <input
              type="text"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="e.g. Owner match event starting now!"
              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono font-black text-xs px-4 py-2 rounded-xl transition-colors cursor-pointer uppercase tracking-wider"
            >
              Broadcast
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
