/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { createWoodPlankTexture, createBouncePadTexture } from './textures';
import { soundManager } from './audio';

export type BuildPieceType = 'wall' | 'ramp' | 'floor' | 'bouncePad';

export interface BuildPieceData {
  id: string;
  type: BuildPieceType;
  position: THREE.Vector3;
  rotationY: number; // 0, PI/2, PI, 3PI/2
  maxHp: number;
  currentHp: number;
  mesh: THREE.Group;
  colliderBox: THREE.Box3;
  ownerId: string; // 'player' or rival name
}

export const BUILD_COSTS: Record<BuildPieceType, number> = {
  wall: 10,
  ramp: 10,
  floor: 10,
  bouncePad: 25,
};

export const BUILD_MAX_HP: Record<BuildPieceType, number> = {
  wall: 200,
  ramp: 180,
  floor: 150,
  bouncePad: 120,
};

export const GRID_SIZE = 4.0;

// Pre-allocated snap placement cache to eliminate GC frame drops
const _cachedSnapResult = {
  position: new THREE.Vector3(),
  rotationY: 0,
};

export class BuildingSystem {
  public pieces: Map<string, BuildPieceData> = new Map();
  public scene: THREE.Scene;
  public ghostMesh: THREE.Group;
  public ghostMaterial: THREE.MeshBasicMaterial;
  public activeBuildType: BuildPieceType = 'wall';
  public isGhostVisible: boolean = false;
  private woodTexture: THREE.CanvasTexture;
  private bouncePadTexture: THREE.CanvasTexture;

