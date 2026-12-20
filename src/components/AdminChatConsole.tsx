/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { GameEngine, ChatMessage } from '../game/engine';
import { UserProfile, authManager, UserRole } from '../game/auth';
import { ADMIN_COMMANDS, handleChatOrCommand, AdminCommandDef } from '../game/commands';
import {
  MessageSquare,
  Send,
  Sparkles,
  Shield,
  Zap,
  Terminal,
  X,
  ChevronDown,
  ChevronUp,
  Flame,
  Wind,
  Heart,
  Crown,
  HelpCircle,
  Minimize2,
  Maximize2,
  Trash2,
} from 'lucide-react';

interface AdminChatConsoleProps {
  engine: GameEngine | null;
  userProfile: UserProfile;
  recentChat: ChatMessage[];
  isOpen: boolean;
  onToggleOpen: () => void;
  onOpenAdminPanel?: () => void;
}

export const AdminChatConsole: React.FC<AdminChatConsoleProps> = ({
  engine,
  userProfile,
  recentChat,
  isOpen,
  onToggleOpen,
  onOpenAdminPanel,
}) => {
  const [inputText, setInputText] = useState('');
  const [isMinimized, setIsMinimized] = useState(false);
  const [showQuickBar, setShowQuickBar] = useState(true);
  const [filteredCommands, setFilteredCommands] = useState<AdminCommandDef[]>([]);
  const [selectedSuggestionIdx, setSelectedSuggestionIdx] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const isAdminOrOwner = userProfile.role === 'owner' || userProfile.role === 'admin';

  // Auto-scroll chat to bottom on new messages
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [recentChat]);

  // Autocomplete suggestions when typing @ or /
  useEffect(() => {
    const trimmed = inputText.trim();
    if (trimmed.startsWith('@') || trimmed.startsWith('/')) {
      const query = trimmed.slice(1).toLowerCase();
      const matches = ADMIN_COMMANDS.filter(
        (c) =>
          c.name.toLowerCase().startsWith(query) ||
          c.aliases.some((a) => a.toLowerCase().startsWith(query))
      ).slice(0, 6);
      setFilteredCommands(matches);
      setSelectedSuggestionIdx(0);
    } else {
      setFilteredCommands([]);
    }
  }, [inputText]);

  // Focus input and exit pointer lock when opened
  useEffect(() => {
    if (isOpen) {
      if (engine && engine.gameState === 'playing') {
        engine.exitPointerLock();
        engine.keys = {};
      }
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen, engine]);

  // Global Hotkeys: '/' or 'Enter' opens chat
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          (activeEl as HTMLElement).isContentEditable);

      if (isInput) return;

      if (e.key === '/' || e.code === 'Slash') {
        e.preventDefault();
        onToggleOpen();
        if (!isOpen) {
          setInputText('/');
        }
      } else if (e.key === '@') {
        e.preventDefault();
        onToggleOpen();
        if (!isOpen) {
          setInputText('@');
        }
      } else if (e.code === 'Enter' && !isOpen) {
        e.preventDefault();
        onToggleOpen();
      }
    };

    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [isOpen, onToggleOpen]);

  const handleSendMessage = (textToSend?: string) => {
    const message = (textToSend !== undefined ? textToSend : inputText).trim();
    if (!message || !engine) return;

    handleChatOrCommand(message, engine, userProfile);
    setInputText('');
    setFilteredCommands([]);

    // Restore focus to input or allow closing
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onToggleOpen();
      if (engine && engine.gameState === 'playing') {
        engine.requestPointerLock();
      }
      return;
    }

    // Autocomplete navigation with ArrowDown / ArrowUp / Tab
    if (filteredCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSuggestionIdx((prev) => (prev + 1) % filteredCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSuggestionIdx((prev) =>
          prev === 0 ? filteredCommands.length - 1 : prev - 1
        );
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const selected = filteredCommands[selectedSuggestionIdx];
        if (selected) {
          const prefix = inputText.startsWith('/') ? '/' : '@';
          setInputText(`${prefix}${selected.name} `);
          setFilteredCommands([]);
        }
        return;
      }
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredCommands.length > 0 && selectedSuggestionIdx >= 0) {
        // If an autocomplete item was hovered/highlighted and query is exact
        const selected = filteredCommands[selectedSuggestionIdx];
        const prefix = inputText.startsWith('/') ? '/' : '@';
        const withoutPrefix = inputText.slice(1).trim();
        if (withoutPrefix && !withoutPrefix.includes(' ')) {
          setInputText(`${prefix}${selected.name} `);
          setFilteredCommands([]);
          return;
        }
      }
      handleSendMessage();
    }
  };

  const handleApplySuggestion = (cmd: AdminCommandDef) => {
    const prefix = inputText.startsWith('/') ? '/' : '@';
    setInputText(`${prefix}${cmd.name} `);
    inputRef.current?.focus();
    setFilteredCommands([]);
  };

  const handleExecuteQuick = (cmdText: string) => {
    if (!engine) return;
    setInputText(cmdText);
    handleSendMessage(cmdText);
  };

  const handleSwitchRole = (newRole: UserRole) => {
    authManager.setRole(newRole);
    if (engine) {
      engine.broadcastChat(
        'SYSTEM [ROLE]',
        `Player role updated to [${newRole.toUpperCase()}]. Admin privileges ${
          newRole === 'owner' || newRole === 'admin' ? 'unlocked! ⚡' : 'removed.'
        }`,
        'system',
        'system'
      );
    }
  };

  // If not open, show the floating Chat Toggle Button below health bar
  if (!isOpen) {
    return (
      <div className="absolute top-28 left-4 z-20 pointer-events-auto">
        <button
          onClick={onToggleOpen}
          className="group flex items-center gap-2 bg-slate-950/90 hover:bg-slate-900 border border-slate-700/80 hover:border-amber-400/80 text-white px-3 py-1.5 rounded-2xl shadow-xl shadow-black/50 cursor-pointer transition-all active:scale-95"
          title="Open Arena Chat & Admin Console (Hotkey: '/' or '@')"
        >
          <div className="relative">
            <MessageSquare className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
            <div className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400" />
          </div>
          <span className="font-mono text-xs font-bold tracking-wide">CHAT &amp; ADMIN</span>
          <span className="text-[10px] bg-slate-800 text-amber-300 px-1.5 py-0.5 rounded font-mono font-semibold">
            / or @
          </span>
          {isAdminOrOwner && (
            <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded font-bold font-mono">
              👑 {userProfile.role.toUpperCase()}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="absolute top-28 left-4 z-40 pointer-events-auto flex flex-col w-[92vw] sm:w-[440px] md:w-[480px] max-w-full animate-fadeIn select-none font-sans">
      <div className="bg-slate-950/95 border-2 border-slate-700/90 rounded-2xl shadow-2xl shadow-black/80 overflow-hidden flex flex-col">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-900/90 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center">
              <Terminal className="w-3.5 h-3.5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black font-mono text-white tracking-wider">
                  ARENA CHAT &amp; COMMANDS
                </span>
                <span className="text-[9px] bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-1 rounded font-bold">
                  @ &amp; / ENABLED
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-mono">
                Press <kbd className="bg-slate-800 px-1 rounded text-amber-300">/</kbd> or{' '}
                <kbd className="bg-slate-800 px-1 rounded text-amber-300">@</kbd> to run admin commands
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title={isMinimized ? 'Expand Chat' : 'Minimize Chat'}
            >
              {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => {
                onToggleOpen();
                if (engine && engine.gameState === 'playing') {
                  engine.requestPointerLock();
                }
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Close Console (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Role Switcher Toolbar */}
        <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900/60 border-b border-slate-800/80 text-[11px] font-mono">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Current Role:</span>
            <span
              className={`px-2 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                userProfile.role === 'owner'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                  : userProfile.role === 'admin'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/50'
                  : 'bg-blue-500/20 text-blue-300 border border-blue-500/50'
              }`}
            >
              {userProfile.role === 'owner' && <Crown className="w-3 h-3 text-amber-400" />}
              {userProfile.role === 'admin' && <Zap className="w-3 h-3 text-purple-400" />}
              {userProfile.role.toUpperCase()}
            </span>
          </div>

          {/* Quick 1-Click Role Switcher for instant testing of admin commands */}
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-slate-500">Switch:</span>
            <button
              onClick={() => handleSwitchRole('owner')}
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-all ${
                userProfile.role === 'owner'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:text-amber-300 border border-slate-700'
              }`}
            >
              Owner
            </button>
            <button
              onClick={() => handleSwitchRole('admin')}
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-all ${
                userProfile.role === 'admin'
                  ? 'bg-purple-500 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:text-purple-300 border border-slate-700'
              }`}
            >
              Admin
            </button>
            <button
              onClick={() => handleSwitchRole('player')}
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-all ${
                userProfile.role === 'player'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:text-blue-300 border border-slate-700'
              }`}
            >
              Player
            </button>
          </div>
        </div>

        {!isMinimized && (
          <>
            {/* Chat History Viewport */}
            <div
              ref={chatScrollRef}
              className="p-3 overflow-y-auto max-h-56 sm:max-h-64 flex flex-col gap-2 bg-slate-950/70"
            >
              {/* Default Welcome / Hint */}
              <div className="text-[11px] font-mono text-slate-400 bg-slate-900/60 p-2 rounded-xl border border-slate-800 flex flex-col gap-1">
                <span className="text-amber-400 font-bold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Welcome to Xzalia Elvis Admin Console!
                </span>
                <span>
                  • Run commands with prefix <strong className="text-cyan-300">/</strong> or{' '}
                  <strong className="text-amber-300">@</strong> (e.g.{' '}
                  <code className="text-amber-300 bg-slate-800 px-1 rounded">@god</code>,{' '}
                  <code className="text-cyan-300 bg-slate-800 px-1 rounded">/fly</code>,{' '}
                  <code className="text-amber-300 bg-slate-800 px-1 rounded">@heal</code>,{' '}
                  <code className="text-cyan-300 bg-slate-800 px-1 rounded">/speed 2</code>)
                </span>
                <span>
                  • Autocomplete dropdown pops up when typing{' '}
                  <strong className="text-white">@</strong> or <strong className="text-white">/</strong>. Use{' '}
                  <strong className="text-white">Tab</strong> to autocomplete.
                </span>
              </div>

              {recentChat.map((msg) => {
                const isAnnouncement = msg.type === 'announcement' || msg.text.includes('ANNOUNCEMENT');
                const isCommandSuccess = msg.type === 'command_success';
                const isCommandError = msg.type === 'command_error';
                const isOwnerMsg = msg.role === 'owner' || msg.sender.includes('OWNER');
                const isAdminMsg = msg.role === 'admin' || msg.sender.includes('ADMIN');

                if (isAnnouncement) {
                  return (
                    <div
                      key={msg.id}
                      className="bg-gradient-to-r from-amber-950/90 via-yellow-950/80 to-amber-950/90 border-2 border-amber-500/80 text-amber-200 rounded-xl p-2.5 text-xs font-mono shadow-lg shadow-amber-500/20 animate-pulse"
                    >
                      <div className="flex items-center gap-1.5 font-bold text-amber-300 mb-0.5">
                        <Crown className="w-3.5 h-3.5 text-amber-400" />
                        <span>SERVER ANNOUNCEMENT</span>
                      </div>
                      <div className="text-white font-semibold">{msg.text}</div>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`text-xs font-mono p-1.5 rounded-xl border transition-all ${
                      isCommandSuccess
                        ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                        : isCommandError
                        ? 'bg-rose-950/60 border-rose-500/40 text-rose-200'
                        : isOwnerMsg
                        ? 'bg-amber-950/50 border-amber-500/30 text-slate-200'
                        : isAdminMsg
                        ? 'bg-purple-950/50 border-purple-500/30 text-slate-200'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                          isOwnerMsg
                            ? 'bg-amber-500 text-slate-950'
                            : isAdminMsg
                            ? 'bg-purple-500 text-white'
                            : isCommandError
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-800 text-cyan-300'
                        }`}
                      >
                        {msg.sender}
                      </span>
                      <span className="text-[10px] text-slate-400 ml-auto">
                        {new Date(msg.time).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="mt-1 break-words text-slate-100">{msg.text}</div>
                  </div>
                );
              })}
            </div>

            {/* Quick Command Action Chips Bar */}
            {showQuickBar && (
              <div className="px-3 py-1.5 bg-slate-900/90 border-t border-slate-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[11px] font-mono">
                <span className="text-slate-400 text-[10px] font-bold whitespace-nowrap">
                  Quick:
                </span>
                <button
                  onClick={() => handleExecuteQuick('@god')}
                  className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  @god
                </button>
                <button
                  onClick={() => handleExecuteQuick('/fly')}
                  className="px-2 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30 font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  /fly
                </button>
                <button
                  onClick={() => handleExecuteQuick('@heal')}
                  className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  @heal
                </button>
                <button
                  onClick={() => handleExecuteQuick('/speed 2.5')}
                  className="px-2 py-0.5 rounded-lg bg-yellow-500/20 text-yellow-300 border border-yellow-500/40 hover:bg-yellow-500/30 font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  /speed 2.5
                </button>
                <button
                  onClick={() => handleExecuteQuick('@ammo')}
                  className="px-2 py-0.5 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-500/40 hover:bg-blue-500/30 font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  @ammo
                </button>
                <button
                  onClick={() => handleExecuteQuick('/clear')}
                  className="px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  /clear
                </button>
                <button
                  onClick={() => handleExecuteQuick('@killbots')}
                  className="px-2 py-0.5 rounded-lg bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500/30 font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  @killbots
                </button>
                <button
                  onClick={() => handleExecuteQuick('/spawnbot')}
                  className="px-2 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 hover:bg-indigo-500/30 font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  /spawnbot
                </button>
                <button
                  onClick={() => handleExecuteQuick('@biome cyber')}
                  className="px-2 py-0.5 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/40 hover:bg-purple-500/30 font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  @biome
                </button>
              </div>
            )}

            {/* Interactive Autocomplete Suggestions Popup */}
            {filteredCommands.length > 0 && (
              <div className="bg-slate-900 border-t border-b border-amber-500/50 p-1.5 flex flex-col gap-1 max-h-48 overflow-y-auto shadow-2xl">
                <div className="flex justify-between items-center px-2 py-0.5 text-[10px] font-mono text-amber-400 font-bold">
                  <span>COMMAND AUTOCOMPLETE:</span>
                  <span className="text-slate-400">Press Tab or click to insert</span>
                </div>
                {filteredCommands.map((cmd, idx) => {
                  const isSelected = idx === selectedSuggestionIdx;
                  return (
                    <button
                      key={cmd.name}
                      onClick={() => handleApplySuggestion(cmd)}
                      className={`flex items-center justify-between p-2 rounded-xl text-left cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-amber-500/25 border border-amber-500/60 text-white'
                          : 'bg-slate-800/60 hover:bg-slate-800 border border-transparent text-slate-300'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className="font-mono text-xs font-bold text-amber-300 flex items-center gap-1.5">
                          <span>{cmd.syntax}</span>
                          <span className="text-[9px] bg-slate-700 text-slate-300 px-1 py-0.2 rounded font-normal uppercase">
                            {cmd.category}
                          </span>
                        </span>
                        <span className="text-[11px] text-slate-400">{cmd.description}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded">
                        Tab ⇥
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Input Bar Form */}
            <div className="p-2.5 bg-slate-950 border-t border-slate-800 flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type chat or run command with @ or / (e.g. @god, /fly, @heal, /speed 2)..."
                  className="w-full bg-slate-900 border border-slate-700 focus:border-amber-400 rounded-xl px-3.5 py-2 text-xs font-mono text-white placeholder-slate-500 outline-none transition-all shadow-inner"
                />
                {inputText && (
                  <button
                    onClick={() => {
                      setInputText('');
                      setFilteredCommands([]);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                onClick={() => handleSendMessage()}
                disabled={!inputText.trim()}
                className="bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:hover:bg-amber-500 text-slate-950 font-black font-mono px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-md transition-all active:scale-95"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">SEND</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
