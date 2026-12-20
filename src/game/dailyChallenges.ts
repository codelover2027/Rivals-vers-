/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DailyChallengeType =
  | 'headshots'
  | 'build_walls'
  | 'build_structures'
  | 'eliminations'
  | 'slide_hits'
  | 'elemental_casts'
  | 'match_wins'
  | 'damage_dealt';

export type CosmeticBadgeId =
  | 'deadeye_emblem'
  | 'iron_architect'
  | 'kinetic_phantom'
  | 'crimson_reaper'
  | 'arcane_sovereign'
  | 'crown_victor'
  | 'celestial_paragon'
  | 'rookie_spark';

export type BadgeRarity = 'Rare' | 'Epic' | 'Mythic' | 'Celestial';

export interface CosmeticBadge {
  id: CosmeticBadgeId;
  name: string;
  shortTag: string;
  emoji: string;
  rarity: BadgeRarity;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
}

export const COSMETIC_BADGES: Record<CosmeticBadgeId, CosmeticBadge> = {
  deadeye_emblem: {
    id: 'deadeye_emblem',
    name: 'Deadeye Halo',
    shortTag: 'DEADEYE',
    emoji: '🎯',
    rarity: 'Rare',
    description: 'Awarded for surgical headshot precision in the arena.',
    primaryColor: '#38bdf8',
    secondaryColor: '#0284c7',
    bgClass: 'bg-sky-950/90',
    borderClass: 'border-sky-400/70',
    textClass: 'text-sky-200',
  },
  iron_architect: {
    id: 'iron_architect',
    name: 'Iron Architect',
    shortTag: 'ARCHITECT',
    emoji: '🧱',
    rarity: 'Rare',
    description: 'Forged by rapid defensive walling and high-ground builds.',
    primaryColor: '#fb923c',
    secondaryColor: '#c2410c',
    bgClass: 'bg-orange-950/90',
    borderClass: 'border-orange-400/70',
    textClass: 'text-orange-200',
  },
  kinetic_phantom: {
    id: 'kinetic_phantom',
    name: 'Kinetic Phantom',
    shortTag: 'SLIDE PRO',
    emoji: '⚡',
    rarity: 'Epic',
    description: 'Earned through high-speed knee slide tackles and slide shots.',
    primaryColor: '#22d3ee',
    secondaryColor: '#facc15',
    bgClass: 'bg-cyan-950/90',
    borderClass: 'border-cyan-400/80',
    textClass: 'text-cyan-200',
  },
  crimson_reaper: {
    id: 'crimson_reaper',
    name: 'Crimson Reaper',
    shortTag: 'REAPER',
    emoji: '💀',
    rarity: 'Epic',
    description: 'Claimed by relentlessly eliminating rival combatants.',
    primaryColor: '#fb7185',
    secondaryColor: '#be123c',
    bgClass: 'bg-rose-950/90',
    borderClass: 'border-rose-400/80',
    textClass: 'text-rose-200',
  },
  arcane_sovereign: {
    id: 'arcane_sovereign',
    name: 'Arcane Sovereign',
    shortTag: 'ARCANE',
    emoji: '🔮',
    rarity: 'Mythic',
    description: 'Bestowed upon masters of elemental arts and Domain Expansions.',
    primaryColor: '#c084fc',
    secondaryColor: '#7e22ce',
    bgClass: 'bg-purple-950/90',
    borderClass: 'border-purple-400/85',
    textClass: 'text-purple-200',
  },
  crown_victor: {
    id: 'crown_victor',
    name: 'Solar Victor',
    shortTag: 'VICTOR',
    emoji: '👑',
    rarity: 'Mythic',
    description: 'Reserved for proven duelists who close out arena victories.',
    primaryColor: '#fbbf24',
    secondaryColor: '#d97706',
    bgClass: 'bg-amber-950/90',
    borderClass: 'border-amber-400/85',
    textClass: 'text-amber-200',
  },
  celestial_paragon: {
    id: 'celestial_paragon',
    name: 'Celestial Paragon',
    shortTag: 'PARAGON',
    emoji: '🌟',
    rarity: 'Celestial',
    description: 'Precious crest symbolizing peak daily combat mastery.',
    primaryColor: '#f472b6',
    secondaryColor: '#38bdf8',
    bgClass: 'bg-indigo-950/95',
    borderClass: 'border-pink-400/85',
    textClass: 'text-pink-200',
  },
  rookie_spark: {
    id: 'rookie_spark',
    name: 'Arena Vanguard',
    shortTag: 'VANGUARD',
    emoji: '🛡️',
    rarity: 'Rare',
    description: 'Frontline crest awarded for consistent daily arena deployment.',
    primaryColor: '#34d399',
    secondaryColor: '#059669',
    bgClass: 'bg-emerald-950/90',
    borderClass: 'border-emerald-400/70',
    textClass: 'text-emerald-200',
  },
};

