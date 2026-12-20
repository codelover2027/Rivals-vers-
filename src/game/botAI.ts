/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { RobloxCharacter, CharacterSkin } from './character';
import { WeaponId, WeaponState, WEAPON_CONFIGS, createWeaponMesh } from './weapons';
import { BuildingSystem } from './building';
import { soundManager } from './audio';
import { ElementType } from './elements';
import { ServerRoleDef, SERVER_ROLES } from './serverRoles';

// Pre-allocated vectors to eliminate Garbage Collection micro-stutters and lag
const _toPlayer = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _buildPos = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _aimOffset = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();

export type BotArchetype = 'rusher' | 'sniper' | 'builder' | 'ninja';

export interface BotConfig {
  id: string;
  skin: CharacterSkin;
  archetype: BotArchetype;
  primaryWeapon: WeaponId;
  accuracy: number; // 0.0 to 1.0
  aggression: number;
  buildSkill: number; // How frequently bot places tactical walls/ramps
  element?: ElementType;
  serverRole?: ServerRoleDef;
  chatQuotes: {
    start: string[];
    hit: string[];
    build: string[];
    eliminated: string[];
  };
}

export const BOT_CONFIGS: BotConfig[] = [
  {
    id: 'noobSlayer',
    skin: {
      name: 'NoobSlayer99',
      headColor: '#fde047',
      torsoColor: '#dc2626',
      leftArmColor: '#1e293b',
      rightArmColor: '#1e293b',
      legsColor: '#0f172a',
      faceStyle: 'angry',
      headgear: 'headband',
    },
    archetype: 'rusher',
    primaryWeapon: 'shotgun',
    accuracy: 0.72,
    aggression: 0.9,
    buildSkill: 0.6,
    element: 'fire',
    serverRole: SERVER_ROLES.pyromancer,
    chatQuotes: {
      start: ["Let's see what you got!", "Inferno flame ready!"],
      hit: ['Boom! Blazing shot!', 'Burned you!'],
      build: ['Pushing your base!', 'Ramping with fire!'],
      eliminated: ['OOF! My flames extinguished...', 'Rematch right now!'],
    },
  },
  {
    id: 'neonGhost',
    skin: {
      name: 'NeonGhost',
      headColor: '#e0e7ff',
      torsoColor: '#4338ca',
      leftArmColor: '#6366f1',
      rightArmColor: '#6366f1',
      legsColor: '#312e81',
      faceStyle: 'ninja',
      headgear: 'helmet',
    },
    archetype: 'sniper',
    primaryWeapon: 'sniper',
    accuracy: 0.88,
    aggression: 0.45,
    buildSkill: 0.75,
    element: 'ice',
    serverRole: SERVER_ROLES.cryoWarden,
    chatQuotes: {
      start: ['Sub-zero temperatures initiated.', 'You are in my crosshairs.'],
      hit: ['Freeze tag! You cannot move.', 'Calculated freeze trajectory.'],
      build: ['Deploying glacial wall.', 'Fortifying ice perch.'],
      eliminated: ['Thawed out...', 'Impressive flick shot.'],
    },
  },
  {
    id: 'blockMaster',
    skin: {
      name: 'BlockMaster_X',
      headColor: '#fef08a',
      torsoColor: '#ea580c',
      leftArmColor: '#ea580c',
      rightArmColor: '#ea580c',
      legsColor: '#451a03',
      faceStyle: 'smirk',
      headgear: 'fedora',
    },
    archetype: 'builder',
    primaryWeapon: 'rifle',
    accuracy: 0.76,
    aggression: 0.65,
    buildSkill: 0.95,
    element: 'earth',
    serverRole: SERVER_ROLES.terraVanguard,
    chatQuotes: {
      start: ['Terra Architect in the server!', 'Try breaking my stone walls!'],
      hit: ['Dinked! Tagged with Earth shards!', 'Get out-built!'],
      build: ['90s cranked in stone!', 'Seismic barricade active!'],
      eliminated: ['My studs ran out!', 'Gimme my hammer back!'],
    },
  },
  {
    id: 'viperStriker',
    skin: {
      name: 'ViperStriker',
      headColor: '#a7f3d0',
      torsoColor: '#059669',
      leftArmColor: '#047857',
      rightArmColor: '#047857',
      legsColor: '#064e3b',
      faceStyle: 'shades',
      headgear: 'crown',
    },
    archetype: 'ninja',
    primaryWeapon: 'rocket',
    accuracy: 0.68,
    aggression: 0.95,
    buildSkill: 0.5,
    element: 'lightning',
    serverRole: SERVER_ROLES.stormBringer,
    chatQuotes: {
      start: ['High voltage storm incoming!', 'Zap time!'],
      hit: ['Chain lightning connected!', 'Shock therapy!'],
      build: ['Spring pad electrified!', 'Thunder strike incoming!'],
      eliminated: ['Short-circuited?! Nooo!', 'Lucky dodge!'],
    },
  },
  {
    id: 'galePhantom',
    skin: {
      name: 'GalePhantom_99',
      headColor: '#ccfbf1',
      torsoColor: '#0d9488',
      leftArmColor: '#14b8a6',
      rightArmColor: '#14b8a6',
      legsColor: '#115e59',
      faceStyle: 'ninja',
      headgear: 'headphones',
    },
    archetype: 'ninja',
    primaryWeapon: 'shotgun',
    accuracy: 0.74,
    aggression: 0.85,
    buildSkill: 0.65,
    element: 'wind',
    serverRole: SERVER_ROLES.windStrider,
    chatQuotes: {
      start: ['Catch me in the cyclone!', 'Wind speed: 200 MPH!'],
      hit: ['Lifted by the vortex!', 'Air superiority!'],
      build: ['High ground glide!', 'Wind ramp launched!'],
      eliminated: ['Lost my draft...', 'Well played!'],
    },
  },
  {
    id: 'blazePhoenix',
    skin: {
      name: 'BlazePhoenix',
      headColor: '#fed7aa',
      torsoColor: '#ea580c',
      leftArmColor: '#c2410c',
      rightArmColor: '#c2410c',
      legsColor: '#7c2d12',
      faceStyle: 'smile',
      headgear: 'helmet',
    },
    archetype: 'rusher',
    primaryWeapon: 'rifle',
    accuracy: 0.78,
    aggression: 0.9,
    buildSkill: 0.7,
    element: 'fire',
    serverRole: SERVER_ROLES.arenaGladiator,
    chatQuotes: {
      start: ['Rising from the ashes!', 'Ready for the arena duel!'],
      hit: ['Scorched you!', 'Direct hit!'],
      build: ['Firebox cranked!', 'Take the burn!'],
      eliminated: ['I will respawn hotter!', 'GG!'],
    },
  },
  {
    id: 'apexHunter',
    skin: {
      name: 'ApexHunter_X',
      headColor: '#fef08a',
      torsoColor: '#854d0e',
      leftArmColor: '#713f12',
      rightArmColor: '#713f12',
      legsColor: '#3f2c06',
      faceStyle: 'shades',
      headgear: 'fedora',
    },
    archetype: 'sniper',
    primaryWeapon: 'sniper',
    accuracy: 0.85,
    aggression: 0.6,
    buildSkill: 0.8,
    element: 'lightning',
    serverRole: SERVER_ROLES.bountyEnforcer,
    chatQuotes: {
      start: ['Bounty locked on target.', 'No escape from the hunter.'],
      hit: ['Bounty claimed! Clean shot.', 'Target tagged.'],
      build: ['Perch established.', 'Securing angles.'],
      eliminated: ['Bounty slipped away...', 'Nice aim.'],
    },
  },
  {
    id: 'terraCrusher',
    skin: {
      name: 'TerraCrusher',
      headColor: '#d6d3d1',
      torsoColor: '#57534e',
      leftArmColor: '#44403c',
      rightArmColor: '#44403c',
      legsColor: '#292524',
      faceStyle: 'angry',
      headgear: 'crown',
    },
    archetype: 'builder',
    primaryWeapon: 'rocket',
    accuracy: 0.7,
    aggression: 0.75,
    buildSkill: 0.9,
    element: 'earth',
    serverRole: SERVER_ROLES.railSharpshooter,
    chatQuotes: {
      start: ['Heavy armor engaged.', 'Crush all competitors!'],
      hit: ['Seismic impact!', 'Rumbled your world!'],
      build: ['Unbreakable bastion!', 'Fortified stone box!'],
      eliminated: ['Granite cracked...', 'Good battle!'],
    },
  },
  {
    id: 'gojoSatoru',
    skin: {
      name: 'Gojo Satoru',
      headColor: '#f8fafc',
      torsoColor: '#0f172a',
      leftArmColor: '#1e293b',
      rightArmColor: '#1e293b',
      legsColor: '#020617',
      faceStyle: 'shades',
      headgear: 'none',
    },
    archetype: 'ninja',
    primaryWeapon: 'staff',
    accuracy: 0.88,
    aggression: 0.85,
    buildSkill: 0.7,
    element: 'gojo',
    serverRole: SERVER_ROLES.stormBringer,
    chatQuotes: {
      start: ['Throughout Heaven and Earth, I alone am the honored one.', 'Infinity is always active.'],
      hit: ['Hollow Technique: Purple!', 'You cannot touch the Limitless!'],
      build: ['Warping space!', 'Watch the Six Eyes!'],
      eliminated: ['Wait... you bypassed Infinity?!', 'Not bad at all!'],
    },
  },
  {
    id: 'ryomenSukuna',
    skin: {
      name: 'Ryomen Sukuna',
      headColor: '#fbcfe8',
      torsoColor: '#1c1917',
      leftArmColor: '#991b1b',
      rightArmColor: '#991b1b',
      legsColor: '#0c0a09',
      faceStyle: 'angry',
      headgear: 'headband',
    },
    archetype: 'rusher',
    primaryWeapon: 'katana',
    accuracy: 0.84,
    aggression: 0.98,
    buildSkill: 0.6,
    element: 'sukuna',
    serverRole: SERVER_ROLES.arenaGladiator,
    chatQuotes: {
      start: ['Know your place, fool.', 'Stand proud, you are strong.'],
      hit: ['Dismantle! Fuga — Open.', 'Sliced into pieces!'],
      build: ['Shrine rising!', 'Nowhere to run!'],
      eliminated: ['Tch... a fleeting defeat.', 'I will claim this arena!'],
    },
  },
];

