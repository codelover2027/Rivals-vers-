/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { BiomeId } from './biomes';

// Procedural High-Resolution Canvas Textures for Xzalia Elvis
// Strictly 0 external image dependencies, deterministic & cached for zero-stall biome switching

const textureCache = new Map<string, THREE.CanvasTexture>();
const floorPbrCache = new Map<BiomeId, BiomeFloorPbrMaps>();
const skylinePairCache = new Map<string, { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture }>();

export interface BiomeFloorPbrMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

/**
 * Deterministic fast hash in [0, 1) for crisp noise-free procedural textures
 */
function detHash(x: number, y: number, seed: number = 1337): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function configureTexture(
  texture: THREE.CanvasTexture,
  anisotropy: number = 8,
  isColor: boolean = true
): THREE.CanvasTexture {
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.max(1, Math.min(16, anisotropy));
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function updateCachedAnisotropy(tex: THREE.CanvasTexture, anisotropy: number): THREE.CanvasTexture {
  const target = Math.max(1, Math.min(16, anisotropy));
  if (tex.anisotropy < target) {
    tex.anisotropy = target;
  }
  return tex;
}

function configureRepeatingTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return configureTexture(tex, anisotropy, isColor);
}

/**
 * Shared linear-space procedural bump map for outer arena terrain & stone bevels (512x512)
 */
export function createFloorBumpTexture(anisotropy: number = 8): THREE.CanvasTexture {
  const cacheKey = 'shared_floor_bump_512';
  const existing = textureCache.get(cacheKey);
  if (existing) return updateCachedAnisotropy(existing, anisotropy);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#888888';
  ctx.fillRect(0, 0, size, size);

  // Micro surface grain (4px blocks, deterministic)
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const n = Math.floor((detHash(x, y, 71) - 0.5) * 34);
      const v = Math.max(92, Math.min(182, 138 + n));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 4, 4);
    }
  }

  // Deep chamfered tile seams
  ctx.strokeStyle = '#282828';
  ctx.lineWidth = 10;
  ctx.strokeRect(3, 3, size - 6, size - 6);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, size);
  ctx.moveTo(0, 256);
  ctx.lineTo(size, 256);
  ctx.stroke();

  // Raised bevel highlights inside quadrants
  ctx.strokeStyle = '#d4d4d4';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.strokeRect(268, 12, 232, 232);
  ctx.strokeRect(12, 268, 232, 232);
  ctx.strokeRect(268, 268, 232, 232);

  const tex = configureRepeatingTexture(canvas, 16, 16, anisotropy, false);
  textureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Shared linear-space roughness map so tile centers gleam subtly while seams stay matte (512x512)
 */
export function createFloorRoughnessTexture(anisotropy: number = 8): THREE.CanvasTexture {
  const cacheKey = 'shared_floor_roughness_512';
  const existing = textureCache.get(cacheKey);
  if (existing) return updateCachedAnisotropy(existing, anisotropy);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8c8c8c';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#686868';
  ctx.fillRect(10, 10, 236, 236);
  ctx.fillRect(266, 266, 236, 236);

  ctx.fillStyle = '#9e9e9e';
  ctx.fillRect(266, 10, 236, 236);
  ctx.fillRect(10, 266, 236, 236);

  // Matte grout lines
  ctx.strokeStyle = '#ededed';
  ctx.lineWidth = 10;
  ctx.strokeRect(3, 3, size - 6, size - 6);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, size);
  ctx.moveTo(0, 256);
  ctx.lineTo(size, 256);
  ctx.stroke();

  const tex = configureRepeatingTexture(canvas, 16, 16, anisotropy, false);
  textureCache.set(cacheKey, tex);
  return tex;
}

/**
 * High-resolution 512x512 PBR Texture Set (Albedo, Bump, Roughness, Emissive Mask)
 * customized per biome so every arena floor has razor-sharp grazing clarity & specular contrast.
 */
