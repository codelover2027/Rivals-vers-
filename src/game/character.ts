/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { FaceStyle, createRobloxFaceTexture, configureTexture } from './textures';
import { getGoldenStarTexture } from './particles';

export type HeadgearType = 'none' | 'headphones' | 'headband' | 'fedora' | 'crown' | 'helmet';
export type SssFinalFormVariant = 'gojo' | 'sukuna';

// Pre-allocated math objects for zero-GC 3D aura animations
const _auraMat4 = new THREE.Matrix4();
const _auraPos = new THREE.Vector3();
const _auraQuat = new THREE.Quaternion();
const _auraScale = new THREE.Vector3();
const _auraEuler = new THREE.Euler();
const _auraColor = new THREE.Color();
const _auraOrbitQuat = new THREE.Quaternion();
const _auraOrbitEuler = new THREE.Euler();
const _auraPalette = [0xfffbeb, 0xfef08a, 0xfacc15, 0xf59e0b];
const _ctrlInput = new THREE.Vector3();
const _ctrlUp = new THREE.Vector3(0, 1, 0);

/**
 * Clamps raw frame delta time to [0, maxStep] so physics & motion never teleport on tab switches or lag spikes.
 */
export function clampMotionDelta(rawDelta: number, maxStep: number = 0.05): number {
  if (!Number.isFinite(rawDelta) || rawDelta <= 0) return 0;
  return Math.min(rawDelta, maxStep);
}

export interface MotionState {
  velocity: THREE.Vector3;
  isGrounded: boolean;
  isSliding: boolean;
  isSprinting: boolean;
  dashCooldown: number;
  dashTimer: number;
}

export interface CharacterSkin {
  name: string;
  headColor: string;
  torsoColor: string;
  vestColor?: string;
  leftArmColor: string;
  rightArmColor: string;
  legsColor: string;
  bootsColor?: string;
  hairColor?: string;
  backBlingColor?: string;
  faceStyle: FaceStyle;
  headgear: HeadgearType;
}

export const PRESET_SKINS: Record<string, CharacterSkin> = {
  classic: {
    name: 'Jonesy Prime',
    headColor: '#fcd34d',
    torsoColor: '#1d4ed8', // Blue tactical undershirt
    vestColor: '#334155',  // Slate tactical plate carrier vest
    leftArmColor: '#1d4ed8',
    rightArmColor: '#1d4ed8',
    legsColor: '#15803d',  // Olive combat cargo trousers
    bootsColor: '#451a03', // Brown heavy combat boots
    hairColor: '#facc15',  // Iconic blonde Fortnite quiff
    backBlingColor: '#06b6d4',
    faceStyle: 'smile',
    headgear: 'headphones',
  },
  noobSlayer: {
    name: 'Renegade Raider',
    headColor: '#fde047',
    torsoColor: '#991b1b', // Rust red combat gear
    vestColor: '#1e293b',  // Dark ballistic vest
    leftArmColor: '#991b1b',
    rightArmColor: '#991b1b',
    legsColor: '#1e1b4b',  // Tactical dark pants
    bootsColor: '#0f172a',
    hairColor: '#b45309',
    backBlingColor: '#ef4444',
    faceStyle: 'angry',
    headgear: 'headband',
  },
  neonGhost: {
    name: 'Omega Cyber',
    headColor: '#e0e7ff',
    torsoColor: '#312e81', // Sleek cyber exoskeleton
    vestColor: '#09090b',  // Carbon armor plates
    leftArmColor: '#4f46e5',
    rightArmColor: '#4f46e5',
    legsColor: '#1e1b4b',
    bootsColor: '#020617',
    hairColor: '#818cf8',
    backBlingColor: '#a855f7',
    faceStyle: 'ninja',
    headgear: 'helmet',
  },
  blockMaster: {
    name: 'Drift Kitsune',
    headColor: '#fef08a',
    torsoColor: '#ea580c', // White / orange streetwear coat
    vestColor: '#f8fafc',
    leftArmColor: '#f97316',
    rightArmColor: '#f97316',
    legsColor: '#09090b',  // Black joggers
    bootsColor: '#f59e0b', // Gold street sneakers
    hairColor: '#f43f5e',  // Neon pink energy accents
    backBlingColor: '#ec4899',
    faceStyle: 'smirk',
    headgear: 'fedora',
  },
  viperStriker: {
    name: 'Brite Bomber',
    headColor: '#a7f3d0',
    torsoColor: '#06b6d4', // Vibrant neon cyan & magenta
    vestColor: '#d946ef',  // Neon pink armor trim
    leftArmColor: '#0891b2',
    rightArmColor: '#0891b2',
    legsColor: '#4c1d95',  // Purple combat tights
    bootsColor: '#0e7490',
    hairColor: '#ec4899',
    backBlingColor: '#06b6d4',
    faceStyle: 'shades',
    headgear: 'crown',
  },
};

export class RobloxCharacter {
  public root: THREE.Group;
  public headGroup: THREE.Group;
  public torso: THREE.Mesh;
  public leftArm: THREE.Group;
  public rightArm: THREE.Group;
  public leftLeg: THREE.Group;
  public rightLeg: THREE.Group;
  public weaponSocket: THREE.Group;
  public nameplateGroup: THREE.Group;
  public backBlingGroup: THREE.Group;
  public healthFillMesh?: THREE.Mesh;
  public skin: CharacterSkin;

  // Articulated secondary joints (elbows, knees, waist/hips)
  private leftForearmPivot: THREE.Group;
  private rightForearmPivot: THREE.Group;
  private leftShinPivot: THREE.Group;
  private rightShinPivot: THREE.Group;
  private pelvisMesh: THREE.Mesh;

  // Animation values
  public runPhase: number = 0;
  public isRunning: boolean = false;
  public isGrounded: boolean = true;
  public isSliding: boolean = false;
  public slideProgress: number = 0;
  public slideYawOffset: number = 0;
  public isCrouching: boolean = false;
  public isReloading: boolean = false;
  public shootRecoil: number = 0;
  public meleeSwingAngle: number = 0;
  public moveSpeedRatio: number = 1.0;

  // Headband tails ref for physics flutter
  private headbandTail?: THREE.Mesh;
  private headbandTail2?: THREE.Mesh;

  // 3D SSS-Class Final Form Transformation Rig & Animation State
  public isFinalFormActive: boolean = false;
  public finalFormVariant: SssFinalFormVariant | null = null;
  private finalFormPhase: number = 0;
  private finalFormTransformTimer: number = 0;
  private finalFormTransformDuration: number = 1.65;
  private finalFormScale: number = 0;
  private abilityAnimTimer: number = 0;
  private abilityAnimDuration: number = 0.72;
  private abilityAnimType: 'gojo_cast' | 'domain_awakening' | 'sukuna_cast' | null = null;
  private torsoNeutralPivot!: THREE.Group;
  private finalFormBaseGroup!: THREE.Group;
  private gojoFinalGroup!: THREE.Group;
  private gojoWingL!: THREE.Group;
  private gojoWingR!: THREE.Group;
  private gojoHaloOuter!: THREE.Group;
  private gojoHaloInner!: THREE.Mesh;
  private gojoOrbOrbit!: THREE.Group;
  private gojoChestCore!: THREE.Mesh;
  private sukunaFinalGroup!: THREE.Group;
  private sukunaExtraArmL!: THREE.Group;
  private sukunaExtraForearmL!: THREE.Group;
  private sukunaExtraArmR!: THREE.Group;
  private sukunaExtraForearmR!: THREE.Group;
  private sukunaWingL!: THREE.Group;
  private sukunaWingR!: THREE.Group;
  private sukunaShrineHalo!: THREE.Group;
  private sukunaFloorSigil!: THREE.Group;
  private sukunaHeadHorns!: THREE.Group;
  private gojoHeadCrown!: THREE.Group;
  private finalFormAuraColumn!: THREE.Mesh;
  private finalFormBurstRing!: THREE.Mesh;
  private goldenAuraGroup!: THREE.Group;
  private auraCosmicStarsMesh!: THREE.InstancedMesh;
  private auraStarParams: Array<{
    radius: number;
    speed: number;
    tiltX: number;
    tiltZ: number;
    phase: number;
    yOff: number;
    scale: number;
  }> = [];
  private auraSwirlPoints!: THREE.Points;
  private auraSwirlPositions!: Float32Array;
  private auraSwirlColors!: Float32Array;
  private auraSwirlParticles: Array<{
    angle: number;
    radius: number;
    y: number;
    life: number;
    maxLife: number;
    speed: number;
    radialVel: number;
    colorHex: number;
  }> = [];
  private fullAuraEnabled: boolean = true;

  constructor(skin: CharacterSkin, showNameplate: boolean = true) {
    this.skin = skin;
    this.root = new THREE.Group();
    this.root.name = `RivalCharacter_${skin.name}`;

    const vestColorHex = skin.vestColor || '#1e293b';
    const bootsColorHex = skin.bootsColor || '#18181b';
    const hairColorHex = skin.hairColor || '#facc15';
    const backBlingHex = skin.backBlingColor || '#06b6d4';

    // -------------------------------------------------------------
    // 0. GROUNDED SOFT CONTACT SHADOW (Prevents floating look)
    // -------------------------------------------------------------
    const contactShadow = new THREE.Mesh(
      _charGeoCache.contactShadow,
      new THREE.MeshBasicMaterial({
        color: 0x020617,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.02;
    this.root.add(contactShadow);

    // -------------------------------------------------------------
    // 1. ANATOMICAL TORSO, PELVIS & TACTICAL PLATE CARRIER
    // -------------------------------------------------------------
    // Tapered athletic chest mesh
    const torsoMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(skin.torsoColor),
      roughness: 0.72,
      metalness: 0.08,
    });
    this.torso = new THREE.Mesh(_charGeoCache.chest, torsoMat);
    this.torso.position.y = 1.78;
    this.torso.scale.set(1.08, 1.0, 0.74);
    this.torso.castShadow = true;
    this.torso.receiveShadow = true;
    this.root.add(this.torso);

    // Sculpted lower abdomen & combat pelvis
    const pelvisMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(skin.legsColor),
      roughness: 0.75,
      metalness: 0.05,
    });
    this.pelvisMesh = new THREE.Mesh(_charGeoCache.pelvis, pelvisMat);
    this.pelvisMesh.position.set(0, -0.58, 0);
    this.pelvisMesh.scale.set(0.98, 1.0, 0.72);
    this.pelvisMesh.castShadow = true;
    this.torso.add(this.pelvisMesh);

