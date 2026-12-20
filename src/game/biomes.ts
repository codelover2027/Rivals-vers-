/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type BiomeId = 'cyber' | 'lava' | 'frost' | 'desert' | 'training';
export type ArenaBiome = BiomeId;

export interface BiomeTheme {
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  groundColor: number;
  accentColor: string;
  ambientIntensity: number;
  sunColor: number;
  gradient: string; // Tailwind CSS classes for UI
  border: string;
}

export interface BiomeConfig {
  id: BiomeId;
  name: string;
  emoji: string;
  subtitle: string;
  description: string;
  tagline: string;
  theme: BiomeTheme;
  skyColor: number;
  fogDensity: number;
  keyLightColor: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  rimColor: number;
  accentColorHex: number;
  pillarColorHex: number;
}

export const BIOMES: Record<BiomeId, BiomeConfig> = {
  cyber: {
    id: 'cyber',
    name: 'Neo Cyber Dome',
    emoji: '🏙️',
    subtitle: 'Neon skyscraper rooftops & spring bounce pads',
    description:
      'High-tech metropolis with holographic billboards, rooftop sniper perches, and launch pads.',
    tagline: 'High-tech synthwave arena with holographic skyline',
    theme: {
      skyColor: 0x0b0f1e,
      fogColor: 0x0f172a,
      fogDensity: 0.012,
      groundColor: 0x1e293b,
      accentColor: '#38bdf8',
      ambientIntensity: 0.7,
      sunColor: 0x7dd3fc,
      gradient: 'from-cyan-950/90 via-slate-900 to-indigo-950/90',
      border: 'border-cyan-500/40',
    },
    skyColor: 0x0b0f1e,
    fogDensity: 0.012,
    keyLightColor: 0x7dd3fc,
    hemiSkyColor: 0x38bdf8,
    hemiGroundColor: 0x1e1b4b,
    rimColor: 0x818cf8,
    accentColorHex: 0x3b82f6,
    pillarColorHex: 0x3f3f46,
  },
  lava: {
    id: 'lava',
    name: 'Lava Inferno Dome',
    emoji: '🌋',
    subtitle: 'Molten magma rivers & volcanic heat haze',
    description:
      'Subterranean volcanic chamber with narrow obsidian bridges spanning bubbling lava trenches.',
    tagline: 'Volcanic magma foundry with floating embers and obsidian rock',
    theme: {
      skyColor: 0x1f0a05,
      fogColor: 0x451a03,
      fogDensity: 0.018,
      groundColor: 0x292524,
      accentColor: '#f97316',
      ambientIntensity: 0.65,
      sunColor: 0xfb923c,
      gradient: 'from-orange-950/90 via-stone-950 to-red-950/90',
      border: 'border-orange-500/40',
    },
    skyColor: 0x1f0a05,
    fogDensity: 0.018,
    keyLightColor: 0xfb923c,
    hemiSkyColor: 0xf97316,
    hemiGroundColor: 0x450a0a,
    rimColor: 0xef4444,
    accentColorHex: 0xf97316,
    pillarColorHex: 0x271412,
  },
  frost: {
    id: 'frost',
    name: 'Frost Glacier Dome',
    emoji: '❄️',
    subtitle: 'Sub-zero frozen lake & slick sliding terrain',
    description:
      'Frozen glacier summit with shimmering ice spires and slick terrain ideal for slide-canceling.',
    tagline: 'Sub-zero frozen lake with Aurora Borealis and icy spires',
    theme: {
      skyColor: 0x0c2438,
      fogColor: 0xbae6fd,
      fogDensity: 0.011,
      groundColor: 0xe0f2fe,
      accentColor: '#7dd3fc',
      ambientIntensity: 0.9,
      sunColor: 0xffffff,
      gradient: 'from-sky-900/90 via-slate-900 to-blue-950/90',
      border: 'border-sky-300/40',
    },
    skyColor: 0x0c2438,
    fogDensity: 0.011,
    keyLightColor: 0xffffff,
    hemiSkyColor: 0x38bdf8,
    hemiGroundColor: 0x082f49,
    rimColor: 0x67e8f9,
    accentColorHex: 0x0284c7,
    pillarColorHex: 0x1e293b,
  },
  desert: {
    id: 'desert',
    name: 'Desert Colosseum Dome',
    emoji: '🏜️',
    subtitle: 'Sandstone ruins & ancient sunlit pillars',
    description:
      'Sun-bleached sandstone colosseum with stepped cover, flanking archways, and elevated sniper nests.',
    tagline: 'Sun-bleached sandstone courtyard with ancient golden sun',
    theme: {
      skyColor: 0xd9a066,
      fogColor: 0xfde68a,
      fogDensity: 0.008,
      groundColor: 0xd97706,
      accentColor: '#fbbf24',
      ambientIntensity: 0.95,
      sunColor: 0xfffbeb,
      gradient: 'from-amber-950/90 via-stone-900 to-yellow-950/80',
      border: 'border-amber-500/40',
    },
    skyColor: 0xd9a066,
    fogDensity: 0.008,
    keyLightColor: 0xfffbeb,
    hemiSkyColor: 0xfbbf24,
    hemiGroundColor: 0x451a03,
    rimColor: 0xf59e0b,
    accentColorHex: 0xd97706,
    pillarColorHex: 0x573e2a,
  },
  training: {
    id: 'training',
    name: 'Tactical Range Dome',
    emoji: '🎯',
    subtitle: 'Calibrated target bullseyes & reflex drills',
    description:
      'Clean tactical firing range designed for rapid flick shooting and weapon damage testing.',
    tagline: 'Shooting practice range with distance lanes and pop-up targets',
    theme: {
      skyColor: 0x1e293b,
      fogColor: 0x334155,
      fogDensity: 0.007,
      groundColor: 0x475569,
      accentColor: '#34d399',
      ambientIntensity: 0.85,
      sunColor: 0xf8fafc,
      gradient: 'from-emerald-950/90 via-slate-900 to-zinc-900/90',
      border: 'border-emerald-500/40',
    },
    skyColor: 0x1e293b,
    fogDensity: 0.007,
    keyLightColor: 0xf8fafc,
    hemiSkyColor: 0x06b6d4,
    hemiGroundColor: 0x1e293b,
    rimColor: 0x06b6d4,
    accentColorHex: 0x06b6d4,
    pillarColorHex: 0x334155,
  },
};

export const BIOME_CONFIGS: Record<ArenaBiome, BiomeConfig> = BIOMES;

// Map legacy/removed IDs to active biomes
export const LEGACY_BIOME_MAP: Record<string, BiomeId> = {
  ice: 'frost',
  forest: 'training',
  void: 'cyber',
  volcano: 'lava',
};

export function getSafeBiome(id?: string | null): BiomeConfig {
  if (!id) return BIOMES.cyber;
  if (id in BIOMES) return BIOMES[id as BiomeId];
  if (id in LEGACY_BIOME_MAP) return BIOMES[LEGACY_BIOME_MAP[id]];
  return BIOMES.cyber;
}

export const BIOME_LIST: BiomeConfig[] = Object.values(BIOMES);
