/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { authManager } from '../game/auth';
import { soundManager } from '../game/audio';
import { Lock, Unlock, KeyRound, ShieldCheck, AlertCircle, ShieldAlert } from 'lucide-react';

interface ServerAccessGateModalProps {
  isOpen: boolean;
  canDismiss?: boolean;
  onUnlock: () => void;
  onClose?: () => void;
}

export const ServerAccessGateModal: React.FC<ServerAccessGateModalProps> = ({
  isOpen,
  canDismiss = false,
  onUnlock,
  onClose,
}) => {
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleVerify = (passToVerify?: string) => {
    const val = passToVerify !== undefined ? passToVerify : passwordInput;
    if (!val.trim()) {
      setErrorMsg('Please enter the secret password or PIN');
      soundManager.playError();
      return;
    }

    const valid = authManager.verifyServerPassword(val);
    if (valid) {
      setIsSuccess(true);
      setErrorMsg('');
      soundManager.playLevelUp();
      setTimeout(() => {
        setIsSuccess(false);
        setPasswordInput('');
        onUnlock();
      }, 500);
    } else {
      soundManager.playError();
      setErrorMsg('Access Denied: Incorrect password or PIN. Entry rejected.');
      setPasswordInput('');
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  };

  const handleKeyPress = (char: string) => {
    soundManager.playButtonClick();
    setErrorMsg('');
    setPasswordInput((prev) => {
      const next = prev + char;
      // If 4-digit PIN entered on keypad, attempt quick verify
      if (next.length === 4 && /^\d{4}$/.test(next)) {
        setTimeout(() => handleVerify(next), 60);
      }
      return next;
    });
  };

  const handleBackspace = () => {
    soundManager.playButtonClick();
    setErrorMsg('');
    setPasswordInput((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    soundManager.playButtonClick();
    setErrorMsg('');
    setPasswordInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-zinc-950 border-2 border-red-500/50 rounded-2xl shadow-[0_0_70px_rgba(239,68,68,0.3)] overflow-hidden flex flex-col max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-zinc-900 via-neutral-900 to-zinc-900 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shadow-inner transition-colors ${
                isSuccess
                  ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-400'
                  : 'bg-red-500/20 border border-red-500/50 text-red-400'
              }`}
            >
              {isSuccess ? <Unlock className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="text-lg font-black tracking-wider text-white uppercase font-mono flex items-center gap-2">
                <span>{isSuccess ? 'ACCESS GRANTED' : 'GAME ACCESS LOCKED'}</span>
              </h2>
              <p className="text-xs text-zinc-400 font-mono">
                Xzalia Elvis · Security Clearance
              </p>
            </div>
          </div>

          {canDismiss && onClose && (
            <button
              onClick={() => {
                soundManager.playButtonClick();
                onClose();
              }}
              className="w-8 h-8 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center font-bold transition-all border border-zinc-700"
            >
              ✕
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="p-6 flex flex-col gap-4">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-950/70 border border-red-500/40 text-red-300 text-xs font-mono font-bold uppercase tracking-widest mb-2">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Full System Lock</span>
            </div>
            <p className="text-xs text-zinc-300 font-mono leading-relaxed">
              This game is locked. Enter the authorization password or PIN to unlock all game modes, live combat, and arena features.
            </p>
          </div>

          {/* Secure Masked Password Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleVerify();
            }}
            className="flex flex-col gap-3"
          >
            <div className="relative">
              <input
                ref={inputRef}
                type="password"
                value={passwordInput}
                onChange={(e) => {
                  setErrorMsg('');
                  setPasswordInput(e.target.value);
                }}
                placeholder="Enter password or PIN..."
                autoComplete="off"
                spellCheck="false"
                autoFocus
                className={`w-full bg-zinc-900/90 border-2 rounded-xl py-3.5 px-4 text-center font-mono font-bold tracking-[0.3em] text-lg text-white placeholder-zinc-600 focus:outline-none transition-all ${
                  isSuccess
                    ? 'border-emerald-500 ring-2 ring-emerald-500/50 bg-emerald-950/20'
                    : errorMsg
                    ? 'border-rose-500 ring-2 ring-rose-500/30'
                    : 'border-zinc-700 focus:border-red-400 focus:ring-2 focus:ring-red-500/30'
                }`}
              />
              {passwordInput.length > 0 && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-zinc-500 bg-zinc-800/80 px-1.5 py-0.5 rounded border border-zinc-700 select-none">
                  {passwordInput.length} chars
                </div>
              )}
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div className="flex items-center gap-2 text-rose-400 text-xs font-mono bg-rose-950/60 border border-rose-500/40 p-2.5 rounded-xl animate-shake">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Success Message */}
            {isSuccess && (
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono bg-emerald-950/60 border border-emerald-500/40 p-2.5 rounded-xl">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="font-bold">Access Authorized! Welcome to Xzalia Elvis...</span>
              </div>
            )}

            {/* Quick Virtual Keypad with Numpad & Symbols */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', '⌫'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    if (k === 'CLR') handleClear();
                    else if (k === '⌫') handleBackspace();
                    else handleKeyPress(k);
                  }}
                  className={`py-2.5 rounded-xl border font-mono font-bold text-sm transition-all active:scale-95 cursor-pointer shadow-sm ${
                    k === 'CLR'
                      ? 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 border-zinc-800 text-xs'
                      : k === '⌫'
                      ? 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 border-zinc-800'
                      : 'bg-zinc-900 hover:bg-zinc-800 text-white border-zinc-700 hover:border-zinc-500'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>

            {/* Special Symbol Keys for Easy Password Typing on Mobile */}
            <div className="flex justify-center gap-1.5 pt-0.5">
              {['!', '@', '#', '$', '/'].map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => handleKeyPress(sym)}
                  className="flex-1 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700 font-mono font-bold text-xs transition-all active:scale-95 cursor-pointer"
                >
                  {sym}
                </button>
              ))}
            </div>

            {/* Unlock Button */}
            <button
              type="submit"
              disabled={isSuccess}
              className="mt-2 w-full py-3.5 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-black font-mono text-sm tracking-widest uppercase transition-all shadow-lg shadow-red-600/30 active:scale-95 cursor-pointer flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              <span>Unlock Game Access</span>
            </button>
          </form>
        </div>

        {/* Footer Note - Zero Leaks */}
        <div className="px-6 py-3 bg-zinc-900/80 border-t border-zinc-800 text-center text-[11px] font-mono text-zinc-500">
          <span>Security Clearance Protected · Authorized Password or PIN Required</span>
        </div>
      </div>
    </div>
  );
};