    // Contoured Kevlar Ballistic Plate Carrier Vest
    const vestMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(vestColorHex),
      roughness: 0.42,
      metalness: 0.28,
    });
    const vestChest = new THREE.Mesh(_charGeoCache.vestCore, vestMat);
    vestChest.position.set(0, 0.14, 0);
    vestChest.scale.set(1.12, 1.0, 0.8);
    vestChest.castShadow = true;
    vestChest.receiveShadow = true;
    this.torso.add(vestChest);

    // Front & Back Beveled Ballistic Plates
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.3,
      metalness: 0.55,
    });
    const frontPlate = new THREE.Mesh(_charGeoCache.armorPlate, plateMat);
    frontPlate.position.set(0, 0.18, 0.43);
    this.torso.add(frontPlate);

    const backPlate = new THREE.Mesh(_charGeoCache.armorPlate, plateMat);
    backPlate.position.set(0, 0.18, -0.43);
    this.torso.add(backPlate);

    // Tactical Mag Pouches on front rig
    const pouchMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.75,
      metalness: 0.12,
    });
    [-0.3, 0, 0.3].forEach((px) => {
      const pouch = new THREE.Mesh(_charGeoCache.pouch, pouchMat);
      pouch.position.set(px, -0.2, 0.46);
      this.torso.add(pouch);
    });

    // Shoulder Ballistic Straps & Kevlar Collar
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.65, metalness: 0.2 });
    const collar = new THREE.Mesh(_charGeoCache.collar, strapMat);
    collar.position.set(0, 0.66, 0);
    collar.scale.set(1.0, 1.0, 0.85);
    this.torso.add(collar);

    const strapL = new THREE.Mesh(_charGeoCache.strap, strapMat);
    strapL.position.set(-0.42, 0.58, 0);
    this.torso.add(strapL);
    const strapR = new THREE.Mesh(_charGeoCache.strap, strapMat);
    strapR.position.set(0.42, 0.58, 0);
    this.torso.add(strapR);

    // Tactical Comms Radio on left shoulder
    const radioMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.25, metalness: 0.65 });
    const radio = new THREE.Mesh(_charGeoCache.radio, radioMat);
    radio.position.set(-0.44, 0.58, 0.34);
    this.torso.add(radio);

    const antenna = new THREE.Mesh(
      _charGeoCache.antenna,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(backBlingHex) })
    );
    antenna.position.set(-0.44, 0.8, 0.34);
    this.torso.add(antenna);

    // Combat Utility Belt & Metallic Buckle
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.55, metalness: 0.35 });
    const belt = new THREE.Mesh(_charGeoCache.belt, beltMat);
    belt.position.set(0, -0.44, 0);
    belt.scale.set(1.06, 1.0, 0.78);
    this.torso.add(belt);

    const buckleMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.18, metalness: 0.9 });
    const buckle = new THREE.Mesh(_charGeoCache.buckle, buckleMat);
    buckle.position.set(0, -0.44, 0.42);
    this.torso.add(buckle);

    // Thigh Drop-Holster with Stowed Sidearm Grip
    const holsterMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.55, metalness: 0.25 });
    const holster = new THREE.Mesh(_charGeoCache.holster, holsterMat);
    holster.position.set(0.56, -0.62, 0.04);
    this.torso.add(holster);

    // -------------------------------------------------------------
    // CONTOURED TACTICAL BACKPACK & STOWED CYBER BLADE
    // -------------------------------------------------------------
    this.backBlingGroup = new THREE.Group();
    this.backBlingGroup.position.set(0, 0.15, -0.48);
    this.torso.add(this.backBlingGroup);

    const packMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.32,
      metalness: 0.65,
    });
    const packMain = new THREE.Mesh(_charGeoCache.backpackMain, packMat);
    packMain.castShadow = true;
    this.backBlingGroup.add(packMain);

    const coreMesh = new THREE.Mesh(
      _charGeoCache.backpackCore,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(backBlingHex) })
    );
    coreMesh.position.set(0, 0.04, -0.17);
    this.backBlingGroup.add(coreMesh);

    // Twin side thruster canisters
    [-0.36, 0.36].forEach((tx) => {
      const canister = new THREE.Mesh(_charGeoCache.canister, radioMat);
      canister.position.set(tx, -0.05, -0.06);
      this.backBlingGroup.add(canister);
    });

    // Stowed Diagonal Pickaxe / Katana Scabbard
    const pickaxeGroup = new THREE.Group();
    pickaxeGroup.position.set(0.22, 0.18, -0.22);
    pickaxeGroup.rotation.z = Math.PI / 4;
    this.backBlingGroup.add(pickaxeGroup);

    const handle = new THREE.Mesh(_charGeoCache.stowedHandle, radioMat);
    pickaxeGroup.add(handle);

    const pickHead = new THREE.Mesh(
      _charGeoCache.stowedBlade,
      new THREE.MeshStandardMaterial({ color: new THREE.Color(backBlingHex), metalness: 0.85, roughness: 0.15 })
    );
    pickHead.position.y = 0.68;
    pickaxeGroup.add(pickHead);

    // -------------------------------------------------------------
    // 2. REALISTIC HEAD, NECK, SCULPTED FEATURES & VOLUMETRIC HAIR
    // -------------------------------------------------------------
    const neckMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(skin.headColor), roughness: 0.55 });
    const neckMesh = new THREE.Mesh(_charGeoCache.neck, neckMat);
    neckMesh.position.set(0, 0.78, 0);
    neckMesh.castShadow = true;
    this.torso.add(neckMesh);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.24, 0);
    this.torso.add(this.headGroup);

    // Sculpted Cranium & Face (Sphere rotated so UV center u=0.5 faces +Z front!)
    const faceTex = createRobloxFaceTexture(skin.faceStyle, skin.headColor, 8);
    const headMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.52,
      metalness: 0.04,
    });
    const headMesh = new THREE.Mesh(_charGeoCache.headSphere, headMat);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.scale.set(0.95, 1.08, 0.92);
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    // Subtle 3D Nose Bridge & Jaw Chin contour for realistic side silhouette
    const skinMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(skin.headColor),
      roughness: 0.54,
      metalness: 0.03,
    });
    const nose = new THREE.Mesh(_charGeoCache.nose, skinMat);
    nose.position.set(0, -0.02, 0.41);
    nose.rotation.x = -0.25;
    this.headGroup.add(nose);

    // Left & Right Ears
    const earL = new THREE.Mesh(_charGeoCache.ear, skinMat);
    earL.position.set(-0.41, -0.02, -0.02);
    earL.rotation.y = -0.2;
    this.headGroup.add(earL);

    const earR = new THREE.Mesh(_charGeoCache.ear, skinMat);
    earR.position.set(0.41, -0.02, -0.02);
    earR.rotation.y = 0.2;
    this.headGroup.add(earR);

    // Volumetric Layered Hair (Crown cap + swept locks + back fade)
    const hairMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hairColorHex),
      roughness: 0.68,
      metalness: 0.08,
    });
    const hairCap = new THREE.Mesh(_charGeoCache.hairCap, hairMat);
    hairCap.position.set(0, 0.13, -0.04);
    hairCap.scale.set(1.0, 0.96, 1.02);
    hairCap.castShadow = true;
    this.headGroup.add(hairCap);

    // Swept front hair locks
    const quiffMain = new THREE.Mesh(_charGeoCache.hairLock, hairMat);
    quiffMain.position.set(0.08, 0.42, 0.22);
    quiffMain.rotation.set(0.42, 0.15, -0.18);
    this.headGroup.add(quiffMain);

    const quiffSide = new THREE.Mesh(_charGeoCache.hairLock, hairMat);
    quiffSide.position.set(-0.18, 0.39, 0.2);
    quiffSide.scale.set(0.8, 0.85, 0.85);
    quiffSide.rotation.set(0.35, -0.25, 0.28);
    this.headGroup.add(quiffSide);

    // Tactical comms earpiece
    const earpiece = new THREE.Mesh(_charGeoCache.earpiece, radioMat);
    earpiece.rotation.z = Math.PI / 2;
    earpiece.position.set(0.44, -0.01, 0.04);
    this.headGroup.add(earpiece);

    // Attach Headgear accessory
    this.attachHeadgear(skin.headgear);

    // -------------------------------------------------------------
    // 3. ARTICULATED 2-SEGMENT ARMS (DELTOID, BICEP, ELBOW, FOREARM, GLOVE)
    // -------------------------------------------------------------
    const sleeveMatL = new THREE.MeshStandardMaterial({ color: skin.leftArmColor, roughness: 0.68 });
    const sleeveMatR = new THREE.MeshStandardMaterial({ color: skin.rightArmColor, roughness: 0.68 });
    const forearmSkinMat = new THREE.MeshStandardMaterial({ color: skin.headColor, roughness: 0.55 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.35 });

    // LEFT ARM
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.74, 0.54, 0);
    this.torso.add(this.leftArm);

    const shoulderPadL = new THREE.Mesh(_charGeoCache.shoulderPad, vestMat);
    shoulderPadL.position.set(-0.04, -0.02, 0);
    shoulderPadL.castShadow = true;
    this.leftArm.add(shoulderPadL);

    const upperArmL = new THREE.Mesh(_charGeoCache.upperArm, sleeveMatL);
    upperArmL.position.y = -0.34;
    upperArmL.castShadow = true;
    this.leftArm.add(upperArmL);

    // Left Elbow & Forearm Pivot
    this.leftForearmPivot = new THREE.Group();
    this.leftForearmPivot.position.set(0, -0.68, 0);
    this.leftArm.add(this.leftForearmPivot);

    const elbowL = new THREE.Mesh(_charGeoCache.jointCap, strapMat);
    this.leftForearmPivot.add(elbowL);

    const forearmL = new THREE.Mesh(_charGeoCache.forearm, forearmSkinMat);
    forearmL.position.y = -0.33;
    forearmL.castShadow = true;
    this.leftForearmPivot.add(forearmL);

    // Tactical Wrist Holo-Computer
    const wristDevice = new THREE.Mesh(_charGeoCache.wristDevice, radioMat);
    wristDevice.position.set(0, -0.45, 0);
    this.leftForearmPivot.add(wristDevice);

    const screen = new THREE.Mesh(
      _charGeoCache.wristScreen,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    screen.rotation.x = -Math.PI / 2;
    screen.position.set(-0.04, -0.42, 0.16);
    this.leftForearmPivot.add(screen);

    const gloveL = new THREE.Mesh(_charGeoCache.glove, gloveMat);
    gloveL.position.set(0, -0.68, 0.02);
    this.leftForearmPivot.add(gloveL);

    // RIGHT ARM
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.74, 0.54, 0);
    this.torso.add(this.rightArm);

    const shoulderPadR = new THREE.Mesh(_charGeoCache.shoulderPad, vestMat);
    shoulderPadR.position.set(0.04, -0.02, 0);
    shoulderPadR.castShadow = true;
    this.rightArm.add(shoulderPadR);

    const upperArmR = new THREE.Mesh(_charGeoCache.upperArm, sleeveMatR);
    upperArmR.position.y = -0.34;
    upperArmR.castShadow = true;
    this.rightArm.add(upperArmR);

    // Bicep tactical band
    const bicepBand = new THREE.Mesh(
      _charGeoCache.bicepBand,
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 })
    );
    bicepBand.position.y = -0.32;
    this.rightArm.add(bicepBand);

    // Right Elbow & Forearm Pivot
    this.rightForearmPivot = new THREE.Group();
    this.rightForearmPivot.position.set(0, -0.68, 0);
    this.rightArm.add(this.rightForearmPivot);

    const elbowR = new THREE.Mesh(_charGeoCache.jointCap, strapMat);
    this.rightForearmPivot.add(elbowR);

    const forearmR = new THREE.Mesh(_charGeoCache.forearm, forearmSkinMat);
    forearmR.position.y = -0.33;
    forearmR.castShadow = true;
    this.rightForearmPivot.add(forearmR);

    const gloveR = new THREE.Mesh(_charGeoCache.glove, gloveMat);
    gloveR.position.set(0, -0.68, 0.02);
    this.rightForearmPivot.add(gloveR);

    // Weapon Socket in Right Combat Glove
    this.weaponSocket = new THREE.Group();
    this.weaponSocket.position.set(0, -0.7, 0.14);
    this.rightForearmPivot.add(this.weaponSocket);

    // -------------------------------------------------------------
    // 4. ARTICULATED 2-SEGMENT LEGS (THIGH, KNEE PAD, SHIN, MULTI-PART BOOT)
    // -------------------------------------------------------------
    const pantsMat = new THREE.MeshStandardMaterial({ color: skin.legsColor, roughness: 0.72 });
    const bootMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(bootsColorHex),
      roughness: 0.42,
      metalness: 0.35,
    });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.85, metalness: 0.1 });
    const kneePadMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.65 });

    // LEFT LEG
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.3, -0.64, 0);
    this.torso.add(this.leftLeg);

    const thighL = new THREE.Mesh(_charGeoCache.thigh, pantsMat);
    thighL.position.y = -0.34;
    thighL.castShadow = true;
    this.leftLeg.add(thighL);

    this.leftShinPivot = new THREE.Group();
    this.leftShinPivot.position.set(0, -0.68, 0);
    this.leftLeg.add(this.leftShinPivot);

    const shinL = new THREE.Mesh(_charGeoCache.shin, pantsMat);
    shinL.position.y = -0.26;
    shinL.castShadow = true;
    this.leftShinPivot.add(shinL);

    const kneePadL = new THREE.Mesh(_charGeoCache.kneePad, kneePadMat);
    kneePadL.position.set(0, -0.02, 0.2);
    this.leftShinPivot.add(kneePadL);

    const bootL = new THREE.Mesh(_charGeoCache.bootUpper, bootMat);
    bootL.position.set(0, -0.44, 0.05);
    bootL.castShadow = true;
    this.leftShinPivot.add(bootL);

    const soleL = new THREE.Mesh(_charGeoCache.bootSole, soleMat);
    soleL.position.set(0, -0.58, 0.08);
    this.leftShinPivot.add(soleL);

    // RIGHT LEG
    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.3, -0.64, 0);
    this.torso.add(this.rightLeg);

    const thighR = new THREE.Mesh(_charGeoCache.thigh, pantsMat);
    thighR.position.y = -0.34;
    thighR.castShadow = true;
    this.rightLeg.add(thighR);

    this.rightShinPivot = new THREE.Group();
    this.rightShinPivot.position.set(0, -0.68, 0);
    this.rightLeg.add(this.rightShinPivot);

    const shinR = new THREE.Mesh(_charGeoCache.shin, pantsMat);
    shinR.position.y = -0.26;
    shinR.castShadow = true;
    this.rightShinPivot.add(shinR);

    const kneePadR = new THREE.Mesh(_charGeoCache.kneePad, kneePadMat);
    kneePadR.position.set(0, -0.02, 0.2);
    this.rightShinPivot.add(kneePadR);

    const bootR = new THREE.Mesh(_charGeoCache.bootUpper, bootMat);
    bootR.position.set(0, -0.44, 0.05);
    bootR.castShadow = true;
    this.rightShinPivot.add(bootR);

    const soleR = new THREE.Mesh(_charGeoCache.bootSole, soleMat);
    soleR.position.set(0, -0.58, 0.08);
    this.rightShinPivot.add(soleR);

    // -------------------------------------------------------------
    // 5. FLOATING 3D NAMEPLATE & HEALTH BAR
    // -------------------------------------------------------------
    this.nameplateGroup = new THREE.Group();
    this.nameplateGroup.position.set(0, 3.6, 0);
    this.root.add(this.nameplateGroup);

    if (showNameplate) {
      this.createNameplate(skin.name);
    }

    // -------------------------------------------------------------
    // 6. 3D SSS-CLASS FINAL FORM ASSEMBLIES (GOJO & SUKUNA)
    // -------------------------------------------------------------
    this.initFinalFormRig();
  }

  private initFinalFormRig() {
    // Neutral-scale pivot attached to torso so 3D wings/extra-arms inherit lean/bounce cleanly without Z-squash
    this.torsoNeutralPivot = new THREE.Group();
    this.torsoNeutralPivot.scale.set(1 / 1.08, 1, 1 / 0.74);
    this.torso.add(this.torsoNeutralPivot);

    // Ground/Root-level aura column, floor sigil & burst shockwave
    this.finalFormBaseGroup = new THREE.Group();
    this.finalFormBaseGroup.visible = false;
    this.root.add(this.finalFormBaseGroup);

    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.finalFormAuraColumn = new THREE.Mesh(_finalFormGeoCache.auraColumn, auraMat);
    this.finalFormAuraColumn.position.y = 1.6;
    this.finalFormBaseGroup.add(this.finalFormAuraColumn);

    const burstMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.finalFormBurstRing = new THREE.Mesh(_finalFormGeoCache.shockwaveRing, burstMat);
    this.finalFormBurstRing.rotation.x = Math.PI / 2;
    this.finalFormBurstRing.position.y = 0.25;
    this.finalFormBaseGroup.add(this.finalFormBurstRing);

    // Blazing Golden Celestial Aura Group (Orbiting 3D Cosmic Stars + Swirling Rising Star Particles)
    this.goldenAuraGroup = new THREE.Group();
    this.finalFormBaseGroup.add(this.goldenAuraGroup);

    const STAR_COUNT = 22;
    const cosmicStarMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.auraCosmicStarsMesh = new THREE.InstancedMesh(
      _finalFormGeoCache.cosmicStarGeo,
      cosmicStarMat,
      STAR_COUNT
    );
    this.auraCosmicStarsMesh.frustumCulled = false;

    for (let i = 0; i < STAR_COUNT; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const param = {
        radius: 1.25 + (i % 5) * 0.26 + Math.random() * 0.14,
        speed: dir * (1.55 + (i % 4) * 0.45),
        tiltX: ((i % 7) - 3) * 0.22,
        tiltZ: (((i * 3) % 7) - 3) * 0.18,
        phase: (i / STAR_COUNT) * Math.PI * 2,
        yOff: 0.55 + ((i * 0.37) % 2.15),
        scale: 0.48 + (i % 4) * 0.15,
      };
      this.auraStarParams.push(param);

      _auraColor.setHex(_auraPalette[i % _auraPalette.length]);
      this.auraCosmicStarsMesh.setColorAt(i, _auraColor);

      _auraPos.set(
        Math.cos(param.phase) * param.radius,
        param.yOff,
        Math.sin(param.phase) * param.radius
      );
      _auraQuat.identity();
      _auraScale.setScalar(param.scale);
      _auraMat4.compose(_auraPos, _auraQuat, _auraScale);
      this.auraCosmicStarsMesh.setMatrixAt(i, _auraMat4);
    }
    this.auraCosmicStarsMesh.instanceMatrix.needsUpdate = true;
    if (this.auraCosmicStarsMesh.instanceColor) {
      this.auraCosmicStarsMesh.instanceColor.needsUpdate = true;
    }
    this.goldenAuraGroup.add(this.auraCosmicStarsMesh);

    const SWIRL_COUNT = 110;
    this.auraSwirlPositions = new Float32Array(SWIRL_COUNT * 3);
    this.auraSwirlColors = new Float32Array(SWIRL_COUNT * 3);
    for (let i = 0; i < SWIRL_COUNT; i++) {
      const maxLife = 0.75 + Math.random() * 0.75;
      const life = Math.random() * maxLife;
      const angle = (i / SWIRL_COUNT) * Math.PI * 2 + Math.random() * 0.6;
      const radius = 0.65 + Math.random() * 1.15;
      const y = 0.15 + (life / maxLife) * 2.9;
      const colorHex = _auraPalette[i % _auraPalette.length];

      this.auraSwirlParticles.push({
        angle,
        radius,
        y,
        life,
        maxLife,
        speed: (i % 3 === 0 ? -1 : 1) * (2.4 + Math.random() * 2.2),
        radialVel: 0.25 + Math.random() * 0.65,
        colorHex,
      });

      this.auraSwirlPositions[i * 3] = Math.cos(angle) * radius;
      this.auraSwirlPositions[i * 3 + 1] = y;
      this.auraSwirlPositions[i * 3 + 2] = Math.sin(angle) * radius;

      _auraColor.setHex(colorHex);
      this.auraSwirlColors[i * 3] = _auraColor.r;
      this.auraSwirlColors[i * 3 + 1] = _auraColor.g;
      this.auraSwirlColors[i * 3 + 2] = _auraColor.b;
    }

    const swirlGeo = new THREE.BufferGeometry();
    swirlGeo.setAttribute('position', new THREE.BufferAttribute(this.auraSwirlPositions, 3));
    swirlGeo.setAttribute('color', new THREE.BufferAttribute(this.auraSwirlColors, 3));

    const swirlMat = new THREE.PointsMaterial({
      map: getGoldenStarTexture(),
      size: 0.44,
      transparent: true,
      opacity: 0.96,
      vertexColors: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.auraSwirlPoints = new THREE.Points(swirlGeo, swirlMat);
    this.auraSwirlPoints.frustumCulled = false;
    this.goldenAuraGroup.add(this.auraSwirlPoints);

    // =========================================================================
    // A. GOJO FINAL FORM: "SIX-EYES CELESTIAL LIMITLESS"
    // =========================================================================
    this.gojoFinalGroup = new THREE.Group();
    this.gojoFinalGroup.visible = false;
    this.torsoNeutralPivot.add(this.gojoFinalGroup);

    const wingSpineMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      metalness: 0.85,
      roughness: 0.16,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
    });
    const wingFeatherCyanMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.35,
      roughness: 0.18,
      metalness: 0.4,
      transparent: true,
      opacity: 0.9,
    });
    const wingFeatherPurpleMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 1.45,
      roughness: 0.15,
      metalness: 0.45,
      transparent: true,
      opacity: 0.88,
    });

    const buildGojoWing = (side: -1 | 1): THREE.Group => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.28, 0.28, -0.44);

      const spine = new THREE.Mesh(_finalFormGeoCache.wingSpine, wingSpineMat);
      spine.position.set(side * 0.55, 0.28, -0.08);
      spine.rotation.z = side * -0.55;
      wg.add(spine);

      const bladeConfigs = [
        { len: 1.65, y: 0.62, ang: 0.46, zOff: -0.06, mat: wingFeatherCyanMat },
        { len: 1.35, y: 0.24, ang: 0.12, zOff: -0.1, mat: wingFeatherPurpleMat },
        { len: 1.05, y: -0.14, ang: -0.26, zOff: -0.12, mat: wingFeatherCyanMat },
      ];
      bladeConfigs.forEach((cfg) => {
        const feather = new THREE.Mesh(_finalFormGeoCache.wingFeather, cfg.mat);
        feather.scale.set(side * cfg.len, 1.05, 1.0);
        feather.position.set(side * 0.12, cfg.y, cfg.zOff);
        feather.rotation.z = side * cfg.ang;
        feather.rotation.y = side * -0.24;
        wg.add(feather);
      });
      return wg;
    };

    this.gojoWingL = buildGojoWing(-1);
    this.gojoWingR = buildGojoWing(1);
    this.gojoFinalGroup.add(this.gojoWingL);
    this.gojoFinalGroup.add(this.gojoWingR);

    // Chest Six-Eyes Cosmic Core
    this.gojoChestCore = new THREE.Mesh(
      _finalFormGeoCache.chestCore,
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.8,
        roughness: 0.1,
        metalness: 0.7,
      })
    );
    this.gojoChestCore.position.set(0, 0.22, 0.46);
    this.gojoFinalGroup.add(this.gojoChestCore);

    // Dual Celestial Back Halo Rings
    this.gojoHaloOuter = new THREE.Group();
    this.gojoHaloOuter.position.set(0, 0.58, -0.58);
    const haloGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      metalness: 0.9,
      roughness: 0.15,
    });
    const outerRingMesh = new THREE.Mesh(_finalFormGeoCache.haloOuter, haloGoldMat);
    this.gojoHaloOuter.add(outerRingMesh);

    const haloSpokeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const gem = new THREE.Mesh(_finalFormGeoCache.chestCore, haloSpokeMat);
      gem.scale.setScalar(0.45);
      gem.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0);
      gem.rotation.z = a;
      this.gojoHaloOuter.add(gem);
    }
    this.gojoFinalGroup.add(this.gojoHaloOuter);

    this.gojoHaloInner = new THREE.Mesh(_finalFormGeoCache.haloInner, wingFeatherPurpleMat);
    this.gojoHaloInner.position.set(0, 0.58, -0.62);
    this.gojoFinalGroup.add(this.gojoHaloInner);

    // Orbiting Blue, Red, and Hollow Purple Singularity Orbs
    this.gojoOrbOrbit = new THREE.Group();
    this.gojoOrbOrbit.position.set(0, 1.85, 0);
    this.finalFormBaseGroup.add(this.gojoOrbOrbit);

    const orbColors = [
      { c: 0x38bdf8, e: 0x0284c7 }, // Lapse Blue
      { c: 0xf43f5e, e: 0xdc2626 }, // Reversal Red
      { c: 0xc084fc, e: 0x9333ea }, // Hollow Purple
    ];
    orbColors.forEach((oc, idx) => {
      const ang = (idx / 3) * Math.PI * 2;
      const orbHolder = new THREE.Group();
      orbHolder.position.set(Math.cos(ang) * 1.48, Math.sin(ang * 2) * 0.32, Math.sin(ang) * 1.48);

      const sphere = new THREE.Mesh(
        _finalFormGeoCache.orbSphere,
        new THREE.MeshStandardMaterial({
          color: oc.c,
          emissive: oc.e,
          emissiveIntensity: 1.9,
          roughness: 0.1,
        })
      );
      const ring = new THREE.Mesh(
        _finalFormGeoCache.orbGlowRing,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = Math.PI / 3;
      orbHolder.add(sphere);
      orbHolder.add(ring);
      this.gojoOrbOrbit.add(orbHolder);
    });

    // Head-mounted Six-Eyes Luminous Crown Arc
    this.gojoHeadCrown = new THREE.Group();
    this.gojoHeadCrown.visible = false;
    const crownHalo = new THREE.Mesh(_finalFormGeoCache.orbGlowRing, haloGoldMat);
    crownHalo.scale.set(2.1, 2.1, 1.4);
    crownHalo.rotation.x = Math.PI / 2;
    crownHalo.position.y = 0.62;
    this.gojoHeadCrown.add(crownHalo);
    this.headGroup.add(this.gojoHeadCrown);

    // =========================================================================
    // B. SUKUNA FINAL FORM: "HEIAN KING OF CURSES — TRUE FORM"
    // =========================================================================
    this.sukunaFinalGroup = new THREE.Group();
    this.sukunaFinalGroup.visible = false;
    this.torsoNeutralPivot.add(this.sukunaFinalGroup);

    const demonArmorMat = new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.35,
      metalness: 0.55,
    });
    const crimsonCursedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.55,
      roughness: 0.2,
      metalness: 0.45,
    });
    const demonSkinMat = new THREE.MeshStandardMaterial({
      color: 0xfecdd3,
      roughness: 0.55,
      metalness: 0.1,
    });

    const buildExtraDemonArm = (side: -1 | 1): { arm: THREE.Group; forearm: THREE.Group } => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.66, -0.02, -0.08);

      const pauldron = new THREE.Mesh(_finalFormGeoCache.demonShoulder, demonArmorMat);
      pauldron.position.set(side * 0.05, 0.04, 0);
      arm.add(pauldron);

      const upper = new THREE.Mesh(_finalFormGeoCache.extraUpperArm, demonSkinMat);
      upper.position.y = -0.3;
      arm.add(upper);

      const tattooBand = new THREE.Mesh(_finalFormGeoCache.demonBand, crimsonCursedMat);
      tattooBand.position.y = -0.32;
      arm.add(tattooBand);

      const forearm = new THREE.Group();
      forearm.position.set(0, -0.6, 0);
      arm.add(forearm);

      const lower = new THREE.Mesh(_finalFormGeoCache.extraForearm, demonSkinMat);
      lower.position.y = -0.28;
      forearm.add(lower);

      const claw = new THREE.Mesh(_finalFormGeoCache.extraClaw, demonArmorMat);
      claw.position.set(0, -0.6, 0.04);
      forearm.add(claw);

      const clawEdge = new THREE.Mesh(_finalFormGeoCache.clawSpike, crimsonCursedMat);
      clawEdge.position.set(0, -0.74, 0.14);
      clawEdge.rotation.x = Math.PI * 0.65;
      forearm.add(clawEdge);

      return { arm, forearm };
    };

    const builtExtraL = buildExtraDemonArm(-1);
    this.sukunaExtraArmL = builtExtraL.arm;
    this.sukunaExtraForearmL = builtExtraL.forearm;
    this.sukunaFinalGroup.add(this.sukunaExtraArmL);

    const builtExtraR = buildExtraDemonArm(1);
    this.sukunaExtraArmR = builtExtraR.arm;
    this.sukunaExtraForearmR = builtExtraR.forearm;
    this.sukunaFinalGroup.add(this.sukunaExtraArmR);

    // Spine Cursed Cleave Rib-Wings
    const buildSukunaRibWing = (side: -1 | 1): THREE.Group => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.25, 0.25, -0.44);
      [0.52, 0.18, -0.18].forEach((yOff, idx) => {
        const blade = new THREE.Mesh(_finalFormGeoCache.ribBlade, idx === 1 ? crimsonCursedMat : demonArmorMat);
        blade.scale.set(side * (1.28 - idx * 0.18), 1, 1);
        blade.position.set(side * 0.1, yOff, -0.08);
        blade.rotation.z = side * (0.45 - idx * 0.34);
        blade.rotation.y = side * -0.25;
        wg.add(blade);
      });
      return wg;
    };
    this.sukunaWingL = buildSukunaRibWing(-1);
    this.sukunaWingR = buildSukunaRibWing(1);
    this.sukunaFinalGroup.add(this.sukunaWingL);
    this.sukunaFinalGroup.add(this.sukunaWingR);

    // Jagged Torii-Spiked Shrine Halo Behind Shoulders
    this.sukunaShrineHalo = new THREE.Group();
    this.sukunaShrineHalo.position.set(0, 0.62, -0.58);
    const shrineRing = new THREE.Mesh(_finalFormGeoCache.haloOuter, crimsonCursedMat);
    this.sukunaShrineHalo.add(shrineRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(_finalFormGeoCache.shrineSpoke, i % 2 === 0 ? crimsonCursedMat : demonArmorMat);
      spike.position.set(Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0);
      spike.rotation.z = a - Math.PI / 2;
      this.sukunaShrineHalo.add(spike);
    }
    this.sukunaFinalGroup.add(this.sukunaShrineHalo);

    // Rotating Floor Malevolent Shrine Sigil + Orbiting Fuga Embers
    this.sukunaFloorSigil = new THREE.Group();
    this.sukunaFloorSigil.position.y = 0.05;
    const sigilOuter = new THREE.Mesh(
      _finalFormGeoCache.floorSigilOuter,
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    sigilOuter.rotation.x = -Math.PI / 2;
    this.sukunaFloorSigil.add(sigilOuter);

    const sigilInner = new THREE.Mesh(
      _finalFormGeoCache.floorSigilInner,
      new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    sigilInner.rotation.x = -Math.PI / 2;
    this.sukunaFloorSigil.add(sigilInner);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const ember = new THREE.Mesh(
        _finalFormGeoCache.orbSphere,
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xef4444,
          emissiveIntensity: 1.9,
        })
      );
      ember.scale.setScalar(0.75);
      ember.position.set(Math.cos(a) * 1.45, 1.35 + (i % 2) * 0.45, Math.sin(a) * 1.45);
      this.sukunaFloorSigil.add(ember);
    }
    this.finalFormBaseGroup.add(this.sukunaFloorSigil);

    // Head-mounted Curved Heian Horns + Mask Flame Crest
    this.sukunaHeadHorns = new THREE.Group();
    this.sukunaHeadHorns.visible = false;
    [-1, 1].forEach((side) => {
      const hornBase = new THREE.Mesh(_finalFormGeoCache.horn, demonArmorMat);
      hornBase.position.set(side * 0.34, 0.46, 0.06);
      hornBase.rotation.z = side * -0.58;
      hornBase.rotation.x = 0.26;
      this.sukunaHeadHorns.add(hornBase);

      const hornTip = new THREE.Mesh(_finalFormGeoCache.hornTip, crimsonCursedMat);
      hornTip.position.set(side * 0.52, 0.72, 0.14);
      hornTip.rotation.z = side * -0.22;
      hornTip.rotation.x = 0.12;
      this.sukunaHeadHorns.add(hornTip);
    });
    this.headGroup.add(this.sukunaHeadHorns);
  }

  public setFinalForm(variant: SssFinalFormVariant | null, active: boolean, triggerTransformBurst: boolean = false) {
    const wasActive = this.isFinalFormActive && this.finalFormVariant === variant;
    this.isFinalFormActive = active && variant !== null;
    this.finalFormVariant = this.isFinalFormActive ? variant : null;

    if (!this.isFinalFormActive) {
      this.finalFormBaseGroup.visible = false;
      this.goldenAuraGroup.visible = false;
      this.gojoFinalGroup.visible = false;
      this.gojoOrbOrbit.visible = false;
      this.gojoHeadCrown.visible = false;
      this.gojoOrbOrbit.scale.setScalar(1);
      this.sukunaFinalGroup.visible = false;
      this.sukunaFloorSigil.visible = false;
      this.sukunaHeadHorns.visible = false;
      this.finalFormTransformTimer = 0;
      this.finalFormScale = 0;
      this.torso.rotation.y = 0;
      this.headGroup.rotation.x = 0;
      return;
    }

    const isGojo = variant === 'gojo';
    this.finalFormBaseGroup.visible = true;
    this.goldenAuraGroup.visible = this.fullAuraEnabled;
    this.gojoFinalGroup.visible = isGojo;
    this.gojoOrbOrbit.visible = isGojo;
    this.gojoHeadCrown.visible = isGojo;

    this.sukunaFinalGroup.visible = !isGojo;
    this.sukunaFloorSigil.visible = !isGojo;
    this.sukunaHeadHorns.visible = !isGojo;

    // Unified blazing golden celestial aura palette for both SSS Final Forms
    const colMat = this.finalFormAuraColumn.material as THREE.MeshBasicMaterial;
    colMat.color.setHex(0xfacc15);

    const ringMat = this.finalFormBurstRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(0xfef08a);

    if (triggerTransformBurst || !wasActive) {
      this.finalFormTransformDuration = isGojo ? 1.65 : 1.55;
      this.finalFormTransformTimer = this.finalFormTransformDuration;
      this.finalFormScale = 0.15;
      // Prime swirl particles into an outward shockwave flare on initial awakening
      for (let i = 0; i < this.auraSwirlParticles.length; i++) {
        const p = this.auraSwirlParticles[i];
        p.life = Math.random() * 0.25;
        p.radius = 0.45 + Math.random() * 0.55;
        p.y = 0.35 + Math.random() * 1.45;
        p.radialVel = 2.2 + Math.random() * 2.4;
      }
    }
  }

  public triggerAbilityCastAnimation(
    type: 'gojo_cast' | 'domain_awakening' | 'sukuna_cast',
    duration: number = 0.72
  ) {
    this.abilityAnimType = type;
    this.abilityAnimDuration = Math.max(0.25, duration);
    this.abilityAnimTimer = this.abilityAnimDuration;
  }

  public setFinalFormAuraDetail(fullAura: boolean) {
    this.fullAuraEnabled = fullAura;
    if (this.goldenAuraGroup) {
      this.goldenAuraGroup.visible = this.isFinalFormActive && this.fullAuraEnabled;
    }
  }

  private attachHeadgear(gear: HeadgearType) {
    if (gear === 'headphones') {
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.55 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 10, 24, Math.PI), bandMat);
      band.position.y = 0.08;
      this.headGroup.add(band);

      const cupMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.22, metalness: 0.8 });
      const padMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.85 });
      const cupGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.11, 16);
      const padGeo = new THREE.TorusGeometry(0.14, 0.045, 8, 16);

      [-0.44, 0.44].forEach((sideX) => {
        const cup = new THREE.Mesh(cupGeo, cupMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(sideX, 0.04, 0);
        this.headGroup.add(cup);

        const pad = new THREE.Mesh(padGeo, padMat);
        pad.rotation.y = Math.PI / 2;
        pad.position.set(sideX * 0.9, 0.04, 0);
        this.headGroup.add(pad);
      });

      const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6), cupMat);
      mic.rotation.x = Math.PI / 2.4;
      mic.position.set(-0.43, -0.05, 0.19);
      this.headGroup.add(mic);
    } else if (gear === 'headband') {
      const bandGeo = new THREE.TorusGeometry(0.42, 0.065, 10, 24);
      const bandMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
      const band = new THREE.Mesh(bandGeo, bandMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.18;
      this.headGroup.add(band);

      // Dual flowing cloth tails
      const tailGeo = new THREE.BoxGeometry(0.1, 0.56, 0.035);
      this.headbandTail = new THREE.Mesh(tailGeo, bandMat);
      this.headbandTail.position.set(0.14, -0.02, -0.46);
      this.headbandTail.rotation.x = 0.28;
      this.headGroup.add(this.headbandTail);

      this.headbandTail2 = new THREE.Mesh(tailGeo, bandMat);
      this.headbandTail2.position.set(-0.08, -0.06, -0.45);
      this.headbandTail2.scale.set(0.85, 0.85, 1);
      this.headbandTail2.rotation.x = 0.38;
      this.headGroup.add(this.headbandTail2);
    } else if (gear === 'crown') {
      const crownGeo = new THREE.CylinderGeometry(0.38, 0.32, 0.24, 6);
      const crownMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        metalness: 0.92,
        roughness: 0.12,
      });
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = 0.58;
      this.headGroup.add(crown);

      const gemMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.8,
        roughness: 0.1,
      });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), gemMat);
      gem.position.set(0, 0.58, 0.34);
      this.headGroup.add(gem);
    } else if (gear === 'fedora') {
      const brimGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.04, 24);
      const fedoraMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 });
      const brim = new THREE.Mesh(brimGeo, fedoraMat);
      brim.position.y = 0.42;
      this.headGroup.add(brim);

      const hatTopGeo = new THREE.CylinderGeometry(0.36, 0.43, 0.34, 24);
      const hatTop = new THREE.Mesh(hatTopGeo, fedoraMat);
      hatTop.position.y = 0.6;
      this.headGroup.add(hatTop);

      const ribbonGeo = new THREE.CylinderGeometry(0.41, 0.44, 0.07, 24);
      const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
      const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
      ribbon.position.y = 0.48;
      this.headGroup.add(ribbon);
    } else if (gear === 'helmet') {
      const helmGeo = new THREE.SphereGeometry(0.49, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
      const helmMat = new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.82, roughness: 0.22 });
      const helm = new THREE.Mesh(helmGeo, helmMat);
      helm.position.y = 0.06;
      this.headGroup.add(helm);

      // Curved Tactical Neon Visor
      const visorGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.17, 16, 1, true, -Math.PI * 0.3, Math.PI * 0.6);
      const visorMat = new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0xa855f7,
        emissiveIntensity: 0.9,
        roughness: 0.1,
        metalness: 0.5,
      });
      const visor = new THREE.Mesh(visorGeo, visorMat);
      visor.position.set(0, 0.08, 0.02);
      this.headGroup.add(visor);
    }
  }

  private createNameplate(name: string) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 48, 14);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 128, 32);

    const nameTex = configureTexture(new THREE.CanvasTexture(canvas), 4, true);
    const nameMat = new THREE.SpriteMaterial({ map: nameTex, depthTest: false });
    const nameSprite = new THREE.Sprite(nameMat);
    nameSprite.scale.set(1.8, 0.45, 1);
    this.nameplateGroup.add(nameSprite);

    const bgBarGeo = new THREE.PlaneGeometry(1.6, 0.16);
    const bgBarMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide });
    const bgBar = new THREE.Mesh(bgBarGeo, bgBarMat);
    bgBar.position.y = -0.32;
    this.nameplateGroup.add(bgBar);

    const fillBarGeo = new THREE.PlaneGeometry(1.56, 0.12);
    const fillBarMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
    this.healthFillMesh = new THREE.Mesh(fillBarGeo, fillBarMat);
    this.healthFillMesh.position.set(0, -0.32, 0.01);
    this.nameplateGroup.add(this.healthFillMesh);
  }

  public updateHealthBar(healthPct: number) {
    if (!this.healthFillMesh) return;
    const pct = Math.max(0, Math.min(1, healthPct));
    this.healthFillMesh.scale.x = pct;
    this.healthFillMesh.position.x = (pct - 1) * 0.78;
    const mat = this.healthFillMesh.material as THREE.MeshBasicMaterial;
    if (pct > 0.5) {
      mat.color.setHex(0x22c55e);
    } else if (pct > 0.25) {
      mat.color.setHex(0xeab308);
    } else {
      mat.color.setHex(0xef4444);
    }
  }

  public updateName(newName: string) {
    this.skin.name = newName;
    while (this.nameplateGroup.children.length > 0) {
      const child = this.nameplateGroup.children[0];
      this.nameplateGroup.remove(child);
    }
    this.createNameplate(newName);
  }

  // Realistic Articulated RIVALS Combat Animation Step
  public updateAnimation(dt: number, isMoving: boolean, isAiming: boolean = false) {
    this.isRunning = isMoving;

    this.shootRecoil = THREE.MathUtils.damp(this.shootRecoil, 0, 15, dt);
    this.meleeSwingAngle = THREE.MathUtils.damp(this.meleeSwingAngle, 0, 12, dt);

    // Update 3D SSS-Class Final Form continuous & transformation animations
    this.updateFinalFormAnimation(dt, isMoving, isAiming);

    // Headband flutter physics
    const flutterT = Date.now() * 0.012;
    if (this.headbandTail) {
      this.headbandTail.rotation.x = 0.28 + Math.sin(flutterT) * (isMoving || this.isSliding ? 0.42 : 0.09);
    }
    if (this.headbandTail2) {
      this.headbandTail2.rotation.x = 0.36 + Math.cos(flutterT * 1.15) * (isMoving || this.isSliding ? 0.38 : 0.08);
    }

    // 0. 3D SSS Awakening Ascension Override Pose during the initial transformation burst
    if (this.isFinalFormActive && this.finalFormTransformTimer > 0.02) {
      const p = Math.max(0, Math.min(1, 1 - this.finalFormTransformTimer / this.finalFormTransformDuration));

      if (this.finalFormVariant === 'gojo') {
        // 3-Beat Gojo "Honored One" Celestial Final Form Transformation:
        // Beat 1 (0..0.26): Domain Hand-Sign Focus & Energy Compression
        // Beat 2 (0.26..0.68): Skyward Ascension & Outstretched Honored One Pose
        // Beat 3 (0.68..1.0): 360-Degree Celestial Spin & Levitation Settle
        if (p < 0.26) {
          const b1 = p / 0.26;
          const crouchDip = Math.sin(b1 * Math.PI) * 0.24;
          this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 1.72 - crouchDip, 18, dt);
          this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, 0.2 * b1, 16, dt);
          this.torso.rotation.y = THREE.MathUtils.damp(this.torso.rotation.y, -0.18 * b1, 16, dt);
          this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, 0, 16, dt);
          this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0.16 * b1, 16, dt);

          // Iconic Limitless two-finger Domain hand-sign raised before face + braced off-arm
          this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -1.78, 18, dt);
          this.rightArm.rotation.y = THREE.MathUtils.damp(this.rightArm.rotation.y, 0.38, 18, dt);
          this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 0.16, 18, dt);
          this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, -1.25, 18, dt);

          this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.92, 18, dt);
          this.leftArm.rotation.y = THREE.MathUtils.damp(this.leftArm.rotation.y, 0.48, 18, dt);
          this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, -0.35, 18, dt);
          this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, -0.88, 18, dt);

          this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, -0.45, 16, dt);
          this.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.leftShinPivot.rotation.x, 0.85, 16, dt);
          this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, -0.38, 16, dt);
          this.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rightShinPivot.rotation.x, 0.78, 16, dt);
        } else if (p < 0.68) {
          const b2 = (p - 0.26) / 0.42;
          const easeOut = 1 - Math.pow(1 - b2, 3);
          const targetY = 1.85 + Math.sin(easeOut * Math.PI * 0.5) * 0.98;
          this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, targetY, 16, dt);
          this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, -0.28 * easeOut, 14, dt);
          this.torso.rotation.y = THREE.MathUtils.damp(this.torso.rotation.y, 0, 14, dt);
          this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, 0, 14, dt);
          this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, -0.36 * easeOut, 14, dt);

          // Outstretched Honored One arms spread wide
          this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.42, 14, dt);
          this.leftArm.rotation.y = THREE.MathUtils.damp(this.leftArm.rotation.y, 0.24, 14, dt);
          this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, -1.52, 14, dt);
          this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, -0.22, 14, dt);

          this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.42, 14, dt);
          this.rightArm.rotation.y = THREE.MathUtils.damp(this.rightArm.rotation.y, -0.24, 14, dt);
          this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 1.52, 14, dt);
          this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, -0.22, 14, dt);

          // Floating asymmetric aerial legs
          this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0.22, 14, dt);
          this.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.leftShinPivot.rotation.x, 0.34, 14, dt);
          this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, -0.36, 14, dt);
          this.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rightShinPivot.rotation.x, 0.78, 14, dt);
        } else {
          const b3 = (p - 0.68) / 0.32;
          const smoothSpin = b3 * b3 * (3 - 2 * b3);
          this.torso.rotation.y = smoothSpin * Math.PI * 2;
          this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 2.83 - b3 * 0.75, 14, dt);
          this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, -0.06 * (1 - b3), 14, dt);
          this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, 0, 14, dt);
          this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0, 14, dt);

          // Sweeping arms settle into floating combat poise
          this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.28, 12, dt);
          this.leftArm.rotation.y = THREE.MathUtils.damp(this.leftArm.rotation.y, 0.14, 12, dt);
          this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, -0.62, 12, dt);
          this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, -0.35, 12, dt);

          this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.46, 12, dt);
          this.rightArm.rotation.y = THREE.MathUtils.damp(this.rightArm.rotation.y, -0.12, 12, dt);
          this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 0.48, 12, dt);
          this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, -0.42, 12, dt);

          this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, -0.08, 12, dt);
          this.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.leftShinPivot.rotation.x, 0.16, 12, dt);
          this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0.14, 12, dt);
          this.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rightShinPivot.rotation.x, 0.24, 12, dt);
        }
        return;
      }

      // 3-Beat Sukuna "Heian King of Curses" Domain Transformation Sequence
      if (p < 0.26) {
        const b1 = p / 0.26;
        const crouchDip = Math.sin(b1 * Math.PI) * 0.28;
        this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 1.68 - crouchDip, 18, dt);
        this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, 0.26 * b1, 16, dt);
        this.torso.rotation.y = THREE.MathUtils.damp(this.torso.rotation.y, 0.16 * b1, 16, dt);
        this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, 0, 16, dt);
        this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0.2 * b1, 16, dt);

        // Clasped Malevolent Shrine hand-sign in front of chest
        this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -1.25, 18, dt);
        this.leftArm.rotation.y = THREE.MathUtils.damp(this.leftArm.rotation.y, 0.55, 18, dt);
        this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, -0.25, 18, dt);
        this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, -1.05, 18, dt);

        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -1.25, 18, dt);
        this.rightArm.rotation.y = THREE.MathUtils.damp(this.rightArm.rotation.y, -0.55, 18, dt);
        this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 0.25, 18, dt);
        this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, -1.05, 18, dt);

        this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, -0.52, 16, dt);
        this.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.leftShinPivot.rotation.x, 0.95, 16, dt);
        this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, -0.45, 16, dt);
        this.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rightShinPivot.rotation.x, 0.88, 16, dt);
      } else if (p < 0.68) {
        const b2 = (p - 0.26) / 0.42;
        const easeOut = 1 - Math.pow(1 - b2, 3);
        this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 1.85 + Math.sin(easeOut * Math.PI * 0.5) * 0.88, 16, dt);
        this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, -0.26 * easeOut, 14, dt);
        this.torso.rotation.y = THREE.MathUtils.damp(this.torso.rotation.y, 0, 14, dt);
        this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, 0, 14, dt);
        this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, -0.32 * easeOut, 14, dt);

        // Explosive 4-arm cursed flare spread
        this.leftArm.rotation.set(-0.38, 0.22, -1.45);
        this.leftForearmPivot.rotation.x = -0.3;
        this.rightArm.rotation.set(-0.38, -0.22, 1.45);
        this.rightForearmPivot.rotation.x = -0.3;

        this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0.18, 14, dt);
        this.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.leftShinPivot.rotation.x, 0.3, 14, dt);
        this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, -0.26, 14, dt);
        this.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rightShinPivot.rotation.x, 0.58, 14, dt);
      } else {
        const b3 = (p - 0.68) / 0.32;
        const smoothSpin = b3 * b3 * (3 - 2 * b3);
        this.torso.rotation.y = smoothSpin * Math.PI * 2;
        this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 2.7 - b3 * 0.82, 14, dt);
        this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, -0.05 * (1 - b3), 14, dt);
        this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, 0, 14, dt);
        this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0, 14, dt);

        this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -0.4, 12, dt);
        this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, -0.58, 12, dt);
        this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.5, 12, dt);
        this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 0.45, 12, dt);
      }
      return;
    }

    // Smoothly reset transformation spin & head tilt once transform sequence finishes
    if (Math.abs(this.torso.rotation.y) > 0.001 && this.abilityAnimTimer <= 0) {
      if (this.torso.rotation.y > Math.PI) {
        this.torso.rotation.y = THREE.MathUtils.damp(this.torso.rotation.y, Math.PI * 2, 18, dt);
        if (Math.abs(this.torso.rotation.y - Math.PI * 2) < 0.02) this.torso.rotation.y = 0;
      } else {
        this.torso.rotation.y = THREE.MathUtils.damp(this.torso.rotation.y, 0, 18, dt);
      }
    }
    this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0, 14, dt);

    // 0b. Ability / Domain Awakening Cast Pose Override (3-Beat Anime Domain Pose + Spin)
    if (this.abilityAnimTimer > 0) {
      this.abilityAnimTimer = Math.max(0, this.abilityAnimTimer - dt);
      const ap = Math.max(0, Math.min(1, 1 - this.abilityAnimTimer / this.abilityAnimDuration));
      const wave = Math.sin(ap * Math.PI);
      if (this.abilityAnimType === 'domain_awakening') {
        if (ap < 0.3) {
          const b1 = ap / 0.3;
          this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 1.78 - Math.sin(b1 * Math.PI) * 0.22, 18, dt);
          this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, 0.18 * b1, 16, dt);
          this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0.14 * b1, 16, dt);
          this.rightArm.rotation.set(-1.72, 0.38, 0.16);
          this.rightForearmPivot.rotation.x = -1.22;
          this.leftArm.rotation.set(-1.18, 0.45, -0.35);
          this.leftForearmPivot.rotation.x = -0.95;
        } else if (ap < 0.72) {
          const b2 = (ap - 0.3) / 0.42;
          this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 1.85 + Math.sin(b2 * Math.PI * 0.5) * 0.78, 16, dt);
          this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, -0.24, 15, dt);
          this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, -0.3, 15, dt);
          this.leftArm.rotation.set(-0.4, 0.25, -1.48);
          this.leftForearmPivot.rotation.x = -0.24;
          this.rightArm.rotation.set(-0.4, -0.25, 1.48);
          this.rightForearmPivot.rotation.x = -0.24;
        } else {
          const b3 = (ap - 0.72) / 0.28;
          const spin = b3 * b3 * (3 - 2 * b3);
          this.torso.rotation.y = spin * Math.PI * 2;
          this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 2.6 - b3 * 0.78, 16, dt);
          this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, 0, 14, dt);
          this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0, 14, dt);
        }
        return;
      } else if (this.abilityAnimType === 'gojo_cast') {
        this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 1.84 + wave * 0.24, 16, dt);
        this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, -0.1 * wave, 16, dt);
        this.rightArm.rotation.set(-1.58, -0.12, 0.08);
        this.rightForearmPivot.rotation.x = -0.12;
        this.leftArm.rotation.set(-0.65, 0.25, -0.52);
        this.leftForearmPivot.rotation.x = -0.55;
        return;
      } else if (this.abilityAnimType === 'sukuna_cast') {
        this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, 0.14 * wave, 16, dt);
        this.rightArm.rotation.set(-1.42 + wave * 0.7, -0.35, 0.45);
        this.rightForearmPivot.rotation.x = -0.35;
        this.leftArm.rotation.set(-1.42 - wave * 0.5, 0.35, -0.45);
        this.leftForearmPivot.rotation.x = -0.35;
        return;
      }
    }

    // 1. Authentic Roblox / RIVALS Multi-Phase Knee-Slide Animation
    if (this.isSliding) {
      const sp = THREE.MathUtils.clamp(this.slideProgress, 0, 1);
      const entry = Math.min(1, sp / 0.16);
      const entryEase = 1 - Math.pow(1 - entry, 2);
      const exit = sp > 0.82 ? (sp - 0.82) / 0.18 : 0;
      const exitEase = exit * exit;
      const slideWeight = entryEase * (1 - exitEase * 0.42);
      const skidVib = this.isGrounded ? Math.sin(sp * 46) * 0.012 : 0;
      const clampedYaw = THREE.MathUtils.clamp(this.slideYawOffset, -0.95, 0.95);

      // Reclined low Roblox power-slide torso + directional yaw twist
      this.torso.position.y = THREE.MathUtils.damp(
        this.torso.position.y,
        1.06 + exitEase * 0.24 + skidVib,
        24,
        dt
      );
      this.torso.rotation.x = THREE.MathUtils.damp(
        this.torso.rotation.x,
        -0.68 * slideWeight - 0.16 * (1 - slideWeight),
        22,
        dt
      );
      this.torso.rotation.z = THREE.MathUtils.damp(
        this.torso.rotation.z,
        0.14 * slideWeight - clampedYaw * 0.14,
        20,
        dt
      );
      this.torso.rotation.y = THREE.MathUtils.damp(
        this.torso.rotation.y,
        clampedYaw * 0.52 * slideWeight,
        20,
        dt
      );

      // Counter-rotate head so face & eyes stay level on target instead of looking skyward
      this.headGroup.rotation.x = THREE.MathUtils.damp(
        this.headGroup.rotation.x,
        0.56 * slideWeight,
        22,
        dt
      );
      this.headGroup.rotation.z = THREE.MathUtils.damp(
        this.headGroup.rotation.z,
        -this.torso.rotation.z * 0.72,
        20,
        dt
      );
      this.headGroup.rotation.y = THREE.MathUtils.damp(
        this.headGroup.rotation.y,
        -this.torso.rotation.y * 0.88,
        20,
        dt
      );

      // Lead right leg/boot extended straight forward above ground
      this.rightLeg.rotation.x = THREE.MathUtils.damp(
        this.rightLeg.rotation.x,
        -0.86 * slideWeight - 0.34 * (1 - slideWeight) + skidVib * 1.6,
        24,
        dt
      );
      this.rightLeg.rotation.y = THREE.MathUtils.damp(this.rightLeg.rotation.y, -0.06, 20, dt);
      this.rightLeg.rotation.z = THREE.MathUtils.damp(this.rightLeg.rotation.z, -0.1, 20, dt);
      this.rightShinPivot.rotation.x = THREE.MathUtils.damp(
        this.rightShinPivot.rotation.x,
        0.16 + exitEase * 0.35,
        22,
        dt
      );

      // Trailing left leg tucked outward/back cleanly without clipping the floor
      this.leftLeg.rotation.x = THREE.MathUtils.damp(
        this.leftLeg.rotation.x,
        -0.26 * slideWeight,
        22,
        dt
      );
      this.leftLeg.rotation.y = THREE.MathUtils.damp(
        this.leftLeg.rotation.y,
        0.24 * slideWeight,
        20,
        dt
      );
      this.leftLeg.rotation.z = THREE.MathUtils.damp(
        this.leftLeg.rotation.z,
        0.38 * slideWeight,
        20,
        dt
      );
      this.leftShinPivot.rotation.x = THREE.MathUtils.damp(
        this.leftShinPivot.rotation.x,
        2.22 * slideWeight + 0.9 * (1 - slideWeight),
        22,
        dt
      );

      // Braced trailing counterbalance left arm + ready weapon right arm
      if (!this.isReloading && !isAiming && this.meleeSwingAngle <= 0.05) {
        this.leftArm.rotation.x = THREE.MathUtils.damp(
          this.leftArm.rotation.x,
          0.66 * slideWeight + skidVib * 2.0,
          20,
          dt
        );
        this.leftArm.rotation.y = THREE.MathUtils.damp(this.leftArm.rotation.y, 0.24, 20, dt);
        this.leftArm.rotation.z = THREE.MathUtils.damp(
          this.leftArm.rotation.z,
          -0.58 * slideWeight - 0.2,
          20,
          dt
        );
        this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(
          this.leftForearmPivot.rotation.x,
          -0.44,
          20,
          dt
        );

        this.rightArm.rotation.x = THREE.MathUtils.damp(
          this.rightArm.rotation.x,
          -Math.PI / 2 + 0.56 * slideWeight + this.shootRecoil,
          22,
          dt
        );
        this.rightArm.rotation.y = THREE.MathUtils.damp(
          this.rightArm.rotation.y,
          -0.14 - clampedYaw * 0.25,
          22,
          dt
        );
        this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 0.12, 22, dt);
        this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(
          this.rightForearmPivot.rotation.x,
          -0.26,
          22,
          dt
        );
      }
    } else {
      // Smoothly recover slide-specific head/torso/leg twist offsets when not sliding
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, 0, 14, dt);
      this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, 0, 14, dt);
      this.headGroup.rotation.z = THREE.MathUtils.damp(this.headGroup.rotation.z, 0, 14, dt);
      this.torso.rotation.y = THREE.MathUtils.damp(this.torso.rotation.y, 0, 14, dt);
      this.leftLeg.rotation.y = THREE.MathUtils.damp(this.leftLeg.rotation.y, 0, 14, dt);
      this.leftLeg.rotation.z = THREE.MathUtils.damp(this.leftLeg.rotation.z, 0, 14, dt);
      this.rightLeg.rotation.y = THREE.MathUtils.damp(this.rightLeg.rotation.y, 0, 14, dt);
      this.rightLeg.rotation.z = THREE.MathUtils.damp(this.rightLeg.rotation.z, 0, 14, dt);

      // 2. Tactical Low-Profile Crouch Movement Stance
      if (this.isCrouching && this.isGrounded) {
        const crouchSpeed = isMoving ? 8.5 : 0;
        if (isMoving) this.runPhase += dt * crouchSpeed;
        const crouchStride = isMoving ? Math.sin(this.runPhase) * 0.38 : 0;

        this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, 0.28, 15, dt);
        this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, 0, 15, dt);
        this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 1.28, 17, dt);

        this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, -0.68 + crouchStride, 15, dt);
        this.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.leftShinPivot.rotation.x, 1.24, 15, dt);
        this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, -0.58 - crouchStride, 15, dt);
        this.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rightShinPivot.rotation.x, 1.14, 15, dt);
      } else if (!this.isGrounded) {
        // 3. Airborne Jump / Air-Strafe / Wall-Kick Pose
        this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, 0.1, 10, dt);
        this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, 0, 10, dt);
        this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 1.82, 12, dt);

        this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, -0.55, 12, dt);
        this.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.leftShinPivot.rotation.x, 1.15, 12, dt);
        this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0.25, 12, dt);
        this.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rightShinPivot.rotation.x, 0.55, 12, dt);

        if (!isAiming) {
          this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, -1.65, 10, dt);
          this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, -0.4, 10, dt);
          this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, -0.45, 10, dt);
          this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -1.35, 10, dt);
          this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, -0.4, 10, dt);
        }
        return;
      } else if (this.isRunning) {
        // 4. Athletic RIVALS Combat Sprint with Knee & Elbow Flexion
        const rate = 13.5 * Math.max(0.75, Math.min(1.5, this.moveSpeedRatio));
        this.runPhase += dt * rate;
        const legSwing = Math.sin(this.runPhase) * 0.78;
        const bounce = Math.abs(Math.cos(this.runPhase)) * 0.08;

        this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, 0.14, 14, dt);
        this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, Math.sin(this.runPhase) * 0.04, 12, dt);
        this.torso.position.y = 1.76 + bounce;

        // Legs + dynamic knee bend during lift phase
        this.leftLeg.rotation.x = legSwing;
        this.leftShinPivot.rotation.x = Math.max(0.08, -Math.cos(this.runPhase) * 0.85 + 0.35);

        this.rightLeg.rotation.x = -legSwing;
        this.rightShinPivot.rotation.x = Math.max(0.08, Math.cos(this.runPhase) * 0.85 + 0.35);

        // Natural counter-arm pump with bent elbows
        if (!isAiming) {
          this.leftArm.rotation.x = -legSwing * 0.82;
          this.leftArm.rotation.y = 0;
          this.leftArm.rotation.z = -0.14;
          this.leftForearmPivot.rotation.x = -0.58 - Math.max(0, -legSwing) * 0.35;

          this.rightArm.rotation.x = legSwing * 0.72 - 0.25;
          this.rightArm.rotation.y = 0;
          this.rightArm.rotation.z = 0.12;
          this.rightForearmPivot.rotation.x = -0.52;
        }
      } else {
        // 5. Realistic Combat Idle Breathing Stance (with Gojo Celestial Levitation Hover in Final Form)
        const isGojoHover = this.isFinalFormActive && this.finalFormVariant === 'gojo';
        const breathe = isGojoHover
          ? 0.26 + Math.sin(this.finalFormPhase * 1.4) * 0.08
          : Math.sin(Date.now() * 0.0032) * 0.028;
        this.torso.rotation.x = THREE.MathUtils.damp(this.torso.rotation.x, isGojoHover ? -0.05 : 0.03, 10, dt);
        this.torso.rotation.z = THREE.MathUtils.damp(this.torso.rotation.z, 0, 10, dt);
        this.torso.position.y = THREE.MathUtils.damp(this.torso.position.y, 1.78 + breathe, 12, dt);

        this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, isGojoHover ? -0.16 : -0.06, 10, dt);
        this.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.leftShinPivot.rotation.x, isGojoHover ? 0.26 : 0.1, 10, dt);
        this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, isGojoHover ? 0.12 : 0.08, 10, dt);
        this.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rightShinPivot.rotation.x, isGojoHover ? 0.22 : 0.06, 10, dt);

        if (!isAiming) {
          this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, isGojoHover ? -0.25 : -0.15, 10, dt);
          this.leftArm.rotation.y = THREE.MathUtils.damp(this.leftArm.rotation.y, 0.1, 10, dt);
          this.leftArm.rotation.z = THREE.MathUtils.damp(this.leftArm.rotation.z, isGojoHover ? -0.34 : -0.12, 10, dt);
          this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, -0.35, 10, dt);
        }
      }
    }

    // 6. Upper-Body Aiming / Reloading / Melee Overrides (compensates for reclined torso during slide!)
    const slideArmPitchComp = this.isSliding ? 0.56 : 0;
    if (this.isReloading) {
      this.rightArm.rotation.x = -0.95 + slideArmPitchComp;
      this.rightArm.rotation.y = -0.35;
      this.rightForearmPivot.rotation.x = -0.75;
      this.leftArm.rotation.x = -1.05 + slideArmPitchComp;
      this.leftArm.rotation.y = 0.45;
      this.leftForearmPivot.rotation.x = -0.85;
    } else if (isAiming) {
      this.rightArm.rotation.x = -Math.PI / 2.25 + slideArmPitchComp + this.shootRecoil;
      this.rightArm.rotation.y = -0.16;
      this.rightArm.rotation.z = 0.08;
      this.rightForearmPivot.rotation.x = -0.22 - this.shootRecoil * 0.25;

      // Support hand reaches across to cradle barrel handguard
      this.leftArm.rotation.x = -Math.PI / 2.45 + slideArmPitchComp;
      this.leftArm.rotation.y = 0.44;
      this.leftArm.rotation.z = 0.05;
      this.leftForearmPivot.rotation.x = -0.38;
    } else if (this.meleeSwingAngle > 0.05) {
      const slashWave = Math.sin(this.meleeSwingAngle * Math.PI);
      this.torso.rotation.y = (1 - this.meleeSwingAngle) * -0.55 + slashWave * 0.48;
      this.rightArm.rotation.x = -Math.PI / 2 + slideArmPitchComp + slashWave * 1.55;
      this.rightArm.rotation.y = Math.cos(this.meleeSwingAngle * Math.PI) * 1.05;
      this.rightForearmPivot.rotation.x = -0.2;
      this.leftArm.rotation.x = -0.48 - slashWave * 0.45;
      this.leftArm.rotation.z = -0.35 - slashWave * 0.32;
    } else if (!this.isRunning && !this.isSliding) {
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.52, 8, dt);
      this.rightArm.rotation.y = THREE.MathUtils.damp(this.rightArm.rotation.y, -0.1, 8, dt);
      this.rightArm.rotation.z = THREE.MathUtils.damp(this.rightArm.rotation.z, 0.08, 8, dt);
      this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, -0.45, 8, dt);
    }
  }

  public triggerRecoil() {
    this.shootRecoil = 0.35;
  }

  public triggerMeleeSwing() {
    this.meleeSwingAngle = 1.0;
  }

  private updateFinalFormAnimation(dt: number, isMoving: boolean, isAiming: boolean) {
    if (!this.isFinalFormActive || !this.finalFormVariant) return;

    this.finalFormPhase += dt * (isMoving ? 4.4 : 2.6);
    const t = this.finalFormPhase;

    // Transformation burst timeline (1.25s)
    let burstFactor = 0;
    if (this.finalFormTransformTimer > 0) {
      this.finalFormTransformTimer = Math.max(0, this.finalFormTransformTimer - dt);
      const norm = 1 - this.finalFormTransformTimer / this.finalFormTransformDuration;
      burstFactor = Math.sin(norm * Math.PI);
      const targetScale = norm < 0.45 ? 0.2 + norm * 2.1 : 1.15 - (norm - 0.45) * 0.27;
      this.finalFormScale = THREE.MathUtils.damp(this.finalFormScale, Math.max(0.15, targetScale), 14, dt);

      this.finalFormBurstRing.visible = true;
      const ringScale = 0.5 + norm * 5.2;
      this.finalFormBurstRing.scale.set(ringScale, ringScale, 1);
      const ringMat = this.finalFormBurstRing.material as THREE.MeshBasicMaterial;
      ringMat.opacity = (1 - norm) * 0.85;
    } else {
      this.finalFormScale = THREE.MathUtils.damp(this.finalFormScale, 1.0, 10, dt);
      this.finalFormBurstRing.visible = false;
    }

    // Aura column pulse
    const colScale = 0.95 + Math.sin(t * 1.8) * 0.08 + burstFactor * 0.35;
    this.finalFormAuraColumn.scale.set(colScale, 1 + burstFactor * 0.4, colScale);
    this.finalFormAuraColumn.rotation.y += dt * (1.8 + burstFactor * 5.0);
    const colMat = this.finalFormAuraColumn.material as THREE.MeshBasicMaterial;
    colMat.opacity = 0.16 + Math.sin(t * 2.4) * 0.05 + burstFactor * 0.22;

    if (this.finalFormVariant === 'gojo') {
      const transformNorm =
        this.finalFormTransformTimer > 0
          ? Math.max(0, Math.min(1, 1 - this.finalFormTransformTimer / this.finalFormTransformDuration))
          : 1;
      const inCompressionBeat = this.finalFormTransformTimer > 0 && transformNorm < 0.26;
      this.gojoFinalGroup.scale.setScalar(this.finalFormScale);

      // Articulated 3D wing flap + dramatic tuck-then-erupt spread during awakening
      const airBoost = !this.isGrounded ? 0.28 : 0;
      const wingTuck = inCompressionBeat ? -0.45 : 0;
      const flap = Math.sin(t * 1.45) * 0.18 + burstFactor * 0.54 + airBoost + wingTuck;
      this.gojoWingL.rotation.y = -0.26 - flap;
      this.gojoWingL.rotation.z = 0.12 + flap * 0.35;
      this.gojoWingR.rotation.y = 0.26 + flap;
      this.gojoWingR.rotation.z = -0.12 - flap * 0.35;

      // Counter-rotating celestial halos & chest core
      this.gojoHaloOuter.rotation.z += dt * (0.9 + burstFactor * 6.5);
      this.gojoHaloInner.rotation.z -= dt * (1.7 + burstFactor * 8.0);
      this.gojoChestCore.rotation.y += dt * (2.2 + burstFactor * 5.0);
      this.gojoChestCore.rotation.x = Math.sin(t) * 0.3;

      // Orbiting Blue, Red, and Hollow Purple spheres: compress inward during Beat 1, then burst outward!
      const orbScale = inCompressionBeat
        ? THREE.MathUtils.damp(this.gojoOrbOrbit.scale.x, 0.42, 16, dt)
        : THREE.MathUtils.damp(this.gojoOrbOrbit.scale.x, 1 + burstFactor * 0.38, 12, dt);
      this.gojoOrbOrbit.scale.setScalar(orbScale);
      this.gojoOrbOrbit.rotation.y += dt * (2.1 + burstFactor * 8.5);
      this.gojoOrbOrbit.rotation.x = Math.sin(t * 0.55) * 0.24 + burstFactor * 0.35;
      this.gojoOrbOrbit.rotation.z = Math.cos(t * 0.45) * 0.18;
      this.gojoOrbOrbit.position.y = this.torso.position.y + 0.08 + Math.sin(t * 1.3) * 0.14;

      this.gojoHeadCrown.rotation.y -= dt * (1.4 + burstFactor * 3.5);
      this.gojoHeadCrown.position.y = Math.sin(t * 1.6) * 0.03;
    } else {
      // Sukuna True Form 3D animations
      this.sukunaFinalGroup.scale.setScalar(this.finalFormScale);

      // Rib-blade flare
      const bladeFlare = Math.sin(t * 1.6) * 0.16 + burstFactor * 0.48 + (isMoving ? 0.14 : 0);
      this.sukunaWingL.rotation.y = -0.24 - bladeFlare;
      this.sukunaWingR.rotation.y = 0.24 + bladeFlare;

      // Quad Demon Lower Arms (Domain hand-sign on burst, combat slash & run counter-swing)
      if (burstFactor > 0.2) {
        // Malevolent Shrine clasped/flared demon pose
        this.sukunaExtraArmL.rotation.set(-0.95, 0.55, -0.45 - burstFactor * 0.3);
        this.sukunaExtraForearmL.rotation.x = -0.9;
        this.sukunaExtraArmR.rotation.set(-0.95, -0.55, 0.45 + burstFactor * 0.3);
        this.sukunaExtraForearmR.rotation.x = -0.9;
      } else if (this.meleeSwingAngle > 0.05) {
        const sw = Math.sin(this.meleeSwingAngle * Math.PI) * 1.5;
        this.sukunaExtraArmL.rotation.set(-1.35 + sw, 0.45, -0.5);
        this.sukunaExtraForearmL.rotation.x = -0.35;
        this.sukunaExtraArmR.rotation.set(-1.35 - sw * 0.7, -0.45, 0.5);
        this.sukunaExtraForearmR.rotation.x = -0.35;
      } else if (isAiming) {
        this.sukunaExtraArmL.rotation.set(-0.85, 0.35, -0.58);
        this.sukunaExtraForearmL.rotation.x = -0.82;
        this.sukunaExtraArmR.rotation.set(-0.85 + this.shootRecoil * 0.8, -0.35, 0.58);
        this.sukunaExtraForearmR.rotation.x = -0.82;
      } else {
        const armSwing = isMoving ? Math.sin(this.runPhase + 0.8) * 0.62 : Math.sin(t * 1.1) * 0.12;
        this.sukunaExtraArmL.rotation.x = THREE.MathUtils.damp(this.sukunaExtraArmL.rotation.x, -0.32 - armSwing, 10, dt);
        this.sukunaExtraArmL.rotation.z = THREE.MathUtils.damp(this.sukunaExtraArmL.rotation.z, -0.46, 10, dt);
        this.sukunaExtraForearmL.rotation.x = THREE.MathUtils.damp(this.sukunaExtraForearmL.rotation.x, -0.78, 10, dt);

        this.sukunaExtraArmR.rotation.x = THREE.MathUtils.damp(this.sukunaExtraArmR.rotation.x, -0.32 + armSwing, 10, dt);
        this.sukunaExtraArmR.rotation.z = THREE.MathUtils.damp(this.sukunaExtraArmR.rotation.z, 0.46, 10, dt);
        this.sukunaExtraForearmR.rotation.x = THREE.MathUtils.damp(this.sukunaExtraForearmR.rotation.x, -0.78, 10, dt);
      }

      this.sukunaShrineHalo.rotation.z -= dt * (1.2 + burstFactor * 5.0);
      this.sukunaFloorSigil.rotation.y += dt * (1.5 + burstFactor * 4.0);
      const sigilPulse = 1 + Math.sin(t * 2.0) * 0.07;
      this.sukunaFloorSigil.scale.set(sigilPulse, 1, sigilPulse);
    }

    // Update 3D Blazing Golden Celestial Aura (Orbiting Cosmic Stars + Swirling Particle Column)
    this.goldenAuraGroup.visible = this.fullAuraEnabled;
    if (this.fullAuraEnabled) {
      const starBoost = 1 + burstFactor * 0.45;
      for (let i = 0; i < this.auraStarParams.length; i++) {
        const sp = this.auraStarParams[i];
        const ang = t * sp.speed + sp.phase;
        const rad = sp.radius * (1 + burstFactor * 0.55);

        _auraPos.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
        _auraOrbitEuler.set(sp.tiltX, 0, sp.tiltZ);
        _auraOrbitQuat.setFromEuler(_auraOrbitEuler);
        _auraPos.applyQuaternion(_auraOrbitQuat);
        _auraPos.y += sp.yOff + Math.sin(t * 2.4 + sp.phase) * 0.16;

        _auraEuler.set(t * 2.4 + i, t * 3.2 + i * 0.7, t * 1.5);
        _auraQuat.setFromEuler(_auraEuler);
        const s = sp.scale * this.finalFormScale * starBoost * (0.85 + 0.18 * Math.sin(t * 5.2 + i));
        _auraScale.set(s, s * 1.35, s);

        _auraMat4.compose(_auraPos, _auraQuat, _auraScale);
        this.auraCosmicStarsMesh.setMatrixAt(i, _auraMat4);
      }
      this.auraCosmicStarsMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < this.auraSwirlParticles.length; i++) {
        const p = this.auraSwirlParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.life = 0;
          p.maxLife = 0.7 + Math.random() * 0.75;
          p.angle = Math.random() * Math.PI * 2;
          p.radius = 0.55 + Math.random() * 0.95;
          p.y = 0.08 + Math.random() * 0.45;
          p.radialVel = burstFactor > 0.15 ? 2.2 + Math.random() * 2.0 : 0.22 + Math.random() * 0.55;
        }

        const lifePct = p.life / p.maxLife;
        p.angle += dt * p.speed * (1 + burstFactor * 1.8);
        p.radius += dt * p.radialVel * (1 + burstFactor * 2.2);
        p.y += dt * (2.05 + burstFactor * 2.2);

        const idx3 = i * 3;
        this.auraSwirlPositions[idx3] = Math.cos(p.angle) * p.radius;
        this.auraSwirlPositions[idx3 + 1] = p.y;
        this.auraSwirlPositions[idx3 + 2] = Math.sin(p.angle) * p.radius;

        const fade = Math.sin(lifePct * Math.PI) * (0.8 + burstFactor * 0.2);
        _auraColor.setHex(p.colorHex).multiplyScalar(fade);
        this.auraSwirlColors[idx3] = _auraColor.r;
        this.auraSwirlColors[idx3 + 1] = _auraColor.g;
        this.auraSwirlColors[idx3 + 2] = _auraColor.b;
      }

      const posAttr = this.auraSwirlPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const colAttr = this.auraSwirlPoints.geometry.getAttribute('color') as THREE.BufferAttribute;
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  }
}