export function getBiomeFloorPbrMaps(
  biome: BiomeId,
  anisotropy: number = 8
): BiomeFloorPbrMaps {
  const cached = floorPbrCache.get(biome);
  if (cached) {
    updateCachedAnisotropy(cached.map, anisotropy);
    updateCachedAnisotropy(cached.bumpMap, anisotropy);
    updateCachedAnisotropy(cached.roughnessMap, anisotropy);
    updateCachedAnisotropy(cached.emissiveMap, anisotropy);
    return cached;
  }

  const size = 512;
  const repeat = biome === 'training' ? 8 : 16;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const ectx = emissiveCanvas.getContext('2d')!;

  // Clear emissive base to pitch black (non-emissive)
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  if (biome === 'cyber') {
    // Albedo: brushed dark anodized steel panels + crisp cyber grid + rivets
    actx.fillStyle = '#151c28';
    actx.fillRect(0, 0, size, size);

    actx.fillStyle = '#1d2738';
    actx.fillRect(8, 8, 240, 240);
    actx.fillRect(264, 264, 240, 240);
    actx.fillStyle = '#192231';
    actx.fillRect(264, 8, 240, 240);
    actx.fillRect(8, 264, 240, 240);

    // Subtle brushed metal micro-lines
    actx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    actx.lineWidth = 1;
    for (let y = 12; y < size; y += 8) {
      actx.beginPath();
      actx.moveTo(0, y);
      actx.lineTo(size, y);
      actx.stroke();
    }

    // Crisp outer neon track & cross circuit
    actx.strokeStyle = '#38bdf8';
    actx.lineWidth = 5;
    actx.strokeRect(2, 2, size - 4, size - 4);
    actx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    actx.lineWidth = 3;
    actx.beginPath();
    actx.moveTo(256, 0);
    actx.lineTo(256, size);
    actx.moveTo(0, 256);
    actx.lineTo(size, 256);
    actx.stroke();

    // Tech node rivets
    actx.fillStyle = '#7dd3fc';
    [[12, 12], [500, 12], [12, 500], [500, 500], [256, 256]].forEach(([cx, cy]) => {
      actx.beginPath();
      actx.arc(cx, cy, 6, 0, Math.PI * 2);
      actx.fill();
    });

    // Bump: deep machined panel grooves + beveled edges + recessed rivets
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, size, size);
    bctx.strokeStyle = '#202020';
    bctx.lineWidth = 8;
    bctx.strokeRect(2, 2, size - 4, size - 4);
    bctx.beginPath();
    bctx.moveTo(256, 0);
    bctx.lineTo(256, size);
    bctx.moveTo(0, 256);
    bctx.lineTo(size, 256);
    bctx.stroke();
    bctx.strokeStyle = '#d8d8d8';
    bctx.lineWidth = 2;
    bctx.strokeRect(10, 10, 236, 236);
    bctx.strokeRect(266, 10, 236, 236);
    bctx.strokeRect(10, 266, 236, 236);
    bctx.strokeRect(266, 266, 236, 236);

    // Roughness: semi-gloss alternating slate (0x5a vs 0x76) & glossy neon channels
    rctx.fillStyle = '#5e5e5e';
    rctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#767676';
    rctx.fillRect(264, 8, 240, 240);
    rctx.fillRect(8, 264, 240, 240);
    rctx.strokeStyle = '#242424';
    rctx.lineWidth = 6;
    rctx.strokeRect(2, 2, size - 4, size - 4);

    // Emissive: glowing cyan perimeter & inner cross traces
    ectx.strokeStyle = '#0ea5e9';
    ectx.lineWidth = 4;
    ectx.strokeRect(2, 2, size - 4, size - 4);
    ectx.strokeStyle = '#0369a1';
    ectx.lineWidth = 2;
    ectx.beginPath();
    ectx.moveTo(256, 0);
    ectx.lineTo(256, size);
    ectx.moveTo(0, 256);
    ectx.lineTo(size, 256);
    ectx.stroke();
    ectx.fillStyle = '#38bdf8';
    ectx.beginPath();
    ectx.arc(256, 256, 5, 0, Math.PI * 2);
    ectx.fill();
  } else if (biome === 'lava') {
    // Albedo: obsidian basalt slabs + fiery magma fissures
    actx.fillStyle = '#180c0a';
    actx.fillRect(0, 0, size, size);

    actx.fillStyle = '#291714';
    actx.fillRect(10, 10, 236, 236);
    actx.fillRect(266, 10, 236, 236);
    actx.fillRect(10, 266, 236, 236);
    actx.fillRect(266, 266, 236, 236);

    // Volcanic basalt stone texture grain
    for (let y = 0; y < size; y += 8) {
      for (let x = 0; x < size; x += 8) {
        const h = detHash(x, y, 209);
        if (h > 0.65) {
          actx.fillStyle = 'rgba(255, 255, 255, 0.035)';
          actx.fillRect(x, y, 6, 6);
        } else if (h < 0.2) {
          actx.fillStyle = 'rgba(0, 0, 0, 0.22)';
          actx.fillRect(x, y, 6, 6);
        }
      }
    }

    const drawMagmaVeins = (c: CanvasRenderingContext2D, outerCol: string, coreCol: string, w1: number, w2: number) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const tracePath = () => {
        c.beginPath();
        c.moveTo(0, 256);
        c.lineTo(110, 246);
        c.lineTo(256, 262);
        c.lineTo(395, 248);
        c.lineTo(size, 256);
        c.moveTo(256, 0);
        c.lineTo(264, 130);
        c.lineTo(248, 360);
        c.lineTo(256, size);
        c.moveTo(0, 0);
        c.lineTo(120, 118);
        c.moveTo(512, 512);
        c.lineTo(390, 394);
      };
      c.strokeStyle = outerCol;
      c.lineWidth = w1;
      tracePath();
      c.stroke();

      c.strokeStyle = coreCol;
      c.lineWidth = w2;
      tracePath();
      c.stroke();
    };

    drawMagmaVeins(actx, '#ea580c', '#fde047', 8, 3);
    drawMagmaVeins(ectx, '#c2410c', '#facc15', 8, 3.2);

    // Bump: deeply recessed fissures & jagged basalt relief
    bctx.fillStyle = '#9a9a9a';
    bctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 8) {
      for (let x = 0; x < size; x += 8) {
        const v = Math.floor(115 + detHash(x, y, 311) * 55);
        bctx.fillStyle = `rgb(${v},${v},${v})`;
        bctx.fillRect(x, y, 8, 8);
      }
    }
    drawMagmaVeins(bctx, '#181818', '#080808', 12, 5);

    // Roughness: rough basalt (0xc4) vs glassy vitrified obsidian crack rims (0x38)
    rctx.fillStyle = '#c2c2c2';
    rctx.fillRect(0, 0, size, size);
    drawMagmaVeins(rctx, '#383838', '#1f1f1f', 14, 5);
  } else if (biome === 'frost') {
    // Albedo: layered arctic glacier ice slabs + subsurface cobalt fractures
    actx.fillStyle = '#0d2842';
    actx.fillRect(0, 0, size, size);
    actx.fillStyle = '#153b5e';
    actx.fillRect(6, 6, 244, 244);
    actx.fillRect(262, 6, 244, 244);
    actx.fillRect(6, 262, 244, 244);
    actx.fillRect(262, 262, 244, 244);

    // Glacial crystalline facets
    for (let i = 0; i < 24; i++) {
      const fx = detHash(i, 1, 90) * size;
      const fy = detHash(i, 2, 91) * size;
      const fw = 36 + detHash(i, 3, 92) * 80;
      actx.fillStyle = i % 2 === 0 ? 'rgba(125, 211, 252, 0.14)' : 'rgba(224, 242, 254, 0.09)';
      actx.beginPath();
      actx.moveTo(fx, fy);
      actx.lineTo(fx + fw, fy + 16);
      actx.lineTo(fx + fw * 0.6, fy + fw * 0.7);
      actx.closePath();
      actx.fill();
    }

    // Crisp frost fractures
    actx.strokeStyle = '#7dd3fc';
    actx.lineWidth = 3;
    actx.beginPath();
    actx.moveTo(20, 20);
    actx.lineTo(135, 92);
    actx.lineTo(235, 42);
    actx.moveTo(280, 290);
    actx.lineTo(395, 385);
    actx.lineTo(492, 315);
    actx.stroke();

    actx.strokeStyle = '#e0f2fe';
    actx.lineWidth = 2;
    actx.strokeRect(2, 2, size - 4, size - 4);

    // Bump: sharp ice seam bevels & crystalline striations
    bctx.fillStyle = '#a0a0a0';
    bctx.fillRect(0, 0, size, size);
    bctx.strokeStyle = '#383838';
    bctx.lineWidth = 6;
    bctx.strokeRect(2, 2, size - 4, size - 4);
    bctx.beginPath();
    bctx.moveTo(256, 0);
    bctx.lineTo(256, size);
    bctx.moveTo(0, 256);
    bctx.lineTo(size, 256);
    bctx.stroke();

    // Roughness: slick specular ice slabs (0x24) with frosty matte seams (0xa8)
    rctx.fillStyle = '#262626';
    rctx.fillRect(0, 0, size, size);
    rctx.strokeStyle = '#a8a8a8';
    rctx.lineWidth = 8;
    rctx.strokeRect(2, 2, size - 4, size - 4);
    rctx.beginPath();
    rctx.moveTo(256, 0);
    rctx.lineTo(256, size);
    rctx.moveTo(0, 256);
    rctx.lineTo(size, 256);
    rctx.stroke();

    // Emissive: faint subsurface aurora fractures
    ectx.strokeStyle = '#0284c7';
    ectx.lineWidth = 2.5;
    ectx.beginPath();
    ectx.moveTo(20, 20);
    ectx.lineTo(135, 92);
    ectx.lineTo(235, 42);
    ectx.moveTo(280, 290);
    ectx.lineTo(395, 385);
    ectx.lineTo(492, 315);
    ectx.stroke();
  } else if (biome === 'desert') {
    // Albedo: weathered sandstone flagstones + golden trim & sand ripples
    actx.fillStyle = '#735035';
    actx.fillRect(0, 0, size, size);

    actx.fillStyle = '#926a47';
    actx.fillRect(8, 8, 240, 240);
    actx.fillRect(264, 8, 240, 240);
    actx.fillRect(8, 264, 240, 240);
    actx.fillRect(264, 264, 240, 240);

    // Sandstone grain & warm mica flecks
    for (let y = 0; y < size; y += 6) {
      for (let x = 0; x < size; x += 6) {
        const h = detHash(x, y, 503);
        if (h > 0.94) {
          actx.fillStyle = '#fde047';
          actx.fillRect(x, y, 2, 2);
        } else if (h < 0.28) {
          actx.fillStyle = 'rgba(69, 26, 3, 0.14)';
          actx.fillRect(x, y, 4, 4);
        }
      }
    }

    // Chiseled flagstone seams + subtle gold inlay border
    actx.strokeStyle = '#4e331c';
    actx.lineWidth = 8;
    actx.strokeRect(2, 2, size - 4, size - 4);
    actx.beginPath();
    actx.moveTo(256, 0);
    actx.lineTo(256, size);
    actx.moveTo(0, 256);
    actx.lineTo(size, 256);
    actx.stroke();

    actx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    actx.lineWidth = 2;
    actx.strokeRect(18, 18, 220, 220);
    actx.strokeRect(274, 18, 220, 220);
    actx.strokeRect(18, 274, 220, 220);
    actx.strokeRect(274, 274, 220, 220);

    // Bump: chiseled stone grain & deep joints
    bctx.fillStyle = '#929292';
    bctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 6) {
      for (let x = 0; x < size; x += 6) {
        const v = Math.floor(125 + detHash(x, y, 509) * 35);
        bctx.fillStyle = `rgb(${v},${v},${v})`;
        bctx.fillRect(x, y, 6, 6);
      }
    }
    bctx.strokeStyle = '#222222';
    bctx.lineWidth = 10;
    bctx.strokeRect(2, 2, size - 4, size - 4);
    bctx.beginPath();
    bctx.moveTo(256, 0);
    bctx.lineTo(256, size);
    bctx.moveTo(0, 256);
    bctx.lineTo(size, 256);
    bctx.stroke();

    // Roughness: matte weathered sandstone (0xd0) with slightly smoother polished inlay
    rctx.fillStyle = '#d4d4d4';
    rctx.fillRect(0, 0, size, size);
    rctx.strokeStyle = '#808080';
    rctx.lineWidth = 4;
    rctx.strokeRect(18, 18, 220, 220);
    rctx.strokeRect(274, 18, 220, 220);

    // Emissive: very faint warm solar gold trace along inlaid frames
    ectx.strokeStyle = '#78350f';
    ectx.lineWidth = 2;
    ectx.strokeRect(18, 18, 220, 220);
    ectx.strokeRect(274, 18, 220, 220);
    ectx.strokeRect(18, 274, 220, 220);
    ectx.strokeRect(274, 274, 220, 220);
  } else {
    // Training: high-precision calibrated firing range floor (512x512)
    actx.fillStyle = '#181e28';
    actx.fillRect(0, 0, size, size);
    actx.fillStyle = '#222a38';
    actx.fillRect(8, 8, size - 16, size - 16);

    // Hazard edge stripes top & bottom
    actx.fillStyle = '#facc15';
    for (let x = -size; x < size * 2; x += 64) {
      actx.beginPath();
      actx.moveTo(x, 0);
      actx.lineTo(x + 24, 0);
      actx.lineTo(x + 24 - 36, 36);
      actx.lineTo(x - 36, 36);
      actx.fill();

      actx.beginPath();
      actx.moveTo(x, size - 36);
      actx.lineTo(x + 24, size - 36);
      actx.lineTo(x + 24 - 36, size);
      actx.lineTo(x - 36, size);
      actx.fill();
    }

    // Precision crosshair & metric markings
    actx.strokeStyle = '#06b6d4';
    actx.lineWidth = 3;
    actx.beginPath();
    actx.moveTo(256, 36);
    actx.lineTo(256, size - 36);
    actx.moveTo(36, 256);
    actx.lineTo(size - 36, 256);
    actx.stroke();

    actx.fillStyle = 'rgba(52, 211, 153, 0.55)';
    actx.font = 'bold 34px monospace';
    actx.textAlign = 'center';
    actx.fillText('TARGET ZONE', 256, 238);

    // Bump: non-slip diamond tread grid
    bctx.fillStyle = '#888888';
    bctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#a4a4a4';
    for (let y = 40; y < size - 40; y += 16) {
      for (let x = 16; x < size - 16; x += 16) {
        bctx.fillRect(x, y, 6, 6);
      }
    }

    // Roughness: low-glare matte rubberized tiles with glossy center guide
    rctx.fillStyle = '#b4b4b4';
    rctx.fillRect(0, 0, size, size);
    rctx.strokeStyle = '#383838';
    rctx.lineWidth = 6;
    rctx.beginPath();
    rctx.moveTo(256, 36);
    rctx.lineTo(256, size - 36);
    rctx.stroke();

    // Emissive: crisp cyan calibration line
    ectx.strokeStyle = '#0891b2';
    ectx.lineWidth = 3;
    ectx.beginPath();
    ectx.moveTo(256, 36);
    ectx.lineTo(256, size - 36);
    ectx.stroke();
  }

  const maps: BiomeFloorPbrMaps = {
    map: configureRepeatingTexture(albedoCanvas, repeat, repeat, anisotropy, true),
    bumpMap: configureRepeatingTexture(bumpCanvas, repeat, repeat, anisotropy, false),
    roughnessMap: configureRepeatingTexture(roughCanvas, repeat, repeat, anisotropy, false),
    emissiveMap: configureRepeatingTexture(emissiveCanvas, repeat, repeat, anisotropy, true),
  };
  floorPbrCache.set(biome, maps);
  return maps;
}