export class RivalBot {
  public config: BotConfig;
  public character: RobloxCharacter;
  public weaponState: WeaponState;
  public weaponMesh: THREE.Group;
  public health: number = 100;
  public maxHealth: number = 100;
  public shield: number = 50;
  public maxShield: number = 50;
  public isAlive: boolean = true;
  public respawnTimer: number = 0;

  // Elemental Power & Server Role
  public element: ElementType = 'fire';
  public serverRole: ServerRoleDef;
  public isFrozen: boolean = false;
  public freezeTimer: number = 0;
  public burnTimer: number = 0;
  public lastElementalCastTime: number = 0;
  public lastDomainCastTime: number = 0;
  public eliminations: number = 0;
  public deaths: number = 0;
  public ping: number = 18;

  public position: THREE.Vector3;
  public velocity: THREE.Vector3 = new THREE.Vector3();
  public rotationY: number = 0;
  public targetPosition: THREE.Vector3 = new THREE.Vector3();

  private lastBuildTime: number = 0;
  private changeDecisionTimer: number = 0;
  private currentSubgoal: 'chase' | 'strafe' | 'retreat' | 'reposition' = 'chase';

  constructor(config: BotConfig, spawnPos: THREE.Vector3) {
    this.config = config;
    this.position = spawnPos.clone();
    this.character = new RobloxCharacter(config.skin, true);
    this.character.root.position.copy(this.position);

    this.element = config.element || 'fire';
    this.serverRole = config.serverRole || SERVER_ROLES.pyromancer;
    this.ping = 14 + Math.floor(Math.random() * 14);

    const weaponDef = WEAPON_CONFIGS[config.primaryWeapon];
    this.weaponState = new WeaponState(weaponDef);
    this.weaponMesh = createWeaponMesh(config.primaryWeapon);
    this.character.weaponSocket.add(this.weaponMesh);
  }