// Module-level shared geometries so 8+ characters share GPU buffers with zero GC lag
const _charGeoCache = {
  contactShadow: new THREE.CircleGeometry(0.78, 20),
  chest: new THREE.CylinderGeometry(0.56, 0.44, 0.96, 16),
  pelvis: new THREE.CylinderGeometry(0.45, 0.42, 0.34, 14),
  vestCore: new THREE.CylinderGeometry(0.6, 0.49, 0.8, 16),
  armorPlate: new THREE.BoxGeometry(0.7, 0.62, 0.1),
  pouch: new THREE.BoxGeometry(0.24, 0.3, 0.16),
  collar: new THREE.CylinderGeometry(0.32, 0.42, 0.14, 14),
  strap: new THREE.BoxGeometry(0.2, 0.14, 0.72),
  radio: new THREE.BoxGeometry(0.16, 0.24, 0.14),
  antenna: new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6),
  belt: new THREE.CylinderGeometry(0.49, 0.5, 0.18, 16),
  buckle: new THREE.BoxGeometry(0.28, 0.18, 0.08),
  holster: new THREE.BoxGeometry(0.18, 0.38, 0.24),
  backpackMain: new THREE.BoxGeometry(0.74, 0.92, 0.28),
  backpackCore: new THREE.BoxGeometry(0.36, 0.56, 0.08),
  canister: new THREE.CylinderGeometry(0.085, 0.085, 0.62, 10),
  stowedHandle: new THREE.CylinderGeometry(0.036, 0.036, 1.45, 8),
  stowedBlade: new THREE.BoxGeometry(0.62, 0.11, 0.14),
  neck: new THREE.CylinderGeometry(0.16, 0.21, 0.26, 12),
  headSphere: new THREE.SphereGeometry(0.43, 24, 18),
  nose: new THREE.ConeGeometry(0.055, 0.15, 6),
  ear: new THREE.SphereGeometry(0.085, 10, 8),
  hairCap: new THREE.SphereGeometry(0.45, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
  hairLock: new THREE.ConeGeometry(0.22, 0.44, 6),
  earpiece: new THREE.CylinderGeometry(0.075, 0.075, 0.05, 8),
  shoulderPad: new THREE.SphereGeometry(0.24, 12, 10),
  upperArm: new THREE.CapsuleGeometry(0.16, 0.42, 6, 12),
  jointCap: new THREE.SphereGeometry(0.14, 10, 8),
  forearm: new THREE.CapsuleGeometry(0.135, 0.42, 6, 12),
  wristDevice: new THREE.CylinderGeometry(0.16, 0.16, 0.22, 12),
  wristScreen: new THREE.PlaneGeometry(0.2, 0.14),
  glove: new THREE.BoxGeometry(0.28, 0.24, 0.3),
  bicepBand: new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12),
  thigh: new THREE.CapsuleGeometry(0.195, 0.42, 6, 12),
  shin: new THREE.CapsuleGeometry(0.16, 0.42, 6, 12),
  kneePad: new THREE.SphereGeometry(0.14, 10, 8),
  bootUpper: new THREE.BoxGeometry(0.36, 0.34, 0.46),
  bootSole: new THREE.BoxGeometry(0.39, 0.1, 0.54),
};

