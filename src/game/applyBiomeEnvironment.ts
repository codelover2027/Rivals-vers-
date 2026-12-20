/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { getSafeBiome } from './biomes';
import { getBiomeFloorPbrMaps } from './textures';
import { enhanceBiomeFloorMaterial, enhanceEnergyShaderMaterial } from './biomeShaders';

export interface ApplyBiomeEnvironmentOptions {
  enableShadows?: boolean;
  shadowMapSize?: number;
  anisotropy?: number;
}

/**
 * Builds and attaches the themed Three.js environment group (sky, fog, lighting,
 * outer terrain floor, tactical grid, and 8 multi-part perimeter monoliths) for the
 * requested biome ID. Disposes any previous BIOME_ENV_GROUP before replacing it.
 */
export function applyBiomeEnvironment(
  scene: THREE.Scene,
  biomeId: string,
  options: ApplyBiomeEnvironmentOptions = {}
): THREE.Group {
  const biome = getSafeBiome(biomeId);
  const { theme } = biome;
  const anisotropy = options.anisotropy ?? 8;

  // 1. Sky & Fog
  scene.background = new THREE.Color(theme.skyColor);
  scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);

  // 2. Remove & dispose old environment group if present
  const oldEnv = scene.getObjectByName('BIOME_ENV_GROUP');
  if (oldEnv) {
    scene.remove(oldEnv);
    oldEnv.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
  }

  const envGroup = new THREE.Group();
  envGroup.name = 'BIOME_ENV_GROUP';

  // 3. Lighting (Balanced studio/outdoor sun + soft ambient)
  const ambient = new THREE.AmbientLight(0xffffff, theme.ambientIntensity * 0.85);
  const sun = new THREE.DirectionalLight(theme.sunColor, 1.55);
  sun.position.set(40, 80, 30);

  const shadowsEnabled = options.enableShadows ?? true;
  sun.castShadow = shadowsEnabled;
  if (shadowsEnabled) {
    const mapSize = options.shadowMapSize ?? 2048;
    sun.shadow.mapSize.width = mapSize;
    sun.shadow.mapSize.height = mapSize;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 190;
    const d = 52;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 2.5;
  }

  envGroup.add(ambient, sun);

  // 4. Outer Arena Floor (offset -0.18 on Y so central 64x64 deck at y=0 never Z-fights)
  // Scale plane UVs by 220/64 = 3.4375 so cached biome PBR maps match central deck texel scale
  const pbrMaps = getBiomeFloorPbrMaps(biome.id, anisotropy);
  const floorGeo = new THREE.PlaneGeometry(220, 220);
  const uvAttr = floorGeo.attributes.uv;
  const uvScale = 220 / 64;
  for (let i = 0; i < uvAttr.count; i++) {
    uvAttr.setXY(i, uvAttr.getX(i) * uvScale, uvAttr.getY(i) * uvScale);
  }
  uvAttr.needsUpdate = true;

  const isFrost = biome.id === 'frost';
  const isCyber = biome.id === 'cyber';
  const isLava = biome.id === 'lava';

  const floorMat = enhanceBiomeFloorMaterial(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(theme.groundColor).lerp(new THREE.Color(0xffffff), 0.55),
      map: pbrMaps.map,
      bumpMap: pbrMaps.bumpMap,
      bumpScale: isFrost ? 0.04 : 0.07,
      roughnessMap: pbrMaps.roughnessMap,
      roughness: isFrost ? 0.24 : isCyber ? 0.42 : 0.78,
      metalness: isCyber ? 0.36 : isFrost ? 0.18 : 0.08,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: pbrMaps.emissiveMap,
      emissiveIntensity: isLava ? 0.85 : isCyber ? 0.65 : 0.4,
      clearcoat: isFrost ? 0.65 : isCyber ? 0.25 : 0.0,
      clearcoatRoughness: isFrost ? 0.18 : 0.32,
      envMapIntensity: isFrost ? 1.05 : 0.8,
    }),
    biome.id,
    theme.accentColor,
    { isOuterTerrain: true }
  );
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.18;
  floor.receiveShadow = true;
  envGroup.add(floor);

  // 5. Biome-Specific Grid / Landmarks
  if (biome.id === 'cyber' || biome.id === 'training') {
    const grid = new THREE.GridHelper(
      200,
      40,
      biome.id === 'cyber' ? 0x38bdf8 : 0x34d399,
      0x334155
    );
    grid.position.y = -0.15;
    if (!Array.isArray(grid.material)) {
      grid.material.polygonOffset = true;
      grid.material.polygonOffsetFactor = -1;
      grid.material.polygonOffsetUnits = -1;
    }
    envGroup.add(grid);
  }

  // 6. Composite 4-Part Perimeter Monolith Landmarks (Plinth, Fluted Shaft, Energy Collar, Apex Beacon)
  const plinthGeo = new THREE.CylinderGeometry(3.1, 3.9, 1.8, 8);
  const shaftGeo = new THREE.CylinderGeometry(1.75, 2.35, 16.5, 8);
  const collarGeo = new THREE.TorusGeometry(2.15, 0.26, 10, 24);
  const crystalGeo = new THREE.OctahedronGeometry(1.55, 0);

  const baseMat = new THREE.MeshPhysicalMaterial({
    color: biome.pillarColorHex,
    roughness: 0.42,
    metalness: 0.48,
    clearcoat: isFrost ? 0.55 : 0.22,
    clearcoatRoughness: 0.24,
    envMapIntensity: 0.95,
  });
  const accentMat = enhanceEnergyShaderMaterial(
    new THREE.MeshPhysicalMaterial({
      color: theme.accentColor,
      emissive: theme.accentColor,
      emissiveIntensity: isCyber || isLava ? 0.95 : 0.55,
      roughness: 0.16,
      metalness: 0.72,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.25,
    }),
    theme.accentColor,
    3.4
  );

  const radius = 70;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const px = Math.cos(angle) * radius;
    const pz = Math.sin(angle) * radius;

    const monolith = new THREE.Group();
    monolith.position.set(px, -0.18, pz);
    monolith.rotation.y = -angle;

    const plinth = new THREE.Mesh(plinthGeo, baseMat);
    plinth.position.y = 0.9;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    monolith.add(plinth);

    const shaft = new THREE.Mesh(shaftGeo, baseMat);
    shaft.position.y = 10.05;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    monolith.add(shaft);

    const collar = new THREE.Mesh(collarGeo, accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 14.5;
    monolith.add(collar);

    const crownCollar = new THREE.Mesh(collarGeo, accentMat);
    crownCollar.rotation.x = Math.PI / 2;
    crownCollar.scale.setScalar(0.84);
    crownCollar.position.y = 18.2;
    monolith.add(crownCollar);

    const crystal = new THREE.Mesh(crystalGeo, accentMat);
    crystal.position.y = 20.8;
    crystal.scale.set(0.95, 1.45, 0.95);
    monolith.add(crystal);

    envGroup.add(monolith);
  }

  scene.add(envGroup);
  return envGroup;
}
