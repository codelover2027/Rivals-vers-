/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export type WeaponId =
  | 'rifle'
  | 'shotgun'
  | 'sniper'
  | 'rocket'
  | 'katana'
  | 'staff'
  | 'grimoire'
  | 'antifriction'
  | 'artifact'
  | 'godweapon';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  category: 'primary' | 'secondary' | 'special' | 'melee' | 'magical' | 'antifriction' | 'god';
  adminOnly?: boolean;
  damage: number;
  headshotMultiplier: number;
  fireRate: number; // Seconds between shots
  magazineSize: number;
  reserveAmmo: number;
  reloadTime: number; // Seconds
  range: number;
  spread: number;
  pelletCount: number;
  projectileSpeed: number; // 0 for hitscan
  recoilImpulse: number;
  color: string;
  description: string;
  adsFov: number;
  adsSpreadMultiplier: number;
  moveSpeedMultiplier: number;
  muzzleOffset: [number, number, number];
  equipTime: number;
}

export const WEAPON_CONFIGS: Record<WeaponId, WeaponDef> = {
  rifle: {
    id: 'rifle',
    name: 'Pulse Rifle',
    category: 'primary',
    damage: 24,
    headshotMultiplier: 1.6,
    fireRate: 0.11, // ~9 rounds/sec
    magazineSize: 30,
    reserveAmmo: 150,
    reloadTime: 1.5,
    range: 120,
    spread: 0.018,
    pelletCount: 1,
    projectileSpeed: 0,
    recoilImpulse: 0.04,
    color: '#3b82f6',
    description: 'Fully automatic tactical rifle. Reliable DPS at medium-long range.',
    adsFov: 54,
    adsSpreadMultiplier: 0.35,
    moveSpeedMultiplier: 1.0,
    muzzleOffset: [0, 0.08, 1.45],
    equipTime: 0.22,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Heavy Pump Shotgun',
    category: 'secondary',
    damage: 13, // 8 pellets * 13 = 104 damage close
    headshotMultiplier: 1.5,
    fireRate: 0.85,
    magazineSize: 6,
    reserveAmmo: 36,
    reloadTime: 2.2,
    range: 45,
    spread: 0.075,
    pelletCount: 8,
    projectileSpeed: 0,
    recoilImpulse: 0.12,
    color: '#ef4444',
    description: 'Devastating close-quarters scatter weapon. Heavy impact.',
    adsFov: 60,
    adsSpreadMultiplier: 0.65,
    moveSpeedMultiplier: 0.96,
    muzzleOffset: [0, 0.1, 1.65],
    equipTime: 0.26,
  },
  sniper: {
    id: 'sniper',
    name: 'Bolt-Action Rail Sniper',
    category: 'special',
    damage: 85,
    headshotMultiplier: 1.85, // 157 damage (instant kill)
    fireRate: 1.3,
    magazineSize: 5,
    reserveAmmo: 20,
    reloadTime: 2.4,
    range: 220,
    spread: 0.001,
    pelletCount: 1,
    projectileSpeed: 0,
    recoilImpulse: 0.18,
    color: '#8b5cf6',
    description: 'Extreme range bolt sniper. Deadly one-shot headshot precision.',
    adsFov: 26,
    adsSpreadMultiplier: 0.1,
    moveSpeedMultiplier: 0.92,
    muzzleOffset: [0, 0.05, 2.42],
    equipTime: 0.34,
  },
  rocket: {
    id: 'rocket',
    name: 'Havoc Rocket Launcher',
    category: 'special',
    damage: 85,
    headshotMultiplier: 1.0,
    fireRate: 1.1,
    magazineSize: 4,
    reserveAmmo: 16,
    reloadTime: 2.6,
    range: 160,
    spread: 0.005,
    pelletCount: 1,
    projectileSpeed: 55, // Visible flying rocket!
    recoilImpulse: 0.2,
    color: '#f97316',
    description: 'Fires explosive warheads. Knocks targets flying and obliterates builds.',
    adsFov: 56,
    adsSpreadMultiplier: 0.5,
    moveSpeedMultiplier: 0.88,
    muzzleOffset: [0, 0, 1.45],
    equipTime: 0.36,
  },
  katana: {
    id: 'katana',
    name: 'Cyber Katana / Pickaxe',
    category: 'melee',
    damage: 48,
    headshotMultiplier: 1.2,
    fireRate: 0.42,
    magazineSize: 1,
    reserveAmmo: 999,
    reloadTime: 0,
    range: 4.2,
    spread: 0,
    pelletCount: 1,
    projectileSpeed: 0,
    recoilImpulse: 0.02,
    color: '#06b6d4',
    description: 'High-speed energy blade. Right-click blocks & deflects projectiles!',
    adsFov: 70,
    adsSpreadMultiplier: 1.0,
    moveSpeedMultiplier: 1.12,
    muzzleOffset: [0, 0.05, 1.85],
    equipTime: 0.16,
  },
  staff: {
    id: 'staff',
    name: 'Arcane Starlight Staff',
    category: 'magical',
    damage: 54,
    headshotMultiplier: 1.65,
    fireRate: 0.48,
    magazineSize: 10,
    reserveAmmo: 60,
    reloadTime: 1.7,
    range: 150,
    spread: 0.004,
    pelletCount: 1,
    projectileSpeed: 0,
    recoilImpulse: 0.06,
    color: '#d946ef',
    description: 'Magical scepter firing radiant starlight bolts that erupt in an arcane shockwave on impact.',
    adsFov: 52,
    adsSpreadMultiplier: 0.35,
    moveSpeedMultiplier: 1.04,
    muzzleOffset: [0, 0, 1.65],
    equipTime: 0.24,
  },
  grimoire: {
    id: 'grimoire',
    name: 'Mythic Spell Grimoire',
    category: 'magical',
    damage: 26, // 3 runes * 26 = 78 damage + shield siphon
    headshotMultiplier: 1.5,
    fireRate: 0.58,
    magazineSize: 8,
    reserveAmmo: 48,
    reloadTime: 1.9,
    range: 95,
    spread: 0.042,
    pelletCount: 3,
    projectileSpeed: 0,
    recoilImpulse: 0.04,
    color: '#a855f7',
    description: 'Enchanted spellbook unleashing triple arcane rune bolts while siphoning +5 Shield on hit.',
    adsFov: 56,
    adsSpreadMultiplier: 0.6,
    moveSpeedMultiplier: 1.05,
    muzzleOffset: [0, 0.35, 0.7],
    equipTime: 0.22,
  },
  antifriction: {
    id: 'antifriction',
    name: 'Zero-Friction Repulsor',
    category: 'antifriction',
    damage: 62,
    headshotMultiplier: 1.0,
    fireRate: 0.85,
    magazineSize: 6,
    reserveAmmo: 30,
    reloadTime: 2.0,
    range: 150,
    spread: 0.004,
    pelletCount: 1,
    projectileSpeed: 62, // Visible anti-friction shockwave sphere!
    recoilImpulse: 0.1,
    color: '#22d3ee',
    description: 'Anti-friction shockwave cannon. Launches rivals sliding across the arena with zero self-damage.',
    adsFov: 55,
    adsSpreadMultiplier: 0.4,
    moveSpeedMultiplier: 1.06,
    muzzleOffset: [0, 0.04, 1.35],
    equipTime: 0.25,
  },
  artifact: {
    id: 'artifact',
    name: 'Chrono-Artifact Raygun',
    category: 'antifriction',
    damage: 21,
    headshotMultiplier: 1.55,
    fireRate: 0.085,
    magazineSize: 36,
    reserveAmmo: 180,
    reloadTime: 1.4,
    range: 140,
    spread: 0.002,
    pelletCount: 1,
    projectileSpeed: 0,
    recoilImpulse: 0.01,
    color: '#10b981',
    description: 'Frictionless sci-fi artifact beam carbine with pinpoint accuracy and zero recoil.',
    adsFov: 52,
    adsSpreadMultiplier: 0.25,
    moveSpeedMultiplier: 1.05,
    muzzleOffset: [0, 0.1, 1.55],
    equipTime: 0.2,
  },
  godweapon: {
    id: 'godweapon',
    name: 'Celestial Godslayer',
    category: 'god',
    adminOnly: true,
    damage: 500, // 3 judgment beams * 500 = 1500 DMG!
    headshotMultiplier: 2.0,
    fireRate: 0.14,
    magazineSize: 999,
    reserveAmmo: 9999,
    reloadTime: 0.4,
    range: 260,
    spread: 0.012,
    pelletCount: 3,
    projectileSpeed: 0,
    recoilImpulse: 0.55,
    color: '#fbbf24',
    description: 'ADMIN & OWNER EXCLUSIVE. Fires triple Celestial Judgment beams, obliterates structures, and heals +15 HP & Shield on hit.',
    adsFov: 48,
    adsSpreadMultiplier: 0.25,
    moveSpeedMultiplier: 1.15,
    muzzleOffset: [0, 0.06, 2.45],
    equipTime: 0.2,
  },
};