const _wingFeatherShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.06);
  s.lineTo(0.82, -0.14);
  s.lineTo(1.22, 0.0);
  s.lineTo(0.76, 0.16);
  s.lineTo(0, 0.07);
  s.closePath();
  return s;
})();

const _ribBladeShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.05);
  s.lineTo(0.7, -0.18);
  s.lineTo(1.18, 0.14);
  s.lineTo(0.55, 0.14);
  s.lineTo(0, 0.05);
  s.closePath();
  return s;
})();

const _finalFormGeoCache = {
  auraColumn: new THREE.CylinderGeometry(0.95, 1.32, 3.1, 24, 1, true),
  shockwaveRing: new THREE.TorusGeometry(1.15, 0.08, 10, 36),
  wingSpine: new THREE.BoxGeometry(1.15, 0.07, 0.09),
  wingFeather: new THREE.ExtrudeGeometry(_wingFeatherShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  }),
  ribBlade: new THREE.ExtrudeGeometry(_ribBladeShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  }),
  haloOuter: new THREE.TorusGeometry(1.18, 0.048, 10, 40),
  haloInner: new THREE.TorusGeometry(0.84, 0.036, 10, 32),
  chestCore: new THREE.OctahedronGeometry(0.2, 0),
  orbSphere: new THREE.SphereGeometry(0.18, 16, 12),
  orbGlowRing: new THREE.TorusGeometry(0.25, 0.025, 8, 22),
  demonShoulder: new THREE.SphereGeometry(0.22, 12, 10),
  extraUpperArm: new THREE.CapsuleGeometry(0.145, 0.38, 6, 12),
  extraForearm: new THREE.CapsuleGeometry(0.125, 0.38, 6, 12),
  demonBand: new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12),
  extraClaw: new THREE.BoxGeometry(0.25, 0.22, 0.26),
  clawSpike: new THREE.ConeGeometry(0.08, 0.28, 6),
  shrineSpoke: new THREE.BoxGeometry(0.09, 0.56, 0.07),
  floorSigilOuter: new THREE.RingGeometry(1.42, 1.64, 36),
  floorSigilInner: new THREE.RingGeometry(0.95, 1.08, 24),
  horn: new THREE.ConeGeometry(0.1, 0.48, 8),
  hornTip: new THREE.ConeGeometry(0.075, 0.42, 8),
  cosmicStarGeo: new THREE.OctahedronGeometry(0.14, 0),
};

