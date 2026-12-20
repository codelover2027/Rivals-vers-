/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GameEngine } from './engine';
import { UserProfile, authManager } from './auth';
import { ArenaBiome, BIOMES, LEGACY_BIOME_MAP, getSafeBiome } from './biomes';
import { soundManager } from './audio';
import { ElementType, ELEMENTAL_POWERS } from './elements';
import { ServerRoleId, SERVER_ROLES } from './serverRoles';

export interface CommandResult {
  success: boolean;
  message: string;
  isAnnouncement?: boolean;
}

export interface AdminCommandDef {
  name: string;
  aliases: string[];
  syntax: string;
  description: string;
  category: 'combat' | 'movement' | 'world' | 'server';
  execute: (args: string[], engine: GameEngine, user: UserProfile) => CommandResult;
}

export const ADMIN_COMMANDS: AdminCommandDef[] = [
  {
    name: 'god',
    aliases: ['invincible', 'immortal'],
    syntax: '[@|/]god',
    description: 'Toggle God Mode (infinite invulnerability & instant heal)',
    category: 'combat',
    execute: (_args, engine) => {
      const state = engine.setGodMode();
      if (state) soundManager.playPowerUp();
      return {
        success: true,
        message: `🛡️ God Mode: ${state ? 'ENABLED (Invulnerable)' : 'DISABLED'}`,
      };
    },
  },
  {
    name: 'heal',
    aliases: ['hp', 'shield', 'restore'],
    syntax: '[@|/]heal [amount?]',
    description: 'Restore health and shield to maximum',
    category: 'combat',
    execute: (args, engine) => {
      const amt = args[0] ? parseInt(args[0], 10) : 100;
      engine.healPlayer(isNaN(amt) ? 100 : amt);
      soundManager.playPowerUp();
      return {
        success: true,
        message: `💖 Health & Shield fully restored to max!`,
      };
    },
  },
  {
    name: 'fly',
    aliases: ['flight', 'noclip', 'hover'],
    syntax: '[@|/]fly',
    description: 'Toggle Admin Flight mode (Space to rise, Shift to descend)',
    category: 'movement',
    execute: (_args, engine) => {
      const state = engine.setFlyMode();
      soundManager.playPowerUp();
      return {
        success: true,
        message: `🪽 Admin Flight Mode: ${
          state
            ? 'ENABLED (Use Space to fly up, Shift to descend)'
            : 'DISABLED (Normal gravity restored)'
        }`,
      };
    },
  },
  {
    name: 'speed',
    aliases: ['spd', 'fast', 'sprint'],
    syntax: '[@|/]speed [1-10]',
    description: 'Set player movement speed multiplier (default: 1.0)',
    category: 'movement',
    execute: (args, engine) => {
      const val = args[0] ? parseFloat(args[0]) : (engine.adminSuperSpeed > 1 ? 1.0 : 2.5);
      const newSpeed = engine.setSuperSpeed(isNaN(val) ? 2.0 : val);
      soundManager.playPowerUp();
      return {
        success: true,
        message: `⚡ Movement speed set to ${newSpeed}x multiplier!`,
      };
    },
  },
  {
    name: 'jump',
    aliases: ['jmp', 'highjump', 'spring'],
    syntax: '[@|/]jump [1-5]',
    description: 'Set super jump height multiplier (default: 1.0)',
    category: 'movement',
    execute: (args, engine) => {
      const val = args[0] ? parseFloat(args[0]) : (engine.adminSuperJump > 1 ? 1.0 : 2.2);
      const newJump = engine.setSuperJump(isNaN(val) ? 2.0 : val);
      soundManager.playPowerUp();
      return {
        success: true,
        message: `🦘 Jump multiplier set to ${newJump}x!`,
      };
    },
  },
  {
    name: 'gravity',
    aliases: ['grav', 'moon', 'lowgrav'],
    syntax: '[@|/]gravity [low|normal]',
    description: 'Toggle or set low lunar gravity in the arena',
    category: 'movement',
    execute: (args, engine) => {
      let state = !engine.adminLowGravity;
      if (args[0]) {
        const lower = args[0].toLowerCase();
        state = lower === 'low' || lower === 'moon' || lower === 'true' || lower === '1';
      }
      engine.setLowGravity(state);
      soundManager.playPowerUp();
      return {
        success: true,
        message: `🌌 Gravity set to: ${state ? 'LOW (Lunar Float)' : 'NORMAL'}`,
      };
    },
  },
  {
    name: 'ammo',
    aliases: ['infiniteammo', 'infammo', 'reload'],
    syntax: '[@|/]ammo',
    description: 'Toggle Infinite Ammo & instant magazine refills',
    category: 'combat',
    execute: (_args, engine) => {
      const state = engine.setInfiniteAmmo();
      soundManager.playPowerUp();
      return {
        success: true,
        message: `♾️ Infinite Ammo: ${state ? 'ENABLED (Never reload)' : 'DISABLED'}`,
      };
    },
  },
  {
    name: 'instakill',
    aliases: ['onehit', 'killshot', 'godgun'],
    syntax: '[@|/]instakill',
    description: 'Toggle 9999x instant-kill damage on all weapons',
    category: 'combat',
    execute: (_args, engine) => {
      const state = engine.setInstaKill();
      soundManager.playPowerUp();
      return {
        success: true,
        message: `💥 Insta-Kill (9999x Damage): ${state ? 'ENABLED' : 'DISABLED'}`,
      };
    },
  },
  {
    name: 'studs',
    aliases: ['give', 'addstuds', 'points'],
    syntax: '[@|/]studs [amount]',
    description: 'Add building studs for placing walls and ramps (default: +1000)',
    category: 'world',
    execute: (args, engine) => {
      const amt = args[0] ? parseInt(args[0], 10) : 1000;
      const cleanAmt = isNaN(amt) ? 1000 : amt;
      engine.addStuds(cleanAmt);
      soundManager.playLevelUp();
      return {
        success: true,
        message: `💰 Added +${cleanAmt} building studs! (Total: ${Math.round(engine.playerStuds)})`,
      };
    },
  },
  {
    name: 'infinitestuds',
    aliases: ['infstuds', 'freestuds'],
    syntax: '[@|/]infinitestuds',
    description: 'Toggle infinite building studs mode',
    category: 'world',
    execute: (_args, engine) => {
      engine.adminInfiniteStuds = !engine.adminInfiniteStuds;
      if (engine.adminInfiniteStuds) {
        engine.playerStuds = 99999;
      }
      soundManager.playPowerUp();
      return {
        success: true,
        message: `🪙 Infinite Studs: ${engine.adminInfiniteStuds ? 'ENABLED (Free Builds)' : 'DISABLED'}`,
      };
    },
  },
  {
    name: 'clear',
    aliases: ['clearbuilds', 'clearstructures', 'wipe', 'nuke'],
    syntax: '[@|/]clear',
    description: 'Instantly destroy all player and bot built structures in the arena',
    category: 'world',
    execute: (_args, engine) => {
      engine.clearAllStructures();
      soundManager.playExplosion();
      return {
        success: true,
        message: `💥 All arena structures obliterated and cleared!`,
      };
    },
  },
  {
    name: 'killbots',
    aliases: ['kill', 'killall', 'slay', 'purge'],
    syntax: '[@|/]killbots',
    description: 'Eliminate all rival bots currently alive in the arena',
    category: 'combat',
    execute: (_args, engine) => {
      const eliminated = engine.killAllRivals();
      soundManager.playElimination();
      return {
        success: true,
        message: `☠️ Eliminated ${eliminated} rival bots in arena!`,
      };
    },
  },
  {
    name: 'spawnbot',
    aliases: ['spawn', 'addbot', 'bot', 'rival'],
    syntax: '[@|/]spawnbot',
    description: 'Spawn an additional combat rival bot into the match',
    category: 'world',
    execute: (_args, engine) => {
      engine.spawnExtraRival();
      soundManager.playLevelUp();
      return {
        success: true,
        message: `🤖 Extra rival bot summoned into battle!`,
      };
    },
  },
  {
    name: 'freeze',
    aliases: ['freezebots', 'pausebots', 'ice'],
    syntax: '[@|/]freeze',
    description: 'Freeze or unfreeze all rival bot artificial intelligence',
    category: 'combat',
    execute: (_args, engine) => {
      const state = engine.setFreezeBots();
      soundManager.playPowerUp();
      return {
        success: true,
        message: `❄️ Bot AI: ${state ? 'FROZEN IN PLACE' : 'UNFROZEN / ACTIVE'}`,
      };
    },
  },
  {
    name: 'tp',
    aliases: ['teleport', 'goto', 'warp'],
    syntax: '[@|/]tp [center|spawn|sky|high|x y z]',
    description: 'Teleport player to coordinates or key arena landmarks',
    category: 'movement',
    execute: (args, engine) => {
      const dest = (args[0] || 'center').toLowerCase();
      if (dest === 'center') {
        engine.teleportPlayer(0, 2, 0);
      } else if (dest === 'spawn') {
        engine.teleportPlayer(0, 1, -18);
      } else if (dest === 'sky' || dest === 'high') {
        engine.teleportPlayer(0, 25, 0);
      } else if (args.length >= 3) {
        const x = parseFloat(args[0]);
        const y = parseFloat(args[1]);
        const z = parseFloat(args[2]);
        if (!isNaN(x) && !isNaN(y) && !isNaN(z)) {
          engine.teleportPlayer(x, y, z);
          soundManager.playLevelUp();
          return { success: true, message: `📍 Teleported to (${x}, ${y}, ${z})` };
        }
      }
      soundManager.playLevelUp();
      return {
        success: true,
        message: `📍 Teleported to [${dest.toUpperCase()}]`,
      };
    },
  },
  {
    name: 'biome',
    aliases: ['map', 'dome', 'theme'],
    syntax: '[@|/]biome [cyber|lava|frost|desert|training]',
    description: 'Change arena sky dome and battle biome theme',
    category: 'world',
    execute: (args, engine) => {
      const raw = (args[0] || 'cyber').toLowerCase();
      const target = (LEGACY_BIOME_MAP[raw] || raw) as ArenaBiome;
      if (BIOMES[target]) {
        const biomeCfg = getSafeBiome(target);
        engine.setBiome(biomeCfg.id);
        soundManager.playLevelUp();
        return {
          success: true,
          message: `🌐 Arena Biome switched to: ${biomeCfg.name} ${biomeCfg.emoji}`,
        };
      }
      return {
        success: false,
        message: `⚠️ Unknown biome. Available: cyber, lava, frost, desert, training`,
      };
    },
  },
  {
    name: 'weapon',
    aliases: ['give', 'equip', 'gun'],
    syntax: '[@|/]weapon [rifle|shotgun|sniper|rocket|katana|staff|grimoire|antifriction|artifact|godweapon]',
    description: 'Equip weapon (including magical, anti-friction & God Weapon for Admins/Owners) and refill ammo',
    category: 'combat',
    execute: (args, engine) => {
      const name = (args[0] || 'rifle').toLowerCase();
      if (name === 'god' || name === 'celestial' || name === 'godslayer') {
        if (!engine.isAdminOrOwner) {
          soundManager.playError();
          return {
            success: false,
            message: '🔒 Celestial Godslayer is exclusively restricted to Admins & Owners!',
          };
        }
        engine.giveWeapon('godweapon');
        soundManager.playGodWeaponShoot();
        return {
          success: true,
          message: `👑 Equipped CELESTIAL GODSLAYER (God Weapon) with 999 judgment beams!`,
          isAnnouncement: true,
        };
      }
      const valid = [
        'rifle',
        'shotgun',
        'sniper',
        'rocket',
        'katana',
        'staff',
        'grimoire',
        'antifriction',
        'artifact',
        'godweapon',
      ] as const;
      const matched = valid.find((v) => v.startsWith(name) || v.includes(name));
      if (matched) {
        if (matched === 'godweapon' && !engine.isAdminOrOwner) {
          soundManager.playError();
          return {
            success: false,
            message: '🔒 Celestial Godslayer is exclusively restricted to Admins & Owners!',
          };
        }
        engine.giveWeapon(matched);
        if (matched === 'godweapon') {
          soundManager.playGodWeaponShoot();
        } else {
          soundManager.playReload();
        }
        return {
          success: true,
          message:
            matched === 'godweapon'
              ? `👑 Equipped CELESTIAL GODSLAYER (God Weapon)!`
              : `🔫 Equipped ${matched.toUpperCase()} with full reserve ammo!`,
        };
      }
      return {
        success: false,
        message: `⚠️ Unknown weapon. Choices: rifle, shotgun, sniper, rocket, katana, staff, grimoire, antifriction, artifact, godweapon`,
      };
    },
  },
  {
    name: 'godweapon',
    aliases: ['godblade', 'celestial', 'godslayer'],
    syntax: '[@|/]godweapon',
    description: 'Equip the Admin & Owner exclusive Celestial Godslayer God Weapon',
    category: 'combat',
    execute: (_args, engine) => {
      if (!engine.isAdminOrOwner) {
        soundManager.playError();
        return {
          success: false,
          message: '🔒 Only Admins & Owners can wield the Celestial Godslayer!',
        };
      }
      engine.giveWeapon('godweapon');
      soundManager.playGodWeaponShoot();
      return {
        success: true,
        message: `👑 CELESTIAL GODSLAYER UNSHEATHED! 1500 DMG Judgment Beams + Siphon ready!`,
        isAnnouncement: true,
      };
    },
  },
  {
    name: 'drill',
    aliases: ['reflex', 'practice', 'targets'],
    syntax: '[@|/]drill [start|stop]',
    description: 'Start or stop the 30-second Reflex Flick Target Drill',
    category: 'world',
    execute: (args, engine) => {
      const act = (args[0] || 'start').toLowerCase();
      if (act === 'stop') {
        engine.stopReflexDrill();
        return { success: true, message: `🎯 Reflex Drill stopped.` };
      }
      engine.startReflexDrill();
      return { success: true, message: `🎯 30s Reflex Flick Drill Started! Hit glowing targets!` };
    },
  },
  {
    name: 'announce',
    aliases: ['msg', 'broadcast', 'shout', 'alert'],
    syntax: '[@|/]announce [text...]',
    description: 'Broadcast a global golden server announcement banner to all players',
    category: 'server',
    execute: (args, engine) => {
      const text = args.join(' ').trim();
      if (!text) {
        return { success: false, message: '⚠️ Usage: [@|/]announce [message text]' };
      }
      engine.sendAdminAnnouncement(text);
      soundManager.playVictory();
      return {
        success: true,
        message: `📢 Broadcasted announcement: "${text}"`,
        isAnnouncement: true,
      };
    },
  },
  {
    name: 'victory',
    aliases: ['win', 'finish'],
    syntax: '[@|/]victory',
    description: 'Trigger instant match victory for player',
    category: 'server',
    execute: (_args, engine) => {
      engine.forceVictory();
      return { success: true, message: `🏆 Match Victory Triggered!` };
    },
  },
  {
    name: 'element',
    aliases: ['power', 'elem', 'magic'],
    syntax: '[@|/]element [earth|wind|ice|fire|lightning|shadow|light|plasma|gojo|sukuna]',
    description: 'Bind your unlocked Power Class permanently (Admin/Owner bypass all locks)',
    category: 'combat',
    execute: (args, engine, user) => {
      const elemName = (args[0] || '').toLowerCase() as ElementType;
      if (!ELEMENTAL_POWERS[elemName]) {
        return {
          success: false,
          message: '⚠️ Usage: [@|/]element [earth|wind|ice|fire|lightning|shadow|light|plasma|gojo|sukuna]',
        };
      }
      const isAdminOrOwner = user.role === 'admin' || user.role === 'owner';
      const authResult = authManager.setPermanentElement(elemName, isAdminOrOwner);
      if (authResult.success) {
        engine.setPlayerElement(elemName, isAdminOrOwner, true);
        return {
          success: true,
          message: `${authResult.message} Press [F] for ability & [X] for Domain Expansion!`,
        };
      }
      return {
        success: false,
        message: authResult.message,
      };
    },
  },
  {
    name: 'domain',
    aliases: ['de', 'expansion', 'void', 'shrine'],
    syntax: '[@|/]domain',
    description: 'Activate your Domain Expansion Ultimate immediately (Infinite Void, Malevolent Shrine, etc.)',
    category: 'combat',
    execute: (_args, engine) => {
      engine.domainCooldownTimer = 0;
      const launched = engine.castPlayerDomainExpansion();
      return {
        success: launched,
        message: launched
          ? `⛩️ DOMAIN EXPANSION ACTIVATED: ${ELEMENTAL_POWERS[engine.playerElement].domainName}!`
          : '⚠️ Domain Expansion could not activate right now.',
        isAnnouncement: launched,
      };
    },
  },
  {
    name: 'role',
    aliases: ['class', 'job'],
    syntax: '[@|/]role [roleId]',
    description: 'Assign a server role and quest/task (pyromancer, cryoWarden, stormBringer, etc.)',
    category: 'server',
    execute: (args, engine) => {
      const roleId = (args[0] || '').trim() as ServerRoleId;
      if (!SERVER_ROLES[roleId]) {
        const available = Object.keys(SERVER_ROLES).join(', ');
        return {
          success: false,
          message: `⚠️ Available roles: ${available}`,
        };
      }
      engine.setPlayerServerRole(roleId);
      return {
        success: true,
        message: `🎖️ Role assigned: [${SERVER_ROLES[roleId].badge}] ${SERVER_ROLES[roleId].name}!`,
      };
    },
  },
  {
    name: 'task',
    aliases: ['quest', 'rerolltask'],
    syntax: '[@|/]task [reroll?]',
    description: 'View or re-roll your active server role task',
    category: 'server',
    execute: (args, engine) => {
      if (args[0] && args[0].toLowerCase() === 'reroll') {
        engine.rerollServerTask();
        return {
          success: true,
          message: `🎲 Re-rolled server task: ${engine.playerServerTask.title}`,
        };
      }
      return {
        success: true,
        message: `📋 Task: [${engine.playerServerTask.title}] (${engine.playerServerTask.currentCount}/${engine.playerServerTask.targetCount}) - Reward: +${engine.playerServerTask.rewardStuds} Studs`,
      };
    },
  },
  {
    name: 'server',
    aliases: ['srv', 'extend', 'mode'],
    syntax: '[@|/]server [extend|ffa|1v1|training|sandbox]',
    description: 'Switch server mode or extend server capacity to 8 players with elemental powers',
    category: 'server',
    execute: (args, engine) => {
      const mode = (args[0] || '').toLowerCase();
      if (mode === 'extend' || mode === 'extended') {
        engine.startMatch('extended', 'noobSlayer');
        return {
          success: true,
          message: '⚡ Extended Server Activated (8 Players, Elemental Chaos, 15 Target Score)!',
          isAnnouncement: true,
        };
      } else if (mode === 'ffa') {
        engine.startMatch('ffa', 'noobSlayer');
        return { success: true, message: '⚔️ Switched to 4-Player FFA Arena.' };
      } else if (mode === '1v1') {
        engine.startMatch('1v1', 'noobSlayer');
        return { success: true, message: '🤺 Switched to 1v1 Duel.' };
      } else if (mode === 'training') {
        engine.startMatch('training');
        return { success: true, message: '🎯 Switched to Training Ground.' };
      }
      return {
        success: false,
        message: '⚠️ Usage: [@|/]server [extend|ffa|1v1|training]',
      };
    },
  },
  {
    name: 'serverpass',
    aliases: ['gamepass', 'password', 'setpassword', 'pass'],
    syntax: '[@|/]serverpass [newPassword?]',
    description: 'View or set the server access password for players',
    category: 'server',
    execute: (args) => {
      if (args[0]) {
        const newPass = args[0].trim();
        authManager.setServerPassword(newPass);
        return {
          success: true,
          message: `🔒 Server access password updated to: "${newPass}"`,
        };
      }
      return {
        success: true,
        message: `🔑 Current server access password: "${authManager.getServerPassword()}"`,
      };
    },
  },
  {
    name: 'clearlog',
    aliases: ['cls', 'clearchat'],
    syntax: '[@|/]clearlog',
    description: 'Clear chat console and message history',
    category: 'server',
    execute: (_args, engine) => {
      engine.clearChatHistory();
      return { success: true, message: `🧹 Chat log cleared.` };
    },
  },
  {
    name: 'help',
    aliases: ['cmds', 'commands', '?'],
    syntax: '[@|/]help [command?]',
    description: 'List all admin commands or get details on a specific command',
    category: 'server',
    execute: (args) => {
      if (args[0]) {
        const query = args[0].toLowerCase().replace(/^[@/]/, '');
        const cmd = ADMIN_COMMANDS.find(
          (c) => c.name === query || c.aliases.includes(query)
        );
        if (cmd) {
          return {
            success: true,
            message: `ℹ️ ${cmd.syntax} - ${cmd.description} (Aliases: ${cmd.aliases.join(', ') || 'none'})`,
          };
        }
      }
      const names = ADMIN_COMMANDS.map((c) => `@${c.name}`).join(', ');
      return {
        success: true,
        message: `📋 Available Commands (prefixed with @ or /): ${names}`,
      };
    },
  },
];