  constructor(scene: THREE.Scene, anisotropy: number = 8) {
    this.scene = scene;
    this.woodTexture = createWoodPlankTexture(anisotropy);
    this.bouncePadTexture = createBouncePadTexture(anisotropy);

    // Setup Ghost Hologram
    this.ghostMesh = new THREE.Group();
    this.ghostMesh.name = 'BuildGhostMesh';
    this.ghostMaterial = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.45,
      wireframe: false,
    });
    this.scene.add(this.ghostMesh);
    this.updateGhostGeometry('wall');
  }

  public updateGhostGeometry(type: BuildPieceType) {
    this.activeBuildType = type;
    while (this.ghostMesh.children.length > 0) {
      this.ghostMesh.remove(this.ghostMesh.children[0]);
    }

    if (type === 'wall') {
      const geo = new THREE.BoxGeometry(GRID_SIZE, GRID_SIZE, 0.4);
      const mesh = new THREE.Mesh(geo, this.ghostMaterial);
      mesh.position.y = GRID_SIZE / 2;
      this.ghostMesh.add(mesh);
    } else if (type === 'ramp') {
      // 45 degree ramp
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(GRID_SIZE, 0);
      shape.lineTo(GRID_SIZE, GRID_SIZE);
      shape.closePath();

      const extrudeSettings = { depth: GRID_SIZE, bevelEnabled: false };
      const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      geo.center();
      const mesh = new THREE.Mesh(geo, this.ghostMaterial);
      mesh.position.y = GRID_SIZE / 2;
      this.ghostMesh.add(mesh);
    } else if (type === 'floor') {
      const geo = new THREE.BoxGeometry(GRID_SIZE, 0.3, GRID_SIZE);
      const mesh = new THREE.Mesh(geo, this.ghostMaterial);
      mesh.position.y = 0.15;
      this.ghostMesh.add(mesh);
    } else if (type === 'bouncePad') {
      const geo = new THREE.BoxGeometry(GRID_SIZE, 0.35, GRID_SIZE);
      const mesh = new THREE.Mesh(geo, this.ghostMaterial);
      mesh.position.y = 0.18;
      this.ghostMesh.add(mesh);
    }
  }

  public calculateSnapPlacement(playerPosition: THREE.Vector3, lookDirection: THREE.Vector3): {
    position: THREE.Vector3;
    rotationY: number;
  } {
    // Determine player's facing cardinal angle (0, 90, 180, 270 deg)
    const angle = Math.atan2(lookDirection.x, lookDirection.z);
    let snapRot = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);

    // Position in front of player
    const forwardOffset = 4.2;
    const targetX = playerPosition.x + Math.sin(snapRot) * forwardOffset;
    const targetZ = playerPosition.z + Math.cos(snapRot) * forwardOffset;
    const targetY = playerPosition.y;

    // Grid snap coordinates
    const snapX = Math.round(targetX / GRID_SIZE) * GRID_SIZE;
    const snapZ = Math.round(targetZ / GRID_SIZE) * GRID_SIZE;
    let snapY = Math.floor(targetY / GRID_SIZE) * GRID_SIZE;
    if (snapY < 0) snapY = 0;

    _cachedSnapResult.position.set(snapX, snapY, snapZ);
    _cachedSnapResult.rotationY = snapRot;
    return _cachedSnapResult;
  }

  public updateGhostPreview(
    playerPosition: THREE.Vector3,
    lookDirection: THREE.Vector3,
    hasEnoughStuds: boolean
  ) {
    if (!this.isGhostVisible) {
      this.ghostMesh.visible = false;
      return;
    }

    this.ghostMesh.visible = true;
    const snap = this.calculateSnapPlacement(playerPosition, lookDirection);
    this.ghostMesh.position.copy(snap.position);
    this.ghostMesh.rotation.y = snap.rotationY;

    if (hasEnoughStuds) {
      this.ghostMaterial.color.setHex(0x06b6d4); // Cyan
      this.ghostMaterial.opacity = 0.5;
    } else {
      this.ghostMaterial.color.setHex(0xef4444); // Red warning
      this.ghostMaterial.opacity = 0.65;
    }
  }

  public placePiece(
    type: BuildPieceType,
    position: THREE.Vector3,
    rotationY: number,
    ownerId: string
  ): BuildPieceData | null {
    // Check if duplicate already exists at exact same cell
    const cellKey = `${position.x}_${position.y}_${position.z}_${type}`;
    if (this.pieces.has(cellKey)) {
      return null;
    }

    const group = new THREE.Group();
    group.position.copy(position);
    group.rotation.y = rotationY;

    const maxHp = BUILD_MAX_HP[type];

    if (type === 'wall') {
      // Procedural Wooden Wall with stud borders and support beams
      const wallMat = new THREE.MeshStandardMaterial({
        map: this.woodTexture,
        roughness: 0.62,
        metalness: 0.12,
        envMapIntensity: 0.85,
      });
      const wallGeo = new THREE.BoxGeometry(GRID_SIZE, GRID_SIZE, 0.4);
      const wallMesh = new THREE.Mesh(wallGeo, wallMat);
      wallMesh.position.y = GRID_SIZE / 2;
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      group.add(wallMesh);

      // Reinforcing diagonal beams
      const beamMat = new THREE.MeshStandardMaterial({
        color: 0x5c3317,
        roughness: 0.78,
        envMapIntensity: 0.75,
      });
      const beamGeo = new THREE.BoxGeometry(0.3, GRID_SIZE * 1.35, 0.45);
      const beam1 = new THREE.Mesh(beamGeo, beamMat);
      beam1.position.y = GRID_SIZE / 2;
      beam1.rotation.z = Math.PI / 4;
      group.add(beam1);
    } else if (type === 'ramp') {
      // 45 degree Ramp
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(GRID_SIZE, 0);
      shape.lineTo(GRID_SIZE, GRID_SIZE);
      shape.closePath();

      const extrudeSettings = { depth: GRID_SIZE, bevelEnabled: false };
      const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
      geo.center();
      const mat = new THREE.MeshStandardMaterial({
        map: this.woodTexture,
        roughness: 0.65,
        metalness: 0.1,
        envMapIntensity: 0.85,
      });
      const rampMesh = new THREE.Mesh(geo, mat);
      rampMesh.position.y = GRID_SIZE / 2;
      rampMesh.castShadow = true;
      rampMesh.receiveShadow = true;
      group.add(rampMesh);
    } else if (type === 'floor') {
      // Flat reinforced floor platform
      const floorMat = new THREE.MeshStandardMaterial({
        map: this.woodTexture,
        roughness: 0.58,
        metalness: 0.12,
        envMapIntensity: 0.85,
      });
      const floorGeo = new THREE.BoxGeometry(GRID_SIZE, 0.3, GRID_SIZE);
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.y = 0.15;
      floorMesh.castShadow = true;
      floorMesh.receiveShadow = true;
      group.add(floorMesh);
    } else if (type === 'bouncePad') {
      // Futuristic Launch Pad with glowing animated pulse rings
      const padMat = new THREE.MeshStandardMaterial({
        map: this.bouncePadTexture,
        roughness: 0.25,
        metalness: 0.55,
        envMapIntensity: 1.15,
      });
      const padGeo = new THREE.BoxGeometry(GRID_SIZE, 0.35, GRID_SIZE);
      const padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.position.y = 0.18;
      padMesh.castShadow = true;
      padMesh.receiveShadow = true;
      group.add(padMesh);
    }

    this.scene.add(group);

    // Calculate bounding box collider
    const colliderBox = new THREE.Box3().setFromObject(group);

    const piece: BuildPieceData = {
      id: cellKey,
      type,
      position: position.clone(),
      rotationY,
      maxHp,
      currentHp: maxHp,
      mesh: group,
      colliderBox,
      ownerId,
    };

    this.pieces.set(cellKey, piece);
    soundManager.playBuildPlace();
    return piece;
  }

  public damagePiece(pieceId: string, damage: number): boolean {
    const piece = this.pieces.get(pieceId);
    if (!piece) return false;

    piece.currentHp -= damage;

    // Hit flash
    piece.mesh.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => {
            if ((m as THREE.MeshStandardMaterial).emissive) {
              (m as THREE.MeshStandardMaterial).emissive.setHex(0xff3333);
              setTimeout(() => {
                if ((m as THREE.MeshStandardMaterial).emissive) {
                  (m as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
                }
              }, 60);
            }
          });
        } else if ((mesh.material as THREE.MeshStandardMaterial).emissive) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.emissive.setHex(0xff3333);
          setTimeout(() => {
            mat.emissive.setHex(0x000000);
          }, 60);
        }
      }
    });

    if (piece.currentHp <= 0) {
      // Destroyed!
      this.destroyPiece(pieceId);
      soundManager.playBuildDestroy();
      return true; // was destroyed
    }
    return false;
  }

  public destroyPiece(pieceId: string) {
    const piece = this.pieces.get(pieceId);
    if (!piece) return;

    this.scene.remove(piece.mesh);
    // Dispose children geometries and materials
    piece.mesh.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry?.dispose();
      }
    });
    this.pieces.delete(pieceId);
  }

  public clearAll() {
    this.pieces.forEach((piece) => {
      this.scene.remove(piece.mesh);
      piece.mesh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry?.dispose();
        }
      });
    });
    this.pieces.clear();
  }
}
