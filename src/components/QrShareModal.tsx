/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  QrCode,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { soundManager } from '../game/audio';
import {
  PUBLIC_GAME_URL,
  QrCodeGraphic,
  getDefaultGameWebsiteUrl,
} from './QrCodeGraphic';

interface QrShareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QrShareModal: React.FC<QrShareModalProps> = ({ isOpen, onClose }) => {
  const browserUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname === '/' ? '' : window.location.pathname}`
      : PUBLIC_GAME_URL;

  const [targetUrl, setTargetUrl] = useState<string>(() => getDefaultGameWebsiteUrl());
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    soundManager.playButtonClick();
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownloadPng = async () => {
    soundManager.playButtonClick();
    try {
      const pngUrl = await QRCode.toDataURL(targetUrl.trim() || PUBLIC_GAME_URL, {
        width: 720,
        margin: 3,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#020617',
          light: '#ffffff',
        },
      });
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = 'xzalia-elvis-game-qr.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // ignore
    }
  };

  const handleNativeShare = async () => {
    soundManager.playButtonClick();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Xzalia Elvis 3D — Build & Duel',
          text: 'Scan or tap the link to play Xzalia Elvis 3D right in your browser!',
          url: targetUrl,
        });
      } catch {
        // User cancelled share sheet
      }
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 select-none">
      <div className="relative w-full max-w-lg bg-slate-950 border-2 border-cyan-500/60 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center text-cyan-300">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black font-mono text-white tracking-wider uppercase">
                SCAN TO PLAY GAME
              </h2>
              <p className="text-xs font-mono text-slate-400">
                Scan with any phone camera to find &amp; open the game website
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundManager.playButtonClick();
              onClose();
            }}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
            title="Close QR Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex flex-col items-center gap-4">
          {/* Scannable QR Display */}
          <QrCodeGraphic url={targetUrl} size={230} />

          <div className="flex items-center gap-2 text-xs font-mono text-cyan-300 bg-slate-900 border border-cyan-500/30 rounded-full px-3.5 py-1.5">
            <Smartphone className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Point phone camera at the QR code to launch on mobile or desktop</span>
          </div>

          {/* Quick URL Presets */}
          <div className="w-full flex flex-col gap-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 font-mono">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-slate-400 uppercase flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-cyan-400" />
                Game Website Link
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playButtonClick();
                    setTargetUrl(PUBLIC_GAME_URL);
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors ${
                    targetUrl === PUBLIC_GAME_URL
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-cyan-400'
                  }`}
                >
                  Public Share URL
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundManager.playButtonClick();
                    setTargetUrl(browserUrl);
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors ${
                    targetUrl === browserUrl
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-emerald-400'
                  }`}
                >
                  Current Site URL
                </button>
              </div>
            </div>

            <input
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://..."
              className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-cyan-200 focus:outline-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full font-mono">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-cyan-400 text-white font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">Link Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-cyan-400" />
                  <span>Copy Website Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer transition-all"
            >
              <Download className="w-4 h-4" />
              <span>Download QR PNG</span>
            </button>
          </div>

          {canNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-200 font-mono font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              <Share2 className="w-4 h-4 text-emerald-400" />
              <span>Share Game Link</span>
            </button>
          )}

          <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5 text-center">
            <ExternalLink className="w-3 h-3 shrink-0" />
            <span className="truncate max-w-sm">{targetUrl}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
