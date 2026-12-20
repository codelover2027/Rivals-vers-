/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  Database,
  Download,
  Eye,
  FileCode2,
  FileText,
  FolderOpen,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Search,
  Server,
  Shield,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { useFirebase } from '../firebase';
import { ArenaBiome, getSafeBiome } from '../game/biomes';
import { UserProfile, authManager } from '../game/auth';
import { CharacterSkin } from '../game/character';
import { ELEMENTAL_POWERS, ElementType } from '../game/elements';
import { CloudProfileForm, CloudProfileFormSavedData } from './CloudProfileForm';
import {
  CloudAnnouncement,
  CloudFileMeta,
  CloudFolder,
  CloudMatchRecord,
  CloudPlayerRecord,
  CloudServerState,
  CloudVisibility,
  DEFAULT_SERVER_ID,
  PlayerCloudPreferences,
  deleteCloudFile,
  ensureServerState,
  fetchCloudFileContent,
  fetchLeaderboard,
  fetchServerAnnouncements,
  fetchServerMatches,
  listMyCloudFiles,
  listPublicCloudFiles,
  postServerAnnouncement,
  toggleCloudFileVisibility,
  updateServerSettings,
  uploadBrowserFileToCloud,
  uploadPlayerAvatar,
  uploadTextCloudFile,
} from '../game/cloudService';
import { GameMode } from '../game/engine';

interface CloudStorageModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile: UserProfile;
  playerSkin: CharacterSkin;
  prefs: PlayerCloudPreferences;
  currentBiome: ArenaBiome;
  currentMode: GameMode;
  initialTab?: ModalTab;
  onBiomeChange?: (biome: ArenaBiome) => void;
  onSyncNow: () => Promise<void>;
  onRestoreFromCloud: () => Promise<void>;
}

type ModalTab = 'files' | 'storage' | 'database';