export class WeaponState {
  public def: WeaponDef;
  public currentClip: number;
  public currentReserve: number;
  public lastShotTime: number = 0;
  public isReloading: boolean = false;
  public reloadStartTime: number = 0;

  constructor(def: WeaponDef) {
    this.def = def;
    this.currentClip = def.magazineSize;
    this.currentReserve = def.reserveAmmo;
  }

  public canShoot(currentTime: number): boolean {
    if (this.isReloading) return false;
    if (this.currentClip <= 0) return false;
    return currentTime - this.lastShotTime >= this.def.fireRate;
  }

  public recordShot(currentTime: number) {
    this.lastShotTime = currentTime;
    if (this.def.id !== 'katana') {
      this.currentClip = Math.max(0, this.currentClip - 1);
    }
  }

  public startReload(currentTime: number): boolean {
    if (this.def.id === 'katana') return false;
    if (this.isReloading) return false;
    if (this.currentClip >= this.def.magazineSize) return false;
    if (this.currentReserve <= 0) return false;

    this.isReloading = true;
    this.reloadStartTime = currentTime;
    return true;
  }

  public update(currentTime: number): boolean {
    if (this.isReloading) {
      if (currentTime - this.reloadStartTime >= this.def.reloadTime) {
        const needed = this.def.magazineSize - this.currentClip;
        const available = Math.min(needed, this.currentReserve);
        this.currentClip += available;
        this.currentReserve -= available;
        this.isReloading = false;
        return true; // Reload finished
      }
    }
    return false;
  }
}