  public takeDamage(amount: number): { isDead: boolean; isHeadshot: boolean } {
    if (!this.isAlive) return { isDead: false, isHeadshot: false };

    // Shield absorbs first
    if (this.shield > 0) {
      const shieldDmg = Math.min(this.shield, amount);
      this.shield -= shieldDmg;
      amount -= shieldDmg;
    }
    if (amount > 0) {
      this.health = Math.max(0, this.health - amount);
    }

    const totalPct = (this.health + this.shield) / (this.maxHealth + this.maxShield);
    this.character.updateHealthBar(totalPct);

    // Hit reaction
    this.character.triggerRecoil();

    if (this.health <= 0) {
      this.isAlive = false;
      this.respawnTimer = 4.0;
      this.character.root.visible = false;
      return { isDead: true, isHeadshot: false };
    }

    return { isDead: false, isHeadshot: false };
  }

  public respawn(spawnPos: THREE.Vector3) {
    this.health = this.maxHealth;
    this.shield = this.maxShield;
    this.isAlive = true;
    this.position.copy(spawnPos);
    this.velocity.set(0, 0, 0);
    this.character.root.position.copy(spawnPos);
    this.character.root.visible = true;
    this.character.updateHealthBar(1.0);
    this.weaponState.currentClip = this.weaponState.def.magazineSize;
    this.weaponState.currentReserve = this.weaponState.def.reserveAmmo;
  }