const FOLDERS: Array<{ id: 'all' | CloudFolder; label: string }> = [
  { id: 'all', label: 'All Files' },
  { id: 'loadouts', label: 'Loadouts' },
  { id: 'arenas', label: 'Arenas' },
  { id: 'replays', label: 'Replays' },
  { id: 'media', label: 'Media' },
  { id: 'scripts', label: 'Scripts' },
  { id: 'general', label: 'General' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const CloudStorageModal: React.FC<CloudStorageModalProps> = ({
  isOpen,
  onClose,
  userProfile,
  playerSkin,
  prefs,
  currentBiome,
  currentMode,
  initialTab = 'storage',
  onBiomeChange,
  onSyncNow,
  onRestoreFromCloud,
}) => {
  const { firebaseUser, isVerified, isBootstrappedAdmin, connectionStatus, signInWithGoogle } =
    useFirebase();

  const [activeTab, setActiveTab] = useState<ModalTab>(initialTab);
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);
  const [fileScope, setFileScope] = useState<'mine' | 'public'>('mine');
  const [selectedFolder, setSelectedFolder] = useState<'all' | CloudFolder>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadFolder, setUploadFolder] = useState<CloudFolder>('general');
  const [uploadVisibility, setUploadVisibility] = useState<CloudVisibility>('private');
  const [uploadNotes, setUploadNotes] = useState('');

  const [myFiles, setMyFiles] = useState<CloudFileMeta[]>([]);
  const [publicFiles, setPublicFiles] = useState<CloudFileMeta[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [previewMeta, setPreviewMeta] = useState<CloudFileMeta | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [showNewNote, setShowNewNote] = useState(false);
  const [noteName, setNoteName] = useState('arena_notes.txt');
  const [noteFolder, setNoteFolder] = useState<CloudFolder>('scripts');
  const [noteContent, setNoteContent] = useState('');
  const [noteVisibility, setNoteVisibility] = useState<CloudVisibility>('private');

  // Server DB state
  const [serverState, setServerState] = useState<CloudServerState | null>(null);
  const [leaderboard, setLeaderboard] = useState<CloudPlayerRecord[]>([]);
  const [matchHistory, setMatchHistory] = useState<CloudMatchRecord[]>([]);
  const [announcements, setAnnouncements] = useState<CloudAnnouncement[]>([]);
  const [loadingServerDb, setLoadingServerDb] = useState(false);

  // Admin server edit form
  const [editServerName, setEditServerName] = useState('');
  const [editMotd, setEditMotd] = useState('');
  const [editTickRate, setEditTickRate] = useState(60);
  const [editMaxPlayers, setEditMaxPlayers] = useState(16);
  const [announcementInput, setAnnouncementInput] = useState('');
  const [announcementPriority, setAnnouncementPriority] = useState<'normal' | 'event' | 'alert'>(
    'normal'
  );

  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const isAdmin =
    isBootstrappedAdmin || userProfile.role === 'owner' || userProfile.role === 'admin';

  useEffect(() => {
    return () => {
      if (previewImageUrl) {
        URL.revokeObjectURL(previewImageUrl);
      }
    };
  }, [previewImageUrl]);

  const showToast = (msg: string) => {
    setErrorMessage('');
    setStatusMessage(msg);
  };

  const showError = (err: unknown) => {
    setStatusMessage('');
    setErrorMessage(err instanceof Error ? err.message : String(err));
  };

  const refreshFiles = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingFiles(true);
    try {
      const [mine, pub] = await Promise.all([
        listMyCloudFiles(firebaseUser.uid, 40),
        listPublicCloudFiles(40),
      ]);
      setMyFiles(mine);
      setPublicFiles(pub);
    } catch (err) {
      showError(err);
    } finally {
      setLoadingFiles(false);
    }
  }, [firebaseUser]);

  const refreshServerDatabase = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingServerDb(true);
    try {
      const [srv, lb, matches, anns] = await Promise.all([
        ensureServerState(firebaseUser, DEFAULT_SERVER_ID),
        fetchLeaderboard(25),
        fetchServerMatches(DEFAULT_SERVER_ID, 20),
        fetchServerAnnouncements(DEFAULT_SERVER_ID, 12),
      ]);
      setServerState(srv);
      setEditServerName(srv.name);
      setEditMotd(srv.motd);
      setEditTickRate(srv.tickRate);
      setEditMaxPlayers(srv.maxPlayers);
      setLeaderboard(lb);
      setMatchHistory(matches);
      setAnnouncements(anns);
    } catch (err) {
      showError(err);
    } finally {
      setLoadingServerDb(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (!isOpen || !firebaseUser) return;
    void refreshFiles();
    void refreshServerDatabase();
  }, [isOpen, firebaseUser, refreshFiles, refreshServerDatabase]);

  const displayedFiles = useMemo(() => {
    const base = fileScope === 'mine' ? myFiles : publicFiles;
    return base.filter((f) => {
      if (selectedFolder !== 'all' && f.folder !== selectedFolder) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hitName = f.name.toLowerCase().includes(q);
        const hitNotes = (f.notes || '').toLowerCase().includes(q);
        const hitOwner = (f.ownerName || '').toLowerCase().includes(q);
        if (!hitName && !hitNotes && !hitOwner) return false;
      }
      return true;
    });
  }, [fileScope, myFiles, publicFiles, selectedFolder, searchQuery]);

  const totalMyBytes = useMemo(
    () => myFiles.reduce((acc, f) => acc + (f.sizeBytes || 0), 0),
    [myFiles]
  );

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    try {
      setErrorMessage('');
      await signInWithGoogle();
      showToast('Signed in with Google! Cloud database & File Cloud active.');
    } catch (err) {
      showError(err);
    }
  };

  const handleFileUploadList = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!firebaseUser || !isVerified) {
      showError('Please sign in with Google first to upload files to the File Cloud.');
      return;
    }

    setUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        await uploadBrowserFileToCloud(firebaseUser, f, {
          folder: uploadFolder,
          visibility: uploadVisibility,
          notes: uploadNotes,
          ownerName: userProfile.username,
        });
      }
      setUploadNotes('');
      await refreshFiles();
      showToast(`Uploaded ${files.length} file${files.length > 1 ? 's' : ''} to Cloud Vault.`);
    } catch (err) {
      showError(err);
    } finally {
      setUploading(false);
    }
  };

  const handleBackupProfileLoadout = async () => {
    if (!firebaseUser || !isVerified) {
      showError('Sign in with Google first to back up your loadout.');
      return;
    }
    setUploading(true);
    try {
      const payload = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          profile: {
            username: userProfile.username,
            role: userProfile.role,
            level: userProfile.level,
            xp: userProfile.xp,
            wins: userProfile.wins,
            kills: userProfile.kills,
            studs: userProfile.studs,
            rankPoints: userProfile.rankPoints || 0,
            elementalPower: userProfile.elementalPower || null,
            equippedBadgeId: userProfile.equippedBadgeId || null,
            unlockedBadges: userProfile.unlockedBadges || [],
          },
          avatarSkin: playerSkin,
          preferences: prefs,
        },
        null,
        2
      );
      const stamp = new Date().toISOString().slice(0, 10);
      await uploadTextCloudFile(firebaseUser, {
        name: `${userProfile.username}_loadout_${stamp}.json`,
        folder: 'loadouts',
        mimeType: 'application/json',
        content: payload,
        visibility: 'private',
        notes: `Lvl ${userProfile.level} · ${userProfile.elementalPower || 'unassigned'} loadout backup`,
        ownerName: userProfile.username,
      });
      await refreshFiles();
      showToast('Saved profile & loadout backup to Cloud Vault (/loadouts).');
    } catch (err) {
      showError(err);
    } finally {
      setUploading(false);
    }
  };

  const handleSaveArenaConfig = async () => {
    if (!firebaseUser || !isVerified) {
      showError('Sign in with Google first to save arena configs.');
      return;
    }
    setUploading(true);
    try {
      const payload = JSON.stringify(
        {
          savedAt: new Date().toISOString(),
          serverId: DEFAULT_SERVER_ID,
          biome: currentBiome,
          mode: currentMode,
          tickRate: serverState?.tickRate || 60,
          maxPlayers: serverState?.maxPlayers || 16,
          host: userProfile.username,
        },
        null,
        2
      );
      await uploadTextCloudFile(firebaseUser, {
        name: `arena_${currentBiome}_${currentMode}_${Date.now()}.json`,
        folder: 'arenas',
        mimeType: 'application/json',
        content: payload,
        visibility: 'public',
        notes: `${currentBiome} biome · ${currentMode} arena configuration`,
        ownerName: userProfile.username,
      });
      await refreshFiles();
      showToast('Saved public arena preset to File Cloud (/arenas).');
    } catch (err) {
      showError(err);
    } finally {
      setUploading(false);
    }
  };

  const handleCreateTextNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isVerified) {
      showError('Sign in with Google first.');
      return;
    }
    if (!noteName.trim()) {
      showError('Enter a filename.');
      return;
    }
    setUploading(true);
    try {
      const mime = noteName.toLowerCase().endsWith('.json') ? 'application/json' : 'text/plain';
      await uploadTextCloudFile(firebaseUser, {
        name: noteName.trim(),
        folder: noteFolder,
        mimeType: mime,
        content: noteContent,
        visibility: noteVisibility,
        notes: 'Created in File Cloud editor',
        ownerName: userProfile.username,
      });
      setShowNewNote(false);
      setNoteContent('');
      await refreshFiles();
      showToast(`Created ${noteName.trim()} in File Cloud.`);
    } catch (err) {
      showError(err);
    } finally {
      setUploading(false);
    }
  };

  const handlePreviewFile = async (meta: CloudFileMeta) => {
    setPreviewMeta(meta);
    setPreviewText(null);
    if (previewImageUrl) {
      URL.revokeObjectURL(previewImageUrl);
      setPreviewImageUrl(null);
    }
    setPreviewLoading(true);
    try {
      const res = await fetchCloudFileContent(meta);
      if (res.text !== undefined) {
        setPreviewText(res.text);
      } else if (res.blob) {
        if (meta.mimeType.startsWith('image/')) {
          setPreviewImageUrl(URL.createObjectURL(res.blob));
        } else {
          setPreviewText(
            `Binary cloud file (${meta.mimeType}, ${formatBytes(meta.sizeBytes)}). Click Download to save locally.`
          );
        }
      }
    } catch (err) {
      showError(err);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownloadFile = async (meta: CloudFileMeta) => {
    try {
      const res = await fetchCloudFileContent(meta);
      const blob =
        res.blob || new Blob([res.text || ''], { type: meta.mimeType || 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = meta.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${meta.name}.`);
    } catch (err) {
      showError(err);
    }
  };

  const handleToggleVisibility = async (meta: CloudFileMeta) => {
    try {
      const next: CloudVisibility = meta.visibility === 'public' ? 'private' : 'public';
      await toggleCloudFileVisibility(meta, next);
      await refreshFiles();
      if (previewMeta?.fileId === meta.fileId) {
        setPreviewMeta({ ...meta, visibility: next });
      }
      showToast(`Set ${meta.name} to ${next.toUpperCase()}.`);
    } catch (err) {
      showError(err);
    }
  };

  const handleDeleteFile = async (meta: CloudFileMeta) => {
    try {
      await deleteCloudFile(meta);
      if (previewMeta?.fileId === meta.fileId) {
        setPreviewMeta(null);
        setPreviewText(null);
      }
      await refreshFiles();
      showToast(`Deleted ${meta.name}.`);
    } catch (err) {
      showError(err);
    }
  };

  const handleSaveServerSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateServerSettings({
        name: editServerName,
        motd: editMotd,
        tickRate: editTickRate,
        maxPlayers: editMaxPlayers,
      });
      await refreshServerDatabase();
      showToast('Server database configuration updated.');
    } catch (err) {
      showError(err);
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !announcementInput.trim()) return;
    try {
      await postServerAnnouncement(
        firebaseUser,
        userProfile.username,
        announcementInput.trim(),
        announcementPriority
      );
      setAnnouncementInput('');
      await refreshServerDatabase();
      showToast('Announcement saved to Server Database.');
    } catch (err) {
      showError(err);
    }
  };

  const handleAvatarUpload = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!firebaseUser || !isVerified) {
      showError('Please sign in with Google first to upload a custom avatar.');
      return;
    }
    setUploadingAvatar(true);
    try {
      const url = await uploadPlayerAvatar(firebaseUser.uid, file);
      const current = authManager.getProfile();
      authManager.saveProfile({
        ...current,
        avatarUrl: url,
        equippedBiome: getSafeBiome(currentBiome).id,
      });
      showToast('Custom avatar uploaded to Firebase Storage & synced to profile!');
    } catch (err) {
      showError(err);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleProfileFormSaved = (saved: CloudProfileFormSavedData) => {
    const current = authManager.getProfile();
    const validPower =
      saved.powerClass && ELEMENTAL_POWERS[saved.powerClass as ElementType]
        ? (saved.powerClass as ElementType)
        : current.elementalPower;
    authManager.saveProfile(
      {
        ...current,
        username: saved.username,
        equippedBiome: saved.equippedBiome,
        ...(validPower ? { elementalPower: validPower } : {}),
        ...(saved.avatarUrl ? { avatarUrl: saved.avatarUrl } : {}),
      },
      true
    );
    onBiomeChange?.(saved.equippedBiome);
    void refreshServerDatabase();
    showToast('Cloud profile saved & synced to Firestore!');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 select-none">
      <div className="relative w-full max-w-6xl bg-slate-950 border-2 border-cyan-500/50 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[93vh] font-mono text-slate-100">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center text-cyan-300">
              <Cloud className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-white tracking-wider uppercase">
                  Server Database · Data Storage · File Cloud
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${
                    connectionStatus === 'offline'
                      ? 'bg-rose-950 border-rose-500/60 text-rose-300'
                      : 'bg-emerald-950 border-emerald-500/60 text-emerald-300'
                  }`}
                >
                  {connectionStatus === 'offline' ? 'Offline' : 'Firestore Live'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {firebaseUser
                  ? `Synced as ${firebaseUser.email} (${isAdmin ? 'Owner / Admin' : 'Player'})`
                  : 'Sign in with Google to sync player saves, server records, and cloud files'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!firebaseUser && (
              <button
                onClick={handleGoogleSignIn}
                className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase cursor-pointer"
              >
                Sign in with Google
              </button>
            )}
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-nav Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 bg-slate-900/70 border-b border-slate-800">
          <div className="flex gap-1.5">
            <button
              onClick={() => setActiveTab('files')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black uppercase cursor-pointer transition-colors ${
                activeTab === 'files'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>File Cloud ({myFiles.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('storage')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black uppercase cursor-pointer transition-colors ${
                activeTab === 'storage'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>Data Storage</span>
            </button>
            <button
              onClick={() => setActiveTab('database')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black uppercase cursor-pointer transition-colors ${
                activeTab === 'database'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Server Database</span>
            </button>
          </div>

          {firebaseUser && (
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span>Vault Usage: {formatBytes(totalMyBytes)}</span>
              <button
                onClick={() => {
                  void refreshFiles();
                  void refreshServerDatabase();
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                title="Refresh Cloud Data"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Feedback banners */}
        {(statusMessage || errorMessage) && (
          <div className="px-5 pt-3">
            {errorMessage && (
              <div className="bg-rose-950 border border-rose-500/60 text-rose-200 text-xs px-3.5 py-2 rounded-xl flex items-center justify-between">
                <span>{errorMessage}</span>
                <button onClick={() => setErrorMessage('')} className="text-rose-400 cursor-pointer">
                  ✕
                </button>
              </div>
            )}
            {statusMessage && (
              <div className="bg-emerald-950 border border-emerald-500/60 text-emerald-200 text-xs px-3.5 py-2 rounded-xl flex items-center justify-between">
                <span>{statusMessage}</span>
                <button
                  onClick={() => setStatusMessage('')}
                  className="text-emerald-400 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {!firebaseUser ? (
            <div className="max-w-lg mx-auto my-10 bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-300">
                <Cloud className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-black text-white">Connect Google Account to Cloud</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Sign in with Google to unlock persistent Firestore Data Storage for your XP, Studs,
                Ranks &amp; Daily Challenges, real-time Server Database leaderboards, and the File
                Cloud vault for loadouts, arena configs, replays, and media uploads.
              </p>
              <button
                onClick={handleGoogleSignIn}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : activeTab === 'files' ? (
            <div className="flex flex-col gap-4">
              {/* Upload & Quick Export Bar */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void handleFileUploadList(e.dataTransfer.files);
                }}
                className={`rounded-2xl border-2 border-dashed p-4 transition-colors ${
                  isDragging
                    ? 'border-cyan-400 bg-cyan-950/40'
                    : 'border-slate-700 bg-slate-900/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void handleFileUploadList(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-black text-xs uppercase cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>{uploading ? 'Uploading...' : 'Upload File (Max 8MB)'}</span>
                    </button>

                    <button
                      onClick={() => setShowNewNote((v) => !v)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>New Text / JSON</span>
                    </button>

                    <button
                      onClick={() => void handleBackupProfileLoadout()}
                      disabled={uploading}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/50 text-emerald-200 font-bold text-xs cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Backup Loadout</span>
                    </button>

                    <button
                      onClick={() => void handleSaveArenaConfig()}
                      disabled={uploading}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-950 hover:bg-amber-900 border border-amber-500/50 text-amber-200 font-bold text-xs cursor-pointer"
                    >
                      <Server className="w-3.5 h-3.5 text-amber-400" />
                      <span>Save Arena Preset</span>
                    </button>
                  </div>

                  {/* Upload destination options */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <select
                      value={uploadFolder}
                      onChange={(e) => setUploadFolder(e.target.value as CloudFolder)}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                    >
                      {FOLDERS.filter((f) => f.id !== 'all').map((f) => (
                        <option key={f.id} value={f.id}>
                          Folder: {f.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={uploadVisibility}
                      onChange={(e) => setUploadVisibility(e.target.value as CloudVisibility)}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                    >
                      <option value="private">Private</option>
                      <option value="public">Public Server</option>
                    </select>
                    <input
                      type="text"
                      value={uploadNotes}
                      onChange={(e) => setUploadNotes(e.target.value)}
                      placeholder="Optional note..."
                      maxLength={120}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white w-36"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Drag &amp; drop files here. Text/JSON/configs up to 350 KB persist directly in
                  Firestore; images, audio, and larger assets up to 8 MB upload to the authenticated
                  Server Vault.
                </p>
              </div>

              {/* Inline Text/JSON Creator */}
              {showNewNote && (
                <form
                  onSubmit={(e) => void handleCreateTextNote(e)}
                  className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-4 flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={noteName}
                      onChange={(e) => setNoteName(e.target.value)}
                      placeholder="filename.json or notes.txt"
                      maxLength={120}
                      className="flex-1 min-w-[180px] bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                    />
                    <select
                      value={noteFolder}
                      onChange={(e) => setNoteFolder(e.target.value as CloudFolder)}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-slate-200"
                    >
                      {FOLDERS.filter((f) => f.id !== 'all').map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={noteVisibility}
                      onChange={(e) => setNoteVisibility(e.target.value as CloudVisibility)}
                      className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-slate-200"
                    >
                      <option value="private">Private</option>
                      <option value="public">Public Server</option>
                    </select>
                  </div>
                  <textarea
                    rows={5}
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    placeholder="Paste JSON loadout, arena notes, or script config..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-slate-100"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNewNote(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={uploading}
                      className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase cursor-pointer"
                    >
                      Save to Cloud
                    </button>
                  </div>
                </form>
              )}

              {/* Filters: Scope + Folders + Search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setFileScope('mine')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      fileScope === 'mine'
                        ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-200'
                        : 'bg-slate-900 border border-slate-800 text-slate-400'
                    }`}
                  >
                    My Files ({myFiles.length})
                  </button>
                  <button
                    onClick={() => setFileScope('public')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      fileScope === 'public'
                        ? 'bg-amber-500/20 border border-amber-400 text-amber-200'
                        : 'bg-slate-900 border border-slate-800 text-slate-400'
                    }`}
                  >
                    Server Public ({publicFiles.length})
                  </button>
                  <span className="text-slate-700 mx-1">|</span>
                  {FOLDERS.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setSelectedFolder(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        selectedFolder === f.id
                          ? 'bg-slate-700 text-white'
                          : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search cloud files..."
                    className="bg-slate-900 border border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white w-48"
                  />
                </div>
              </div>

              {/* Files Grid + Preview Pane */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 flex flex-col gap-2">
                  {loadingFiles ? (
                    <div className="p-8 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">
                      Loading cloud files...
                    </div>
                  ) : displayedFiles.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">
                      No cloud files match this filter yet. Upload a file or click Backup Loadout!
                    </div>
                  ) : (
                    displayedFiles.map((meta) => {
                      const canManage =
                        meta.ownerUid === firebaseUser.uid || isAdmin;
                      const isImg = meta.mimeType.startsWith('image/');
                      const isJson = meta.mimeType.includes('json') || meta.name.endsWith('.json');

                      return (
                        <div
                          key={meta.fileId}
                          className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border transition-colors ${
                            previewMeta?.fileId === meta.fileId
                              ? 'bg-cyan-950/40 border-cyan-400'
                              : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-9 h-9 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
                              {isImg ? (
                                <ImageIcon className="w-4 h-4 text-pink-400" />
                              ) : isJson ? (
                                <FileCode2 className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <FileText className="w-4 h-4 text-cyan-400" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-white truncate">
                                  {meta.name}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 uppercase">
                                  {meta.folder}
                                </span>
                                <span
                                  className={`text-[10px] px-1.5 py-0.5 rounded border ${
                                    meta.visibility === 'public'
                                      ? 'bg-amber-950 border-amber-500/50 text-amber-300'
                                      : 'bg-slate-950 border-slate-700 text-slate-400'
                                  }`}
                                >
                                  {meta.visibility === 'public' ? 'Public' : 'Private'}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                {formatBytes(meta.sizeBytes)} · {meta.ownerName} ·{' '}
                                {meta.storageKind === 'firestore_text'
                                  ? 'Firestore Cloud'
                                  : 'Server Vault'}
                                {meta.notes ? ` · ${meta.notes}` : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => void handlePreviewFile(meta)}
                              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                              title="Preview"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => void handleDownloadFile(meta)}
                              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 cursor-pointer"
                              title="Download"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            {canManage && (
                              <>
                                <button
                                  onClick={() => void handleToggleVisibility(meta)}
                                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 cursor-pointer"
                                  title={
                                    meta.visibility === 'public'
                                      ? 'Make Private'
                                      : 'Share Publicly on Server'
                                  }
                                >
                                  {meta.visibility === 'public' ? (
                                    <Globe className="w-3.5 h-3.5" />
                                  ) : (
                                    <Lock className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  onClick={() => void handleDeleteFile(meta)}
                                  className="p-2 rounded-lg bg-slate-800 hover:bg-rose-950 text-rose-400 cursor-pointer"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Inspector / Preview Panel */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3 min-h-[260px]">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-black uppercase text-slate-300">
                      File Preview
                    </span>
                    {previewMeta && (
                      <span className="text-[10px] text-cyan-300 truncate max-w-[170px]">
                        {previewMeta.name}
                      </span>
                    )}
                  </div>

                  {!previewMeta ? (
                    <div className="flex-1 flex items-center justify-center text-center text-xs text-slate-500 p-4">
                      Select any file and click the eye icon to inspect its cloud payload.
                    </div>
                  ) : previewLoading ? (
                    <div className="flex-1 flex items-center justify-center text-xs text-cyan-300">
                      Fetching from cloud...
                    </div>
                  ) : previewImageUrl ? (
                    <div className="flex flex-col gap-2">
                      <img
                        src={previewImageUrl}
                        alt={previewMeta.name}
                        className="max-h-64 w-full object-contain rounded-xl bg-slate-950 border border-slate-800"
                      />
                      <button
                        onClick={() => void handleDownloadFile(previewMeta)}
                        className="py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase cursor-pointer"
                      >
                        Download Image
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 flex-1">
                      <pre className="flex-1 max-h-72 overflow-auto bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] text-slate-200 whitespace-pre-wrap break-words">
                        {previewText ?? ''}
                      </pre>
                      <button
                        onClick={() => void handleDownloadFile(previewMeta)}
                        className="py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase cursor-pointer"
                      >
                        Download File
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : activeTab === 'storage' ? (
            <div className="flex flex-col gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-white uppercase">
                    Cloud Player Data Storage
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Public stats live in <code className="text-cyan-300">/players/{firebaseUser.uid}</code>;
                    private account data, badges &amp; daily challenges are isolated in{' '}
                    <code className="text-emerald-300">/private/save</code>.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      void onSyncNow()
                        .then(() => showToast('Player data saved to Firestore Cloud.'))
                        .catch(showError);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Sync to Cloud</span>
                  </button>
                  <button
                    onClick={() => {
                      void onRestoreFromCloud()
                        .then(() => showToast('Restored player profile & preferences from Cloud.'))
                        .catch(showError);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 font-bold text-xs uppercase cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Pull Cloud Save</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                  <span className="text-[10px] text-slate-400 uppercase block">Username &amp; Role</span>
                  <span className="text-sm font-black text-white">{userProfile.username}</span>
                  <span className="text-[11px] text-cyan-300 block uppercase mt-0.5">
                    {userProfile.role}
                  </span>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                  <span className="text-[10px] text-slate-400 uppercase block">Level &amp; XP</span>
                  <span className="text-sm font-black text-emerald-300">
                    Lvl {userProfile.level} ({userProfile.xp} XP)
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    {userProfile.rankPoints || 0} Rank Points
                  </span>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                  <span className="text-[10px] text-slate-400 uppercase block">Combat Record</span>
                  <span className="text-sm font-black text-amber-300">
                    {userProfile.wins} Wins · {userProfile.kills} Kills
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    {userProfile.studs} Studs
                  </span>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                  <span className="text-[10px] text-slate-400 uppercase block">Customization</span>
                  <span className="text-sm font-black text-white capitalize">
                    {playerSkin.headgear}
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    {(userProfile.unlockedBadges || []).length} Badges ·{' '}
                    {prefs.mobileMode ? 'Mobile Touch' : 'Keyboard'}
                  </span>
                </div>
              </div>

              {/* Avatar Storage & Equipped Biome Sync */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  {userProfile.avatarUrl ? (
                    <img
                      src={userProfile.avatarUrl}
                      alt={userProfile.username}
                      className="w-12 h-12 rounded-xl object-cover border border-cyan-400/50 bg-slate-950"
                    />
                  ) : (
                    <div
                      className="w-12 h-12 rounded-xl border border-slate-700 flex items-center justify-center text-sm font-black text-white"
                      style={{ backgroundColor: playerSkin.torsoColor }}
                    >
                      {userProfile.username.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-black text-white uppercase">
                      Custom Avatar &amp; Equipped Biome
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Equipped Dome: {getSafeBiome(currentBiome).emoji}{' '}
                      <span className="text-cyan-300 font-bold">
                        {getSafeBiome(currentBiome).name}
                      </span>{' '}
                      · {userProfile.avatarUrl ? 'Cloud Avatar Active' : 'Using Block Skin'}
                    </div>
                  </div>
                </div>

                <div>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleAvatarUpload(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <button
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-black text-xs uppercase cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{uploadingAvatar ? 'Uploading...' : 'Upload Avatar (Max 2MB)'}</span>
                  </button>
                </div>
              </div>

              <div className="flex justify-center">
                <CloudProfileForm
                  uid={firebaseUser.uid}
                  initialUsername={userProfile.username}
                  initialBiome={getSafeBiome(userProfile.equippedBiome || currentBiome).id}
                  initialPower={userProfile.elementalPower || 'earth'}
                  initialAvatarUrl={userProfile.avatarUrl}
                  initialWins={userProfile.wins}
                  initialEliminations={userProfile.kills}
                  initialStuds={userProfile.studs}
                  onSaved={handleProfileFormSaved}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {loadingServerDb && !serverState ? (
                <div className="p-8 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">
                  Loading server database...
                </div>
              ) : (
                <>
                  {/* Server Record Overview + Admin Config Editor */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase text-amber-300 flex items-center gap-1.5">
                          <Server className="w-4 h-4" /> Server Record ({DEFAULT_SERVER_ID})
                        </span>
                        <span className="text-[11px] text-emerald-300 font-bold">
                          {serverState?.totalMatchesPlayed || 0} Matches Logged
                        </span>
                      </div>

                      {isAdmin || serverState?.ownerUid === firebaseUser.uid ? (
                        <form
                          onSubmit={(e) => void handleSaveServerSettings(e)}
                          className="flex flex-col gap-2.5 text-xs"
                        >
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block mb-1">
                              Server Name
                            </label>
                            <input
                              type="text"
                              value={editServerName}
                              onChange={(e) => setEditServerName(e.target.value)}
                              maxLength={64}
                              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block mb-1">
                              Server MOTD
                            </label>
                            <input
                              type="text"
                              value={editMotd}
                              onChange={(e) => setEditMotd(e.target.value)}
                              maxLength={200}
                              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[10px] text-slate-400 uppercase block mb-1">
                                Tick Rate (Hz)
                              </label>
                              <input
                                type="number"
                                min={20}
                                max={128}
                                value={editTickRate}
                                onChange={(e) => setEditTickRate(Number(e.target.value))}
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-400 uppercase block mb-1">
                                Max Players
                              </label>
                              <input
                                type="number"
                                min={2}
                                max={64}
                                value={editMaxPlayers}
                                onChange={(e) => setEditMaxPlayers(Number(e.target.value))}
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white"
                              />
                            </div>
                          </div>
                          <button
                            type="submit"
                            className="mt-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black uppercase cursor-pointer"
                          >
                            Update Server Database Config
                          </button>
                        </form>
                      ) : (
                        <div className="text-xs text-slate-300 flex flex-col gap-1.5">
                          <div>
                            <span className="text-slate-400">Name:</span> {serverState?.name}
                          </div>
                          <div>
                            <span className="text-slate-400">MOTD:</span> {serverState?.motd}
                          </div>
                          <div>
                            <span className="text-slate-400">Settings:</span> {serverState?.tickRate}Hz
                            · Max {serverState?.maxPlayers} Players · Biome{' '}
                            {serverState?.activeBiome}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Server Broadcasts / Announcements */}
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3">
                      <span className="text-xs font-black uppercase text-cyan-300 flex items-center gap-1.5">
                        <Shield className="w-4 h-4" /> Server Announcements
                      </span>
                      {isAdmin && (
                        <form
                          onSubmit={(e) => void handlePostAnnouncement(e)}
                          className="flex gap-2"
                        >
                          <input
                            type="text"
                            value={announcementInput}
                            onChange={(e) => setAnnouncementInput(e.target.value)}
                            maxLength={240}
                            placeholder="Post persistent server broadcast..."
                            className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
                          />
                          <select
                            value={announcementPriority}
                            onChange={(e) =>
                              setAnnouncementPriority(
                                e.target.value as 'normal' | 'event' | 'alert'
                              )
                            }
                            className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-200"
                          >
                            <option value="normal">Normal</option>
                            <option value="event">Event</option>
                            <option value="alert">Alert</option>
                          </select>
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase cursor-pointer"
                          >
                            Post
                          </button>
                        </form>
                      )}
                      <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
                        {announcements.length === 0 ? (
                          <span className="text-xs text-slate-500">No announcements posted yet.</span>
                        ) : (
                          announcements.map((a) => (
                            <div
                              key={a.announcementId}
                              className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                            >
                              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                                <span className="font-bold text-amber-300">{a.authorName}</span>
                                <span className="uppercase">{a.priority}</span>
                              </div>
                              <p className="text-slate-200">{a.message}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Cloud Leaderboard + Match History */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-2">
                      <span className="text-xs font-black uppercase text-emerald-300 flex items-center gap-1.5">
                        <Trophy className="w-4 h-4" /> Cloud Player Leaderboard
                      </span>
                      <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto">
                        {leaderboard.map((p, i) => (
                          <div
                            key={p.uid}
                            className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-amber-300 font-black w-5">#{i + 1}</span>
                              <span
                                className="w-3 h-3 rounded-sm inline-block"
                                style={{ backgroundColor: p.avatarColor }}
                              />
                              <span className="font-bold text-white">{p.username}</span>
                              <span className="text-[10px] text-slate-400 uppercase">{p.role}</span>
                            </div>
                            <div className="text-[11px] text-cyan-300 font-bold tabular-nums">
                              {p.rankPoints} RP · {p.wins}W / {p.kills}K
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-2">
                      <span className="text-xs font-black uppercase text-amber-300">
                        Recent Server Match History
                      </span>
                      <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto">
                        {matchHistory.length === 0 ? (
                          <span className="text-xs text-slate-500">
                            Finish a match while signed in to log it to the Server Database.
                          </span>
                        ) : (
                          matchHistory.map((m) => (
                            <div
                              key={m.matchId}
                              className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                            >
                              <div>
                                <div className="font-bold text-white">
                                  {m.isVictory ? '🏆' : '⚔️'} {m.hostName} ·{' '}
                                  <span className="uppercase text-cyan-300">{m.mode}</span>
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  Winner: {m.winnerName} · {m.biome} · {m.durationSec}s
                                </div>
                              </div>
                              <div className="font-black text-amber-300 tabular-nums">
                                {m.playerScore} - {m.rivalScore}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
