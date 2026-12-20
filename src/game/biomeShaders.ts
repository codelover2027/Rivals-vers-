/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { BiomeId } from './biomes';

/**
 * Shared shader clock uniform updated once per frame in ArenaManager.update().
 * Sharing one uniform reference across all compiled biome shaders keeps per-frame
 * overhead to a single float update with zero allocations.
 */
const sharedBiomeTimeUniform = { value: 0 };

const BIOME_MODE_INDEX: Record<BiomeId, number> = {
  cyber: 0,
  lava: 1,
  frost: 2,
  desert: 3,
  training: 4,
};

export function updateBiomeShaderTime(elapsedSeconds: number): void {
  sharedBiomeTimeUniform.value = elapsedSeconds;
}

export function getBiomeModeIndex(biomeId: BiomeId): number {
  return BIOME_MODE_INDEX[biomeId] ?? 0;
}

/**
 * Enhances a MeshPhysicalMaterial for arena decks and outer biome terrain with
 * unified GLSL procedural micro-detail, Fresnel rim response, and biome-specific
 * animated emissive energy pulses while keeping full PBR shadows, lights, IBL, and fog.
 *
 * All biomes share one compiled GLSL program parameterized by uBiomeMode so
 * switching biomes never triggers WebGL shader recompilation hitches.
 */