  public update(
    dt: number,
    currentTime: number,
    playerPos: THREE.Vector3,
    buildingSystem: BuildingSystem,
    onShoot: (from: THREE.Vector3, dir: THREE.Vector3, weaponId: WeaponId, bot: RivalBot) => void,
    onChat: (botName: string, quote: string) => void,
    onElementalCast?: (bot: RivalBot, element: ElementType, targetPos: THREE.Vector3) => void,
    onDomainCast?: (bot: RivalBot, element: ElementType) => void
  ) {
    if (!this.isAlive) {
      this.respawnTimer -= dt;
      return;
    }

    // Freeze Status: If frozen in solid ice block, bot cannot move or shoot!
    if (this.isFrozen) {
      this.freezeTimer -= dt;
      if (this.freezeTimer <= 0) {
        this.isFrozen = false;
        this.freezeTimer = 0;
      }
      this.character.updateAnimation(dt, false, false);
      return;
    }

    // Fire Burn Status: periodic fire burn tick damage
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.takeDamage(14 * dt);
    }

    this.weaponState.update(currentTime);

    // AI Decision Timer
    this.changeDecisionTimer -= dt;
    if (this.changeDecisionTimer <= 0) {
      this.changeDecisionTimer = 1.0 + Math.random() * 1.5;
      const distToPlayer = this.position.distanceTo(playerPos);

      if (this.health < 40 && this.config.buildSkill > 0.4) {
        this.currentSubgoal = 'retreat';
      } else if (distToPlayer > 28) {
        this.currentSubgoal = 'chase';
      } else if (distToPlayer < 10 && this.config.archetype === 'sniper') {
        this.currentSubgoal = 'retreat';
      } else {
        this.currentSubgoal = Math.random() > 0.5 ? 'strafe' : 'chase';
      }
    }

    // Facing Direction to Player (Zero GC churn)
    _toPlayer.subVectors(playerPos, this.position);
    _toPlayer.y = 0;
    const distToPlayer = _toPlayer.length();

    if (distToPlayer > 0.1) {
      _toPlayer.normalize();
      const targetAngle = Math.atan2(_toPlayer.x, _toPlayer.z);
      this.rotationY = THREE.MathUtils.damp(this.rotationY, targetAngle, 8, dt);
      this.character.root.rotation.y = this.rotationY;
    }

    // Movement logic (Zero GC churn)
    _moveDir.set(0, 0, 0);
    const moveSpeed = this.config.archetype === 'ninja' ? 10.5 : 8.5;

    if (this.currentSubgoal === 'chase') {
      _moveDir.copy(_toPlayer);
    } else if (this.currentSubgoal === 'retreat') {
      _moveDir.copy(_toPlayer).negate();
    } else if (this.currentSubgoal === 'strafe') {
      // Strafe perpendicular to player
      _moveDir.set(-_toPlayer.z, 0, _toPlayer.x);
      if (Math.sin(currentTime * 2) < 0) _moveDir.negate();
    }