// Procedural 3D Weapon Models (Composite THREE.Group with 3-8 distinct parts)
export function createWeaponMesh(id: WeaponId): THREE.Group {
  const group = new THREE.Group();
  group.name = `WeaponMesh_${id}`;

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.22,
    metalness: 0.85,
    envMapIntensity: 1.25,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(WEAPON_CONFIGS[id].color),
    roughness: 0.16,
    metalness: 0.68,
    envMapIntensity: 1.3,
  });

  if (id === 'rifle') {
    // Pulse Rifle: Receiver, barrel, magazine, stock, holo-sight
    // Receiver
    const recGeo = new THREE.BoxGeometry(0.2, 0.35, 1.1);
    const rec = new THREE.Mesh(recGeo, darkMat);
    group.add(rec);

    // Barrel
    const barrelGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.8, 12);
    const barrel = new THREE.Mesh(barrelGeo, accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.08, 0.9);
    group.add(barrel);

    // Muzzle brake
    const muzGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.15, 12);
    const muz = new THREE.Mesh(muzGeo, darkMat);
    muz.rotation.x = Math.PI / 2;
    muz.position.set(0, 0.08, 1.35);
    group.add(muz);

    // Curved Magazine
    const magGeo = new THREE.BoxGeometry(0.14, 0.5, 0.25);
    const mag = new THREE.Mesh(magGeo, accentMat);
    mag.position.set(0, -0.3, 0.2);
    mag.rotation.x = 0.2;
    group.add(mag);

    // Stock
    const stockGeo = new THREE.BoxGeometry(0.18, 0.3, 0.6);
    const stock = new THREE.Mesh(stockGeo, darkMat);
    stock.position.set(0, -0.05, -0.75);
    group.add(stock);

    // Holographic Sight
    const sightGeo = new THREE.BoxGeometry(0.16, 0.2, 0.25);
    const sightMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.85,
    });
    const sight = new THREE.Mesh(sightGeo, sightMat);
    sight.position.set(0, 0.28, 0.1);
    group.add(sight);
  } else if (id === 'shotgun') {
    // Heavy Shotgun: Thick dual tube, pump slide, heavy body
    const bodyGeo = new THREE.BoxGeometry(0.24, 0.4, 1.2);
    const body = new THREE.Mesh(bodyGeo, darkMat);
    group.add(body);

    // Dual Barrels
    const tubeGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.1, 16);
    const topTube = new THREE.Mesh(tubeGeo, accentMat);
    topTube.rotation.x = Math.PI / 2;
    topTube.position.set(0, 0.1, 1.05);
    group.add(topTube);

    const bottomTube = new THREE.Mesh(tubeGeo, darkMat);
    bottomTube.rotation.x = Math.PI / 2;
    bottomTube.position.set(0, -0.08, 0.95);
    group.add(bottomTube);

    // Pump Slide (Orange/Red grip)
    const pumpGeo = new THREE.BoxGeometry(0.28, 0.25, 0.45);
    const pump = new THREE.Mesh(pumpGeo, accentMat);
    pump.position.set(0, -0.08, 0.85);
    group.add(pump);

    // Heavy Stock
    const stockGeo = new THREE.BoxGeometry(0.2, 0.45, 0.7);
    const stock = new THREE.Mesh(stockGeo, darkMat);
    stock.position.set(0, -0.1, -0.85);
    group.add(stock);
  } else if (id === 'sniper') {
    // Bolt Sniper: Long slender barrel, large scope, bipod lug
    const recGeo = new THREE.BoxGeometry(0.2, 0.3, 1.4);
    const rec = new THREE.Mesh(recGeo, darkMat);
    group.add(rec);

    // Long Barrel
    const barrelGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.8, 16);
    const barrel = new THREE.Mesh(barrelGeo, accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 1.5);
    group.add(barrel);

    // High Magnification Scope
    const scopeTubeGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.9, 16);
    const scope = new THREE.Mesh(scopeTubeGeo, darkMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.32, 0.1);
    group.add(scope);

    // Scope Mounts
    const mountGeo = new THREE.BoxGeometry(0.1, 0.15, 0.08);
    const mount1 = new THREE.Mesh(mountGeo, darkMat);
    mount1.position.set(0, 0.2, -0.2);
    group.add(mount1);
    const mount2 = new THREE.Mesh(mountGeo, darkMat);
    mount2.position.set(0, 0.2, 0.3);
    group.add(mount2);

    // Scope Lens glowing purple
    const lensGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16);
    const lensMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.32, 0.55);
    group.add(lens);

    // Ergonomic Stock
    const stockGeo = new THREE.BoxGeometry(0.18, 0.36, 0.8);
    const stock = new THREE.Mesh(stockGeo, darkMat);
    stock.position.set(0, -0.06, -0.9);
    group.add(stock);
  } else if (id === 'rocket') {
    // Havoc Rocket Launcher: Huge bazooka tube, side sight, trigger grip
    const tubeGeo = new THREE.CylinderGeometry(0.22, 0.22, 2.2, 24);
    const tube = new THREE.Mesh(tubeGeo, accentMat);
    tube.rotation.x = Math.PI / 2;
    group.add(tube);

    // Exhaust cone at back
    const exhaustGeo = new THREE.CylinderGeometry(0.3, 0.22, 0.35, 24);
    const exhaust = new THREE.Mesh(exhaustGeo, darkMat);
    exhaust.rotation.x = -Math.PI / 2;
    exhaust.position.set(0, 0, -1.2);
    group.add(exhaust);

    // Front muzzle collar
    const collarGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.2, 24);
    const collar = new THREE.Mesh(collarGeo, darkMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0, 1.0);
    group.add(collar);

    // Loaded Warhead visible in front tip
    const rocketTipGeo = new THREE.ConeGeometry(0.18, 0.45, 16);
    const warheadMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      metalness: 0.7,
      roughness: 0.2,
    });
    const tip = new THREE.Mesh(rocketTipGeo, warheadMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0, 1.25);
    group.add(tip);

    // Handle Grip
    const gripGeo = new THREE.BoxGeometry(0.15, 0.4, 0.18);
    const grip = new THREE.Mesh(gripGeo, darkMat);
    grip.position.set(0, -0.35, 0.2);
    group.add(grip);
  } else if (id === 'katana') {
    // Cyber Katana: Curved glowing blade, guard (tsuba), wrapped handle
    // Glowing Blade
    const bladeGeo = new THREE.BoxGeometry(0.05, 0.12, 1.6);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.8,
      roughness: 0.1,
      metalness: 0.9,
    });
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(0, 0, 0.9);
    group.add(blade);

    // Blade Tip
    const tipGeo = new THREE.ConeGeometry(0.08, 0.25, 4);
    const tip = new THREE.Mesh(tipGeo, bladeMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0, 1.8);
    group.add(tip);

    // Guard (Tsuba)
    const tsubaGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16);
    const tsuba = new THREE.Mesh(tsubaGeo, darkMat);
    tsuba.rotation.x = Math.PI / 2;
    tsuba.position.set(0, 0, 0.08);
    group.add(tsuba);

    // Handle (Tsuka)
    const handleGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.55, 12);
    const handleMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.9,
    });
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0, -0.22);
    group.add(handle);
  } else if (id === 'staff') {
    // Arcane Starlight Staff: Ornate shaft, golden celestial rings, floating glowing crystal orb
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.2,
      metalness: 0.85,
    });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xd946ef,
      emissiveIntensity: 1.2,
      roughness: 0.1,
      metalness: 0.3,
    });

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 2.0, 12), darkMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.4);
    group.add(shaft);

    // Ornate golden collars
    const collar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12), goldMat);
    collar1.rotation.x = Math.PI / 2;
    collar1.position.set(0, 0, 1.25);
    group.add(collar1);

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), goldMat);
    pommel.position.set(0, 0, -0.62);
    group.add(pommel);

    // Intersecting celestial rings around tip
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 10, 24), goldMat);
    ring1.position.set(0, 0, 1.62);
    group.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 10, 24), goldMat);
    ring2.rotation.y = Math.PI / 2;
    ring2.position.set(0, 0, 1.62);
    group.add(ring2);

    // Floating Starlight Crystal Core
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), crystalMat);
    core.position.set(0, 0, 1.62);
    group.add(core);
  } else if (id === 'grimoire') {
    // Mythic Spell Grimoire: Open leather tome, glowing golden rune pages, floating mana diamond
    const coverMat = new THREE.MeshStandardMaterial({
      color: 0x4c1d95,
      roughness: 0.5,
      metalness: 0.35,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.25,
      metalness: 0.85,
    });
    const pageMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xa855f7,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const runeMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.3,
    });

    // Spine
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.72), goldMat);
    spine.position.set(0, -0.05, 0.5);
    group.add(spine);

    // Left & Right Open Book Covers
    const leftCover = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.7), coverMat);
    leftCover.position.set(-0.2, 0.02, 0.5);
    leftCover.rotation.z = -0.35;
    group.add(leftCover);

    const rightCover = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.7), coverMat);
    rightCover.position.set(0.2, 0.02, 0.5);
    rightCover.rotation.z = 0.35;
    group.add(rightCover);

    // Glowing Rune Pages
    const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.62), pageMat);
    leftPage.position.set(-0.18, 0.06, 0.5);
    leftPage.rotation.z = -0.35;
    group.add(leftPage);

    const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.62), pageMat);
    rightPage.position.set(0.18, 0.06, 0.5);
    rightPage.rotation.z = 0.35;
    group.add(rightPage);

    // Floating Mana Crystal above the pages
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), runeMat);
    crystal.position.set(0, 0.36, 0.55);
    group.add(crystal);
  } else if (id === 'antifriction') {
    // Zero-Friction Repulsor: Titanium chassis, twin magnetic torus coils, floating repulsor orb
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.75,
    });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.15,
      roughness: 0.1,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 1.15), titaniumMat);
    chassis.position.set(0, 0, 0.15);
    group.add(chassis);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.2), darkMat);
    grip.position.set(0, -0.3, -0.1);
    grip.rotation.x = -0.2;
    group.add(grip);

    // Anti-Friction Twin Magnetic Torus Coils
    const coil1 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 10, 24), cyanGlowMat);
    coil1.position.set(0, 0.04, 0.85);
    group.add(coil1);

    const coil2 = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 10, 24), darkMat);
    coil2.position.set(0, 0.04, 1.1);
    group.add(coil2);

    // Hovering Zero-Friction Shockwave Core
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), cyanGlowMat);
    orb.position.set(0, 0.04, 1.25);
    group.add(orb);
  } else if (id === 'artifact') {
    // Chrono-Artifact Raygun: Sci-fi artifact carbine with glowing emerald-cyan energy chamber & stabilizer fins
    const alloyMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.2,
      metalness: 0.9,
    });
    const energyMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.1,
      roughness: 0.1,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 1.25), alloyMat);
    body.position.set(0, 0, 0.25);
    group.add(body);

    // Floating Crystalline Power Cell
    const cell = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 1), energyMat);
    cell.scale.set(0.8, 0.8, 2.2);
    cell.position.set(0, 0.14, 0.45);
    group.add(cell);

    // Twin Artifact Emitter Prongs
    const prongTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.85), energyMat);
    prongTop.position.set(0, 0.12, 1.15);
    group.add(prongTop);

    const prongBot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.85), alloyMat);
    prongBot.position.set(0, -0.08, 1.15);
    group.add(prongBot);

    // Stabilizer Wings
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.55), accentMat);
    wingL.position.set(-0.18, 0.02, 0.6);
    wingL.rotation.z = 0.35;
    group.add(wingL);

    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.55), accentMat);
    wingR.position.set(0.18, 0.02, 0.6);
    wingR.rotation.z = -0.35;
    group.add(wingR);
  } else if (id === 'godweapon') {
    // Celestial Godslayer: Radiant gold-and-diamond divine cannon-blade with winged guard & halo
    const divineGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.95,
    });
    const sunCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.6,
      roughness: 0.05,
    });
    const aetherMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.35,
      roughness: 0.1,
    });

    // Golden Celestial Core Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 1.35), divineGoldMat);
    chassis.position.set(0, 0, 0.25);
    group.add(chassis);

    // Radiant Sun Blade Barrel Extension
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 1.35), sunCoreMat);
    blade.position.set(0, 0.06, 1.35);
    group.add(blade);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 4), sunCoreMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0.06, 2.22);
    group.add(tip);

    // Angelic Winged Crossguards
    const wingLeft = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.25), divineGoldMat);
    wingLeft.position.set(-0.34, 0.1, 0.8);
    wingLeft.rotation.z = 0.42;
    group.add(wingLeft);

    const wingRight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.25), divineGoldMat);
    wingRight.position.set(0.34, 0.1, 0.8);
    wingRight.rotation.z = -0.42;
    group.add(wingRight);

    // Spinning Celestial Halo Ring & Floating Aether Crystal
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 12, 28), sunCoreMat);
    halo.position.set(0, 0.08, 0.82);
    group.add(halo);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), aetherMat);
    gem.position.set(0, 0.28, 0.45);
    group.add(gem);
  }

  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
    }
  });

  // Position forward from socket
  group.position.set(0.15, 0, 0.5);
  return group;
}