/**
 * Checks if raw input is a command starting with '@' or '/'
 */
export function isCommand(input: string): boolean {
  const trimmed = input.trim();
  return trimmed.startsWith('/') || trimmed.startsWith('@');
}

/**
 * Executes a command or broadcasts normal chat
 */
export function handleChatOrCommand(
  rawInput: string,
  engine: GameEngine,
  user: UserProfile
): {
  type: 'command' | 'chat';
  result?: CommandResult;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { type: 'chat' };
  }

  // Check if starts with @ or /
  if (isCommand(trimmed)) {
    const prefix = trimmed.charAt(0);
    const withoutPrefix = trimmed.slice(1).trim();
    const tokens = withoutPrefix.split(/\s+/);
    const commandName = (tokens[0] || '').toLowerCase();
    const args = tokens.slice(1);

    // Permission Check: Owner or Admin
    const isAdminOrOwner = user.role === 'owner' || user.role === 'admin';
    if (!isAdminOrOwner) {
      const errorMsg = `⚠️ Permission Denied: Only Admins and Owners can execute "${prefix}${commandName}". Click [Promote to Admin] or log in as Owner (PIN 7777).`;
      engine.broadcastChat('SYSTEM [ADMIN]', errorMsg, 'command_error', 'system');
      soundManager.playError();
      return {
        type: 'command',
        result: {
          success: false,
          message: errorMsg,
        },
      };
    }

    // Find command by name or aliases
    const commandDef = ADMIN_COMMANDS.find(
      (c) => c.name === commandName || c.aliases.includes(commandName)
    );

    if (!commandDef) {
      const errorMsg = `⚠️ Unknown command: "${prefix}${commandName}". Type @help or /help to see all commands.`;
      engine.broadcastChat('SYSTEM [ADMIN]', errorMsg, 'command_error', 'system');
      soundManager.playError();
      return {
        type: 'command',
        result: {
          success: false,
          message: errorMsg,
        },
      };
    }

    // Execute command!
    const result = commandDef.execute(args, engine, user);
    const roleTag = user.role === 'owner' ? '👑 OWNER' : '⚡ ADMIN';
    engine.broadcastChat(
      `${user.username} [${roleTag}]`,
      `${prefix}${commandName}${args.length > 0 ? ' ' + args.join(' ') : ''} -> ${result.message}`,
      result.success ? 'command_success' : 'command_error',
      user.role
    );

    return {
      type: 'command',
      result,
    };
  }

  // Regular Player Chat
  const roleLabel =
    user.role === 'owner'
      ? '👑 OWNER'
      : user.role === 'admin'
      ? '⚡ ADMIN'
      : 'PLAYER';
  engine.broadcastChat(`${user.username} [${roleLabel}]`, trimmed, 'chat', user.role);
  soundManager.playHitmarker();

  return { type: 'chat' };
}