export const ALL_COSMETIC_BADGE_IDS = Object.keys(COSMETIC_BADGES) as CosmeticBadgeId[];

export type ChallengeDifficulty = 'Standard' | 'Veteran' | 'Elite';

export interface DailyChallenge {
  id: string;
  type: DailyChallengeType;
  title: string;
  description: string;
  targetCount: number;
  currentCount: number;
  completed: boolean;
  claimed: boolean;
  rewardRankPoints: number;
  rewardStuds: number;
  rewardBadgeId?: CosmeticBadgeId;
  difficulty: ChallengeDifficulty;
  dateKey: string;
}

interface ChallengeTemplate {
  type: DailyChallengeType;
  category: 'combat' | 'building' | 'mastery';
  title: string;
  formatDesc: (target: number) => string;
  targetsByDifficulty: Record<ChallengeDifficulty, number[]>;
  badgePool: CosmeticBadgeId[];
}

const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  {
    type: 'headshots',
    category: 'combat',
    title: 'Headhunter Precision',
    formatDesc: (n) => `Get ${n} headshots on rival combatants`,
    targetsByDifficulty: {
      Standard: [3, 5],
      Veteran: [5, 7],
      Elite: [8, 10],
    },
    badgePool: ['deadeye_emblem', 'celestial_paragon'],
  },
  {
    type: 'build_walls',
    category: 'building',
    title: 'Fortress Architect',
    formatDesc: (n) => `Build ${n} walls in the arena`,
    targetsByDifficulty: {
      Standard: [8, 10],
      Veteran: [10, 14],
      Elite: [16, 20],
    },
    badgePool: ['iron_architect', 'rookie_spark'],
  },
  {
    type: 'build_structures',
    category: 'building',
    title: 'Rapid 90s Builder',
    formatDesc: (n) => `Build ${n} tactical structures (walls, ramps, floors)`,
    targetsByDifficulty: {
      Standard: [10, 12],
      Veteran: [15, 18],
      Elite: [22, 25],
    },
    badgePool: ['iron_architect', 'rookie_spark'],
  },
  {
    type: 'eliminations',
    category: 'combat',
    title: 'Arena Dominator',
    formatDesc: (n) => `Eliminate ${n} rival combatants`,
    targetsByDifficulty: {
      Standard: [4, 5],
      Veteran: [7, 9],
      Elite: [12, 15],
    },
    badgePool: ['crimson_reaper', 'celestial_paragon'],
  },
  {
    type: 'slide_hits',
    category: 'combat',
    title: 'Kinetic Knee Striker',
    formatDesc: (n) => `Land ${n} knee slide tackles or slide-boosted hits`,
    targetsByDifficulty: {
      Standard: [3, 4],
      Veteran: [5, 6],
      Elite: [8, 10],
    },
    badgePool: ['kinetic_phantom', 'rookie_spark'],
  },
  {
    type: 'elemental_casts',
    category: 'mastery',
    title: 'Elemental Conduit',
    formatDesc: (n) => `Unleash ${n} elemental powers or Domain Expansions`,
    targetsByDifficulty: {
      Standard: [3, 4],
      Veteran: [5, 7],
      Elite: [8, 10],
    },
    badgePool: ['arcane_sovereign', 'celestial_paragon'],
  },
  {
    type: 'match_wins',
    category: 'mastery',
    title: 'Victory Crown',
    formatDesc: (n) => `Win ${n} arena ${n === 1 ? 'match' : 'matches'}`,
    targetsByDifficulty: {
      Standard: [1],
      Veteran: [2],
      Elite: [3],
    },
    badgePool: ['crown_victor', 'celestial_paragon'],
  },
  {
    type: 'damage_dealt',
    category: 'mastery',
    title: 'Heavy Firepower',
    formatDesc: (n) => `Deal ${n} total combat damage to rivals`,
    targetsByDifficulty: {
      Standard: [350, 450],
      Veteran: [600, 750],
      Elite: [1000, 1200],
    },
    badgePool: ['crimson_reaper', 'arcane_sovereign'],
  },
];

