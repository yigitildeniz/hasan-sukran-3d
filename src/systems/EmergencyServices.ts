import * as THREE from 'three';
import { CharacterModel, type CharacterLook } from '../entities/Character';
import { createTurkishPoliceCruiser } from '../entities/VehicleModels';
import { nameTagTexture, signTexture } from '../world/textures';
import type { CollisionWorld } from './Collision';
import type { WeatherKind } from './WeatherSystem';

export interface EmergencySpots {
  policeOfficer: THREE.Vector3;
  policeCar: THREE.Vector3;
  firefighter: THREE.Vector3;
  fireTruck: THREE.Vector3;
  hydrant: THREE.Vector3;
}

const POLICE_LOOK: CharacterLook = {
  skin: '#dfb18d',
  hair: '#1e1b18',
  hairStyle: 'cap',
  capColor: '#152a52',
  top: '#173261',
  topStyle: 'vest',
  shirt: '#dbeafe',
  accent: '#38bdf8',
  bottom: '#132038',
  shoes: '#111317',
  mustache: '#1e1b18',
  scale: 1.0,
  build: 'athletic',
  expression: 'serious',
  accessory: 'radio',
};

const FIREFIGHTER_LOOK: CharacterLook = {
  skin: '#e2b592',
  hair: '#2a221d',
  hairStyle: 'cap',
  capColor: '#d92626',
  top: '#b91c1c',
  topStyle: 'vest',
  shirt: '#fef2f2',
  accent: '#facc15',
  bottom: '#1f2937',
  shoes: '#141414',
  scale: 1.02,
  build: 'stocky',
  expression: 'warm',
  accessory: 'radio',
};

const POLICE_LINES: Record<WeatherKind, string[]> = {
  sunny: [
    'Atakent kavşağında trafik düzenli! Yaya geçidinde yeşil ışığı bekleyin çocuklar.',
    'Okul önü güvenliği bizden sorulur. Araç sürerken hız sınırına dikkat!',
    'Şüpheli bir durum görürsen hemen 112 Acil’i aramayı unutma.',
  ],
  cloudy: [
    'Hava kapandı, görüş mesafesi düşebilir; yaya geçitlerinde daha dikkatli olun!',
    'Atakent Caddesi’nde devriyedeyiz, okul çevresi tamamen güvende.',
  ],
  rainy: [
    'Yağmurlu havada fren mesafesi uzar! Araçla giderken ani fren yapma evladım.',
    'Kaygan zeminde yaya geçidinden geçerken iki yöne de iyice bak!',
  ],
};

const FIRE_LINES = [
  'İtfaiye 112 her an göreve hazır! Atakent Parkı ve okul çevresindeki yangın musluklarını kontrol ediyoruz.',
  'Okul içindeki acil çıkışları ve yangın söndürme tüplerinin yerini bilmek çok önemlidir!',
  'Kettle ve elektrikli aletleri kullandıktan sonra mutlaka güvenli bırakın gençler!',
];

/**
 * Neighborhood Police & Fire Brigade units:
 * - Police patrol car (blue/red alternating flashing lightbar, POLİS livery) + Police Officer Serkan
 * - Fire truck (red/white livery, roof extension ladder, equipment panels, flashing red/amber beacons)
 *   + Firefighter Kaan + Atakent Park red fire hydrant
 * - Distance-culled updates & official vehicle lock distinction.
 */
export class EmergencyServices {
  readonly root = new THREE.Group();
  readonly spots: EmergencySpots;

  private policeModel: CharacterModel;
  private policeTag: THREE.Sprite;
  private policeCarGroup = new THREE.Group();
  private policeCarPos = new THREE.Vector3();
  private policeCarHome = new THREE.Vector3();
  private policeCarWheels: THREE.Object3D[] = [];
  private policeFrontPivots: THREE.Object3D[] = [];
  private policeBrakeLights: THREE.MeshStandardMaterial[] = [];
  private policeRoofLight: THREE.PointLight | null = null;
  private policeGroundGlowMat: THREE.MeshBasicMaterial | null = null;
  private policeSpeed = 0;
  private fireModel: CharacterModel;
  private fireTag: THREE.Sprite;

