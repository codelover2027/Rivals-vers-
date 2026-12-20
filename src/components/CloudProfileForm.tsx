/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { BIOME_LIST, BiomeId, getSafeBiome } from '../game/biomes';
import { ELEMENTAL_POWERS } from '../game/elements';
import { savePlayerProfile, uploadPlayerAvatar } from '../game/cloudService';

export interface CloudProfileFormSavedData {
  username: string;
  equippedBiome: BiomeId;
  powerClass: string;
  avatarUrl?: string;
}

interface CloudProfileFormProps {
  uid: string;
  initialUsername?: string;
  initialBiome?: BiomeId;
  initialPower?: string;
  initialAvatarUrl?: string;
  initialWins?: number;
  initialEliminations?: number;
  initialStuds?: number;
  onSaved?: (saved: CloudProfileFormSavedData) => void;
}

export const CloudProfileForm: React.FC<CloudProfileFormProps> = ({
  uid,
  initialUsername = 'Owner_Rival',
  initialBiome = 'cyber',
  initialPower = 'gojo',
  initialAvatarUrl,
  initialWins = 0,
  initialEliminations = 0,
  initialStuds = 0,
  onSaved,
}) => {
  const [username, setUsername] = useState(initialUsername);
  const [biome, setBiome] = useState<BiomeId>(getSafeBiome(initialBiome).id);
  const [powerClass, setPowerClass] = useState(initialPower);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string>('');
  const [isError, setIsError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUsername(initialUsername);
  }, [initialUsername]);

  useEffect(() => {
    setBiome(getSafeBiome(initialBiome).id);
  }, [initialBiome]);

  useEffect(() => {
    setPowerClass(initialPower);
  }, [initialPower]);

  const powerOptions = Object.values(ELEMENTAL_POWERS);
  const hasKnownPower = powerOptions.some((p) => p.id === powerClass);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = username.trim();
    if (cleanName.length < 3 || cleanName.length > 20) {
      setIsError(true);
      setStatus('Error: Display name must be between 3 and 20 characters.');
      return;
    }

    setSaving(true);
    setIsError(false);
    setStatus('');

    try {
      let avatarUrl: string | undefined = initialAvatarUrl;
      if (avatarFile) {
        avatarUrl = await uploadPlayerAvatar(uid, avatarFile);
      }

      const safeBiome = getSafeBiome(biome).id;
      await savePlayerProfile({
        uid,
        username: cleanName,
        equippedBiome: safeBiome,
        powerClass,
        wins: initialWins,
        eliminations: initialEliminations,
        studs: initialStuds,
        ...(avatarUrl ? { avatarUrl } : {}),
      });

      setAvatarFile(null);
      setIsError(false);
      setStatus('Saved to Cloud Database!');
      onSaved?.({
        username: cleanName,
        equippedBiome: safeBiome,
        powerClass,
        avatarUrl,
      });
    } catch (err: unknown) {
      setIsError(true);
      const msg = err instanceof Error ? err.message : 'Could not save profile.';
      setStatus(`Error: ${msg}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="w-full bg-slate-950/90 border border-white/10 rounded-3xl p-6 text-white space-y-4 shadow-2xl"
    >
      <h2 className="text-lg font-black tracking-wide uppercase">
        Cloud &amp; DB Profile Form
      </h2>

      {/* Username */}
      <div>
        <label className="block text-xs font-bold uppercase text-white/60 mb-1">
          Display Name
        </label>
        <input
          type="text"
          value={username}
          minLength={3}
          maxLength={20}
          required
          onChange={(e) => setUsername(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 focus:border-cyan-400 outline-none text-sm"
        />
      </div>

      {/* Default Biome */}
      <div>
        <label className="block text-xs font-bold uppercase text-white/60 mb-1">
          Default Arena Biome
        </label>
        <select
          value={biome}
          onChange={(e) => setBiome(e.target.value as BiomeId)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/15 focus:border-cyan-400 outline-none text-sm"
        >
          {BIOME_LIST.map((b) => (
            <option key={b.id} value={b.id}>
              {b.emoji} {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Power Class */}
      <div>
        <label className="block text-xs font-bold uppercase text-white/60 mb-1">
          Active Power Class
        </label>
        <select
          value={powerClass}
          onChange={(e) => setPowerClass(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/15 focus:border-cyan-400 outline-none text-sm"
        >
          {!hasKnownPower && powerClass && (
            <option value={powerClass}>{powerClass}</option>
          )}
          {powerOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.emoji} {p.rank}-Class · {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Cloud Avatar Upload */}
      <div>
        <label className="block text-xs font-bold uppercase text-white/60 mb-1">
          Cloud Avatar (PNG/JPG, max 2MB)
        </label>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
          className="w-full text-xs text-white/70 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-white/15 file:text-white hover:file:bg-white/25 cursor-pointer"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="w-full py-3 rounded-xl bg-cyan-400 text-black font-black uppercase tracking-wider text-sm hover:brightness-110 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
      >
        {saving ? 'Syncing...' : 'Save to Cloud DB'}
      </button>

      {status && (
        <p
          className={`text-xs text-center font-semibold ${
            isError ? 'text-rose-300' : 'text-emerald-300'
          }`}
        >
          {status}
        </p>
      )}
    </form>
  );
};
