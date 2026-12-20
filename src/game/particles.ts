/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { ElementType } from './elements';
import { configureTexture } from './textures';

export interface FloatingDamageNumber {
  id: number;
  text: string;
  position: THREE.Vector3;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
  sprite: THREE.Sprite;
}

// Pre-allocated shared geometries and material caches to eliminate Garbage Collection lag
const _sparkBoxGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
const _woodChunkGeo = new THREE.BoxGeometry(0.32, 0.34, 0.32);
const _debrisDodecaGeo = new THREE.DodecahedronGeometry(0.28);
const _debrisOctaGeo = new THREE.OctahedronGeometry(0.22);
const _debrisTetraGeo = new THREE.TetrahedronGeometry(0.28);
const _fleshMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
const _sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
const _ringGeo = new THREE.RingGeometry(0.3, 0.85, 20);
const _slashGeo = new THREE.BoxGeometry(2.6, 0.06, 0.14);

const basicColorMatCache = new Map<number, THREE.MeshBasicMaterial>();
const woodMatCache = new Map<number, THREE.MeshStandardMaterial>();
const damageTextureCache = new Map<string, THREE.CanvasTexture>();

function getCachedBasicMat(colorHex: number): THREE.MeshBasicMaterial {
  let mat = basicColorMatCache.get(colorHex);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color: colorHex });
    basicColorMatCache.set(colorHex, mat);
  }
  return mat;
}

function getCachedWoodMat(colorHex: number): THREE.MeshStandardMaterial {
  let mat = woodMatCache.get(colorHex);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.8 });
    woodMatCache.set(colorHex, mat);
  }
  return mat;
}

function getDamageTexture(damage: number, isHeadshot: boolean): THREE.CanvasTexture {
  const key = `${damage}_${isHeadshot}`;
  const existing = damageTextureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const text = isHeadshot ? `${damage}! CRIT` : `${damage}`;
  const color = isHeadshot ? '#f87171' : '#facc15';

  ctx.fillStyle = '#000000';
  ctx.font = isHeadshot ? 'bold 32px monospace' : 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeText(text, 64, 32);

  ctx.fillStyle = color;
  ctx.fillText(text, 64, 32);

  const tex = configureTexture(new THREE.CanvasTexture(canvas), 4, true);
  damageTextureCache.set(key, tex);
  return tex;
}

let cachedGoldenStarTexture: THREE.CanvasTexture | null = null;

export function getGoldenStarTexture(): THREE.CanvasTexture {
  if (cachedGoldenStarTexture) return cachedGoldenStarTexture;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  // Soft solar corona halo
  const radial = ctx.createRadialGradient(half, half, 2, half, half, half);
  radial.addColorStop(0, 'rgba(255, 251, 235, 1.0)');
  radial.addColorStop(0.22, 'rgba(254, 240, 138, 0.92)');
  radial.addColorStop(0.48, 'rgba(250, 204, 21, 0.45)');
  radial.addColorStop(0.8, 'rgba(245, 158, 11, 0.12)');
  radial.addColorStop(1, 'rgba(245, 158, 11, 0.0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point cosmic star flare
  ctx.save();
  ctx.translate(half, half);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -half * 0.92);
    ctx.quadraticCurveTo(6, -6, 10, 0);
    ctx.quadraticCurveTo(6, 6, 0, 0);
    ctx.quadraticCurveTo(-6, 6, -10, 0);
    ctx.quadraticCurveTo(-6, -6, 0, -half * 0.92);
    ctx.fill();
  }
  ctx.restore();

  const tex = configureTexture(new THREE.CanvasTexture(canvas), 4, true);
  cachedGoldenStarTexture = tex;
  return tex;
}

const MAX_DEBRIS = 115;
const MAX_RINGS = 30;
const MAX_TRACERS = 30;
const MAX_DAMAGE_NUMS = 20;

export class ParticleSystem {
  public scene: THREE.Scene;
  private particleGroup: THREE.Group;
  private damageNumbers: FloatingDamageNumber[] = [];
  private damageIdCounter = 0;

  // Tracers
  private activeTracers: Array<{
    mesh: THREE.Line;
    life: number;
    maxLife: number;
  }> = [];

  // Impact Sparks / Fragments
  private activeDebris: Array<{
    mesh: THREE.Mesh;
    velocity: THREE.Vector3;
    rotationSpeed: THREE.Vector3;
    life: number;
    maxLife: number;
    baseScale?: number;
    sharedGeo?: boolean;
    sharedMat?: boolean;
  }> = [];

