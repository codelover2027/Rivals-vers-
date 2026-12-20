/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ElementType =
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'wind'
  | 'earth'
  | 'shadow'
  | 'light'
  | 'plasma'
  | 'gojo'
  | 'sukuna';

export type PowerRank = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export const POWER_RANK_ORDER: PowerRank[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

export interface PowerRankMeta {
  index: number;
  rank: PowerRank;
  label: string;
  unlockLevel: number;
  color: string;
  badgeBg: string;
  badgeBorder: string;
  masteryBonusPct: number;
}

export const POWER_RANK_META: Record<PowerRank, PowerRankMeta> = {
  F: {
    index: 0,
    rank: 'F',
    label: 'F-CLASS',
    unlockLevel: 1,
    color: '#84cc16',
    badgeBg: 'bg-lime-500/20 text-lime-300',
    badgeBorder: 'border-lime-400/60',
    masteryBonusPct: 0,
  },
  E: {
    index: 1,
    rank: 'E',
    label: 'E-CLASS',
    unlockLevel: 2,
    color: '#10b981',
    badgeBg: 'bg-emerald-500/20 text-emerald-300',
    badgeBorder: 'border-emerald-400/60',
    masteryBonusPct: 8,
  },
  D: {
    index: 2,
    rank: 'D',
    label: 'D-CLASS',
    unlockLevel: 3,
    color: '#38bdf8',
    badgeBg: 'bg-sky-500/20 text-sky-300',
    badgeBorder: 'border-sky-400/60',
    masteryBonusPct: 16,
  },
  C: {
    index: 3,
    rank: 'C',
    label: 'C-CLASS',
    unlockLevel: 4,
    color: '#f97316',
    badgeBg: 'bg-orange-500/20 text-orange-300',
    badgeBorder: 'border-orange-400/60',
    masteryBonusPct: 24,
  },
  B: {
    index: 4,
    rank: 'B',
    label: 'B-CLASS',
    unlockLevel: 5,
    color: '#facc15',
    badgeBg: 'bg-yellow-500/20 text-yellow-300',
    badgeBorder: 'border-yellow-400/60',
    masteryBonusPct: 32,
  },
  A: {
    index: 5,
    rank: 'A',
    label: 'A-CLASS',
    unlockLevel: 6,
    color: '#a855f7',
    badgeBg: 'bg-purple-500/20 text-purple-300',
    badgeBorder: 'border-purple-400/60',
    masteryBonusPct: 40,
  },
  S: {
    index: 6,
    rank: 'S',
    label: 'S-CLASS',
    unlockLevel: 7,
    color: '#f59e0b',
    badgeBg: 'bg-amber-500/20 text-amber-300',
    badgeBorder: 'border-amber-400/70',
    masteryBonusPct: 48,
  },
  SS: {
    index: 7,
    rank: 'SS',
    label: 'SS-CLASS',
    unlockLevel: 8,
    color: '#ec4899',
    badgeBg: 'bg-pink-500/20 text-pink-300',
    badgeBorder: 'border-pink-400/75',
    masteryBonusPct: 56,
  },
  SSS: {
    index: 8,
    rank: 'SSS',
    label: 'SSS-CLASS',
    unlockLevel: 9,
    color: '#f43f5e',
    badgeBg: 'bg-gradient-to-r from-cyan-500/25 via-purple-500/25 to-rose-500/25 text-rose-200',
    badgeBorder: 'border-rose-400/80',
    masteryBonusPct: 64,
  },
};

export interface ElementalPowerDef {
  id: ElementType;
  rank: PowerRank;
  rankIndex: number;
  unlockLevel: number;
  blastRadius: number;
  name: string;
  emoji: string;
  title: string;
  themeColor: string;
  color: string;
  accentColor: string;
  secondaryColor: string;
  abilityName: string;
  abilityDescription: string;
  description: string;
  cooldownSeconds: number;
  passiveName: string;
  passiveDescription: string;
  passive: string;
  damage: number;
  effectDuration: number; // e.g. burn duration, freeze duration
  domainName: string;
  domainDescription: string;
  domainColor: string;
  domainDuration: number;
  domainCooldown: number;
  finalFormName?: string;
  finalFormDescription?: string;
  quotes: string[];
}

export const ELEMENTAL_POWERS: Record<ElementType, ElementalPowerDef> = {
  earth: {
    id: 'earth',
    rank: 'F',
    rankIndex: 0,
    unlockLevel: 1,
    blastRadius: 15,
    name: 'Terra Titan',
    emoji: '🌍',
    title: 'F-Class · Seismic Earth Colossus',
    themeColor: '#84cc16',
    color: '#84cc16',
    accentColor: '#b45309',
    secondaryColor: '#fef08a',
    abilityName: 'Seismic Shatterquake',
    abilityDescription: 'Slams the arena floor to erupt massive rock spikes across a 15m radius dealing 105 damage, launching rivals back, and granting +120 Studs.',
    description: 'Slams the arena floor to erupt massive rock spikes across a 15m radius dealing 105 damage, launching rivals back, and granting +120 Studs.',
    cooldownSeconds: 5.5,
    passiveName: 'Titan Bastion',
    passiveDescription: 'Reduces incoming damage by 25% and generates +5 building studs every 2 seconds.',
    passive: 'Reduces incoming damage by 25% and generates +5 building studs every 2 seconds.',
    damage: 105,
    effectDuration: 3.5,
    domainName: 'Monolith Bastion Dome',
    domainDescription: 'Raises a fortified seismic dome (24m) for 7.5s that shatters rival builds, pulses 26 DMG/sec shockwaves, and grants +200 Studs.',
    domainColor: '#84cc16',
    domainDuration: 7.5,
    domainCooldown: 17,
    quotes: ['Earthquake!', 'Unbreakable stone!', 'Shatter the arena!'],
  },
  wind: {
    id: 'wind',
    rank: 'E',
    rankIndex: 1,
    unlockLevel: 2,
    blastRadius: 18,
    name: 'Zephyr Tempest',
    emoji: '🌪️',
    title: 'E-Class · Gale-Runner Tempest',
    themeColor: '#10b981',
    color: '#10b981',
    accentColor: '#059669',
    secondaryColor: '#d1fae5',
    abilityName: 'Supercell Tornado Cyclone',
    abilityDescription: 'Summons a roaring 18m cyclone vortex that deals 95 damage, launches enemies 26m skyward, and propels you into a high-speed aerial glide.',
    description: 'Summons a roaring 18m cyclone vortex that deals 95 damage, launches enemies 26m skyward, and propels you into a high-speed aerial glide.',
    cooldownSeconds: 5.0,
    passiveName: 'Feather Air-Glide',
    passiveDescription: 'Hold Space while airborne to glide swiftly across the arena with zero fall damage and +18% agility.',
    passive: 'Hold Space while airborne to glide swiftly across the arena with zero fall damage and +18% agility.',
    damage: 95,
    effectDuration: 2.5,
    domainName: 'Sky Hurricane Eye',
    domainDescription: 'Generates an upward cyclone sanctuary (24m) for 7.5s that tosses enemies skyward and deals 26 gale DMG/sec.',
    domainColor: '#10b981',
    domainDuration: 7.5,
    domainCooldown: 17,
    quotes: ['Blow them away!', 'Twister incoming!', 'Ride the winds!'],
  },
  ice: {
    id: 'ice',
    rank: 'D',
    rankIndex: 2,
    unlockLevel: 3,
    blastRadius: 12,
    name: 'Glacial Frost',
    emoji: '❄️',
    title: 'D-Class · Cryomancer Warden',
    themeColor: '#38bdf8',
    color: '#38bdf8',
    accentColor: '#0284c7',
    secondaryColor: '#e0f2fe',
    abilityName: 'Absolute Frost Shatter',
    abilityDescription: 'Fires a hyper-chilled surge across 12m that freezes rivals solid in an ice block for 3.5s and deals 110 piercing cryo damage.',
    description: 'Fires a hyper-chilled surge across 12m that freezes rivals solid in an ice block for 3.5s and deals 110 piercing cryo damage.',
    cooldownSeconds: 6.0,
    passiveName: 'Permafrost Overshield',
    passiveDescription: 'Grants +45 frost overshield burst on cast and total immunity to enemy freeze locks.',
    passive: 'Grants +45 frost overshield burst on cast and total immunity to enemy freeze locks.',
    damage: 110,
    effectDuration: 3.5,
    domainName: 'Absolute Zero Palace',
    domainDescription: 'Encases a 24m zone in sub-zero mist for 7.5s, deep-freezing rivals inside and dealing 26 frost DMG/sec while shielding the caster.',
    domainColor: '#0ea5e9',
    domainDuration: 7.5,
    domainCooldown: 17,
    quotes: ['Frozen in place!', 'Sub-zero lock!', 'Absolute zero!'],
  },
  fire: {
    id: 'fire',
    rank: 'C',
    rankIndex: 3,
    unlockLevel: 4,
    blastRadius: 14,
    name: 'Inferno Flame',
    emoji: '🔥',
    title: 'C-Class · Pyromancer Ascendant',
    themeColor: '#f97316',
    color: '#f97316',
    accentColor: '#dc2626',
    secondaryColor: '#fef08a',
    abilityName: 'Dragon Meteor Cataclysm',
    abilityDescription: 'Launches a blazing molten meteor that detonates across a 14m blast radius for 130 AoE damage and sears rivals with 28/s burn for 4s.',
    description: 'Launches a blazing molten meteor that detonates across a 14m blast radius for 130 AoE damage and sears rivals with 28/s burn for 4s.',
    cooldownSeconds: 5.2,
    passiveName: 'Blazing Surge',
    passiveDescription: '+20% weapon reload speed and explosive fire trail on double-jump.',
    passive: '+20% weapon reload speed and explosive fire trail on double-jump.',
    damage: 130,
    effectDuration: 4.0,
    domainName: 'Coffin of the Iron Mountain',
    domainDescription: 'Traps rivals in a scorching 25m volcanic dome for 7.5s that continuously ignites and burns enemies for 30 DMG/sec.',
    domainColor: '#f97316',
    domainDuration: 7.5,
    domainCooldown: 17,
    quotes: ['Burn to ash!', 'Inferno unleashed!', 'Feel the heat!'],
  },
  lightning: {
    id: 'lightning',
    rank: 'B',
    rankIndex: 4,
    unlockLevel: 5,
    blastRadius: 22,
    name: 'Storm Thunder',
    emoji: '⚡',
    title: 'B-Class · Electro-Striker Overlord',
    themeColor: '#facc15',
    color: '#facc15',
    accentColor: '#a855f7',
    secondaryColor: '#fef9c3',
    abilityName: 'Tempest Chain Smite',
    abilityDescription: 'Calls down an orbital thunderbolt that chains across up to 5 rivals within 22m, dealing 145 burst damage with high-voltage shockwaves.',
    description: 'Calls down an orbital thunderbolt that chains across up to 5 rivals within 22m, dealing 145 burst damage with high-voltage shockwaves.',
    cooldownSeconds: 5.2,
    passiveName: 'Static Overdrive',
    passiveDescription: '+35% base sprint speed and high-voltage lightning dash trail.',
    passive: '+35% base sprint speed and high-voltage lightning dash trail.',
    damage: 145,
    effectDuration: 2.0,
    domainName: 'Judgment Thunder Sphere',
    domainDescription: 'Calls down relentless sky lightning bolts inside a 25m electrified dome for 7.5s, striking rivals for 34 DMG/sec.',
    domainColor: '#facc15',
    domainDuration: 7.5,
    domainCooldown: 17,
    quotes: ['Thunder smite!', 'Ride the lightning!', 'Maximum voltage!'],
  },
  shadow: {
    id: 'shadow',
    rank: 'A',
    rankIndex: 5,
    unlockLevel: 6,
    blastRadius: 18,
    name: 'Shadow Void',
    emoji: '🔮',
    title: 'A-Class · Abyssal Void Harbinger',
    themeColor: '#a855f7',
    color: '#a855f7',
    accentColor: '#7e22ce',
    secondaryColor: '#f3e8ff',
    abilityName: 'Abyssal Gravity Singularity',
    abilityDescription: 'Fires a crushing dark void vortex pulling all rivals within 18m toward the core, dealing 165 damage and siphoning +25 HP directly to you.',
    description: 'Fires a crushing dark void vortex pulling all rivals within 18m toward the core, dealing 165 damage and siphoning +25 HP directly to you.',
    cooldownSeconds: 5.5,
    passiveName: 'Shadow Siphon Veil',
    passiveDescription: 'Weapon hits siphon +5% HP life steal, and crouch-sliding grants stealth evasion.',
    passive: 'Weapon hits siphon +5% HP life steal, and crouch-sliding grants stealth evasion.',
    damage: 165,
    effectDuration: 3.0,
    domainName: 'Chimera Shadow Garden',
    domainDescription: 'Floods a 25m zone in living darkness for 8s, slowing rivals, draining 30 HP/sec, and healing the caster every tick.',
    domainColor: '#9333ea',
    domainDuration: 8.0,
    domainCooldown: 18,
    quotes: ['Embrace the abyss!', 'Void claims you!', 'Into the dark!'],
  },
  light: {
    id: 'light',
    rank: 'S',
    rankIndex: 6,
    unlockLevel: 7,
    blastRadius: 14,
    name: 'Solar Radiance',
    emoji: '☀️',
    title: 'S-Class · Dawn Celestial Archon',
    themeColor: '#f59e0b',
    color: '#f59e0b',
    accentColor: '#ea580c',
    secondaryColor: '#fef3c7',
    abilityName: 'Supernova Solar Flare',
    abilityDescription: 'Blasts an overwhelming beam of radiant solar energy across 14m dealing 185 holy damage and granting +50 instant overshield.',
    description: 'Blasts an overwhelming beam of radiant solar energy across 14m dealing 185 holy damage and granting +50 instant overshield.',
    cooldownSeconds: 5.2,
    passiveName: 'Dawn Rejuvenation',
    passiveDescription: 'Continuously regenerates +5 HP every 2 seconds and grants immunity to burn & freeze status effects.',
    passive: 'Continuously regenerates +5 HP every 2 seconds and grants immunity to burn & freeze status effects.',
    damage: 185,
    effectDuration: 2.5,
    domainName: 'Sanctuary of Eternal Dawn',
    domainDescription: 'Projects a golden radiant cathedral (25m) for 8s that scorches enemies for 32 DMG/sec and restores your shield.',
    domainColor: '#f59e0b',
    domainDuration: 8.0,
    domainCooldown: 18,
    quotes: ['Praise the sun!', 'Blinded by the light!', 'Dawn ascends!'],
  },
  plasma: {
    id: 'plasma',
    rank: 'SS',
    rankIndex: 7,
    unlockLevel: 8,
    blastRadius: 16,
    name: 'Cyber Plasma',
    emoji: '⚛️',
    title: 'SS-Class · Hyper-Pulse Technomancer',
    themeColor: '#ec4899',
    color: '#ec4899',
    accentColor: '#06b6d4',
    secondaryColor: '#fce7f3',
    abilityName: 'Quantum Ion Nova',
    abilityDescription: 'Fires an unstable supercharged ion orb detonating in a massive 16m cyber shockwave for 210 damage, vaporizing rival builds instantly.',
    description: 'Fires an unstable supercharged ion orb detonating in a massive 16m cyber shockwave for 210 damage, vaporizing rival builds instantly.',
    cooldownSeconds: 5.2,
    passiveName: 'Superconductor Overclock',
    passiveDescription: '+25% weapon fire rate, rapid reload overclock, and +15% headshot damage.',
    passive: '+25% weapon fire rate, rapid reload overclock, and +15% headshot damage.',
    damage: 210,
    effectDuration: 2.5,
    domainName: 'Quantum Overclock Matrix',
    domainDescription: 'Creates a cybernetic 25m ion field for 8s that disintegrates enemy structures and pulses 34 plasma DMG/sec.',
    domainColor: '#ec4899',
    domainDuration: 8.0,
    domainCooldown: 18,
    quotes: ['Overclocked!', 'Plasma discharge!', 'Systems overload!'],
  },
  gojo: {
    id: 'gojo',
    rank: 'SSS',
    rankIndex: 8,
    unlockLevel: 9,
    blastRadius: 18,
    name: 'Gojo: Limitless',
    emoji: '♾️',
    title: 'SSS-Class · The Honored One',
    themeColor: '#38bdf8',
    color: '#60a5fa',
    accentColor: '#9333ea',
    secondaryColor: '#e0f2fe',
    abilityName: 'Blue · Red · Hollow Purple · Infinity',
    abilityDescription: 'Apex Six Eyes arsenal: [T] Blue (120 DMG pull), [I] Red (150 DMG blast), [F/H] Hollow Purple 200% (250 DMG obliteration), and [O] Infinity (5s invulnerability).',
    description: 'Apex Six Eyes arsenal: [T] Blue (120 DMG pull), [I] Red (150 DMG blast), [F/H] Hollow Purple 200% (250 DMG obliteration), and [O] Infinity (5s invulnerability).',
    cooldownSeconds: 5.0,
    passiveName: 'Infinity Barrier',
    passiveDescription: 'Distorts space around you: reduces incoming damage by 35%, boosts jump velocity by +20%, and [O] grants 5s invulnerability.',
    passive: 'Distorts space around you: reduces incoming damage by 35%, boosts jump velocity by +20%, and [O] grants 5s invulnerability.',
    damage: 250,
    effectDuration: 5.0,
    domainName: 'Infinite Void (Unlimited Void)',
    domainDescription: 'Expands a 28m cosmic barrier dome for 8.5s ([Y] / [X]) that paralyzes rivals inside with 26 DMG/sec overload, grants +80 Shield, and halves cooldowns.',
    domainColor: '#38bdf8',
    domainDuration: 8.5,
    domainCooldown: 19,
    finalFormName: 'Six-Eyes Celestial Limitless (Final Form)',
    finalFormDescription: 'Transforms in full 3D with 6 luminous Limitless wings, dual counter-rotating cosmic halo rings, and orbiting Blue/Red/Purple spheres (+35% Speed, +40% DMG, 2x Cooldowns, +6 HP/s for 15s).',
    quotes: ['Throughout Heaven and Earth, I alone am the honored one.', 'Domain Expansion: Infinite Void!', 'Hollow Technique: Purple!'],
  },
  sukuna: {
    id: 'sukuna',
    rank: 'SSS',
    rankIndex: 8,
    unlockLevel: 9,
    blastRadius: 18,
    name: 'Sukuna: Shrine',
    emoji: '⛩️',
    title: 'SSS-Class · King of Curses',
    themeColor: '#ef4444',
    color: '#ef4444',
    accentColor: '#991b1b',
    secondaryColor: '#fecaca',
    abilityName: 'Dismantle · Cleave · Fuga · RCT',
    abilityDescription: 'Apex King of Curses arsenal: [N] Dismantle (120 DMG x3), [M] Cleave (175 DMG adaptive burst), [F/P] Divine Flame Fuga (280 DMG), and [L] RCT (+85 HP).',
    description: 'Apex King of Curses arsenal: [N] Dismantle (120 DMG x3), [M] Cleave (175 DMG adaptive burst), [F/P] Divine Flame Fuga (280 DMG), and [L] RCT (+85 HP).',
    cooldownSeconds: 4.8,
    passiveName: 'Reverse Cursed Technique',
    passiveDescription: 'Siphons HP on impact, regenerates +4 HP every 2s, +20% combat speed, and [L] unleashes +85 HP instant RCT heal.',
    passive: 'Siphons HP on impact, regenerates +4 HP every 2s, +20% combat speed, and [L] unleashes +85 HP instant RCT heal.',
    damage: 280,
    effectDuration: 4.5,
    domainName: 'Malevolent Shrine',
    domainDescription: 'Manifests a blood-crimson Cursed Torii Shrine barrier (28m) for 8.5s ([K] / [X]): relentless slashes strike rivals for 48 DMG every 0.4s while healing you.',
    domainColor: '#dc2626',
    domainDuration: 8.5,
    domainCooldown: 19,
    finalFormName: 'Heian King of Curses: True Form (Final Form)',
    finalFormDescription: 'Awakens in full 3D with quad articulated demon arms, curved crimson crown horns, cursed spine cleave-blades, and a rotating shrine sigil (+35% Speed, +40% DMG, 2x Cooldowns, +6 HP/s for 15s).',
    quotes: ['Know your place, fool.', 'Domain Expansion: Malevolent Shrine!', 'Dismantle! Fuga — Open.'],
  },
};

export function getPowerRankIndex(elem: ElementType): number {
  return ELEMENTAL_POWERS[elem]?.rankIndex ?? 0;
}

export function getRankMeta(rankOrIndex: PowerRank | number): PowerRankMeta {
  if (typeof rankOrIndex === 'number') {
    const clamped = Math.max(0, Math.min(POWER_RANK_ORDER.length - 1, rankOrIndex));
    return POWER_RANK_META[POWER_RANK_ORDER[clamped]];
  }
  return POWER_RANK_META[rankOrIndex];
}

export function getSortedPowersByRank(): ElementalPowerDef[] {
  return Object.values(ELEMENTAL_POWERS).sort((a, b) => a.rankIndex - b.rankIndex);
}
