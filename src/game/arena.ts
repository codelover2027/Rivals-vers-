/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createBouncePadTexture,
  createTargetBullseyeTexture,
  createBiomeDomeTexture,
  getBiomeFloorPbrMaps,
  getBiomeSkylineTextures,
} from './textures';
import {
  enhanceBiomeFloorMaterial,
  enhanceEnergyShaderMaterial,
  enhanceSkyDomeMaterial,
  updateBiomeShaderTime,
} from './biomeShaders';
import { applyBiomeEnvironment } from './applyBiomeEnvironment';

const pmremCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
import {
  BIOMES,
  BIOME_CONFIGS,
  BIOME_LIST,
  LEGACY_BIOME_MAP,
  getSafeBiome,
  type BiomeId,
  type ArenaBiome,
  type BiomeTheme,
  type BiomeConfig,
} from './biomes';

export {
  BIOMES,
  BIOME_CONFIGS,
  BIOME_LIST,
  LEGACY_BIOME_MAP,
  getSafeBiome,
  type BiomeId,
  type ArenaBiome,
  type BiomeTheme,
  type BiomeConfig,
};

export interface BouncePadTrigger {
  position: THREE.Vector3;
  box: THREE.Box3;
  launchVector: THREE.Vector3;
}

export interface ArenaCollisionBox {
  box: THREE.Box3;
  type: 'floor' | 'wall' | 'ramp';
}

/**
 * Interactive Pop-up Bullseye Target for Shooting Practice
 */
export class PracticeTarget {
  public root: THREE.Group;
  public targetPivot: THREE.Group;
  public targetPlate: THREE.Mesh;
  public bonusHaloMesh: THREE.Mesh;
  public colliderBox: THREE.Box3 = new THREE.Box3();
  public basePosition: THREE.Vector3;
  public lane: 'close' | 'mid' | 'long';
  public distanceMeters: number;
  public isDown: boolean = false;
  public downTimer: number = 0;
  public isGoldenBonus: boolean = false;
  public strafePhase: number = Math.random() * Math.PI * 2;
  public strafeSpeed: number = 1.8 + Math.random() * 0.8;
  public strafeWidth: number = 4.0;
  private currentAngleX: number = 0;

  constructor(
    pos: THREE.Vector3,
    lane: 'close' | 'mid' | 'long',
    distMeters: number,
    bullseyeTex: THREE.CanvasTexture
  ) {
    this.basePosition = pos.clone();
    this.lane = lane;
    this.distanceMeters = distMeters;

    this.root = new THREE.Group();
    this.root.position.copy(pos);

    // Fixed Mounting Base Stand
    const baseGeo = new THREE.CylinderGeometry(0.5, 0.6, 0.4, 16);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = 0.2;
    this.root.add(baseMesh);

    // Pivot group for smooth pop-up & fall-down rotation
    this.targetPivot = new THREE.Group();
    this.targetPivot.position.y = 0.4;
    this.root.add(this.targetPivot);

    // Upright Mast / Pole
    const mastHeight = 1.8;
    const mastGeo = new THREE.CylinderGeometry(0.08, 0.08, mastHeight, 10);
    const mastMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5 });
    const mast = new THREE.Mesh(mastGeo, mastMat);
    mast.position.y = mastHeight / 2;
    this.targetPivot.add(mast);

    // Circular Target Plate (facing South towards player at Z = -18)
    const targetGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.08, 32);
    // Cylinder is along Y by default, rotate so face looks forward (-Z)
    targetGeo.rotateX(Math.PI / 2);

    const targetMat = new THREE.MeshStandardMaterial({
      map: bullseyeTex,
      roughness: 0.3,
      metalness: 0.2,
    });
    this.targetPlate = new THREE.Mesh(targetGeo, targetMat);
    this.targetPlate.position.y = mastHeight + 0.3;
    this.targetPivot.add(this.targetPlate);

    // Glowing Bonus Halo for Reflex Drills
    const haloGeo = new THREE.TorusGeometry(0.95, 0.06, 8, 24);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0,
    });
    this.bonusHaloMesh = new THREE.Mesh(haloGeo, haloMat);
    this.bonusHaloMesh.position.y = mastHeight + 0.3;
    this.targetPivot.add(this.bonusHaloMesh);

    // Distance Label Plaque on base
    const plaqueGeo = new THREE.BoxGeometry(0.9, 0.25, 0.1);
    const plaqueMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
    });
    const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaque.position.set(0, 0.3, 0.35);
    this.root.add(plaque);

    this.updateCollider();
  }

  public updateCollider() {
    if (this.isDown) {
      // Shrunk collider when flat on ground
      this.colliderBox.set(new THREE.Vector3(0, -999, 0), new THREE.Vector3(0, -999, 0));
    } else {
      const worldPos = new THREE.Vector3();
      this.targetPlate.getWorldPosition(worldPos);
      this.colliderBox.setFromCenterAndSize(worldPos, new THREE.Vector3(1.8, 1.8, 0.8));
    }
  }

  public hit(isCrit: boolean) {
    this.isDown = true;
    this.downTimer = 1.4; // Stay down 1.4s then pop back up
    this.setGoldenBonus(false);
    this.updateCollider();
  }

  public reset() {
    this.isDown = false;
    this.downTimer = 0;
    this.currentAngleX = 0;
    this.targetPivot.rotation.x = 0;
    this.setGoldenBonus(false);
    this.updateCollider();
  }

  public setGoldenBonus(active: boolean) {
    this.isGoldenBonus = active;
    (this.bonusHaloMesh.material as THREE.MeshBasicMaterial).opacity = active ? 0.95 : 0;
  }

  public update(dt: number, speedMode: 'static' | 'moving' | 'flick') {
    // 1. Pop-up / Pop-down Animation
    if (this.isDown) {
      this.downTimer -= dt;
      if (this.downTimer <= 0) {
        this.isDown = false;
        this.updateCollider();
      }
    }

    const targetAngle = this.isDown ? -Math.PI / 2 : 0;
    this.currentAngleX = THREE.MathUtils.damp(this.currentAngleX, targetAngle, 14, dt);
    this.targetPivot.rotation.x = this.currentAngleX;

    // 2. Lateral Movement / Strafing across lane
    if (speedMode !== 'static') {
      const spd = speedMode === 'flick' ? this.strafeSpeed * 1.8 : this.strafeSpeed;
      this.strafePhase += dt * spd;
      const offsetX = Math.sin(this.strafePhase) * this.strafeWidth;
      this.root.position.x = this.basePosition.x + offsetX;
    } else {
      this.root.position.x = this.basePosition.x;
    }

    this.updateCollider();

    // Rotate bonus halo if active
    if (this.isGoldenBonus) {
      this.bonusHaloMesh.rotation.z += dt * 3;
    }
  }
}

