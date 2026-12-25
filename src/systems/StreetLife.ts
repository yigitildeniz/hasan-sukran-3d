import * as THREE from 'three';
import { CharacterModel, type CharacterLook } from '../entities/Character';
import { createRealisticCar, createRealisticMoto } from '../entities/VehicleModels';
import { CONFIG } from '../game/config';
import { nameTagTexture } from '../world/textures';
import type { CollisionWorld } from './Collision';

type LightColor = 'green' | 'yellow' | 'red';
type TrafficKind = 'car' | 'moto';
type Axis = 'x' | 'z';

interface TrafficAgent {
  kind: TrafficKind;
  label: string;
  color: string;
  pos: THREE.Vector3;
  heading: number;
  waypoints?: THREE.Vector2[]; // closed 2D city loop with smooth cornering!
  wpIdx?: number;
  axis: Axis;
  dir: 1 | -1;
  laneCoord: number; // z when axis='x', x when axis='z'
  posAlong: number; // x when axis='x', z when axis='z'
  minAlong: number;
  maxAlong: number;
  baseSpeed: number;
  speed: number;
  steerVis: number;
  root: THREE.Group;
  wheels: THREE.Object3D[];
  frontPivots: THREE.Object3D[];
  handleBar: THREE.Object3D | null;
  brakeLights: THREE.MeshStandardMaterial[];
}

interface StreetPedestrian {
  name: string;
  role: string;
  line: string;
  model: CharacterModel;
  tag: THREE.Sprite;
  pos: THREE.Vector3;
  heading: number;
  waypoints: THREE.Vector3[];
  wpIdx: number;
  speed: number;
  crossAxis?: 'ew_road' | 'ns_road'; // waits for pedestrian green before stepping onto asphalt
  waitTimer: number;
  ragdollTimer: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  spinX: number;
  spinZ: number;
}

const PED_HIT_SHOUTS = [
  'Dikkat et!',
  'Nereye gidiyorsun!',
  'Ah, çarptı!',
  'Önüne baksana kardeşim!',
  'Yavaş gel biraz, az kalsın uçuyordum!',
];

export interface LockedVehicleSpot {
  pos: THREE.Vector3;
  name: string;
  reason: string;
}

const CYCLE_EW_GREEN = 11.0;
const CYCLE_EW_YELLOW = 2.4;
const CYCLE_NS_GREEN = 11.0;
const CYCLE_NS_YELLOW = 2.4;
const TOTAL_CYCLE = CYCLE_EW_GREEN + CYCLE_EW_YELLOW + CYCLE_NS_GREEN + CYCLE_NS_YELLOW;

// Stop-line coordinates along each road axis where traffic must wait on red/yellow
const EW_STOPS_POS = [-68.0, -14.0, 42.0]; // heading +X
const EW_STOPS_NEG = [64.0, -2.0, -46.0]; // heading -X
const NS_STOPS_POS = [24.0]; // heading +Z
const NS_STOPS_NEG = [46.0]; // heading -Z

/**
 * Manages living Atakent / Etimesgut street life with strict FPS optimizations:
 * - Functional 3-aspect traffic lights (red / yellow / green) at the school crosswalk & intersections
 * - Delta-driven flowing cars & motorcycles obeying lanes, red lights & obstacle yields
 * - Clear distinction between drivable vehicles and non-drivable (locked parked / moving traffic) vehicles
 * - Distance-culled neighborhood street NPCs walking sidewalks, waiting at crosswalks & greeting player
 */
export class StreetLifeSystem {
  readonly root = new THREE.Group();

  private cycleTime = 0;
  private ewLight: LightColor = 'green';
  private nsLight: LightColor = 'red';

  // Shared emissive bulb materials so all traffic lights update in O(1)
  private ewMats: Record<LightColor, THREE.MeshStandardMaterial>;
  private nsMats: Record<LightColor, THREE.MeshStandardMaterial>;
  private pedEwMats: { red: THREE.MeshStandardMaterial; green: THREE.MeshStandardMaterial };

  private traffic: TrafficAgent[] = [];
  private pedestrians: StreetPedestrian[] = [];
  private lockedSpots: LockedVehicleSpot[] = [];

  constructor(scene: THREE.Scene, collision: CollisionWorld) {
    this.ewMats = {
      red: new THREE.MeshStandardMaterial({ color: '#3b1115', emissive: '#ff2438', emissiveIntensity: 0 }),
      yellow: new THREE.MeshStandardMaterial({ color: '#3b3011', emissive: '#ffbf24', emissiveIntensity: 0 }),
      green: new THREE.MeshStandardMaterial({ color: '#103822', emissive: '#22e577', emissiveIntensity: 2.2 }),
    };
    this.nsMats = {
      red: new THREE.MeshStandardMaterial({ color: '#3b1115', emissive: '#ff2438', emissiveIntensity: 2.2 }),
      yellow: new THREE.MeshStandardMaterial({ color: '#3b3011', emissive: '#ffbf24', emissiveIntensity: 0 }),
      green: new THREE.MeshStandardMaterial({ color: '#103822', emissive: '#22e577', emissiveIntensity: 0 }),
    };
    this.pedEwMats = {
      red: new THREE.MeshStandardMaterial({ color: '#3b1115', emissive: '#ff2438', emissiveIntensity: 2.0 }),
      green: new THREE.MeshStandardMaterial({ color: '#103822', emissive: '#22e577', emissiveIntensity: 0 }),
    };

    this.buildTrafficLights(collision);
    this.buildFlowingTraffic();
    this.buildStreetPedestrians();

    scene.add(this.root);
    this.syncLightMaterials();
  }