/**
 * Drop-in Three.js Character & Motion Controller with smooth movement,
 * sprinting, sliding/crouching, jumping, dashing, and clamped dt.
 */
export class CharacterController {
  public mesh: THREE.Group;
  public state: MotionState;

  private readonly gravity = -28;
  private readonly moveSpeed = 12;
  private readonly sprintSpeed = 15.5;
  private readonly slideSpeed = 18;
  private readonly jumpForce = 11.5;
  private readonly dashSpeed = 28;
  private readonly standingHeight = 2.0;
  private readonly slidingHeight = 1.0;

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly leftArm: THREE.Mesh;
  private readonly rightArm: THREE.Mesh;
  private readonly leftLeg: THREE.Mesh;
  private readonly rightLeg: THREE.Mesh;
  private runCycle: number = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.mesh = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.55,
      metalness: 0.1,
    });
    const vestMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.45,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.48,
      metalness: 0.05,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.72,
    });
    const limbMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.68,
      metalness: 0.15,
    });
    this.materials.push(bodyMat, vestMat, headMat, visorMat, limbMat);

    const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
      this.geometries.push(geo);
      return geo;
    };

    // Composite blocky Roblox-style character rig grounded at y = 0
    const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 1.05, 0.58)), bodyMat);
    torso.position.y = 1.25;
    torso.name = 'torso';
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.mesh.add(torso);

    const chestRig = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.06, 0.72, 0.64)), vestMat);
    chestRig.position.y = 1.28;
    chestRig.castShadow = true;
    this.mesh.add(chestRig);

    const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.7, 0.7)), headMat);
    head.position.y = 2.15;
    head.name = 'head';
    head.castShadow = true;
    head.receiveShadow = true;
    this.mesh.add(head);

    const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.18, 0.1)), visorMat);
    visor.position.set(0, 2.2, 0.34);
    this.mesh.add(visor);

    const armGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.92, 0.36));
    this.leftArm = new THREE.Mesh(armGeo, bodyMat);
    this.leftArm.position.set(-0.7, 1.26, 0);
    this.leftArm.castShadow = true;
    this.mesh.add(this.leftArm);

    this.rightArm = new THREE.Mesh(armGeo, bodyMat);
    this.rightArm.position.set(0.7, 1.26, 0);
    this.rightArm.castShadow = true;
    this.mesh.add(this.rightArm);

    const legGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.74, 0.46));
    this.leftLeg = new THREE.Mesh(legGeo, limbMat);
    this.leftLeg.position.set(-0.25, 0.37, 0);
    this.leftLeg.castShadow = true;
    this.leftLeg.receiveShadow = true;
    this.mesh.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, limbMat);
    this.rightLeg.position.set(0.25, 0.37, 0);
    this.rightLeg.castShadow = true;
    this.rightLeg.receiveShadow = true;
    this.mesh.add(this.rightLeg);

    scene.add(this.mesh);

    this.state = {
      velocity: new THREE.Vector3(),
      isGrounded: true,
      isSliding: false,
      isSprinting: false,
      dashCooldown: 0,
      dashTimer: 0,
    };
  }

  public update(
    rawDelta: number,
    keys: Record<string, boolean>,
    cameraYaw: number,
    floorY = 0
  ): void {
    // Clamp delta to prevent teleporting/glitching on frame drops
    const dt = clampMotionDelta(rawDelta, 0.05);
    if (dt === 0) return;

    // Update timers
    if (this.state.dashCooldown > 0) this.state.dashCooldown = Math.max(0, this.state.dashCooldown - dt);
    if (this.state.dashTimer > 0) this.state.dashTimer = Math.max(0, this.state.dashTimer - dt);

    // Input direction relative to camera yaw
    _ctrlInput.set(
      (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0),
      0,
      (keys['KeyS'] ? 1 : 0) - (keys['KeyW'] ? 1 : 0)
    );

    const hasInput = _ctrlInput.lengthSq() > 0;
    if (hasInput) {
      _ctrlInput.normalize().applyAxisAngle(_ctrlUp, cameraYaw);
    }

    // Slide / Crouch (Shift) & Sprint state
    const shiftDown = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
    this.state.isSliding = shiftDown && this.state.isGrounded;
    this.state.isSprinting = hasInput && !this.state.isSliding && Boolean(keys['KeyW'] || keys['Sprint']);

    const targetScaleY = this.state.isSliding
      ? this.slidingHeight / this.standingHeight
      : 1.0;
    this.mesh.scale.y = THREE.MathUtils.damp(this.mesh.scale.y, targetScaleY, 15, dt);

    // Dash (Ctrl)
    if (
      (keys['ControlLeft'] || keys['ControlRight']) &&
      this.state.dashCooldown <= 0 &&
      hasInput
    ) {
      this.state.dashTimer = 0.16;
      this.state.dashCooldown = 1.2;
      this.state.velocity.x = _ctrlInput.x * this.dashSpeed;
      this.state.velocity.z = _ctrlInput.z * this.dashSpeed;
    }

    // Horizontal movement
    if (this.state.dashTimer <= 0) {
      const targetSpeed = this.state.isSliding
        ? this.slideSpeed
        : this.state.isSprinting
        ? this.sprintSpeed
        : this.moveSpeed;
      const targetVx = _ctrlInput.x * targetSpeed;
      const targetVz = _ctrlInput.z * targetSpeed;
      const accel = this.state.isGrounded ? 14 : 6;

      this.state.velocity.x = THREE.MathUtils.damp(this.state.velocity.x, targetVx, accel, dt);
      this.state.velocity.z = THREE.MathUtils.damp(this.state.velocity.z, targetVz, accel, dt);
    }

    // Jump (Space)
    if (keys['Space'] && this.state.isGrounded) {
      this.state.velocity.y = this.jumpForce;
      this.state.isGrounded = false;
    }

    // Apply gravity
    this.state.velocity.y += this.gravity * dt;

    // Move character
    this.mesh.position.addScaledVector(this.state.velocity, dt);

    // Ground collision
    if (this.mesh.position.y <= floorY) {
      this.mesh.position.y = floorY;
      this.state.velocity.y = 0;
      this.state.isGrounded = true;
    }

    // Face movement direction smoothly using shortest angular delta
    if (_ctrlInput.lengthSq() > 0.01) {
      const targetAngle = Math.atan2(_ctrlInput.x, _ctrlInput.z);
      const diff = Math.atan2(
        Math.sin(targetAngle - this.mesh.rotation.y),
        Math.cos(targetAngle - this.mesh.rotation.y)
      );
      this.mesh.rotation.y += diff * (1 - Math.exp(-12 * dt));
    }

    // Procedural limb stride / slide feedback
    const horizSpeed = Math.hypot(this.state.velocity.x, this.state.velocity.z);
    if (this.state.isSliding) {
      this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0.5, 18, dt);
      this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, -0.8, 18, dt);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, 0.35, 18, dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, -0.35, 18, dt);
    } else if (horizSpeed > 0.6 && this.state.isGrounded) {
      this.runCycle += dt * Math.min(16, horizSpeed * 0.85);
      const swing = Math.sin(this.runCycle) * 0.62;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.8;
      this.rightArm.rotation.x = swing * 0.8;
    } else {
      this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 12, dt);
      this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 12, dt);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, 0, 12, dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, 0, 12, dt);
    }
  }

  public dispose(): void {
    this.scene.remove(this.mesh);
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