export function enhanceBiomeFloorMaterial(
  material: THREE.MeshPhysicalMaterial,
  biomeId: BiomeId,
  accentColorHex: number | string,
  options: { isOuterTerrain?: boolean } = {}
): THREE.MeshPhysicalMaterial {
  const modeIndex = getBiomeModeIndex(biomeId);
  const accentColor = new THREE.Color(accentColorHex);
  const terrainScale = options.isOuterTerrain ? 1.0 : 0.0;

  material.customProgramCacheKey = () => 'xzalia_biome_floor_pbr_v2';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedBiomeTimeUniform;
    shader.uniforms.uBiomeMode = { value: modeIndex };
    shader.uniforms.uAccentColor = { value: accentColor };
    shader.uniforms.uIsOuterTerrain = { value: terrainScale };

    shader.vertexShader =
      `varying vec3 vBiomeWorldPos;\nvarying vec3 vBiomeWorldNormal;\n` +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          vec3 bObjNormal = objectNormal;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 bWorldPos = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            bWorldPos = instanceMatrix * bWorldPos;
          #endif
          bWorldPos = modelMatrix * bWorldPos;
          vBiomeWorldPos = bWorldPos.xyz;
          vBiomeWorldNormal = normalize( mat3( modelMatrix ) * bObjNormal );`
        );

    shader.fragmentShader =
      `uniform float uTime;\nuniform float uBiomeMode;\nuniform vec3 uAccentColor;\nuniform float uIsOuterTerrain;\nvarying vec3 vBiomeWorldPos;\nvarying vec3 vBiomeWorldNormal;\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 bViewDir = normalize( cameraPosition - vBiomeWorldPos );
        vec3 bNorm = normalize( vBiomeWorldNormal );
        float bFresnel = pow( 1.0 - clamp( abs( dot( bNorm, bViewDir ) ), 0.0, 1.0 ), 3.2 );
        float bDist = length( vBiomeWorldPos.xz );
        float bFade = 1.0 - smoothstep( 26.0, 96.0, bDist ) * uIsOuterTerrain;

        if ( uBiomeMode < 0.5 ) {
          // Cyber: sweeping holo-grid scan rings & Fresnel neon sheen
          float wave = 0.5 + 0.5 * sin( bDist * 0.42 - uTime * 2.8 );
          float scan = pow( wave, 6.0 ) * 0.32 * bFade;
          totalEmissiveRadiance *= ( 0.85 + 0.35 * sin( uTime * 2.2 + vBiomeWorldPos.x * 0.15 ) );
          totalEmissiveRadiance += uAccentColor * ( scan + bFresnel * 0.14 * bFade );
        } else if ( uBiomeMode < 1.5 ) {
          // Lava: organic pulsing magma heat & obsidian rim ember glow
          float pulse = 0.72 + 0.48 * sin( uTime * 2.4 + vBiomeWorldPos.x * 0.22 + vBiomeWorldPos.z * 0.19 );
          float surge = pow( 0.5 + 0.5 * sin( bDist * 0.3 - uTime * 1.6 ), 4.0 );
          totalEmissiveRadiance *= pulse;
          totalEmissiveRadiance += uAccentColor * ( surge * 0.22 + bFresnel * 0.16 ) * bFade;
        } else if ( uBiomeMode < 2.5 ) {
          // Frost: crisp aurora caustics & glacial prism Fresnel shimmer
          float caustic = sin( vBiomeWorldPos.x * 0.35 + uTime * 1.1 ) * cos( vBiomeWorldPos.z * 0.35 - uTime * 0.9 );
          float sparkle = pow( max( 0.0, caustic ), 3.0 ) * 0.22 * bFade;
          totalEmissiveRadiance += uAccentColor * ( sparkle + bFresnel * 0.26 * bFade );
        } else if ( uBiomeMode < 3.5 ) {
          // Desert: subtle sunlit mica glint & warm horizon heat shimmer
          float shimmer = pow( 0.5 + 0.5 * sin( vBiomeWorldPos.x * 0.5 + vBiomeWorldPos.z * 0.35 - uTime * 1.8 ), 5.0 );
          totalEmissiveRadiance += uAccentColor * ( shimmer * 0.12 + bFresnel * 0.1 ) * bFade;
        } else {
          // Training: calibrated range telemetry sweep down Z lanes
          float lanePulse = pow( max( 0.0, sin( vBiomeWorldPos.z * 0.32 - uTime * 2.6 ) ), 8.0 );
          totalEmissiveRadiance += uAccentColor * ( lanePulse * 0.24 + bFresnel * 0.14 ) * bFade;
        }`
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Enhances emissive architectural accents (monolith collars, center emblem, arena rim)
 * with smooth Fresnel holographic edge glow and vertical plasma scan modulation.
 */
export function enhanceEnergyShaderMaterial(
  material: THREE.MeshPhysicalMaterial,
  accentColorHex: number | string,
  pulseSpeed: number = 3.2
): THREE.MeshPhysicalMaterial {
  const accentColor = new THREE.Color(accentColorHex);
  material.customProgramCacheKey = () => 'xzalia_energy_accent_v2';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedBiomeTimeUniform;
    shader.uniforms.uEnergyColor = { value: accentColor };
    shader.uniforms.uPulseSpeed = { value: pulseSpeed };

    shader.vertexShader =
      `varying vec3 vEnergyWorldPos;\nvarying vec3 vEnergyWorldNormal;\n` +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          vec3 eObjNormal = objectNormal;`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 eWorldPos = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            eWorldPos = instanceMatrix * eWorldPos;
          #endif
          eWorldPos = modelMatrix * eWorldPos;
          vEnergyWorldPos = eWorldPos.xyz;
          vEnergyWorldNormal = normalize( mat3( modelMatrix ) * eObjNormal );`
        );

    shader.fragmentShader =
      `uniform float uTime;\nuniform vec3 uEnergyColor;\nuniform float uPulseSpeed;\nvarying vec3 vEnergyWorldPos;\nvarying vec3 vEnergyWorldNormal;\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 eView = normalize( cameraPosition - vEnergyWorldPos );
        float eFresnel = pow( 1.0 - clamp( abs( dot( normalize( vEnergyWorldNormal ), eView ) ), 0.0, 1.0 ), 2.4 );
        float eScan = 0.78 + 0.28 * sin( vEnergyWorldPos.y * 2.2 - uTime * uPulseSpeed );
        totalEmissiveRadiance = totalEmissiveRadiance * eScan + uEnergyColor * ( eFresnel * 0.65 );`
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Enhances the biome sky dome material with subtle animated atmospheric shimmer
 * and seamless horizon fog color blending so distant terrain melts cleanly into the sky.
 */
export function enhanceSkyDomeMaterial(
  material: THREE.MeshBasicMaterial,
  biomeId: BiomeId,
  horizonColorHex: number,
  accentColorHex: number | string
): THREE.MeshBasicMaterial {
  const modeIndex = getBiomeModeIndex(biomeId);
  const horizonColor = new THREE.Color(horizonColorHex);
  const accentColor = new THREE.Color(accentColorHex);

  material.customProgramCacheKey = () => 'xzalia_biome_skydome_v2';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedBiomeTimeUniform;
    shader.uniforms.uBiomeMode = { value: modeIndex };
    shader.uniforms.uHorizonColor = { value: horizonColor };
    shader.uniforms.uAccentColor = { value: accentColor };

    shader.vertexShader =
      `varying vec3 vDomeDir;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vDomeDir = normalize( position );`
      );

    shader.fragmentShader =
      `uniform float uTime;\nuniform float uBiomeMode;\nuniform vec3 uHorizonColor;\nuniform vec3 uAccentColor;\nvarying vec3 vDomeDir;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float horizonFactor = 1.0 - smoothstep( 0.0, 0.34, max( 0.0, vDomeDir.y ) );
        float angleAz = atan( vDomeDir.z, vDomeDir.x );
        float skyShimmer = 0.0;
        if ( uBiomeMode < 0.5 || uBiomeMode > 3.5 ) {
          skyShimmer = pow( 0.5 + 0.5 * sin( angleAz * 6.0 + uTime * 0.7 ), 4.0 ) * 0.14;
        } else if ( uBiomeMode < 1.5 ) {
          skyShimmer = pow( 0.5 + 0.5 * sin( angleAz * 4.0 - uTime * 0.9 + vDomeDir.y * 8.0 ), 3.0 ) * 0.18;
        } else if ( uBiomeMode < 2.5 ) {
          skyShimmer = pow( 0.5 + 0.5 * sin( angleAz * 5.0 + uTime * 0.6 + vDomeDir.y * 10.0 ), 3.0 ) * 0.22;
        } else {
          skyShimmer = pow( 0.5 + 0.5 * sin( angleAz * 2.0 + uTime * 0.35 ), 4.0 ) * 0.1;
        }
        diffuseColor.rgb += uAccentColor * skyShimmer * ( 1.0 - vDomeDir.y * 0.6 );
        diffuseColor.rgb = mix( diffuseColor.rgb, uHorizonColor, horizonFactor * 0.72 );`
      );
  };
  material.needsUpdate = true;
  return material;
}
