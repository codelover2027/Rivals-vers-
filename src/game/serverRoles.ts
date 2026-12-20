/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ElementType } from './elements';

export type ServerRoleId =
  | 'pyromancer'
  | 'cryoWarden'
  | 'stormBringer'
  | 'windStrider'
  | 'terraVanguard'
  | 'bountyEnforcer'
  | 'railSharpshooter'
  | 'arenaGladiator';

export interface ServerTask {
  id: string;
  title: string;
  description: string;
  targetCount: number;
  currentCount: number;
  isCompleted: boolean;
  rewardXp: number;
  rewardStuds: number;
  badge: string;
}

export interface ServerRoleDef {
  id: ServerRoleId;
  name: string;
  badge: string;
  emoji: string;
  title: string;
  themeColor: string;
  preferredElement: ElementType;
  description: string;
  taskTemplate: {
    title: string;
    description: string;
    targetCount: number;
    rewardXp: number;
    rewardStuds: number;
  };
}

export const SERVER_ROLES: Record<ServerRoleId, ServerRoleDef> = {
  pyromancer: {
    id: 'pyromancer',
    name: 'Pyromancer',
    badge: '🔥 PYRO',
    emoji: '🔥',
    title: 'Infernal Arsonist',
    themeColor: '#f97316',
    preferredElement: 'fire',
    description: 'Master of flame and combustion. Focuses on area-of-effect burning and explosive destruction.',
    taskTemplate: {
      title: 'Incinerate Foes',
      description: 'Deal 200 elemental Fire damage or score 2 fire eliminations',
      targetCount: 200,
      rewardXp: 350,
      rewardStuds: 300,
    },
  },
  cryoWarden: {
    id: 'cryoWarden',
    name: 'Cryo Warden',
    badge: '❄️ CRYO',
    emoji: '❄️',
    title: 'Frost Sentinel',
    themeColor: '#38bdf8',
    preferredElement: 'ice',
    description: 'Sub-zero crowd controller. Freezes rival combatants solid and locks down capture zones.',
    taskTemplate: {
      title: 'Glacial Freeze Lock',
      description: 'Freeze 2 rival bots solid with Glacial Frost',
      targetCount: 2,
      rewardXp: 350,
      rewardStuds: 300,
    },
  },
  stormBringer: {
    id: 'stormBringer',
    name: 'Storm Bringer',
    badge: '⚡ STORM',
    emoji: '⚡',
    title: 'Thunder Lord',
    themeColor: '#facc15',
    preferredElement: 'lightning',
    description: 'Lightning-fast striker with chaining voltage strikes and supersonic movement.',
    taskTemplate: {
      title: 'Lightning Chain Smite',
      description: 'Strike multiple rivals with Chain Lightning (2 times)',
      targetCount: 2,
      rewardXp: 400,
      rewardStuds: 350,
    },
  },
  windStrider: {
    id: 'windStrider',
    name: 'Wind Strider',
    badge: '🌪️ GALE',
    emoji: '🌪️',
    title: 'Tempest Acrobat',
    themeColor: '#10b981',
    preferredElement: 'wind',
    description: 'High-altitude skirmisher who tosses enemies in twisters and glides above crossfire.',
    taskTemplate: {
      title: 'Cyclone Aerial Mastery',
      description: 'Launch rivals with Vortex Tornado or score an airborne kill',
      targetCount: 2,
      rewardXp: 350,
      rewardStuds: 300,
    },
  },
  terraVanguard: {
    id: 'terraVanguard',
    name: 'Terra Vanguard',
    badge: '🌍 TERRA',
    emoji: '🌍',
    title: 'Fortress Architect',
    themeColor: '#84cc16',
    preferredElement: 'earth',
    description: 'Heavily armored builder who controls the ground with seismic stone spikes and high ground.',
    taskTemplate: {
      title: 'Bastion Fortification',
      description: 'Build 4 tactical structures or hit rivals with Seismic Spikes',
      targetCount: 4,
      rewardXp: 350,
      rewardStuds: 400,
    },
  },
  bountyEnforcer: {
    id: 'bountyEnforcer',
    name: 'Bounty Enforcer',
    badge: '👑 BOUNTY',
    emoji: '👑',
    title: 'Apex Hunter',
    themeColor: '#f59e0b',
    preferredElement: 'lightning',
    description: 'Specializes in tracking down and eliminating high-scoring rivals on the server.',
    taskTemplate: {
      title: 'Claim Bounties',
      description: 'Eliminate 3 rival players on the extended server',
      targetCount: 3,
      rewardXp: 450,
      rewardStuds: 400,
    },
  },
  railSharpshooter: {
    id: 'railSharpshooter',
    name: 'Sharpshooter',
    badge: '🎯 SNIPER',
    emoji: '🎯',
    title: 'Long-Range Assassin',
    themeColor: '#c084fc',
    preferredElement: 'ice',
    description: 'Patience and precision. Dominates lines of sight with headshots and high-velocity projectiles.',
    taskTemplate: {
      title: 'Precision Marksman',
      description: 'Score 2 headshots on rival bots with any weapon',
      targetCount: 2,
      rewardXp: 400,
      rewardStuds: 350,
    },
  },
  arenaGladiator: {
    id: 'arenaGladiator',
    name: 'Gladiator',
    badge: '🛡️ GLADIATOR',
    emoji: '🛡️',
    title: 'Arena Champion',
    themeColor: '#f43f5e',
    preferredElement: 'fire',
    description: 'Frontline brawler who thrives in prolonged battles with explosive weapon combos.',
    taskTemplate: {
      title: 'Gladiator Survival',
      description: 'Survive in battle and eliminate 2 rivals without falling',
      targetCount: 2,
      rewardXp: 400,
      rewardStuds: 350,
    },
  },
};

export const SERVER_ROLE_IDS = Object.keys(SERVER_ROLES) as ServerRoleId[];

export function getRandomServerRole(): ServerRoleDef {
  const randId = SERVER_ROLE_IDS[Math.floor(Math.random() * SERVER_ROLE_IDS.length)];
  return SERVER_ROLES[randId];
}

export function createServerTask(role: ServerRoleDef): ServerTask {
  return {
    id: `task_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: role.taskTemplate.title,
    description: role.taskTemplate.description,
    targetCount: role.taskTemplate.targetCount,
    currentCount: 0,
    isCompleted: false,
    rewardXp: role.taskTemplate.rewardXp,
    rewardStuds: role.taskTemplate.rewardStuds,
    badge: role.badge,
  };
}