// First-Person Articulated Tactical Arms & Gloves for FPS Viewmodel
export function createFirstPersonArms(skin?: {
  torsoColor?: string;
  leftArmColor?: string;
  rightArmColor?: string;
}): THREE.Group {
  const arms = new THREE.Group();
  arms.name = 'FirstPersonArms';

  const sleeveLMat = new THREE.MeshStandardMaterial({
    color: skin?.leftArmColor || skin?.torsoColor || '#1e293b',
    roughness: 0.55,
    metalness: 0.15,
  });
  const sleeveRMat = new THREE.MeshStandardMaterial({
    color: skin?.rightArmColor || skin?.torsoColor || '#1e293b',
    roughness: 0.55,
    metalness: 0.15,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.4,
  });
  const knuckleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.28,
    metalness: 0.75,
  });
  const holoMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Right Trigger Arm & Gloved Grip
  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, -0.34, -0.32);
  arms.add(rightArm);

  const sleeveR = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.36, 6, 12), sleeveRMat);
  sleeveR.rotation.x = Math.PI / 2 - 0.18;
  sleeveR.rotation.z = 0.2;
  sleeveR.position.set(0.08, -0.08, 0.14);
  rightArm.add(sleeveR);

  const wristBandR = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.08, 12), knuckleMat);
  wristBandR.rotation.x = Math.PI / 2 - 0.18;
  wristBandR.position.set(0.03, -0.02, -0.06);
  rightArm.add(wristBandR);

  const handR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.16), gloveMat);
  handR.position.set(0.0, 0.0, -0.18);
  rightArm.add(handR);

  const knuckleR = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.035, 0.06), knuckleMat);
  knuckleR.position.set(0.0, 0.05, -0.2);
  rightArm.add(knuckleR);

  // Left Support Forearm & Wrist Holo-Computer
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.24, -0.38, -0.44);
  arms.add(leftArm);

  const sleeveL = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.38, 6, 12), sleeveLMat);
  sleeveL.rotation.x = Math.PI / 2 - 0.15;
  sleeveL.rotation.z = -0.46;
  sleeveL.position.set(-0.18, -0.1, 0.18);
  leftArm.add(sleeveL);

  const cuffL = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.11, 12), knuckleMat);
  cuffL.rotation.x = Math.PI / 2 - 0.15;
  cuffL.rotation.z = -0.35;
  cuffL.position.set(-0.07, -0.04, 0.02);
  leftArm.add(cuffL);

  const screenL = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.05), holoMat);
  screenL.position.set(-0.05, 0.035, 0.02);
  screenL.rotation.x = -Math.PI / 2.6;
  screenL.rotation.z = -0.35;
  leftArm.add(screenL);

  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.095, 0.16), gloveMat);
  handL.position.set(0.24, 0.04, -0.22);
  handL.rotation.y = -0.45;
  leftArm.add(handL);

  return arms;
}