export const RANK_POINTS_PER_TIER = 150;

export function getTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTimeUntilDailyReset(now: Date = new Date()): string {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, midnight.getTime() - now.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${mins}m`;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildChallengeFromTemplate(
  template: ChallengeTemplate,
  difficulty: ChallengeDifficulty,
  dateKey: string,
  includeBadge: boolean,
  ownedBadges: CosmeticBadgeId[] = []
): DailyChallenge {
  const options = template.targetsByDifficulty[difficulty];
  const targetCount = pickRandom(options);

  const rewardRankPoints =
    difficulty === 'Standard' ? 60 : difficulty === 'Veteran' ? 95 : 140;
  const rewardStuds =
    difficulty === 'Standard' ? 75 : difficulty === 'Veteran' ? 120 : 180;

  let rewardBadgeId: CosmeticBadgeId | undefined;
  if (includeBadge) {
    // Prefer an unowned badge from the template's pool or global pool so every login feels rewarding
    const unownedFromTemplate = template.badgePool.filter((b) => !ownedBadges.includes(b));
    if (unownedFromTemplate.length > 0) {
      rewardBadgeId = pickRandom(unownedFromTemplate);
    } else {
      const unownedGlobal = ALL_COSMETIC_BADGE_IDS.filter((b) => !ownedBadges.includes(b));
      rewardBadgeId =
        unownedGlobal.length > 0 ? pickRandom(unownedGlobal) : pickRandom(template.badgePool);
    }
  }

  return {
    id: `dc_${dateKey}_${template.type}_${Math.random().toString(36).slice(2, 7)}`,
    type: template.type,
    title: template.title,
    description: template.formatDesc(targetCount),
    targetCount,
    currentCount: 0,
    completed: false,
    claimed: false,
    rewardRankPoints,
    rewardStuds,
    rewardBadgeId,
    difficulty,
    dateKey,
  };
}

export function generateDailyChallenges(
  dateKey: string = getTodayDateKey(),
  ownedBadges: CosmeticBadgeId[] = []
): DailyChallenge[] {
  const combatPool = shuffle(CHALLENGE_TEMPLATES.filter((t) => t.category === 'combat'));
  const buildingPool = shuffle(CHALLENGE_TEMPLATES.filter((t) => t.category === 'building'));
  const masteryPool = shuffle(CHALLENGE_TEMPLATES.filter((t) => t.category === 'mastery'));

  // Always pick 1 combat, 1 building, and 1 mastery challenge for a well-rounded daily set
  const chosenTemplates = shuffle([combatPool[0], buildingPool[0], masteryPool[0]]);

  // Assign difficulties: Standard (Rank Points), Veteran (Rank Points + Cosmetic Badge), Elite (High Rank Points + Cosmetic Badge)
  const slots: Array<{ difficulty: ChallengeDifficulty; includeBadge: boolean }> = [
    { difficulty: 'Standard', includeBadge: false },
    { difficulty: 'Veteran', includeBadge: true },
    { difficulty: 'Elite', includeBadge: true },
  ];

  return chosenTemplates.map((tpl, idx) =>
    buildChallengeFromTemplate(
      tpl,
      slots[idx].difficulty,
      dateKey,
      slots[idx].includeBadge,
      ownedBadges
    )
  );
}

export function rerollSingleDailyChallenge(
  currentList: DailyChallenge[],
  targetChallengeId: string,
  ownedBadges: CosmeticBadgeId[] = []
): DailyChallenge[] {
  const targetIdx = currentList.findIndex((c) => c.id === targetChallengeId);
  if (targetIdx < 0) return currentList;

  const existing = currentList[targetIdx];
  if (existing.completed || existing.claimed) return currentList;

  const usedTypes = new Set(currentList.map((c) => c.type));
  const candidates = CHALLENGE_TEMPLATES.filter((t) => !usedTypes.has(t.type));
  const pool = candidates.length > 0 ? candidates : CHALLENGE_TEMPLATES.filter((t) => t.type !== existing.type);
  const nextTpl = pickRandom(pool);

  const replacement = buildChallengeFromTemplate(
    nextTpl,
    existing.difficulty,
    existing.dateKey,
    Boolean(existing.rewardBadgeId),
    ownedBadges
  );

  const next = [...currentList];
  next[targetIdx] = replacement;
  return next;
}