  // Periodic 112 Acil Ambulans & Paramedik Selin visiting the school gate!
  private ambGroup = new THREE.Group();
  private ambWheels: THREE.Object3D[] = [];
  private ambPos = new THREE.Vector3(64, 0, 29.8);
  private ambPhase: 'idle' | 'arriving' | 'parked' | 'leaving' = 'idle';
  private ambTimer = 42; // first school visit ~42s after start, then every ~155s
  private ambSirenAccum = 0;
  private paramedicModel: CharacterModel;
  private paramedicTag: THREE.Sprite;
  private paramedicPos = new THREE.Vector3(-4.2, 0, 27.6);
  private ambBlueMat: THREE.MeshStandardMaterial;
  private ambRedMat: THREE.MeshStandardMaterial;

  private policeBlueMat: THREE.MeshStandardMaterial;
  private policeRedMat: THREE.MeshStandardMaterial;
  private fireRedMat: THREE.MeshStandardMaterial;
  private fireAmberMat: THREE.MeshStandardMaterial;

  private flashTimer = 0;
  private policeLineIdx = 0;
  private fireLineIdx = 0;
  private chaseTimer = 0;
  private sirenAccum = 0;
  private arrestTimer = 0;
  private escapeTimer = 0;

  constructor(scene: THREE.Scene, collision: CollisionWorld) {
    this.spots = {
      policeCar: new THREE.Vector3(41.8, 0, 42.6),
      policeOfficer: new THREE.Vector3(38.8, 0, 42.4),
      fireTruck: new THREE.Vector3(62.2, 0, 46.8),
      firefighter: new THREE.Vector3(64.8, 0, 46.8),
      hydrant: new THREE.Vector3(69.5, 0, 52.5),
    };

    this.policeBlueMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', emissive: '#3b82f6', emissiveIntensity: 2.4 });
    this.policeRedMat = new THREE.MeshStandardMaterial({ color: '#991b1b', emissive: '#ef4444', emissiveIntensity: 0.2 });
    this.fireRedMat = new THREE.MeshStandardMaterial({ color: '#991b1b', emissive: '#ef4444', emissiveIntensity: 2.4 });
    this.fireAmberMat = new THREE.MeshStandardMaterial({ color: '#b45309', emissive: '#f59e0b', emissiveIntensity: 0.2 });
    this.ambBlueMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', emissive: '#3b82f6', emissiveIntensity: 2.2 });
    this.ambRedMat = new THREE.MeshStandardMaterial({ color: '#991b1b', emissive: '#ef4444', emissiveIntensity: 0.2 });

    this.policeCarHome.copy(this.spots.policeCar);
    this.policeCarPos.copy(this.spots.policeCar);
    this.buildPoliceCar(this.spots.policeCar, collision);
    this.buildFireTruck(this.spots.fireTruck, collision);
    this.buildFireHydrant(this.spots.hydrant, collision);
    this.buildAmbulance();

    // Paramedik Selin (steps out when 112 Ambulance parks at the school gate)
    this.paramedicModel = new CharacterModel({
      skin: '#ecc5a7',
      hair: '#3a2216',
      hairStyle: 'ponytail',
      top: '#0284c7',
      topStyle: 'vest',
      shirt: '#ffffff',
      accent: '#ef4444',
      bottom: '#1e293b',
      shoes: '#f8fafc',
      scale: 0.96,
      build: 'regular',
      expression: 'warm',
      accessory: 'radio',
    });
    this.paramedicModel.root.position.copy(this.paramedicPos);
    this.paramedicModel.root.visible = false;
    this.paramedicTag = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: nameTagTexture('112 Paramedik Selin', 'Acil Sağlık • [E]', '#ef4444'),
        transparent: true,
        depthTest: false,
      }),
    );
    this.paramedicTag.scale.set(1.72, 0.42, 1);
    this.paramedicTag.position.set(0, 2.12, 0);
    this.paramedicModel.root.add(this.paramedicTag);
    this.root.add(this.paramedicModel.root);

    // Police Officer Serkan
    this.policeModel = new CharacterModel(POLICE_LOOK);
    this.policeModel.root.position.copy(this.spots.policeOfficer);
    this.policeModel.root.rotation.y = Math.PI;
    this.policeTag = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: nameTagTexture('Polis Memuru Serkan', 'Trafik & Güvenlik • [E]', '#3b82f6'),
        transparent: true,
        depthTest: false,
      }),
    );
    this.policeTag.scale.set(1.7, 0.4, 1);
    this.policeTag.position.set(0, 2.15, 0);
    this.policeModel.root.add(this.policeTag);
    this.root.add(this.policeModel.root);

    // Firefighter Kaan
    this.fireModel = new CharacterModel(FIREFIGHTER_LOOK);
    this.fireModel.root.position.copy(this.spots.firefighter);
    this.fireModel.root.rotation.y = -Math.PI / 2;
    this.fireTag = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: nameTagTexture('İtfaiye Eri Kaan', 'İtfaiye 112 • [E]', '#ef4444'),
        transparent: true,
        depthTest: false,
      }),
    );
    this.fireTag.scale.set(1.65, 0.4, 1);
    this.fireTag.position.set(0, 2.15, 0);
    this.fireModel.root.add(this.fireTag);
    this.root.add(this.fireModel.root);

    scene.add(this.root);
  }

  private buildPoliceCar(p: THREE.Vector3, _collision: CollisionWorld): void {
    const g = this.policeCarGroup;
    g.position.copy(p);
    g.rotation.y = -Math.PI / 2; // facing east along Atakent Caddesi

    const built = createTurkishPoliceCruiser(this.policeBlueMat, this.policeRedMat);
    this.policeCarWheels = built.wheels;
    this.policeFrontPivots = built.frontPivots;
    this.policeBrakeLights = built.brakeLights;
    this.policeRoofLight = built.roofLight;
    this.policeGroundGlowMat = built.groundGlowMat;
    g.add(built.root);
    this.root.add(g);
  }

  private buildFireTruck(p: THREE.Vector3, collision: CollisionWorld): void {
    const g = new THREE.Group();
    g.position.copy(p);
    g.rotation.y = Math.PI; // facing south along park side

    const red = new THREE.MeshStandardMaterial({ color: '#c81e1e', roughness: 0.32, metalness: 0.28 });
    const white = new THREE.MeshStandardMaterial({ color: '#f3f4f6', roughness: 0.4 });
    const metal = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.72 });
    const glass = new THREE.MeshStandardMaterial({ color: '#263847', roughness: 0.12, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: '#1b1e23', roughness: 0.8 });

    // Cab + rear equipment body
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.25, 2.2), red);
    cab.position.set(0, 1.48, -2.0);
    cab.castShadow = true;
    const wind = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.78, 0.1), glass);
    wind.position.set(0, 1.92, -3.11);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.36, 0.26), white);
    bumper.position.set(0, 0.56, -3.14);

    const rear = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.35, 4.4), red);
    rear.position.set(0, 1.54, 1.35);
    rear.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.26, 6.55), white);
    stripe.position.set(0, 1.15, 0.2);

    // Metallic side equipment shutter panels
    for (const sx of [-1.19, 1.19]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.25, 3.6), metal);
      panel.position.set(sx, 1.58, 1.4);
      g.add(panel);
    }

    // Side İTFAİYE 112 signage
    const fireSignMat = new THREE.MeshStandardMaterial({
      map: signTexture(['İTFAİYE 112'], { w: 360, h: 80, bg: '#b91c1c', fg: '#ffffff', border: '#facc15' }),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const fLeft = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), fireSignMat);
    fLeft.position.set(-1.22, 2.38, 1.35);
    fLeft.rotation.y = -Math.PI / 2;
    const fRight = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), fireSignMat);
    fRight.position.set(1.22, 2.38, 1.35);
    fRight.rotation.y = Math.PI / 2;

    // Roof extension ladder (merdiven) with rungs
    for (const lx of [-0.34, 0.34]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 5.2), metal);
      rail.position.set(lx, 2.86, 0.9);
      g.add(rail);
    }
    const rungGeo = new THREE.BoxGeometry(0.68, 0.06, 0.06);
    for (let i = 0; i < 11; i++) {
      const rung = new THREE.Mesh(rungGeo, metal);
      rung.position.set(0, 2.86, -1.4 + i * 0.46);
      g.add(rung);
    }

    // Flashing red/amber cab beacons
    const rBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.24, 10), this.fireRedMat);
    rBeacon.position.set(-0.72, 2.74, -2.55);
    const aBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.24, 10), this.fireAmberMat);
    aBeacon.position.set(0.72, 2.74, -2.55);

    const wGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.28, 12).rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-1.16, -2.1], [1.16, -2.1], [-1.16, 1.9], [1.16, 1.9]]) {
      const w = new THREE.Mesh(wGeo, dark);
      w.position.set(wx, 0.45, wz);
      g.add(w);
    }

    g.add(cab, wind, bumper, rear, stripe, fLeft, fRight, rBeacon, aBeacon);
    this.root.add(g);
    collision.addBox(p.x - 1.3, p.x + 1.3, 0, 3.0, p.z - 3.6, p.z + 3.4, { tag: 'fire-truck' });
  }

  private buildFireHydrant(p: THREE.Vector3, collision: CollisionWorld): void {
    const red = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45, metalness: 0.3 });
    const capMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35, metalness: 0.7 });
    const g = new THREE.Group();
    g.position.copy(p);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.78, 10), red);
    body.position.y = 0.39;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 6), red);
    dome.position.y = 0.8;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 8).rotateZ(Math.PI / 2), capMat);
    nozzle.position.y = 0.56;
    g.add(body, dome, nozzle);
    this.root.add(g);
    collision.addBox(p.x - 0.22, p.x + 0.22, 0, 0.95, p.z - 0.22, p.z + 0.22, { tag: 'hydrant' });
  }

  /** Returns official locked vehicle info if player tries to board the Police Car or Fire Truck. */
  getOfficialVehicleNear(playerPos: THREE.Vector3): { name: string; reason: string } | null {
    if (Math.hypot(playerPos.x - this.spots.policeCar.x, playerPos.z - this.spots.policeCar.z) <= 3.6) {
      return {
        name: 'Polis Aracı (155)',
        reason: 'Resmî polis görev aracına binilemez — Polis Memuru Serkan ile [E] tuşuyla konuşabilirsin.',
      };
    }
    if (Math.hypot(playerPos.x - this.spots.fireTruck.x, playerPos.z - this.spots.fireTruck.z) <= 4.3) {
      return {
        name: 'İtfaiye Aracı (112)',
        reason: 'Resmî itfaiye aracına binilemez — İtfaiye Eri Kaan ile [E] tuşuyla konuşabilirsin.',
      };
    }
    return null;
  }

  getPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    if (Math.hypot(playerPos.x - this.spots.policeOfficer.x, playerPos.z - this.spots.policeOfficer.z) <= 3.0) {
      return 'Polis Memuru Serkan ile konuş';
    }
    if (Math.hypot(playerPos.x - this.spots.firefighter.x, playerPos.z - this.spots.firefighter.z) <= 3.0) {
      return 'İtfaiye Eri Kaan ile konuş';
    }
    return null;
  }

  tryInteract(playerPos: THREE.Vector3, inVehicle: boolean, weather: WeatherKind): { speaker: string; line: string } | null {
    if (inVehicle) return null;
    if (Math.hypot(playerPos.x - this.spots.policeOfficer.x, playerPos.z - this.spots.policeOfficer.z) <= 3.0) {
      const pool = POLICE_LINES[weather];
      const line = pool[this.policeLineIdx % pool.length];
      this.policeLineIdx += 1;
      return { speaker: 'Polis Memuru Serkan (155)', line };
    }
    if (Math.hypot(playerPos.x - this.spots.firefighter.x, playerPos.z - this.spots.firefighter.z) <= 3.0) {
      const line = FIRE_LINES[this.fireLineIdx % FIRE_LINES.length];
      this.fireLineIdx += 1;
      return { speaker: 'İtfaiye Eri Kaan (112)', line };
    }
    return null;
  }

  /** Proximity lookup for Gemini AI chat with Police Officer Serkan and Firefighter Kaan. */
  getNearestChatNpc(
    playerPos: THREE.Vector3,
    maxDist = 3.6,
  ): { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null {
    const candidates: Array<{ id: string; name: string; color: string; pos: THREE.Vector3 }> = [
      { id: 'police_serkan', name: 'Polis Memuru Serkan', color: '#3b82f6', pos: this.spots.policeOfficer },
      { id: 'firefighter_kaan', name: 'İtfaiyeci Kaan', color: '#ef4444', pos: this.spots.firefighter },
    ];
    let best: { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null = null;
    for (const c of candidates) {
      if (Math.abs(playerPos.y - c.pos.y) > 1.6) continue;
      const d = Math.hypot(playerPos.x - c.pos.x, playerPos.z - c.pos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = { id: c.id, name: c.name, color: c.color, dist: d, getPos: () => c.pos };
      }
    }
    return best;
  }

  /** Triggers a lively siren chase when the player steals a car or commits an infraction! */
  startCarTheftChase(): void {
    this.chaseTimer = Math.max(this.chaseTimer, 22);
    this.sirenAccum = 0;
    this.escapeTimer = 0;
  }

  stopChase(): void {
    this.chaseTimer = 0;
    this.arrestTimer = 0;
    this.escapeTimer = 0;
  }

  resetAfterArrest(): void {
    this.chaseTimer = 0;
    this.arrestTimer = 0;
    this.escapeTimer = 0;
    this.policeSpeed = 0;
    this.policeCarPos.copy(this.policeCarHome);
    this.policeCarGroup.position.copy(this.policeCarHome);
    this.policeCarGroup.rotation.y = -Math.PI / 2;
  }

  get isChasing(): boolean {
    return this.chaseTimer > 0;
  }

  get policeCarPosition(): THREE.Vector3 {
    return this.policeCarPos;
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    wantedStars = 0,
    onSirenPulse?: () => void,
  ): { busted: boolean; escaped: boolean } {
    const dPol = Math.hypot(playerPos.x - this.spots.policeOfficer.x, playerPos.z - this.spots.policeOfficer.z);
    const dFire = Math.hypot(playerPos.x - this.spots.firefighter.x, playerPos.z - this.spots.firefighter.z);
    const dCar = Math.hypot(playerPos.x - this.policeCarPos.x, playerPos.z - this.policeCarPos.z);

    // Keep chase active whenever player has wanted stars; visible from afar (250u)
    const activeChase = wantedStars > 0 || this.chaseTimer > 0;
    const cullDist = 250;
    this.root.visible = activeChase || Math.min(dPol, dFire, dCar) < cullDist;
    if (!this.root.visible) return { busted: false, escaped: false };

    let busted = false;
    let escaped = false;
    let braking = false;

    // Police car pursuit, arrest & escape AI
    if (activeChase) {
      if (this.chaseTimer > 0) this.chaseTimer = Math.max(0, this.chaseTimer - dt);
      this.sirenAccum -= dt;
      if (this.sirenAccum <= 0) {
        this.sirenAccum = 1.15;
        onSirenPulse?.();
      }

      const dx = playerPos.x - this.policeCarPos.x;
      const dz = playerPos.z - this.policeCarPos.z;
      const dist = Math.hypot(dx, dz);

      // Smooth pursuit down to 3.4m arrest range
      const targetSpd = dist > 3.6 ? Math.min(15.5, 8.2 + dist * 0.24) : 0;
      braking = targetSpd < this.policeSpeed - 0.5 || targetSpd === 0;
      const accelRate = braking ? 7.5 : 4.2;
      this.policeSpeed += (targetSpd - this.policeSpeed) * Math.min(1, dt * accelRate);

      if (dist > 0.2 && this.policeSpeed > 0.05) {
        const step = Math.min(Math.max(0, dist - 3.2), this.policeSpeed * dt);
        this.policeCarPos.x += (dx / dist) * step;
        this.policeCarPos.z += (dz / dist) * step;
        const targetYaw = Math.atan2(-dx, -dz);
        const diff = THREE.MathUtils.euclideanModulo(targetYaw - this.policeCarGroup.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        this.policeCarGroup.rotation.y += diff * Math.min(1, dt * 5.2);
        const steerVis = THREE.MathUtils.clamp(diff * 0.65, -0.45, 0.45);
        for (const fp of this.policeFrontPivots) fp.rotation.y = steerVis;
        this.policeCarGroup.rotation.z = THREE.MathUtils.lerp(this.policeCarGroup.rotation.z, steerVis * 0.08, Math.min(1, dt * 8));
        this.policeCarGroup.position.copy(this.policeCarPos);
      }

      // Arrest check: within 5.0m of police car or Officer Serkan for 2.0s => YAKALANDIN!
      const nearestPol = Math.min(dist, dPol);
      if (wantedStars > 0 && nearestPol <= 5.0 && Math.abs(playerPos.y) < 1.8) {
        this.arrestTimer += dt;
        this.escapeTimer = 0;
        if (this.arrestTimer >= 2.0) {
          busted = true;
          this.arrestTimer = 0;
        }
      } else {
        this.arrestTimer = Math.max(0, this.arrestTimer - dt * 1.4);
      }

      // Escape check ("Gözden Kayboldun"): stay > 34m away from police for 11s
      if (wantedStars > 0 && nearestPol > 34) {
        this.escapeTimer += dt;
        if (this.escapeTimer >= 11.0) {
          escaped = true;
          this.escapeTimer = 0;
          this.chaseTimer = 0;
        }
      } else if (nearestPol <= 28) {
        this.escapeTimer = Math.max(0, this.escapeTimer - dt * 2.0);
      }
    } else {
      this.arrestTimer = 0;
      this.escapeTimer = 0;
      // Gently return police car to Atakent intersection patrol spot when chase ends
      const dx = this.policeCarHome.x - this.policeCarPos.x;
      const dz = this.policeCarHome.z - this.policeCarPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.4) {
        this.policeSpeed = 8.0;
        const step = Math.min(dist, this.policeSpeed * dt);
        this.policeCarPos.x += (dx / dist) * step;
        this.policeCarPos.z += (dz / dist) * step;
        const targetYaw = Math.atan2(-dx, -dz);
        const diff = THREE.MathUtils.euclideanModulo(targetYaw - this.policeCarGroup.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        this.policeCarGroup.rotation.y += diff * Math.min(1, dt * 5.5);
        this.policeCarGroup.position.copy(this.policeCarPos);
      } else {
        this.policeSpeed = 0;
        braking = false;
        this.policeCarGroup.rotation.y = -Math.PI / 2;
        this.policeCarGroup.rotation.z = 0;
        for (const fp of this.policeFrontPivots) fp.rotation.y = 0;
      }
    }

    // Spin 4 realistic alloy wheels & update reactive red brake lights
    if (this.policeSpeed > 0.08) {
      const spin = (this.policeSpeed * dt) / 0.33;
      for (const w of this.policeCarWheels) w.rotation.x -= spin;
    }
    const blGlow = braking ? 3.2 : activeChase ? 0.85 : 0.22;
    for (const bl of this.policeBrakeLights) bl.emissiveIntensity = blGlow;

    // Alternating red/blue police lightbar + ground reflection glow
    this.flashTimer += dt * (activeChase ? 9.5 : 3.5);
    const blueOn = Math.floor(this.flashTimer) % 2 === 0;
    this.policeBlueMat.emissiveIntensity = activeChase ? (blueOn ? 3.2 : 0.15) : (blueOn ? 1.4 : 0.1);
    this.policeRedMat.emissiveIntensity = activeChase ? (blueOn ? 0.15 : 3.2) : (blueOn ? 0.1 : 1.4);
    if (this.policeRoofLight) {
      this.policeRoofLight.intensity = activeChase ? 11 : 0;
      this.policeRoofLight.color.setHex(blueOn ? 0x3b82f6 : 0xef4444);
    }
    if (this.policeGroundGlowMat) {
      this.policeGroundGlowMat.opacity = activeChase ? 0.24 : 0;
      this.policeGroundGlowMat.color.setHex(blueOn ? 0x3b82f6 : 0xef4444);
    }

    const fireOn = Math.floor(this.flashTimer * 0.7) % 2 === 0;
    this.fireRedMat.emissiveIntensity = fireOn ? 2.6 : 0.2;
    this.fireAmberMat.emissiveIntensity = fireOn ? 0.2 : 2.4;

    this.policeTag.visible = dPol < 5.5;
    this.fireTag.visible = dFire < 5.5;
    if (dPol < 25) this.policeModel.update(dt, 0, { wave: dPol < 5.0 && dPol > 1.8 });
    if (dFire < 25) this.fireModel.update(dt, 0, { wave: dFire < 5.0 && dFire > 1.8 });

    // Periodic 112 Acil Ambulans school visit loop
    this.updateAmbulance(dt, playerPos, onSirenPulse);

    return { busted, escaped };
  }

  /** Trigger an immediate 112 Ambulance school visit (console / Mod Menu helper). */
  triggerAmbulanceVisit(): void {
    this.ambPhase = 'arriving';
    this.ambPos.set(58, 0, 29.8);
    this.ambGroup.position.copy(this.ambPos);
    this.ambGroup.visible = true;
    this.paramedicModel.root.visible = false;
  }

  private buildAmbulance(): void {
    const g = this.ambGroup;
    const white = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.12 });
    const red = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
    const glass = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.15, metalness: 0.55 });
    const rim = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.28, metalness: 0.72 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.92, 2.15), white);
    body.position.set(0, 1.38, 0);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.96, 2.08), white);
    hood.position.set(-2.95, 0.96, 0);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 1.86), glass);
    wind.position.set(-2.54, 1.72, 0);
    wind.rotation.z = -0.22;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.24, 0.24, 2.18), red);
    stripe.position.set(0, 1.15, 0);
    g.add(body, hood, wind, stripe);

    const sideTex = signTexture(['112 ACİL • AMBULANS', 'T.C. SAĞLIK BAKANLIĞI'], {
      w: 640,
      h: 136,
      bg: '#ffffff',
      fg: '#dc2626',
      border: '#dc2626',
    });
    const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.45 });
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 0.72), sideMat);
      panel.position.set(0.15, 1.72, s * 1.085);
      if (s < 0) panel.rotation.y = Math.PI;
      g.add(panel);
    }

    // Flashing roof lightbar (emissive — zero PointLights!)
    const barB = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.52), this.ambBlueMat);
    barB.position.set(-1.6, 2.42, -0.35);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.52), this.ambRedMat);
    barR.position.set(-1.6, 2.42, 0.35);
    g.add(barB, barR);

    const wGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12);
    wGeo.rotateX(Math.PI / 2);
    const hGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.28, 8);
    hGeo.rotateX(Math.PI / 2);
    for (const wx of [-2.15, 1.55]) {
      for (const wz of [-1.02, 1.02]) {
        const wg = new THREE.Group();
        wg.position.set(wx, 0.38, wz);
        wg.add(new THREE.Mesh(wGeo, dark), new THREE.Mesh(hGeo, rim));
        this.ambWheels.push(wg);
        g.add(wg);
      }
    }

    g.position.copy(this.ambPos);
    g.visible = false;
    this.root.add(g);
  }

  private updateAmbulance(dt: number, playerPos: THREE.Vector3, onSiren?: () => void): void {
    const ambOn = Math.floor(this.flashTimer * 1.35) % 2 === 0;
    this.ambBlueMat.emissiveIntensity = ambOn ? 3.0 : 0.15;
    this.ambRedMat.emissiveIntensity = ambOn ? 0.15 : 3.0;

    if (this.ambPhase === 'idle') {
      this.ambTimer -= dt;
      if (this.ambTimer <= 0) {
        this.triggerAmbulanceVisit();
      }
      return;
    }

    if (this.ambPhase === 'arriving') {
      const spd = 9.2;
      this.ambPos.x -= spd * dt;
      for (const w of this.ambWheels) w.rotation.z += (spd * dt) / 0.38;
      this.ambGroup.position.copy(this.ambPos);
      this.ambSirenAccum += dt;
      if (this.ambSirenAccum >= 3.2 && Math.hypot(playerPos.x - this.ambPos.x, playerPos.z - this.ambPos.z) < 55) {
        this.ambSirenAccum = 0;
        onSiren?.();
      }
      if (this.ambPos.x <= -4.5) {
        this.ambPos.x = -4.5;
        this.ambGroup.position.copy(this.ambPos);
        this.ambPhase = 'parked';
        this.ambTimer = 26;
        this.paramedicPos.set(-4.2, 0, 27.6);
        this.paramedicModel.root.position.copy(this.paramedicPos);
        this.paramedicModel.root.visible = true;
      }
    } else if (this.ambPhase === 'parked') {
      this.ambTimer -= dt;
      const dPara = Math.hypot(playerPos.x - this.paramedicPos.x, playerPos.z - this.paramedicPos.z);
      this.paramedicTag.visible = dPara < 6.0;
      if (dPara < 25) {
        this.paramedicModel.update(dt, 0, { wave: dPara < 6.0 && dPara > 1.8 });
      }
      if (this.ambTimer <= 0) {
        this.paramedicModel.root.visible = false;
        this.ambPhase = 'leaving';
      }
    } else if (this.ambPhase === 'leaving') {
      const spd = 10.5;
      this.ambPos.x -= spd * dt;
      for (const w of this.ambWheels) w.rotation.z += (spd * dt) / 0.38;
      this.ambGroup.position.copy(this.ambPos);
      if (this.ambPos.x <= -62) {
        this.ambGroup.visible = false;
        this.ambPhase = 'idle';
        this.ambTimer = 155;
      }
    }
  }

  /** Check if player is near Paramedik Selin while 112 Ambulance is parked at school gate. */
  isNearParamedic(playerPos: THREE.Vector3): boolean {
    return (
      this.ambPhase === 'parked' &&
      Math.abs(playerPos.y) < 1.5 &&
      Math.hypot(playerPos.x - this.paramedicPos.x, playerPos.z - this.paramedicPos.z) <= 3.2
    );
  }
}