// 3D Starburst Muzzle Flash Mesh for FPS Barrel Firing Feedback
export function createMuzzleFlashMesh(): THREE.Mesh {
  const geo = new THREE.OctahedronGeometry(0.14, 0);
  geo.scale(1.2, 1.2, 2.2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  return mesh;
}

// First-Person Extended Roblox Slide Leg & Boot Peek (lower-left screen corner during FPS slide)
export function createFirstPersonSlideLeg(skin?: {
  legsColor?: string;
  bootsColor?: string;
  torsoColor?: string;
}): THREE.Group {
  const legGroup = new THREE.Group();
  legGroup.name = 'FirstPersonSlideLeg';

  const pantsMat = new THREE.MeshStandardMaterial({
    color: skin?.legsColor || skin?.torsoColor || '#0f172a',
    roughness: 0.72,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: skin?.bootsColor || '#18181b',
    roughness: 0.42,
    metalness: 0.35,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.3,
    metalness: 0.65,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.88,
    metalness: 0.1,
  });

  // Thigh extending forward along -Z
  const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.34, 6, 12), pantsMat);
  thigh.rotation.x = Math.PI / 2;
  thigh.position.set(0, 0, -0.2);
  legGroup.add(thigh);

  // Armored knee pad
  const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.16, 0.12), padMat);
  kneePad.position.set(0, 0.03, -0.4);
  legGroup.add(kneePad);

  // Shin slightly angled up toward boot kick
  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 6, 12), pantsMat);
  shin.rotation.x = Math.PI / 2 - 0.14;
  shin.position.set(0, 0.035, -0.58);
  legGroup.add(shin);

  // Tactical combat boot + sole kicking forward
  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.28), bootMat);
  boot.position.set(0, 0.1, -0.8);
  boot.rotation.x = 0.22;
  legGroup.add(boot);

  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.32), soleMat);
  sole.position.set(0, 0.07, -0.92);
  sole.rotation.x = 0.22 - Math.PI / 2 + 0.18;
  legGroup.add(sole);

  legGroup.visible = false;
  return legGroup;
}