export class ArenaManager {
  public scene: THREE.Scene;
  public renderer: THREE.WebGLRenderer | null;
  public currentBiome: ArenaBiome = 'cyber';

  public collisionBoxes: ArenaCollisionBox[] = [];
  public bouncePads: BouncePadTrigger[] = [];
  public spawnPoints: THREE.Vector3[] = [];
  public targets: PracticeTarget[] = [];

  // Scene Hierarchy
  private arenaGroup: THREE.Group;
  private skyDomeMesh?: THREE.Mesh;
  private ambientParticles?: THREE.Points;
  private ambientUpdateAccum: number = 0;
  private shaderClockAccum: number = 0;
  private hemiLight?: THREE.HemisphereLight;
  private rimLight?: THREE.DirectionalLight;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer | null, initialBiome: ArenaBiome = 'cyber') {
    this.scene = scene;
    this.renderer = renderer;
    this.currentBiome = getSafeBiome(initialBiome).id;

    this.arenaGroup = new THREE.Group();
    this.scene.add(this.arenaGroup);

    this.setupLightingAndEnvironment();
    this.buildCurrentBiome();
  }

  private getMaxAnisotropy(): number {
    if (!this.renderer) return 4;
    return Math.max(1, Math.min(16, this.renderer.capabilities.getMaxAnisotropy()));
  }

  private setupLightingAndEnvironment() {
    // Studio Environment Map for PBR (cached per renderer so biome switches/reloads are instant)
    if (this.renderer) {
      try {
        let envTex = pmremCache.get(this.renderer);
        if (!envTex) {
          const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
          envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
          pmremCache.set(this.renderer, envTex);
          pmremGenerator.dispose();
        }
        this.scene.environment = envTex;
      } catch (e) {
        console.warn('PMREM environment generation failed, using standard hemisphere lighting fallback:', e);
      }
    }

    // Cool Hemisphere Light Fill (complements applyBiomeEnvironment sun + ambient)
    this.hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x1e1b4b, 0.9);
    this.scene.add(this.hemiLight);

    // Rim Backlight
    this.rimLight = new THREE.DirectionalLight(0x818cf8, 0.95);
    this.rimLight.position.set(-35, 32, -35);
    this.scene.add(this.rimLight);
  }

  public applyEnvironment() {
    const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    applyBiomeEnvironment(this.scene, this.currentBiome, {
      enableShadows: Boolean(this.renderer?.shadowMap.enabled),
      shadowMapSize: isMobile ? 1024 : 2048,
      anisotropy: this.getMaxAnisotropy(),
    });
  }

  public setBiome(biome: ArenaBiome | string) {
    const safeBiome = getSafeBiome(biome).id;
    if (this.currentBiome === safeBiome && this.arenaGroup.children.length > 0) {
      this.applyEnvironment();
      return;
    }
    this.currentBiome = safeBiome;
    this.buildCurrentBiome();
  }

  public buildCurrentBiome() {
    const config = getSafeBiome(this.currentBiome);

    // 1. Clear previous arena meshes & collision boxes cleanly
    while (this.arenaGroup.children.length > 0) {
      const child = this.arenaGroup.children[0];
      this.arenaGroup.remove(child);
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }
    this.collisionBoxes = [];
    this.bouncePads = [];
    this.spawnPoints = [];
    this.targets = [];

    // 2. Apply Three.js Biome Environment (Sky, Fog, Ambient/Sun Lighting, Outer Floor, Landmarks)
    this.applyEnvironment();

    if (this.hemiLight) {
      this.hemiLight.color.setHex(config.hemiSkyColor);
      this.hemiLight.groundColor.setHex(config.hemiGroundColor);
      this.hemiLight.intensity = 0.85 * config.theme.ambientIntensity;
    }
    if (this.rimLight) {
      this.rimLight.color.setHex(config.rimColor);
    }

    // 3. Build Geodesic Sky Dome
    this.buildSkyDome(this.currentBiome);

    // 4. Build Ambient Atmospheric Floating Particles
    this.buildAmbientParticles(this.currentBiome);

    // 5. Build Main Floor Platform
    this.buildFloorPlatform(config);

    // 6. Build Themed Arena Layout or Dedicated Training Range
    if (this.currentBiome === 'training') {
      this.buildTrainingRangeLayout(config);
    } else {
      this.buildStandardCombatArena(config);
    }

    // 7. Distant Skyline / Horizon Landmarks
    this.buildDistantScenery(config);
  }

  private buildSkyDome(biome: ArenaBiome) {
    const config = getSafeBiome(biome);
    const domeGeo = new THREE.SphereGeometry(148, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const domeTex = createBiomeDomeTexture(biome, this.getMaxAnisotropy());
    const domeMat = enhanceSkyDomeMaterial(
      new THREE.MeshBasicMaterial({
        map: domeTex,
        side: THREE.BackSide,
        fog: false,
      }),
      config.id,
      config.theme.fogColor,
      config.accentColorHex
    );
    this.skyDomeMesh = new THREE.Mesh(domeGeo, domeMat);
    this.skyDomeMesh.position.y = -6;
    this.arenaGroup.add(this.skyDomeMesh);
  }

  private buildAmbientParticles(biome: ArenaBiome) {
    const particleCount = 72;
    const posArray = new Float32Array(particleCount * 3);
    const colorArray = new Float32Array(particleCount * 3);

    const c1 = new THREE.Color();
    if (biome === 'lava') c1.setHex(0xf97316);
    else if (biome === 'frost') c1.setHex(0x7dd3fc);
    else if (biome === 'desert') c1.setHex(0xfde047);
    else if (biome === 'training') c1.setHex(0x06b6d4);
    else c1.setHex(0x38bdf8);

    for (let i = 0; i < particleCount; i++) {
      posArray[i * 3] = (Math.random() - 0.5) * 62;
      posArray[i * 3 + 1] = Math.random() * 25 + 0.5;
      posArray[i * 3 + 2] = (Math.random() - 0.5) * 62;

      colorArray[i * 3] = c1.r;
      colorArray[i * 3 + 1] = c1.g;
      colorArray[i * 3 + 2] = c1.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colorArray, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.36,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.ambientParticles = new THREE.Points(geo, mat);
    this.arenaGroup.add(this.ambientParticles);
  }

  private buildFloorPlatform(config: BiomeConfig) {
    const aniso = this.getMaxAnisotropy();
    const pbrMaps = getBiomeFloorPbrMaps(config.id, aniso);

    const isFrost = config.id === 'frost';
    const isCyber = config.id === 'cyber';
    const isLava = config.id === 'lava';

    // Central Arena Platform (64x64 units) with unified GLSL biome shader & 512x512 PBR maps
    const floorGeo = new THREE.BoxGeometry(64, 4, 64);
    const floorMat = enhanceBiomeFloorMaterial(
      new THREE.MeshPhysicalMaterial({
        map: pbrMaps.map,
        bumpMap: pbrMaps.bumpMap,
        bumpScale: isFrost ? 0.05 : isLava ? 0.14 : 0.08,
        roughnessMap: pbrMaps.roughnessMap,
        roughness: isFrost ? 0.24 : isCyber ? 0.38 : isLava ? 0.72 : 0.76,
        metalness: isCyber ? 0.36 : isFrost ? 0.16 : isLava ? 0.14 : 0.08,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: pbrMaps.emissiveMap,
        emissiveIntensity: isLava ? 1.15 : isCyber ? 0.95 : isFrost ? 0.55 : 0.65,
        clearcoat: isFrost ? 0.82 : isCyber ? 0.35 : 0.0,
        clearcoatRoughness: isFrost ? 0.14 : 0.25,
        iridescence: isFrost ? 0.38 : 0.0,
        iridescenceIOR: 1.33,
        envMapIntensity: isFrost ? 1.25 : isCyber ? 1.05 : 0.85,
      }),
      config.id,
      config.accentColorHex
    );
    const mainFloor = new THREE.Mesh(floorGeo, floorMat);
    mainFloor.position.y = -2;
    mainFloor.receiveShadow = true;
    this.arenaGroup.add(mainFloor);

    this.collisionBoxes.push({
      box: new THREE.Box3(new THREE.Vector3(-32, -4, -32), new THREE.Vector3(32, 0, 32)),
      type: 'floor',
    });

    // Outer Glowing Border Rim (offset at y = -0.19 so surface never Z-fights with main deck)
    const rimGeo = new THREE.BoxGeometry(65.2, 0.34, 65.2);
    const rimMat = enhanceEnergyShaderMaterial(
      new THREE.MeshPhysicalMaterial({
        color: config.accentColorHex,
        emissive: config.accentColorHex,
        emissiveIntensity: 0.78,
        roughness: 0.16,
        metalness: 0.68,
        clearcoat: 0.75,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.2,
      }),
      config.accentColorHex,
      2.6
    );
    const floorRim = new THREE.Mesh(rimGeo, rimMat);
    floorRim.position.y = -0.19;
    this.arenaGroup.add(floorRim);
  }

  private buildStandardCombatArena(config: BiomeConfig) {
    // 1. Center Battle Monument / High Ground
    const centerPlatformGeo = new THREE.CylinderGeometry(8, 9, 2.5, 8);
    const centerMat = new THREE.MeshPhysicalMaterial({
      color: config.pillarColorHex,
      roughness: 0.46,
      metalness: 0.34,
      clearcoat: 0.24,
      clearcoatRoughness: 0.3,
      envMapIntensity: 1.0,
    });
    const centerPlatform = new THREE.Mesh(centerPlatformGeo, centerMat);
    centerPlatform.position.set(0, 1.25, 0);
    centerPlatform.receiveShadow = true;
    centerPlatform.castShadow = true;
    this.arenaGroup.add(centerPlatform);

    this.collisionBoxes.push({
      box: new THREE.Box3(new THREE.Vector3(-8, 0, -8), new THREE.Vector3(8, 2.5, 8)),
      type: 'floor',
    });

    // Center Glowing Emblem
    const emblemGeo = new THREE.CylinderGeometry(3.5, 3.5, 0.2, 16);
    const emblemMat = enhanceEnergyShaderMaterial(
      new THREE.MeshPhysicalMaterial({
        color: config.accentColorHex,
        emissive: config.accentColorHex,
        emissiveIntensity: 0.85,
        roughness: 0.15,
        metalness: 0.72,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.2,
      }),
      config.accentColorHex,
      2.8
    );
    const centerEmblem = new THREE.Mesh(emblemGeo, emblemMat);
    centerEmblem.position.set(0, 2.6, 0);
    this.arenaGroup.add(centerEmblem);

    // Center 4 Cover Pillars
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const px = Math.cos(angle) * 5.5;
      const pz = Math.sin(angle) * 5.5;
      const pillarGeo = new THREE.BoxGeometry(1.6, 3.5, 1.6);
      const pillarMat = new THREE.MeshPhysicalMaterial({
        color: config.pillarColorHex,
        roughness: 0.42,
        metalness: 0.32,
        clearcoat: 0.2,
        envMapIntensity: 0.95,
      });
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, 4.25, pz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      this.arenaGroup.add(pillar);

      this.collisionBoxes.push({
        box: new THREE.Box3(
          new THREE.Vector3(px - 0.8, 2.5, pz - 0.8),
          new THREE.Vector3(px + 0.8, 6.0, pz + 0.8)
        ),
        type: 'wall',
      });
    }

    // 2. 4 Elevated Perch Towers
    this.buildPerchTower(0, 22, 5.0, 0xef4444, config); // North
    this.buildPerchTower(0, -22, 5.0, 0x3b82f6, config); // South
    this.buildPerchTower(22, 0, 5.0, 0x10b981, config); // East
    this.buildPerchTower(-22, 0, 5.0, 0xf59e0b, config); // West

    // 3. Strategic Bounce Launch Pads
    this.createArenaBouncePad(14, 14, new THREE.Vector3(-8, 16, -8));
    this.createArenaBouncePad(-14, 14, new THREE.Vector3(8, 16, -8));
    this.createArenaBouncePad(14, -14, new THREE.Vector3(-8, 16, 8));
    this.createArenaBouncePad(-14, -14, new THREE.Vector3(8, 16, 8));

    // 4. Tactical Cover Blocks
    const coverPositions = [
      [10, 0, 2.5, 1.2, 3],
      [-10, 0, 2.5, 1.2, 3],
      [0, 10, 3, 1.2, 2.5],
      [0, -10, 3, 1.2, 2.5],
      [16, 6, 2, 2, 2],
      [-16, 6, 2, 2, 2],
      [16, -6, 2, 2, 2],
      [-16, -6, 2, 2, 2],
    ];

    coverPositions.forEach(([x, z, w, h, d]) => {
      const boxGeo = new THREE.BoxGeometry(w, h, d);
      const boxMat = new THREE.MeshPhysicalMaterial({
        color: config.pillarColorHex,
        roughness: 0.62,
        metalness: 0.18,
        envMapIntensity: 0.85,
      });
      const boxMesh = new THREE.Mesh(boxGeo, boxMat);
      boxMesh.position.set(x, h / 2, z);
      boxMesh.castShadow = true;
      boxMesh.receiveShadow = true;
      this.arenaGroup.add(boxMesh);

      // Metallic beveled cap trim on tactical cover blocks
      const capGeo = new THREE.BoxGeometry(w + 0.16, 0.14, d + 0.16);
      const capMat = new THREE.MeshPhysicalMaterial({
        color: config.accentColorHex,
        emissive: config.accentColorHex,
        emissiveIntensity: 0.28,
        roughness: 0.22,
        metalness: 0.72,
        clearcoat: 0.65,
        clearcoatRoughness: 0.16,
      });
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.position.set(x, h - 0.04, z);
      capMesh.castShadow = true;
      this.arenaGroup.add(capMesh);

      this.collisionBoxes.push({
        box: new THREE.Box3(
          new THREE.Vector3(x - w / 2, 0, z - d / 2),
          new THREE.Vector3(x + w / 2, h, z + d / 2)
        ),
        type: 'wall',
      });
    });

    // 5. Spawn Points
    this.spawnPoints = [
      new THREE.Vector3(0, 0.5, -20), // Player spawn
      new THREE.Vector3(0, 0.5, 20), // Rival 1
      new THREE.Vector3(-20, 0.5, 0), // Rival 2
      new THREE.Vector3(20, 0.5, 0), // Rival 3
      new THREE.Vector3(12, 0.5, 12), // Rival 4
    ];

    this.spawnPoints.forEach((sp, idx) => {
      const spGeo = new THREE.CylinderGeometry(2, 2, 0.1, 24);
      const spMat = new THREE.MeshPhysicalMaterial({
        color: idx === 0 ? 0x38bdf8 : 0xf43f5e,
        emissive: idx === 0 ? 0x0284c7 : 0xe11d48,
        emissiveIntensity: 0.6,
        roughness: 0.22,
        metalness: 0.55,
        clearcoat: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const spMesh = new THREE.Mesh(spGeo, spMat);
      spMesh.position.set(sp.x, 0.05, sp.z);
      this.arenaGroup.add(spMesh);
    });
  }

  /**
   * Specialized Training Ground / Shooting Range Layout
   */
  private buildTrainingRangeLayout(config: BiomeConfig) {
    const bullseyeTex = createTargetBullseyeTexture(this.getMaxAnisotropy());

    // 1. Firing Line Booth at Z = -20 to -16 (Elevated + Lane dividers)
    const boothGeo = new THREE.BoxGeometry(36, 0.8, 8);
    const boothMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.48,
      metalness: 0.32,
      clearcoat: 0.2,
      envMapIntensity: 0.95,
    });
    const booth = new THREE.Mesh(boothGeo, boothMat);
    booth.position.set(0, 0.4, -20);
    booth.receiveShadow = true;
    this.arenaGroup.add(booth);

    this.collisionBoxes.push({
      box: new THREE.Box3(new THREE.Vector3(-18, 0, -24), new THREE.Vector3(18, 0.8, -16)),
      type: 'floor',
    });

    // Firing line neon guardrail
    const railGeo = new THREE.BoxGeometry(36, 0.1, 0.2);
    const railMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 0.85, -16);
    this.arenaGroup.add(rail);

    // 2. Range Distance Lane Dividers & Signs
    const laneMarkers = [
      { z: -8, dist: '10M CLOSE', color: 0x10b981 },
      { z: 5, dist: '25M MID', color: 0x3b82f6 },
      { z: 22, dist: '45M SNIPER', color: 0xa855f7 },
    ];

    laneMarkers.forEach((lane) => {
      // Lateral line across floor
      const lineGeo = new THREE.BoxGeometry(40, 0.05, 0.3);
      const lineMat = new THREE.MeshBasicMaterial({
        color: lane.color,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const lineMesh = new THREE.Mesh(lineGeo, lineMat);
      lineMesh.position.set(0, 0.03, lane.z);
      this.arenaGroup.add(lineMesh);

      // Left & Right Lane Sign Posts
      [-18, 18].forEach((x) => {
        const postGeo = new THREE.CylinderGeometry(0.1, 0.1, 3, 10);
        const postMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(x, 1.5, lane.z);
        this.arenaGroup.add(post);

        const signGeo = new THREE.BoxGeometry(2.5, 0.8, 0.15);
        const signMat = new THREE.MeshStandardMaterial({
          color: lane.color,
          emissive: lane.color,
          emissiveIntensity: 0.6,
        });
        const sign = new THREE.Mesh(signGeo, signMat);
        sign.position.set(x, 2.7, lane.z);
        this.arenaGroup.add(sign);
      });
    });

    // 3. Interactive Pop-up Targets (6 Targets across 3 distance tiers)
    // Lane 1: Close (10m) - 2 Targets
    const t1 = new PracticeTarget(new THREE.Vector3(-6, 0, -8), 'close', 10, bullseyeTex);
    const t2 = new PracticeTarget(new THREE.Vector3(6, 0, -8), 'close', 10, bullseyeTex);
    // Lane 2: Mid (25m) - 2 Targets (Moving strafe)
    const t3 = new PracticeTarget(new THREE.Vector3(-10, 0, 5), 'mid', 25, bullseyeTex);
    const t4 = new PracticeTarget(new THREE.Vector3(10, 0, 5), 'mid', 25, bullseyeTex);
    // Lane 3: Long Sniper (45m) - 2 Elevated Targets
    const t5 = new PracticeTarget(new THREE.Vector3(-12, 4.0, 22), 'long', 45, bullseyeTex);
    const t6 = new PracticeTarget(new THREE.Vector3(12, 4.0, 22), 'long', 45, bullseyeTex);

    // Elevated Sniper Stands for Lane 3
    [-12, 12].forEach((x) => {
      const standGeo = new THREE.BoxGeometry(4, 4, 4);
      const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
      const stand = new THREE.Mesh(standGeo, standMat);
      stand.position.set(x, 2, 22);
      stand.castShadow = true;
      this.arenaGroup.add(stand);

      this.collisionBoxes.push({
        box: new THREE.Box3(new THREE.Vector3(x - 2, 0, 20), new THREE.Vector3(x + 2, 4, 24)),
        type: 'floor',
      });
    });

    this.targets = [t1, t2, t3, t4, t5, t6];
    this.targets.forEach((t) => this.arenaGroup.add(t.root));

    // 4. Bounce Pad for practicing mid-air trickshots!
    this.createArenaBouncePad(0, -12, new THREE.Vector3(0, 18, 10));

    // 5. Spawn Points (Player in booth, Dummies down-range)
    this.spawnPoints = [
      new THREE.Vector3(0, 1.0, -19), // Player firing booth
      new THREE.Vector3(0, 0.5, 0), // Combat Dummy 1 (Standing)
      new THREE.Vector3(-4, 0.5, 12), // Combat Dummy 2 (Strafing / Evasive)
      new THREE.Vector3(4, 0.5, 12), // Extra Dummy
      new THREE.Vector3(0, 0.5, 18), // Long range Dummy
    ];
  }

  private buildPerchTower(
    x: number,
    z: number,
    height: number,
    teamColorHex: number,
    config: BiomeConfig
  ) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const baseGeo = new THREE.BoxGeometry(8, height, 8);
    const baseMat = new THREE.MeshPhysicalMaterial({
      color: config.pillarColorHex,
      roughness: 0.54,
      metalness: 0.26,
      envMapIntensity: 0.9,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = height / 2;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    const topGeo = new THREE.BoxGeometry(9.5, 0.6, 9.5);
    const topMat = new THREE.MeshPhysicalMaterial({
      color: teamColorHex,
      roughness: 0.24,
      metalness: 0.55,
      clearcoat: 0.5,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.1,
    });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.y = height + 0.3;
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    group.add(topMesh);

    // Team-colored neon trim belt under platform lip
    const trimGeo = new THREE.BoxGeometry(9.75, 0.16, 9.75);
    const trimMat = enhanceEnergyShaderMaterial(
      new THREE.MeshPhysicalMaterial({
        color: teamColorHex,
        emissive: teamColorHex,
        emissiveIntensity: 0.78,
        roughness: 0.18,
        metalness: 0.65,
        clearcoat: 0.7,
      }),
      teamColorHex,
      3.0
    );
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.y = height + 0.05;
    group.add(trimMesh);

    const wallGeo = new THREE.BoxGeometry(9.5, 1.2, 0.5);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.4,
      metalness: 0.45,
    });
    const wallN = new THREE.Mesh(wallGeo, wallMat);
    wallN.position.set(0, height + 0.9, 4.5);
    wallN.castShadow = true;
    wallN.receiveShadow = true;
    group.add(wallN);

    const wallS = new THREE.Mesh(wallGeo, wallMat);
    wallS.position.set(0, height + 0.9, -4.5);
    wallS.castShadow = true;
    wallS.receiveShadow = true;
    group.add(wallS);

    this.arenaGroup.add(group);

    this.collisionBoxes.push({
      box: new THREE.Box3(
        new THREE.Vector3(x - 4, 0, z - 4),
        new THREE.Vector3(x + 4, height, z + 4)
      ),
      type: 'wall',
    });

    this.collisionBoxes.push({
      box: new THREE.Box3(
        new THREE.Vector3(x - 4.75, height, z - 4.75),
        new THREE.Vector3(x + 4.75, height + 0.6, z + 4.75)
      ),
      type: 'floor',
    });
  }

  private createArenaBouncePad(x: number, z: number, launchVec: THREE.Vector3) {
    const padTex = createBouncePadTexture(this.getMaxAnisotropy());
    const padGeo = new THREE.BoxGeometry(3.5, 0.3, 3.5);
    const padMat = new THREE.MeshPhysicalMaterial({
      map: padTex,
      roughness: 0.18,
      metalness: 0.58,
      clearcoat: 0.75,
      clearcoatRoughness: 0.15,
      envMapIntensity: 1.2,
    });
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.set(x, 0.15, z);
    padMesh.castShadow = true;
    padMesh.receiveShadow = true;
    this.arenaGroup.add(padMesh);

    this.bouncePads.push({
      position: new THREE.Vector3(x, 0.3, z),
      box: new THREE.Box3(
        new THREE.Vector3(x - 1.8, 0, z - 1.8),
        new THREE.Vector3(x + 1.8, 1.2, z + 1.8)
      ),
      launchVector: launchVec,
    });
  }

  private buildDistantScenery(config: BiomeConfig) {
    const buildingCount = 36;
    const buildingColors = [config.pillarColorHex, 0x1e293b, 0x334155, 0x0f172a];
    const { map: facadeTex, emissiveMap: facadeEmissiveTex } = getBiomeSkylineTextures(
      config.id,
      config.accentColorHex,
      this.getMaxAnisotropy()
    );

    // Use 2 InstancedMesh objects (lit facade buildings + spires) instead of 55+ draw calls
    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    const bldgMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: facadeTex,
      emissive: 0xffffff,
      emissiveMap: facadeEmissiveTex,
      emissiveIntensity: 0.78,
      roughness: 0.42,
      metalness: 0.48,
      envMapIntensity: 0.95,
    });
    const buildingsInstanced = new THREE.InstancedMesh(unitBoxGeo, bldgMat, buildingCount);

    const spirePositions: Array<{ x: number; y: number; z: number; color: number }> = [];
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    for (let i = 0; i < buildingCount; i++) {
      const angle = (i / buildingCount) * Math.PI * 2;
      const dist = 78 + Math.random() * 52;
      const bx = Math.cos(angle) * dist;
      const bz = Math.sin(angle) * dist;
      const bw = 8 + Math.random() * 10;
      const bh = 28 + Math.random() * 62;
      const bd = 8 + Math.random() * 10;

      dummy.position.set(bx, bh / 2 - 35, bz);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      buildingsInstanced.setMatrixAt(i, dummy.matrix);

      const col = buildingColors[Math.floor(Math.random() * buildingColors.length)];
      tmpColor.setHex(col).lerp(new THREE.Color(0xffffff), 0.35);
      buildingsInstanced.setColorAt(i, tmpColor);

      if (Math.random() > 0.35) {
        spirePositions.push({
          x: bx,
          y: bh - 35 + 5,
          z: bz,
          color: Math.random() > 0.5 ? config.accentColorHex : 0xf43f5e,
        });
      }
    }

    buildingsInstanced.instanceMatrix.needsUpdate = true;
    if (buildingsInstanced.instanceColor) buildingsInstanced.instanceColor.needsUpdate = true;
    buildingsInstanced.computeBoundingSphere();
    this.arenaGroup.add(buildingsInstanced);

    if (spirePositions.length > 0) {
      const spireGeo = new THREE.CylinderGeometry(0.18, 0.28, 11, 6);
      const spireMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const spiresInstanced = new THREE.InstancedMesh(spireGeo, spireMat, spirePositions.length);
      spirePositions.forEach((sp, idx) => {
        dummy.position.set(sp.x, sp.y, sp.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        spiresInstanced.setMatrixAt(idx, dummy.matrix);
        tmpColor.setHex(sp.color);
        spiresInstanced.setColorAt(idx, tmpColor);
      });
      spiresInstanced.instanceMatrix.needsUpdate = true;
      if (spiresInstanced.instanceColor) spiresInstanced.instanceColor.needsUpdate = true;
      spiresInstanced.computeBoundingSphere();
      this.arenaGroup.add(spiresInstanced);
    }
  }

  /**
   * Reset all shooting range targets
   */
  public resetAllTargets() {
    this.targets.forEach((t) => t.reset());
  }

  /**
   * Select a random target for Reflex Flick Drills
   */
  public highlightRandomTarget(): PracticeTarget | null {
    if (this.targets.length === 0) return null;
    this.targets.forEach((t) => t.setGoldenBonus(false));
    const activeTargets = this.targets.filter((t) => !t.isDown);
    if (activeTargets.length === 0) {
      this.resetAllTargets();
      return this.targets[0];
    }
    const picked = activeTargets[Math.floor(Math.random() * activeTargets.length)];
    picked.setGoldenBonus(true);
    return picked;
  }

  /**
   * Render loop tick update: animate targets & dome particles
   */
  public update(dt: number, speedMode: 'static' | 'moving' | 'flick' = 'moving') {
    this.shaderClockAccum += dt;
    updateBiomeShaderTime(this.shaderClockAccum);

    // 1. Update practice targets
    this.targets.forEach((t) => t.update(dt, speedMode));

    // 2. Slow rotation of sky dome
    if (this.skyDomeMesh) {
      this.skyDomeMesh.rotation.y += dt * 0.015;
    }

    // 3. Float ambient particles (throttled GPU buffer upload at 30Hz to cut GPU stalls)
    if (this.ambientParticles) {
      this.ambientUpdateAccum += dt;
      if (this.ambientUpdateAccum >= 0.033) {
        const stepDt = this.ambientUpdateAccum;
        this.ambientUpdateAccum = 0;
        const positions = this.ambientParticles.geometry.attributes.position.array as Float32Array;
        const count = positions.length / 3;
        const yDelta = this.currentBiome === 'frost' ? -stepDt * 1.5 : stepDt * 1.2;

        for (let i = 0; i < count; i++) {
          positions[i * 3 + 1] += yDelta;
          if (positions[i * 3 + 1] > 26) positions[i * 3 + 1] = 0.5;
          if (positions[i * 3 + 1] < 0.5) positions[i * 3 + 1] = 26;
        }
        this.ambientParticles.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  public dispose() {
    const oldEnv = this.scene.getObjectByName('BIOME_ENV_GROUP');
    if (oldEnv) {
      this.scene.remove(oldEnv);
      oldEnv.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }
    while (this.arenaGroup.children.length > 0) {
      const child = this.arenaGroup.children[0];
      this.arenaGroup.remove(child);
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }
  }
}
