/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { authManager, UserProfile, RANDOM_PLAYER_NAMES } from '../game/auth';
import { useFirebase } from '../firebase';
import {
  User,
  Shield,
  KeyRound,
  Check,
  LogOut,
  X,
  LogIn,
  UserPlus,
  Dices,
  Trophy,
  ArrowRight,
  Eye,
  EyeOff,
  Cloud,
} from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProfile: UserProfile;
  initialTab?: 'login' | 'create' | 'owner';
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  currentProfile,
  initialTab = 'login',
}) => {
  const { firebaseUser, signInWithGoogle, signOutGoogle } = useFirebase();
  const [tab, setTab] = useState<'login' | 'create' | 'owner'>('login');
  const [loginUsername, setLoginUsername] = useState<string>('');
  const [createUsername, setCreateUsername] = useState<string>('');
  const [createTitle, setCreateTitle] = useState<string>('Competitive Rival');
  const [avatarColor, setAvatarColor] = useState<string>('#2563eb');
  const [ownerPin, setOwnerPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [savedAccounts, setSavedAccounts] = useState<UserProfile[]>([]);
  const [googleBusy, setGoogleBusy] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setSavedAccounts(authManager.getSavedAccounts());
      setErrorMsg('');
      setSuccessMsg('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const rollRandomName = () => {
    const rand = RANDOM_PLAYER_NAMES[Math.floor(Math.random() * RANDOM_PLAYER_NAMES.length)];
    setCreateUsername(rand);
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = createUsername.trim();
    if (!clean) {
      setErrorMsg('Please enter a player name.');
      return;
    }
    const profile = authManager.createAccount(clean, createTitle, avatarColor);
    setSuccessMsg(`Account created! Welcome, ${profile.username}!`);
    setErrorMsg('');
    setTimeout(() => {
      onClose();
      setSuccessMsg('');
    }, 600);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginUsername.trim()) {
      setErrorMsg('Please enter your player name.');
      return;
    }
    const profile = authManager.loginAsPlayer(loginUsername, avatarColor);
    setSuccessMsg(`Logged in as ${profile.username}!`);
    setErrorMsg('');
    setTimeout(() => {
      onClose();
      setSuccessMsg('');
    }, 500);
  };

  const handleSelectSavedAccount = (acc: UserProfile) => {
    authManager.switchAccount(acc);
    setSuccessMsg(`Switched to ${acc.username}!`);
    setTimeout(() => {
      onClose();
      setSuccessMsg('');
    }, 450);
  };

  const handleOwnerLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const res = authManager.loginAsOwner(ownerPin);
    if (res.success) {
      setSuccessMsg(res.message);
      setErrorMsg('');
      setTimeout(() => {
        onClose();
        setSuccessMsg('');
      }, 600);
    } else {
      setErrorMsg(res.message);
      setSuccessMsg('');
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleBusy(true);
    setErrorMsg('');
    try {
      const user = await signInWithGoogle();
      setSuccessMsg(`Cloud connected: ${user.email || user.displayName}!`);
      setTimeout(() => {
        onClose();
        setSuccessMsg('');
      }, 650);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleLogout = async () => {
    if (firebaseUser) {
      await signOutGoogle().catch(() => {});
    }
    authManager.logout();
    setSuccessMsg('Logged out to Guest mode.');
    setSavedAccounts(authManager.getSavedAccounts());
    setTimeout(() => {
      setSuccessMsg('');
    }, 600);
  };

  const colorOptions = ['#2563eb', '#dc2626', '#16a34a', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];
  const titleOptions = [
    'Competitive Rival',
    'Arena Champion',
    'Pro 90s Builder',
    'Rail Sniper Elite',
    'Cyber Ninja',
    'Havoc Destroyer',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 select-none animate-fadeIn">
      <div className="bg-slate-900 border-2 border-slate-700/80 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl flex flex-col gap-5 relative max-h-[94vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1.5 rounded-xl bg-slate-800 border border-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 mb-2">
            <User className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black font-mono text-white tracking-wider">
            XZALIA ELVIS ACCOUNT
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Log in to receive 3 random Daily Challenges, earn Rank Points &amp; unlock Cosmetic Badges
          </p>
        </div>

        {/* Current Active User Status Bar */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center font-bold text-white text-base shadow-inner border border-white/20"
              style={{ backgroundColor: currentProfile.avatarColor }}
            >
              {currentProfile.username[0]?.toUpperCase() || 'U'}
            </div>
            <div className="flex flex-col text-left">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-slate-100">{currentProfile.username}</span>
                {currentProfile.role === 'owner' ? (
                  <span className="bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[10px] font-mono px-2 py-0.5 rounded-full font-black">
                    👑 OWNER
                  </span>
                ) : currentProfile.isLoggedIn ? (
                  <span className="bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 text-[10px] font-mono px-2 py-0.5 rounded-full font-bold">
                    ⚡ PLAYER
                  </span>
                ) : (
                  <span className="bg-slate-800 text-slate-400 text-[10px] font-mono px-2 py-0.5 rounded-full">
                    GUEST
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                {currentProfile.title} · Level {currentProfile.level} · {currentProfile.wins} Wins
              </span>
            </div>
          </div>

          {currentProfile.isLoggedIn && (
            <button
              onClick={() => void handleLogout()}
              className="p-2 rounded-xl text-slate-400 hover:text-rose-400 bg-slate-800/80 hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-mono"
              title="Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log out</span>
            </button>
          )}
        </div>

        {/* Google Cloud Sync Banner */}
        <div className="bg-slate-950 border border-cyan-500/40 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
              <Cloud className="w-4 h-4" />
            </div>
            <div className="flex flex-col text-left">
              <span className="text-xs font-black text-white font-mono">
                {firebaseUser ? 'Google Cloud Sync Active' : 'Cloud Database & File Vault'}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {firebaseUser
                  ? `${firebaseUser.email} · Saves & Files Synced`
                  : 'Sign in with Google to save stats & upload cloud files'}
              </span>
            </div>
          </div>

          {firebaseUser ? (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-950 border border-emerald-500/50 text-emerald-300 text-[10px] font-mono font-black uppercase">
              Connected
            </span>
          ) : (
            <button
              type="button"
              disabled={googleBusy}
              onClick={() => void handleGoogleSignIn()}
              className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-black text-xs font-mono uppercase cursor-pointer"
            >
              {googleBusy ? 'Connecting...' : 'Sign in with Google'}
            </button>
          )}
        </div>

        {/* 3 Tab Navigation: Log In | Create Account | Owner PIN */}
        <div className="grid grid-cols-3 gap-1.5 bg-slate-950 p-1.5 rounded-2xl border border-slate-800">
          <button
            onClick={() => {
              setTab('login');
              setErrorMsg('');
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold uppercase rounded-xl transition-all cursor-pointer ${
              tab === 'login'
                ? 'bg-cyan-500 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Log In</span>
          </button>

          <button
            onClick={() => {
              setTab('create');
              setErrorMsg('');
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold uppercase rounded-xl transition-all cursor-pointer ${
              tab === 'create'
                ? 'bg-emerald-500 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Create Account</span>
          </button>

          <button
            onClick={() => {
              setTab('owner');
              setErrorMsg('');
            }}
            className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold uppercase rounded-xl transition-all cursor-pointer ${
              tab === 'owner'
                ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>👑 Owner</span>
          </button>
        </div>

        {/* Feedback messages */}
        {errorMsg && (
          <div className="bg-rose-950/80 border border-rose-500/50 text-rose-300 text-xs px-3.5 py-2 rounded-xl text-center font-mono">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-xs px-3.5 py-2 rounded-xl text-center font-mono flex items-center justify-center gap-1.5 font-bold">
            <Check className="w-4 h-4 text-emerald-400" /> {successMsg}
          </div>
        )}

        {/* TAB 1: LOG IN */}
        {tab === 'login' && (
          <div className="flex flex-col gap-4">
            {/* Quick Switch Saved Accounts */}
            {savedAccounts.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-mono uppercase text-slate-400 font-bold tracking-wider">
                  Saved Accounts on Device:
                </span>
                <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
                  {savedAccounts.map((acc) => (
                    <button
                      key={acc.id}
                      onClick={() => handleSelectSavedAccount(acc)}
                      className="flex items-center justify-between p-2.5 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-400/60 rounded-xl transition-all cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-white text-xs shadow-inner"
                          style={{ backgroundColor: acc.avatarColor }}
                        >
                          {acc.username[0]?.toUpperCase()}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-xs text-white">{acc.username}</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            Level {acc.level} · {acc.wins} Wins
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-cyan-400" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Manual Username Login */}
            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-mono font-bold text-slate-300 uppercase">
                  Enter Player Name:
                </label>
                <input
                  type="text"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="e.g. ShadowPhantom"
                  maxLength={18}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-400 font-mono"
                />
              </div>

              <button
                type="submit"
                className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black py-3 rounded-xl transition-all shadow-lg shadow-cyan-500/20 uppercase tracking-wider text-xs font-mono cursor-pointer flex items-center justify-center gap-2 mt-1"
              >
                <LogIn className="w-4 h-4" />
                <span>Log In To Xzalia Elvis</span>
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: CREATE AN ACCOUNT (Select their own name!) */}
        {tab === 'create' && (
          <form onSubmit={handleCreateAccount} className="flex flex-col gap-4">
            {/* Player Name with Randomizer */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-mono font-bold text-slate-300 uppercase">
                  Choose Your Player Name:
                </label>
                <button
                  type="button"
                  onClick={rollRandomName}
                  className="flex items-center gap-1 text-[11px] font-mono text-cyan-400 hover:text-cyan-300 cursor-pointer bg-slate-950 border border-slate-800 px-2 py-0.5 rounded-lg"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>Random Name</span>
                </button>
              </div>
              <input
                type="text"
                value={createUsername}
                onChange={(e) => setCreateUsername(e.target.value)}
                placeholder="Type your custom name (e.g. NeonStriker)"
                maxLength={18}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-400 font-mono"
              />
            </div>

            {/* Title Badge */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-mono font-bold text-slate-300 uppercase flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-400" /> Select Player Title:
              </label>
              <select
                value={createTitle}
                onChange={(e) => setCreateTitle(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-400 font-mono"
              >
                {titleOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {/* Avatar Torso Color */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-mono font-bold text-slate-300 uppercase">
                Avatar Torso Color:
              </label>
              <div className="flex gap-2">
                {colorOptions.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAvatarColor(c)}
                    className={`w-8 h-8 rounded-xl border-2 transition-transform cursor-pointer ${
                      avatarColor === c ? 'border-white scale-110 shadow-md' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-500 hover:from-emerald-300 hover:to-cyan-400 text-slate-950 font-black py-3 rounded-xl transition-all shadow-lg shadow-emerald-500/20 uppercase tracking-wider text-xs font-mono cursor-pointer flex items-center justify-center gap-2 mt-1"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Account &amp; Save Name</span>
            </button>
          </form>
        )}

        {/* TAB 3: OWNER ACCESS */}
        {tab === 'owner' && (
          <form onSubmit={handleOwnerLogin} className="flex flex-col gap-4">
            <div className="bg-amber-950/40 border border-amber-600/30 rounded-xl p-3 text-xs text-amber-300/90 leading-relaxed font-mono">
              <div className="font-bold flex items-center gap-1.5 text-amber-400 mb-1">
                <Shield className="w-3.5 h-3.5" /> RESTRICTED DEVELOPER ACCESS
              </div>
              Restricted area for the game owner. Enter the secret Owner Key to unlock Developer match controls, God Mode, and arena tools.
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-mono font-bold text-slate-300 uppercase flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" /> Enter Secret Owner Key:
              </label>
              <div className="relative flex items-center">
                <input
                  type={showPin ? 'text' : 'password'}
                  value={ownerPin}
                  onChange={(e) => setOwnerPin(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-950 border border-amber-500/40 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400 font-mono tracking-widest text-center"
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3 text-slate-400 hover:text-amber-300 p-1 cursor-pointer"
                  title={showPin ? 'Hide PIN' : 'Show PIN'}
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black py-3 rounded-xl transition-all shadow-lg shadow-amber-500/20 uppercase tracking-wider text-xs font-mono cursor-pointer flex items-center justify-center gap-2"
            >
              <Shield className="w-4 h-4 fill-slate-950" />
              <span>Unlock Owner Admin Access</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
