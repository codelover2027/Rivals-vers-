/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { ArenaManager, PracticeTarget } from './arena';
import { ArenaBiome, getSafeBiome } from './biomes';
import {
  RobloxCharacter,
  CharacterSkin,
  PRESET_SKINS,
  SssFinalFormVariant,
  clampMotionDelta,
} from './character';
import {
  WeaponId,
  WeaponState,
  WEAPON_CONFIGS,
  createWeaponMesh,
  createFirstPersonArms,
  createFirstPersonSlideLeg,
  createMuzzleFlashMesh,
} from './weapons';
import { BuildingSystem, BuildPieceType, BUILD_COSTS, GRID_SIZE } from './building';
import { ParticleSystem, getGoldenStarTexture } from './particles';
import { RivalBot, BOT_CONFIGS } from './botAI';
import { soundManager } from './audio';
import {
  ElementType,
  ELEMENTAL_POWERS,
  ElementalPowerDef,
  getPowerRankIndex,
  POWER_RANK_ORDER,
} from './elements';
import {
  ServerRoleDef,
  ServerTask,
  SERVER_ROLES,
  getRandomServerRole,
  createServerTask,
  ServerRoleId,
} from './serverRoles';
import { DailyChallengeType } from './dailyChallenges';

export type GameMode = '1v1' | 'ffa' | 'sandbox' | 'training' | 'extended';
export type GameState = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

// Pre-allocated module math objects to achieve zero GC in render loop (Three.js skill directive)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _wishDir = new THREE.Vector3();
const _nextPos = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _spreadDir = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();
const _hitNormal = new THREE.Vector3();
const _muzzlePos = new THREE.Vector3();
const _knockDir = new THREE.Vector3();
const _botBox = new THREE.Box3();
const _playerBox = new THREE.Box3();
const _playerRay = new THREE.Ray();
const _raycaster = new THREE.Raycaster();
const _projVec = new THREE.Vector3();
const _projCamDir = new THREE.Vector3();
const _projToObj = new THREE.Vector3();
const _fpsRimColor = new THREE.Color();
const _fpsRimPalette = [0xfffbeb, 0xfef08a, 0xfacc15, 0xf59e0b];
const _weaponColorHexCache = new Map<string, number>();

function parseHexColor(hex: string, fallback: number = 0xfacc15): number {
  let val = _weaponColorHexCache.get(hex);
  if (val === undefined) {
    const parsed = parseInt(hex.replace('#', ''), 16);
    val = Number.isNaN(parsed) ? fallback : parsed;
    _weaponColorHexCache.set(hex, val);
  }
  return val;
}

export interface KillfeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: WeaponId;
  isHeadshot: boolean;
}

export interface ChatMessage {
  id: number;
  sender: string;
  text: string;
  time: number;
  type?: 'chat' | 'system' | 'admin' | 'command_success' | 'command_error' | 'announcement';
  role?: 'owner' | 'admin' | 'player' | 'guest' | 'system';
}

export interface ActiveRocket {
  mesh: THREE.Mesh;
  dir: THREE.Vector3;
  life: number;
  speed: number;
  shooter: string;
  kind?: 'rocket' | 'antifriction';
  damageMult?: number;
}

export type JujutsuShotVariant =
  | 'gojo_blue'
  | 'gojo_red'
  | 'sukuna_dismantle'
  | 'sukuna_fuga';

export interface ActiveElementalShot {
  mesh: THREE.Mesh | THREE.Group;
  dir: THREE.Vector3;
  life: number;
  speed: number;
  element: ElementType;
  shooter: string;
  damage: number;
  variant?: JujutsuShotVariant;
}

export interface ServerPlayerEntry {
  id: string;
  name: string;
  isBot: boolean;
  role: string;
  roleBadge: string;
  cosmeticBadge?: string;
  element: ElementType;
  score: number;
  health: number;
  ping: number;
}

export interface GameHUDState {
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  studs: number;
  activeWeaponIndex: number;
  weapons: Array<{
    id: WeaponId;
    name: string;
    clip: number;
    reserve: number;
    isReloading: boolean;
  }>;
  isBuildMode: boolean;
  activeBuildType: BuildPieceType;
  playerScore: number;
  rivalScore: number;
  targetScore: number;
  killfeed: KillfeedEntry[];
  recentChat: ChatMessage[];
  crosshairHit: boolean;
  crosshairCrit: boolean;
  isSniperScoped: boolean;
  mode: GameMode;
  cameraMode: 'fps' | 'tps';
  currentBiome: ArenaBiome;
  // RIVALS Movement & Weapon Feel HUD
  dashCharges: number;
  maxDashCharges: number;
  dashCooldownPct: number;
  isSliding: boolean;
  isCrouching: boolean;
  isInspecting: boolean;
  reloadProgress: number;
  weaponSpreadPx: number;
  // Live player & match stats
  fps: number;
  ping: number;
  matchDuration: number;
  activeRivalsCount: number;
  // Elemental Powers & Domain Expansion & Server Roles
  playerElement: ElementType;
  unlockedRankIndex: number;
  isPowerLocked: boolean;
  canUseGojo: boolean;
  canUseSukuna: boolean;
  canUseFinalForm: boolean;
  finalFormActive: boolean;
  finalFormVariant?: SssFinalFormVariant;
  finalFormTimeRemaining: number;
  finalFormCooldown: number;
  elementCooldown: number;
  elementMaxCooldown: number;
  domainCooldown: number;
  domainMaxCooldown: number;
  gojoCooldown: number;
  gojoBlueCooldown: number;
  gojoRedCooldown: number;
  gojoInfinityCooldown: number;
  gojoDomainCooldown: number;
  playerInfinityTimer: number;
  sukunaCooldown: number;
  sukunaDismantleCooldown: number;
  sukunaCleaveCooldown: number;
  sukunaFugaCooldown: number;
  sukunaRctCooldown: number;
  sukunaDomainCooldown: number;
  activeDomainName?: string;
  activeDomainTimeRemaining?: number;
  activeDomainOwner?: string;
  activeDomainElement?: ElementType;
  isPlayerFrozen: boolean;
  playerServerRole?: ServerRoleDef;
  playerServerTask?: ServerTask;
  serverPlayers: ServerPlayerEntry[];
  isExtendedServer: boolean;
  // Training range statistics
  trainingStats?: {
    targetsHit: number;
    totalShots: number;
    headshots: number;
    accuracy: number;
    targetSpeedMode: 'static' | 'moving' | 'flick';
    drillActive: boolean;
    drillTimeRemaining: number;
    drillScore: number;
    lastDrillResult?: {
      score: number;
      accuracy: number;
      rank: 'S' | 'A' | 'B' | 'C';
    };
  };
  adminState?: {
    godMode: boolean;
    infiniteAmmo: boolean;
    instaKill: boolean;
    infiniteStuds: boolean;
    superSpeed: number;
    superJump: number;
    freezeBots: boolean;
    lowGravity: boolean;
    flyMode: boolean;
  };
}

export class GameEngine {
  public canvas: HTMLCanvasElement;
  public renderer: THREE.WebGLRenderer | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  public is2DFallbackMode: boolean = false;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public isContextLost: boolean = false;
  private cleanups: (() => void)[] = [];

  // Subsystems
  public arena!: ArenaManager;
  public buildingSystem!: BuildingSystem;
  public particleSystem!: ParticleSystem;

  // Owner Admin Cheats & Tools
  public adminGodMode: boolean = false;
  public adminInfiniteAmmo: boolean = false;
  public adminInstaKill: boolean = false;
  public adminInfiniteStuds: boolean = false;
  public adminSuperSpeed: number = 1.0;
  public adminSuperJump: number = 1.0;
  public adminFreezeBots: boolean = false;
  public adminLowGravity: boolean = false;
  public adminFlyMode: boolean = false;

  // Biome & Environment State
  public selectedBiome: ArenaBiome = 'cyber';

  // Training Ground Practice & Reflex Drill State
  public targetSpeedMode: 'static' | 'moving' | 'flick' = 'moving';
  public trainingTargetsHit: number = 0;
  public trainingTotalShots: number = 0;
  public trainingHeadshots: number = 0;
  public isDrillActive: boolean = false;
  public drillTimeRemaining: number = 0;
  public drillScore: number = 0;
  public lastDrillResult?: {
    score: number;
    accuracy: number;
    rank: 'S' | 'A' | 'B' | 'C';
  };

  // Game state
  public gameState: GameState = 'title';
  public gameMode: GameMode = '1v1';
  public cameraMode: 'fps' | 'tps' = 'fps';
  public selectedRivalId: string = 'noobSlayer';
  public playerSkin: CharacterSkin = PRESET_SKINS.classic;
  public playerName: string = 'You';

  // Player state
  public playerPosition = new THREE.Vector3(0, 0, -18);
  public playerVelocity = new THREE.Vector3();
  public playerYaw: number = 0;
  public playerPitch: number = 0;
  public playerHealth: number = 100;
  public playerMaxHealth: number = 100;
  public playerShield: number = 50;
  public playerMaxShield: number = 50;
  public playerStuds: number = 80;
  public isPlayerGrounded: boolean = true;
  public jumpCount: number = 0;
  public isSliding: boolean = false;
  public isCrouching: boolean = false;
  public dashCharges: number = 2;
  public maxDashCharges: number = 2;
  public dashRechargeTimer: number = 0;
  public dashRechargeDuration: number = 2.6;
  public dashBurstTimer: number = 0;
  public dashDir: THREE.Vector3 = new THREE.Vector3();
  public slideTimer: number = 0;
  public slideCooldownTimer: number = 0;
  public slideDir: THREE.Vector3 = new THREE.Vector3();
  public coyoteTimer: number = 0;
  public jumpBufferTimer: number = 0;
  public wallKickUsed: boolean = false;
  public currentEyeHeight: number = 2.1;
  public cameraRoll: number = 0;
  public landingDip: number = 0;
  private wasPlayerGrounded: boolean = true;
  private slideSparkAccum: number = 0;
  private mobileSlideToggle: boolean = false;
  private mobileCrouchToggle: boolean = false;
  private slideHitTargetIds: Set<string> = new Set();
  public isAimingADS: boolean = false;
  public isBuildMode: boolean = false;
  public activeBuildType: BuildPieceType = 'wall';

  // Virtual Touch Controls for Phones & Mobile
  public isMobileMode: boolean = false;
  public touchMoveDir = { x: 0, y: 0 };

  // Player Character Mesh (for Third-Person view and Title screen)
  public playerCharacter!: RobloxCharacter;
  public playerWeapons: WeaponState[] = [];
  public playerWeaponMeshes: THREE.Group[] = [];
  public activeWeaponIndex: number = 0;

  // First person weapon rig
  public fpsWeaponHolder: THREE.Group = new THREE.Group();
  public fpsWeaponMeshes: THREE.Group[] = [];
  public fpsArmsGroup: THREE.Group | null = null;
  private fpsSlideLegGroup: THREE.Group | null = null;
  private fpsSlideLegPop: number = 0;
  public fpsMuzzleFlash!: THREE.Mesh;
  private fpsFinalFormGroup: THREE.Group | null = null;
  private fpsFinalFormRing1: THREE.Mesh | null = null;
  private fpsFinalFormRing2: THREE.Mesh | null = null;
  private fpsFinalFormOrbs: THREE.Group | null = null;
  private fpsFinalFormPhase: number = 0;
  private fpsRimPoints: THREE.Points | null = null;
  private fpsRimPositions: Float32Array | null = null;
  private fpsRimColors: Float32Array | null = null;
  private fpsRimMeta: Array<{
    angle: number;
    radius: number;
    phase: number;
    speed: number;
    life: number;
    maxLife: number;
    colorHex: number;
  }> = [];
  private muzzleFlashTimer: number = 0;
  private weaponEquipTimer: number = 0;
  private weaponInspectTimer: number = 0;
  private weaponSwayX: number = 0;
  private weaponSwayY: number = 0;
  private weaponWalkBob: number = 0;
  private katanaDeflectCooldown: number = 0;

  // Rivals
  public rivals: RivalBot[] = [];

  // Match stats
  public playerScore: number = 0;
  public rivalScore: number = 0;
  public targetScore: number = 7;
  public killfeed: KillfeedEntry[] = [];
  public recentChat: ChatMessage[] = [];
  private killIdCounter = 0;
  private chatIdCounter = 0;

  // Hitmarker state
  public hitmarkerTimer: number = 0;
  private lastHitCrit: boolean = false;

  // Input states
  public keys: Record<string, boolean> = {};
  public isMouseDown: boolean = false;
  public isRightMouseDown: boolean = false;
  public mouseSensitivity: number = 0.0022;

  // Screen shake
  public trauma: number = 0;
  private godBlastTrauma: number = 0;
  private currentShakeX: number = 0;
  private currentShakeY: number = 0;
  private currentShakeRoll: number = 0;
  private shakeRollSign: number = 1;

  // Active Projectiles (Processed inside tick(dt) loop without setInterval)
  public activeRockets: ActiveRocket[] = [];
  public activeElementalShots: ActiveElementalShot[] = [];

  // Elemental Powers, F-to-SSS Rank Progression, Domain Expansion & Server Roles System
  public playerElement: ElementType = 'earth';
  public unlockedRankIndex: number = 0;
  public isPowerLocked: boolean = false;
  public playerServerRole: ServerRoleDef = SERVER_ROLES.pyromancer;
  public playerServerTask: ServerTask = createServerTask(SERVER_ROLES.pyromancer);
  public elementalCooldownTimer: number = 0;
  public elementalMaxCooldown: number = 6.0;
  public domainCooldownTimer: number = 0;
  public domainMaxCooldown: number = 20.0;
  public gojoCooldownTimer: number = 0;
  public gojoBlueCooldownTimer: number = 0;
  public gojoRedCooldownTimer: number = 0;
  public gojoInfinityCooldownTimer: number = 0;
  public gojoDomainCooldownTimer: number = 0;
  public playerInfinityTimer: number = 0;
  public sukunaCooldownTimer: number = 0;
  public sukunaDismantleCooldownTimer: number = 0;
  public sukunaCleaveCooldownTimer: number = 0;
  public sukunaFugaCooldownTimer: number = 0;
  public sukunaRctCooldownTimer: number = 0;
  public sukunaDomainCooldownTimer: number = 0;
  public finalFormTimer: number = 0;
  public finalFormCooldownTimer: number = 0;
  public finalFormMaxDuration: number = 15.0;
  public finalFormMaxCooldown: number = 22.0;
  public activeFinalFormVariant: SssFinalFormVariant | null = null;
  public titleFinalFormPreview: SssFinalFormVariant | null = null;
  private finalFormPulseTimer: number = 0;
  private titleFinalFormPulseTimer: number = 0;
  private finalFormCamSpinTimer: number = 0;
  private finalFormCamSpinDuration: number = 1.6;
  private titlePreviewSpinTimer: number = 0;
  private titlePreviewSpinDuration: number = 1.65;
  public activeDomain: {
    element: ElementType;
    owner: string;
    isPlayerOwner: boolean;
    position: THREE.Vector3;
    timeRemaining: number;
    maxDuration: number;
    tickTimer: number;
    radius: number;
    group: THREE.Group;
  } | null = null;
  private passiveRegenAccum: number = 0;
  public isPlayerFrozen: boolean = false;
  public playerFreezeTimer: number = 0;
  public playerBurnTimer: number = 0;
  public isGliding: boolean = false;

  // Live Performance & Telemetry (For Live Button & Smooth 60FPS)
  public currentFps: number = 60;
  public currentPing: number = 14;
  public matchStartTime: number = Date.now();
  private lastFpsCalcTime: number = 0;
  private fpsFrameCounter: number = 0;
  private hudThrottleTimer: number = 0;
  public forceHudUpdateNext: boolean = true;

  // Role Authorization (For Admin/Owner Exclusive God Weapon)
  public isAdminOrOwner: boolean = false;
  public playerCosmeticBadge?: string;

  // Callbacks
  public onHUDUpdate?: (hud: GameHUDState) => void;
  public onStateChange?: (state: GameState) => void;
  public onPlayerKill?: () => void;
  public onChallengeEvent?: (type: DailyChallengeType, amount: number) => void;
  public onToggleElementPicker?: () => void;
  public onToggleWeaponPicker?: () => void;
  public onToggleServerRoster?: () => void;

  // Clock & Render Pacing
  private clock = new THREE.Clock();
  private frameId: number = 0;
  private pendingFrameTimeout: number = 0;
  private isSoftwareGl: boolean = false;
  private isDisposed: boolean = false;
  private maxAnisotropy: number = 8;
  private titleCamAngle: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    // Ensure non-zero backing size before probing GPU contexts
    this.canvas.width = Math.max(1, window.innerWidth || 800);
    this.canvas.height = Math.max(1, window.innerHeight || 600);

    const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

    // Silent WebGL2 acquisition before calling THREE.WebGLRenderer so unsupported GPUs
    // (e.g. ARM Mali-400 MP / WebGL1-only or BindToCurrentSequence failures) never emit console.error spam.
    const acquireWebGL2Context = (targetCanvas: HTMLCanvasElement): WebGL2RenderingContext | null => {
      const swallowCreationError = (e: Event) => {
        e.preventDefault?.();
      };
      targetCanvas.addEventListener('webglcontextcreationerror', swallowCreationError, false);

      const candidateOptions: WebGLContextAttributes[] = [
        {
          antialias: !isMobile,
          alpha: false,
          depth: true,
          stencil: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        },
        {
          antialias: false,
          alpha: false,
          depth: true,
          stencil: false,
          failIfMajorPerformanceCaveat: false,
        },
        {},
      ];

      try {
        for (const opts of candidateOptions) {
          try {
            const ctx = targetCanvas.getContext('webgl2', opts);
            if (
              ctx &&
              typeof WebGL2RenderingContext !== 'undefined' &&
              ctx instanceof WebGL2RenderingContext
            ) {
              return ctx;
            }
          } catch {
            // Try next WebGL2 attribute configuration
          }
        }
        return null;
      } finally {
        targetCanvas.removeEventListener('webglcontextcreationerror', swallowCreationError, false);
      }
    };

    let rendererInstance: THREE.WebGLRenderer | null = null;
    const gl2 = acquireWebGL2Context(canvas);

    if (gl2) {
      try {
        rendererInstance = new THREE.WebGLRenderer({
          canvas,
          context: gl2,
          antialias: !isMobile,
          alpha: false,
          powerPreference: 'default',
        });
      } catch {
        rendererInstance = null;
      }
    }