/**
 * Architectural Skyline Facade Texture + Emissive Window Mask (512x1024)
 */
export function getBiomeSkylineTextures(
  biome: BiomeId,
  accentColorHex: number,
  anisotropy: number = 8
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const key = `${biome}_${accentColorHex.toString(16)}`;
  const existing = skylinePairCache.get(key);
  if (existing) {
    updateCachedAnisotropy(existing.map, anisotropy);
    updateCachedAnisotropy(existing.emissiveMap, anisotropy);
    return existing;
  }

  const w = 256;
  const h = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const actx = albedoCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = w;
  emissiveCanvas.height = h;
  const ectx = emissiveCanvas.getContext('2d')!;

  const accentColor = `#${accentColorHex.toString(16).padStart(6, '0')}`;

  // Base architectural gradient tuned to biome
  const baseGrad = actx.createLinearGradient(0, 0, 0, h);
  if (biome === 'lava') {
    baseGrad.addColorStop(0, '#291714');
    baseGrad.addColorStop(1, '#0c0707');
  } else if (biome === 'frost') {
    baseGrad.addColorStop(0, '#1e3a5f');
    baseGrad.addColorStop(1, '#082032');
  } else if (biome === 'desert') {
    baseGrad.addColorStop(0, '#785539');
    baseGrad.addColorStop(1, '#3b2412');
  } else {
    baseGrad.addColorStop(0, '#1e293b');
    baseGrad.addColorStop(0.5, '#0f172a');
    baseGrad.addColorStop(1, '#060911');
  }
  actx.fillStyle = baseGrad;
  actx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 24;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 1; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const hash = (r * 37 + c * 17 + biome.charCodeAt(0)) % 11;
      const wx = c * cellW + 5;
      const wy = r * cellH + 4;
      const ww = cellW - 10;
      const wh = cellH - 8;

      if (hash <= 5) {
        const winColor =
          hash === 0
            ? accentColor
            : biome === 'lava'
            ? '#fb923c'
            : biome === 'desert'
            ? '#fde68a'
            : biome === 'frost'
            ? '#bae6fd'
            : '#e2e8f0';
        const alpha = hash === 0 ? 0.92 : 0.45 + (hash % 3) * 0.16;
        actx.fillStyle = winColor;
        actx.globalAlpha = alpha;
        actx.fillRect(wx, wy, ww, wh);

        ectx.fillStyle = winColor;
        ectx.globalAlpha = alpha * 0.9;
        ectx.fillRect(wx, wy, ww, wh);
      } else {
        actx.fillStyle = '#020617';
        actx.globalAlpha = 0.72;
        actx.fillRect(wx, wy, ww, wh);
      }
    }
  }
  actx.globalAlpha = 1;
  ectx.globalAlpha = 1;

  // Penthouse crown beacon band
  actx.fillStyle = accentColor;
  actx.fillRect(0, 10, w, 10);
  ectx.fillStyle = accentColor;
  ectx.fillRect(0, 10, w, 10);

  const pair = {
    map: configureRepeatingTexture(albedoCanvas, 1, 1, anisotropy, true),
    emissiveMap: configureRepeatingTexture(emissiveCanvas, 1, 1, anisotropy, true),
  };
  skylinePairCache.set(key, pair);
  return pair;
}