    // Jump occasionally or over obstacles
    if (Math.random() < 0.015 && this.position.y <= 0.6) {
      this.velocity.y = 11;
      this.character.isGrounded = false;
      soundManager.playJump();
    }

    // Apply movement
    this.velocity.x = _moveDir.x * moveSpeed;
    this.velocity.z = _moveDir.z * moveSpeed;

    // Gravity
    this.velocity.y -= 26 * dt;
    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    // Floor clamp
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.velocity.y = 0;
      this.character.isGrounded = true;
    }

    // Arena boundary clamp (-30 to 30)
    this.position.x = Math.max(-30, Math.min(30, this.position.x));
    this.position.z = Math.max(-30, Math.min(30, this.position.z));

    this.character.root.position.copy(this.position);

    // Tactical Building Behavior (Zero GC churn)
    if (
      this.config.buildSkill > 0.5 &&
      currentTime - this.lastBuildTime > 4.5 - this.config.buildSkill * 2.5
    ) {
      if (this.health < 65 || (this.currentSubgoal === 'chase' && Math.random() < 0.3)) {
        const buildType = this.health < 50 ? 'wall' : 'ramp';
        _buildPos.copy(this.position).addScaledVector(_toPlayer, 3.5);
        _buildPos.y = Math.floor(this.position.y / 4) * 4;
        const placed = buildingSystem.placePiece(
          buildType,
          _buildPos,
          this.rotationY,
          this.config.id
        );
        if (placed) {
          this.lastBuildTime = currentTime;
          if (Math.random() < 0.25) {
            const quote =
              this.config.chatQuotes.build[
                Math.floor(Math.random() * this.config.chatQuotes.build.length)
              ];
            onChat(this.config.skin.name, quote);
          }
        }
      }
    }

    // Bot Elemental Power Ability Cast (Cooldown 8-12s)
    if (
      onElementalCast &&
      distToPlayer < 45 &&
      currentTime - this.lastElementalCastTime > 8.5 + Math.random() * 4
    ) {
      this.lastElementalCastTime = currentTime;
      onElementalCast(this, this.element, playerPos);
    }

    // Bot Domain Expansion Cast (Gojo / Sukuna prioritize domain expansion at 22s+ intervals)
    if (
      onDomainCast &&
      distToPlayer < 24 &&
      currentTime > 8 &&
      currentTime - this.lastDomainCastTime > 24 + Math.random() * 6 &&
      (this.element === 'gojo' || this.element === 'sukuna' || this.health < 70)
    ) {
      this.lastDomainCastTime = currentTime;
      onDomainCast(this, this.element);
    }

    // Combat: Aim & Shoot at Player (Zero GC churn)
    const hasLineOfSight = distToPlayer < 60;
    const isAiming = hasLineOfSight;

    if (hasLineOfSight && this.weaponState.canShoot(currentTime)) {
      const aimSpread = (1 - this.config.accuracy) * 0.12;
      _aimOffset.set(
        (Math.random() - 0.5) * aimSpread * distToPlayer,
        (Math.random() - 0.5) * aimSpread * distToPlayer + 1.2,
        (Math.random() - 0.5) * aimSpread * distToPlayer
      );
      _aimDir.subVectors(playerPos, this.position).add(_aimOffset).normalize();

      this.weaponState.recordShot(currentTime);
      this.character.triggerRecoil();

      _muzzlePos.copy(this.position);
      _muzzlePos.y += 1.6;
      onShoot(_muzzlePos, _aimDir, this.config.primaryWeapon, this);

      if (Math.random() < 0.1) {
        const quote =
          this.config.chatQuotes.hit[
            Math.floor(Math.random() * this.config.chatQuotes.hit.length)
          ];
        onChat(this.config.skin.name, quote);
      }
    } else if (this.weaponState.currentClip <= 0) {
      this.weaponState.startReload(currentTime);
    }

    // Animation update (AI rivals never slide or crouch — player-exclusive mechanics)
    const isMoving = this.velocity.lengthSq() > 1.0;
    this.character.isSliding = false;
    this.character.isCrouching = false;
    this.character.isReloading = this.weaponState.isReloading;
    this.character.moveSpeedRatio = moveSpeed / 9.0;
    this.character.updateAnimation(dt, isMoving, isAiming);
  }
}