    if (rendererInstance) {
      this.renderer = rendererInstance;
      this.is2DFallbackMode = false;

      // Safely check renderer info for software GL
      let isSoftwareGl = false;
      try {
        const gl = this.renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        // Safe to ignore
      }
      this.isSoftwareGl = isSoftwareGl;
      this.maxAnisotropy = isSoftwareGl
        ? 2
        : Math.max(1, Math.min(16, this.renderer.capabilities.getMaxAnisotropy()));

      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      const maxRatio = isSoftwareGl ? 1 : isMobile ? 1.5 : 2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
      const canDoShadows =
        !isSoftwareGl &&
        (Boolean(this.renderer.capabilities.isWebGL2) ||
          Boolean(this.renderer.extensions.has('WEBGL_depth_texture')));
      this.renderer.shadowMap.enabled = canDoShadows;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      // WebGL Context Loss & Restoration Safeguards
      const onContextLost = (e: Event) => {
        e.preventDefault();
        this.isContextLost = true;
      };
      const onContextRestored = () => {
        this.isContextLost = false;
        this.handleResize();
      };
      this.canvas.addEventListener('webglcontextlost', onContextLost, false);
      this.canvas.addEventListener('webglcontextrestored', onContextRestored, false);
      this.cleanups.push(() => {
        this.canvas.removeEventListener('webglcontextlost', onContextLost);
        this.canvas.removeEventListener('webglcontextrestored', onContextRestored);
      });
    } else {
      // Seamless 2D Canvas Compatibility Mode when WebGL2 cannot be created
      this.renderer = null;
      this.is2DFallbackMode = true;
      this.ctx2d = this.canvas.getContext('2d');
    }

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 300);

    // Setup Subsystems
    this.arena = new ArenaManager(this.scene, this.renderer);
    this.buildingSystem = new BuildingSystem(this.scene, this.maxAnisotropy);
    this.particleSystem = new ParticleSystem(this.scene);

    // Setup Player Character
    this.initPlayer();

    // Pre-compile WebGL shaders asynchronously on hardware GPUs so first combat spawn never hitches
    if (this.renderer && !this.isSoftwareGl) {
      const anyRenderer = this.renderer as THREE.WebGLRenderer & {
        compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown>;
      };
      if (typeof anyRenderer.compileAsync === 'function') {
        void anyRenderer.compileAsync(this.scene, this.camera).catch(() => {});
      }
    }

    // Setup Event Listeners
    this.setupInputs();
    this.handleResize();

    // Start Game Loop
    this.tick();
  }

  private initPlayer() {
    this.playerCharacter = new RobloxCharacter(this.playerSkin, false);
    this.scene.add(this.playerCharacter.root);

    // Setup 10 Player Weapons: Classic 5 + Magical & Anti-Friction + Admin/Owner God Weapon
    const weaponIds: WeaponId[] = [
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
    ];
    this.playerWeapons = weaponIds.map((id) => new WeaponState(WEAPON_CONFIGS[id]));

    // Third-person weapon meshes
    this.playerWeaponMeshes = weaponIds.map((id) => createWeaponMesh(id));
    this.playerWeaponMeshes.forEach((m, idx) => {
      m.visible = idx === 0;
      this.playerCharacter.weaponSocket.add(m);
    });

    // FPS Weapon Rig attached to camera
    this.camera.add(this.fpsWeaponHolder);
    this.scene.add(this.camera);

    this.fpsArmsGroup = createFirstPersonArms(this.playerSkin);
    this.fpsWeaponHolder.add(this.fpsArmsGroup);

    this.fpsSlideLegGroup = createFirstPersonSlideLeg(this.playerSkin);
    this.camera.add(this.fpsSlideLegGroup);

    this.fpsWeaponMeshes = weaponIds.map((id) => {
      const mesh = createWeaponMesh(id);
      mesh.scale.set(0.58, 0.58, 0.58);
      mesh.position.set(0.34, -0.28, -0.55);
      mesh.rotation.y = Math.PI;
      mesh.visible = id === 'rifle';
      this.fpsWeaponHolder.add(mesh);
      return mesh;
    });

    this.fpsMuzzleFlash = createMuzzleFlashMesh();
    this.fpsWeaponHolder.add(this.fpsMuzzleFlash);

    // First-person 3D Final Form orbital rings & singularity spheres around weapon hand
    this.fpsFinalFormGroup = new THREE.Group();
    this.fpsFinalFormGroup.position.set(0.28, -0.2, -0.46);
    this.fpsFinalFormGroup.visible = false;

    const ringGeo1 = new THREE.TorusGeometry(0.18, 0.011, 8, 28);
    const ringGeo2 = new THREE.TorusGeometry(0.13, 0.009, 8, 24);
    const orbGeo = new THREE.SphereGeometry(0.026, 10, 10);

    this.fpsFinalFormRing1 = new THREE.Mesh(
      ringGeo1,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    this.fpsFinalFormRing2 = new THREE.Mesh(
      ringGeo2,
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.8 })
    );
    this.fpsFinalFormGroup.add(this.fpsFinalFormRing1);
    this.fpsFinalFormGroup.add(this.fpsFinalFormRing2);

    this.fpsFinalFormOrbs = new THREE.Group();
    const orbColors = [0x38bdf8, 0xef4444, 0xa855f7];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const orb = new THREE.Mesh(
        orbGeo,
        new THREE.MeshBasicMaterial({ color: orbColors[i] })
      );
      orb.position.set(Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0);
      this.fpsFinalFormOrbs.add(orb);
    }
    this.fpsFinalFormGroup.add(this.fpsFinalFormOrbs);
    this.fpsWeaponHolder.add(this.fpsFinalFormGroup);

    // Subtle First-Person Peripheral Golden Rim Sparks (strictly outside center crosshair radius)
    const RIM_COUNT = 36;
    this.fpsRimPositions = new Float32Array(RIM_COUNT * 3);
    this.fpsRimColors = new Float32Array(RIM_COUNT * 3);
    this.fpsRimMeta = [];
    for (let i = 0; i < RIM_COUNT; i++) {
      const angle = (i / RIM_COUNT) * Math.PI * 2 + Math.random() * 0.25;
      const radius = 0.94 + Math.random() * 0.48;
      const maxLife = 0.65 + Math.random() * 0.7;
      const life = Math.random() * maxLife;
      const colorHex = _fpsRimPalette[i % _fpsRimPalette.length];

      this.fpsRimMeta.push({
        angle,
        radius,
        phase: Math.random() * Math.PI * 2,
        speed: (i % 2 === 0 ? 1 : -1) * (0.35 + Math.random() * 0.45),
        life,
        maxLife,
        colorHex,
      });

      this.fpsRimPositions[i * 3] = Math.cos(angle) * radius * 1.25;
      this.fpsRimPositions[i * 3 + 1] = Math.sin(angle) * radius * 0.85;
      this.fpsRimPositions[i * 3 + 2] = -1.25;

      _fpsRimColor.setHex(colorHex);
      this.fpsRimColors[i * 3] = _fpsRimColor.r;
      this.fpsRimColors[i * 3 + 1] = _fpsRimColor.g;
      this.fpsRimColors[i * 3 + 2] = _fpsRimColor.b;
    }

    const rimGeo = new THREE.BufferGeometry();
    rimGeo.setAttribute('position', new THREE.BufferAttribute(this.fpsRimPositions, 3));
    rimGeo.setAttribute('color', new THREE.BufferAttribute(this.fpsRimColors, 3));
    const rimMat = new THREE.PointsMaterial({
      map: getGoldenStarTexture(),
      size: 0.085,
      transparent: true,
      opacity: 0.82,
      vertexColors: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.fpsRimPoints = new THREE.Points(rimGeo, rimMat);
    this.fpsRimPoints.frustumCulled = false;
    this.fpsRimPoints.visible = false;
    this.camera.add(this.fpsRimPoints);
  }

  public setPlayerSkin(skin: CharacterSkin) {
    this.playerSkin = skin;
    this.scene.remove(this.playerCharacter.root);
    this.playerCharacter = new RobloxCharacter(skin, false);
    this.scene.add(this.playerCharacter.root);

    this.playerWeaponMeshes.forEach((m, idx) => {
      m.visible = idx === this.activeWeaponIndex;
      this.playerCharacter.weaponSocket.add(m);
    });

    const activeVariant =
      this.gameState === 'title' ? this.titleFinalFormPreview : this.activeFinalFormVariant;
    if (activeVariant) {
      this.playerCharacter.setFinalForm(activeVariant, true, false);
      this.playerCharacter.setFinalFormAuraDetail(
        this.gameState === 'title' || this.cameraMode === 'tps'
      );
    }

    if (this.fpsArmsGroup) {
      this.fpsWeaponHolder.remove(this.fpsArmsGroup);
      this.fpsArmsGroup = createFirstPersonArms(skin);
      this.fpsWeaponHolder.add(this.fpsArmsGroup);
    }

    if (this.fpsSlideLegGroup) {
      this.camera.remove(this.fpsSlideLegGroup);
      this.fpsSlideLegGroup = createFirstPersonSlideLeg(skin);
      this.camera.add(this.fpsSlideLegGroup);
    }
  }

  public setPlayerName(name: string) {
    this.playerName = name.trim() || 'You';
    this.playerSkin.name = this.playerName;
    if (this.playerCharacter) {
      this.playerCharacter.updateName(this.playerName);
    }
  }

  public setAdminOrOwner(allowed: boolean) {
    this.isAdminOrOwner = allowed;
    if (allowed) {
      this.unlockedRankIndex = POWER_RANK_ORDER.length - 1;
      this.isPowerLocked = false;
    }
    const currentWep = this.playerWeapons[this.activeWeaponIndex];
    if (!allowed && currentWep?.def?.adminOnly) {
      this.switchWeapon(0);
    }
    this.forceHudUpdateNext = true;
  }

  public syncPowerProgression(
    unlockedRankIndex: number,
    isPowerLocked: boolean,
    boundElement?: ElementType
  ) {
    if (this.isAdminOrOwner) {
      this.unlockedRankIndex = POWER_RANK_ORDER.length - 1;
      this.isPowerLocked = false;
      if (boundElement && ELEMENTAL_POWERS[boundElement]) {
        this.playerElement = boundElement;
      }
    } else {
      this.unlockedRankIndex = Math.max(
        0,
        Math.min(POWER_RANK_ORDER.length - 1, unlockedRankIndex)
      );
      this.isPowerLocked = isPowerLocked;
      if (boundElement && ELEMENTAL_POWERS[boundElement]) {
        this.playerElement = boundElement;
      } else if (!this.isPowerLocked && getPowerRankIndex(this.playerElement) > this.unlockedRankIndex) {
        this.playerElement = 'earth';
      }
    }
    this.domainMaxCooldown = ELEMENTAL_POWERS[this.playerElement]?.domainCooldown || 18;
    this.forceHudUpdateNext = true;
  }

  public canUseGojoToolkit(): boolean {
    return this.isAdminOrOwner || this.playerElement === 'gojo';
  }

  public canUseSukunaToolkit(): boolean {
    return this.isAdminOrOwner || this.playerElement === 'sukuna';
  }

  public canUseSssFinalForm(): boolean {
    return this.canUseGojoToolkit() || this.canUseSukunaToolkit();
  }

  private getPlayerPowerDamageMultiplier(): number {
    const tier = this.isAdminOrOwner ? POWER_RANK_ORDER.length - 1 : this.unlockedRankIndex;
    const finalFormMult = this.finalFormTimer > 0 ? 1.4 : 1.0;
    return (1 + Math.max(0, tier) * 0.08) * finalFormMult;
  }

  public setCameraMode(mode: 'fps' | 'tps') {
    this.cameraMode = mode;
    this.fpsWeaponHolder.visible = mode === 'fps';
    this.playerCharacter.root.visible = mode === 'tps' || this.gameState === 'title';
    this.playerCharacter.setFinalFormAuraDetail(mode === 'tps' || this.gameState === 'title');
    if (this.fpsRimPoints) {
      this.fpsRimPoints.visible =
        mode === 'fps' && this.gameState === 'playing' && this.finalFormTimer > 0;
    }
  }

  public startMatch(mode: GameMode, rivalId: string = 'noobSlayer', biome?: ArenaBiome) {
    this.gameMode = mode;
    this.selectedRivalId = rivalId;
    this.gameState = 'playing';
    this.playerScore = 0;
    this.rivalScore = 0;
    this.targetScore = (mode === 'sandbox' || mode === 'training') ? 999 : 7;
    this.playerHealth = this.playerMaxHealth;
    this.playerShield = this.playerMaxShield;
    this.playerStuds = (mode === 'sandbox' || mode === 'training') ? 9999 : 100;
    this.playerPosition.set(0, 1.2, -18);
    this.playerVelocity.set(0, 0, 0);
    this.playerYaw = 0;
    this.playerPitch = 0;
    this.matchStartTime = Date.now();
    this.forceHudUpdateNext = true;

    // Reset Training & Reflex Drill State
    this.isDrillActive = false;
    this.drillTimeRemaining = 0;
    this.drillScore = 0;
    this.trainingTargetsHit = 0;
    this.trainingTotalShots = 0;
    this.trainingHeadshots = 0;

    // Set Biome if specified, or default to training in training mode, and refresh environment
    if (biome) {
      this.setBiome(biome);
    } else if (mode === 'training') {
      this.setBiome('training');
    } else {
      this.setBiome(this.selectedBiome);
    }
    this.arena.applyEnvironment();

    // Reset weapons
    this.playerWeapons.forEach((w) => {
      w.currentClip = w.def.magazineSize;
      w.currentReserve = (mode === 'training' || this.adminInfiniteAmmo) ? 9999 : w.def.reserveAmmo;
      w.isReloading = false;
    });

    // Clear active rockets
    this.activeRockets.forEach((r) => {
      this.scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      (r.mesh.material as THREE.Material).dispose();
    });
    this.activeRockets = [];

    // Clear active elemental shots & active domain expansion
    this.activeElementalShots.forEach((s) => {
      this.scene.remove(s.mesh);
    });
    this.activeElementalShots = [];
    this.clearActiveDomain();
    this.elementalCooldownTimer = 0;
    this.domainCooldownTimer = 0;
    this.gojoCooldownTimer = 0;
    this.gojoBlueCooldownTimer = 0;
    this.gojoRedCooldownTimer = 0;
    this.gojoInfinityCooldownTimer = 0;
    this.gojoDomainCooldownTimer = 0;
    this.playerInfinityTimer = 0;
    this.sukunaCooldownTimer = 0;
    this.sukunaDismantleCooldownTimer = 0;
    this.sukunaCleaveCooldownTimer = 0;
    this.sukunaFugaCooldownTimer = 0;
    this.sukunaRctCooldownTimer = 0;
    this.sukunaDomainCooldownTimer = 0;
    this.finalFormTimer = 0;
    this.finalFormCooldownTimer = 0;
    this.finalFormPulseTimer = 0;
    this.titleFinalFormPulseTimer = 0;
    this.finalFormCamSpinTimer = 0;
    this.titlePreviewSpinTimer = 0;
    this.activeFinalFormVariant = null;
    this.titleFinalFormPreview = null;
    this.playerCharacter.setFinalForm(null, false);
    this.playerCharacter.setFinalFormAuraDetail(this.cameraMode === 'tps');
    this.updateFpsFinalFormColors(null);
    if (this.fpsRimPoints) this.fpsRimPoints.visible = false;
    this.domainMaxCooldown = ELEMENTAL_POWERS[this.playerElement]?.domainCooldown || 20;
    this.isPlayerFrozen = false;
    this.playerFreezeTimer = 0;
    this.playerBurnTimer = 0;
    this.isGliding = false;
    this.dashCharges = this.maxDashCharges;
    this.dashRechargeTimer = 0;
    this.dashBurstTimer = 0;
    this.slideTimer = 0;
    this.slideCooldownTimer = 0;
    this.isSliding = false;
    this.isCrouching = false;
    this.mobileSlideToggle = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.wallKickUsed = false;
    this.currentEyeHeight = 2.1;
    this.cameraRoll = 0;
    this.trauma = 0;
    this.godBlastTrauma = 0;
    this.currentShakeX = 0;
    this.currentShakeY = 0;
    this.currentShakeRoll = 0;
    this.landingDip = 0;
    this.wasPlayerGrounded = true;
    this.weaponEquipTimer = 0.22;
    this.weaponInspectTimer = 0;
    this.muzzleFlashTimer = 0;
    this.lastHitCrit = false;

    // Clear building pieces & particles
    this.buildingSystem.clearAll();
    this.particleSystem.clearAll();
    this.killfeed = [];
    this.recentChat = [];

    // Clear existing rivals
    this.rivals.forEach((r) => this.scene.remove(r.character.root));
    this.rivals = [];

    // Spawn Rivals according to Game Mode
    if (mode === '1v1') {
      const cfg = BOT_CONFIGS.find((b) => b.id === rivalId) || BOT_CONFIGS[0];
      const bot = new RivalBot(cfg, new THREE.Vector3(0, 1, 18));
      this.scene.add(bot.character.root);
      this.rivals.push(bot);
      this.broadcastChat(cfg.skin.name, cfg.chatQuotes.start[0]);
    } else if (mode === 'ffa') {
      BOT_CONFIGS.slice(0, 4).forEach((cfg, idx) => {
        const spawn = this.arena.spawnPoints[idx + 1] || new THREE.Vector3(0, 1, 18);
        const bot = new RivalBot(cfg, spawn);
        this.scene.add(bot.character.root);
        this.rivals.push(bot);
      });
      this.broadcastChat('Xzalia Elvis Arena', 'FFA Arena Match Started! First to 7 eliminations wins!');
    } else if (mode === 'extended') {
      this.targetScore = 15;
      BOT_CONFIGS.forEach((cfg, idx) => {
        const spawn = this.arena.spawnPoints[idx + 1] || new THREE.Vector3((Math.random() - 0.5) * 36, 1, (Math.random() - 0.5) * 36);
        const bot = new RivalBot(cfg, spawn);
        this.scene.add(bot.character.root);
        this.rivals.push(bot);
      });
      this.broadcastChat('Xzalia Elvis Server', '⚡ Extended Server Active (8 Players)! Elemental Powers & Server Tasks Enabled! Press F for Elemental Power, Tab for Roster!', 'announcement', 'system');
    } else if (mode === 'sandbox') {
      // 1 friendly dummy rival for building & target practice
      const cfg = BOT_CONFIGS[0];
      const bot = new RivalBot(cfg, new THREE.Vector3(0, 1, 18));
      this.scene.add(bot.character.root);
      this.rivals.push(bot);
      this.broadcastChat('Xzalia Elvis Sandbox', 'Infinite Studs enabled. Press Q, E, C, V to build structures!');
    } else if (mode === 'training') {
      // Training Ground: Standing Dummy + Agile Strafing Dummy
      const dummyCfg1 = {
        ...BOT_CONFIGS[0],
        id: 'dummy_static',
        skin: {
          name: 'Standing Dummy',
          headColor: '#38bdf8',
          torsoColor: '#0284c7',
          leftArmColor: '#0369a1',
          rightArmColor: '#0369a1',
          legsColor: '#075985',
          faceStyle: 'smile' as const,
          headgear: 'none' as const,
        },
        archetype: 'rusher' as const,
        aggression: 0,
        buildSkill: 0,
        accuracy: 0,
      };
      const bot1 = new RivalBot(dummyCfg1, new THREE.Vector3(0, 1, 0));
      this.scene.add(bot1.character.root);
      this.rivals.push(bot1);

      const dummyCfg2 = {
        ...BOT_CONFIGS[1],
        id: 'dummy_moving',
        skin: {
          name: 'Agile Dummy',
          headColor: '#facc15',
          torsoColor: '#eab308',
          leftArmColor: '#ca8a04',
          rightArmColor: '#ca8a04',
          legsColor: '#a16207',
          faceStyle: 'smirk' as const,
          headgear: 'headband' as const,
        },
        archetype: 'ninja' as const,
        aggression: 0,
        buildSkill: 0.25,
        accuracy: 0,
      };
      const bot2 = new RivalBot(dummyCfg2, new THREE.Vector3(-4, 1, 12));
      this.scene.add(bot2.character.root);
      this.rivals.push(bot2);

      this.broadcastChat('Range Master', '🎯 Training Ground Active! Unlimited Ammo. Hit targets or practice on combat dummies.');
    }

    this.setCameraMode(this.cameraMode);
    this.requestPointerLock();
    this.onStateChange?.('playing');
  }

  public setBiome(biome: ArenaBiome) {
    const safeBiome = getSafeBiome(biome).id;
    this.selectedBiome = safeBiome;
    this.arena.setBiome(safeBiome);
    this.forceHudUpdateNext = true;

    if (this.renderer && !this.isSoftwareGl) {
      const anyRenderer = this.renderer as THREE.WebGLRenderer & {
        compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown>;
      };
      if (typeof anyRenderer.compileAsync === 'function') {
        void anyRenderer.compileAsync(this.scene, this.camera).catch(() => {});
      }
    }
  }

  public startReflexDrill() {
    this.isDrillActive = true;
    this.drillTimeRemaining = 30; // 30 seconds
    this.drillScore = 0;
    this.trainingTargetsHit = 0;
    this.trainingTotalShots = 0;
    this.trainingHeadshots = 0;
    this.arena.resetAllTargets();
    this.arena.highlightRandomTarget();
    soundManager.playLevelUp();
    this.broadcastChat('Range Master', '🎯 30s Reflex Flick Drill Started! Hit glowing bonus targets!');
    this.forceHudUpdateNext = true;
  }

  public stopReflexDrill() {
    this.isDrillActive = false;
    this.drillTimeRemaining = 0;
    this.arena.resetAllTargets();
    this.forceHudUpdateNext = true;
  }

  public toggleTargetSpeedMode() {
    if (this.targetSpeedMode === 'static') this.targetSpeedMode = 'moving';
    else if (this.targetSpeedMode === 'moving') this.targetSpeedMode = 'flick';
    else this.targetSpeedMode = 'static';
    this.forceHudUpdateNext = true;
  }

  public resetTrainingTargets() {
    this.arena.resetAllTargets();
    this.buildingSystem.clearAll();
    this.trainingTargetsHit = 0;
    this.trainingTotalShots = 0;
    this.trainingHeadshots = 0;
    this.broadcastChat('Range Master', 'Targets reset & structures cleared!');
    this.forceHudUpdateNext = true;
  }

  public broadcastChat(
    sender: string,
    text: string,
    type: ChatMessage['type'] = 'chat',
    role: ChatMessage['role'] = 'player'
  ) {
    this.recentChat.push({
      id: ++this.chatIdCounter,
      sender,
      text,
      time: Date.now(),
      type,
      role,
    });
    if (this.recentChat.length > 50) {
      this.recentChat.shift();
    }
    this.forceHudUpdateNext = true;
  }

  public clearChatHistory() {
    this.recentChat = [];
    this.forceHudUpdateNext = true;
  }

  public setMobileMode(enabled: boolean) {
    this.isMobileMode = enabled;
    if (enabled) {
      this.exitPointerLock();
      this.keys = {};
      this.isMouseDown = false;
      this.isRightMouseDown = false;
    } else {
      this.touchMoveDir = { x: 0, y: 0 };
      this.isMouseDown = false;
      this.isRightMouseDown = false;
      this.isAimingADS = false;
    }
  }

  public requestPointerLock() {
    if (this.isMobileMode) return;
    try {
      const res = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Safe fallback when pointer lock is unavailable
    }
  }

  public exitPointerLock() {
    if (document.pointerLockElement === this.canvas) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Safe fallback
      }
    }
  }

  private setupInputs() {
    const addWinListener = (type: string, handler: any, options?: any) => {
      window.addEventListener(type, handler, options);
      this.cleanups.push(() => window.removeEventListener(type, handler, options));
    };
    const addCanvasListener = (type: string, handler: any, options?: any) => {
      this.canvas.addEventListener(type, handler, options);
      this.cleanups.push(() => this.canvas.removeEventListener(type, handler, options));
    };

    addWinListener('keydown', (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      this.keys[e.code] = true;

      if (e.code === 'Escape') {
        if (this.gameState === 'playing') {
          this.gameState = 'paused';
          this.exitPointerLock();
          this.onStateChange?.('paused');
        } else if (this.gameState === 'paused') {
          this.gameState = 'playing';
          this.requestPointerLock();
          this.onStateChange?.('playing');
        }
        return;
      }

      if (this.gameState !== 'playing') return;

      // Weapon Switching (1-9, 0 for God Weapon)
      if (e.code === 'Digit1') this.switchWeapon(0);
      if (e.code === 'Digit2') this.switchWeapon(1);
      if (e.code === 'Digit3') this.switchWeapon(2);
      if (e.code === 'Digit4') this.switchWeapon(3);
      if (e.code === 'Digit5') this.switchWeapon(4);
      if (e.code === 'Digit6') this.switchWeapon(5);
      if (e.code === 'Digit7') this.switchWeapon(6);
      if (e.code === 'Digit8') this.switchWeapon(7);
      if (e.code === 'Digit9') this.switchWeapon(8);
      if (e.code === 'Digit0') this.switchWeapon(9);

      // Building Hotkeys
      if (e.code === 'KeyQ') this.quickBuild('wall');
      if (e.code === 'KeyE') this.quickBuild('ramp');
      if (e.code === 'KeyC') this.quickBuild('floor');
      if (e.code === 'KeyZ') this.quickBuild('bouncePad');

      // Domain Expansion Ultimate (X)
      if (e.code === 'KeyX') {
        this.castPlayerDomainExpansion();
      }

      // Toggle Build Mode (B)
      if (e.code === 'KeyB') {
        this.isBuildMode = !this.isBuildMode;
        this.buildingSystem.isGhostVisible = this.isBuildMode;
      }

      // Reload (R)
      if (e.code === 'KeyR') {
        this.reload();
      }

      // Camera view toggle (V)
      if (e.code === 'KeyV') {
        this.setCameraMode(this.cameraMode === 'fps' ? 'tps' : 'fps');
      }

      // RIVALS Movement: Slide / Crouch (Shift) & Quick Dash (Ctrl / CapsLock)
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
        this.triggerSlide();
      }
      if ((e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'CapsLock') && !e.repeat) {
        e.preventDefault();
        this.triggerDash();
      }

      // Weapon Inspect Showcase (Left Alt)
      if (e.code === 'AltLeft' && !e.repeat) {
        e.preventDefault();
        this.triggerInspect();
      }

      // Elemental Power Cast (F)
      if (e.code === 'KeyF') {
        this.castPlayerElementalPower();
      }

      // Dedicated Dual Gojo & Sukuna Hotkeys (ALL Powers Always Equipped for Player)
      if (e.code === 'KeyT') {
        this.castGojoBlue();
      }
      if (e.code === 'KeyI') {
        this.castGojoRed();
      }
      if (e.code === 'KeyH') {
        this.castGojoPower();
      }
      if (e.code === 'KeyO') {
        this.castGojoInfinity();
      }
      if (e.code === 'KeyY') {
        this.castGojoDomain();
      }
      if (e.code === 'KeyN') {
        this.castSukunaDismantle();
      }
      if (e.code === 'KeyM') {
        this.castSukunaCleave();
      }
      if (e.code === 'KeyP') {
        this.castSukunaFuga();
      }
      if (e.code === 'KeyL') {
        this.castSukunaRCT();
      }
      if (e.code === 'KeyJ') {
        this.castSukunaPower();
      }
      if (e.code === 'KeyK') {
        this.castSukunaDomain();
      }

      // SSS-Class 3D Final Form Transformation Awakening (F3 / ~ / ])
      if ((e.code === 'F3' || e.code === 'Backquote' || e.code === 'BracketRight') && !e.repeat) {
        e.preventDefault();
        this.activateSssFinalForm();
      }

      // Elemental Power Selector (G)
      if (e.code === 'KeyG') {
        this.exitPointerLock();
        this.onToggleElementPicker?.();
      }

      // Weapon Armory Chooser (U) - Lets players pick any weapon mid-fight
      if (e.code === 'KeyU') {
        this.exitPointerLock();
        this.onToggleWeaponPicker?.();
      }

      // Tab for Server Roster / Leaderboard
      if (e.code === 'Tab') {
        e.preventDefault();
        this.exitPointerLock();
        this.onToggleServerRoster?.();
      }

      // Jump (Space) with Jump Buffering
      if (e.code === 'Space' && !e.repeat) {
        this.jumpBufferTimer = 0.14;
        this.jump();
      }
    });

    addWinListener('keyup', (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    });

    addWinListener('blur', () => {
      this.keys = {};
      this.isMouseDown = false;
      this.isRightMouseDown = false;
    });

    addCanvasListener('mousedown', (e: MouseEvent) => {
      if (this.gameState !== 'playing') {
        if (this.gameState === 'title') {
          this.startMatch(this.gameMode, this.selectedRivalId);
        }
        return;
      }

      if (this.isMobileMode) {
        return;
      }

      if (document.pointerLockElement !== this.canvas) {
        this.requestPointerLock();
        return;
      }

      if (e.button === 0) {
        this.isMouseDown = true;
        this.triggerFireOrBuild();
      } else if (e.button === 1) {
        e.preventDefault();
        this.triggerInspect();
      } else if (e.button === 2) {
        this.isRightMouseDown = true;
        this.isAimingADS = true;
      }
    });

    addWinListener('mouseup', (e: MouseEvent) => {
      if (e.button === 0) this.isMouseDown = false;
      if (e.button === 2) {
        this.isRightMouseDown = false;
        this.isAimingADS = false;
      }
    });

    addCanvasListener('contextmenu', (e: Event) => e.preventDefault());

    addWinListener('mousemove', (e: MouseEvent) => {
      if (document.pointerLockElement !== this.canvas || this.gameState !== 'playing') return;

      const sens = this.isAimingADS ? this.mouseSensitivity * 0.55 : this.mouseSensitivity;
      this.playerYaw -= e.movementX * sens;
      this.playerPitch -= e.movementY * sens;
      this.playerPitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.playerPitch));

      // First-person weapon sway inertia
      const swayGain = this.isAimingADS ? 0.00018 : 0.00055;
      this.weaponSwayX = THREE.MathUtils.clamp(this.weaponSwayX - e.movementX * swayGain, -0.055, 0.055);
      this.weaponSwayY = THREE.MathUtils.clamp(this.weaponSwayY + e.movementY * swayGain, -0.045, 0.045);
    });

    addWinListener('wheel', (e: WheelEvent) => {
      if (this.gameState !== 'playing') return;
      const count = this.playerWeapons.length || 10;
      const step = e.deltaY > 0 ? 1 : -1;
      let next = (this.activeWeaponIndex + step + count) % count;
      // Skip admin-only weapons on scroll wheel if not authorized
      if (this.playerWeapons[next]?.def?.adminOnly && !this.isAdminOrOwner) {
        next = (next + step + count) % count;
      }
      this.switchWeapon(next);
    });

    addWinListener('resize', () => this.handleResize());
  }

  public switchWeapon(index: number) {
    if (index < 0 || index >= this.playerWeapons.length) return;
    const targetWep = this.playerWeapons[index];
    if (targetWep?.def?.adminOnly && !this.isAdminOrOwner) {
      soundManager.playError();
      this.broadcastChat(
        'SYSTEM [ARMORY]',
        `🔒 ${targetWep.def.name} is locked! Only Admins and Owners can wield the God Weapon.`,
        'command_error',
        'system'
      );
      return;
    }
    if (index === this.activeWeaponIndex && !this.isBuildMode) return;

    // Cancel reload cleanly when swapping weapons
    const prevWep = this.playerWeapons[this.activeWeaponIndex];
    if (prevWep) {
      prevWep.isReloading = false;
    }

    this.activeWeaponIndex = index;
    this.isBuildMode = false;
    this.buildingSystem.isGhostVisible = false;
    this.weaponEquipTimer = targetWep?.def?.equipTime || 0.22;
    this.weaponInspectTimer = 0;
    this.muzzleFlashTimer = 0;
    soundManager.playWeaponEquip();

    this.playerWeaponMeshes.forEach((m, idx) => {
      m.visible = idx === index;
    });
    this.fpsWeaponMeshes.forEach((m, idx) => {
      m.visible = idx === index;
    });
    if (this.fpsArmsGroup) {
      this.fpsArmsGroup.visible = true;
    }
    this.forceHudUpdateNext = true;
  }

  // --- Phone & Mobile Touch Actions ---
  public setTouchMoveDir(x: number, y: number) {
    this.touchMoveDir.x = Math.max(-1, Math.min(1, x));
    this.touchMoveDir.y = Math.max(-1, Math.min(1, y));
  }

  public rotateCamera(deltaYaw: number, deltaPitch: number) {
    if (this.gameState !== 'playing') return;
    const sens = this.isAimingADS ? this.mouseSensitivity * 0.55 : this.mouseSensitivity;
    this.playerYaw -= deltaYaw * sens;
    this.playerPitch -= deltaPitch * sens;
    this.playerPitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.playerPitch));
  }

  // Find nearby vertical wall normal for RIVALS parkour Wall-Kick
  private findNearbyWallNormal(outNormal: THREE.Vector3): boolean {
    const px = this.playerPosition.x;
    const py = this.playerPosition.y + 1.0;
    const pz = this.playerPosition.z;
    const reach = 1.65;

    // 1. Arena outer perimeter walls (+/- 30.5)
    if (px >= 29.2) {
      outNormal.set(-1, 0, 0);
      return true;
    }
    if (px <= -29.2) {
      outNormal.set(1, 0, 0);
      return true;
    }
    if (pz >= 29.2) {
      outNormal.set(0, 0, -1);
      return true;
    }
    if (pz <= -29.2) {
      outNormal.set(0, 0, 1);
      return true;
    }

    // 2. Arena interior walls/pillars
    for (const cb of this.arena.collisionBoxes) {
      if (cb.type !== 'wall') continue;
      if (py < cb.box.min.y - 0.5 || py > cb.box.max.y + 0.5) continue;
      if (
        px >= cb.box.min.x - reach &&
        px <= cb.box.max.x + reach &&
        pz >= cb.box.min.z - reach &&
        pz <= cb.box.max.z + reach
      ) {
        const cx = (cb.box.min.x + cb.box.max.x) * 0.5;
        const cz = (cb.box.min.z + cb.box.max.z) * 0.5;
        const dx = px - cx;
        const dz = pz - cz;
        const hw = (cb.box.max.x - cb.box.min.x) * 0.5;
        const hd = (cb.box.max.z - cb.box.min.z) * 0.5;
        if (Math.abs(dx) / Math.max(0.2, hw) > Math.abs(dz) / Math.max(0.2, hd)) {
          outNormal.set(dx >= 0 ? 1 : -1, 0, 0);
        } else {
          outNormal.set(0, 0, dz >= 0 ? 1 : -1);
        }
        return true;
      }
    }

    // 3. Player-built walls
    for (const piece of this.buildingSystem.pieces.values()) {
      if (piece.type !== 'wall') continue;
      if (py < piece.colliderBox.min.y - 0.5 || py > piece.colliderBox.max.y + 0.5) continue;
      if (
        px >= piece.colliderBox.min.x - reach &&
        px <= piece.colliderBox.max.x + reach &&
        pz >= piece.colliderBox.min.z - reach &&
        pz <= piece.colliderBox.max.z + reach
      ) {
        const dx = px - piece.position.x;
        const dz = pz - piece.position.z;
        outNormal.set(dx, 0, dz).normalize();
        return true;
      }
    }

    return false;
  }

  public jump() {
    if (this.gameState !== 'playing' || this.isPlayerFrozen) return;
    const gojoBoost = this.playerElement === 'gojo' ? 1.2 : 1.0;
    const finalFormJumpBoost = this.finalFormTimer > 0 ? 1.25 : 1.0;
    const jMult = this.adminSuperJump * gojoBoost * finalFormJumpBoost;

    // 1. Grounded or Coyote-Time Jump (with Slide-Jump momentum conservation!)
    if (this.isPlayerGrounded || this.coyoteTimer > 0) {
      this.mobileCrouchToggle = false;
      if (this.isSliding) {
        // RIVALS Slide-Jump: converts slide into explosive long-jump momentum!
        this.slideTimer = 0;
        this.isSliding = false;
        this.isCrouching = false;
        this.mobileSlideToggle = false;
        const curHorizSpeed = Math.hypot(this.playerVelocity.x, this.playerVelocity.z);
        const launchSpeed = Math.max(curHorizSpeed * 1.12, 19.2 * this.adminSuperSpeed);
        if (this.slideDir.lengthSq() > 0.01) {
          this.playerVelocity.x = this.slideDir.x * launchSpeed;
          this.playerVelocity.z = this.slideDir.z * launchSpeed;
        }
        this.playerVelocity.y = 13.4 * jMult;
        soundManager.playJump(true);
        _v1.copy(this.playerPosition);
        this.particleSystem.spawnHitSparks(_v1, THREE.Object3D.DEFAULT_UP, false);
      } else {
        this.isCrouching = false;
        this.playerVelocity.y = 12.6 * jMult;
        soundManager.playJump(false);
      }
      this.isPlayerGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.jumpCount = 1;
      return;
    }

    // 2. Parkour Wall-Kick off nearby walls
    if (!this.wallKickUsed && this.findNearbyWallNormal(_v1)) {
      this.wallKickUsed = true;
      this.playerVelocity.x = _v1.x * 13.5 * this.adminSuperSpeed;
      this.playerVelocity.z = _v1.z * 13.5 * this.adminSuperSpeed;
      this.playerVelocity.y = 13.2 * jMult;
      this.jumpCount = 1;
      this.jumpBufferTimer = 0;
      soundManager.playWallKick();
      this.particleSystem.spawnHitSparks(this.playerPosition, _v1, false);
      return;
    }

    // 3. Double Jump
    if (this.jumpCount <= 1) {
      this.playerVelocity.y = 11.8 * jMult;
      this.jumpCount = 2;
      this.jumpBufferTimer = 0;
      soundManager.playJump(true);
    }
  }

  // RIVALS 2-Charge Quick Dash / Air-Dash [Ctrl / CapsLock / Mobile]
  public triggerDash() {
    if (this.gameState !== 'playing' || this.isPlayerFrozen) return;
    if (this.dashCharges <= 0) {
      soundManager.playError();
      return;
    }

    this.dashCharges--;
    this.dashBurstTimer = 0.18;
    this.slideTimer = 0;
    this.isSliding = false;
    this.isCrouching = false;
    this.mobileSlideToggle = false;
    this.mobileCrouchToggle = false;

    const forward = _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const right = _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    const wish = _wishDir.set(0, 0, 0);

    if (this.keys['KeyW']) wish.add(forward);
    if (this.keys['KeyS']) wish.sub(forward);
    if (this.keys['KeyD']) wish.add(right);
    if (this.keys['KeyA']) wish.sub(right);
    if (this.touchMoveDir.y !== 0) wish.addScaledVector(forward, this.touchMoveDir.y);
    if (this.touchMoveDir.x !== 0) wish.addScaledVector(right, this.touchMoveDir.x);

    if (wish.lengthSq() > 0.001) {
      wish.normalize();
    } else {
      wish.copy(forward);
    }

    this.dashDir.copy(wish);
    const dashSpeed = 28 * this.adminSuperSpeed;
    this.playerVelocity.x = wish.x * dashSpeed;
    this.playerVelocity.z = wish.z * dashSpeed;
    if (!this.isPlayerGrounded) {
      this.playerVelocity.y = Math.max(this.playerVelocity.y, 4.8);
    }

    soundManager.playDash();
    this.trauma = Math.min(1.0, this.trauma + 0.14);
    _v1.copy(this.playerPosition).addScaledVector(THREE.Object3D.DEFAULT_UP, 0.8);
    this.particleSystem.spawnMagicBurst(_v1, 0x38bdf8, 0xe0f2fe, 10);
    this.forceHudUpdateNext = true;
  }

  // Mobile Crouch Toggle (Keyboard uses Hold Shift for Slide/Crouch)
  public toggleMobileCrouch() {
    if (this.gameState !== 'playing' || this.isPlayerFrozen || this.adminFlyMode) return;
    this.mobileCrouchToggle = !this.mobileCrouchToggle;
    if (this.mobileCrouchToggle) {
      this.isCrouching = true;
    } else if (!this.isSliding) {
      this.isCrouching = false;
    }
    this.forceHudUpdateNext = true;
  }

  // Player-Only Knee Slide Tackle / Hold-Shift Tactical Crouch
  public triggerSlide(fromMobile: boolean = false) {
    if (this.gameState !== 'playing' || this.isPlayerFrozen || this.adminFlyMode) return;

    if (fromMobile && this.isSliding) {
      this.slideTimer = 0;
      this.isSliding = false;
      this.isCrouching = this.mobileCrouchToggle;
      this.mobileSlideToggle = false;
      this.forceHudUpdateNext = true;
      return;
    }

    const forward = _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const right = _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    const wish = _wishDir.set(0, 0, 0);

    if (this.keys['KeyW']) wish.add(forward);
    if (this.keys['KeyS']) wish.sub(forward);
    if (this.keys['KeyD']) wish.add(right);
    if (this.keys['KeyA']) wish.sub(right);
    if (this.touchMoveDir.y !== 0) wish.addScaledVector(forward, this.touchMoveDir.y);
    if (this.touchMoveDir.x !== 0) wish.addScaledVector(right, this.touchMoveDir.x);

    const horizSpeed = Math.hypot(this.playerVelocity.x, this.playerVelocity.z);
    const hasMoveIntent = wish.lengthSq() > 0.01 || horizSpeed > 2.4 || fromMobile;

    if (hasMoveIntent && this.slideCooldownTimer <= 0) {
      if (wish.lengthSq() > 0.01) {
        wish.normalize();
        this.slideDir.copy(wish);
      } else if (horizSpeed > 0.5) {
        this.slideDir.set(this.playerVelocity.x, 0, this.playerVelocity.z).normalize();
      } else {
        this.slideDir.copy(forward);
      }
      this.slideHitTargetIds.clear();
      this.slideTimer = 0.78;
      this.slideCooldownTimer = 0.45;
      this.isSliding = true;
      this.isCrouching = true;
      if (fromMobile) this.mobileSlideToggle = true;

      const boostSpeed = Math.max(horizSpeed, 20.5 * this.adminSuperSpeed);
      this.playerVelocity.x = this.slideDir.x * boostSpeed;
      this.playerVelocity.z = this.slideDir.z * boostSpeed;
      this.landingDip = Math.max(this.landingDip, 0.14);
      if (this.isPlayerGrounded) {
        this.particleSystem.spawnSlideSkid(this.playerPosition, this.slideDir, true);
      }
      soundManager.playSlide();
      this.forceHudUpdateNext = true;
    } else {
      this.isCrouching = true;
      if (fromMobile) this.mobileCrouchToggle = true;
      this.forceHudUpdateNext = true;
    }
  }

  // Player-Only Knee Slide Tackle Impact Detection (Never runs for AI)
  private performKneeSlideAttack() {
    if (!this.isSliding) return;

    // 1. Check alive AI rivals within front knee-tackle sweep
    for (const rival of this.rivals) {
      if (!rival.isAlive || this.slideHitTargetIds.has(rival.config.id)) continue;

      const dx = rival.position.x - this.playerPosition.x;
      const dy = rival.position.y - this.playerPosition.y;
      const dz = rival.position.z - this.playerPosition.z;
      const horizDist = Math.hypot(dx, dz);

      if (horizDist <= 2.65 && Math.abs(dy) <= 2.2) {
        this.slideHitTargetIds.add(rival.config.id);
        const tackleDmg = this.adminInstaKill ? 9999 : 45;
        const { isDead } = rival.takeDamage(tackleDmg);
        this.onChallengeEvent?.('slide_hits', 1);
        this.onChallengeEvent?.('damage_dealt', tackleDmg);

        // Launch struck rival with kinetic knee-tackle impulse
        _knockDir.copy(this.slideDir).normalize();
        _knockDir.y = 0.48;
        rival.velocity.addScaledVector(_knockDir, 15.5);

        _hitPoint.copy(rival.position).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.15);
        this.particleSystem.spawnHitSparks(_hitPoint, this.slideDir, true);
        this.particleSystem.spawnMagicBurst(_hitPoint, 0x06b6d4, 0xfbbf24, 14);
        const slideWepColor = parseHexColor(
          this.playerWeapons[this.activeWeaponIndex]?.def?.color || '#06b6d4',
          0x06b6d4
        );
        this.particleSystem.spawnWeaponImpactBurst(_hitPoint, this.slideDir, slideWepColor, 1.45, true, false);
        this.particleSystem.spawnDamageNumber(_hitPoint, tackleDmg, true);
        soundManager.playKneeImpact();
        soundManager.playHitDing(true);

        this.hitmarkerTimer = 0.25;
        this.lastHitCrit = true;
        this.applyHitCameraShake(_hitPoint, tackleDmg, true, 0.12);

        if (isDead) {
          soundManager.playElimination();
          this.playerScore++;
          this.playerStuds += 50;
          this.recordKill(this.playerName, rival.config.skin.name, 'katana', true);
          this.broadcastChat(this.playerName, `🦵 KNEE TACKLE KO on ${rival.config.skin.name}!`);

          if (this.gameMode === 'training') {
            setTimeout(() => {
              if (this.gameState === 'playing' && this.gameMode === 'training') {
                rival.isAlive = true;
                rival.health = 100;
                rival.shield = 50;
                const spawnZ = rival.config.id === 'dummy_static' ? 0 : 12;
                rival.position.set(rival.config.id === 'dummy_static' ? 0 : -4, 1, spawnZ);
                rival.character.root.position.copy(rival.position);
                rival.character.root.visible = true;
              }
            }, 1200);
          } else if (this.playerScore >= this.targetScore && this.gameMode !== 'sandbox') {
            this.handleVictory();
          }
        }
        this.forceHudUpdateNext = true;
      }
    }

    // 2. Knock down Shooting Range practice targets with knee tackle
    for (let i = 0; i < this.arena.targets.length; i++) {
      const target = this.arena.targets[i];
      const tid = `target_${i}`;
      if (target.isDown || this.slideHitTargetIds.has(tid)) continue;
      target.targetPlate.getWorldPosition(_v1);
      if (this.playerPosition.distanceTo(_v1) <= 2.8) {
        this.slideHitTargetIds.add(tid);
        target.hit(true);
        this.particleSystem.spawnHitSparks(_v1, this.slideDir, true);
        const slideWepColor = parseHexColor(
          this.playerWeapons[this.activeWeaponIndex]?.def?.color || '#06b6d4',
          0x06b6d4
        );
        this.particleSystem.spawnWeaponImpactBurst(_v1, this.slideDir, slideWepColor, 1.2, true, false);
        this.particleSystem.spawnDamageNumber(_v1, 100, true);
        soundManager.playKneeImpact();
        this.hitmarkerTimer = 0.22;
        this.lastHitCrit = true;
        this.applyHitCameraShake(_v1, 100, true, 0.08);
        this.trainingTargetsHit++;
        this.trainingHeadshots++;
        if (this.isDrillActive) {
          this.drillScore += 150;
          this.arena.highlightRandomTarget();
        }
      }
    }
  }

  // Weapon Inspect Showcase Animation [AltLeft / Middle Click / Button]
  public triggerInspect() {
    if (this.gameState !== 'playing' || this.isBuildMode) return;
    const curWep = this.playerWeapons[this.activeWeaponIndex];
    if (curWep?.isReloading) return;
    this.weaponInspectTimer = 1.6;
    soundManager.playInspect();
    this.forceHudUpdateNext = true;
  }

  public setFiring(firing: boolean) {
    this.isMouseDown = firing;
    if (firing && this.gameState === 'playing') {
      this.triggerFireOrBuild();
    }
  }

  public setAimingADS(aiming: boolean) {
    this.isRightMouseDown = aiming;
    this.isAimingADS = aiming;
  }

  public reload() {
    const curTime = this.clock.getElapsedTime();
    const weapon = this.playerWeapons[this.activeWeaponIndex];
    if (weapon && !weapon.isReloading && weapon.currentClip < weapon.def.magazineSize && weapon.currentReserve > 0) {
      if (weapon.startReload(curTime)) {
        this.weaponInspectTimer = 0;
        soundManager.playReload();
        this.forceHudUpdateNext = true;
      }
    }
  }

  public toggleBuildMode() {
    this.isBuildMode = !this.isBuildMode;
    this.buildingSystem.isGhostVisible = this.isBuildMode;
    if (this.fpsArmsGroup) {
      this.fpsArmsGroup.visible = !this.isBuildMode;
    }
    this.fpsWeaponMeshes.forEach((m, idx) => {
      m.visible = !this.isBuildMode && idx === this.activeWeaponIndex;
    });
    if (!this.isBuildMode) {
      this.switchWeapon(this.activeWeaponIndex);
    }
  }

  public selectBuildPiece(type: BuildPieceType) {
    this.activeBuildType = type;
    this.buildingSystem.updateGhostGeometry(type);
    this.isBuildMode = true;
    this.buildingSystem.isGhostVisible = true;
    if (this.fpsArmsGroup) {
      this.fpsArmsGroup.visible = false;
    }
    this.fpsWeaponMeshes.forEach((m) => {
      m.visible = false;
    });
  }

  public quickBuild(type: BuildPieceType) {
    this.selectBuildPiece(type);
  }

  private deflectIncomingProjectiles(range: number) {
    this.camera.getWorldDirection(_lookDir);
    let deflected = false;

    for (const r of this.activeRockets) {
      if (r.shooter === 'player') continue;
      if (r.mesh.position.distanceTo(this.playerPosition) <= range) {
        r.shooter = 'player';
        r.dir.copy(_lookDir).normalize();
        r.speed *= 1.35;
        r.life = 3.0;
        deflected = true;
      }
    }

    for (const s of this.activeElementalShots) {
      if (s.shooter === 'player') continue;
      if (s.mesh.position.distanceTo(this.playerPosition) <= range) {
        s.shooter = 'player';
        s.dir.copy(_lookDir).normalize();
        s.speed *= 1.3;
        s.life = 2.8;
        deflected = true;
      }
    }

    if (deflected) {
      soundManager.playWallKick();
      _v1.copy(this.camera.position).addScaledVector(_lookDir, 1.5);
      this.particleSystem.spawnHitSparks(_v1, _lookDir, true);
      this.broadcastChat(this.playerName, '⚔️ Cyber Katana DEFLECT!', 'chat', 'player');
    }
  }

  public triggerFireOrBuild() {
    const curTime = this.clock.getElapsedTime();

    if (this.isBuildMode) {
      // Place current build piece
      const cost = BUILD_COSTS[this.activeBuildType];
      if (this.playerStuds >= cost || this.gameMode === 'sandbox' || this.adminInfiniteStuds) {
        const lookDir = new THREE.Vector3();
        this.camera.getWorldDirection(lookDir);
        const snap = this.buildingSystem.calculateSnapPlacement(this.playerPosition, lookDir);
        const placed = this.buildingSystem.placePiece(
          this.activeBuildType,
          snap.position,
          snap.rotationY,
          'player'
        );
        if (placed) {
          if (this.gameMode !== 'sandbox' && !this.adminInfiniteStuds) {
            this.playerStuds -= cost;
          }
          this.triggerTaskProgress('build_piece', 1);
          this.onChallengeEvent?.('build_structures', 1);
          if (this.activeBuildType === 'wall') {
            this.onChallengeEvent?.('build_walls', 1);
          }
        }
      }
      return;
    }

    // Weapon Shoot
    const weapon = this.playerWeapons[this.activeWeaponIndex];
    if (weapon.def.adminOnly && !this.isAdminOrOwner) {
      soundManager.playError();
      this.switchWeapon(0);
      return;
    }
    if (this.gameMode === 'training' || this.adminInfiniteAmmo || weapon.def.id === 'godweapon') {
      weapon.currentClip = weapon.def.magazineSize;
      weapon.currentReserve = 9999;
      weapon.isReloading = false;
    } else if (!weapon.canShoot(curTime)) {
      if (weapon.currentClip <= 0 && !weapon.isReloading) {
        weapon.startReload(curTime);
        soundManager.playReload();
      }
      return;
    }

    this.weaponInspectTimer = 0;
    weapon.recordShot(curTime);
    this.trainingTotalShots++;
    if (this.gameMode === 'training' || this.adminInfiniteAmmo || weapon.def.id === 'godweapon') {
      weapon.currentClip = weapon.def.magazineSize;
    }
    if (weapon.def.id === 'godweapon') {
      this.triggerGodslayerBlastShake();
    } else {
      this.trauma = Math.min(1.0, this.trauma + weapon.def.recoilImpulse);
    }
    this.playerCharacter.triggerRecoil();

    // 3D Muzzle Flash at active barrel tip in FPS viewmodel
    if (weapon.def.id !== 'katana' && this.cameraMode === 'fps' && this.fpsMuzzleFlash) {
      const [mx, my, mz] = weapon.def.muzzleOffset;
      this.fpsMuzzleFlash.position.set(0.34 - mx * 0.58, -0.28 + my * 0.58, -0.55 - mz * 0.58);
      this.fpsMuzzleFlash.rotation.z = Math.random() * Math.PI * 2;
      const flashScale = weapon.def.id === 'shotgun' || weapon.def.id === 'rocket' ? 1.35 : 0.9;
      this.fpsMuzzleFlash.scale.setScalar(flashScale);
      (this.fpsMuzzleFlash.material as THREE.MeshBasicMaterial).color.set(weapon.def.color);
      this.fpsMuzzleFlash.visible = true;
      this.muzzleFlashTimer = 0.055;
    }

    // Audio & Visual Recoil
    if (weapon.def.id === 'rifle') soundManager.playRifleShoot();
    else if (weapon.def.id === 'shotgun') soundManager.playShotgunShoot();
    else if (weapon.def.id === 'sniper') soundManager.playSniperShoot();
    else if (weapon.def.id === 'rocket') soundManager.playRocketShoot();
    else if (weapon.def.id === 'staff') soundManager.playMagicStaffShoot();
    else if (weapon.def.id === 'grimoire') soundManager.playGrimoireCast();
    else if (weapon.def.id === 'antifriction') soundManager.playAntiFrictionBlast();
    else if (weapon.def.id === 'artifact') soundManager.playArtifactLaser();
    else if (weapon.def.id === 'godweapon') soundManager.playGodWeaponShoot();
    else if (weapon.def.id === 'katana') {
      soundManager.playMeleeSwing();
      this.playerCharacter.triggerMeleeSwing();
      this.deflectIncomingProjectiles(5.5);
      // Dash forward with katana lunge + energy slash arc wave!
      const forward = _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
      this.playerVelocity.addScaledVector(forward, 13 * this.adminSuperSpeed);
      _v1.copy(this.playerPosition).addScaledVector(forward, 2.2);
      this.particleSystem.spawnSlashArcs(
        _v1,
        this.finalFormTimer > 0 ? 8 : 5,
        this.activeFinalFormVariant === 'sukuna' ? 0xef4444 : 0x06b6d4
      );
    }

    // Raycast or Projectile
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    const origin = this.camera.position.clone();

    const isSlideShot = this.isSliding;
    let spreadMult = 1.0;
    if (this.isAimingADS) spreadMult *= weapon.def.adsSpreadMultiplier;
    if (this.isCrouching || this.isSliding) spreadMult *= 0.65;
    if (!this.isPlayerGrounded) spreadMult *= 1.45;
    const effectiveSpread = weapon.def.spread * spreadMult;
    const slideDmgMult = isSlideShot ? 1.3 : 1.0;

    if (weapon.def.projectileSpeed > 0) {
      // Flying Projectile (Havoc Rocket or Zero-Friction Repulsor Orb)
      const projKind = weapon.def.id === 'antifriction' ? 'antifriction' : 'rocket';
      this.fireRocket(origin, camDir, 'player', projKind, slideDmgMult);
    } else {
      // Hitscan / Scatter Pellets / Arcane Runes / Artifact Beam
      for (let p = 0; p < weapon.def.pelletCount; p++) {
        let spreadDir = camDir.clone();
        if (effectiveSpread > 0) {
          spreadDir.add(
            new THREE.Vector3(
              (Math.random() - 0.5) * effectiveSpread,
              (Math.random() - 0.5) * effectiveSpread,
              (Math.random() - 0.5) * effectiveSpread
            )
          ).normalize();
        }
        this.performHitscanShot(origin, spreadDir, weapon.def, isSlideShot);
      }
    }
  }

  private performHitscanShot(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    def: typeof WEAPON_CONFIGS['rifle'],
    isSlideShot: boolean = false
  ) {
    const raycaster = new THREE.Raycaster(origin, dir, 0.1, def.range);
    const pelletWeight = 1 / Math.sqrt(Math.max(1, def.pelletCount));
    const weaponColorHex = parseHexColor(def.color);
    let closestDist = def.range;
    let hitPoint = origin.clone().addScaledVector(dir, def.range);
    let hitNormal = new THREE.Vector3(0, 1, 0);
    let didHit = false;

    // 1. Check against Practice Targets in Shooting Range
    if (this.arena.targets.length > 0) {
      for (const target of this.arena.targets) {
        if (target.isDown) continue;
        const hit = raycaster.ray.intersectBox(target.colliderBox, new THREE.Vector3());
        if (hit && hit.distanceTo(origin) < closestDist) {
          closestDist = hit.distanceTo(origin);
          hitPoint = hit.clone();
          hitNormal = new THREE.Vector3(0, 0, 1);
          didHit = true;

          const targetWorldPos = new THREE.Vector3();
          target.targetPlate.getWorldPosition(targetWorldPos);
          const distFromCenter = hitPoint.distanceTo(targetWorldPos);
          const isCrit = distFromCenter < 0.42 || isSlideShot;

          let dmg = Math.round((distFromCenter < 0.42 ? 100 : 50) * (isSlideShot ? 1.3 : 1.0));
          if (target.isGoldenBonus) dmg = Math.round(dmg * 1.5);

          target.hit(isCrit);
          this.particleSystem.spawnHitSparks(hitPoint, hitNormal, true);
          this.particleSystem.spawnWeaponImpactBurst(
            hitPoint,
            hitNormal,
            weaponColorHex,
            this.getWeaponImpactIntensity(dmg, def.id, isCrit, def.pelletCount),
            isCrit,
            def.id === 'godweapon'
          );
          this.particleSystem.spawnDamageNumber(hitPoint, dmg, isCrit);
          soundManager.playHitDing(isCrit);
          this.hitmarkerTimer = 0.22;
          this.lastHitCrit = isCrit;
          this.applyHitCameraShake(hitPoint, dmg, isCrit, 0, pelletWeight);

          this.trainingTargetsHit++;
          if (isCrit) this.trainingHeadshots++;
          if (this.isDrillActive) {
            this.drillScore += target.isGoldenBonus ? 200 : isCrit ? 150 : 80;
            this.arena.highlightRandomTarget();
          }
        }
      }
    }

    // 2. Check against Rivals
    for (const rival of this.rivals) {
      if (!rival.isAlive) continue;

      const botBox = new THREE.Box3().setFromObject(rival.character.root);
      const hit = raycaster.ray.intersectBox(botBox, new THREE.Vector3());

      if (hit && hit.distanceTo(origin) < closestDist) {
        closestDist = hit.distanceTo(origin);
        hitPoint = hit.clone();
        hitNormal = hitPoint.clone().sub(rival.position).normalize();
        didHit = true;

        // Check Headshot (Realistic head height: > 2.5) + Empowered Slide Shot Bonus (+30%)
        const isHeadshot = hitPoint.y >= rival.position.y + 2.5;
        const isCritHit = isHeadshot || isSlideShot;
        const totalDmg = this.adminInstaKill
          ? 9999
          : Math.round(def.damage * (isHeadshot ? def.headshotMultiplier : 1.0) * (isSlideShot ? 1.3 : 1.0));

        const { isDead } = rival.takeDamage(totalDmg);
        this.onChallengeEvent?.('damage_dealt', totalDmg);
        if (isSlideShot) {
          this.onChallengeEvent?.('slide_hits', 1);
        }
        this.particleSystem.spawnHitSparks(hitPoint, hitNormal, true);
        this.particleSystem.spawnWeaponImpactBurst(
          hitPoint,
          hitNormal,
          weaponColorHex,
          this.getWeaponImpactIntensity(totalDmg, def.id, isCritHit, def.pelletCount),
          isCritHit,
          def.id === 'godweapon'
        );
        if (isSlideShot) {
          this.particleSystem.spawnMagicBurst(hitPoint, 0xfbbf24, 0x06b6d4, 10);
        }
        this.particleSystem.spawnDamageNumber(hitPoint, totalDmg, isCritHit);

        soundManager.playHitDing(isCritHit);
        this.hitmarkerTimer = 0.22;
        this.lastHitCrit = isCritHit;
        this.applyHitCameraShake(
          hitPoint,
          totalDmg,
          isCritHit,
          def.id === 'godweapon' ? 0.2 : 0,
          pelletWeight
        );
        if (isHeadshot) {
          this.triggerTaskProgress('headshot', 1);
          this.onChallengeEvent?.('headshots', 1);
        }

        if (this.gameMode === 'training') {
          this.trainingTargetsHit++;
          if (isHeadshot) this.trainingHeadshots++;
          if (this.isDrillActive) {
            this.drillScore += isHeadshot ? 120 : 60;
          }
        }

        if (def.id === 'grimoire') {
          // Mythic Spell Grimoire steals +5 Shield on rival hit!
          this.playerShield = Math.min(this.playerMaxShield, this.playerShield + 5);
          this.particleSystem.spawnMagicBurst(hitPoint, 0xa855f7, 0xfbbf24, 14);
        } else if (def.id === 'staff') {
          this.particleSystem.spawnMagicBurst(hitPoint, 0xd946ef, 0xfacc15, 20);
        } else if (def.id === 'godweapon') {
          // Celestial Godslayer heals +15 HP & Shield and blasts divine shockwave!
          this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 15);
          this.playerShield = Math.min(this.playerMaxShield, this.playerShield + 15);
          this.particleSystem.spawnMagicBurst(hitPoint, 0xfbbf24, 0x38bdf8, 28);
        }

        if (isDead) {
          soundManager.playElimination();
          this.playerScore++;
          this.playerStuds += 50; // Bonus studs for kill
          this.recordKill(this.playerName, rival.config.skin.name, def.id, isHeadshot);

          if (this.gameMode === 'training') {
            // Auto-respawn dummy bot in training mode
            setTimeout(() => {
              if (this.gameState === 'playing' && this.gameMode === 'training') {
                rival.isAlive = true;
                rival.health = 100;
                rival.shield = 50;
                const spawnZ = rival.config.id === 'dummy_static' ? 0 : 12;
                rival.position.set(rival.config.id === 'dummy_static' ? 0 : -4, 1, spawnZ);
                rival.character.root.position.copy(rival.position);
                rival.character.root.visible = true;
              }
            }, 1200);
          } else {
            const quote =
              rival.config.chatQuotes.eliminated[
                Math.floor(Math.random() * rival.config.chatQuotes.eliminated.length)
              ];
            this.broadcastChat(rival.config.skin.name, quote);

            if (this.playerScore >= this.targetScore && this.gameMode !== 'sandbox') {
              this.handleVictory();
            }
          }
        }
      }
    }

    // 3. Check against Built Structures (wood walls, ramps, floors)
    this.buildingSystem.pieces.forEach((piece) => {
      const hit = raycaster.ray.intersectBox(piece.colliderBox, new THREE.Vector3());
      if (hit && hit.distanceTo(origin) < closestDist) {
        closestDist = hit.distanceTo(origin);
        hitPoint = hit.clone();
        didHit = true;

        // Melee Katana, Arcane Staff, and Celestial Godslayer deal massive structure damage
        const dmg =
          def.id === 'godweapon'
            ? 9999
            : def.id === 'katana'
            ? def.damage * 2.5
            : def.id === 'staff'
            ? def.damage * 1.6
            : def.damage;
        const wasDestroyed = this.buildingSystem.damagePiece(piece.id, dmg);
        this.particleSystem.spawnHitSparks(hitPoint, THREE.Object3D.DEFAULT_UP, false);
        this.particleSystem.spawnWeaponImpactBurst(
          hitPoint,
          THREE.Object3D.DEFAULT_UP,
          weaponColorHex,
          this.getWeaponImpactIntensity(dmg, def.id, false, def.pelletCount) * 0.72,
          false,
          def.id === 'godweapon'
        );
        this.applyHitCameraShake(hitPoint, dmg, false, 0, pelletWeight * 0.45);

        if (wasDestroyed) {
          this.particleSystem.spawnWoodBreakDebris(hitPoint);
        }
      }
    });

    // 3b. Arcane Starlight Staff & Celestial Godslayer Bonus Shockwave Splash
    if ((def.id === 'staff' || def.id === 'godweapon') && didHit) {
      const isGod = def.id === 'godweapon';
      this.particleSystem.spawnMagicBurst(
        hitPoint,
        isGod ? 0xfbbf24 : 0xd946ef,
        isGod ? 0x38bdf8 : 0xfacc15,
        isGod ? 30 : 22
      );
      const splashRadius = isGod ? 8.5 : 5.5;
      this.rivals.forEach((r) => {
        if (!r.isAlive) return;
        const distToBlast = r.position.distanceTo(hitPoint);
        if (distToBlast > 1.8 && distToBlast < splashRadius) {
          const splashDmg = isGod
            ? 350
            : Math.round((1 - distToBlast / splashRadius) * 26);
          if (splashDmg > 0) {
            const { isDead } = r.takeDamage(splashDmg);
            this.onChallengeEvent?.('damage_dealt', splashDmg);
            _v2.copy(r.position).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);
            this.particleSystem.spawnWeaponImpactBurst(
              _v2,
              THREE.Object3D.DEFAULT_UP,
              weaponColorHex,
              isGod ? 2.4 : 1.3,
              isGod,
              true
            );
            this.particleSystem.spawnDamageNumber(r.position, splashDmg, isGod);
            this.applyHitCameraShake(r.position, splashDmg, isGod, isGod ? 0.18 : 0.06, 0.65);
            if (isDead) {
              soundManager.playElimination();
              this.playerScore++;
              this.playerStuds += 50;
              this.recordKill(this.playerName, r.config.skin.name, def.id, isGod);
              if (this.playerScore >= this.targetScore && this.gameMode !== 'sandbox') {
                this.handleVictory();
              }
            }
          }
        }
      });
    }

    // 4. Spawn bullet / magic / artifact / divine tracer
    const muzzlePos = origin.clone().add(new THREE.Vector3(0.2, -0.2, 0.4));
    const tracerColor =
      def.id === 'sniper'
        ? 0xc084fc
        : def.id === 'staff'
        ? 0xe879f9
        : def.id === 'grimoire'
        ? 0xa855f7
        : def.id === 'artifact'
        ? 0x34d399
        : def.id === 'godweapon'
        ? 0xfef08a
        : 0xfacc15;
    this.particleSystem.spawnTracer(muzzlePos, hitPoint, tracerColor);
  }

  private fireRocket(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    shooter: string,
    kind: 'rocket' | 'antifriction' = 'rocket',
    damageMult: number = 1.0
  ) {
    const isAntiFriction = kind === 'antifriction';
    const rocketMesh = new THREE.Mesh(
      isAntiFriction
        ? new THREE.SphereGeometry(0.28, 16, 16)
        : new THREE.CylinderGeometry(0.12, 0.12, 0.6, 12),
      new THREE.MeshBasicMaterial({ color: isAntiFriction ? 0x22d3ee : 0xf97316 })
    );
    if (!isAntiFriction) {
      rocketMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    }
    rocketMesh.position.copy(origin);
    this.scene.add(rocketMesh);

    this.activeRockets.push({
      mesh: rocketMesh,
      dir: dir.clone().normalize(),
      life: 3.0,
      speed: isAntiFriction ? 62 : 55,
      shooter,
      kind,
      damageMult,
    });
  }

  private updateRockets(dt: number) {
    for (let i = this.activeRockets.length - 1; i >= 0; i--) {
      const rocket = this.activeRockets[i];
      rocket.life -= dt;
      rocket.mesh.position.addScaledVector(rocket.dir, rocket.speed * dt);

      const hitPos = rocket.mesh.position;
      let exploded = false;

      if (hitPos.y <= 0.2) {
        exploded = true;
      }

      if (!exploded) {
        for (const r of this.rivals) {
          if (r.isAlive && r.position.distanceTo(hitPos) < 2.5) {
            exploded = true;
            break;
          }
        }
      }

      if (!exploded) {
        for (const p of this.buildingSystem.pieces.values()) {
          if (p.colliderBox.containsPoint(hitPos)) {
            exploded = true;
            break;
          }
        }
      }

      if (!exploded) {
        for (const target of this.arena.targets) {
          if (!target.isDown && target.colliderBox.containsPoint(hitPos)) {
            exploded = true;
            target.hit(true);
            this.trainingTargetsHit++;
            this.trainingHeadshots++;
            if (this.isDrillActive) {
              this.drillScore += 150;
              this.arena.highlightRandomTarget();
            }
            break;
          }
        }
      }

      if (exploded || rocket.life <= 0) {
        const detonatePos = hitPos.clone();
        this.scene.remove(rocket.mesh);
        rocket.mesh.geometry.dispose();
        (rocket.mesh.material as THREE.Material).dispose();
        this.activeRockets.splice(i, 1);

        this.detonateRocket(detonatePos, rocket.shooter, rocket.kind || 'rocket', rocket.damageMult || 1.0);
      }
    }
  }

  private detonateRocket(
    hitPos: THREE.Vector3,
    shooter: string,
    kind: 'rocket' | 'antifriction' = 'rocket',
    damageMult: number = 1.0
  ) {
    const isAntiFriction = kind === 'antifriction';
    const rocketWepColor = parseHexColor(
      isAntiFriction ? WEAPON_CONFIGS.antifriction.color : WEAPON_CONFIGS.rocket.color,
      isAntiFriction ? 0x22d3ee : 0xf97316
    );
    if (isAntiFriction) {
      soundManager.playAntiFrictionExplode();
      this.particleSystem.spawnMagicBurst(hitPos, 0x22d3ee, 0xe0f2fe, 32);
    } else {
      soundManager.playExplosion();
      this.particleSystem.spawnExplosion(hitPos);
    }
    if (shooter === 'player') {
      this.particleSystem.spawnWeaponImpactBurst(
        hitPos,
        THREE.Object3D.DEFAULT_UP,
        rocketWepColor,
        isAntiFriction ? 2.15 : 2.5,
        damageMult > 1.05,
        true
      );
    }

    const blastRadius = isAntiFriction ? 10 : 8;
    const maxDmg = Math.round((isAntiFriction ? 65 : 90) * damageMult);
    const knockPower = isAntiFriction ? 38 : 22;

    // AOE Damage & Knockback to Rivals
    let maxPlayerBlastDmg = 0;
    let hadRivalBlastHit = false;
    this.rivals.forEach((r) => {
      if (!r.isAlive) return;
      const d = r.position.distanceTo(hitPos);
      if (d < blastRadius) {
        const blastDmg = Math.round((1 - d / blastRadius) * maxDmg);
        const { isDead } = r.takeDamage(blastDmg);
        if (shooter === 'player' && blastDmg > 0) {
          hadRivalBlastHit = true;
          maxPlayerBlastDmg = Math.max(maxPlayerBlastDmg, blastDmg);
          this.onChallengeEvent?.('damage_dealt', blastDmg);
          if (damageMult > 1.05) {
            this.onChallengeEvent?.('slide_hits', 1);
          }
          _v2.copy(r.position).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);
          this.particleSystem.spawnWeaponImpactBurst(
            _v2,
            THREE.Object3D.DEFAULT_UP,
            rocketWepColor,
            this.getWeaponImpactIntensity(blastDmg, isAntiFriction ? 'antifriction' : 'rocket', damageMult > 1.05),
            damageMult > 1.05,
            true
          );
        }
        this.particleSystem.spawnDamageNumber(r.position, blastDmg, damageMult > 1.05);

        const knockDir = _knockDir.copy(r.position).sub(hitPos).normalize();
        knockDir.y = isAntiFriction ? 1.05 : 0.8;
        r.velocity.addScaledVector(knockDir, (1 - d / blastRadius) * knockPower);

        if (isDead) {
          soundManager.playElimination();
          this.playerScore++;
          this.recordKill(
            this.playerName,
            r.config.skin.name,
            isAntiFriction ? 'antifriction' : 'rocket',
            false
          );
          if (this.playerScore >= this.targetScore && this.gameMode !== 'sandbox') {
            this.handleVictory();
          }
        }
      }
    });

    // AOE Impulse / Damage to player if close
    const playerDist = this.playerPosition.distanceTo(hitPos);
    if (playerDist < (isAntiFriction ? 9 : 7)) {
      if (!isAntiFriction) {
        const selfDmg = Math.round((1 - playerDist / 7) * 45);
        this.damagePlayer(selfDmg);
      }
      // Anti-friction repulsor launches player cleanly with zero self-damage!
      const knockDir = _knockDir.copy(this.playerPosition).sub(hitPos).normalize();
      knockDir.y = isAntiFriction ? 0.95 : 0.7;
      this.playerVelocity.addScaledVector(knockDir, isAntiFriction ? 22 : 18);
    }

    // Obliterate structures in radius
    let hadStructHit = false;
    this.buildingSystem.pieces.forEach((p) => {
      if (p.position.distanceTo(hitPos) < (isAntiFriction ? 8.5 : 7)) {
        hadStructHit = true;
        this.buildingSystem.damagePiece(p.id, 250);
        this.particleSystem.spawnWoodBreakDebris(p.position);
      }
    });

    if (shooter === 'player' && (hadRivalBlastHit || hadStructHit)) {
      this.applyHitCameraShake(
        hitPos,
        Math.max(maxPlayerBlastDmg, hadStructHit ? 55 : 0),
        damageMult > 1.05,
        0.16
      );
    }
  }

  // Elemental / Jujutsu Power Projectile Fire
  public fireElementalShot(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    element: ElementType,
    shooter: string,
    variant?: JujutsuShotVariant
  ) {
    let color = 0xf97316;
    let size = 0.4;
    if (variant === 'gojo_blue') {
      color = 0x0ea5e9;
      size = 0.75;
    } else if (variant === 'gojo_red') {
      color = 0xef4444;
      size = 0.65;
    } else if (variant === 'sukuna_dismantle') {
      color = 0xf43f5e;
      size = 0.45;
    } else if (variant === 'sukuna_fuga') {
      color = 0xf97316;
      size = 0.85;
    } else if (element === 'ice') {
      color = 0x38bdf8;
      size = 0.35;
    } else if (element === 'lightning') {
      color = 0xfacc15;
      size = 0.3;
    } else if (element === 'wind') {
      color = 0x10b981;
      size = 0.45;
    } else if (element === 'earth') {
      color = 0x84cc16;
      size = 0.5;
    } else if (element === 'shadow') {
      color = 0xa855f7;
      size = 0.55;
    } else if (element === 'light') {
      color = 0xfbbf24;
      size = 0.45;
    } else if (element === 'plasma') {
      color = 0xec4899;
      size = 0.45;
    } else if (element === 'gojo') {
      color = 0x9333ea; // 200% Hollow Purple orb
      size = 0.9;
    } else if (element === 'sukuna') {
      color = 0xdc2626; // Dismantle & Divine Flame Fuga orb
      size = 0.55;
    }

    const geo =
      variant === 'sukuna_dismantle'
        ? new THREE.TorusGeometry(0.95, 0.08, 6, 16, Math.PI * 1.15)
        : element === 'ice'
        ? new THREE.ConeGeometry(0.25, 0.9, 6)
        : element === 'earth'
        ? new THREE.DodecahedronGeometry(0.45)
        : new THREE.SphereGeometry(size, 12, 12);

    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    if (element === 'gojo' && !variant) {
      // Glowing cyan halo ring around Hollow Purple core
      const haloGeo = new THREE.TorusGeometry(1.05, 0.09, 6, 20);
      const haloMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      mesh.add(halo);
    } else if (variant === 'gojo_red') {
      const coreGeo = new THREE.SphereGeometry(0.28, 8, 8);
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      mesh.add(new THREE.Mesh(coreGeo, coreMat));
    } else if (variant === 'sukuna_fuga') {
      const auraGeo = new THREE.TorusGeometry(1.0, 0.1, 6, 18);
      const auraMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      mesh.add(new THREE.Mesh(auraGeo, auraMat));
    }
    mesh.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, dir);
    mesh.position.copy(origin);
    this.scene.add(mesh);

    const speed =
      variant === 'sukuna_dismantle'
        ? 82
        : variant === 'gojo_red'
        ? 72
        : variant === 'gojo_blue'
        ? 56
        : variant === 'sukuna_fuga'
        ? 64
        : element === 'gojo'
        ? 62
        : element === 'sukuna'
        ? 66
        : element === 'wind'
        ? 65
        : element === 'ice'
        ? 58
        : 50;

    const masteryMult = shooter === 'player' ? this.getPlayerPowerDamageMultiplier() : 1.0;
    const baseShotDmg =
      variant === 'gojo_blue'
        ? 120
        : variant === 'gojo_red'
        ? 150
        : variant === 'sukuna_dismantle'
        ? 120
        : variant === 'sukuna_fuga'
        ? 280
        : (ELEMENTAL_POWERS[element] || ELEMENTAL_POWERS.earth).damage;
    const shotDmg = Math.round(baseShotDmg * masteryMult);

    this.activeElementalShots.push({
      mesh,
      dir: dir.clone().normalize(),
      life: 2.8,
      speed,
      element,
      shooter,
      damage: shotDmg,
      variant,
    });
  }

  private updateElementalShots(dt: number) {
    for (let i = this.activeElementalShots.length - 1; i >= 0; i--) {
      const shot = this.activeElementalShots[i];
      shot.life -= dt;
      shot.mesh.position.addScaledVector(shot.dir, shot.speed * dt);
      if (shot.element === 'gojo' || shot.variant === 'sukuna_fuga') {
        shot.mesh.rotation.z += dt * 10;
      }

      const hitPos = shot.mesh.position;
      let exploded = false;

      // Ground impact
      if (hitPos.y <= 0.2) {
        exploded = true;
      }

      // Check collision with Rivals (if shooter is player)
      if (!exploded && shot.shooter === 'player') {
        for (const r of this.rivals) {
          if (r.isAlive && r.position.distanceTo(hitPos) < (shot.element === 'gojo' ? 3.4 : 2.8)) {
            exploded = true;
            break;
          }
        }
      }

      // Check collision with Player (if shooter is bot)
      if (!exploded && shot.shooter !== 'player') {
        if (this.playerPosition.distanceTo(hitPos) < 2.2) {
          exploded = true;
        }
      }

      // Check collision with structures
      if (!exploded) {
        for (const p of this.buildingSystem.pieces.values()) {
          if (p.colliderBox.containsPoint(hitPos)) {
            exploded = true;
            break;
          }
        }
      }

      // Check collision with targets
      if (!exploded) {
        for (const target of this.arena.targets) {
          if (!target.isDown && target.colliderBox.containsPoint(hitPos)) {
            exploded = true;
            target.hit(true);
            this.trainingTargetsHit++;
            break;
          }
        }
      }

      if (exploded || shot.life <= 0) {
        const detonatePos = hitPos.clone();
        this.scene.remove(shot.mesh);
        shot.mesh.traverse((obj) => {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (m.material) {
            if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
            else m.material.dispose();
          }
        });
        this.activeElementalShots.splice(i, 1);

        this.detonateElementalShot(detonatePos, shot.element, shot.shooter, shot.variant);
      }
    }
  }

  private detonateElementalShot(
    hitPos: THREE.Vector3,
    element: ElementType,
    shooter: string,
    variant?: JujutsuShotVariant
  ) {
    if (variant === 'gojo_blue') {
      this.particleSystem.spawnMagicBurst(hitPos, 0x0ea5e9, 0xe0f2fe, 36);
      soundManager.playHollowPurple();
    } else if (variant === 'gojo_red') {
      this.particleSystem.spawnMagicBurst(hitPos, 0xef4444, 0xfecaca, 38);
      soundManager.playExplosion();
    } else if (variant === 'sukuna_dismantle') {
      this.particleSystem.spawnSlashArcs(hitPos, 12, 0xf43f5e);
      soundManager.playSukunaCleave();
    } else if (variant === 'sukuna_fuga') {
      this.particleSystem.spawnElementalExplosion(hitPos, 'fire');
      this.particleSystem.spawnMagicBurst(hitPos, 0xf97316, 0xfef08a, 42);
      soundManager.playFireballExplode();
    } else {
      this.particleSystem.spawnElementalExplosion(hitPos, element);
      const elemDefSafe = ELEMENTAL_POWERS[element] || ELEMENTAL_POWERS.earth;
      const defColor = parseInt(elemDefSafe.color.replace('#', ''), 16) || 0x38bdf8;
      this.particleSystem.spawnMagicBurst(hitPos, defColor, 0xffffff, 26);

      if (element === 'fire') {
        soundManager.playFireballExplode();
      } else if (element === 'ice') {
        soundManager.playIceFreeze();
      } else if (element === 'lightning') {
        soundManager.playThunderStrike();
      } else if (element === 'wind') {
        soundManager.playWindTornado();
      } else if (element === 'earth') {
        soundManager.playEarthShatter();
      } else if (element === 'gojo') {
        soundManager.playHollowPurple();
      } else if (element === 'sukuna') {
        soundManager.playSukunaCleave();
        this.particleSystem.spawnSlashArcs(hitPos, 10, 0xef4444);
      } else if (element === 'shadow') {
        soundManager.playShadowVoidExplode();
      } else if (element === 'light') {
        soundManager.playSolarBeamCast();
      } else if (element === 'plasma') {
        soundManager.playPlasmaNovaExplode();
      }
    }

    const elemDef = ELEMENTAL_POWERS[element] || ELEMENTAL_POWERS.earth;
    const elemBurstColor =
      variant === 'gojo_blue'
        ? 0x0ea5e9
        : variant === 'gojo_red'
        ? 0xef4444
        : variant === 'sukuna_dismantle'
        ? 0xf43f5e
        : variant === 'sukuna_fuga'
        ? 0xf97316
        : parseHexColor(elemDef.color, 0x38bdf8);
    const blastRadius =
      variant === 'gojo_blue'
        ? 19
        : variant === 'gojo_red'
        ? 16
        : variant === 'sukuna_dismantle'
        ? 12
        : variant === 'sukuna_fuga'
        ? 19
        : elemDef.blastRadius;
    const masteryMult = shooter === 'player' ? this.getPlayerPowerDamageMultiplier() : 1.0;
    const rawDamage =
      variant === 'gojo_blue'
        ? 120
        : variant === 'gojo_red'
        ? 150
        : variant === 'sukuna_dismantle'
        ? 120
        : variant === 'sukuna_fuga'
        ? 280
        : elemDef.damage;
    const baseDamage = Math.round(rawDamage * masteryMult);

    if (shooter === 'player') {
      this.particleSystem.spawnWeaponImpactBurst(
        hitPos,
        THREE.Object3D.DEFAULT_UP,
        elemBurstColor,
        Math.min(2.8, 1.3 + baseDamage / 160),
        element === 'gojo' || element === 'sukuna',
        true
      );
    }

    // Damage & status to rivals (when cast by player, or hitting other rivals)
    let maxPlayerElemDmg = 0;
    let hadElemRivalHit = false;
    this.rivals.forEach((r) => {
      if (!r.isAlive) return;
      if (shooter !== 'player' && r.config.skin.name === shooter) return;
      const d = r.position.distanceTo(hitPos);
      if (d < blastRadius) {
        const minSplash = Math.round(baseDamage * 0.42);
        const blastDmg = Math.max(minSplash, Math.round((1 - d / (blastRadius * 1.15)) * baseDamage));
        const { isDead } = r.takeDamage(blastDmg);
        if (shooter === 'player' && blastDmg > 0) {
          hadElemRivalHit = true;
          maxPlayerElemDmg = Math.max(maxPlayerElemDmg, blastDmg);
          this.onChallengeEvent?.('damage_dealt', blastDmg);
          _v2.copy(r.position).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);
          this.particleSystem.spawnWeaponImpactBurst(
            _v2,
            THREE.Object3D.DEFAULT_UP,
            elemBurstColor,
            Math.min(2.4, 0.9 + blastDmg / 110),
            element === 'gojo' || element === 'sukuna' || blastDmg >= 120,
            false
          );
        }
        this.particleSystem.spawnDamageNumber(r.position, blastDmg, element === 'gojo' || element === 'sukuna' || blastDmg >= 120);

        // Elemental / Jujutsu status effects
        if (variant === 'gojo_blue') {
          // Lapse Blue: intense suction pull to core!
          const pull = _knockDir.copy(hitPos).sub(r.position).normalize();
          pull.y = 0.6;
          r.velocity.addScaledVector(pull, 32);
        } else if (variant === 'gojo_red') {
          // Reversal Red: explosive outward shockwave knockback!
          const push = _knockDir.copy(r.position).sub(hitPos).normalize();
          push.y = 0.8;
          r.velocity.addScaledVector(push, 38);
        } else if (variant === 'sukuna_dismantle') {
          this.particleSystem.spawnSlashArcs(r.position, 6, 0xef4444);
          if (shooter === 'player') {
            this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 8);
          }
        } else if (variant === 'sukuna_fuga') {
          r.burnTimer = 4.5;
          if (shooter === 'player') {
            this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 18);
          }
        } else if (element === 'fire') {
          r.burnTimer = 4.0;
          if (shooter === 'player') {
            this.triggerTaskProgress('fire_damage', blastDmg);
          }
        } else if (element === 'ice') {
          r.isFrozen = true;
          r.freezeTimer = 3.5;
          this.particleSystem.spawnIceBlock(r.position, 3.5);
          if (shooter === 'player') {
            this.triggerTaskProgress('ice_freeze', 1);
          }
        } else if (element === 'wind') {
          r.velocity.y = 26;
          if (shooter === 'player') {
            this.triggerTaskProgress('wind_tornado', 1);
          }
        } else if (element === 'earth') {
          const knock = _knockDir.copy(r.position).sub(hitPos).normalize();
          knock.y = 0.7;
          r.velocity.addScaledVector(knock, 24);
          if (shooter === 'player') {
            this.triggerTaskProgress('earth_spikes', 1);
          }
        } else if (element === 'gojo') {
          // Hollow Purple vacuum pull + disorienting knockback
          const pull = _knockDir.copy(hitPos).sub(r.position).normalize();
          pull.y = 0.5;
          r.velocity.addScaledVector(pull, 26);
        } else if (element === 'sukuna') {
          r.burnTimer = 4.5; // Divine Flame Fuga cursed burn
          this.particleSystem.spawnSlashArcs(r.position, 6, 0xdc2626);
          if (shooter === 'player') {
            this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 15);
          }
        } else if (element === 'shadow') {
          const pull = _knockDir.copy(hitPos).sub(r.position).normalize();
          r.velocity.addScaledVector(pull, 24);
          if (shooter === 'player') {
            this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 25);
          }
        }

        if (isDead && shooter === 'player') {
          soundManager.playElimination();
          this.playerScore++;
          this.recordKill(this.playerName, r.config.skin.name, 'katana', element === 'gojo' || element === 'sukuna');
          this.triggerTaskProgress('kill', 1);
          if (this.playerScore >= this.targetScore && this.gameMode !== 'sandbox') {
            this.handleVictory();
          }
        }
      }
    });

    // Damage to player if rival shot or close fire hazard
    const playerDist = this.playerPosition.distanceTo(hitPos);
    if (playerDist < blastRadius - 1.5) {
      if (shooter !== 'player' || element === 'fire') {
        const selfDmg = Math.round((1 - playerDist / blastRadius) * (baseDamage * 0.6));
        this.damagePlayer(selfDmg);

        if (element === 'fire' || element === 'sukuna') {
          this.playerBurnTimer = 2.5;
        } else if (element === 'ice' && shooter !== 'player') {
          this.isPlayerFrozen = true;
          this.playerFreezeTimer = 1.8;
          this.particleSystem.spawnIceBlock(this.playerPosition, 1.8);
          soundManager.playIceFreeze();
        } else if (element === 'wind') {
          this.playerVelocity.y = 20;
          this.isGliding = true;
        }
      }
    }

    // Damage structures in radius (Gojo, Sukuna & Plasma obliterate builds)
    const structDmg =
      element === 'gojo' || element === 'sukuna' || element === 'plasma' ? 450 : baseDamage * 1.5;
    let hadElemStructHit = false;
    this.buildingSystem.pieces.forEach((p) => {
      if (p.position.distanceTo(hitPos) < blastRadius) {
        hadElemStructHit = true;
        this.buildingSystem.damagePiece(p.id, structDmg);
        this.particleSystem.spawnWoodBreakDebris(p.position);
      }
    });

    if (shooter === 'player' && (hadElemRivalHit || hadElemStructHit)) {
      this.applyHitCameraShake(
        hitPos,
        Math.max(maxPlayerElemDmg, hadElemStructHit ? 65 : 0),
        element === 'gojo' || element === 'sukuna' || maxPlayerElemDmg >= 120,
        0.14
      );
    }

    this.forceHudUpdateNext = true;
  }

  // Cast Player Elemental / Jujutsu Power (Hotkey F or on-screen HUD button)
  public castPlayerElementalPower(): boolean {
    if (this.gameState !== 'playing') return false;
    if (this.isPlayerFrozen) {
      soundManager.playError();
      return false;
    }
    if (this.elementalCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const curElement = this.playerElement;
    const def = ELEMENTAL_POWERS[curElement] || ELEMENTAL_POWERS.earth;
    const masteryMult = this.getPlayerPowerDamageMultiplier();
    const scaledDamage = Math.round(def.damage * masteryMult);
    // Inside player's Infinite Void domain, cooldowns refresh 2x faster!
    const inOwnVoid =
      this.activeDomain &&
      this.activeDomain.isPlayerOwner &&
      this.activeDomain.element === 'gojo';
    this.elementalCooldownTimer = inOwnVoid ? def.cooldownSeconds * 0.45 : def.cooldownSeconds;
    this.elementalMaxCooldown = def.cooldownSeconds;
    this.onChallengeEvent?.('elemental_casts', 1);

    this.camera.getWorldDirection(_lookDir);
    _origin.copy(this.camera.position).addScaledVector(_lookDir, 1.4);

    if (curElement === 'gojo') {
      soundManager.playHollowPurple();
      this.playerCharacter.triggerAbilityCastAnimation('gojo_cast', 0.68);
      this.fireElementalShot(_origin, _lookDir, 'gojo', 'player');
      this.trauma = Math.min(1.0, this.trauma + 0.55);
      this.broadcastChat(this.playerName, `♾️ [SSS] Hollow Technique: PURPLE 200%! (${scaledDamage} DMG)`, 'chat', 'player');
    } else if (curElement === 'sukuna') {
      soundManager.playSukunaCleave();
      this.playerCharacter.triggerAbilityCastAnimation('sukuna_cast', 0.65);
      this.fireElementalShot(_origin, _lookDir, 'sukuna', 'player');
      const slashCenter = _v1.copy(this.playerPosition).addScaledVector(_lookDir, 6);
      this.particleSystem.spawnSlashArcs(slashCenter, 10, 0xef4444);
      this.trauma = Math.min(1.0, this.trauma + 0.5);
      this.broadcastChat(this.playerName, `⛩️ [SSS] Dismantle & Divine Flame Fuga! (${scaledDamage} DMG)`, 'chat', 'player');
    } else if (curElement === 'fire') {
      soundManager.playFireballCast();
      this.fireElementalShot(_origin, _lookDir, 'fire', 'player');
      this.trauma = Math.min(1.0, this.trauma + 0.35);
      this.broadcastChat(this.playerName, `🔥 [${def.rank}] Dragon Meteor Cataclysm unleashed! (${scaledDamage} DMG)`, 'chat', 'player');
    } else if (curElement === 'ice') {
      soundManager.playIceFreeze();
      this.playerShield = Math.min(this.playerMaxShield + 45, this.playerShield + 45);
      this.fireElementalShot(_origin, _lookDir, 'ice', 'player');
      this.trauma = Math.min(1.0, this.trauma + 0.25);
      this.broadcastChat(this.playerName, `❄️ [${def.rank}] Absolute Frost Shatter! (+45 Overshield)`, 'chat', 'player');
    } else if (curElement === 'shadow') {
      soundManager.playShadowVoidExplode();
      this.fireElementalShot(_origin, _lookDir, 'shadow', 'player');
      this.trauma = Math.min(1.0, this.trauma + 0.38);
      this.broadcastChat(this.playerName, `🔮 [${def.rank}] Abyssal Gravity Singularity cast! (${scaledDamage} DMG)`, 'chat', 'player');
    } else if (curElement === 'light') {
      soundManager.playSolarBeamCast();
      this.playerShield = Math.min(this.playerMaxShield + 50, this.playerShield + 50);
      this.fireElementalShot(_origin, _lookDir, 'light', 'player');
      this.trauma = Math.min(1.0, this.trauma + 0.32);
      this.broadcastChat(this.playerName, `☀️ [${def.rank}] Supernova Solar Flare! (+50 Overshield · ${scaledDamage} DMG)`, 'chat', 'player');
    } else if (curElement === 'plasma') {
      soundManager.playPlasmaNovaExplode();
      this.fireElementalShot(_origin, _lookDir, 'plasma', 'player');
      this.trauma = Math.min(1.0, this.trauma + 0.45);
      this.broadcastChat(this.playerName, `⚛️ [${def.rank}] Quantum Ion Nova launched! (${scaledDamage} DMG)`, 'chat', 'player');
    } else if (curElement === 'lightning') {
      let closestBot: RivalBot | null = null;
      let closestDist = 75;
      this.rivals.forEach((r) => {
        if (r.isAlive) {
          const d = r.position.distanceTo(this.playerPosition);
          if (d < closestDist) {
            closestDist = d;
            closestBot = r;
          }
        }
      });

      if (closestBot) {
        soundManager.playThunderStrike();
        const skyPos = (closestBot as RivalBot).position.clone().add(new THREE.Vector3(0, 26, 0));
        this.particleSystem.spawnLightningBolt(skyPos, (closestBot as RivalBot).position);
        const { isDead } = (closestBot as RivalBot).takeDamage(scaledDamage);
        this.particleSystem.spawnDamageNumber((closestBot as RivalBot).position, scaledDamage, true);
        this.particleSystem.spawnElementalExplosion((closestBot as RivalBot).position, 'lightning');
        _v2.copy((closestBot as RivalBot).position).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);
        this.particleSystem.spawnWeaponImpactBurst(_v2, THREE.Object3D.DEFAULT_UP, 0xfacc15, 1.9, true, true);
        this.applyHitCameraShake((closestBot as RivalBot).position, scaledDamage, true, 0.15);

        let chainedCount = 1;
        this.rivals.forEach((other) => {
          if (other !== closestBot && other.isAlive) {
            const chainDist = other.position.distanceTo((closestBot as RivalBot).position);
            if (chainDist < def.blastRadius && chainedCount < 5) {
              chainedCount++;
              const chainDmg = Math.round(scaledDamage * 0.8);
              this.particleSystem.spawnLightningBolt((closestBot as RivalBot).position, other.position);
              other.takeDamage(chainDmg);
              _v2.copy(other.position).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);
              this.particleSystem.spawnWeaponImpactBurst(_v2, THREE.Object3D.DEFAULT_UP, 0xfacc15, 1.35, true, false);
              this.particleSystem.spawnDamageNumber(other.position, chainDmg, true);
            }
          }
        });

        if (isDead) {
          soundManager.playElimination();
          this.playerScore++;
          this.recordKill(this.playerName, (closestBot as RivalBot).config.skin.name, 'rifle', true);
          this.triggerTaskProgress('kill', 1);
        }

        this.triggerTaskProgress('lightning_chain', chainedCount);
        this.broadcastChat(this.playerName, `⚡ [${def.rank}] Tempest Chain Smite hit ${chainedCount} targets (${scaledDamage} DMG)!`, 'chat', 'player');
      } else {
        const targetPoint = _origin.clone().addScaledVector(_lookDir, 25);
        const skyPos = targetPoint.clone().add(new THREE.Vector3(0, 26, 0));
        this.particleSystem.spawnLightningBolt(skyPos, targetPoint);
        soundManager.playThunderStrike();
      }
    } else if (curElement === 'wind') {
      soundManager.playWindTornado();
      const targetPoint = this.playerPosition.clone().addScaledVector(_lookDir, 14);
      targetPoint.y = 0.2;
      this.particleSystem.spawnTornadoCyclone(targetPoint);

      let windHits = 0;
      this.rivals.forEach((r) => {
        if (r.isAlive && r.position.distanceTo(targetPoint) < def.blastRadius) {
          windHits++;
          r.velocity.y = 26;
          const { isDead } = r.takeDamage(scaledDamage);
          _v2.copy(r.position).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);
          this.particleSystem.spawnWeaponImpactBurst(_v2, THREE.Object3D.DEFAULT_UP, 0x10b981, 1.45, false, false);
          this.particleSystem.spawnDamageNumber(r.position, scaledDamage, false);
          if (isDead) {
            soundManager.playElimination();
            this.playerScore++;
            this.recordKill(this.playerName, r.config.skin.name, 'rifle', false);
            this.triggerTaskProgress('kill', 1);
          }
        }
      });
      if (windHits > 0) {
        this.applyHitCameraShake(targetPoint, scaledDamage, false, 0.14);
      }

      this.playerVelocity.y = 26;
      this.isGliding = true;
      this.isPlayerGrounded = false;
      this.jumpCount = 1;

      this.triggerTaskProgress('wind_tornado', 1);
      this.broadcastChat(this.playerName, `🌪️ [${def.rank}] Supercell Tornado Cyclone! (${scaledDamage} DMG + Sky Launch)`, 'chat', 'player');
    } else if (curElement === 'earth') {
      soundManager.playEarthShatter();
      this.particleSystem.spawnEarthSpikes(this.playerPosition);

      let earthHits = 0;
      this.rivals.forEach((r) => {
        if (r.isAlive && r.position.distanceTo(this.playerPosition) < def.blastRadius) {
          earthHits++;
          const knock = _knockDir.copy(r.position).sub(this.playerPosition).normalize();
          knock.y = 0.8;
          r.velocity.addScaledVector(knock, 26);
          const { isDead } = r.takeDamage(scaledDamage);
          _v2.copy(r.position).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);
          this.particleSystem.spawnWeaponImpactBurst(_v2, THREE.Object3D.DEFAULT_UP, 0x84cc16, 1.55, false, true);
          this.particleSystem.spawnDamageNumber(r.position, scaledDamage, false);

          if (isDead) {
            soundManager.playElimination();
            this.playerScore++;
            this.recordKill(this.playerName, r.config.skin.name, 'shotgun', false);
            this.triggerTaskProgress('kill', 1);
          }
        }
      });
      if (earthHits > 0) {
        this.applyHitCameraShake(this.playerPosition, scaledDamage, false, 0.18);
      }

      this.playerStuds += 120;
      this.triggerTaskProgress('earth_spikes', 1);
      this.broadcastChat(this.playerName, `🌍 [${def.rank}] Seismic Shatterquake! (${scaledDamage} DMG + 120 Studs)`, 'chat', 'player');
    }

    this.forceHudUpdateNext = true;
    return true;
  }

  public setPlayerCosmeticBadge(badgeText?: string) {
    this.playerCosmeticBadge = badgeText;
  }

  // Dedicated Gojo Power 1: Cursed Technique Lapse — Blue [Key T] (SSS Gojo or Admin/Owner)
  public castGojoBlue(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseGojoToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Gojo Limitless requires SSS-Class unlock (Level 9) & Gojo class!', 'command_error', 'system');
      return false;
    }
    if (this.isPlayerFrozen || this.gojoBlueCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const inOwnVoid =
      this.activeDomain &&
      this.activeDomain.isPlayerOwner &&
      this.activeDomain.element === 'gojo';
    this.gojoBlueCooldownTimer = inOwnVoid ? 1.8 : 4.2;

    this.camera.getWorldDirection(_lookDir);
    _origin.copy(this.camera.position).addScaledVector(_lookDir, 1.4);

    soundManager.playHollowPurple();
    this.playerCharacter.triggerAbilityCastAnimation('gojo_cast', 0.62);
    this.fireElementalShot(_origin, _lookDir, 'gojo', 'player', 'gojo_blue');
    this.onChallengeEvent?.('elemental_casts', 1);
    this.trauma = Math.min(1.0, this.trauma + 0.3);
    this.broadcastChat(this.playerName, `🔵 Cursed Technique Lapse: BLUE!`, 'chat', 'player');
    this.forceHudUpdateNext = true;
    return true;
  }

  // Dedicated Gojo Power 2: Cursed Technique Reversal — Red [Key I] (SSS Gojo or Admin/Owner)
  public castGojoRed(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseGojoToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Gojo Limitless requires SSS-Class unlock (Level 9) & Gojo class!', 'command_error', 'system');
      return false;
    }
    if (this.isPlayerFrozen || this.gojoRedCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const inOwnVoid =
      this.activeDomain &&
      this.activeDomain.isPlayerOwner &&
      this.activeDomain.element === 'gojo';
    this.gojoRedCooldownTimer = inOwnVoid ? 2.0 : 4.6;

    this.camera.getWorldDirection(_lookDir);
    _origin.copy(this.camera.position).addScaledVector(_lookDir, 1.4);

    soundManager.playFireballCast();
    this.playerCharacter.triggerAbilityCastAnimation('gojo_cast', 0.62);
    this.fireElementalShot(_origin, _lookDir, 'gojo', 'player', 'gojo_red');
    this.onChallengeEvent?.('elemental_casts', 1);
    this.trauma = Math.min(1.0, this.trauma + 0.4);
    this.broadcastChat(this.playerName, `🔴 Cursed Technique Reversal: RED!`, 'chat', 'player');
    this.forceHudUpdateNext = true;
    return true;
  }

  // Dedicated Gojo Power 3: Hollow Purple (200%) [Key H] (SSS Gojo or Admin/Owner)
  public castGojoPower(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseGojoToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Gojo Limitless requires SSS-Class unlock (Level 9) & Gojo class!', 'command_error', 'system');
      return false;
    }
    if (this.isPlayerFrozen || this.gojoCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const def = ELEMENTAL_POWERS.gojo;
    const inOwnVoid =
      this.activeDomain &&
      this.activeDomain.isPlayerOwner &&
      this.activeDomain.element === 'gojo';
    this.gojoCooldownTimer = inOwnVoid ? def.cooldownSeconds * 0.45 : def.cooldownSeconds;

    this.camera.getWorldDirection(_lookDir);
    _origin.copy(this.camera.position).addScaledVector(_lookDir, 1.4);

    soundManager.playHollowPurple();
    this.playerCharacter.triggerAbilityCastAnimation('gojo_cast', 0.72);
    this.fireElementalShot(_origin, _lookDir, 'gojo', 'player');
    this.onChallengeEvent?.('elemental_casts', 1);
    this.trauma = Math.min(1.0, this.trauma + 0.55);
    this.broadcastChat(this.playerName, `🟣 Hollow Technique: PURPLE 200%!`, 'chat', 'player');
    this.forceHudUpdateNext = true;
    return true;
  }

  // Dedicated Gojo Power 4: Limitless Infinity Barrier [Key O] (SSS Gojo or Admin/Owner)
  public castGojoInfinity(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseGojoToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Gojo Limitless requires SSS-Class unlock (Level 9) & Gojo class!', 'command_error', 'system');
      return false;
    }
    if (this.isPlayerFrozen || this.gojoInfinityCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const inOwnVoid =
      this.activeDomain &&
      this.activeDomain.isPlayerOwner &&
      this.activeDomain.element === 'gojo';
    this.gojoInfinityCooldownTimer = inOwnVoid ? 5.5 : 11.0;
    this.playerInfinityTimer = 5.0;
    this.playerShield = Math.min(this.playerMaxShield + 60, this.playerShield + 60);

    soundManager.playPowerUp();
    this.playerCharacter.triggerAbilityCastAnimation('domain_awakening', 0.7);
    this.particleSystem.spawnMagicBurst(this.playerPosition, 0x38bdf8, 0xffffff, 30);
    this.particleSystem.spawnGojoAwakeningBurst(this.playerPosition);
    this.onChallengeEvent?.('elemental_casts', 1);
    this.broadcastChat(
      this.playerName,
      `♾️ Limitless Infinity Barrier Active (5s Invulnerability + Repel)!`,
      'chat',
      'player'
    );
    this.forceHudUpdateNext = true;
    return true;
  }

  // Dedicated Gojo Power 5: Domain Expansion — Infinite Void [Key Y] (SSS Gojo or Admin/Owner)
  public castGojoDomain(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseGojoToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Infinite Void requires SSS-Class unlock (Level 9) & Gojo class!', 'command_error', 'system');
      return false;
    }
    if (this.isPlayerFrozen || this.gojoDomainCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const def = ELEMENTAL_POWERS.gojo;
    this.gojoDomainCooldownTimer = def.domainCooldown;
    this.triggerDomainExpansion(this.playerName, true, 'gojo', this.playerPosition);
    return true;
  }

  // Dedicated Sukuna Power 1: Dismantle Triple Slash Barrage [Key N] (SSS Sukuna or Admin/Owner)
  public castSukunaDismantle(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseSukunaToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Sukuna Shrine requires SSS-Class unlock (Level 9) & Sukuna class!', 'command_error', 'system');
      return false;
    }
    if (this.isPlayerFrozen || this.sukunaDismantleCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const inOwnVoid =
      this.activeDomain &&
      this.activeDomain.isPlayerOwner &&
      this.activeDomain.element === 'gojo';
    this.sukunaDismantleCooldownTimer = inOwnVoid ? 1.5 : 3.2;

    this.camera.getWorldDirection(_lookDir);
    _origin.copy(this.camera.position).addScaledVector(_lookDir, 1.4);

    soundManager.playSukunaCleave();
    this.onChallengeEvent?.('elemental_casts', 1);
    const angles = [-0.14, 0, 0.14];
    angles.forEach((yaw) => {
      const spread = _spreadDir.copy(_lookDir).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
      this.fireElementalShot(_origin, spread, 'sukuna', 'player', 'sukuna_dismantle');
    });
    const slashCenter = _v1.copy(this.playerPosition).addScaledVector(_lookDir, 5);
    this.particleSystem.spawnSlashArcs(slashCenter, 10, 0xf43f5e);
    this.trauma = Math.min(1.0, this.trauma + 0.35);
    this.broadcastChat(this.playerName, `🔪 Sukuna: DISMANTLE TRIPLE SLASH!`, 'chat', 'player');
    this.forceHudUpdateNext = true;
    return true;
  }

  // Dedicated Sukuna Power 2: Cleave Adaptive Slash Burst [Key M] (SSS Sukuna or Admin/Owner)
  public castSukunaCleave(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseSukunaToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Sukuna Shrine requires SSS-Class unlock (Level 9) & Sukuna class!', 'command_error', 'system');
      return false;
    }
    if (this.isPlayerFrozen || this.sukunaCleaveCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const inOwnVoid =
      this.activeDomain &&
      this.activeDomain.isPlayerOwner &&
      this.activeDomain.element === 'gojo';
    this.sukunaCleaveCooldownTimer = inOwnVoid ? 1.8 : 4.2;

    this.camera.getWorldDirection(_lookDir);
    const cleaveCenter = _v1.copy(this.playerPosition).addScaledVector(_lookDir, 5);
    soundManager.playSukunaCleave();
    this.playerCharacter.triggerAbilityCastAnimation('sukuna_cast', 0.62);
    this.onChallengeEvent?.('elemental_casts', 1);
    this.particleSystem.spawnSlashArcs(cleaveCenter, 14, 0xdc2626);
    this.trauma = Math.min(1.0, this.trauma + 0.45);

    const cleaveDmg = Math.round(175 * this.getPlayerPowerDamageMultiplier());
    let hitCount = 0;
    this.rivals.forEach((r) => {
      if (!r.isAlive) return;
      if (r.position.distanceTo(this.playerPosition) <= 20) {
        hitCount++;
        const { isDead } = r.takeDamage(cleaveDmg);
        this.onChallengeEvent?.('damage_dealt', cleaveDmg);
        this.particleSystem.spawnSlashArcs(r.position, 9, 0xef4444);
        _v2.copy(r.position).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);
        this.particleSystem.spawnWeaponImpactBurst(_v2, THREE.Object3D.DEFAULT_UP, 0xef4444, 1.9, true, true);
        this.particleSystem.spawnDamageNumber(r.position, cleaveDmg, true);
        this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 15);
        if (isDead) {
          soundManager.playElimination();
          this.playerScore++;
          this.recordKill(this.playerName, r.config.skin.name, 'katana', true);
          this.triggerTaskProgress('kill', 1);
          if (this.playerScore >= this.targetScore && this.gameMode !== 'sandbox') {
            this.handleVictory();
          }
        }
      }
    });

    let structHit = false;
    this.buildingSystem.pieces.forEach((p) => {
      if (p.position.distanceTo(cleaveCenter) <= 14) {
        structHit = true;
        this.buildingSystem.damagePiece(p.id, 600);
        this.particleSystem.spawnWoodBreakDebris(p.position);
      }
    });

    if (hitCount > 0 || structHit) {
      this.applyHitCameraShake(cleaveCenter, hitCount > 0 ? cleaveDmg : 80, hitCount > 0, 0.18);
    }

    this.broadcastChat(
      this.playerName,
      `⚔️ Sukuna: CLEAVE (${cleaveDmg} DMG)! (${hitCount > 0 ? `${hitCount} target${hitCount > 1 ? 's' : ''} sliced` : 'Arena Cleaved'})`,
      'chat',
      'player'
    );
    this.forceHudUpdateNext = true;
    return true;
  }

  // Dedicated Sukuna Power 3: Divine Flame — Open (Fuga) [Key P] (SSS Sukuna or Admin/Owner)
  public castSukunaFuga(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseSukunaToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Sukuna Shrine requires SSS-Class unlock (Level 9) & Sukuna class!', 'command_error', 'system');
      return false;
    }
    if (this.isPlayerFrozen || this.sukunaFugaCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const inOwnVoid =
      this.activeDomain &&
      this.activeDomain.isPlayerOwner &&
      this.activeDomain.element === 'gojo';
    this.sukunaFugaCooldownTimer = inOwnVoid ? 3.0 : 6.5;

    this.camera.getWorldDirection(_lookDir);
    _origin.copy(this.camera.position).addScaledVector(_lookDir, 1.4);

    soundManager.playFireballCast();
    this.fireElementalShot(_origin, _lookDir, 'sukuna', 'player', 'sukuna_fuga');
    this.onChallengeEvent?.('elemental_casts', 1);
    this.trauma = Math.min(1.0, this.trauma + 0.55);
    this.broadcastChat(this.playerName, `🔥 Divine Flame: FUGA — OPEN!`, 'chat', 'player');
    this.forceHudUpdateNext = true;
    return true;
  }

  // Dedicated Sukuna Power 4: Reverse Cursed Technique (Instant RCT Heal) [Key L] (SSS Sukuna or Admin/Owner)
  public castSukunaRCT(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseSukunaToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Reverse Cursed Technique requires SSS-Class unlock (Level 9) & Sukuna class!', 'command_error', 'system');
      return false;
    }
    if (this.sukunaRctCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const inOwnVoid =
      this.activeDomain &&
      this.activeDomain.isPlayerOwner &&
      this.activeDomain.element === 'gojo';
    this.sukunaRctCooldownTimer = inOwnVoid ? 4.2 : 9.0;

    this.isPlayerFrozen = false;
    this.playerFreezeTimer = 0;
    this.playerBurnTimer = 0;
    this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 85);
    this.playerShield = Math.min(this.playerMaxShield + 40, this.playerShield + 40);

    soundManager.playLevelUp();
    this.particleSystem.spawnMagicBurst(this.playerPosition, 0xf43f5e, 0xfef08a, 30);
    this.onChallengeEvent?.('elemental_casts', 1);
    this.broadcastChat(this.playerName, `💉 Reverse Cursed Technique! (+85 HP, +40 Shield & Status Cleansed)`, 'chat', 'player');
    this.forceHudUpdateNext = true;
    return true;
  }

  // Dedicated Sukuna Combo: Dismantle & Divine Flame (Fuga) [Key J] (SSS Sukuna or Admin/Owner)
  public castSukunaPower(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseSukunaToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Sukuna Shrine requires SSS-Class unlock (Level 9) & Sukuna class!', 'command_error', 'system');
      return false;
    }
    if (this.isPlayerFrozen || this.sukunaCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const def = ELEMENTAL_POWERS.sukuna;
    const inOwnVoid =
      this.activeDomain &&
      this.activeDomain.isPlayerOwner &&
      this.activeDomain.element === 'gojo';
    this.sukunaCooldownTimer = inOwnVoid ? def.cooldownSeconds * 0.45 : def.cooldownSeconds;

    this.camera.getWorldDirection(_lookDir);
    _origin.copy(this.camera.position).addScaledVector(_lookDir, 1.4);

    soundManager.playSukunaCleave();
    this.fireElementalShot(_origin, _lookDir, 'sukuna', 'player');
    this.onChallengeEvent?.('elemental_casts', 1);
    const slashCenter = _v1.copy(this.playerPosition).addScaledVector(_lookDir, 6);
    this.particleSystem.spawnSlashArcs(slashCenter, 10, 0xef4444);
    this.trauma = Math.min(1.0, this.trauma + 0.5);
    this.broadcastChat(this.playerName, `⛩️ Dismantle & Divine Flame (Fuga)!`, 'chat', 'player');
    this.forceHudUpdateNext = true;
    return true;
  }

  // Dedicated Sukuna Power 5: Domain Expansion — Malevolent Shrine [Key K] (SSS Sukuna or Admin/Owner)
  public castSukunaDomain(): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseSukunaToolkit()) {
      soundManager.playError();
      this.broadcastChat('SYSTEM [POWER]', '🔒 Malevolent Shrine requires SSS-Class unlock (Level 9) & Sukuna class!', 'command_error', 'system');
      return false;
    }
    if (this.isPlayerFrozen || this.sukunaDomainCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const def = ELEMENTAL_POWERS.sukuna;
    this.sukunaDomainCooldownTimer = def.domainCooldown;
    this.triggerDomainExpansion(this.playerName, true, 'sukuna', this.playerPosition);
    return true;
  }

  private updateFpsFinalFormColors(variant: SssFinalFormVariant | null) {
    if (this.fpsRimPoints) {
      this.fpsRimPoints.visible =
        variant !== null && this.cameraMode === 'fps' && this.gameState === 'playing';
    }
    if (!this.fpsFinalFormGroup) return;
    this.fpsFinalFormGroup.visible = variant !== null;
    if (!variant) return;

    // Unified blazing golden celestial palette for FPS hand rings & orbs
    if (this.fpsFinalFormRing1) {
      (this.fpsFinalFormRing1.material as THREE.MeshBasicMaterial).color.setHex(0xfef08a);
    }
    if (this.fpsFinalFormRing2) {
      (this.fpsFinalFormRing2.material as THREE.MeshBasicMaterial).color.setHex(0xfacc15);
    }
    if (this.fpsFinalFormOrbs) {
      const colors = [0xfffbeb, 0xfacc15, 0xf59e0b];
      this.fpsFinalFormOrbs.children.forEach((child, idx) => {
        const mesh = child as THREE.Mesh;
        if (mesh.material) {
          (mesh.material as THREE.MeshBasicMaterial).color.setHex(colors[idx % colors.length]);
        }
      });
    }
  }

  // Title Screen 3D Showcase Preview Toggle for Gojo & Sukuna SSS Final Forms
  public setTitleFinalFormPreview(variant: SssFinalFormVariant | null) {
    this.titleFinalFormPreview = variant;
    if (this.fpsRimPoints) this.fpsRimPoints.visible = false;
    this.titleFinalFormPulseTimer = variant ? 2.4 : 0;
    this.titlePreviewSpinDuration = variant === 'gojo' ? 1.65 : 1.25;
    this.titlePreviewSpinTimer = variant ? this.titlePreviewSpinDuration : 0;
    if (this.gameState === 'title' && this.playerCharacter) {
      this.playerCharacter.setFinalForm(variant, variant !== null, variant !== null);
      this.playerCharacter.setFinalFormAuraDetail(true);
      if (variant) {
        soundManager.playPowerUp();
        _v1.set(0, 1.5, 0);
        this.particleSystem.spawnMagicBurst(
          _v1,
          variant === 'gojo' ? 0x38bdf8 : 0xef4444,
          variant === 'gojo' ? 0xc084fc : 0xf97316,
          28
        );
        if (variant === 'gojo') {
          _v1.set(0, 0.2, 0);
          this.particleSystem.spawnGojoAwakeningBurst(_v1);
        }
        _v1.set(0, 0.1, 0);
        this.particleSystem.spawnGoldenFinalFormShockwave(_v1, true);
      }
    }
  }

  // SSS-Class 3D Final Form Transformation Awakening [F3 / ~ / ]]
  public activateSssFinalForm(forcedVariant?: SssFinalFormVariant): boolean {
    if (this.gameState !== 'playing') return false;
    if (!this.canUseSssFinalForm()) {
      soundManager.playError();
      this.broadcastChat(
        'SYSTEM [FINAL FORM]',
        '🔒 3D Final Form requires SSS-Class unlock (Gojo Limitless or Sukuna Shrine)!',
        'command_error',
        'system'
      );
      return false;
    }
    if (this.isPlayerFrozen || this.finalFormTimer > 0 || this.finalFormCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const variant: SssFinalFormVariant =
      forcedVariant || (this.playerElement === 'sukuna' ? 'sukuna' : 'gojo');

    this.activeFinalFormVariant = variant;
    this.finalFormTimer = this.finalFormMaxDuration;
    this.finalFormCooldownTimer = this.finalFormMaxCooldown;
    this.finalFormPulseTimer = 2.4;
    this.finalFormCamSpinDuration = variant === 'gojo' ? 1.65 : 1.3;
    this.finalFormCamSpinTimer = this.finalFormCamSpinDuration;
    this.playerCharacter.setFinalForm(variant, true, true);
    this.playerCharacter.setFinalFormAuraDetail(this.cameraMode === 'tps');
    this.updateFpsFinalFormColors(variant);

    // Cleanse status & grant immediate overshield
    this.isPlayerFrozen = false;
    this.playerFreezeTimer = 0;
    this.playerBurnTimer = 0;
    this.playerShield = Math.min(this.playerMaxShield + 80, this.playerShield + 60);

    soundManager.playDomainExpansion(variant === 'sukuna');
    this.trauma = Math.min(1.0, this.trauma + 0.65);

    this.particleSystem.spawnGoldenFinalFormShockwave(this.playerPosition, true);
    if (variant === 'gojo') {
      this.particleSystem.spawnMagicBurst(this.playerPosition, 0x38bdf8, 0xc084fc, 40);
      this.particleSystem.spawnGojoAwakeningBurst(this.playerPosition);
    } else {
      this.particleSystem.spawnMagicBurst(this.playerPosition, 0xef4444, 0xf97316, 40);
      this.particleSystem.spawnSlashArcs(this.playerPosition, 16, 0xef4444);
    }

    // Initial 160 AoE Awakening Shockwave around the player
    const shockDmg = Math.round(160 * this.getPlayerPowerDamageMultiplier());
    this.rivals.forEach((r) => {
      if (!r.isAlive) return;
      if (r.position.distanceTo(this.playerPosition) <= 16) {
        const knock = _knockDir.copy(r.position).sub(this.playerPosition).normalize();
        knock.y = 0.65;
        r.velocity.addScaledVector(knock, 28);
        const { isDead } = r.takeDamage(shockDmg);
        this.onChallengeEvent?.('damage_dealt', shockDmg);
        _v2.copy(r.position).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);
        this.particleSystem.spawnWeaponImpactBurst(
          _v2,
          THREE.Object3D.DEFAULT_UP,
          variant === 'gojo' ? 0xa855f7 : 0xef4444,
          2.1,
          true,
          true
        );
        this.particleSystem.spawnDamageNumber(r.position, shockDmg, true);
        if (isDead) {
          soundManager.playElimination();
          this.playerScore++;
          this.recordKill(
            this.playerName,
            r.config.skin.name,
            variant === 'gojo' ? 'staff' : 'katana',
            true
          );
          this.triggerTaskProgress('kill', 1);
          if (this.playerScore >= this.targetScore && this.gameMode !== 'sandbox') {
            this.handleVictory();
          }
        }
      }
    });

    const formTitle =
      variant === 'gojo'
        ? '♾️ SIX-EYES CELESTIAL LIMITLESS (FINAL FORM)'
        : '⛩️ HEIAN KING OF CURSES: TRUE FORM (FINAL FORM)';
    this.onChallengeEvent?.('elemental_casts', 1);
    this.broadcastChat(
      this.playerName,
      `✨ AWAKENED 3D FINAL FORM: ${formTitle}! (+35% SPD, +40% DMG, 2x Recharge, +6 HP/s)`,
      'announcement',
      'player'
    );
    this.forceHudUpdateNext = true;
    return true;
  }

  // Domain Expansion Ultimate (Hotkey [X], Mobile Button, or @domain)
  public castPlayerDomainExpansion(): boolean {
    if (this.gameState !== 'playing') return false;
    if (this.isPlayerFrozen || this.domainCooldownTimer > 0) {
      soundManager.playError();
      return false;
    }

    const def = ELEMENTAL_POWERS[this.playerElement] || ELEMENTAL_POWERS.earth;
    this.domainCooldownTimer = def.domainCooldown;
    this.domainMaxCooldown = def.domainCooldown;

    this.triggerDomainExpansion(this.playerName, true, this.playerElement, this.playerPosition);
    return true;
  }

  public clearActiveDomain() {
    if (this.activeDomain) {
      this.particleSystem.disposeObjectGroup(this.activeDomain.group);
      this.activeDomain = null;
    }
  }

  public triggerDomainExpansion(
    ownerName: string,
    isPlayerOwner: boolean,
    element: ElementType,
    center: THREE.Vector3
  ) {
    this.clearActiveDomain();

    const def = ELEMENTAL_POWERS[element] || ELEMENTAL_POWERS.earth;
    const radius = element === 'gojo' || element === 'sukuna' ? 28 : 25;
    const group = this.particleSystem.createDomainBarrierGroup(center, element, radius);

    this.activeDomain = {
      element,
      owner: ownerName,
      isPlayerOwner,
      position: center.clone(),
      timeRemaining: def.domainDuration,
      maxDuration: def.domainDuration,
      tickTimer: 0.25,
      radius,
      group,
    };

    soundManager.playDomainExpansion(element === 'sukuna');
    this.trauma = Math.min(1.0, this.trauma + 0.65);
    if (isPlayerOwner) {
      this.onChallengeEvent?.('elemental_casts', 1);
      this.playerCharacter.triggerAbilityCastAnimation('domain_awakening', 1.28);
      this.finalFormCamSpinDuration = 1.28;
      this.finalFormCamSpinTimer = 1.28;
      if (element === 'gojo') {
        this.particleSystem.spawnGojoAwakeningBurst(center);
      } else if (element === 'sukuna') {
        this.particleSystem.spawnSlashArcs(center, 16, 0xef4444);
        this.particleSystem.spawnMagicBurst(center, 0xef4444, 0xf97316, 38);
      } else {
        this.particleSystem.spawnElementalExplosion(center, element);
        this.particleSystem.spawnWeaponImpactBurst(
          center,
          THREE.Object3D.DEFAULT_UP,
          parseHexColor(def.color, 0x38bdf8),
          2.2,
          true,
          true
        );
      }
    }

    if (isPlayerOwner && element === 'gojo') {
      // Infinite Void grants immediate overshield boost & resets ability cooldown
      this.playerShield = this.playerMaxShield + 80;
      this.elementalCooldownTimer = 0;
    } else if (isPlayerOwner && element === 'earth') {
      this.playerStuds += 200;
    } else if (isPlayerOwner && element === 'light') {
      this.playerShield = this.playerMaxShield + 40;
    }

    this.broadcastChat(
      ownerName,
      `${def.emoji} [${def.rank}-CLASS] DOMAIN EXPANSION: ${def.domainName.toUpperCase()}!`,
      'announcement',
      isPlayerOwner ? 'player' : 'system'
    );
    this.forceHudUpdateNext = true;
  }

  private updateActiveDomain(dt: number) {
    if (!this.activeDomain) return;

    const dom = this.activeDomain;
    dom.timeRemaining -= dt;
    dom.tickTimer -= dt;

    // Gentle dome rotation & orbiting rings for Gojo Infinite Void
    dom.group.rotation.y += dt * (dom.element === 'gojo' ? 0.35 : 0.15);

    if (dom.tickTimer <= 0) {
      dom.tickTimer = dom.element === 'sukuna' ? 0.4 : 0.65;
      const isPlayerCaster = dom.isPlayerOwner;
      const masteryMult = isPlayerCaster ? this.getPlayerPowerDamageMultiplier() : 1.0;

      if (isPlayerCaster) {
        if (dom.element === 'sukuna') {
          this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 5);
        } else if (dom.element === 'shadow' || dom.element === 'light') {
          this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 6);
        }

        // Domain sure-hit effects on rivals inside barrier
        this.rivals.forEach((r) => {
          if (!r.isAlive) return;
          if (r.position.distanceTo(dom.position) <= dom.radius) {
            if (dom.element === 'gojo') {
              // Infinite Void paralyzes enemies inside!
              r.isFrozen = true;
              r.freezeTimer = 1.6;
              const voidDmg = Math.round(26 * masteryMult);
              const { isDead } = r.takeDamage(voidDmg);
              this.particleSystem.spawnDamageNumber(r.position, voidDmg, true);
              if (isDead) {
                soundManager.playElimination();
                this.playerScore++;
                this.recordKill(this.playerName, r.config.skin.name, 'staff', true);
              }
            } else if (dom.element === 'sukuna') {
              // Malevolent Shrine relentless Cleave & Dismantle slashes
              soundManager.playSukunaCleave();
              this.particleSystem.spawnSlashArcs(r.position, 6, 0xef4444);
              const shrineDmg = Math.round(48 * masteryMult);
              const { isDead } = r.takeDamage(shrineDmg);
              this.particleSystem.spawnDamageNumber(r.position, shrineDmg, true);
              if (isDead) {
                soundManager.playElimination();
                this.playerScore++;
                this.recordKill(this.playerName, r.config.skin.name, 'katana', true);
              }
            } else {
              const baseTick =
                dom.element === 'plasma' || dom.element === 'lightning'
                  ? 34
                  : dom.element === 'light'
                  ? 32
                  : dom.element === 'fire' || dom.element === 'shadow'
                  ? 30
                  : 26;
              const tickDmg = Math.round(baseTick * masteryMult);
              if (dom.element === 'ice') {
                r.isFrozen = true;
                r.freezeTimer = 1.4;
              } else if (dom.element === 'wind') {
                r.velocity.y = 18;
              }
              const { isDead } = r.takeDamage(tickDmg);
              this.particleSystem.spawnDamageNumber(r.position, tickDmg, tickDmg >= 35);
              if (isDead) {
                soundManager.playElimination();
                this.playerScore++;
                this.recordKill(this.playerName, r.config.skin.name, 'rifle', false);
              }
            }
          }
        });

        // Malevolent Shrine & Plasma obliterate all structures inside radius
        if (dom.element === 'sukuna' || dom.element === 'plasma') {
          this.buildingSystem.pieces.forEach((p) => {
            if (p.position.distanceTo(dom.position) <= dom.radius) {
              this.buildingSystem.damagePiece(p.id, 600);
              this.particleSystem.spawnWoodBreakDebris(p.position);
            }
          });
        }

        if (this.playerScore >= this.targetScore && this.gameMode !== 'sandbox') {
          this.handleVictory();
        }
      } else {
        // Rival bot's Domain Expansion hitting Player if inside barrier
        if (this.playerPosition.distanceTo(dom.position) <= dom.radius) {
          if (dom.element === 'sukuna') {
            soundManager.playSukunaCleave();
            this.particleSystem.spawnSlashArcs(this.playerPosition, 4, 0xef4444);
            this.damagePlayer(14);
          } else if (dom.element === 'gojo') {
            this.damagePlayer(11);
          } else {
            this.damagePlayer(10);
          }
        }
      }
    }

    if (dom.timeRemaining <= 0) {
      this.clearActiveDomain();
      this.forceHudUpdateNext = true;
    }
  }

  // Handle Bot Elemental Casting
  public handleBotElementalCast(
    bot: RivalBot,
    element: ElementType,
    targetPos: THREE.Vector3
  ) {
    if (!bot.isAlive || bot.isFrozen) return;

    const fromPos = bot.position.clone().add(new THREE.Vector3(0, 1.8, 0));
    const toDir = new THREE.Vector3().subVectors(targetPos, fromPos).normalize();

    const castDef = ELEMENTAL_POWERS[element] || ELEMENTAL_POWERS.earth;
    this.broadcastChat(bot.config.skin.name, `${castDef.emoji} ${castDef.abilityName}!`);

    if (element === 'gojo') {
      soundManager.playHollowPurple();
      this.fireElementalShot(fromPos, toDir, 'gojo', bot.config.skin.name);
    } else if (element === 'sukuna') {
      soundManager.playSukunaCleave();
      this.fireElementalShot(fromPos, toDir, 'sukuna', bot.config.skin.name);
    } else if (element === 'lightning') {
      soundManager.playThunderStrike();
      const sky = targetPos.clone().add(new THREE.Vector3(0, 24, 0));
      this.particleSystem.spawnLightningBolt(sky, targetPos);
      if (this.playerPosition.distanceTo(targetPos) < 6) {
        this.damagePlayer(45);
      }
    } else if (element === 'earth') {
      soundManager.playEarthShatter();
      this.particleSystem.spawnEarthSpikes(bot.position);
      if (this.playerPosition.distanceTo(bot.position) < 9) {
        this.damagePlayer(40);
        this.playerVelocity.y = 15;
      }
    } else if (element === 'wind') {
      soundManager.playWindTornado();
      this.particleSystem.spawnTornadoCyclone(targetPos);
      if (this.playerPosition.distanceTo(targetPos) < 8) {
        this.playerVelocity.y = 18;
        this.damagePlayer(35);
      }
    } else {
      // Fire, Ice, Shadow, Light, Plasma projectile
      this.fireElementalShot(fromPos, toDir, element, bot.config.skin.name);
    }
  }

  // Server Role Task Progress Tracking
  public triggerTaskProgress(type: string, amount: number = 1) {
    if (this.playerServerTask.isCompleted) return;

    let match = false;
    if (this.playerServerRole.id === 'pyromancer' && (type === 'fire_damage' || type === 'element_cast_fire')) {
      this.playerServerTask.currentCount += amount;
      match = true;
    } else if (this.playerServerRole.id === 'cryoWarden' && (type === 'ice_freeze' || type === 'element_cast_ice')) {
      this.playerServerTask.currentCount += amount;
      match = true;
    } else if (this.playerServerRole.id === 'stormBringer' && (type === 'lightning_chain' || type === 'element_cast_lightning')) {
      this.playerServerTask.currentCount += amount;
      match = true;
    } else if (this.playerServerRole.id === 'windStrider' && (type === 'wind_tornado' || type === 'airborne_kill')) {
      this.playerServerTask.currentCount += amount;
      match = true;
    } else if (this.playerServerRole.id === 'terraVanguard' && (type === 'build_piece' || type === 'earth_spikes')) {
      this.playerServerTask.currentCount += amount;
      match = true;
    } else if (this.playerServerRole.id === 'bountyEnforcer' && type === 'kill') {
      this.playerServerTask.currentCount += amount;
      match = true;
    } else if (this.playerServerRole.id === 'railSharpshooter' && type === 'headshot') {
      this.playerServerTask.currentCount += amount;
      match = true;
    } else if (this.playerServerRole.id === 'arenaGladiator' && type === 'kill') {
      this.playerServerTask.currentCount += amount;
      match = true;
    }

    if (match && this.playerServerTask.currentCount >= this.playerServerTask.targetCount) {
      this.playerServerTask.isCompleted = true;
      this.playerServerTask.currentCount = this.playerServerTask.targetCount;
      this.playerStuds += this.playerServerTask.rewardStuds;
      soundManager.playTaskComplete();
      this.broadcastChat(
        '🏆 SERVER TASK COMPLETE',
        `${this.playerName} completed [${this.playerServerTask.title}]! +${this.playerServerTask.rewardXp} XP & +${this.playerServerTask.rewardStuds} Studs!`,
        'announcement',
        'system'
      );
    }
    this.forceHudUpdateNext = true;
  }

  // Set Player Power / Element (Enforces F-to-SSS Rank Unlocks & Permanent Lock unless Admin/Owner)
  public setPlayerElement(
    element: ElementType,
    isOwnerOrAdmin: boolean = false,
    lockOnSelect: boolean = false
  ): boolean {
    const def = ELEMENTAL_POWERS[element];
    if (!def) return false;
    const bypass = isOwnerOrAdmin || this.isAdminOrOwner;

    if (!bypass) {
      if (this.isPowerLocked && this.playerElement !== element) {
        soundManager.playError();
        const lockedDef = ELEMENTAL_POWERS[this.playerElement] || ELEMENTAL_POWERS.earth;
        this.broadcastChat(
          'SYSTEM [POWER]',
          `🔒 Power Class [${lockedDef.rank}-Class · ${lockedDef.name}] is permanently bound and cannot be changed!`,
          'command_error',
          'system'
        );
        return false;
      }
      if (def.rankIndex > this.unlockedRankIndex) {
        soundManager.playError();
        this.broadcastChat(
          'SYSTEM [POWER]',
          `🔒 ${def.rank}-Class (${def.name}) is locked! Finish Level ${def.unlockLevel - 1} to unlock.`,
          'command_error',
          'system'
        );
        return false;
      }
      if (lockOnSelect) {
        this.isPowerLocked = true;
      }
    }

    this.playerElement = element;
    this.elementalCooldownTimer = 0;
    this.domainCooldownTimer = 0;
    this.domainMaxCooldown = def.domainCooldown || 18;
    soundManager.playPowerUp();
    this.broadcastChat(
      'SYSTEM [POWER]',
      `${bypass ? '👑' : '🔒'} Power equipped: [${def.rank}-CLASS] ${def.name} ${def.emoji}! ([F] Ability · [X] ${def.domainName})`,
      'command_success',
      'system'
    );
    this.forceHudUpdateNext = true;
    return true;
  }

  // Set Server Role & Reroll Task
  public setPlayerServerRole(roleId: ServerRoleId) {
    const roleDef = SERVER_ROLES[roleId];
    if (roleDef) {
      this.playerServerRole = roleDef;
      this.playerServerTask = createServerTask(roleDef);
      soundManager.playLevelUp();
      this.broadcastChat(
        'SYSTEM [ROLE]',
        `Server Role assigned: [${roleDef.badge}] ${roleDef.name}! Task: ${roleDef.taskTemplate.title}`,
        'command_success',
        'system'
      );
      this.forceHudUpdateNext = true;
    }
  }

  public rerollServerTask() {
    const randRole = getRandomServerRole();
    this.playerServerRole = randRole;
    this.playerServerTask = createServerTask(randRole);
    soundManager.playLevelUp();
    this.broadcastChat(
      'SYSTEM [TASK]',
      `Server Task re-rolled: [${randRole.badge}] ${this.playerServerTask.title}!`,
      'command_success',
      'system'
    );
    this.forceHudUpdateNext = true;
  }

  public getHUDStateSnapshot(): {
    mode: GameMode;
    currentBiome: ArenaBiome;
    playerScore: number;
    rivalScore: number;
    matchDuration: number;
    serverPlayers: ServerPlayerEntry[];
  } {
    return {
      mode: this.gameMode,
      currentBiome: this.arena.currentBiome,
      playerScore: this.playerScore,
      rivalScore: this.rivalScore,
      matchDuration: Math.max(0, Math.floor((Date.now() - this.matchStartTime) / 1000)),
      serverPlayers: this.getServerPlayersRoster(),
    };
  }

  // Get Extended Server Real-Time Player Roster
  public getServerPlayersRoster(): ServerPlayerEntry[] {
    const list: ServerPlayerEntry[] = [
      {
        id: 'player_me',
        name: `${this.playerName} (You)`,
        isBot: false,
        role: this.playerServerRole.name,
        roleBadge: this.playerServerRole.badge,
        cosmeticBadge: this.playerCosmeticBadge,
        element: this.playerElement,
        score: this.playerScore,
        health: Math.round(this.playerHealth),
        ping: this.currentPing,
      },
    ];

    this.rivals.forEach((r, idx) => {
      list.push({
        id: `bot_${idx}_${r.config.id}`,
        name: r.config.skin.name,
        isBot: true,
        role: r.serverRole?.name || 'Rival',
        roleBadge: r.serverRole?.badge || '🤖 BOT',
        element: r.element,
        score: r.eliminations,
        health: Math.round(r.health),
        ping: r.ping,
      });
    });

    return list.sort((a, b) => b.score - a.score);
  }

  public damagePlayer(amount: number) {
    if (this.gameState !== 'playing') return;
    if (this.adminGodMode) return; // Owner God Mode: Invulnerable
    if (this.playerInfinityTimer > 0) return; // Active Gojo Limitless Infinity Barrier: Untouchable!

    // Passive Gojo Infinity (-35% DMG) always active for Sorcerer player; stacks with Earth Titan
    amount = Math.round(amount * 0.65);
    if (this.playerElement === 'earth') {
      amount = Math.round(amount * 0.75);
    }

    if (this.playerShield > 0) {
      const shieldDmg = Math.min(this.playerShield, amount);
      this.playerShield -= shieldDmg;
      amount -= shieldDmg;
    }
    if (amount > 0) {
      this.playerHealth = Math.max(0, this.playerHealth - amount);
    }

    soundManager.playPlayerHit();
    this.trauma = Math.min(1.0, this.trauma + 0.4);

    if (this.playerHealth <= 0) {
      this.handleGameOver();
    }
  }

  private triggerGodslayerBlastShake() {
    this.trauma = 1.0;
    this.godBlastTrauma = 1.0;
    this.shakeRollSign = this.shakeRollSign > 0 ? -1 : 1;
  }

  private getWeaponImpactIntensity(
    damage: number,
    defId: WeaponId,
    isCrit: boolean,
    pelletCount: number = 1
  ): number {
    const base = Math.sqrt(Math.max(12, damage) / 36);
    const weaponFactor =
      defId === 'godweapon'
        ? 1.85
        : defId === 'sniper' || defId === 'rocket' || defId === 'antifriction'
        ? 1.45
        : defId === 'staff' || defId === 'grimoire' || defId === 'katana'
        ? 1.28
        : defId === 'shotgun'
        ? 0.92
        : 1.0;
    const pelletAdjust = pelletCount > 1 ? 0.72 : 1.0;
    return THREE.MathUtils.clamp(base * weaponFactor * (isCrit ? 1.35 : 1.0) * pelletAdjust, 0.55, 3.0);
  }

  private applyHitCameraShake(
    impactPos: THREE.Vector3,
    damage: number,
    isCrit: boolean = false,
    baseBoost: number = 0,
    weight: number = 1.0
  ) {
    const dist = this.playerPosition.distanceTo(impactPos);
    const proximity = THREE.MathUtils.clamp(1.12 - dist / 46, 0.22, 1.0);
    const power = THREE.MathUtils.clamp(Math.sqrt(Math.max(1, damage) / 145), 0.16, 1.0);
    const critMult = isCrit ? 1.32 : 1.0;
    const impulse = (0.07 + power * 0.44 + baseBoost) * proximity * critMult * weight;
    this.trauma = Math.min(1.0, this.trauma + impulse);
    if (impulse >= 0.22) {
      this.shakeRollSign = Math.random() > 0.5 ? 1 : -1;
    }
  }

  // Owner Admin Control Methods
  public teleportPlayer(x: number, y: number, z: number) {
    this.playerPosition.set(x, y, z);
    this.playerVelocity.set(0, 0, 0);
  }

  public healPlayerFull() {
    this.playerHealth = this.playerMaxHealth;
    this.playerShield = this.playerMaxShield;
  }

  public refillAllWeapons() {
    this.playerWeapons.forEach((w) => {
      w.currentClip = w.def.magazineSize;
      w.currentReserve = w.def.reserveAmmo;
      w.isReloading = false;
    });
  }

  public clearAllStructures() {
    this.buildingSystem.clearAll();
    this.broadcastChat('SYSTEM [ADMIN]', 'All arena structures cleared by Owner!');
  }

  public forceVictory() {
    this.playerScore = this.targetScore;
    this.handleVictory();
  }

  public spawnExtraRival() {
    const config = BOT_CONFIGS[this.rivals.length % BOT_CONFIGS.length];
    const spawn = this.arena.spawnPoints[(this.rivals.length + 1) % this.arena.spawnPoints.length] || new THREE.Vector3(0, 1, 10);
    const bot = new RivalBot(config, spawn);
    this.scene.add(bot.character.root);
    this.rivals.push(bot);
    this.broadcastChat('SYSTEM [ADMIN]', `Spawned extra rival bot: ${config.skin.name}`);
  }

  public sendAdminAnnouncement(text: string) {
    this.broadcastChat('👑 OWNER [ANNOUNCEMENT]', text, 'announcement', 'owner');
  }

  public killAllRivals(): number {
    let count = 0;
    this.rivals.forEach((r) => {
      if (r.isAlive) {
        r.takeDamage(9999);
        count++;
      }
    });
    this.broadcastChat('SYSTEM [ADMIN]', `Eliminated ${count} rival bots.`, 'command_success', 'admin');
    this.forceHudUpdateNext = true;
    return count;
  }

  public healPlayer(amount: number = 100) {
    this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + amount);
    this.playerShield = this.playerMaxShield;
    this.forceHudUpdateNext = true;
  }

  public addStuds(amount: number) {
    this.playerStuds = Math.min(99999, Math.max(0, this.playerStuds + amount));
    this.forceHudUpdateNext = true;
  }

  public giveWeapon(id: WeaponId): boolean {
    const idx = this.playerWeapons.findIndex((w) => w.def.id === id);
    if (idx >= 0) {
      if (this.playerWeapons[idx].def.adminOnly && !this.isAdminOrOwner) {
        soundManager.playError();
        this.broadcastChat(
          'SYSTEM [ARMORY]',
          `🔒 ${this.playerWeapons[idx].def.name} is restricted to Admins & Owners only!`,
          'command_error',
          'system'
        );
        return false;
      }
      this.switchWeapon(idx);
      this.playerWeapons[idx].currentClip = this.playerWeapons[idx].def.magazineSize;
      this.playerWeapons[idx].currentReserve = this.playerWeapons[idx].def.reserveAmmo * 2;
      this.forceHudUpdateNext = true;
      return true;
    }
    return false;
  }

  public setFlyMode(enabled?: boolean) {
    this.adminFlyMode = enabled !== undefined ? enabled : !this.adminFlyMode;
    if (this.adminFlyMode) {
      this.playerVelocity.set(0, 0, 0);
    }
    this.forceHudUpdateNext = true;
    return this.adminFlyMode;
  }

  public setGodMode(enabled?: boolean) {
    this.adminGodMode = enabled !== undefined ? enabled : !this.adminGodMode;
    if (this.adminGodMode) {
      this.healPlayerFull();
    }
    this.forceHudUpdateNext = true;
    return this.adminGodMode;
  }

  public setInfiniteAmmo(enabled?: boolean) {
    this.adminInfiniteAmmo = enabled !== undefined ? enabled : !this.adminInfiniteAmmo;
    if (this.adminInfiniteAmmo) {
      this.refillAllWeapons();
    }
    this.forceHudUpdateNext = true;
    return this.adminInfiniteAmmo;
  }

  public setInstaKill(enabled?: boolean) {
    this.adminInstaKill = enabled !== undefined ? enabled : !this.adminInstaKill;
    this.forceHudUpdateNext = true;
    return this.adminInstaKill;
  }

  public setLowGravity(enabled?: boolean) {
    this.adminLowGravity = enabled !== undefined ? enabled : !this.adminLowGravity;
    this.forceHudUpdateNext = true;
    return this.adminLowGravity;
  }

  public setFreezeBots(enabled?: boolean) {
    this.adminFreezeBots = enabled !== undefined ? enabled : !this.adminFreezeBots;
    this.forceHudUpdateNext = true;
    return this.adminFreezeBots;
  }

  public setSuperSpeed(speed: number) {
    this.adminSuperSpeed = Math.max(0.5, Math.min(10, speed));
    this.forceHudUpdateNext = true;
    return this.adminSuperSpeed;
  }

  public setSuperJump(jump: number) {
    this.adminSuperJump = Math.max(0.5, Math.min(10, jump));
    this.forceHudUpdateNext = true;
    return this.adminSuperJump;
  }

  private recordKill(killer: string, victim: string, weapon: WeaponId, isHeadshot: boolean) {
    this.killfeed.push({
      id: ++this.killIdCounter,
      killer,
      victim,
      weapon,
      isHeadshot,
    });
    if (this.killfeed.length > 5) {
      this.killfeed.shift();
    }
    if (killer === this.playerName) {
      this.onPlayerKill?.();
      this.onChallengeEvent?.('eliminations', 1);
    }
  }

  private handleVictory() {
    this.gameState = 'victory';
    soundManager.playVictory();
    this.exitPointerLock();
    this.onStateChange?.('victory');
  }

  private handleGameOver() {
    this.gameState = 'gameover';
    this.rivalScore++;
    this.exitPointerLock();
    this.onStateChange?.('gameover');
  }

  private handleResize() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    if (this.renderer) {
      const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
      const maxRatio = this.isSoftwareGl ? 1 : isMobile ? 1.5 : 2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
      this.renderer.setSize(width, height);
    } else if (this.ctx2d) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private scheduleNextFrame() {
    if (this.isDisposed) return;

    if (this.isSoftwareGl && this.renderer) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        if (sync) {
          const waitForFence = () => {
            if (this.isDisposed) {
              try {
                gl.deleteSync(sync);
              } catch {
                // ignore
              }
              return;
            }
            const status = gl.clientWaitSync(sync, 0, 0);
            if (status === gl.TIMEOUT_EXPIRED) {
              this.frameId = requestAnimationFrame(waitForFence);
            } else {
              gl.deleteSync(sync);
              this.pendingFrameTimeout = window.setTimeout(() => {
                if (!this.isDisposed) {
                  this.frameId = requestAnimationFrame(this.tick);
                }
              }, 45);
            }
          };
          this.frameId = requestAnimationFrame(waitForFence);
          return;
        }
      }
      this.pendingFrameTimeout = window.setTimeout(() => {
        if (!this.isDisposed) {
          this.frameId = requestAnimationFrame(this.tick);
        }
      }, 65);
      return;
    }

    this.frameId = requestAnimationFrame(this.tick);
  }

  // Main Simulation Loop
  private tick = () => {
    if (this.isDisposed) return;
    if (this.isContextLost) {
      this.scheduleNextFrame();
      return;
    }

    const rawDt = this.clock.getDelta();
    const dt = clampMotionDelta(rawDt, 0.05); // Clamped delta time directive
    const curTime = this.clock.getElapsedTime();

    // 1. Passive Stud regeneration (+2/sec)
    if (this.gameState === 'playing' && this.gameMode !== 'sandbox') {
      this.playerStuds = Math.min(300, this.playerStuds + dt * 2);
    }

    // 2. Active Weapon reload & viewmodel timers
    this.playerWeapons.forEach((w) => w.update(curTime));
    if (this.weaponEquipTimer > 0) this.weaponEquipTimer = Math.max(0, this.weaponEquipTimer - dt);
    if (this.weaponInspectTimer > 0) this.weaponInspectTimer = Math.max(0, this.weaponInspectTimer - dt);
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0 && this.fpsMuzzleFlash) {
        this.fpsMuzzleFlash.visible = false;
      }
    }

    // 3. Hitmarker & Katana RMB Deflect Guard
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) this.lastHitCrit = false;
    }
    if (this.katanaDeflectCooldown > 0) {
      this.katanaDeflectCooldown = Math.max(0, this.katanaDeflectCooldown - dt);
    }
    const activeWepState = this.playerWeapons[this.activeWeaponIndex];
    if (
      this.gameState === 'playing' &&
      !this.isBuildMode &&
      activeWepState?.def?.id === 'katana' &&
      this.isAimingADS &&
      this.katanaDeflectCooldown <= 0
    ) {
      this.deflectIncomingProjectiles(3.8);
      this.katanaDeflectCooldown = 0.15;
    }

    // 3b. RIVALS Dash Charge Recharge & Slide/Jump Timers
    if (this.dashCharges < this.maxDashCharges) {
      this.dashRechargeTimer += dt;
      if (this.dashRechargeTimer >= this.dashRechargeDuration) {
        this.dashRechargeTimer = 0;
        this.dashCharges++;
        this.forceHudUpdateNext = true;
      }
    } else {
      this.dashRechargeTimer = 0;
    }
    if (this.dashBurstTimer > 0) this.dashBurstTimer = Math.max(0, this.dashBurstTimer - dt);
    if (this.slideCooldownTimer > 0) this.slideCooldownTimer = Math.max(0, this.slideCooldownTimer - dt);
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      if (this.isPlayerGrounded && this.jumpBufferTimer > 0) {
        this.jump();
      }
    }

    // 4. Update Particles & Arena (Targets, Dome Rotation, Embers)
    this.particleSystem.update(dt);
    this.arena.update(dt, this.targetSpeedMode);

    // Reflex Drill Countdown
    if (this.isDrillActive) {
      this.drillTimeRemaining -= dt;
      if (this.drillTimeRemaining <= 0) {
        this.isDrillActive = false;
        this.drillTimeRemaining = 0;
        const acc =
          this.trainingTotalShots > 0
            ? Math.round((this.trainingTargetsHit / this.trainingTotalShots) * 100)
            : 0;
        let rank: 'S' | 'A' | 'B' | 'C' = 'C';
        if (acc >= 75 && this.drillScore >= 600) rank = 'S';
        else if (acc >= 55 && this.drillScore >= 400) rank = 'A';
        else if (acc >= 35) rank = 'B';
        this.lastDrillResult = { score: this.drillScore, accuracy: acc, rank };
        soundManager.playVictory();
        this.broadcastChat(
          'Range Master',
          `🎯 Reflex Drill Finished! Score: ${this.drillScore} · Accuracy: ${acc}% · Grade: [${rank}-RANK]`
        );
        this.forceHudUpdateNext = true;
      }
    }

    if (this.gameState === 'title') {
      // Cinematic Camera Pan on Title Screen (with rapid 360-degree showcase spin on Final Form trigger!)
      let titleSpinRate = this.titleFinalFormPreview ? 0.55 : 0.35;
      if (this.titlePreviewSpinTimer > 0) {
        this.titlePreviewSpinTimer = Math.max(0, this.titlePreviewSpinTimer - dt);
        const sp = 1 - this.titlePreviewSpinTimer / this.titlePreviewSpinDuration;
        titleSpinRate += Math.sin(sp * Math.PI) * 3.85;
      }
      this.titleCamAngle += dt * titleSpinRate;
      const spinZoom =
        this.titlePreviewSpinTimer > 0
          ? Math.sin((1 - this.titlePreviewSpinTimer / this.titlePreviewSpinDuration) * Math.PI) * 1.9
          : 0;
      const camRadius = (this.titleFinalFormPreview ? 11.4 : 24) - spinZoom;
      const camHeight = this.titleFinalFormPreview
        ? 4.3 + Math.sin(this.titleCamAngle * 0.7) * 0.9
        : 10 + Math.sin(this.titleCamAngle * 0.5) * 3;
      this.camera.position.set(
        Math.cos(this.titleCamAngle) * camRadius,
        camHeight,
        Math.sin(this.titleCamAngle) * camRadius
      );
      this.camera.lookAt(0, this.titleFinalFormPreview ? 2.3 : 3, 0);

      // Character preview spin + periodic golden shockwave aura pulse
      this.playerCharacter.root.position.set(0, 0, 0);
      this.playerCharacter.root.rotation.y += dt * (this.titlePreviewSpinTimer > 0 ? 0.35 : 0.8);
      this.playerCharacter.setFinalFormAuraDetail(true);
      if (this.titleFinalFormPreview) {
        this.titleFinalFormPulseTimer -= dt;
        if (this.titleFinalFormPulseTimer <= 0) {
          this.titleFinalFormPulseTimer = 2.6;
          _v1.set(0, 0.1, 0);
          this.particleSystem.spawnGoldenFinalFormShockwave(_v1, false);
        }
      }
      this.playerCharacter.updateAnimation(dt, false, false);
      this.renderScene();
      return;
    }

    // Continuous weapon fire for automatic weapons (Pulse Rifle, Raygun, & Celestial Godslayer)
    if (this.isMouseDown && this.gameState === 'playing' && !this.isBuildMode) {
      const curWep = this.playerWeapons[this.activeWeaponIndex];
      if (
        curWep &&
        curWep.def &&
        (curWep.def.id === 'rifle' || curWep.def.id === 'artifact' || curWep.def.id === 'godweapon')
      ) {
        this.triggerFireOrBuild();
      }
    }

    // 5. Update Active Rockets, Elemental Projectiles, SSS Final Form & Domain Expansion
    this.updateRockets(dt);
    this.updateElementalShots(dt);
    this.updateActiveDomain(dt);

    const cdSpeedMult = this.finalFormTimer > 0 ? 2.0 : 1.0;
    const cdStep = dt * cdSpeedMult;
    if (this.elementalCooldownTimer > 0) {
      this.elementalCooldownTimer = Math.max(0, this.elementalCooldownTimer - cdStep);
    }
    if (this.domainCooldownTimer > 0) {
      this.domainCooldownTimer = Math.max(0, this.domainCooldownTimer - cdStep);
    }
    if (this.gojoCooldownTimer > 0) this.gojoCooldownTimer = Math.max(0, this.gojoCooldownTimer - cdStep);
    if (this.gojoBlueCooldownTimer > 0) this.gojoBlueCooldownTimer = Math.max(0, this.gojoBlueCooldownTimer - cdStep);
    if (this.gojoRedCooldownTimer > 0) this.gojoRedCooldownTimer = Math.max(0, this.gojoRedCooldownTimer - cdStep);
    if (this.gojoInfinityCooldownTimer > 0) this.gojoInfinityCooldownTimer = Math.max(0, this.gojoInfinityCooldownTimer - cdStep);
    if (this.gojoDomainCooldownTimer > 0) this.gojoDomainCooldownTimer = Math.max(0, this.gojoDomainCooldownTimer - cdStep);
    if (this.sukunaCooldownTimer > 0) this.sukunaCooldownTimer = Math.max(0, this.sukunaCooldownTimer - cdStep);
    if (this.sukunaDismantleCooldownTimer > 0) this.sukunaDismantleCooldownTimer = Math.max(0, this.sukunaDismantleCooldownTimer - cdStep);
    if (this.sukunaCleaveCooldownTimer > 0) this.sukunaCleaveCooldownTimer = Math.max(0, this.sukunaCleaveCooldownTimer - cdStep);
    if (this.sukunaFugaCooldownTimer > 0) this.sukunaFugaCooldownTimer = Math.max(0, this.sukunaFugaCooldownTimer - cdStep);
    if (this.sukunaRctCooldownTimer > 0) this.sukunaRctCooldownTimer = Math.max(0, this.sukunaRctCooldownTimer - cdStep);
    if (this.sukunaDomainCooldownTimer > 0) this.sukunaDomainCooldownTimer = Math.max(0, this.sukunaDomainCooldownTimer - cdStep);
    if (this.finalFormCooldownTimer > 0) {
      this.finalFormCooldownTimer = Math.max(0, this.finalFormCooldownTimer - dt);
    }

    // Active 3D SSS Final Form Duration, +6 HP/s Regen, Periodic Aura Pulses & FPS Rim Sparks
    if (this.finalFormTimer > 0) {
      this.finalFormTimer = Math.max(0, this.finalFormTimer - dt);
      this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 6 * dt);
      this.fpsFinalFormPhase += dt * 4.2;
      const showFullAura = this.cameraMode === 'tps' || this.finalFormCamSpinTimer > 0;
      this.playerCharacter.setFinalFormAuraDetail(showFullAura);

      if (this.fpsFinalFormRing1) {
        this.fpsFinalFormRing1.rotation.z += dt * 3.8;
        this.fpsFinalFormRing1.rotation.x = Math.sin(this.fpsFinalFormPhase * 0.6) * 0.45;
      }
      if (this.fpsFinalFormRing2) {
        this.fpsFinalFormRing2.rotation.z -= dt * 5.1;
        this.fpsFinalFormRing2.rotation.y = Math.cos(this.fpsFinalFormPhase * 0.7) * 0.55;
      }
      if (this.fpsFinalFormOrbs) {
        this.fpsFinalFormOrbs.rotation.z += dt * 4.6;
      }

      // Subtle peripheral golden rim sparks in FPS only (hidden during 360-degree awakening spin)
      if (this.fpsRimPoints && this.fpsRimPositions && this.fpsRimColors) {
        const showRim =
          this.cameraMode === 'fps' &&
          this.finalFormCamSpinTimer <= 0 &&
          this.gameState === 'playing';
        this.fpsRimPoints.visible = showRim;
        if (showRim) {
          for (let i = 0; i < this.fpsRimMeta.length; i++) {
            const m = this.fpsRimMeta[i];
            m.life += dt;
            if (m.life >= m.maxLife) {
              m.life = 0;
              m.angle = Math.random() * Math.PI * 2;
              m.radius = 0.94 + Math.random() * 0.48;
            }
            m.angle += dt * m.speed;
            const r = m.radius + Math.sin(this.fpsFinalFormPhase * 0.7 + m.phase) * 0.05;
            const idx3 = i * 3;
            this.fpsRimPositions[idx3] = Math.cos(m.angle) * r * 1.28;
            this.fpsRimPositions[idx3 + 1] = Math.sin(m.angle) * r * 0.86;
            this.fpsRimPositions[idx3 + 2] = -1.25;

            const fade = Math.sin((m.life / m.maxLife) * Math.PI) * 0.72;
            _fpsRimColor.setHex(m.colorHex).multiplyScalar(fade);
            this.fpsRimColors[idx3] = _fpsRimColor.r;
            this.fpsRimColors[idx3 + 1] = _fpsRimColor.g;
            this.fpsRimColors[idx3 + 2] = _fpsRimColor.b;
          }
          (this.fpsRimPoints.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
          (this.fpsRimPoints.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
        }
      }

      // Periodic golden aura shockwave ripple around the player
      this.finalFormPulseTimer -= dt;
      if (this.finalFormPulseTimer <= 0) {
        this.finalFormPulseTimer = 2.6;
        this.particleSystem.spawnGoldenFinalFormShockwave(this.playerPosition, false);
      }

      if (this.finalFormTimer <= 0) {
        this.activeFinalFormVariant = null;
        this.playerCharacter.setFinalForm(null, false);
        this.updateFpsFinalFormColors(null);
        if (this.fpsRimPoints) this.fpsRimPoints.visible = false;
        this.broadcastChat('SYSTEM [FINAL FORM]', '✨ SSS Final Form aura subsided.', 'system', 'system');
        this.forceHudUpdateNext = true;
      }
    } else if (this.fpsRimPoints && this.fpsRimPoints.visible) {
      this.fpsRimPoints.visible = false;
    }

    // Active Gojo Infinity Barrier: repels any rival getting too close!
    if (this.playerInfinityTimer > 0) {
      this.playerInfinityTimer = Math.max(0, this.playerInfinityTimer - dt);
      this.rivals.forEach((r) => {
        if (!r.isAlive) return;
        const d = r.position.distanceTo(this.playerPosition);
        if (d < 6.5 && d > 0.05) {
          const push = _knockDir.copy(r.position).sub(this.playerPosition).normalize();
          push.y = 0.25;
          r.velocity.addScaledVector(push, 24 * dt * 10);
        }
      });
    }

    // Native Sukuna Reverse Cursed Technique Passive HP Regen (+3 HP every 2s, +4 if Light equipped)
    if (this.gameState === 'playing') {
      this.passiveRegenAccum += dt;
      if (this.passiveRegenAccum >= 2.0) {
        this.passiveRegenAccum = 0;
        this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + (this.playerElement === 'light' ? 4 : 3));
      }
    }

    // 6. Player Physics & Movement
    this.updatePlayerMovement(dt);

    // 7. Camera Placement (FPS vs TPS)
    this.updateCamera(dt);

    // 8. Update Building Hologram Preview (re-use _lookDir)
    this.camera.getWorldDirection(_lookDir);
    const hasEnoughStuds =
      this.gameMode === 'sandbox' ||
      this.playerStuds >= BUILD_COSTS[this.activeBuildType];
    this.buildingSystem.updateGhostPreview(this.playerPosition, _lookDir, hasEnoughStuds);

    // 9. Update Rivals AI
    this.rivals.forEach((rival) => {
      // Check respawn
      if (!rival.isAlive && rival.respawnTimer <= 0) {
        const randSpawn =
          this.arena.spawnPoints[Math.floor(Math.random() * this.arena.spawnPoints.length)];
        rival.respawn(randSpawn);
        rival.character.setFinalForm(null, false);
      }

      // SSS Boss Rivals (Gojo & Sukuna) awaken their 3D Final Form when below 70% HP!
      if (
        rival.isAlive &&
        (rival.element === 'gojo' || rival.element === 'sukuna') &&
        !rival.character.isFinalFormActive &&
        rival.health < rival.maxHealth * 0.7
      ) {
        rival.character.setFinalForm(rival.element, true, true);
        rival.character.setFinalFormAuraDetail(true);
        this.particleSystem.spawnGoldenFinalFormShockwave(rival.position, true);
        this.particleSystem.spawnMagicBurst(
          rival.position,
          rival.element === 'gojo' ? 0x38bdf8 : 0xef4444,
          rival.element === 'gojo' ? 0xc084fc : 0xf97316,
          30
        );
        this.broadcastChat(
          rival.config.skin.name,
          rival.element === 'gojo'
            ? '♾️ Six-Eyes Final Form Awakened! Look upon Limitless Perfection!'
            : '⛩️ True Heian King of Curses Awakened! Bow before Malevolent Shrine!',
          'announcement',
          'system'
        );
      }

      if (!this.adminFreezeBots) {
        rival.update(
          dt,
          curTime,
          this.playerPosition,
          this.buildingSystem,
          (from, dir, weaponId) => {
            // Bot Shoot at Player / World
            const def = WEAPON_CONFIGS[weaponId];
            const dist = from.distanceTo(this.playerPosition);

            if (def.projectileSpeed > 0) {
              this.fireRocket(from, dir, rival.config.skin.name);
            } else {
              // Dynamic stance hurtbox: crouch & slide shrink player height/profile to duck under fire!
              const hurtCenterY = this.isSliding ? 0.62 : this.isCrouching ? 0.82 : 1.25;
              const hurtHeight = this.isSliding ? 1.18 : this.isCrouching ? 1.55 : 2.4;
              const hurtWidth = this.isSliding || this.isCrouching ? 1.32 : 1.55;
              _playerRay.set(from, dir);
              _playerBox.setFromCenterAndSize(
                _v1.copy(this.playerPosition).addScaledVector(THREE.Object3D.DEFAULT_UP, hurtCenterY),
                _v2.set(hurtWidth, hurtHeight, hurtWidth)
              );
              const hit = _playerRay.intersectBox(_playerBox, _hitPoint);

              // Low-profile stealth evasion bonus when crouched/sliding
              const stealthEvaded = (this.isCrouching || this.isSliding) && dist > 10 && Math.random() < 0.24;
              if (hit && hit.distanceTo(from) < def.range && !stealthEvaded) {
                const dmg = Math.round(def.damage * (Math.random() > 0.8 ? 1.5 : 1.0));
                this.damagePlayer(dmg);
                this.particleSystem.spawnHitSparks(hit, THREE.Object3D.DEFAULT_UP, true);
              }

              this.particleSystem.spawnTracer(
                from,
                _v1.copy(from).addScaledVector(dir, Math.min(dist, def.range)),
                0xf43f5e
              );
            }
          },
          (name, quote) => {
            this.broadcastChat(name, quote);
          },
          (bot, element, targetPos) => {
            this.handleBotElementalCast(bot, element, targetPos);
          },
          (bot, element) => {
            this.triggerDomainExpansion(bot.config.skin.name, false, element, bot.position);
          }
        );
      }
    });

    // 10. Frame Counter & Live Metrics
    this.fpsFrameCounter++;
    if (curTime - this.lastFpsCalcTime >= 0.4) {
      this.currentFps = Math.max(1, Math.min(144, Math.round(this.fpsFrameCounter / (curTime - this.lastFpsCalcTime))));
      this.fpsFrameCounter = 0;
      this.lastFpsCalcTime = curTime;
      this.currentPing = 12 + Math.floor(Math.random() * 4);
    }

    // 11. Throttled HUD Updates to React (10Hz eliminates React DOM re-render lag)
    this.hudThrottleTimer -= dt;
    if (this.onHUDUpdate && (this.hudThrottleTimer <= 0 || this.forceHudUpdateNext)) {
      this.hudThrottleTimer = 0.1;
      this.forceHudUpdateNext = false;

      const elapsedSec = Math.max(0, Math.floor((Date.now() - this.matchStartTime) / 1000));
      const aliveRivals = this.rivals.filter((r) => r.isAlive).length;
      const curWep = this.playerWeapons[this.activeWeaponIndex];
      const reloadProg =
        curWep && curWep.isReloading && curWep.def.reloadTime > 0
          ? Math.min(1, Math.max(0, (curTime - curWep.reloadStartTime) / curWep.def.reloadTime))
          : 0;

      const horizSpeed = Math.hypot(this.playerVelocity.x, this.playerVelocity.z);
      const baseGap = curWep ? Math.min(34, 8 + curWep.def.spread * 280) : 12;
      const spreadPx = Math.round(
        Math.max(
          5,
          Math.min(
            44,
            baseGap *
              (this.isAimingADS ? (curWep?.def?.adsSpreadMultiplier ?? 0.5) : 1.0) *
              (this.isCrouching || this.isSliding ? 0.65 : 1.0) *
              (!this.isPlayerGrounded ? 1.38 : 1 + Math.min(0.4, horizSpeed * 0.02))
          )
        )
      );

      this.onHUDUpdate({
        health: Math.round(this.playerHealth),
        maxHealth: this.playerMaxHealth,
        shield: Math.round(this.playerShield),
        maxShield: this.playerMaxShield,
        studs: Math.round(this.playerStuds),
        activeWeaponIndex: this.activeWeaponIndex,
        weapons: this.playerWeapons.map((w) => ({
          id: w.def.id,
          name: w.def.name,
          clip: w.currentClip,
          reserve: w.currentReserve,
          isReloading: w.isReloading,
        })),
        isBuildMode: this.isBuildMode,
        activeBuildType: this.activeBuildType,
        playerScore: this.playerScore,
        rivalScore: this.rivalScore,
        targetScore: this.targetScore,
        killfeed: [...this.killfeed],
        recentChat: this.recentChat.slice(-15),
        crosshairHit: this.hitmarkerTimer > 0,
        crosshairCrit: this.hitmarkerTimer > 0 && this.lastHitCrit,
        isSniperScoped:
          this.isAimingADS &&
          this.playerWeapons[this.activeWeaponIndex]?.def?.id === 'sniper',
        mode: this.gameMode,
        cameraMode: this.cameraMode,
        currentBiome: this.arena.currentBiome,
        dashCharges: this.dashCharges,
        maxDashCharges: this.maxDashCharges,
        dashCooldownPct:
          this.dashCharges >= this.maxDashCharges
            ? 1
            : Math.min(1, this.dashRechargeTimer / this.dashRechargeDuration),
        isSliding: this.isSliding,
        isCrouching: this.isCrouching,
        isInspecting: this.weaponInspectTimer > 0,
        reloadProgress: reloadProg,
        weaponSpreadPx: spreadPx,
        fps: this.currentFps,
        ping: this.currentPing,
        matchDuration: elapsedSec,
        activeRivalsCount: aliveRivals,
        playerElement: this.playerElement,
        unlockedRankIndex: this.isAdminOrOwner ? POWER_RANK_ORDER.length - 1 : this.unlockedRankIndex,
        isPowerLocked: this.isAdminOrOwner ? false : this.isPowerLocked,
        canUseGojo: this.canUseGojoToolkit(),
        canUseSukuna: this.canUseSukunaToolkit(),
        canUseFinalForm: this.canUseSssFinalForm(),
        finalFormActive: this.finalFormTimer > 0,
        finalFormVariant: this.activeFinalFormVariant || undefined,
        finalFormTimeRemaining: this.finalFormTimer,
        finalFormCooldown: this.finalFormCooldownTimer,
        elementCooldown: this.elementalCooldownTimer,
        elementMaxCooldown: this.elementalMaxCooldown,
        domainCooldown: this.domainCooldownTimer,
        domainMaxCooldown: this.domainMaxCooldown,
        gojoCooldown: this.gojoCooldownTimer,
        gojoBlueCooldown: this.gojoBlueCooldownTimer,
        gojoRedCooldown: this.gojoRedCooldownTimer,
        gojoInfinityCooldown: this.gojoInfinityCooldownTimer,
        gojoDomainCooldown: this.gojoDomainCooldownTimer,
        playerInfinityTimer: this.playerInfinityTimer,
        sukunaCooldown: this.sukunaCooldownTimer,
        sukunaDismantleCooldown: this.sukunaDismantleCooldownTimer,
        sukunaCleaveCooldown: this.sukunaCleaveCooldownTimer,
        sukunaFugaCooldown: this.sukunaFugaCooldownTimer,
        sukunaRctCooldown: this.sukunaRctCooldownTimer,
        sukunaDomainCooldown: this.sukunaDomainCooldownTimer,
        activeDomainName: this.activeDomain
          ? (ELEMENTAL_POWERS[this.activeDomain.element] || ELEMENTAL_POWERS.earth).domainName
          : undefined,
        activeDomainTimeRemaining: this.activeDomain ? this.activeDomain.timeRemaining : undefined,
        activeDomainOwner: this.activeDomain ? this.activeDomain.owner : undefined,
        activeDomainElement: this.activeDomain ? this.activeDomain.element : undefined,
        isPlayerFrozen: this.isPlayerFrozen,
        playerServerRole: this.playerServerRole,
        playerServerTask: this.playerServerTask,
        serverPlayers: this.getServerPlayersRoster(),
        isExtendedServer: this.gameMode === 'extended',
        trainingStats: {
          targetsHit: this.trainingTargetsHit,
          totalShots: this.trainingTotalShots,
          headshots: this.trainingHeadshots,
          accuracy:
            this.trainingTotalShots > 0
              ? Math.round((this.trainingTargetsHit / this.trainingTotalShots) * 100)
              : 100,
          targetSpeedMode: this.targetSpeedMode,
          drillActive: this.isDrillActive,
          drillTimeRemaining: Math.max(0, Math.ceil(this.drillTimeRemaining)),
          drillScore: this.drillScore,
          lastDrillResult: this.lastDrillResult,
        },
        adminState: {
          godMode: this.adminGodMode,
          infiniteAmmo: this.adminInfiniteAmmo,
          instaKill: this.adminInstaKill,
          infiniteStuds: this.adminInfiniteStuds,
          superSpeed: this.adminSuperSpeed,
          superJump: this.adminSuperJump,
          freezeBots: this.adminFreezeBots,
          lowGravity: this.adminLowGravity,
          flyMode: this.adminFlyMode,
        },
      });
    }

    // 12. Render Scene & Schedule Next Frame
    this.renderScene();
    this.scheduleNextFrame();
  };

  private renderScene() {
    if (this.renderer) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.ctx2d) {
      this.render2DFallback();
    }
  }

  private render2DFallback() {
    const ctx = this.ctx2d;
    if (!ctx) return;

    const w = this.canvas.width || window.innerWidth || 800;
    const h = this.canvas.height || window.innerHeight || 600;

    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(_projCamDir);

    const biomeCfg = getSafeBiome(this.arena?.currentBiome);
    const skyHex = `#${biomeCfg.theme.skyColor.toString(16).padStart(6, '0')}`;
    const accentHex = biomeCfg.theme.accentColor;
    const pillarHex = `#${biomeCfg.pillarColorHex.toString(16).padStart(6, '0')}`;

    // Horizon-adjusted sky & ground gradient + 2D camera shake transform
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    const shakePxX = this.currentShakeX * w * 0.45;
    const shakePxY = this.currentShakeY * h * 0.45;
    if (
      Math.abs(shakePxX) > 0.05 ||
      Math.abs(shakePxY) > 0.05 ||
      Math.abs(this.currentShakeRoll) > 0.0005
    ) {
      ctx.translate(w * 0.5 + shakePxX, h * 0.5 + shakePxY);
      ctx.rotate(this.currentShakeRoll * 0.65);
      ctx.translate(-w * 0.5, -h * 0.5);
    }

    const horizonY = Math.max(
      -h * 0.5,
      Math.min(h * 1.5, h * 0.5 + Math.tan(this.camera.rotation.x) * h * 0.55)
    );

    const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizonY));
    skyGrad.addColorStop(0, '#020617');
    skyGrad.addColorStop(1, skyHex);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    const groundGrad = ctx.createLinearGradient(0, Math.max(0, horizonY), 0, h);
    groundGrad.addColorStop(0, '#0f172a');
    groundGrad.addColorStop(1, '#020617');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, Math.max(0, horizonY), w, Math.max(0, h - horizonY));

    // Helper: Project 3D world point to 2D canvas screen point (in front of camera)
    const projectPoint = (wx: number, wy: number, wz: number): { x: number; y: number; dist: number } | null => {
      _projToObj.set(wx - this.camera.position.x, wy - this.camera.position.y, wz - this.camera.position.z);
      const depth = _projToObj.dot(_projCamDir);
      if (depth <= 0.35) return null;
      _projVec.set(wx, wy, wz).project(this.camera);
      return {
        x: (_projVec.x * 0.5 + 0.5) * w,
        y: (-_projVec.y * 0.5 + 0.5) * h,
        dist: depth,
      };
    };

    // Draw arena floor grid lines
    ctx.strokeStyle = `${accentHex}44`;
    ctx.lineWidth = 1;
    const gridExtent = 45;
    const gridStep = 9;
    for (let g = -gridExtent; g <= gridExtent; g += gridStep) {
      const a = projectPoint(g, 0, -gridExtent);
      const b = projectPoint(g, 0, gridExtent);
      if (a && b) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      const c = projectPoint(-gridExtent, 0, g);
      const d = projectPoint(gridExtent, 0, g);
      if (c && d) {
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
      }
    }

    // Collect depth-sorted drawables
    const drawables: { dist: number; draw: () => void }[] = [];
    const scaleFactor = h * 0.9;

    // Arena obstacles / walls
    if (this.arena?.collisionBoxes) {
      for (const col of this.arena.collisionBoxes) {
        if (col.type === 'floor') continue;
        const cx = (col.box.min.x + col.box.max.x) * 0.5;
        const cy = (col.box.min.y + col.box.max.y) * 0.5;
        const cz = (col.box.min.z + col.box.max.z) * 0.5;
        const bw = col.box.max.x - col.box.min.x;
        const bh = col.box.max.y - col.box.min.y;
        const bz = col.box.max.z - col.box.min.z;
        const p = projectPoint(cx, cy, cz);
        if (!p || p.dist > 140) continue;
        const span = Math.max(bw, bz);
        const sw = Math.max(6, (span / p.dist) * scaleFactor);
        const sh = Math.max(6, (bh / p.dist) * scaleFactor);
        drawables.push({
          dist: p.dist,
          draw: () => {
            ctx.fillStyle = pillarHex;
            ctx.strokeStyle = `${accentHex}99`;
            ctx.lineWidth = 1.5;
            ctx.fillRect(p.x - sw * 0.5, p.y - sh * 0.5, sw, sh);
            ctx.strokeRect(p.x - sw * 0.5, p.y - sh * 0.5, sw, sh);
          },
        });
      }
    }

    // Bounce pads
    if (this.arena?.bouncePads) {
      for (const pad of this.arena.bouncePads) {
        const p = projectPoint(pad.position.x, pad.position.y + 0.15, pad.position.z);
        if (!p) continue;
        const r = Math.max(6, (1.8 / p.dist) * scaleFactor);
        drawables.push({
          dist: p.dist,
          draw: () => {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, r, r * 0.4, 0, 0, Math.PI * 2);
            ctx.fillStyle = '#06b6d4aa';
            ctx.fill();
            ctx.strokeStyle = '#67e8f9';
            ctx.lineWidth = 2;
            ctx.stroke();
          },
        });
      }
    }

    // Built walls/ramps/floors
    if (this.buildingSystem?.pieces) {
      for (const piece of this.buildingSystem.pieces.values()) {
        const p = projectPoint(piece.position.x, piece.position.y + GRID_SIZE * 0.5, piece.position.z);
        if (!p) continue;
        const size = Math.max(10, (GRID_SIZE / p.dist) * scaleFactor);
        drawables.push({
          dist: p.dist,
          draw: () => {
            ctx.fillStyle = piece.ownerId === 'player' ? '#0284c788' : '#b4530988';
            ctx.strokeStyle = piece.ownerId === 'player' ? '#38bdf8' : '#fbbf24';
            ctx.lineWidth = 2;
            ctx.fillRect(p.x - size * 0.5, p.y - size * 0.5, size, size);
            ctx.strokeRect(p.x - size * 0.5, p.y - size * 0.5, size, size);
          },
        });
      }
    }

    // Training practice targets
    if (this.arena?.targets) {
      for (const t of this.arena.targets) {
        if (t.isDown) continue;
        const pos = t.root.position;
        const p = projectPoint(pos.x, pos.y + 1.8, pos.z);
        if (!p) continue;
        const r = Math.max(6, (0.9 / p.dist) * scaleFactor);
        drawables.push({
          dist: p.dist,
          draw: () => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fillStyle = t.isGoldenBonus ? '#facc15' : '#ef4444';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(p.x, p.y, r * 0.5, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.fill();
          },
        });
      }
    }

    // Helper to draw a character avatar in 2D projected space
    const drawCharacterAvatar = (
      x: number,
      y: number,
      z: number,
      bodyColor: string,
      headColor: string,
      label: string,
      hpRatio: number,
      isEnemy: boolean,
      finalFormVariant?: SssFinalFormVariant | null
    ) => {
      const p = projectPoint(x, y + 1.5, z);
      if (!p) return;
      const bodyH = Math.max(18, (2.4 / p.dist) * scaleFactor);
      const bodyW = bodyH * 0.52;
      drawables.push({
        dist: p.dist,
        draw: () => {
          // 2D Final Form blazing golden celestial aura, orbiting stars & wings
          if (finalFormVariant) {
            const wingColor = finalFormVariant === 'gojo' ? '#c084fc' : '#f97316';
            const nowSec = performance.now() * 0.0025;
            ctx.save();
            // Concentric golden shockwave aura rings
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y - bodyH * 0.2, bodyH * (0.72 + Math.sin(nowSec * 2.2) * 0.05), 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(254, 240, 138, 0.5)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y - bodyH * 0.2, bodyH * 0.9, 0, Math.PI * 2);
            ctx.stroke();

            // Orbiting golden cosmic stars
            for (let sIdx = 0; sIdx < 6; sIdx++) {
              const ang = nowSec * (sIdx % 2 === 0 ? 1.4 : -1.1) + (sIdx / 6) * Math.PI * 2;
              const sx = p.x + Math.cos(ang) * bodyH * 0.82;
              const sy = p.y - bodyH * 0.2 + Math.sin(ang) * bodyH * 0.56;
              const sr = Math.max(3, bodyH * 0.07);
              ctx.fillStyle = sIdx % 2 === 0 ? '#fffbeb' : '#facc15';
              ctx.beginPath();
              ctx.moveTo(sx, sy - sr * 1.4);
              ctx.lineTo(sx + sr * 0.45, sy - sr * 0.45);
              ctx.lineTo(sx + sr * 1.4, sy);
              ctx.lineTo(sx + sr * 0.45, sy + sr * 0.45);
              ctx.lineTo(sx, sy + sr * 1.4);
              ctx.lineTo(sx - sr * 0.45, sy + sr * 0.45);
              ctx.lineTo(sx - sr * 1.4, sy);
              ctx.lineTo(sx - sr * 0.45, sy - sr * 0.45);
              ctx.closePath();
              ctx.fill();
            }

            ctx.fillStyle = `${wingColor}66`;
            ctx.beginPath();
            ctx.moveTo(p.x - bodyW * 0.4, p.y - bodyH * 0.25);
            ctx.lineTo(p.x - bodyW * 1.9, p.y - bodyH * 0.75);
            ctx.lineTo(p.x - bodyW * 1.3, p.y + bodyH * 0.05);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(p.x + bodyW * 0.4, p.y - bodyH * 0.25);
            ctx.lineTo(p.x + bodyW * 1.9, p.y - bodyH * 0.75);
            ctx.lineTo(p.x + bodyW * 1.3, p.y + bodyH * 0.05);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          // Torso
          ctx.fillStyle = bodyColor;
          ctx.fillRect(p.x - bodyW * 0.5, p.y - bodyH * 0.35, bodyW, bodyH * 0.65);
          ctx.strokeStyle = isEnemy ? '#f87171' : '#38bdf8';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(p.x - bodyW * 0.5, p.y - bodyH * 0.35, bodyW, bodyH * 0.65);

          // Head
          const headR = bodyW * 0.42;
          ctx.beginPath();
          ctx.arc(p.x, p.y - bodyH * 0.55, headR, 0, Math.PI * 2);
          ctx.fillStyle = headColor;
          ctx.fill();
          ctx.stroke();

          // Nameplate & HP bar
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = isEnemy ? '#fecaca' : '#bae6fd';
          ctx.fillText(label, p.x, p.y - bodyH * 0.85);

          const barW = Math.max(32, bodyW * 1.4);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(p.x - barW * 0.5, p.y - bodyH * 0.78, barW, 4);
          ctx.fillStyle = isEnemy ? '#ef4444' : '#22c55e';
          ctx.fillRect(p.x - barW * 0.5, p.y - bodyH * 0.78, barW * Math.max(0, Math.min(1, hpRatio)), 4);
        },
      });
    };

    // Title screen showcase or Third-person player character
    if (this.gameState === 'title') {
      drawCharacterAvatar(
        0,
        0,
        0,
        this.playerSkin.torsoColor,
        this.playerSkin.headColor,
        this.playerName,
        1,
        false,
        this.titleFinalFormPreview
      );
    } else if (this.cameraMode === 'tps') {
      drawCharacterAvatar(
        this.playerPosition.x,
        this.playerPosition.y,
        this.playerPosition.z,
        this.playerSkin.torsoColor,
        this.playerSkin.headColor,
        this.playerName,
        this.playerHealth / Math.max(1, this.playerMaxHealth),
        false,
        this.activeFinalFormVariant
      );
    }

    // Rival bots
    for (const bot of this.rivals) {
      if (!bot.isAlive) continue;
      drawCharacterAvatar(
        bot.position.x,
        bot.position.y,
        bot.position.z,
        bot.config.skin.torsoColor,
        bot.config.skin.headColor,
        bot.config.skin.name,
        bot.health / Math.max(1, bot.maxHealth),
        true,
        bot.character.isFinalFormActive ? bot.character.finalFormVariant : null
      );
    }

    // Active rockets & elemental projectiles
    for (const r of this.activeRockets) {
      const p = projectPoint(r.mesh.position.x, r.mesh.position.y, r.mesh.position.z);
      if (!p) continue;
      const rad = Math.max(4, (0.45 / p.dist) * scaleFactor);
      drawables.push({
        dist: p.dist,
        draw: () => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fillStyle = '#fb923c';
          ctx.fill();
        },
      });
    }
    for (const shot of this.activeElementalShots) {
      const p = projectPoint(shot.mesh.position.x, shot.mesh.position.y, shot.mesh.position.z);
      if (!p) continue;
      const rad = Math.max(5, (0.65 / p.dist) * scaleFactor);
      drawables.push({
        dist: p.dist,
        draw: () => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fillStyle = ELEMENTAL_POWERS[shot.element]?.color || '#38bdf8';
          ctx.fill();
        },
      });
    }

    // Render back-to-front
    drawables.sort((a, b) => b.dist - a.dist);
    for (const item of drawables) {
      item.draw();
    }

    // First-person weapon silhouette when playing in FPS
    if (this.gameState === 'playing' && this.cameraMode === 'fps') {
      const recoilPx = this.playerCharacter ? this.playerCharacter.shootRecoil * 28 : 0;
      const wx = w * 0.68 + recoilPx * 0.4;
      const wy = h * 0.72 + recoilPx;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(0, 0, 180, 36);
      ctx.strokeRect(0, 0, 180, 36);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(28, 34, 34, 70);
      if (this.muzzleFlashTimer > 0) {
        ctx.beginPath();
        ctx.arc(-8, 16, 26, 0, Math.PI * 2);
        ctx.fillStyle = '#fde047cc';
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();

    // Non-blocking 2D compatibility notice
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(12, h - 34, 246, 22);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.strokeRect(12, h - 34, 246, 22);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('2D Compatibility Renderer Active', 20, h - 19);
  }

  // Compute height of a sloped built ramp at world (x, z)
  private getRampSurfaceHeight(x: number, z: number, piecePos: THREE.Vector3, rotY: number): number | null {
    const dx = x - piecePos.x;
    const dz = z - piecePos.z;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const localX = dx * cosR - dz * sinR;
    const localZ = dx * sinR + dz * cosR;
    const half = GRID_SIZE * 0.5 + 0.3;
    if (Math.abs(localX) > half || Math.abs(localZ) > half) return null;
    const t = THREE.MathUtils.clamp((localX + GRID_SIZE * 0.5) / GRID_SIZE, 0, 1);
    return piecePos.y + t * GRID_SIZE;
  }

  private updatePlayerMovement(dt: number) {
    // If player is frozen by Cryo/Ice element, lock movement!
    if (this.isPlayerFrozen) {
      this.playerFreezeTimer -= dt;
      if (this.playerFreezeTimer <= 0) {
        this.isPlayerFrozen = false;
      }
      this.playerVelocity.x = 0;
      this.playerVelocity.z = 0;
      this.playerCharacter.updateAnimation(dt, false, false);
      return;
    }

    // Burn effect tick
    if (this.playerBurnTimer > 0) {
      this.playerBurnTimer -= dt;
      _v1.copy(this.playerPosition).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.2);
      this.particleSystem.spawnHitSparks(_v1, THREE.Object3D.DEFAULT_UP, true);
    }

    const shiftHeld = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const crouchHeld = shiftHeld || this.mobileCrouchToggle;
    if (!crouchHeld && !this.mobileSlideToggle) {
      this.isCrouching = false;
      this.isSliding = false;
      this.slideTimer = 0;
    } else if (crouchHeld && !this.isSliding) {
      this.isCrouching = true;
    }

    const curWepDef = this.playerWeapons[this.activeWeaponIndex]?.def;
    const wepMoveMult = curWepDef?.moveSpeedMultiplier ?? 1.0;

    // Base RIVALS movement speed + Element + Weapon Weight + Crouch/ADS modifiers
    let baseSpeed = 10.6 * this.adminSuperSpeed * wepMoveMult;
    if (this.playerElement === 'lightning') baseSpeed *= 1.25;
    else baseSpeed *= 1.18;
    if (this.isAimingADS) baseSpeed *= 0.72;
    if (this.isCrouching && !this.isSliding) baseSpeed *= 0.58;
    if (this.isGliding) baseSpeed *= 1.35;
    if (this.finalFormTimer > 0) baseSpeed *= 1.35;

    const forward = _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const right = _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

    const wishDir = _wishDir.set(0, 0, 0);
    if (this.keys['KeyW']) wishDir.add(forward);
    if (this.keys['KeyS']) wishDir.sub(forward);
    if (this.keys['KeyD']) wishDir.add(right);
    if (this.keys['KeyA']) wishDir.sub(right);
    if (this.touchMoveDir.y !== 0) wishDir.addScaledVector(forward, this.touchMoveDir.y);
    if (this.touchMoveDir.x !== 0) wishDir.addScaledVector(right, this.touchMoveDir.x);

    // 1. Dash Burst Override (0.18s directional impulse)
    if (this.dashBurstTimer > 0) {
      const dashSpeed = 27.5 * this.adminSuperSpeed;
      this.playerVelocity.x = this.dashDir.x * dashSpeed;
      this.playerVelocity.z = this.dashDir.z * dashSpeed;
    } else if (this.isSliding && this.slideTimer > 0) {
      // 2. Kinetic Knee-Slide Decay + Tackle Impact + Ground Sparks
      this.slideTimer -= dt;
      const slideT = Math.max(0, this.slideTimer / 0.78);
      const slideSpeed = (11.5 + 9.2 * slideT) * this.adminSuperSpeed;
      if (wishDir.lengthSq() > 0.01) {
        wishDir.normalize();
        this.slideDir.lerp(wishDir, Math.min(1, dt * 2.5)).normalize();
      }
      this.playerVelocity.x = this.slideDir.x * slideSpeed;
      this.playerVelocity.z = this.slideDir.z * slideSpeed;

      this.performKneeSlideAttack();

      if (this.isPlayerGrounded) {
        this.slideSparkAccum += dt;
        if (this.slideSparkAccum >= 0.042) {
          this.slideSparkAccum = 0;
          this.particleSystem.spawnSlideSkid(this.playerPosition, this.slideDir, false);
        }
      }

      if (this.slideTimer <= 0) {
        this.isSliding = false;
        this.mobileSlideToggle = false;
        this.isCrouching = crouchHeld;
      }
    } else if (wishDir.lengthSq() > 0) {
      // 3. Responsive Ground Sprint, Quiet Crouch-Walk & Air-Strafing Acceleration
      wishDir.normalize();
      if (this.isPlayerGrounded) {
        this.playerVelocity.x = THREE.MathUtils.damp(this.playerVelocity.x, wishDir.x * baseSpeed, 18, dt);
        this.playerVelocity.z = THREE.MathUtils.damp(this.playerVelocity.z, wishDir.z * baseSpeed, 18, dt);
      } else {
        // Air-strafe: preserves momentum above baseSpeed (e.g., from Slide-Jump!) while allowing directional curve
        const targetAirX = wishDir.x * Math.max(baseSpeed, Math.hypot(this.playerVelocity.x, this.playerVelocity.z));
        const targetAirZ = wishDir.z * Math.max(baseSpeed, Math.hypot(this.playerVelocity.x, this.playerVelocity.z));
        this.playerVelocity.x = THREE.MathUtils.damp(this.playerVelocity.x, targetAirX, 5.2, dt);
        this.playerVelocity.z = THREE.MathUtils.damp(this.playerVelocity.z, targetAirZ, 5.2, dt);
      }
    } else {
      const friction = this.isPlayerGrounded ? 16 : 1.5;
      this.playerVelocity.x = THREE.MathUtils.damp(this.playerVelocity.x, 0, friction, dt);
      this.playerVelocity.z = THREE.MathUtils.damp(this.playerVelocity.z, 0, friction, dt);
    }

    // Gravity, Wind Gliding, or Admin Flight
    if (this.adminFlyMode) {
      if (this.keys['Space']) {
        this.playerVelocity.y = 14 * this.adminSuperSpeed;
      } else if (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.keys['KeyC']) {
        this.playerVelocity.y = -14 * this.adminSuperSpeed;
      } else {
        this.playerVelocity.y = THREE.MathUtils.damp(this.playerVelocity.y, 0, 10, dt);
      }
      this.isPlayerGrounded = true;
    } else {
      let grav = this.adminLowGravity ? 9 : 29;
      if (this.isGliding && this.playerVelocity.y < 0) {
        grav = 5;
        if (this.playerVelocity.y < -3.5) {
          this.playerVelocity.y = -3.5;
        }
      }
      this.playerVelocity.y -= grav * dt;
    }

    const prevVelY = this.playerVelocity.y;
    const nextPos = _nextPos.copy(this.playerPosition).addScaledVector(this.playerVelocity, dt);

    // Horizontal Push-Out & Step-Up with stance-adjusted height (allows crouching/sliding under low gaps)
    const playerRadius = 0.65;
    const playerHeight = this.isSliding ? 1.18 : this.isCrouching ? 1.55 : 2.4;
    const pushOutBox = (box: THREE.Box3) => {
      if (
        nextPos.y < box.max.y - 0.75 &&
        nextPos.y + playerHeight > box.min.y &&
        nextPos.x > box.min.x - playerRadius &&
        nextPos.x < box.max.x + playerRadius &&
        nextPos.z > box.min.z - playerRadius &&
        nextPos.z < box.max.z + playerRadius
      ) {
        const penLeft = nextPos.x - (box.min.x - playerRadius);
        const penRight = box.max.x + playerRadius - nextPos.x;
        const penBack = nextPos.z - (box.min.z - playerRadius);
        const penFront = box.max.z + playerRadius - nextPos.z;
        const minPen = Math.min(penLeft, penRight, penBack, penFront);
        if (minPen === penLeft) {
          nextPos.x = box.min.x - playerRadius;
          this.playerVelocity.x = Math.min(0, this.playerVelocity.x);
        } else if (minPen === penRight) {
          nextPos.x = box.max.x + playerRadius;
          this.playerVelocity.x = Math.max(0, this.playerVelocity.x);
        } else if (minPen === penBack) {
          nextPos.z = box.min.z - playerRadius;
          this.playerVelocity.z = Math.min(0, this.playerVelocity.z);
        } else {
          nextPos.z = box.max.z + playerRadius;
          this.playerVelocity.z = Math.max(0, this.playerVelocity.z);
        }
      }
    };

    for (const cb of this.arena.collisionBoxes) {
      if (cb.type === 'wall') pushOutBox(cb.box);
    }
    this.buildingSystem.pieces.forEach((piece) => {
      if (piece.type === 'wall') pushOutBox(piece.colliderBox);
    });

    // Collision with Arena Bounce Pads (Spring launch!)
    this.arena.bouncePads.forEach((bp) => {
      if (bp.box.containsPoint(nextPos)) {
        this.playerVelocity.set(bp.launchVector.x, bp.launchVector.y, bp.launchVector.z);
        this.isPlayerGrounded = false;
        this.jumpCount = 1;
        this.wallKickUsed = false;
        soundManager.playBouncePad();
      }
    });

    // Collision with Built Bounce Pads
    this.buildingSystem.pieces.forEach((piece) => {
      if (piece.type === 'bouncePad' && piece.colliderBox.containsPoint(nextPos)) {
        this.playerVelocity.y = 22;
        this.playerVelocity.x += -Math.sin(piece.rotationY) * 14;
        this.playerVelocity.z += -Math.cos(piece.rotationY) * 14;
        this.isPlayerGrounded = false;
        this.jumpCount = 1;
        this.wallKickUsed = false;
        soundManager.playBouncePad();
      }
    });

    // Ground height resolution: Arena Floors + Step-Up Cover + Built Floors + Smooth Ramp Slope
    let groundY = 0;
    this.arena.collisionBoxes.forEach((cb) => {
      if (
        nextPos.x >= cb.box.min.x - 0.3 &&
        nextPos.x <= cb.box.max.x + 0.3 &&
        nextPos.z >= cb.box.min.z - 0.3 &&
        nextPos.z <= cb.box.max.z + 0.3 &&
        this.playerPosition.y >= cb.box.max.y - 0.78
      ) {
        groundY = Math.max(groundY, cb.box.max.y);
      }
    });

    this.buildingSystem.pieces.forEach((piece) => {
      if (piece.type === 'floor' || piece.type === 'bouncePad') {
        if (
          nextPos.x >= piece.colliderBox.min.x - 0.2 &&
          nextPos.x <= piece.colliderBox.max.x + 0.2 &&
          nextPos.z >= piece.colliderBox.min.z - 0.2 &&
          nextPos.z <= piece.colliderBox.max.z + 0.2 &&
          this.playerPosition.y >= piece.colliderBox.max.y - 0.8
        ) {
          groundY = Math.max(groundY, piece.colliderBox.max.y);
        }
      } else if (piece.type === 'ramp') {
        const rampY = this.getRampSurfaceHeight(nextPos.x, nextPos.z, piece.position, piece.rotationY);
        if (rampY !== null && this.playerPosition.y >= rampY - 0.95) {
          groundY = Math.max(groundY, rampY);
        }
      }
    });

    if (nextPos.y <= groundY) {
      nextPos.y = groundY;
      if (!this.wasPlayerGrounded && prevVelY < -6) {
        this.landingDip = Math.min(0.24, Math.abs(prevVelY) * 0.011);
      }
      this.playerVelocity.y = 0;
      this.isPlayerGrounded = true;
      this.coyoteTimer = 0.13;
      this.wallKickUsed = false;
      this.isGliding = false;
      this.jumpCount = 0;
    } else if (this.adminFlyMode) {
      this.isPlayerGrounded = true;
      this.coyoteTimer = 0.13;
    } else {
      this.isPlayerGrounded = false;
      if (this.coyoteTimer > 0) {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }
    }
    this.wasPlayerGrounded = this.isPlayerGrounded;

    // Arena boundary clamp
    if (nextPos.y < -15) {
      this.damagePlayer(45);
      nextPos.set(0, 1, -18);
      this.playerVelocity.set(0, 0, 0);
    } else {
      nextPos.x = Math.max(-31, Math.min(31, nextPos.x));
      nextPos.z = Math.max(-31, Math.min(31, nextPos.z));
    }

    this.playerPosition.copy(nextPos);

    // Update Player Character Mesh & Articulated Combat Animation States
    this.playerCharacter.root.position.copy(this.playerPosition);
    this.playerCharacter.root.rotation.y = this.playerYaw + Math.PI;
    this.playerCharacter.isSliding = this.isSliding;
    this.playerCharacter.slideProgress = this.isSliding
      ? Math.max(0, Math.min(1, 1 - this.slideTimer / 0.78))
      : 0;
    if (this.isSliding && this.slideDir.lengthSq() > 0.01) {
      const fwdDot = this.slideDir.dot(forward);
      const rightDot = this.slideDir.dot(right);
      this.playerCharacter.slideYawOffset = Math.atan2(rightDot, Math.max(0.25, fwdDot));
    } else {
      this.playerCharacter.slideYawOffset = 0;
    }
    this.playerCharacter.isCrouching = this.isCrouching;
    this.playerCharacter.isGrounded = this.isPlayerGrounded;
    this.playerCharacter.isReloading = Boolean(
      this.playerWeapons[this.activeWeaponIndex]?.isReloading
    );
    const horizSpeed = Math.hypot(this.playerVelocity.x, this.playerVelocity.z);
    this.playerCharacter.moveSpeedRatio = horizSpeed / 10.6;
    const isMoving = wishDir.lengthSq() > 0 || horizSpeed > 1.2;
    this.playerCharacter.updateAnimation(dt, isMoving, this.isAimingADS);
  }

  private updateCamera(dt: number) {
    if (this.finalFormCamSpinTimer > 0) {
      this.finalFormCamSpinTimer = Math.max(0, this.finalFormCamSpinTimer - dt);
    }
    const isSpinning = this.finalFormCamSpinTimer > 0;
    const spinProgress = isSpinning
      ? 1 - this.finalFormCamSpinTimer / Math.max(0.01, this.finalFormCamSpinDuration)
      : 0;

    // 1. Dynamic RIVALS Speed + ADS + Awakening Spin FOV (Only rebuild projection matrix when FOV changes!)
    const curWep = this.playerWeapons[this.activeWeaponIndex];
    const horizSpeed = Math.hypot(this.playerVelocity.x, this.playerVelocity.z);
    const speedFovBoost = Math.min(7.5, Math.max(0, horizSpeed - 10) * 0.55);
    let targetFov = 75 + speedFovBoost + (this.dashBurstTimer > 0 ? 8.5 : this.isSliding ? 4.5 : 0);
    if (isSpinning) {
      targetFov = 76 + Math.sin(spinProgress * Math.PI) * 14;
    } else if (this.isAimingADS && !this.isBuildMode) {
      targetFov = curWep?.def?.adsFov ?? 54;
    }
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.01) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    // 2. Smooth Eye Height + Landing Impact Dip
    const targetEye = this.isSliding ? 1.04 : this.isCrouching ? 1.45 : 2.1;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEye, 18, dt);
    this.landingDip = THREE.MathUtils.damp(this.landingDip, 0, 14, dt);

    // 3. Strafe & Directional Roblox Slide Camera Roll
    const forwardVec = _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    const rightVec = _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    const strafeInput =
      (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0) + this.touchMoveDir.x;
    const slideLateral = this.isSliding ? this.slideDir.dot(rightVec) : 0;
    const slideForwardness = this.isSliding ? this.slideDir.dot(forwardVec) : 0;
    const targetRoll =
      (this.isSliding ? -slideLateral * 0.082 + slideForwardness * 0.042 : 0) -
      strafeInput * 0.022;
    this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 13, dt);

    // Screen Shake Trauma & Godslayer Blast envelope decay (Pitch, Yaw, Roll + 2D sync)
    this.trauma = THREE.MathUtils.damp(this.trauma, 0, 6.2, dt);
    this.godBlastTrauma = THREE.MathUtils.damp(this.godBlastTrauma, 0, 7.5, dt);
    const baseAngle = this.trauma * this.trauma * 0.088;
    const godAngle = this.godBlastTrauma * this.godBlastTrauma * 0.16;
    const totalAngle = baseAngle + godAngle;
    const rollEnv =
      this.trauma * this.trauma * 0.055 + this.godBlastTrauma * this.godBlastTrauma * 0.11;

    this.currentShakeX = (Math.random() - 0.5) * totalAngle;
    this.currentShakeY = (Math.random() - 0.5) * totalAngle;
    this.currentShakeRoll =
      (this.shakeRollSign * 0.45 + (Math.random() - 0.5) * 1.1) * rollEnv;

    // Ensure 3D character visibility swaps cleanly into 360-degree spin even from FPS mode
    const shouldShowCharacter3D = this.cameraMode === 'tps' || isSpinning || this.gameState === 'title';
    if (this.playerCharacter.root.visible !== shouldShowCharacter3D) {
      this.playerCharacter.root.visible = shouldShowCharacter3D;
      this.playerCharacter.setFinalFormAuraDetail(shouldShowCharacter3D);
    }

    if (this.cameraMode === 'fps' && !isSpinning) {
      const isScoped =
        this.isAimingADS &&
        !this.isBuildMode &&
        curWep?.def?.id === 'sniper';

      // First Person: eye level with smooth crouch/slide/landing damping
      this.camera.position.set(
        this.playerPosition.x,
        this.playerPosition.y + this.currentEyeHeight - this.landingDip,
        this.playerPosition.z
      );
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.playerYaw + this.currentShakeX;
      this.camera.rotation.x = this.playerPitch + this.currentShakeY;
      this.camera.rotation.z = this.cameraRoll + this.currentShakeRoll;

      // First-Person Viewmodel Rig Animation (Arms + Weapon + Muzzle Flash)
      this.fpsWeaponHolder.visible = !isScoped && !this.isBuildMode;

      this.weaponSwayX = THREE.MathUtils.damp(this.weaponSwayX, 0, 10, dt);
      this.weaponSwayY = THREE.MathUtils.damp(this.weaponSwayY, 0, 10, dt);

      if (this.isPlayerGrounded && horizSpeed > 1.5 && !this.isSliding) {
        this.weaponWalkBob += dt * Math.min(16, horizSpeed * 1.15);
      }
      const crouchBobMult = this.isCrouching && !this.isSliding ? 0.45 : 1.0;
      const bobScale = (this.isAimingADS ? 0.004 : 0.014) * crouchBobMult;
      const bobX = Math.cos(this.weaponWalkBob * 0.5) * bobScale * (horizSpeed > 1.5 ? 1 : 0);
      const bobY = Math.abs(Math.sin(this.weaponWalkBob)) * bobScale * (horizSpeed > 1.5 ? 1 : 0);
      const breathe = Math.sin(Date.now() * 0.0038) * 0.006;

      // Equip Draw-Up, Reload Dip, Katana Deflect Guard, ADS Centering & Weapon Inspect
      const equipPct = this.weaponEquipTimer > 0 && curWep ? this.weaponEquipTimer / curWep.def.equipTime : 0;
      const isReloading = Boolean(curWep?.isReloading);
      const isKatana = curWep?.def?.id === 'katana';
      const slideNorm = this.isSliding ? Math.max(0, Math.min(1, 1 - this.slideTimer / 0.78)) : 0;
      const slideEntrySnap = this.isSliding
        ? Math.sin(Math.min(1, slideNorm / 0.22) * Math.PI * 0.5) *
          (slideNorm > 0.84 ? 1 - (slideNorm - 0.84) / 0.16 : 1)
        : 0;
      const slideSkidRumble =
        this.isSliding && this.isPlayerGrounded ? Math.sin(slideNorm * 40) * 0.0045 : 0;

      let targetPosX = this.weaponSwayX + bobX - slideEntrySnap * 0.045;
      let targetPosY =
        breathe +
        this.weaponSwayY -
        bobY -
        this.landingDip * 0.35 -
        equipPct * 0.24 -
        slideEntrySnap * 0.085 +
        slideSkidRumble;
      let targetPosZ = this.playerCharacter.shootRecoil * 0.14 - slideEntrySnap * 0.05;
      let targetRotX =
        this.playerCharacter.shootRecoil * 0.45 -
        equipPct * 0.45 +
        slideEntrySnap * 0.09;
      let targetRotY = this.weaponSwayX * 0.8 - slideEntrySnap * 0.08;
      let targetRotZ = slideEntrySnap * 0.54;

      if (isReloading) {
        targetPosY -= 0.16;
        targetRotX -= 0.45;
        targetRotZ += 0.38;
      } else if (this.weaponInspectTimer > 0) {
        const p = 1 - this.weaponInspectTimer / 1.6;
        const wave = Math.sin(p * Math.PI);
        targetPosX -= 0.16 * wave;
        targetPosY += 0.07 * wave;
        targetRotY += 0.85 * wave;
        targetRotZ -= 0.42 * wave;
        targetRotX += 0.2 * Math.sin(p * Math.PI * 2);
      } else if (this.isAimingADS && !this.isBuildMode) {
        if (isKatana) {
          // Katana RMB Deflect Guard Stance
          targetPosX = -0.18;
          targetPosY += 0.05;
          targetPosZ = 0.06;
          targetRotX = 0.22;
          targetRotZ = 0.68;
        } else {
          // Precision ADS Centering (lighter tactical cant while sliding so sight stays true!)
          targetPosX = -0.34 + this.weaponSwayX * 0.35;
          targetPosY = 0.07 + breathe * 0.3 - this.landingDip * 0.2 + slideSkidRumble * 0.4;
          targetPosZ = 0.08 + this.playerCharacter.shootRecoil * 0.08;
          targetRotZ = slideEntrySnap * 0.16;
        }
      } else if (isKatana && this.playerCharacter.meleeSwingAngle > 0.05) {
        const swing = Math.sin(this.playerCharacter.meleeSwingAngle * Math.PI);
        targetPosX -= swing * 0.45;
        targetPosZ -= swing * 0.25;
        targetRotY += swing * 1.1;
        targetRotZ -= swing * 0.7;
      }

      this.fpsWeaponHolder.position.x = THREE.MathUtils.damp(this.fpsWeaponHolder.position.x, targetPosX, 16, dt);
      this.fpsWeaponHolder.position.y = THREE.MathUtils.damp(this.fpsWeaponHolder.position.y, targetPosY, 16, dt);
      this.fpsWeaponHolder.position.z = THREE.MathUtils.damp(this.fpsWeaponHolder.position.z, targetPosZ, 16, dt);
      this.fpsWeaponHolder.rotation.x = THREE.MathUtils.damp(this.fpsWeaponHolder.rotation.x, targetRotX, 14, dt);
      this.fpsWeaponHolder.rotation.y = THREE.MathUtils.damp(this.fpsWeaponHolder.rotation.y, targetRotY, 14, dt);
      this.fpsWeaponHolder.rotation.z = THREE.MathUtils.damp(this.fpsWeaponHolder.rotation.z, targetRotZ, 14, dt);

      // Iconic Roblox FPS Extended Sliding Boot Peek in lower-left corner
      if (this.fpsSlideLegGroup) {
        const wantSlideLeg = this.isSliding && !isScoped && !this.isBuildMode ? 1 : 0;
        this.fpsSlideLegPop = THREE.MathUtils.damp(
          this.fpsSlideLegPop,
          wantSlideLeg,
          wantSlideLeg > 0 ? 19 : 16,
          dt
        );
        if (this.fpsSlideLegPop > 0.03) {
          this.fpsSlideLegGroup.visible = true;
          const p = this.fpsSlideLegPop;
          const legVib = this.isPlayerGrounded ? Math.sin(slideNorm * 42) * 0.01 : 0;
          this.fpsSlideLegGroup.position.set(
            -0.31 - slideLateral * 0.07,
            THREE.MathUtils.lerp(-0.98, -0.57, p) + legVib,
            THREE.MathUtils.lerp(0.18, -0.18, p)
          );
          this.fpsSlideLegGroup.rotation.set(
            0.22 * p + (1 - p) * -0.4,
            -0.18 - slideLateral * 0.22,
            0.12 - slideLateral * 0.1
          );
        } else {
          this.fpsSlideLegGroup.visible = false;
        }
      }
    } else {
      // Third Person or Cinematic 360-degree Awakening Spin View (works from both FPS & TPS!)
      this.fpsWeaponHolder.visible = false;
      if (this.fpsSlideLegGroup) {
        this.fpsSlideLegGroup.visible = false;
        this.fpsSlideLegPop = 0;
      }
      const easedSpin = spinProgress * spinProgress * (3 - 2 * spinProgress);
      const orbitYaw = this.playerYaw + (isSpinning ? easedSpin * Math.PI * 2 : 0);

      const camDist = (this.isAimingADS && !isSpinning ? 3.8 : 5.2) + (isSpinning ? Math.sin(spinProgress * Math.PI) * 2.8 : 0);
      const camHeight =
        (this.isSliding && !isSpinning ? 1.85 : this.isCrouching && !isSpinning ? 2.15 : 2.6) +
        (isSpinning ? Math.sin(spinProgress * Math.PI) * 1.25 : 0);
      const camSide = isSpinning ? 1.0 * (1 - Math.sin(spinProgress * Math.PI)) : 1.0;

      const forward = _forward.set(-Math.sin(orbitYaw), 0, -Math.cos(orbitYaw));
      const right = _right.set(Math.cos(orbitYaw), 0, -Math.sin(orbitYaw));

      const camTarget = _camTarget.copy(this.playerPosition)
        .addScaledVector(forward, -camDist)
        .addScaledVector(right, camSide);
      camTarget.y += camHeight;

      this.camera.position.copy(camTarget);
      if (isSpinning) {
        _v1.set(this.playerPosition.x, this.playerPosition.y + 2.05, this.playerPosition.z);
        this.camera.lookAt(_v1);
        this.camera.rotation.z += this.currentShakeRoll * 0.85;
      } else {
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = this.playerYaw + this.currentShakeX;
        this.camera.rotation.x = this.playerPitch + this.currentShakeY;
        this.camera.rotation.z = this.cameraRoll * 0.5 + this.currentShakeRoll * 0.85;
      }
    }
  }

  public dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.pendingFrameTimeout);
    this.clearActiveDomain();
    if (this.fpsRimPoints) {
      this.camera.remove(this.fpsRimPoints);
      this.fpsRimPoints.geometry.dispose();
      (this.fpsRimPoints.material as THREE.Material).dispose();
      this.fpsRimPoints = null;
    }
    this.cleanups.forEach((fn) => {
      try {
        fn();
      } catch {
        // Safe listener cleanup
      }
    });
    this.cleanups = [];
    try {
      if (this.renderer) {
        this.renderer.dispose();
        this.renderer.forceContextLoss?.();
      }
    } catch {
      // Safe context release cleanup
    }
  }
}