export function createSkylineBuildingTexture(
  accentColorHex: number,
  anisotropy: number = 8
): THREE.CanvasTexture {
  return getBiomeSkylineTextures('cyber', accentColorHex, anisotropy).map;
}

// 1. Classic Roblox Stud Texture (Cached)
export function createRobloxStudTexture(anisotropy: number = 8): THREE.CanvasTexture {
  const cacheKey = 'roblox_stud_256';
  const existing = textureCache.get(cacheKey);
  if (existing) return updateCachedAnisotropy(existing, anisotropy);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#e0e0e0';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 250);

  const centers = [
    [64, 64],
    [192, 64],
    [64, 192],
    [192, 192],
  ];

  centers.forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fillStyle = '#f5f5f5';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#cccccc';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#aaaaaa';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy - 2, 18, Math.PI * 0.9, Math.PI * 1.9);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  });

  const tex = configureRepeatingTexture(canvas, 1, 1, anisotropy, true);
  textureCache.set(cacheKey, tex);
  return tex;
}

// 2. Wood Plank Texture (For building walls and ramps, cached & deterministic)
export function createWoodPlankTexture(anisotropy: number = 8): THREE.CanvasTexture {
  const cacheKey = 'wood_plank_512';
  const existing = textureCache.get(cacheKey);
  if (existing) return updateCachedAnisotropy(existing, anisotropy);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#a66838';
  ctx.fillRect(0, 0, size, size);

  const plankHeight = 128;
  for (let y = 0; y < size; y += plankHeight) {
    ctx.fillStyle = y % 256 === 0 ? '#b37442' : '#9c5f32';
    ctx.fillRect(0, y, size, plankHeight - 6);

    ctx.strokeStyle = 'rgba(70, 35, 10, 0.25)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      const gy = y + detHash(i, y, 401) * (plankHeight - 20) + 10;
      const d1 = (detHash(i, y, 402) - 0.5) * 14;
      const d2 = (detHash(i, y, 403) - 0.5) * 14;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(140, gy + d1, 360, gy + d2, size, gy);
      ctx.stroke();
    }

    ctx.fillStyle = '#42220e';
    ctx.fillRect(0, y + plankHeight - 8, size, 8);

    ctx.fillStyle = '#221508';
    ctx.beginPath();
    ctx.arc(32, y + 28, 6, 0, Math.PI * 2);
    ctx.arc(480, y + 28, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = configureRepeatingTexture(canvas, 1, 1, anisotropy, true);
  textureCache.set(cacheKey, tex);
  return tex;
}

// 3. Grid Floor Pattern with Neon Trim (512x512 cached)
export function createGridFloorTexture(anisotropy: number = 8): THREE.CanvasTexture {
  return getBiomeFloorPbrMaps('cyber', anisotropy).map;
}

// 4. Bounce Pad Glowing Texture (512x512 cached)
export function createBouncePadTexture(anisotropy: number = 8): THREE.CanvasTexture {
  const cacheKey = 'bounce_pad_512';
  const existing = textureCache.get(cacheKey);
  if (existing) return updateCachedAnisotropy(existing, anisotropy);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#eab308';
  for (let i = -size; i < size * 2; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 32 - size, size);
    ctx.lineTo(i - size, size);
    ctx.fill();
  }

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(256, 256, 192, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 256, 160, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.moveTo(256, 128);
  ctx.lineTo(328, 228);
  ctx.lineTo(284, 228);
  ctx.lineTo(284, 320);
  ctx.lineTo(228, 320);
  ctx.lineTo(228, 228);
  ctx.lineTo(184, 228);
  ctx.closePath();
  ctx.fill();

  const tex = configureTexture(new THREE.CanvasTexture(canvas), anisotropy, true);
  textureCache.set(cacheKey, tex);
  return tex;
}

// 5. Procedural Realistic Shaded Humanoid Faces (Cached per style + baseColor)
export type FaceStyle = 'smile' | 'shades' | 'smirk' | 'ninja' | 'angry';

export function createRobloxFaceTexture(
  style: FaceStyle,
  baseColor: string = '#ffd000',
  anisotropy: number = 8
): THREE.CanvasTexture {
  const cacheKey = `face_${style}_${baseColor}`;
  const existing = textureCache.get(cacheKey);
  if (existing) return updateCachedAnisotropy(existing, anisotropy);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 256);

  const faceGrad = ctx.createRadialGradient(256, 124, 18, 256, 128, 120);
  faceGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  faceGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
  faceGrad.addColorStop(1, 'rgba(30, 15, 5, 0.18)');
  ctx.fillStyle = faceGrad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = 'rgba(225, 95, 80, 0.14)';
  ctx.beginPath();
  ctx.ellipse(212, 138, 18, 11, 0, 0, Math.PI * 2);
  ctx.ellipse(300, 138, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(45, 20, 10, 0.25)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(256, 106);
  ctx.lineTo(254, 136);
  ctx.stroke();

  ctx.fillStyle = 'rgba(45, 20, 10, 0.22)';
  ctx.beginPath();
  ctx.ellipse(256, 141, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawRealisticEye = (
    cx: number,
    cy: number,
    irisColor: string,
    squintTop: number = 0,
    squintBot: number = 0
  ) => {
    ctx.fillStyle = 'rgba(35, 18, 10, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 19, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, 15, Math.max(4, 10 - squintTop - squintBot), 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - 18, cy - 14, 36, 28);

    const irisGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 8.5);
    irisGrad.addColorStop(0, '#09090b');
    irisGrad.addColorStop(0.35, irisColor);
    irisGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 2.6, cy - 2.6, 2.0, 0, Math.PI * 2);
    ctx.arc(cx + 2.5, cy + 2.0, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 15.5, Math.max(4, 10 - squintTop - squintBot), 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  };

  if (style === 'smile') {
    drawRealisticEye(222, 108, '#2563eb');
    drawRealisticEye(290, 108, '#2563eb');

    ctx.strokeStyle = '#3f2718';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(204, 90);
    ctx.quadraticCurveTo(222, 84, 240, 90);
    ctx.moveTo(272, 90);
    ctx.quadraticCurveTo(290, 84, 308, 90);
    ctx.stroke();

    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(230, 158);
    ctx.quadraticCurveTo(256, 178, 282, 158);
    ctx.quadraticCurveTo(256, 162, 230, 158);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(235, 160);
    ctx.quadraticCurveTo(256, 169, 277, 160);
    ctx.quadraticCurveTo(256, 163, 235, 160);
    ctx.fill();

    ctx.fillStyle = 'rgba(40, 20, 10, 0.22)';
    ctx.beginPath();
    ctx.ellipse(256, 186, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'shades') {
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(202, 86);
    ctx.lineTo(240, 90);
    ctx.moveTo(310, 86);
    ctx.lineTo(272, 90);
    ctx.stroke();

    const lensGrad = ctx.createLinearGradient(0, 92, 0, 126);
    lensGrad.addColorStop(0, '#020617');
    lensGrad.addColorStop(0.55, '#0f172a');
    lensGrad.addColorStop(1, '#0369a1');
    ctx.fillStyle = lensGrad;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(198, 94, 50, 32, 8);
    ctx.roundRect(264, 94, 50, 32, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.fillRect(247, 100, 18, 5);
    ctx.fillRect(182, 101, 16, 5);
    ctx.fillRect(314, 101, 16, 5);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(206, 118);
    ctx.lineTo(236, 98);
    ctx.moveTo(272, 118);
    ctx.lineTo(302, 98);
    ctx.stroke();

    ctx.strokeStyle = '#451a14';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(234, 162);
    ctx.quadraticCurveTo(260, 170, 282, 155);
    ctx.stroke();
  } else if (style === 'smirk') {
    drawRealisticEye(222, 110, '#d97706', 2, 1);
    drawRealisticEye(290, 110, '#d97706', 2, 1);

    ctx.strokeStyle = '#27170e';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(202, 88);
    ctx.lineTo(240, 96);
    ctx.moveTo(310, 86);
    ctx.lineTo(272, 96);
    ctx.stroke();

    ctx.strokeStyle = '#451a14';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(232, 163);
    ctx.quadraticCurveTo(262, 172, 284, 154);
    ctx.stroke();
  } else if (style === 'ninja') {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(170, 126, 172, 95);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(185, 134);
    ctx.lineTo(256, 148);
    ctx.lineTo(327, 134);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(236, 152, 40, 28, 6);
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.roundRect(192, 92, 128, 30, 6);
    ctx.fill();

    const visorGrad = ctx.createLinearGradient(200, 0, 312, 0);
    visorGrad.addColorStop(0, '#ef4444');
    visorGrad.addColorStop(0.5, '#fda4af');
    visorGrad.addColorStop(1, '#ef4444');
    ctx.fillStyle = visorGrad;
    ctx.fillRect(202, 102, 108, 10);
  } else if (style === 'angry') {
    drawRealisticEye(222, 112, '#dc2626', 2, 0);
    drawRealisticEye(290, 112, '#dc2626', 2, 0);

    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(200, 86);
    ctx.lineTo(242, 101);
    ctx.moveTo(312, 86);
    ctx.lineTo(270, 101);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(230, 156, 52, 17, 5);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(243, 156);
    ctx.lineTo(243, 173);
    ctx.moveTo(256, 156);
    ctx.lineTo(256, 173);
    ctx.moveTo(269, 156);
    ctx.lineTo(269, 173);
    ctx.moveTo(230, 164.5);
    ctx.lineTo(282, 164.5);
    ctx.stroke();
  }

  const tex = configureTexture(new THREE.CanvasTexture(canvas), anisotropy, true);
  textureCache.set(cacheKey, tex);
  return tex;
}

// 6-9. Cached Biome Floor Albedo Accessors
export function createLavaFloorTexture(anisotropy: number = 8): THREE.CanvasTexture {
  return getBiomeFloorPbrMaps('lava', anisotropy).map;
}

export function createFrostFloorTexture(anisotropy: number = 8): THREE.CanvasTexture {
  return getBiomeFloorPbrMaps('frost', anisotropy).map;
}

export function createDesertFloorTexture(anisotropy: number = 8): THREE.CanvasTexture {
  return getBiomeFloorPbrMaps('desert', anisotropy).map;
}

export function createTrainingFloorTexture(anisotropy: number = 8): THREE.CanvasTexture {
  return getBiomeFloorPbrMaps('training', anisotropy).map;
}

// 10. Pop-up Target Bullseye Texture (512x512 crisp, cached)
export function createTargetBullseyeTexture(anisotropy: number = 8): THREE.CanvasTexture {
  const cacheKey = 'target_bullseye_512';
  const existing = textureCache.get(cacheKey);
  if (existing) return updateCachedAnisotropy(existing, anisotropy);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  ctx.beginPath();
  ctx.arc(256, 256, 248, 0, Math.PI * 2);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#f8fafc';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 220, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(256, 256, 176, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(256, 256, 140, 0, Math.PI * 2);
  ctx.fillStyle = '#0284c7';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(256, 256, 96, 0, Math.PI * 2);
  ctx.fillStyle = '#dc2626';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(256, 256, 48, 0, Math.PI * 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(256, 20);
  ctx.lineTo(256, 492);
  ctx.moveTo(20, 256);
  ctx.lineTo(492, 256);
  ctx.stroke();

  const tex = configureTexture(new THREE.CanvasTexture(canvas), anisotropy, true);
  textureCache.set(cacheKey, tex);
  return tex;
}

// 11. Biome Geodesic Sky Dome Textures (Cached & deterministic for zero-stall switching)
export function createBiomeDomeTexture(
  biome: BiomeId,
  anisotropy: number = 8
): THREE.CanvasTexture {
  const cacheKey = `sky_dome_${biome}`;
  const existing = textureCache.get(cacheKey);
  if (existing) return updateCachedAnisotropy(existing, anisotropy);

  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (biome === 'cyber') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#030712');
    grad.addColorStop(0.5, '#0c1527');
    grad.addColorStop(0.85, '#1e1b4b');
    grad.addColorStop(1, '#06b6d4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 100);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 150; y <= h; y += 45) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 120; i++) {
      const sx = detHash(i, 1, 701) * w;
      const sy = detHash(i, 2, 702) * 320;
      const sr = detHash(i, 3, 703) * 2 + 0.5;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (biome === 'lava') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1c0505');
    grad.addColorStop(0.4, '#450a0a');
    grad.addColorStop(0.75, '#991b1b');
    grad.addColorStop(1, '#f97316');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      const sx = i * 90 + detHash(i, 1, 711) * 30;
      ctx.moveTo(sx, h);
      ctx.quadraticCurveTo(
        sx + (detHash(i, 2, 712) - 0.5) * 80,
        300,
        sx + (detHash(i, 3, 713) - 0.5) * 120,
        150
      );
      ctx.stroke();
    }

    ctx.fillStyle = '#fde047';
    for (let i = 0; i < 150; i++) {
      const ex = detHash(i, 1, 721) * w;
      const ey = detHash(i, 2, 722) * h;
      const es = detHash(i, 3, 723) * 3 + 1;
      ctx.fillRect(ex, ey, es, es);
    }
  } else if (biome === 'frost') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#030712');
    grad.addColorStop(0.4, '#082f49');
    grad.addColorStop(0.8, '#0e7490');
    grad.addColorStop(1, '#67e8f9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(52, 211, 153, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 220);
    ctx.bezierCurveTo(256, 140, 512, 300, 768, 160);
    ctx.bezierCurveTo(896, 120, 1024, 200, 1024, 320);
    ctx.lineTo(1024, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e0f2fe';
    for (let i = 0; i < 180; i++) {
      const sx = detHash(i, 1, 731) * w;
      const sy = detHash(i, 2, 732) * 360;
      const sr = detHash(i, 3, 733) * 2 + 0.8;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (biome === 'desert') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1c1917');
    grad.addColorStop(0.35, '#451a03');
    grad.addColorStop(0.7, '#92400e');
    grad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const rad = ctx.createRadialGradient(512, 180, 10, 512, 180, 220);
    rad.addColorStop(0, 'rgba(254, 243, 199, 0.95)');
    rad.addColorStop(0.4, 'rgba(245, 158, 11, 0.6)');
    rad.addColorStop(1, 'rgba(146, 64, 14, 0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(512, 180, 220, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#090d16');
    grad.addColorStop(0.6, '#0f172a');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(6, 182, 212, 0.35)';
    ctx.lineWidth = 2;
    for (let r = 50; r <= 220; r += 45) {
      ctx.beginPath();
      ctx.arc(512, 220, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('[RANGE SIMULATOR · PROTOCOL ACTIVE]', 340, 480);
  }

  const tex = configureTexture(new THREE.CanvasTexture(canvas), anisotropy, true);
  textureCache.set(cacheKey, tex);
  return tex;
}