  // Expanding shockwave rings
  private activeRings: Array<{
    mesh: THREE.Mesh;
    growthRate: number;
    life: number;
    maxLife: number;
    sharedGeo?: boolean;
  }> = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.particleGroup = new THREE.Group();
    this.particleGroup.name = 'ParticleSystemGroup';
    this.scene.add(this.particleGroup);
  }

  private pushDebris(entry: {
    mesh: THREE.Mesh;
    velocity: THREE.Vector3;
    rotationSpeed: THREE.Vector3;
    life: number;
    maxLife: number;
    baseScale?: number;
    sharedGeo?: boolean;
    sharedMat?: boolean;
  }) {
    if (this.activeDebris.length >= MAX_DEBRIS) {
      const oldest = this.activeDebris.shift();
      if (oldest) {
        this.particleGroup.remove(oldest.mesh);
        if (!oldest.sharedGeo) oldest.mesh.geometry.dispose();
        if (!oldest.sharedMat) (oldest.mesh.material as THREE.Material).dispose();
      }
    }
    this.particleGroup.add(entry.mesh);
    this.activeDebris.push(entry);
  }

  private pushRing(entry: {
    mesh: THREE.Mesh;
    growthRate: number;
    life: number;
    maxLife: number;
    sharedGeo?: boolean;
  }) {
    if (this.activeRings.length >= MAX_RINGS) {
      const oldest = this.activeRings.shift();
      if (oldest) {
        this.particleGroup.remove(oldest.mesh);
        if (!oldest.sharedGeo) oldest.mesh.geometry.dispose();
        (oldest.mesh.material as THREE.Material).dispose();
      }
    }
    this.particleGroup.add(entry.mesh);
    this.activeRings.push(entry);
  }

  // 1. Bullet Tracer
  public spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number = 0xfacc15) {
    if (this.activeTracers.length >= MAX_TRACERS) {
      const oldest = this.activeTracers.shift();
      if (oldest) {
        this.particleGroup.remove(oldest.mesh);
        oldest.mesh.geometry.dispose();
        (oldest.mesh.material as THREE.Material).dispose();
      }
    }

    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      linewidth: 3,
    });
    const line = new THREE.Line(geo, mat);
    this.particleGroup.add(line);

    this.activeTracers.push({
      mesh: line,
      life: 0.12,
      maxLife: 0.12,
    });
  }

  // 2. Hit Sparks / Blood / Debris (Zero Geo/Mat allocation!)
  public spawnHitSparks(position: THREE.Vector3, normal: THREE.Vector3, isFlesh: boolean = false) {
    const count = isFlesh ? 5 : 8;
    const mat = isFlesh ? _fleshMat : _sparkMat;

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(_sparkBoxGeo, mat);
      mesh.position.copy(position);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 8 + normal.x * 4,
        Math.random() * 6 + 2 + normal.y * 3,
        (Math.random() - 0.5) * 8 + normal.z * 4
      );

      this.pushDebris({
        mesh,
        velocity: vel,
        rotationSpeed: new THREE.Vector3(
          Math.random() * 10,
          Math.random() * 10,
          Math.random() * 10
        ),
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        sharedGeo: true,
        sharedMat: true,
      });
    }
  }

  // 2a. Roblox Slide Ground Skid Friction Sparks & Kickback Dust
  public spawnSlideSkid(
    position: THREE.Vector3,
    slideDir: THREE.Vector3,
    isBurst: boolean = false
  ) {
    const count = isBurst ? 7 : 3;
    const dustMat = getCachedBasicMat(0xcbd5e1);
    const warmMat = getCachedBasicMat(0xfef08a);

    const dirX = Math.abs(slideDir.x) + Math.abs(slideDir.z) > 0.01 ? slideDir.x : 0;
    const dirZ = Math.abs(slideDir.x) + Math.abs(slideDir.z) > 0.01 ? slideDir.z : -1;

    for (let i = 0; i < count; i++) {
      const isSpark = i % 2 === 0;
      const mat = isSpark ? (i % 4 === 0 ? warmMat : _sparkMat) : dustMat;
      const mesh = new THREE.Mesh(_sparkBoxGeo, mat);

      mesh.position.set(
        position.x + dirX * 0.35 + (Math.random() - 0.5) * 0.65,
        position.y + 0.1 + Math.random() * 0.08,
        position.z + dirZ * 0.35 + (Math.random() - 0.5) * 0.65
      );

      const backSpeed = (isBurst ? 6.5 : 4.2) + Math.random() * 4.5;
      const sideJitter = (Math.random() - 0.5) * (isBurst ? 7.5 : 4.2);
      const vel = new THREE.Vector3(
        -dirX * backSpeed + -dirZ * sideJitter,
        (isSpark ? 2.6 : 1.6) + Math.random() * (isBurst ? 4.4 : 2.8),
        -dirZ * backSpeed + dirX * sideJitter
      );

      this.pushDebris({
        mesh,
        velocity: vel,
        rotationSpeed: new THREE.Vector3(
          Math.random() * 14,
          Math.random() * 14,
          Math.random() * 14
        ),
        life: (isBurst ? 0.28 : 0.18) + Math.random() * 0.12,
        maxLife: isBurst ? 0.4 : 0.3,
        baseScale: isSpark ? 0.95 : 1.65,
        sharedGeo: true,
        sharedMat: true,
      });
    }
  }

  // 2b. High-Impact Weapon-Matched Burst at Exact Hit / Explosion Point
  public spawnWeaponImpactBurst(
    position: THREE.Vector3,
    normal: THREE.Vector3,
    weaponColorHex: number,
    intensity: number = 1.0,
    isCrit: boolean = false,
    isExplosion: boolean = false
  ) {
    const clampedInt = Math.max(0.45, Math.min(3.2, intensity));
    const nx = Math.abs(normal.x) + Math.abs(normal.y) + Math.abs(normal.z) > 0.01 ? normal.x : 0;
    const ny = Math.abs(normal.x) + Math.abs(normal.y) + Math.abs(normal.z) > 0.01 ? normal.y : 1;
    const nz = Math.abs(normal.x) + Math.abs(normal.y) + Math.abs(normal.z) > 0.01 ? normal.z : 0;

    // 1. Primary additive shockwave ring oriented to impact surface
    const primaryRingMat = new THREE.MeshBasicMaterial({
      color: weaponColorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isCrit || isExplosion ? 0.96 : 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const primaryRing = new THREE.Mesh(_ringGeo, primaryRingMat);
    primaryRing.position.set(position.x + nx * 0.08, position.y + ny * 0.08, position.z + nz * 0.08);
    if (isExplosion) {
      primaryRing.rotation.x = Math.PI / 2;
    } else {
      primaryRing.quaternion.setFromUnitVectors(
        THREE.Object3D.DEFAULT_UP,
        new THREE.Vector3(nx, ny, nz).normalize()
      );
      primaryRing.rotateX(Math.PI / 2);
    }
    this.pushRing({
      mesh: primaryRing,
      growthRate: (isExplosion ? 26 : 15) * (0.7 + clampedInt * 0.55),
      life: isExplosion ? 0.38 : 0.24,
      maxLife: isExplosion ? 0.38 : 0.24,
      sharedGeo: true,
    });

    // 2. Secondary white-hot/gold core shockwave ring on heavy hits, crits, or explosions
    if (isExplosion || isCrit || clampedInt >= 1.25) {
      const coreRingMat = new THREE.MeshBasicMaterial({
        color: isCrit ? 0xfef08a : 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const coreRing = new THREE.Mesh(_ringGeo, coreRingMat);
      coreRing.position.copy(position);
      coreRing.rotation.set(
        Math.PI / 2 + (Math.random() - 0.5) * 0.7,
        (Math.random() - 0.5) * 0.7,
        0
      );
      this.pushRing({
        mesh: coreRing,
        growthRate: 18 * (0.65 + clampedInt * 0.5),
        life: 0.22,
        maxLife: 0.22,
        sharedGeo: true,
      });
    }

    // 3. Directional high-energy weapon spark shards & starburst fragments
    const matPrimary = getCachedBasicMat(weaponColorHex);
    const matHotCore = getCachedBasicMat(isCrit ? 0xfef08a : 0xffffff);
    const shardCount = Math.min(22, Math.max(5, Math.round((isExplosion ? 12 : 6) * clampedInt)));
    const speedBase = (isExplosion ? 13 : 8.5) * (0.75 + clampedInt * 0.4);

    for (let i = 0; i < shardCount; i++) {
      const geo =
        i % 3 === 0 ? _debrisOctaGeo : i % 3 === 1 ? _debrisTetraGeo : _sparkBoxGeo;
      const mat = i % 4 === 0 ? matHotCore : matPrimary;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(position);

      const spread = isExplosion ? 1.8 : 1.15;
      const dirPush = isExplosion ? 0.35 : 0.85;
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * spread + nx * dirPush,
        Math.random() * (isExplosion ? 1.25 : 0.95) + ny * dirPush * 0.7,
        (Math.random() - 0.5) * spread + nz * dirPush
      )
        .normalize()
        .multiplyScalar(speedBase * (0.55 + Math.random() * 0.75));

      const baseScale =
        (geo === _sparkBoxGeo ? 1.35 : 0.45) * (0.72 + clampedInt * 0.35);

      this.pushDebris({
        mesh,
        velocity: vel,
        rotationSpeed: new THREE.Vector3(
          Math.random() * 16,
          Math.random() * 16,
          Math.random() * 16
        ),
        life: (isExplosion ? 0.34 : 0.22) + Math.random() * 0.16,
        maxLife: isExplosion ? 0.5 : 0.38,
        baseScale,
        sharedGeo: true,
        sharedMat: true,
      });
    }

    // 4. High-impact radial streak rays for heavy hits, crits, and explosions
    if (isExplosion || isCrit || clampedInt >= 1.2) {
      const rayCount = isExplosion ? 6 : 4;
      for (let i = 0; i < rayCount; i++) {
        const rayMat = i % 2 === 0 ? matPrimary : matHotCore;
        const ray = new THREE.Mesh(_slashGeo, rayMat);
        ray.position.copy(position);
        ray.rotation.set(
          (Math.random() - 0.5) * 1.8,
          Math.random() * Math.PI * 2,
          (Math.random() - 0.5) * 1.8
        );
        const rayVel = new THREE.Vector3(
          Math.cos(ray.rotation.y) * 5 * clampedInt,
          2 + Math.random() * 4,
          Math.sin(ray.rotation.y) * 5 * clampedInt
        );
        this.pushDebris({
          mesh: ray,
          velocity: rayVel,
          rotationSpeed: new THREE.Vector3(0, 6, 4),
          life: 0.16 + Math.random() * 0.08,
          maxLife: 0.24,
          baseScale: 0.48 + clampedInt * 0.28,
          sharedGeo: true,
          sharedMat: true,
        });
      }
    }
  }

  // 3. Wood Shatter Debris (Zero Geo/Mat allocation!)
  public spawnWoodBreakDebris(center: THREE.Vector3) {
    const count = 10;
    const woodColors = [0x9c5f32, 0xa66838, 0x5c3317, 0xd97706];

    for (let i = 0; i < count; i++) {
      const color = woodColors[i % woodColors.length];
      const mat = getCachedWoodMat(color);
      const mesh = new THREE.Mesh(_woodChunkGeo, mat);
      mesh.scale.set(
        0.7 + Math.random() * 0.8,
        0.7 + Math.random() * 0.9,
        0.7 + Math.random() * 0.8
      );

      mesh.position.set(
        center.x + (Math.random() - 0.5) * 2,
        center.y + (Math.random() - 0.5) * 2,
        center.z + (Math.random() - 0.5) * 2
      );

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        Math.random() * 10 + 3,
        (Math.random() - 0.5) * 14
      );

      this.pushDebris({
        mesh,
        velocity: vel,
        rotationSpeed: new THREE.Vector3(
          Math.random() * 8,
          Math.random() * 8,
          Math.random() * 8
        ),
        life: 0.7 + Math.random() * 0.35,
        maxLife: 1.05,
        sharedGeo: true,
        sharedMat: true,
      });
    }
  }

  // 4. Explosion Shockwave Ring & Fireball
  public spawnExplosion(center: THREE.Vector3) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const ring = new THREE.Mesh(_ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(center);

    this.pushRing({
      mesh: ring,
      growthRate: 24,
      life: 0.4,
      maxLife: 0.4,
      sharedGeo: true,
    });

    const matRed = getCachedBasicMat(0xef4444);
    const matAmber = getCachedBasicMat(0xf59e0b);
    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(_debrisDodecaGeo, i % 3 !== 0 ? matRed : matAmber);
      mesh.position.copy(center);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 18,
        Math.random() * 12 + 4,
        (Math.random() - 0.5) * 18
      );

      this.pushDebris({
        mesh,
        velocity: vel,
        rotationSpeed: new THREE.Vector3(
          Math.random() * 12,
          Math.random() * 12,
          Math.random() * 12
        ),
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        sharedGeo: true,
        sharedMat: true,
      });
    }
  }

  // 4a. Magical / Anti-Friction Shockwave Burst
  public spawnMagicBurst(center: THREE.Vector3, primaryColor: number, secondaryColor: number, growthRate: number = 22) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: primaryColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const ring = new THREE.Mesh(_ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(center);

    this.pushRing({
      mesh: ring,
      growthRate,
      life: 0.38,
      maxLife: 0.38,
      sharedGeo: true,
    });

    const pMat = getCachedBasicMat(primaryColor);
    const sMat = getCachedBasicMat(secondaryColor);
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(_debrisOctaGeo, i % 2 === 0 ? pMat : sMat);
      mesh.position.copy(center);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        Math.random() * 10 + 3,
        (Math.random() - 0.5) * 14
      );

      this.pushDebris({
        mesh,
        velocity: vel,
        rotationSpeed: new THREE.Vector3(
          Math.random() * 12,
          Math.random() * 12,
          Math.random() * 12
        ),
        life: 0.38 + Math.random() * 0.2,
        maxLife: 0.58,
        sharedGeo: true,
        sharedMat: true,
      });
    }
  }

  // 4a-2. Blazing Golden Celestial Shockwave Burst & Star Shards (SSS Final Form)
  public spawnGoldenFinalFormShockwave(center: THREE.Vector3, isBurst: boolean = true) {
    // Primary expanding solar gold ground ring
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isBurst ? 0.95 : 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const outerRing = new THREE.Mesh(_ringGeo, outerMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.set(center.x, Math.max(0.14, center.y + 0.14), center.z);
    this.pushRing({
      mesh: outerRing,
      growthRate: isBurst ? 38 : 22,
      life: isBurst ? 0.52 : 0.42,
      maxLife: isBurst ? 0.52 : 0.42,
      sharedGeo: true,
    });

    if (isBurst) {
      // Secondary white-gold tilted shockwave ring for multi-axis impact
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const innerRing = new THREE.Mesh(_ringGeo, innerMat);
      innerRing.rotation.set(Math.PI / 2 - 0.28, 0.2, 0);
      innerRing.position.set(center.x, center.y + 1.1, center.z);
      this.pushRing({
        mesh: innerRing,
        growthRate: 28,
        life: 0.44,
        maxLife: 0.44,
        sharedGeo: true,
      });
    }

    const starCount = isBurst ? 16 : 6;
    const matWhiteGold = getCachedBasicMat(0xfffbeb);
    const matSolarGold = getCachedBasicMat(0xfacc15);
    const matAmber = getCachedBasicMat(0xf59e0b);

    for (let i = 0; i < starCount; i++) {
      const ang = (i / starCount) * Math.PI * 2 + Math.random() * 0.35;
      const speed = isBurst ? 11 + Math.random() * 10 : 5 + Math.random() * 4;
      const geo = i % 2 === 0 ? _debrisOctaGeo : _debrisTetraGeo;
      const mat = i % 3 === 0 ? matWhiteGold : i % 3 === 1 ? matSolarGold : matAmber;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        center.x + Math.cos(ang) * 0.45,
        center.y + 0.8 + Math.random() * 1.1,
        center.z + Math.sin(ang) * 0.45
      );

      const vel = new THREE.Vector3(
        Math.cos(ang) * speed,
        isBurst ? 6 + Math.random() * 9 : 4 + Math.random() * 5,
        Math.sin(ang) * speed
      );

      this.pushDebris({
        mesh,
        velocity: vel,
        rotationSpeed: new THREE.Vector3(
          Math.random() * 14,
          Math.random() * 14,
          Math.random() * 14
        ),
        life: isBurst ? 0.55 + Math.random() * 0.22 : 0.4 + Math.random() * 0.18,
        maxLife: isBurst ? 0.77 : 0.58,
        sharedGeo: true,
        sharedMat: true,
      });
    }
  }

  // 4a-3. Gojo Honored One / Limitless Domain Convergence VFX Burst
  public spawnGojoAwakeningBurst(center: THREE.Vector3) {
    const ringColors = [0x38bdf8, 0xf43f5e, 0xa855f7, 0xfacc15];
    ringColors.forEach((col, idx) => {
      const ringMat = new THREE.MeshBasicMaterial({
        color: col,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const ring = new THREE.Mesh(_ringGeo, ringMat);
      ring.position.set(center.x, center.y + 1.4 + idx * 0.18, center.z);
      ring.rotation.set(
        Math.PI / 2 + (idx - 1.5) * 0.32,
        idx * 0.45,
        (idx % 2 === 0 ? 1 : -1) * 0.28
      );
      this.pushRing({
        mesh: ring,
        growthRate: 26 + idx * 6,
        life: 0.48 + idx * 0.05,
        maxLife: 0.48 + idx * 0.05,
        sharedGeo: true,
      });
    });

    const blueMat = getCachedBasicMat(0x38bdf8);
    const purpleMat = getCachedBasicMat(0xa855f7);
    const goldMat = getCachedBasicMat(0xfacc15);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const mat = i % 3 === 0 ? blueMat : i % 3 === 1 ? purpleMat : goldMat;
      const mesh = new THREE.Mesh(i % 2 === 0 ? _debrisOctaGeo : _slashGeo, mat);
      mesh.position.set(center.x, center.y + 1.5, center.z);
      mesh.rotation.set(0.4, ang, 0.25);
      this.pushDebris({
        mesh,
        velocity: new THREE.Vector3(Math.cos(ang) * 14, 5 + Math.random() * 8, Math.sin(ang) * 14),
        rotationSpeed: new THREE.Vector3(8, 12, 6),
        life: 0.48 + Math.random() * 0.18,
        maxLife: 0.66,
        baseScale: i % 2 === 0 ? 0.85 : 0.72,
        sharedGeo: true,
        sharedMat: true,
      });
    }
  }

  // 4b. Elemental Power VFX: Explosions, Rings, Shards (supports Gojo, Sukuna, & all 10 elements)
  public spawnElementalExplosion(center: THREE.Vector3, element: ElementType) {
    let primaryColor = 0xf97316;
    let secondaryColor = 0xef4444;

    if (element === 'ice') {
      primaryColor = 0x38bdf8;
      secondaryColor = 0x0284c7;
    } else if (element === 'lightning') {
      primaryColor = 0xfacc15;
      secondaryColor = 0xa855f7;
    } else if (element === 'wind') {
      primaryColor = 0x10b981;
      secondaryColor = 0x6ee7b7;
    } else if (element === 'earth') {
      primaryColor = 0x84cc16;
      secondaryColor = 0xd97706;
    } else if (element === 'shadow') {
      primaryColor = 0xa855f7;
      secondaryColor = 0x4c1d95;
    } else if (element === 'light') {
      primaryColor = 0xf59e0b;
      secondaryColor = 0xfef3c7;
    } else if (element === 'plasma') {
      primaryColor = 0xec4899;
      secondaryColor = 0x06b6d4;
    } else if (element === 'gojo') {
      primaryColor = 0x9333ea; // Hollow Purple core
      secondaryColor = 0x38bdf8; // Six Eyes cyan
    } else if (element === 'sukuna') {
      primaryColor = 0xdc2626; // Malevolent Crimson
      secondaryColor = 0xf97316; // Fuga Divine Flame
    }

    const ringMat = new THREE.MeshBasicMaterial({
      color: primaryColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const ring = new THREE.Mesh(_ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(center);

    this.pushRing({
      mesh: ring,
      growthRate: element === 'gojo' || element === 'sukuna' ? 36 : 28,
      life: 0.45,
      maxLife: 0.45,
      sharedGeo: true,
    });

    const count = element === 'earth' ? 12 : 16;
    const shardGeo =
      element === 'ice'
        ? _debrisTetraGeo
        : element === 'earth'
        ? _woodChunkGeo
        : _debrisDodecaGeo;
    const pMat = getCachedBasicMat(primaryColor);
    const sMat = getCachedBasicMat(secondaryColor);

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(shardGeo, Math.random() > 0.4 ? pMat : sMat);
      mesh.position.copy(center);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 20,
        Math.random() * 14 + 5,
        (Math.random() - 0.5) * 20
      );

      this.pushDebris({
        mesh,
        velocity: vel,
        rotationSpeed: new THREE.Vector3(
          Math.random() * 14,
          Math.random() * 14,
          Math.random() * 14
        ),
        life: 0.5 + Math.random() * 0.25,
        maxLife: 0.75,
        sharedGeo: true,
        sharedMat: true,
      });
    }
  }

  // 4c. Sukuna Dismantle / Cleave Razor Slash Arcs
  public spawnSlashArcs(center: THREE.Vector3, count: number = 6, colorHex: number = 0xef4444) {
    const matPrimary = getCachedBasicMat(colorHex);
    const matEdge = getCachedBasicMat(0xfef2f2);

    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(_slashGeo, i % 3 === 0 ? matEdge : matPrimary);
      mesh.position.set(
        center.x + (Math.random() - 0.5) * 3.5,
        center.y + 0.6 + Math.random() * 2.4,
        center.z + (Math.random() - 0.5) * 3.5
      );
      mesh.rotation.set(
        (Math.random() - 0.5) * 1.4,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 1.4
      );
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 6
      );

      this.pushDebris({
        mesh,
        velocity: vel,
        rotationSpeed: new THREE.Vector3(0, 12, 8),
        life: 0.28 + Math.random() * 0.14,
        maxLife: 0.42,
        sharedGeo: true,
        sharedMat: true,
      });
    }
  }

  // 4d. Lightning Bolt Zig-Zag Strike
  public spawnLightningBolt(from: THREE.Vector3, to: THREE.Vector3) {
    const points: THREE.Vector3[] = [];
    points.push(from.clone());

    const segments = 6;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const intermediate = new THREE.Vector3().lerpVectors(from, to, t);
      intermediate.x += (Math.random() - 0.5) * 1.6;
      intermediate.y += (Math.random() - 0.5) * 1.6;
      intermediate.z += (Math.random() - 0.5) * 1.6;
      points.push(intermediate);
    }
    points.push(to.clone());

    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color: 0xfef08a,
      linewidth: 3,
      transparent: true,
      opacity: 1.0,
    });
    const line = new THREE.Line(geo, mat);
    this.particleGroup.add(line);

    if (this.activeTracers.length >= MAX_TRACERS) {
      const oldest = this.activeTracers.shift();
      if (oldest) {
        this.particleGroup.remove(oldest.mesh);
        oldest.mesh.geometry.dispose();
        (oldest.mesh.material as THREE.Material).dispose();
      }
    }
    this.activeTracers.push({
      mesh: line,
      life: 0.25,
      maxLife: 0.25,
    });

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const ring = new THREE.Mesh(_ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(to);
    this.pushRing({
      mesh: ring,
      growthRate: 20,
      life: 0.25,
      maxLife: 0.25,
      sharedGeo: true,
    });
  }

  // 4e. Temporary Solid Ice Block Encasing Frozen Target
  public spawnIceBlock(targetPos: THREE.Vector3, duration: number = 2.5): THREE.Mesh {
    const geo = new THREE.BoxGeometry(2.2, 3.2, 2.2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.75,
    });
    const iceBlock = new THREE.Mesh(geo, mat);
    iceBlock.position.set(targetPos.x, targetPos.y + 1.4, targetPos.z);
    this.particleGroup.add(iceBlock);

    const edgesGeo = new THREE.EdgesGeometry(geo);
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xe0f2fe });
    const wireframe = new THREE.LineSegments(edgesGeo, edgeMat);
    iceBlock.add(wireframe);

    setTimeout(() => {
      this.particleGroup.remove(iceBlock);
      geo.dispose();
      mat.dispose();
      edgesGeo.dispose();
      edgeMat.dispose();
      this.spawnElementalExplosion(iceBlock.position, 'ice');
    }, duration * 1000);

    return iceBlock;
  }

  // 4f. Earth Seismic Stone Spikes Erupting from Ground
  public spawnEarthSpikes(center: THREE.Vector3) {
    const count = 6;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 2.2 + Math.random() * 1.5;
      const spikePos = new THREE.Vector3(
        center.x + Math.cos(angle) * radius,
        0,
        center.z + Math.sin(angle) * radius
      );

      const spikeGeo = new THREE.ConeGeometry(0.4, 2.2 + Math.random() * 0.8, 5);
      const spikeMat = new THREE.MeshBasicMaterial({ color: 0x78716c });
      const spike = new THREE.Mesh(spikeGeo, spikeMat);
      spike.position.copy(spikePos);
      spike.rotation.x = (Math.random() - 0.5) * 0.3;
      spike.rotation.z = (Math.random() - 0.5) * 0.3;
      this.particleGroup.add(spike);

      this.spawnWoodBreakDebris(spikePos);

      setTimeout(() => {
        this.particleGroup.remove(spike);
        spikeGeo.dispose();
        spikeMat.dispose();
      }, 3500);
    }
  }

  // 4g. Vortex Tornado Swirl Rings
  public spawnTornadoCyclone(center: THREE.Vector3) {
    for (let i = 0; i < 4; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
      });
      const ring = new THREE.Mesh(_ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.scale.setScalar(1.4 + i * 0.6);
      ring.position.set(center.x, 0.4 + i * 1.8, center.z);

      this.pushRing({
        mesh: ring,
        growthRate: 16,
        life: 0.6 + i * 0.1,
        maxLife: 0.6 + i * 0.1,
        sharedGeo: true,
      });
    }
  }

  // 4h. Create 3D Domain Expansion Barrier Dome (Gojo Infinite Void / Sukuna Malevolent Shrine / Elemental Domains)
  public createDomainBarrierGroup(
    center: THREE.Vector3,
    element: ElementType,
    radius: number = 25
  ): THREE.Group {
    const group = new THREE.Group();
    group.position.set(center.x, 0, center.z);

    let domeColor = 0x38bdf8;
    let ringColor = 0x93c5fd;
    if (element === 'gojo') {
      domeColor = 0x1e3a8a;
      ringColor = 0x38bdf8;
    } else if (element === 'sukuna') {
      domeColor = 0x7f1d1d;
      ringColor = 0xef4444;
    } else if (element === 'fire') {
      domeColor = 0x9a3412;
      ringColor = 0xf97316;
    } else if (element === 'lightning') {
      domeColor = 0x4c1d95;
      ringColor = 0xfacc15;
    } else if (element === 'wind') {
      domeColor = 0x064e3b;
      ringColor = 0x10b981;
    } else if (element === 'earth') {
      domeColor = 0x3f6212;
      ringColor = 0x84cc16;
    } else if (element === 'shadow') {
      domeColor = 0x2e1065;
      ringColor = 0xa855f7;
    } else if (element === 'light') {
      domeColor = 0x78350f;
      ringColor = 0xfbbf24;
    } else if (element === 'plasma') {
      domeColor = 0x831843;
      ringColor = 0x06b6d4;
    }

    // 1. Translucent outer barrier dome
    const domeGeo = new THREE.SphereGeometry(radius, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const domeMat = new THREE.MeshBasicMaterial({
      color: domeColor,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const domeMesh = new THREE.Mesh(domeGeo, domeMat);
    group.add(domeMesh);

    // 2. Wireframe geodesic cage
    const wireGeo = new THREE.SphereGeometry(radius - 0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const wireMat = new THREE.MeshBasicMaterial({
      color: ringColor,
      wireframe: true,
      transparent: true,
      opacity: element === 'gojo' ? 0.35 : 0.25,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    group.add(wireMesh);

    // 3. Glowing ground boundary ring
    const floorRingGeo = new THREE.RingGeometry(radius - 0.8, radius, 40);
    const floorRingMat = new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const floorRing = new THREE.Mesh(floorRingGeo, floorRingMat);
    floorRing.rotation.x = Math.PI / 2;
    floorRing.position.y = 0.15;
    group.add(floorRing);

    // 4. Special Domain Architecture
    if (element === 'gojo') {
      // Infinite Void: Orbiting cosmic infinity rings & radiant star core overhead
      for (let r = 0; r < 2; r++) {
        const orbitGeo = new THREE.TorusGeometry(radius * (0.45 + r * 0.22), 0.2, 8, 36);
        const orbitMat = new THREE.MeshBasicMaterial({
          color: r === 0 ? 0x38bdf8 : 0xc084fc,
          transparent: true,
          opacity: 0.75,
        });
        const orbit = new THREE.Mesh(orbitGeo, orbitMat);
        orbit.position.y = 8 + r * 3;
        orbit.rotation.x = Math.PI / 3 + r * 0.5;
        orbit.name = `orbit_${r}`;
        group.add(orbit);
      }
      const coreGeo = new THREE.SphereGeometry(1.8, 12, 12);
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 11;
      group.add(core);
    } else if (element === 'sukuna') {
      // Malevolent Shrine: 3D Cursed Crimson Torii Gate Shrine rising in center
      const shrineGroup = new THREE.Group();
      const pillarGeo = new THREE.CylinderGeometry(0.45, 0.55, 8.5, 8);
      const darkCrimsonMat = new THREE.MeshBasicMaterial({ color: 0x450a0a });
      const brightRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

      const leftPillar = new THREE.Mesh(pillarGeo, darkCrimsonMat);
      leftPillar.position.set(-3.2, 4.25, 0);
      const rightPillar = new THREE.Mesh(pillarGeo, darkCrimsonMat);
      rightPillar.position.set(3.2, 4.25, 0);
      shrineGroup.add(leftPillar, rightPillar);

      // Top Kasagi Roof Crossbeam & Lower Nuki Crossbeam
      const topBeamGeo = new THREE.BoxGeometry(10.5, 0.9, 1.3);
      const topBeam = new THREE.Mesh(topBeamGeo, brightRedMat);
      topBeam.position.set(0, 8.6, 0);
      shrineGroup.add(topBeam);

      const lowerBeamGeo = new THREE.BoxGeometry(8.4, 0.55, 0.8);
      const lowerBeam = new THREE.Mesh(lowerBeamGeo, darkCrimsonMat);
      lowerBeam.position.set(0, 6.7, 0);
      shrineGroup.add(lowerBeam);

      // Glowing Cursed Shrine Core
      const skullCoreGeo = new THREE.OctahedronGeometry(1.1);
      const skullCore = new THREE.Mesh(skullCoreGeo, brightRedMat);
      skullCore.position.set(0, 7.6, 0);
      shrineGroup.add(skullCore);

      group.add(shrineGroup);
    }

    this.scene.add(group);
    return group;
  }

  public disposeObjectGroup(group: THREE.Group) {
    this.scene.remove(group);
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material.dispose();
      }
    });
  }

  // 5. Floating 3D Damage Number (Zero GC churn via texture cache)
  public spawnDamageNumber(
    position: THREE.Vector3,
    damage: number,
    isHeadshot: boolean = false
  ) {
    if (this.damageNumbers.length >= MAX_DAMAGE_NUMS) {
      const oldest = this.damageNumbers.shift();
      if (oldest) {
        this.particleGroup.remove(oldest.sprite);
        oldest.sprite.material.dispose();
      }
    }

    const tex = getDamageTexture(damage, isHeadshot);
    const text = isHeadshot ? `${damage}! CRIT` : `${damage}`;
    const color = isHeadshot ? '#f87171' : '#facc15';

    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(position);
    sprite.position.y += 0.8;
    sprite.scale.set(isHeadshot ? 1.8 : 1.3, isHeadshot ? 0.9 : 0.65, 1);

    this.particleGroup.add(sprite);

    this.damageNumbers.push({
      id: ++this.damageIdCounter,
      text,
      position: sprite.position,
      color,
      scale: isHeadshot ? 1.8 : 1.3,
      life: 0.85,
      maxLife: 0.85,
      sprite,
    });
  }

  public update(dt: number) {
    // 1. Update tracers
    for (let i = this.activeTracers.length - 1; i >= 0; i--) {
      const tr = this.activeTracers[i];
      tr.life -= dt;
      const opacity = tr.life / tr.maxLife;
      (tr.mesh.material as THREE.LineBasicMaterial).opacity = opacity;

      if (tr.life <= 0) {
        this.particleGroup.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        (tr.mesh.material as THREE.Material).dispose();
        this.activeTracers.splice(i, 1);
      }
    }

    // 2. Update debris physics
    for (let i = this.activeDebris.length - 1; i >= 0; i--) {
      const deb = this.activeDebris[i];
      deb.life -= dt;

      // Gravity
      deb.velocity.y -= 26 * dt;
      deb.mesh.position.addScaledVector(deb.velocity, dt);

      // Spin
      deb.mesh.rotation.x += deb.rotationSpeed.x * dt;
      deb.mesh.rotation.y += deb.rotationSpeed.y * dt;

      // Floor bounce clamp
      if (deb.mesh.position.y < 0.1) {
        deb.mesh.position.y = 0.1;
        deb.velocity.y = -deb.velocity.y * 0.4;
        deb.velocity.x *= 0.7;
        deb.velocity.z *= 0.7;
      }

      // Shrink towards end
      const scale = Math.max(0, deb.life / deb.maxLife) * (deb.baseScale ?? 1);
      deb.mesh.scale.setScalar(scale);

      if (deb.life <= 0) {
        this.particleGroup.remove(deb.mesh);
        if (!deb.sharedGeo) deb.mesh.geometry.dispose();
        if (!deb.sharedMat) (deb.mesh.material as THREE.Material).dispose();
        this.activeDebris.splice(i, 1);
      }
    }

    // 3. Update rings
    for (let i = this.activeRings.length - 1; i >= 0; i--) {
      const ring = this.activeRings[i];
      ring.life -= dt;
      const progress = 1 - ring.life / ring.maxLife;

      ring.mesh.scale.addScalar(ring.growthRate * dt);
      (ring.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - progress);

      if (ring.life <= 0) {
        this.particleGroup.remove(ring.mesh);
        if (!ring.sharedGeo) ring.mesh.geometry.dispose();
        (ring.mesh.material as THREE.Material).dispose();
        this.activeRings.splice(i, 1);
      }
    }

    // 4. Update damage numbers
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const dn = this.damageNumbers[i];
      dn.life -= dt;

      dn.position.y += 2.0 * dt;
      dn.sprite.position.copy(dn.position);

      const alpha = Math.max(0, dn.life / dn.maxLife);
      dn.sprite.material.opacity = alpha;

      if (dn.life <= 0) {
        this.particleGroup.remove(dn.sprite);
        dn.sprite.material.dispose();
        this.damageNumbers.splice(i, 1);
      }
    }
  }

  public clearAll() {
    this.activeTracers.forEach((tr) => {
      this.particleGroup.remove(tr.mesh);
      tr.mesh.geometry.dispose();
      (tr.mesh.material as THREE.Material).dispose();
    });
    this.activeTracers = [];

    this.activeDebris.forEach((deb) => {
      this.particleGroup.remove(deb.mesh);
      if (!deb.sharedGeo) deb.mesh.geometry.dispose();
      if (!deb.sharedMat) (deb.mesh.material as THREE.Material).dispose();
    });
    this.activeDebris = [];

    this.activeRings.forEach((ring) => {
      this.particleGroup.remove(ring.mesh);
      if (!ring.sharedGeo) ring.mesh.geometry.dispose();
      (ring.mesh.material as THREE.Material).dispose();
    });
    this.activeRings = [];

    this.damageNumbers.forEach((dn) => {
      this.particleGroup.remove(dn.sprite);
      dn.sprite.material.dispose();
    });
    this.damageNumbers = [];
  }
}