  private buildTrafficLights(collision: CollisionWorld): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.45, metalness: 0.72 });
    const hoodMat = new THREE.MeshStandardMaterial({ color: '#171a20', roughness: 0.6, metalness: 0.4 });
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8);
    const armGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8);
    const boxGeo = new THREE.BoxGeometry(0.36, 1.08, 0.34);
    const pedBoxGeo = new THREE.BoxGeometry(0.28, 0.56, 0.24);
    const bulbGeo = new THREE.SphereGeometry(0.11, 8, 6);

    const addPole = (x: number, z: number, rotY: number, group: 'ew' | 'ns', withPed = false) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 2.6;
      const arm = new THREE.Mesh(armGeo, poleMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(1.05, 4.95, 0);

      const head = new THREE.Mesh(boxGeo, hoodMat);
      head.position.set(1.85, 4.75, 0);

      const mats = group === 'ew' ? this.ewMats : this.nsMats;
      const rBulb = new THREE.Mesh(bulbGeo, mats.red);
      const yBulb = new THREE.Mesh(bulbGeo, mats.yellow);
      const gBulb = new THREE.Mesh(bulbGeo, mats.green);
      rBulb.position.set(1.85, 5.08, 0.17);
      yBulb.position.set(1.85, 4.75, 0.17);
      gBulb.position.set(1.85, 4.42, 0.17);

      // Opposite face bulbs so approaching drivers from both views see clearly
      const rBack = new THREE.Mesh(bulbGeo, mats.red);
      const yBack = new THREE.Mesh(bulbGeo, mats.yellow);
      const gBack = new THREE.Mesh(bulbGeo, mats.green);
      rBack.position.set(1.85, 5.08, -0.17);
      yBack.position.set(1.85, 4.75, -0.17);
      gBack.position.set(1.85, 4.42, -0.17);

      g.add(pole, arm, head, rBulb, yBulb, gBulb, rBack, yBack, gBack);

      if (withPed) {
        const pedBox = new THREE.Mesh(pedBoxGeo, hoodMat);
        pedBox.position.set(0, 2.5, 0.14);
        const pRed = new THREE.Mesh(bulbGeo, this.pedEwMats.red);
        const pGrn = new THREE.Mesh(bulbGeo, this.pedEwMats.green);
        pRed.scale.setScalar(0.75);
        pGrn.scale.setScalar(0.75);
        pRed.position.set(0, 2.64, 0.27);
        pGrn.position.set(0, 2.36, 0.27);
        g.add(pedBox, pRed, pGrn);
      }

      this.root.add(g);
      collision.addBox(x - 0.18, x + 0.18, 0, 5.0, z - 0.18, z + 0.18);
    };

    // 1) School main gate zebra crossing traffic lights (overhanging road & facing oncoming E-W traffic!)
    addPole(-12.2, 29.0, -Math.PI / 2, 'ew', true);
    addPole(-3.8, 41.0, Math.PI / 2, 'ew', true);

    // 2) Main East Intersection (x: 48..58, z: 30..40) — all 4 corners overhanging road & facing oncoming lanes!
    addPole(46.8, 29.0, -Math.PI / 2, 'ew', true);
    addPole(59.2, 41.0, Math.PI / 2, 'ew', true);
    addPole(59.2, 29.0, Math.PI, 'ns', false);
    addPole(46.8, 41.0, 0, 'ns', false);

    // 3) West Intersection near Mosque / School (x: -62..-52, z: 30..40)
    addPole(-63.2, 29.0, -Math.PI / 2, 'ew', true);
    addPole(-50.8, 41.0, Math.PI / 2, 'ew', true);
    addPole(-50.8, 29.0, Math.PI, 'ns', false);
    addPole(-63.2, 41.0, 0, 'ns', false);
  }

  private buildFlowingTraffic(): void {
    // Closed-loop city block circuits so traffic smoothly turns corners at intersections!
    const eastLoopCW: [number, number][] = [
      [-48, 37.5], [44, 37.5], [48.5, 38.6], [50.5, 43],
      [50.5, 112], [53.0, 116], [55.5, 112],
      [55.5, 37], [53.5, 33.4], [47, 32.5],
      [-50, 32.5], [-54.5, 31.2], [-54.5, -62],
      [-57.0, -66], [-59.5, -62], [-59.5, 31], [-56.5, 36.2],
    ];
    const campusLoop: [number, number][] = [
      [44, 32.5], [-50, 32.5], [-56.5, 33.8], [-59.5, 39],
      [-59.5, 108], [-57.0, 112], [-54.5, 108],
      [-54.5, 41], [-50.5, 37.8], [44, 37.5],
      [49.5, 36.2], [55.5, 29], [55.5, -64],
      [53.0, -68], [50.5, -64], [50.5, 27], [48.0, 31.4],
    ];

    const specs: {
      kind: TrafficKind;
      name: string;
      axis: Axis;
      dir: 1 | -1;
      lane: number;
      start: number;
      min: number;
      max: number;
      speed: number;
      color: string;
      loop?: [number, number][];
      loopStartIdx?: number;
    }[] = [
      // Smooth corner-turning city circuit bots (cars & motorcycles turning at intersections!)
      { kind: 'car', name: 'Tofaş Doğan SLX', axis: 'x', dir: 1, lane: 37.5, start: -20, min: -165, max: 165, speed: 9.2, color: '#e2e8f0', loop: eastLoopCW, loopStartIdx: 0 },
      { kind: 'moto', name: 'Yamaha NMAX 155', axis: 'x', dir: 1, lane: 37.5, start: 18, min: -165, max: 165, speed: 10.4, color: '#ef4444', loop: eastLoopCW, loopStartIdx: 4 },
      { kind: 'car', name: 'Renault Megane', axis: 'x', dir: 1, lane: 37.5, start: 22, min: -165, max: 165, speed: 8.8, color: '#2563eb', loop: eastLoopCW, loopStartIdx: 9 },
      { kind: 'car', name: 'Toyota Corolla', axis: 'x', dir: -1, lane: 32.5, start: 28, min: -165, max: 165, speed: 9.0, color: '#334155', loop: campusLoop, loopStartIdx: 0 },
      { kind: 'moto', name: 'Honda Dio', axis: 'x', dir: -1, lane: 32.5, start: -18, min: -165, max: 165, speed: 10.2, color: '#10b981', loop: campusLoop, loopStartIdx: 6 },
      { kind: 'car', name: 'Peugeot 301', axis: 'z', dir: 1, lane: 50.5, start: -42, min: -135, max: 135, speed: 8.8, color: '#1d4ed8', loop: campusLoop, loopStartIdx: 12 },

      // Through-avenue commuters along Atakent Caddesi & Boulevards
      { kind: 'car', name: 'Fiat Linea', axis: 'x', dir: 1, lane: 37.5, start: -108, min: -165, max: 165, speed: 9.5, color: '#f59e0b' },
      { kind: 'car', name: 'Dacia Duster', axis: 'x', dir: -1, lane: 32.5, start: 118, min: -165, max: 165, speed: 8.7, color: '#b91c1c' },
      { kind: 'car', name: 'Ford Focus', axis: 'x', dir: -1, lane: 32.5, start: -98, min: -165, max: 165, speed: 9.2, color: '#cbd5e1' },
      { kind: 'moto', name: 'Yamaha MT-25', axis: 'z', dir: 1, lane: 50.5, start: 64, min: -135, max: 135, speed: 10.2, color: '#f97316' },
      { kind: 'car', name: 'Renault Fluence', axis: 'z', dir: -1, lane: 55.5, start: 78, min: -135, max: 135, speed: 9.0, color: '#f8fafc' },
      { kind: 'moto', name: 'Honda Forza', axis: 'z', dir: -1, lane: 55.5, start: -12, min: -135, max: 135, speed: 10.5, color: '#0ea5e9' },
      { kind: 'car', name: 'Fiat Fiorino', axis: 'z', dir: 1, lane: -59.5, start: -18, min: -135, max: 135, speed: 8.4, color: '#64748b' },
      { kind: 'car', name: 'Volkswagen Polo', axis: 'z', dir: -1, lane: -54.5, start: 82, min: -135, max: 135, speed: 8.7, color: '#0f766e' },
    ];

    for (const s of specs) {
      const built = s.kind === 'car' ? createRealisticCar(s.color) : createRealisticMoto(s.color, true);
      let initX = s.axis === 'x' ? s.start : s.lane;
      let initZ = s.axis === 'x' ? s.lane : s.start;
      let yaw =
        s.axis === 'x'
          ? s.dir === 1
            ? -Math.PI / 2
            : Math.PI / 2
          : s.dir === 1
            ? Math.PI
            : 0;
      let waypoints: THREE.Vector2[] | undefined;
      let wpIdx: number | undefined;
      if (s.loop) {
        waypoints = s.loop.map(([lx, lz]) => new THREE.Vector2(lx, lz));
        const si = (s.loopStartIdx ?? 0) % waypoints.length;
        const ni = (si + 1) % waypoints.length;
        initX = waypoints[si].x;
        initZ = waypoints[si].y;
        yaw = Math.atan2(-(waypoints[ni].x - initX), -(waypoints[ni].y - initZ));
        wpIdx = ni;
      }
      const pos = new THREE.Vector3(initX, 0, initZ);
      built.root.position.copy(pos);
      built.root.rotation.y = yaw;
      this.root.add(built.root);
      this.traffic.push({
        kind: s.kind,
        label: s.name,
        color: s.color,
        pos,
        heading: yaw,
        waypoints,
        wpIdx,
        axis: s.axis,
        dir: s.dir,
        laneCoord: s.lane,
        posAlong: s.start,
        minAlong: s.min,
        maxAlong: s.max,
        baseSpeed: s.speed,
        speed: s.speed,
        steerVis: 0,
        root: built.root,
        wheels: built.wheels,
        frontPivots: built.frontPivots,
        handleBar: built.handleBar,
        brakeLights: built.brakeLights,
      });
    }
  }

  private buildStreetPedestrians(): void {
    let pedSeed = 0;
    const mkLook = (top: string, hair: string, hairStyle: 'short' | 'long', topStyle: 'jacket' | 'sweater' | 'hoodie', scale = 0.94): CharacterLook => {
      const idx = pedSeed++;
      const fStyles = ['wavy_long', 'ponytail', 'bun', 'long'] as const;
      const mStyles = ['parted', 'short', 'curly'] as const;
      const builds = ['regular', 'slim', 'athletic', 'stocky'] as const;
      const exprs = ['warm', 'cheerful', 'cool'] as const;
      const props = ['phone', 'coffee', undefined, 'book', undefined] as const;
      return {
        skin: '#e5b896',
        hair,
        hairStyle: hairStyle === 'long' ? fStyles[idx % fStyles.length] : mStyles[idx % mStyles.length],
        top,
        topStyle,
        shirt: '#f8fafc',
        bottom: '#2a303c',
        shoes: '#22242a',
        scale,
        build: builds[idx % builds.length],
        expression: exprs[idx % exprs.length],
        accessory: props[idx % props.length],
      };
    };

    const defs: {
      name: string;
      role: string;
      line: string;
      look: CharacterLook;
      color: string;
      waypoints: [number, number][];
      speed: number;
      crossAxis?: 'ew_road' | 'ns_road';
    }[] = [
      // Crosswalk pedestrians at school gate (x = -8, z = 28 <-> 42)
      {
        name: 'Ayşe Teyze',
        role: 'Atakent Sakini',
        line: 'Yaya geçidinde yeşil ışığı bekliyorum evladım, dikkatli geç!',
        look: mkLook('#7c4d6b', '#523424', 'long', 'jacket', 0.92),
        color: '#f472b6',
        waypoints: [[-8.8, 28.0], [-8.8, 42.2], [-22.0, 42.2], [-8.8, 42.2]],
        speed: 1.5,
        crossAxis: 'ew_road',
      },
      {
        name: 'Murat Abi',
        role: 'Etimesgut Esnafı',
        line: 'Hasan Şükran Saruhan’ın önü sabahları çok canlı oluyor!',
        look: mkLook('#2c4c70', '#1f1c1a', 'short', 'jacket', 0.98),
        color: '#38bdf8',
        waypoints: [[-7.2, 42.2], [-7.2, 28.0], [10.0, 28.0], [-7.2, 28.0]],
        speed: 1.75,
        crossAxis: 'ew_road',
      },
      // Sidewalk strollers along Atakent Caddesi (south & north sidewalks)
      {
        name: 'Selin',
        role: 'Mahalle Sakini',
        line: 'Kardeş Payı Market’ten alışveriş yaptım, eve dönüyorum.',
        look: mkLook('#c2594b', '#3a2216', 'long', 'sweater', 0.93),
        color: '#fb923c',
        waypoints: [[64.0, 27.8], [32.0, 27.8], [2.0, 27.8], [32.0, 27.8]],
        speed: 1.8,
      },
      {
        name: 'Hakan Bey',
        role: 'Atakent Sakini',
        line: 'Trafik ışıkları çok düzenli çalışıyor, motorlular bile duruyor.',
        look: mkLook('#3f5a47', '#35312e', 'short', 'jacket', 1.0),
        color: '#4ade80',
        waypoints: [[-44.0, 42.2], [-18.0, 42.2], [22.0, 42.2], [-18.0, 42.2]],
        speed: 1.65,
      },
      {
        name: 'Zehra Hanım',
        role: 'Otobüs Durağı',
        line: 'Etimesgut otobüsü birazdan gelir, hava bugün çok güzel.',
        look: mkLook('#5b4682', '#3d281c', 'long', 'jacket', 0.92),
        color: '#a78bfa',
        waypoints: [[-34.2, 42.0], [-37.8, 42.0]],
        speed: 0.9,
      },
      // Crosswalk pedestrian at East Main Intersection (x = 44.2, z = 28 <-> 42)
      {
        name: 'Kerem',
        role: 'Üniversiteli',
        line: 'Atakent Parkı’na yürüyüşe geçiyorum, ışık yeşil olunca geçeceğim!',
        look: mkLook('#2563eb', '#1e1b18', 'short', 'hoodie', 0.96),
        color: '#60a5fa',
        waypoints: [[44.2, 28.0], [44.2, 42.2], [60.2, 42.2], [44.2, 42.2]],
        speed: 1.9,
        crossAxis: 'ew_road',
      },
      // Commercial strip & park strollers
      {
        name: 'Fatih',
        role: 'Atakent Sakini',
        line: 'Aktaş Kırtasiye ve Kardeş Payı Market yan yana, çok pratik!',
        look: mkLook('#b45309', '#2b1d15', 'short', 'sweater', 0.96),
        color: '#fbbf24',
        waypoints: [[60.2, 20.0], [60.2, -16.0]],
        speed: 1.7,
      },
      {
        name: 'Elif',
        role: 'Park Ziyaretçisi',
        line: 'Atakent Parkı’ndaki süs havuzu etrafında yürümek harika.',
        look: mkLook('#0d9488', '#42281a', 'long', 'hoodie', 0.91),
        color: '#2dd4bf',
        waypoints: [[70.0, 72.0], [108.0, 72.0], [108.0, 82.0], [70.0, 82.0]],
        speed: 1.6,
      },
      // Mosque courtyard visitors (Atakent Camii)
      {
        name: 'İsmail Amca',
        role: 'Atakent Camii Avlusu',
        line: 'Hoş geldin evladım, camimizin içi çok ferah; girip gezebilirsin.',
        look: mkLook('#475569', '#9ca3af', 'short', 'jacket', 0.96),
        color: '#cbd5e1',
        waypoints: [[-98.0, 58.5], [-109.0, 58.5]],
        speed: 1.15,
      },
      {
        name: 'Ömer Amca',
        role: 'Mahalle Sakini',
        line: 'Şadırvanın orada biraz soluklanıyorum, hayırlı günler!',
        look: mkLook('#365314', '#6b7280', 'short', 'sweater', 0.95),
        color: '#86efac',
        waypoints: [[-110.0, 64.0], [-102.0, 62.0]],
        speed: 1.05,
      },
    ];

    for (const d of defs) {
      const model = new CharacterModel(d.look);
      const start = new THREE.Vector3(d.waypoints[0][0], 0, d.waypoints[0][1]);
      model.root.position.copy(start);
      model.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = false;
          m.receiveShadow = true;
        }
      });

      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nameTagTexture(d.name, d.role, d.color),
          transparent: true,
          depthTest: false,
        }),
      );
      tag.scale.set(1.3, 0.32, 1);
      tag.position.set(0, 1.98, 0);
      tag.visible = false;
      model.root.add(tag);

      this.root.add(model.root);
      this.pedestrians.push({
        name: d.name,
        role: d.role,
        line: d.line,
        model,
        tag,
        pos: start,
        heading: 0,
        waypoints: d.waypoints.map(([wx, wz]) => new THREE.Vector3(wx, 0, wz)),
        wpIdx: 1 % d.waypoints.length,
        speed: d.speed,
        crossAxis: d.crossAxis,
        waitTimer: 0,
        ragdollTimer: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotZ: 0,
        spinX: 0,
        spinZ: 0,
      });
    }
  }

  private syncLightMaterials(): void {
    const apply = (mats: Record<LightColor, THREE.MeshStandardMaterial>, active: LightColor) => {
      mats.red.emissiveIntensity = active === 'red' ? 2.4 : 0;
      mats.yellow.emissiveIntensity = active === 'yellow' ? 2.4 : 0;
      mats.green.emissiveIntensity = active === 'green' ? 2.4 : 0;
    };
    apply(this.ewMats, this.ewLight);
    apply(this.nsMats, this.nsLight);
    const pedGo = this.ewLight === 'red';
    this.pedEwMats.green.emissiveIntensity = pedGo ? 2.2 : 0;
    this.pedEwMats.red.emissiveIntensity = pedGo ? 0 : 2.2;
  }

  /** Nearest flowing traffic vehicle that can be stolen & driven with [F]. */
  getNearestStealableTraffic(playerPos: THREE.Vector3): { name: string; index: number } | null {
    let bestIdx = -1;
    let bestD = 4.2;
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      const d = Math.hypot(playerPos.x - t.pos.x, playerPos.z - t.pos.z);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return bestIdx >= 0 ? { name: this.traffic[bestIdx].label, index: bestIdx } : null;
  }

  /** Converts a flowing traffic vehicle into a drivable VehicleSpawn and removes the traffic agent. */
  stealTrafficAt(index: number): { kind: 'car' | 'scooter'; pos: THREE.Vector3; heading: number; color: string; name: string } | null {
    const t = this.traffic[index];
    if (!t) return null;
    const yaw = t.heading;
    this.root.remove(t.root);
    this.traffic.splice(index, 1);
    return {
      kind: t.kind === 'car' ? 'car' : 'scooter',
      pos: t.pos.clone(),
      heading: yaw,
      color: t.color,
      name: t.label,
    };
  }

  /** Iterates over active traffic vehicles for live vehicle-to-vehicle collision checks. */
  forEachTraffic(fn: (x: number, z: number, radius: number) => void): void {
    for (const t of this.traffic) {
      fn(t.pos.x, t.pos.z, t.kind === 'car' ? 1.55 : 0.75);
    }
  }

  /** Returns any locked spot (empty now that all street & traffic vehicles are stealable). */
  getLockedVehicleNear(_playerPos: THREE.Vector3): { name: string; reason: string } | null {
    void this.lockedSpots;
    return null;
  }

  /**
   * Checks if the player IN A MOVING VEHICLE collides with any street pedestrian.
   * On-foot player collisions with humans/NPCs NEVER knock down or hurt anyone.
   */
  checkPedestrianHit(
    playerPos: THREE.Vector3,
    velX: number,
    velZ: number,
    inVehicle: boolean,
  ): { name: string; shout: string } | null {
    if (!inVehicle) return null;
    const spd = Math.hypot(velX, velZ);
    if (spd < 1.8) return null;
    const hitR = 1.85;

    for (const p of this.pedestrians) {
      if (p.ragdollTimer > 0) continue;
      const dx = p.pos.x - playerPos.x;
      const dz = p.pos.z - playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d < hitR) {
        const nx = d > 0.01 ? dx / d : velX / Math.max(0.1, spd);
        const nz = d > 0.01 ? dz / d : velZ / Math.max(0.1, spd);
        const launch = Math.min(13, 5.8 + spd * 0.52);
        p.ragdollTimer = 3.8;
        p.vx = nx * launch + velX * 0.25;
        p.vz = nz * launch + velZ * 0.25;
        p.vy = Math.min(9.5, 5.2 + spd * 0.28);
        p.spinX = (Math.random() > 0.5 ? 1 : -1) * 7.5;
        p.spinZ = (Math.random() - 0.5) * 6.0;
        const shout = PED_HIT_SHOUTS[Math.floor(Math.random() * PED_HIT_SHOUTS.length)];
        return { name: p.name, shout };
      }
    }
    return null;
  }

  /** Gentle non-lethal push-out when walking into street pedestrians on foot. */
  separatePlayerFromPedestrians(playerPos: THREE.Vector3): void {
    const minR = 0.72;
    for (const p of this.pedestrians) {
      if (p.ragdollTimer > 0 || Math.abs(playerPos.y - p.pos.y) > 1.2) continue;
      const dx = playerPos.x - p.pos.x;
      const dz = playerPos.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < minR) {
        const push = minR - d;
        playerPos.x += (dx / d) * push;
        playerPos.z += (dz / d) * push;
      }
    }
  }

  /**
   * Checks if a MOVING traffic vehicle (car / motorcycle) hits the player on foot.
   * Returns the vehicle name if struck, or null otherwise.
   */
  checkMovingTrafficHitPlayer(playerPos: THREE.Vector3): string | null {
    if (playerPos.y > 1.2) return null;
    for (const a of this.traffic) {
      if (a.speed < 2.2) continue;
      const hitR = a.kind === 'car' ? 1.55 : 0.9;
      if (Math.hypot(playerPos.x - a.pos.x, playerPos.z - a.pos.z) < hitR) {
        return a.label;
      }
    }
    return null;
  }

  getPedestrianPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    for (const p of this.pedestrians) {
      if (Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z) <= 2.6) {
        return `${p.name} ile konuş`;
      }
    }
    return null;
  }

  /** Proximity lookup for Gemini AI chat across street pedestrians. */
  getNearestChatPedestrian(
    playerPos: THREE.Vector3,
    maxDist = 3.6,
  ): { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null {
    let best: { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null = null;
    for (const p of this.pedestrians) {
      if (p.ragdollTimer > 0 || Math.abs(playerPos.y - p.pos.y) > 1.5) continue;
      const d = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = { id: `ped_${p.name.toLocaleLowerCase('tr-TR')}`, name: p.name, color: '#38bdf8', dist: d, getPos: () => p.pos };
      }
    }
    return best;
  }

  tryInteractPedestrian(playerPos: THREE.Vector3, inVehicle: boolean): { speaker: string; line: string } | null {
    if (inVehicle) return null;
    for (const p of this.pedestrians) {
      if (Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z) <= 2.6) {
        p.waitTimer = 2.6;
        return { speaker: `${p.name} (${p.role})`, line: p.line };
      }
    }
    return null;
  }

  update(dt: number, playerPos: THREE.Vector3): void {
    // 1) Advance traffic light cycle
    this.cycleTime = (this.cycleTime + dt) % TOTAL_CYCLE;
    let nextEw: LightColor = 'red';
    let nextNs: LightColor = 'red';
    if (this.cycleTime < CYCLE_EW_GREEN) {
      nextEw = 'green';
      nextNs = 'red';
    } else if (this.cycleTime < CYCLE_EW_GREEN + CYCLE_EW_YELLOW) {
      nextEw = 'yellow';
      nextNs = 'red';
    } else if (this.cycleTime < CYCLE_EW_GREEN + CYCLE_EW_YELLOW + CYCLE_NS_GREEN) {
      nextEw = 'red';
      nextNs = 'green';
    } else {
      nextEw = 'red';
      nextNs = 'yellow';
    }
    if (nextEw !== this.ewLight || nextNs !== this.nsLight) {
      this.ewLight = nextEw;
      this.nsLight = nextNs;
      this.syncLightMaterials();
    }

    // 2) Advance smart flowing & corner-turning traffic (cars & motorcycles)
    for (let i = 0; i < this.traffic.length; i++) {
      const a = this.traffic[i];
      const distPlayer = Math.hypot(a.pos.x - playerPos.x, a.pos.z - playerPos.z);
      a.root.visible = distPlayer < (CONFIG.graphics.isMobile ? 48 : 168);

      // Compute forward vector along current heading (-Z forward in Three.js convention)
      let fx = -Math.sin(a.heading);
      let fz = -Math.cos(a.heading);
      let targetSpeed = a.baseSpeed;
      let yawDelta = 0;

      if (a.waypoints && a.wpIdx !== undefined) {
        const wp = a.waypoints[a.wpIdx];
        const dx = wp.x - a.pos.x;
        const dz = wp.y - a.pos.z;
        const distWp = Math.hypot(dx, dz);
        if (distWp < 1.35) {
          a.wpIdx = (a.wpIdx + 1) % a.waypoints.length;
        } else {
          const desiredYaw = Math.atan2(-dx, -dz);
          yawDelta = THREE.MathUtils.euclideanModulo(desiredYaw - a.heading + Math.PI, Math.PI * 2) - Math.PI;
          // Slow down smoothly into 90-degree corners & light up brake lights!
          if (Math.abs(yawDelta) > 0.16) {
            targetSpeed = Math.min(targetSpeed, a.baseSpeed * 0.62);
          }
        }
        // Derive active axis/dir dynamically so traffic lights still apply at stop lines!
        if (Math.abs(fx) >= Math.abs(fz)) {
          a.axis = 'x';
          a.dir = fx >= 0 ? 1 : -1;
          a.posAlong = a.pos.x;
          a.laneCoord = a.pos.z;
        } else {
          a.axis = 'z';
          a.dir = fz >= 0 ? 1 : -1;
          a.posAlong = a.pos.z;
          a.laneCoord = a.pos.x;
        }
      }

      // Obey traffic lights at stop lines (only when heading largely straight toward a stop line)
      const light = a.axis === 'x' ? this.ewLight : this.nsLight;
      if (light !== 'green' && Math.abs(yawDelta) < 0.35) {
        const stops =
          a.axis === 'x'
            ? a.dir === 1
              ? EW_STOPS_POS
              : EW_STOPS_NEG
            : a.dir === 1
              ? NS_STOPS_POS
              : NS_STOPS_NEG;
        for (const stopCoord of stops) {
          const ahead = (stopCoord - a.posAlong) * a.dir;
          if (ahead > 0.4 && ahead < 10.5) {
            targetSpeed = ahead < 2.2 ? 0 : Math.min(targetSpeed, (ahead - 1.5) * 0.9);
          }
        }
      }

      // Keep safe 2D forward spacing behind any other traffic bot ahead in our cone
      for (let j = 0; j < this.traffic.length; j++) {
        if (i === j) continue;
        const b = this.traffic[j];
        const rx = b.pos.x - a.pos.x;
        const rz = b.pos.z - a.pos.z;
        const fwdGap = rx * fx + rz * fz;
        if (fwdGap <= 0.5 || fwdGap >= 12.0) continue;
        const latGap = Math.abs(rx * -fz + rz * fx);
        if (latGap < 2.0) {
          targetSpeed = Math.min(targetSpeed, fwdGap < 6.4 ? 0 : b.speed * 0.85);
        }
      }

      // Yield smoothly with bright brake lights if approaching the player ahead in lane
      if (distPlayer < 15) {
        const rx = playerPos.x - a.pos.x;
        const rz = playerPos.z - a.pos.z;
        const fwdGap = rx * fx + rz * fz;
        const latGap = Math.abs(rx * -fz + rz * fx);
        if (fwdGap > 0.4 && fwdGap < 9.2 && latGap < 2.4) {
          targetSpeed = fwdGap < 4.5 ? 0 : Math.min(targetSpeed, (fwdGap - 3.5) * 1.1);
        }
      }

      const accelRate = targetSpeed < a.speed ? 7.0 : 3.4;
      const isBraking = targetSpeed < a.speed - 0.38 || a.speed < 0.35;
      a.speed += (targetSpeed - a.speed) * Math.min(1, dt * accelRate);

      if (a.waypoints) {
        if (a.speed > 0.08 && Math.abs(yawDelta) > 0.001) {
          const turnStep = THREE.MathUtils.clamp(yawDelta, -2.3 * dt, 2.3 * dt) * Math.min(1, a.speed / 2.5);
          a.heading += turnStep;
        }
        fx = -Math.sin(a.heading);
        fz = -Math.cos(a.heading);
        a.pos.x += fx * a.speed * dt;
        a.pos.z += fz * a.speed * dt;
      } else {
        a.posAlong += a.dir * a.speed * dt;
        if (a.dir === 1 && a.posAlong > a.maxAlong) a.posAlong = a.minAlong;
        if (a.dir === -1 && a.posAlong < a.minAlong) a.posAlong = a.maxAlong;
        if (a.axis === 'x') {
          a.pos.set(a.posAlong, 0, a.laneCoord);
        } else {
          a.pos.set(a.laneCoord, 0, a.posAlong);
        }
      }

      a.root.position.copy(a.pos);
      a.root.rotation.y = a.heading;

      if (a.root.visible) {
        const steerTarget = THREE.MathUtils.clamp(yawDelta * 0.75, -0.45, 0.45);
        a.steerVis += (steerTarget - a.steerVis) * Math.min(1, dt * 8);
        for (const fp of a.frontPivots) fp.rotation.y = a.steerVis;
        if (a.kind === 'moto') {
          if (a.handleBar) a.handleBar.rotation.y = a.steerVis;
          a.root.rotation.z = -a.steerVis * Math.min(1, a.speed / 7) * 0.45;
        }
        if (a.speed > 0.08) {
          const wheelR = a.kind === 'car' ? 0.33 : 0.28;
          const spin = (a.speed * dt) / wheelR;
          for (const w of a.wheels) w.rotation.x -= spin;
        }
        const targetGlow = isBraking ? 3.2 : 0.65;
        for (const bl of a.brakeLights) bl.emissiveIntensity = targetGlow;
      }
    }

    // Smart pedestrian culling + micro-detail LOD for rock-solid FPS
    const pedCull = CONFIG.graphics.isMobile ? 55 : 95;
    const pedDetail = CONFIG.graphics.isMobile ? 11 : 16;
    for (const p of this.pedestrians) {
      const distP = Math.hypot(p.pos.x - playerPos.x, p.pos.z - playerPos.z);
      p.model.root.visible = p.ragdollTimer > 0 || distP < pedCull;
      p.tag.visible = distP < 4.2 && p.ragdollTimer <= 0;
      if (!p.model.root.visible) continue;
      p.model.setDetailVisible(distP < pedDetail);

      if (p.ragdollTimer > 0) {
        p.ragdollTimer -= dt;
        p.pos.x += p.vx * dt;
        p.pos.z += p.vz * dt;
        p.pos.y += p.vy * dt;
        p.vy -= 17.5 * dt;
        if (p.pos.y <= 0.16) {
          p.pos.y = 0.16;
          if (Math.abs(p.vy) > 1.8) {
            p.vy = -p.vy * 0.28;
          } else {
            p.vy = 0;
          }
          p.vx *= Math.exp(-dt * 6.5);
          p.vz *= Math.exp(-dt * 6.5);
          p.spinX *= Math.exp(-dt * 7.0);
          p.spinZ *= Math.exp(-dt * 7.0);
          p.rotX += (Math.PI / 2 - p.rotX) * Math.min(1, dt * 8);
        } else {
          p.rotX += p.spinX * dt;
          p.rotZ += p.spinZ * dt;
        }
        p.model.root.position.copy(p.pos);
        p.model.root.rotation.set(p.rotX, p.heading, p.rotZ);
        if (p.ragdollTimer <= 0) {
          p.pos.y = 0;
          p.vx = p.vy = p.vz = 0;
          p.rotX = p.rotZ = 0;
          p.model.root.position.copy(p.pos);
          p.model.root.rotation.set(0, p.heading, 0);
        }
        continue;
      }

      if (p.waitTimer > 0) {
        p.waitTimer -= dt;
        const lookYaw = Math.atan2(-(playerPos.x - p.pos.x), -(playerPos.z - p.pos.z));
        p.model.root.rotation.y = lookYaw;
        p.model.update(dt, 0, { wave: distP < 4.5 });
        continue;
      }

      const target = p.waypoints[p.wpIdx];
      const dx = target.x - p.pos.x;
      const dz = target.z - p.pos.z;
      const dist = Math.hypot(dx, dz);

      // If about to step onto Atakent Caddesi (z: 30..40) at a crosswalk while pedestrian light is RED, wait at curb!
      let blockedByLight = false;
      if (p.crossAxis === 'ew_road' && this.ewLight !== 'red') {
        const nextZ = p.pos.z + (dist > 0.01 ? (dz / dist) * p.speed * dt : 0);
        const currentlyOnSidewalk = p.pos.z <= 29.6 || p.pos.z >= 40.4;
        const steppingIntoRoad = nextZ > 29.6 && nextZ < 40.4;
        if (currentlyOnSidewalk && steppingIntoRoad) {
          blockedByLight = true;
        }
      }

      if (blockedByLight) {
        p.model.update(dt, 0, {});
        continue;
      }

      if (dist < 0.35) {
        p.wpIdx = (p.wpIdx + 1) % p.waypoints.length;
        p.waitTimer = 0.6;
        p.model.update(dt, 0, {});
      } else {
        const step = Math.min(dist, p.speed * dt);
        p.pos.x += (dx / dist) * step;
        p.pos.z += (dz / dist) * step;
        p.heading = Math.atan2(-dx, -dz);
        p.model.root.position.copy(p.pos);
        p.model.root.rotation.y = p.heading;
        if (distP < 45) p.model.update(dt, p.speed, {});
      }
    }
  }
}
