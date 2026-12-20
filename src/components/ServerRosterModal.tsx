/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { ServerPlayerEntry } from '../game/engine';
import { ELEMENTAL_POWERS } from '../game/elements';
import { soundManager } from '../game/audio';
import { useFirebase } from '../firebase';
import {
  CloudAnnouncement,
  CloudMatchRecord,
  CloudPlayerRecord,
  CloudServerState,
  DEFAULT_SERVER_ID,
  fetchLeaderboard,
  fetchServerAnnouncements,
  fetchServerMatches,
  fetchServerState,
} from '../game/cloudService';
import { Award, Cloud, Database, History, Shield, Trophy, Users, Wifi } from 'lucide-react';

interface ServerRosterModalProps {
  players: ServerPlayerEntry[];
  serverName?: string;
  onClose: () => void;
  onOpenCloudStorage?: () => void;
}

export const ServerRosterModal: React.FC<ServerRosterModalProps> = ({
  players,
  serverName = 'Xzalia Elvis Central Arena',
  onClose,
  onOpenCloudStorage,
}) => {
  const { firebaseUser } = useFirebase();
  const [tab, setTab] = useState<'roster' | 'leaderboard' | 'history'>('roster');
  const [cloudServer, setCloudServer] = useState<CloudServerState | null>(null);
  const [leaderboard, setLeaderboard] = useState<CloudPlayerRecord[]>([]);
  const [matches, setMatches] = useState<CloudMatchRecord[]>([]);
  const [announcements, setAnnouncements] = useState<CloudAnnouncement[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    setLoadingCloud(true);
    void Promise.all([
      fetchServerState(DEFAULT_SERVER_ID),
      fetchLeaderboard(20),
      fetchServerMatches(DEFAULT_SERVER_ID, 15),
      fetchServerAnnouncements(DEFAULT_SERVER_ID, 8),
    ])
      .then(([srv, lb, hist, anns]) => {
        if (!active) return;
        setCloudServer(srv);
        setLeaderboard(lb);
        setMatches(hist);
        setAnnouncements(anns);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCloud(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="relative w-full max-w-4xl bg-zinc-950 border-2 border-cyan-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 bg-zinc-900 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-600/30 border border-cyan-500/50 flex items-center justify-center text-cyan-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-black tracking-wider text-white uppercase font-mono">
                  {cloudServer?.name || serverName}
                </h2>
                <span className="px-2.5 py-0.5 rounded-md text-xs font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  {players.length} Combatants
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-mono">
                {cloudServer?.motd || 'Arena leaderboard, server database & match history · [TAB]'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenCloudStorage && (
              <button
                onClick={() => {
                  soundManager.playButtonClick();
                  onClose();
                  onOpenCloudStorage();
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs font-mono uppercase cursor-pointer flex items-center gap-1.5"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>File Cloud &amp; DB</span>
              </button>
            )}
            <button
              onClick={() => {
                soundManager.playButtonClick();
                onClose();
              }}
              className="w-9 h-9 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center font-bold transition-all border border-zinc-700 cursor-pointer"
              title="Close [ESC / TAB]"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Sub-Stats & Tab Bar */}
        <div className="px-6 py-2.5 bg-zinc-900/70 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-400">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('roster')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === 'roster' ? 'bg-cyan-500 text-slate-950' : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Live Match ({players.length})</span>
            </button>
            <button
              onClick={() => setTab('leaderboard')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === 'leaderboard'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Cloud Leaderboard</span>
            </button>
            <button
              onClick={() => setTab('history')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === 'history' ? 'bg-amber-500 text-slate-950' : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Server DB History</span>
            </button>
          </div>

          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-cyan-300">
              <Shield className="w-3.5 h-3.5" /> Tick: {cloudServer?.tickRate || 60}Hz
            </span>
            <span className="flex items-center gap-1.5 text-zinc-300">
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              {firebaseUser ? 'Firestore Synced' : 'Local Arena'}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto">
          {tab === 'roster' && (
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400 text-[11px] uppercase tracking-wider">
                  <th className="pb-3 pl-2 w-12 text-center">#</th>
                  <th className="pb-3">Player</th>
                  <th className="pb-3">Server Role</th>
                  <th className="pb-3">Elemental Power</th>
                  <th className="pb-3 text-center">Health</th>
                  <th className="pb-3 text-right">Score</th>
                  <th className="pb-3 pr-2 text-right">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {players.map((p, idx) => {
                  const elemDef = p.element ? ELEMENTAL_POWERS[p.element] : null;
                  const isMe = !p.isBot;

                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${
                        isMe
                          ? 'bg-cyan-950/40 font-bold border-l-4 border-l-cyan-400'
                          : 'hover:bg-zinc-900/50'
                      }`}
                    >
                      <td className="py-3 pl-2 text-center text-zinc-400">
                        {idx === 0 ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black">
                            👑
                          </span>
                        ) : idx === 1 ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-zinc-500/20 text-zinc-200 border border-zinc-500/40 text-[10px] font-bold">
                            2
                          </span>
                        ) : idx === 2 ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-700/20 text-amber-500 border border-amber-700/40 text-[10px] font-bold">
                            3
                          </span>
                        ) : (
                          idx + 1
                        )}
                      </td>

                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs ${
                              isMe
                                ? 'bg-cyan-500 text-zinc-950 shadow-md shadow-cyan-500/30'
                                : 'bg-zinc-800 text-zinc-200 border border-zinc-700'
                            }`}
                          >
                            {p.name[0]?.toUpperCase()}
                          </div>
                          <div className={`flex items-center gap-1.5 flex-wrap ${isMe ? 'text-cyan-300' : 'text-zinc-200'}`}>
                            <span>{p.name}</span>
                            {p.cosmeticBadge && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-400/50 font-black">
                                {p.cosmeticBadge}
                              </span>
                            )}
                            {isMe && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 uppercase">
                                You
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 border border-zinc-700/80 text-zinc-300 text-[11px]">
                          <span>{p.roleBadge}</span>
                          <span className="font-semibold">{p.role}</span>
                        </span>
                      </td>

                      <td className="py-3">
                        {elemDef ? (
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-black uppercase"
                            style={{
                              backgroundColor: `${elemDef.color}22`,
                              color: elemDef.color,
                              border: `1px solid ${elemDef.color}66`,
                            }}
                          >
                            <span>{elemDef.emoji}</span>
                            <span>{elemDef.name}</span>
                          </span>
                        ) : (
                          <span className="text-zinc-500 text-xs">—</span>
                        )}
                      </td>

                      <td className="py-3 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span className={`text-[11px] font-bold ${p.health <= 0 ? 'text-rose-500 line-through' : p.health < 40 ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {p.health <= 0 ? 'DOWN' : `${p.health} HP`}
                          </span>
                          <div className="w-16 bg-zinc-800 h-1 rounded-full overflow-hidden mt-1">
                            <div
                              className={`h-full ${p.health < 40 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                              style={{ width: `${Math.max(0, Math.min(100, p.health))}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-3 text-right">
                        <span className="text-sm font-black text-amber-400 tabular-nums">
                          {p.score}
                        </span>
                      </td>

                      <td className="py-3 pr-2 text-right">
                        <span className={`text-[11px] font-bold ${p.isBot ? 'text-amber-400' : 'text-cyan-300'}`}>
                          {p.isBot ? 'AI BOT' : 'LOCAL'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {tab === 'leaderboard' && (
            <div className="flex flex-col gap-3 font-mono text-xs">
              {!firebaseUser ? (
                <div className="p-6 text-center text-zinc-400 bg-zinc-900 rounded-xl border border-zinc-800">
                  Sign in with Google from the title screen or Cloud menu to view persistent Cloud Leaderboard rankings.
                </div>
              ) : loadingCloud ? (
                <div className="p-6 text-center text-zinc-400">Loading Firestore leaderboard...</div>
              ) : leaderboard.length === 0 ? (
                <div className="p-6 text-center text-zinc-400">No cloud players recorded yet.</div>
              ) : (
                leaderboard.map((p, idx) => (
                  <div
                    key={p.uid}
                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-black text-amber-400 w-6">#{idx + 1}</span>
                      <span
                        className="w-4 h-4 rounded border border-white/30 inline-block"
                        style={{ backgroundColor: p.avatarColor }}
                      />
                      <div>
                        <div className="font-bold text-white flex items-center gap-2">
                          <span>{p.username}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-cyan-300 uppercase">
                            {p.role}
                          </span>
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          Lvl {p.level} · {p.title}
                        </div>
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-black text-emerald-300">{p.rankPoints} RP</div>
                      <div className="text-[10px] text-zinc-400">
                        {p.wins} Wins · {p.kills} Kills · {p.studs} Studs
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="flex flex-col gap-4 font-mono text-xs">
              {!firebaseUser ? (
                <div className="p-6 text-center text-zinc-400 bg-zinc-900 rounded-xl border border-zinc-800">
                  Sign in with Google to view persistent Server Database match logs and announcements.
                </div>
              ) : (
                <>
                  {announcements.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[11px] font-black uppercase text-cyan-300 flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5" /> Server Broadcasts
                      </span>
                      {announcements.map((a) => (
                        <div
                          key={a.announcementId}
                          className="p-3 rounded-xl bg-zinc-900 border border-cyan-500/30 text-zinc-200"
                        >
                          <span className="text-amber-300 font-bold">{a.authorName}: </span>
                          <span>{a.message}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    <span className="text-[11px] font-black uppercase text-amber-300">
                      Logged Server Matches ({cloudServer?.totalMatchesPlayed || matches.length})
                    </span>
                    {matches.length === 0 ? (
                      <div className="p-6 text-center text-zinc-400 bg-zinc-900 rounded-xl border border-zinc-800">
                        Complete a match while signed in to save it to the Server Database.
                      </div>
                    ) : (
                      matches.map((m) => (
                        <div
                          key={m.matchId}
                          className="flex items-center justify-between px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800"
                        >
                          <div>
                            <div className="font-bold text-white">
                              {m.isVictory ? '🏆' : '⚔️'} {m.hostName} ·{' '}
                              <span className="uppercase text-cyan-300">{m.mode}</span> (
                              {m.biome})
                            </div>
                            <div className="text-[10px] text-zinc-400">
                              Winner: {m.winnerName} · {m.combatantCount} combatants ·{' '}
                              {m.durationSec}s
                            </div>
                          </div>
                          <span className="font-black text-amber-400 tabular-nums">
                            {m.playerScore} - {m.rivalScore}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-zinc-950 border-t border-zinc-800 flex items-center justify-between text-xs font-mono text-zinc-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-amber-400" /> Target Score: 15 Kills
            </span>
          </div>

          <button
            onClick={() => {
              soundManager.playButtonClick();
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold transition-all border border-zinc-700 cursor-pointer"
          >
            Close Roster [ESC / TAB]
          </button>
        </div>
      </div>
    </div>
  );
};
