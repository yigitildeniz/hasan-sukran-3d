import * as THREE from 'three';
import { materials } from './materials';
import { createDynamicBlackboard, flagTexture, signTexture, worldUVBox, yardTexture, type DynamicBlackboard } from './textures';
import { boxMM, groundPlane, type WorldContext } from './types';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface SchoolSpots {
  gate: THREE.Vector3;
  entrance: THREE.Vector3;
  lobby: THREE.Vector3;
  desk6G: THREE.Vector3;
  sefaSeat: THREE.Vector3;
  betulSeat: THREE.Vector3;
  lenaSeat: THREE.Vector3;
  ihsanSeat: THREE.Vector3;
  teacherSpot: THREE.Vector3;
  blackboard: DynamicBlackboard;
  kantin: THREE.Vector3;
  sadikPos: THREE.Vector3;
  bilisimSpot: THREE.Vector3;
  kemalLabPos: THREE.Vector3;
  bilisimStudents: THREE.Vector3[];
  elevatorSpots: THREE.Vector3[];
  infoBoardSpot: THREE.Vector3;
  teachersRoomFloorY: number;
  class6GFloorY: number;
  detention: THREE.Vector3;
  pages: THREE.Vector3[];
  patrolPrincipal: THREE.Vector3[];
  patrolBulent: THREE.Vector3[];
  patrolRagip: THREE.Vector3[];
}

// Multi-storey walkable building constants (metres)
const FLOOR = 0.6; // Zemin Kat slab height
const FLOOR_H = 3.4; // Height per storey
const NUM_FLOORS = 5; // Kat 0 (Zemin), Kat 1 (6. Sınıflar), Kat 2 (7. Sınıflar & Öğretmenler Odası), Kat 3 (8. Sınıflar), Kat 4 (Mescit)
const ROOF = FLOOR + FLOOR_H * NUM_FLOORS; // 17.6 m
const BAY = 3.6;

// Main school block Wing A (walkable on ALL 5 floors: x: -40..20, z: -30..-16)
const A = { x0: -40, x1: 20, z0: -30, z1: -16 };
// Side wing B (exterior architectural block on east: x: 20..34, z: -30..10)
const B = { x0: 20, x1: 34, z0: -30, z1: 10 };
export const LOT = { x0: -48, x1: 44, z0: -40, z1: 26 };

export const FLOOR_Y_LEVELS = [
  FLOOR, // 0: Zemin Kat (0.6)
  FLOOR + FLOOR_H, // 1: 6. Sınıflar Katı (4.0)
  FLOOR + FLOOR_H * 2, // 2: 7. Sınıflar Katı + Öğretmenler Odası (7.4)
  FLOOR + FLOOR_H * 3, // 3: 8. Sınıflar Katı (10.8)
  FLOOR + FLOOR_H * 4, // 4: En Üst Kat — Mescit (14.2)
] as const;

/**
 * Rebuilt 5-storey walkable Hasan Şükran Saruhan Ortaokulu:
 * - Zemin Kat (0.6): Entrance with Left & Right locked elevators (glass facade behind them),
 *   Electric Room beside Left elevator, Indoor Kantin (Sadık Abi) directly facing entrance,
 *   Left & Right full-height stairwells flanking Kantin, two-way corridor:
 *     - West wing: Özel Eğitim, Bilişim Teknolojileri (Kemal Hoca + 3 students + 5 old & 20 new PCs),
 *       Kütüphane, far-end exterior window
 *     - East wing: Ana Sınıfı, Fen Laboratuvarı 1, Teknoloji Tasarım, far-end Electric Panel
 * - Kat 1 (4.0): 6. Sınıflar Katı (6-A .. 6-M including 6-F and full walkable 6-G)
 * - Kat 2 (7.4): 7. Sınıflar Katı + Öğretmenler Odası
 * - Kat 3 (10.8): 8. Sınıflar Katı + Müdür Odası
 * - Kat 4 (14.2): Mescit + upper corridor
 * - Yard: Atatürk Köşesi, Basketball court, and 2 facing Football Goals (Futbol Kaleleri)
 * - Across the street: Compact reference 5. Sınıflar building.
 */
export function buildSchool(ctx: WorldContext): SchoolSpots {
  const M = materials();
  const W = 0.28;
  const CZ = -22.2; // North room wall line; corridor runs z: -22.2..-18.6 (width 3.6m)

  // ---------------------------------------------------------------- lot ground + yard
  groundPlane(ctx, LOT.x0, LOT.x1, LOT.z0, LOT.z1, 0.004, M.lotConcrete, 2);
  const yw = A.x1 - LOT.x0, yh = LOT.z1 - A.z1; // 68 x 42
  const yardMat = new THREE.MeshStandardMaterial({ map: yardTexture(yw, yh), roughness: 0.88 });
  groundPlane(ctx, LOT.x0, A.x1, A.z1, LOT.z1, 0.012, yardMat, 0);
  ctx.map.push(
    { x0: LOT.x0, z0: LOT.z0, x1: LOT.x1, z1: LOT.z1, color: '#9a958c', layer: 2 },
    { x0: -44, z0: 2, x1: -24, z1: 24, color: '#a85a42', layer: 3 },
    { x0: A.x0, z0: A.z0, x1: A.x1, z1: A.z1, color: '#c06646', layer: 5, label: 'OKUL' },
    { x0: B.x0, z0: B.z0, x1: B.x1, z1: B.z1, color: '#c06646', layer: 5 },
  );

  // Materials helper for interior/exterior walls
  const extBrick = M.brickWindows;
  const extUpper = M.terracotta;
  const intMat = M.interior;

  const makeWall = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    outFace: number,
    isGroundFloor: boolean,
  ) => {
    const arr: THREE.Material[] = [intMat, intMat, M.stone, M.ceiling, intMat, intMat];
    if (outFace >= 0) arr[outFace] = isGroundFloor ? extBrick : extUpper;
    boxMM(ctx, x0, x1, y0, y1, z0, z1, arr, {}, worldUVBox(x1 - x0, y1 - y0, z1 - z0, BAY, FLOOR_H));
  };

  const addSign = (
    text: string[],
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY = 0,
    bg = '#1d3a6b',
    fg = '#ffffff',
    border?: string,
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        map: signTexture(text, { w: Math.round(w * 280), h: Math.round(h * 280), bg, fg, border }),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    ctx.root.add(m);
  };

  const addCeilingPanel = (x: number, yTop: number, z: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.42), M.lightPanel);
    p.rotation.x = Math.PI / 2;
    p.position.set(x, yTop - 0.03, z);
    ctx.root.add(p);
  };

  const addDoorFrame = (d0: number, d1: number, y0: number, yTop: number, z: number) => {
    boxMM(ctx, d0 - 0.08, d0 + 0.02, y0, y0 + 2.35, z - 0.18, z + 0.18, M.wood, { collide: false });
    boxMM(ctx, d1 - 0.02, d1 + 0.08, y0, y0 + 2.35, z - 0.18, z + 0.18, M.wood, { collide: false });
    boxMM(ctx, d0 - 0.08, d1 + 0.08, y0 + 2.35, y0 + 2.45, z - 0.18, z + 0.18, M.wood, { collide: false });
    boxMM(ctx, d0 + 0.004, d1 - 0.004, y0 + 2.45, yTop - 0.004, z - 0.135, z + 0.135, M.interiorUpper, { collide: false });
  };

  // Ground floor plinth slab
  boxMM(ctx, A.x0, A.x1, 0, FLOOR, A.z0, A.z1, M.stone);

  // Stairwell X spans (left of Kantin & right of Kantin — open cutouts on upper floors!)
  const STAIR_L = { x0: -18.4, x1: -14.8, z0: -29.6, z1: -22.4 };
  const STAIR_R = { x0: -5.2, x1: -1.6, z0: -29.6, z1: -22.4 };

  const elevatorSpots: THREE.Vector3[] = [];
  const elevDoorMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.72 });
  const elevFrameMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.65 });

  // ---------------------------------------------------------------- Build ALL 5 Walkable Floors (Kat 0..4)
  for (let f = 0; f < NUM_FLOORS; f++) {
    const y0 = FLOOR_Y_LEVELS[f];
    const yTop = y0 + FLOOR_H;
    const isGF = f === 0;

    // Floor slab (on upper floors, leave clean openings over the two stairwells STAIR_L & STAIR_R!)
    if (isGF) {
      groundPlane(ctx, A.x0 + W, A.x1 - W, A.z0 + W, A.z1 - W, y0 + 0.008, M.floorTile, 1.3);
    } else {
      const slabT = 0.2;
      // Corridor south strip (continuous full width)
      boxMM(ctx, A.x0 + W, A.x1 - W, y0 - slabT, y0, CZ, A.z1 - W, M.stone);
      // North room strips split around STAIR_L (-18.4..-14.8) and STAIR_R (-5.2..-1.6)
      boxMM(ctx, A.x0 + W, STAIR_L.x0, y0 - slabT, y0, A.z0 + W, CZ, M.stone);
      boxMM(ctx, STAIR_L.x1, STAIR_R.x0, y0 - slabT, y0, A.z0 + W, CZ, M.stone);
      boxMM(ctx, STAIR_R.x1, A.x1 - W, y0 - slabT, y0, A.z0 + W, CZ, M.stone);
      // Floor tiles
      groundPlane(ctx, A.x0 + W, A.x1 - W, CZ, A.z1 - W, y0 + 0.008, M.floorTile, 1.3);
      groundPlane(ctx, A.x0 + W, STAIR_L.x0, A.z0 + W, CZ, y0 + 0.008, M.floorTile, 1.3);
      groundPlane(ctx, STAIR_L.x1, STAIR_R.x0, A.z0 + W, CZ, y0 + 0.008, M.floorTile, 1.3);
      groundPlane(ctx, STAIR_R.x1, A.x1 - W, A.z0 + W, CZ, y0 + 0.008, M.floorTile, 1.3);
    }

    // Outer perimeter walls
    // North wall (z = -30)
    makeWall(A.x0, A.x1, y0, yTop, A.z0, A.z0 + W, 5, isGF);
    // South wall (z = -16): open entrance on ground floor (-13..-7); large glass window behind elevators on ALL floors!
    makeWall(A.x0, -17.2, y0, yTop, A.z1 - W, A.z1, 4, isGF);
    makeWall(-2.8, A.x1, y0, yTop, A.z1 - W, A.z1, 4, isGF);
    if (!isGF) {
      // Upper floor central south wall with glass panels behind both elevators!
      boxMM(ctx, -17.2, -2.8, y0, y0 + 0.85, A.z1 - W, A.z1, isGF ? extBrick : extUpper);
      boxMM(ctx, -17.2, -2.8, y0 + 0.85, yTop - 0.35, A.z1 - 0.18, A.z1 - 0.08, M.glass, { cast: false, seeThrough: true });
      boxMM(ctx, -17.2, -2.8, yTop - 0.35, yTop, A.z1 - W, A.z1, isGF ? extBrick : extUpper, { collide: false });
    } else {
      // Ground floor glass facades behind Left (-17.2..-13.0) and Right (-7.0..-2.8) elevators!
      for (const [gx0, gx1] of [[-17.2, -13.0], [-7.0, -2.8]] as const) {
        boxMM(ctx, gx0, gx1, y0, y0 + 0.75, A.z1 - W, A.z1, M.brick);
        boxMM(ctx, gx0, gx1, y0 + 0.75, yTop - 0.35, A.z1 - 0.18, A.z1 - 0.08, M.glass, { cast: false, seeThrough: true });
        boxMM(ctx, gx0, gx1, yTop - 0.35, yTop, A.z1 - W, A.z1, M.brick, { collide: false });
      }
    }

    // West end wall (x = -40): floor-to-ceiling corridor window at z: -22.2..-18.6!
    makeWall(A.x0, A.x0 + W, y0, yTop, A.z0 + W, CZ, 1, isGF);
    boxMM(ctx, A.x0, A.x0 + W, y0, y0 + 0.75, CZ, A.z1 - W, isGF ? M.brick : extUpper);
    boxMM(ctx, A.x0 + 0.08, A.x0 + 0.18, y0 + 0.75, yTop - 0.3, CZ, A.z1 - W, M.glass, { cast: false, seeThrough: true });
    boxMM(ctx, A.x0, A.x0 + W, yTop - 0.3, yTop, CZ, A.z1 - W, isGF ? M.brick : extUpper, { collide: false });

    // East end wall (x = 20)
    makeWall(A.x1 - W, A.x1, y0, yTop, A.z0 + W, A.z1 - W, 0, isGF);

    // 2 Locked Elevators on EVERY floor (Left: x -15.6..-13.8, Right: x -6.2..-4.4, z -18.5..-16.7)
    // Open glass space directly behind them at z = -16.0!
    for (const [ex0, ex1, label] of [
      [-15.6, -13.8, 'SOL ASANSÖR'],
      [-6.2, -4.4, 'SAĞ ASANSÖR'],
    ] as const) {
      const ecx = (ex0 + ex1) / 2;
      boxMM(ctx, ex0, ex1, y0, yTop - 0.02, -18.1, -16.65, elevFrameMat, { tag: 'elevator' });
      boxMM(ctx, ex0 + 0.18, ex1 - 0.18, y0 + 0.05, y0 + 2.25, -18.14, -18.08, elevDoorMat, { collide: false });
      addSign([label, 'Sadece Öğretmenler Kullanır'], ecx, y0 + 2.68, -18.16, 1.55, 0.42, Math.PI, '#1e293b', '#facc15', '#f59e0b');
      elevatorSpots.push(V(ecx, y0, -18.8));
    }

    // Ceiling lights along the two-way corridor on every floor
    for (let lx = -36; lx <= 16; lx += 8) addCeilingPanel(lx, yTop, -20.2);

    // Floor label plaque right by the stair landing
    const floorNames = [
      'ZEMİN KAT — Kantin • Bilişim • Kütüphane',
      '1. KAT — 6. SINIFLAR (6-A – 6-M)',
      '2. KAT — 7. SINIFLAR • ÖĞRETMENLER ODASI',
      '3. KAT — 8. SINIFLAR • MÜDÜR ODASI',
      '4. KAT — MESCİT',
    ];
    addSign([floorNames[f]], -10.0, y0 + 2.85, -18.4, 4.4, 0.44, 0, '#16326b', '#ffd166');

    // Walkable Staircases connecting Floor f -> Floor f + 1 (Left & Right stairwells!)
    if (f < NUM_FLOORS - 1) {
      const steps = 17; // 3.4m / 17 = 0.20m per step (ultra smooth, well below 0.45m stepHeight!)
      const stepH = FLOOR_H / steps;
      const zStart = -22.6;
      const zEnd = -29.2;
      const stepD = Math.abs(zEnd - zStart) / steps;
      for (const sw of [STAIR_L, STAIR_R]) {
        // Side safety walls of stairwell
        boxMM(ctx, sw.x0, sw.x0 + 0.16, y0, yTop, sw.z0, sw.z1, M.interior);
        boxMM(ctx, sw.x1 - 0.16, sw.x1, y0, yTop, sw.z0, sw.z1, M.interior);
        for (let s = 0; s < steps; s++) {
          const sy = y0 + (s + 1) * stepH;
          const sz1 = zStart - s * stepD;
          const sz0 = sz1 - stepD;
          boxMM(ctx, sw.x0 + 0.18, sw.x1 - 0.18, y0, sy, sz0, sz1, M.concrete);
        }
      }
    }
  }

  // Corridor ambient point lights (1 per floor center so every floor is bright & welcoming)
  for (let f = 0; f < NUM_FLOORS; f++) {
    const pl = new THREE.PointLight(0xfff5e4, 15, 36, 1.3);
    pl.position.set(-10, FLOOR_Y_LEVELS[f] + 3.0, -20.2);
    ctx.root.add(pl);
  }

  // =========================================================================
  // KAT 0 (ZEMİN KAT, y = 0.6) — Exact Requested Floor Plan!
  // =========================================================================
  const Y0 = FLOOR_Y_LEVELS[0];
  const Y0_TOP = Y0 + FLOOR_H;

  // 1) Sol Asansör yanındaki Elektrik Odası / Panosu (x: -17.6..-15.7, z: -18.1..-16.6)
  boxMM(ctx, -17.4, -15.75, Y0, Y0 + 2.4, -18.0, -16.7, M.metalDark);
  addSign(['ELEKTRİK ODASI', '⚡ Yüksek Gerilim'], -16.55, Y0 + 1.55, -18.04, 1.35, 0.56, Math.PI, '#f5c542', '#111827', '#111827');

  // 2) KANTİN — Directly facing you when entering from the main entrance (x: -14.8..-5.2, z: -29.7..-22.2)
  // Wide open counter entrance facing south (+Z) into the main lobby!
  boxMM(ctx, -14.6, -5.4, Y0, Y0 + 0.96, -26.4, -25.4, M.wood, { tag: 'kantin-counter' });
  boxMM(ctx, -13.2, -6.8, Y0 + 0.96, Y0 + 1.48, -26.35, -25.8, M.glass, { collide: false, cast: false });
  // Tost, poğaça & simit showcase props
  const tostMat = new THREE.MeshStandardMaterial({ color: '#d49a47', roughness: 0.65 });
  const pogacaMat = new THREE.MeshStandardMaterial({ color: '#c98236', roughness: 0.72 });
  for (let i = 0; i < 6; i++) {
    boxMM(ctx, -12.6 + i * 0.95, -12.1 + i * 0.95, Y0 + 0.98, Y0 + 1.1, -26.2, -25.9, tostMat, { collide: false });
    boxMM(ctx, -12.5 + i * 0.95, -12.2 + i * 0.95, Y0 + 1.2, Y0 + 1.32, -26.2, -25.95, pogacaMat, { collide: false });
  }
  // Tost Makinesi & POS on counter
  boxMM(ctx, -14.3, -13.4, Y0 + 0.96, Y0 + 1.18, -26.2, -25.6, M.metal, { collide: false });
  boxMM(ctx, -6.5, -5.7, Y0 + 0.96, Y0 + 1.22, -26.2, -25.6, M.metalDark, { collide: false });
  // Back wall snack shelves & drink fridge behind Sadık Abi
  boxMM(ctx, -14.4, -9.8, Y0, Y0 + 2.2, -29.5, -28.7, M.woodLight);
  boxMM(ctx, -9.4, -5.6, Y0, Y0 + 2.2, -29.5, -28.7, M.white);
  const snackColors = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#a855f7'];
  const packGeo = new THREE.BoxGeometry(0.32, 0.24, 0.16);
  const snackMats = snackColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      const pm = new THREE.Mesh(packGeo, snackMats[(c + r) % snackMats.length]);
      pm.position.set(-14.0 + c * 0.52, Y0 + 0.85 + r * 0.44, -28.65);
      ctx.root.add(pm);
    }
  }
  addSign(
    ['SADIK ABİ • OKUL KANTİNİ', 'Tost 25 TL • Simit 15 TL • Poğaça 18 TL • Ayran 10 TL'],
    -10.0,
    Y0 + 2.75,
    -29.52,
    5.4,
    0.85,
    0,
    '#2b1d12',
    '#ffd166',
    '#f2c230',
  );
  addSign(['OKUL KANTİNİ'], -10.0, Y0 + 2.85, CZ + 0.05, 3.4, 0.55, 0, '#f2c230', '#2a1d10', '#8a5a35');

  // 3) SOL KORİDOR (West wing, x: -39.7..-18.4):
  // Going West (-X), on the right (North side z: -29.7..-22.2):
  //   a) Özel Eğitim Sınıfı (x: -25.4..-18.4)
  //   b) Bilişim Teknolojileri Sınıfı (x: -33.4..-25.4) — WALKABLE with Kemal Hoca, 3 students, 5 old + 20 new PCs!
  //   c) Kütüphane (x: -39.7..-33.4)
  const gfWestRooms = [
    { x0: -39.7, x1: -33.4, name: 'KÜTÜPHANE', d0: -35.6, d1: -33.9 },
    { x0: -33.4, x1: -25.4, name: 'BİLİŞİM TEKNOLOJİLERİ SINIFI', d0: -27.6, d1: -25.8 },
    { x0: -25.4, x1: -18.4, name: 'ÖZEL EĞİTİM SINIFI', d0: -20.8, d1: -19.0 },
  ];
  // East wing (x: -1.6..19.7): Ana Sınıfı, Fen Laboratuvarı 1, Teknoloji Tasarım Sınıfı + Far-end Elektrik Panosu
  const gfEastRooms = [
    { x0: -1.6, x1: 5.4, name: 'ANA SINIFI', d0: -0.6, d1: 1.2 },
    { x0: 5.4, x1: 12.6, name: 'FEN LABORATUVARI 1', d0: 6.4, d1: 8.2 },
    { x0: 12.6, x1: 19.7, name: 'TEKNOLOJİ TASARIM SINIFI', d0: 13.6, d1: 15.4 },
  ];

  const buildCorridorWallSegments = (
    rooms: { x0: number; x1: number; name: string; d0: number; d1: number }[],
    y0: number,
    yTop: number,
    isGF: boolean,
  ) => {
    for (const r of rooms) {
      if (r.d0 > r.x0) makeWall(r.x0, r.d0, y0, yTop, CZ - 0.14, CZ + 0.14, -1, isGF);
      if (r.x1 > r.d1) makeWall(r.d1, r.x1, y0, yTop, CZ - 0.14, CZ + 0.14, -1, isGF);
      addDoorFrame(r.d0, r.d1, y0, yTop, CZ);
      const signW = r.name.length > 14 ? 2.8 : r.name.length > 8 ? 2.1 : 1.3;
      addSign([r.name], (r.d0 + r.d1) / 2, y0 + 2.8, CZ + 0.18, signW, 0.36, 0);
      // Room divider on east side of room
      makeWall(r.x1 - 0.12, r.x1 + 0.12, y0, yTop, A.z0 + W, CZ - 0.14, -1, isGF);
    }
  };
  buildCorridorWallSegments(gfWestRooms, Y0, Y0_TOP, true);
  buildCorridorWallSegments(gfEastRooms, Y0, Y0_TOP, true);

  // Far-east corridor Elektrik Panosu (en uçta elektrik panosu!)
  boxMM(ctx, 19.35, 19.7, Y0 + 0.5, Y0 + 2.3, -21.2, -19.4, M.metalDark);
  addSign(['ELEKTRİK PANOSU', '⚡ DİKKAT'], 19.32, Y0 + 1.55, -20.3, 1.4, 0.55, -Math.PI / 2, '#f5c542', '#111827', '#111827');

  // Corridor DUYURULAR board & Indoor Atatürk Köşesi & "5. Sınıflar Nerede?" Danışma Panosu
  boxMM(ctx, 1.8, 5.2, Y0 + 0.95, Y0 + 2.45, CZ + 0.14, CZ + 0.17, M.wood, { collide: false });
  addSign(
    ['DUYURULAR', 'Bilim Fuarı: 2 Aralık', '6. Sınıflar 1. Katta • 7. Sınıflar 2. Katta', '5. Sınıflar Karşıdaki Küçük Binada'],
    3.5,
    Y0 + 1.7,
    CZ + 0.19,
    3.25,
    1.35,
    0,
    '#f5ead2',
    '#1e2c4a',
    '#6b4a2a',
  );
  boxMM(ctx, -24.5, -21.5, Y0 + 0.95, Y0 + 2.35, CZ + 0.14, CZ + 0.17, M.wood, { collide: false });
  addSign(['ATATÜRK KÖŞESİ', 'İstiklâl Marşı • Gençliğe Hitabe'], -23.0, Y0 + 1.65, CZ + 0.19, 2.8, 1.25, 0, '#5a1e22', '#f4e8ce', '#d4af37');

  // 4) BİLİŞİM TEKNOLOJİLERİ SINIFI (x: -33.4..-25.4, z: -29.7..-22.2, y = 0.6)
  // - Entrance at x = -26.7: Kemal Hoca's desk + Kemal Hoca + 3 students nearby
  // - Center: 5 old beige CRT computers
  // - Corners / Perimeter walls: 20 new sleek black flat-screen computers!
  const labLight = new THREE.PointLight(0xeef6ff, 12, 14, 1.3);
  labLight.position.set(-29.4, Y0 + 3.0, -26.0);
  ctx.root.add(labLight);

  // Kemal Hoca's desk right by the entrance
  boxMM(ctx, -27.4, -25.8, Y0, Y0 + 0.78, -24.2, -23.4, M.wood);
  const kemalLabPos = V(-26.6, Y0, -24.65);
  const bilisimStudents = [
    V(-27.8, Y0, -24.0),
    V(-26.6, Y0, -22.95),
    V(-25.85, Y0, -24.8),
  ];

  // Shared PC geometries & materials for crisp FPS
  const oldCrtGeo = new THREE.BoxGeometry(0.38, 0.34, 0.36);
  const oldCaseGeo = new THREE.BoxGeometry(0.42, 0.12, 0.38);
  const oldBeigeMat = new THREE.MeshStandardMaterial({ color: '#d4ccb8', roughness: 0.72 });
  const oldScreenMat = new THREE.MeshStandardMaterial({ color: '#1b3b36', emissive: '#14532d', emissiveIntensity: 0.45 });

  const newMonGeo = new THREE.BoxGeometry(0.46, 0.28, 0.04);
  const newStandGeo = new THREE.BoxGeometry(0.14, 0.14, 0.12);
  const newTowerGeo = new THREE.BoxGeometry(0.18, 0.38, 0.36);
  const newBlackMat = new THREE.MeshStandardMaterial({ color: '#181b22', roughness: 0.35, metalness: 0.35 });
  const newScreenMat = new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.55 });

  const placeOldPC = (x: number, z: number) => {
    const base = new THREE.Mesh(oldCaseGeo, oldBeigeMat);
    base.position.set(x, Y0 + 0.84, z);
    const crt = new THREE.Mesh(oldCrtGeo, oldBeigeMat);
    crt.position.set(x, Y0 + 1.07, z);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.24), oldScreenMat);
    scr.position.set(x, Y0 + 1.08, z + 0.185);
    ctx.root.add(base, crt, scr);
  };

  const placeNewPC = (x: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, Y0 + 0.78, z);
    g.rotation.y = rotY;
    const stand = new THREE.Mesh(newStandGeo, newBlackMat);
    stand.position.set(0, 0.07, 0);
    const mon = new THREE.Mesh(newMonGeo, newBlackMat);
    mon.position.set(0, 0.26, 0);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24), newScreenMat);
    scr.position.set(0, 0.26, 0.025);
    const tower = new THREE.Mesh(newTowerGeo, newBlackMat);
    tower.position.set(0.34, 0.19, 0.04);
    g.add(stand, mon, scr, tower);
    ctx.root.add(g);
  };

  // Center table with 5 old beige CRT computers
  boxMM(ctx, -31.4, -27.8, Y0, Y0 + 0.78, -26.5, -25.6, M.deskTop);
  for (let i = 0; i < 5; i++) {
    placeOldPC(-31.05 + i * 0.72, -26.05);
  }

  // Perimeter wall benches with 20 new flat-screen computers!
  // North wall bench (8 new PCs)
  boxMM(ctx, -33.1, -25.7, Y0, Y0 + 0.78, -29.55, -28.85, M.white);
  for (let i = 0; i < 8; i++) placeNewPC(-32.7 + i * 0.92, -29.2, 0);
  // West wall bench (6 new PCs)
  boxMM(ctx, -33.2, -32.5, Y0, Y0 + 0.78, -28.7, -23.0, M.white);
  for (let i = 0; i < 6; i++) placeNewPC(-32.85, -28.2 + i * 0.92, Math.PI / 2);
  // South-west & East corner benches (6 new PCs -> total 20 new PCs!)
  boxMM(ctx, -32.2, -28.6, Y0, Y0 + 0.78, -23.1, -22.5, M.white);
  for (let i = 0; i < 4; i++) placeNewPC(-31.8 + i * 0.88, -22.8, Math.PI);
  boxMM(ctx, -26.2, -25.6, Y0, Y0 + 0.78, -28.5, -26.3, M.white);
  for (let i = 0; i < 2; i++) placeNewPC(-25.9, -28.0 + i * 1.0, -Math.PI / 2);

  // =========================================================================
  // KAT 1 (y = 4.0) — 6. SINIFLAR KATI (6-A .. 6-M, including 6-F and full 6-G!)
  // =========================================================================
  const Y1 = FLOOR_Y_LEVELS[1];
  const Y1_TOP = Y1 + FLOOR_H;

  // Full walkable 6-G classroom on Kat 1 (x: -1.6..10.4, z: -29.7..-22.2, door on RIGHT corner x: 7.4..9.2!)
  const g6X0 = -1.6;
  const g6X1 = 10.4;
  const kat1Rooms = [
    { x0: -39.7, x1: -32.6, name: '6-A  •  6-B  •  6-C', d0: -37.2, d1: -35.4 },
    { x0: -32.6, x1: -25.5, name: '6-D  •  6-E', d0: -30.2, d1: -28.4 },
    { x0: -25.5, x1: -18.4, name: '6-F', d0: -23.2, d1: -21.4 },
    { x0: -14.8, x1: -5.2, name: '6-Ğ  •  6-H', d0: -10.9, d1: -9.1 },
    { x0: g6X0, x1: g6X1, name: '6-G', d0: g6X1 - 3.0, d1: g6X1 - 1.2 }, // Right-corner door!
    { x0: g6X1, x1: 19.7, name: '6-I  •  6-İ  •  6-J  •  6-K  •  6-L  •  6-M', d0: 12.0, d1: 13.8 },
  ];
  buildCorridorWallSegments(kat1Rooms, Y1, Y1_TOP, false);

  // 6-G Classroom interior (exact 3 cols x 5 rows seating, teacher desk on LEFT, dynamic blackboard!)
  const g6Cols = [g6X0 + 1.6, g6X0 + 5.8, g6X0 + 9.8]; // 0.0, 4.2, 8.2
  const g6Rows = [-27.4, -26.3, -25.2, -24.1, -23.0];
  const g6Desks: THREE.Vector3[] = [];
  for (const cx of g6Cols) {
    for (const rz of g6Rows) {
      g6Desks.push(V(cx, Y1, rz));
      ctx.collision.addBox(cx - 0.56, cx + 0.56, Y1, Y1 + 0.77, rz - 0.24, rz + 0.24);
    }
  }
  const dtGeo = new THREE.BoxGeometry(1.16, 0.05, 0.5);
  const dfGeo = new THREE.BoxGeometry(1.06, 0.7, 0.05);
  const seatGeo = new THREE.BoxGeometry(0.4, 0.04, 0.38);
  const backGeo = new THREE.BoxGeometry(0.4, 0.4, 0.04);
  const legGeo = new THREE.BoxGeometry(0.34, 0.42, 0.34);
  const mtx = new THREE.Matrix4(), o = new THREE.Vector3();
  const buildInst = (geo: THREE.BufferGeometry, mat: THREE.Material, pts: THREE.Vector3[], place: (p: THREE.Vector3, out: THREE.Vector3) => void) => {
    const im = new THREE.InstancedMesh(geo, mat, pts.length);
    pts.forEach((p, i) => { place(p, o); im.setMatrixAt(i, mtx.makeTranslation(o.x, o.y, o.z)); });
    im.castShadow = false;
    im.receiveShadow = true;
    ctx.root.add(im);
  };
  buildInst(dtGeo, M.deskTop, g6Desks, (p, out) => out.set(p.x, p.y + 0.745, p.z));
  buildInst(dfGeo, M.metalDark, g6Desks, (p, out) => out.set(p.x, p.y + 0.37, p.z - 0.2));
  const chairPts: THREE.Vector3[] = [];
  for (const p of g6Desks) {
    chairPts.push(V(p.x - 0.28, p.y, p.z + 0.5), V(p.x + 0.28, p.y, p.z + 0.5));
  }
  buildInst(seatGeo, M.chairBlue, chairPts, (p, out) => out.set(p.x, p.y + 0.44, p.z));
  buildInst(backGeo, M.chairBlue, chairPts, (p, out) => out.set(p.x, p.y + 0.66, p.z + 0.18));
  buildInst(legGeo, M.metalDark, chairPts, (p, out) => out.set(p.x, p.y + 0.21, p.z));

  const dynamicBoard = createDynamicBlackboard();
  const bb = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.5),
    new THREE.MeshStandardMaterial({ map: dynamicBoard.texture, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  );
  bb.position.set(g6X0 + 6.0, Y1 + 1.65, A.z0 + W + 0.03);
  ctx.root.add(bb);
  // Teacher desk on the LEFT side of 6-G
  boxMM(ctx, g6X0 + 0.6, g6X0 + 2.4, Y1, Y1 + 0.78, -29.1, -28.4, M.wood);
  const g6Light = new THREE.PointLight(0xfff5e0, 12, 16, 1.3);
  g6Light.position.set(g6X0 + 6, Y1 + 3.0, -25.8);
  ctx.root.add(g6Light);

  // =========================================================================
  // KAT 2 (y = 7.4) — 7. SINIFLAR KATI + ÖĞRETMENLER ODASI!
  // =========================================================================
  const Y2 = FLOOR_Y_LEVELS[2];
  const Y2_TOP = Y2 + FLOOR_H;
  const kat2Rooms = [
    { x0: -39.7, x1: -29.0, name: '7-A  •  7-B  •  7-C', d0: -35.0, d1: -33.2 },
    { x0: -29.0, x1: -18.4, name: '7-D  •  7-E', d0: -24.5, d1: -22.7 },
    { x0: -14.8, x1: -5.2, name: '7-F  •  7-G  •  7-H', d0: -10.9, d1: -9.1 },
    { x0: -1.6, x1: 8.0, name: '7. SINIFLAR ZÜMRE ODASI', d0: 1.4, d1: 3.2 },
    { x0: 8.0, x1: 19.7, name: 'ÖĞRETMENLER ODASI', d0: 9.5, d1: 11.3 },
  ];
  buildCorridorWallSegments(kat2Rooms, Y2, Y2_TOP, false);

  // Furnish Öğretmenler Odası on Kat 2 (7. Sınıflar Katı): conference table, 12 chairs & samovar!
  boxMM(ctx, 10.0, 18.0, Y2, Y2 + 0.78, -26.5, -24.5, M.woodLight);
  const samovar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.44, 12), M.metal);
  samovar.position.set(14.0, Y2 + 1.0, -25.5);
  ctx.root.add(samovar);
  const trSeatGeo = new THREE.BoxGeometry(0.46, 0.05, 0.44);
  for (const cx of [10.8, 12.4, 14.0, 15.6, 17.2]) {
    for (const cz of [-27.2, -23.8]) {
      const ch = new THREE.Mesh(trSeatGeo, M.chairBlue);
      ch.position.set(cx, Y2 + 0.44, cz);
      ctx.root.add(ch);
    }
  }
  for (const cz of [-26.1, -24.9]) {
    const ch = new THREE.Mesh(trSeatGeo, M.chairBlue);
    ch.position.set(18.6, Y2 + 0.44, cz);
    ctx.root.add(ch);
  }
  const trLight = new THREE.PointLight(0xfff4df, 12, 16, 1.3);
  trLight.position.set(14.0, Y2 + 3.0, -25.5);
  ctx.root.add(trLight);

  // =========================================================================
  // KAT 3 (y = 10.8) — 8. SINIFLAR KATI + MÜDÜR ODASI
  // =========================================================================
  const Y3 = FLOOR_Y_LEVELS[3];
  const Y3_TOP = Y3 + FLOOR_H;
  const kat3Rooms = [
    { x0: -39.7, x1: -29.0, name: '8-A  •  8-B  •  8-C', d0: -35.0, d1: -33.2 },
    { x0: -29.0, x1: -18.4, name: '8-D  •  8-E', d0: -24.5, d1: -22.7 },
    { x0: -14.8, x1: -5.2, name: 'MÜDÜR ODASI', d0: -10.9, d1: -9.1 },
    { x0: -1.6, x1: 19.7, name: '8-F  •  8-G  •  8-H', d0: 4.0, d1: 5.8 },
  ];
  buildCorridorWallSegments(kat3Rooms, Y3, Y3_TOP, false);

  // =========================================================================
  // KAT 4 (y = 14.2) — EN ÜST KAT: MESCİT
  // =========================================================================
  const Y4 = FLOOR_Y_LEVELS[4];
  const Y4_TOP = Y4 + FLOOR_H;
  const kat4Rooms = [
    { x0: -14.8, x1: -5.2, name: 'MESCİT', d0: -11.0, d1: -9.0 },
  ];
  buildCorridorWallSegments(kat4Rooms, Y4, Y4_TOP, false);
  // Green carpet & mihrap plaque inside Mescit
  const mescitCarpet = new THREE.MeshStandardMaterial({ color: '#0f6a5c', roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  groundPlane(ctx, -14.5, -5.5, -29.5, -22.4, Y4 + 0.015, mescitCarpet, 0);
  addSign(['MESCİT', 'Kıble • Huzur Köşesi'], -10.0, Y4 + 1.85, -29.65, 2.6, 1.0, 0, '#124e53', '#f4df9e', '#d9b14a');

  // Roof deck & non-overlapping parapets
  boxMM(ctx, A.x0, A.x1, ROOF, ROOF + 0.28, A.z0, A.z1, M.roof, { collide: false });
  // Side Wing B architectural block
  const bShellMats = [M.terracotta, M.terracotta, M.roof, M.ceiling, M.terracotta, M.terracotta];
  boxMM(ctx, B.x0, B.x1, 0, FLOOR + FLOOR_H, B.z0, B.z1, extBrick, {}, worldUVBox(B.x1 - B.x0, FLOOR + FLOOR_H, B.z1 - B.z0, BAY, FLOOR_H));
  boxMM(ctx, B.x0, B.x1, FLOOR + FLOOR_H, ROOF, B.z0, B.z1, bShellMats, { collide: false }, worldUVBox(B.x1 - B.x0, ROOF - (FLOOR + FLOOR_H), B.z1 - B.z0, BAY, FLOOR_H));
  ctx.collision.addBox(B.x0, B.x1, FLOOR + FLOOR_H, ROOF, B.z0, B.z1);

  const par = (x0: number, x1: number, z0: number, z1: number) => boxMM(ctx, x0, x1, ROOF + 0.28, ROOF + 0.95, z0, z1, M.parapet, { collide: false });
  par(A.x0, B.x1, A.z0, A.z0 + 0.3);
  par(A.x0, B.x0, A.z1 - 0.3, A.z1);
  par(A.x0, A.x0 + 0.3, A.z0 + 0.3, A.z1 - 0.3);
  par(B.x1 - 0.3, B.x1, B.z0 + 0.3, B.z1 - 0.3);
  par(B.x0, B.x1, B.z1 - 0.3, B.z1);

  // ---------------------------------------------------------------- Stepped Main Entrance (x: -14.5..-5.5)
  const E = { x0: -14.5, x1: -5.5 };
  boxMM(ctx, E.x0, E.x1, 0, FLOOR, A.z1 + 0.005, -13.6, M.stone);
  boxMM(ctx, E.x0, E.x1, 0, 0.4, -13.6, -13.0, M.concrete);
  boxMM(ctx, E.x0, E.x1, 0, 0.2, -13.0, -12.4, M.concrete);
  boxMM(ctx, E.x0 - 0.2, E.x1 + 0.2, Y0_TOP - 0.1, Y0_TOP + 0.38, A.z1 + 0.01, -12.2, M.white, { collide: false });
  boxMM(ctx, E.x0 + 0.2, E.x0 + 0.8, 0.205, Y0_TOP - 0.105, -12.95, -12.42, M.brick, {}, worldUVBox(0.6, Y0_TOP - 0.31, 0.53, 1.8, 1.8));
  boxMM(ctx, E.x1 - 0.8, E.x1 - 0.2, 0.205, Y0_TOP - 0.105, -12.95, -12.42, M.brick, {}, worldUVBox(0.6, Y0_TOP - 0.31, 0.53, 1.8, 1.8));

  addSign(
    ['HASAN ŞÜKRAN SARUHAN ORTAOKULU', 'ATAKENT MAHALLESİ • ETİMESGUT / ANKARA'],
    (E.x0 + E.x1) / 2,
    Y0_TOP + 1.15,
    A.z1 + 0.08,
    8.6,
    1.3,
    0,
    '#f6f2e8',
    '#16326b',
    '#16326b',
  );
  addSign(['TÜRKİYE CUMHURİYETİ MİLLÎ EĞİTİM BAKANLIĞI'], (E.x0 + E.x1) / 2, Y0_TOP + 0.14, -12.16, 4.2, 0.44, 0, '#c8102e', '#ffffff');

  // ---------------------------------------------------------------- Perimeter Fence & Gate
  const fenceTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(6, 0, 7, 128); g.fillRect(38, 0, 7, 128);
    g.fillRect(0, 6, 64, 6); g.fillRect(0, 116, 64, 6);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    return t;
  })();
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#3d5a4c', alphaMap: fenceTex, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.45 });
  fenceMat.map = fenceTex;
  const fence = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const t = 0.15;
    const bx0 = alongX ? Math.min(x0, x1) : x0 - t, bx1 = alongX ? Math.max(x0, x1) : x0 + t;
    const bz0 = alongX ? z0 - t : Math.min(z0, z1), bz1 = alongX ? z0 + t : Math.max(z0, z1);
    boxMM(ctx, bx0, bx1, 0, 0.55, bz0, bz1, M.concrete, { seeThrough: true });
    ctx.collision.addBox(bx0, bx1, 0.55, 2.2, bz0, bz1, { seeThrough: true });
    const g = new THREE.PlaneGeometry(len, 1.65);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * len) / 0.5);
    const p = new THREE.Mesh(g, fenceMat);
    p.position.set((x0 + x1) / 2, 0.55 + 0.825, (z0 + z1) / 2);
    if (!alongX) p.rotation.y = Math.PI / 2;
    ctx.root.add(p);
  };
  fence(LOT.x0, LOT.z1, -14, LOT.z1);
  fence(-2, LOT.z1, LOT.x1, LOT.z1);
  fence(LOT.x0, LOT.z0, LOT.x1, LOT.z0);
  fence(LOT.x0, LOT.z0, LOT.x0, -12);
  fence(LOT.x0, -6, LOT.x0, LOT.z1);
  fence(LOT.x1, LOT.z0, LOT.x1, 14);
  fence(LOT.x1, 20, LOT.x1, LOT.z1);
  const pillar = (x: number, z: number) =>
    boxMM(ctx, x - 0.35, x + 0.35, 0, 3.6, z - 0.35, z + 0.35, M.brick, {}, worldUVBox(0.7, 3.6, 0.7, 1.8, 1.8));
  pillar(-14.3, LOT.z1); pillar(-1.7, LOT.z1); pillar(LOT.x0, -12.3); pillar(LOT.x0, -5.7); pillar(LOT.x1, 13.7); pillar(LOT.x1, 20.3);
  boxMM(ctx, -14.6, -1.4, 3.6, 4.5, LOT.z1 - 0.25, LOT.z1 + 0.25, M.metalDark, { collide: false });
  addSign(['HASAN ŞÜKRAN SARUHAN ORTAOKULU'], -8, 4.05, LOT.z1 + 0.27, 12.6, 0.8, 0, '#16326b', '#ffffff');
  addSign(['HASAN ŞÜKRAN SARUHAN ORTAOKULU'], -8, 4.05, LOT.z1 - 0.27, 12.6, 0.8, Math.PI, '#16326b', '#ffffff');

  // ---------------------------------------------------------------- Basketball Hoops + 2 Facing Football Goals (Futbol Kaleleri)!
  for (const [z, dir] of [[1.6, 1], [24.4, -1]] as const) {
    boxMM(ctx, -34.1, -33.9, 0, 3.4, z - 0.1, z + 0.1, M.metal);
    boxMM(ctx, -34.9, -33.1, 2.9, 4.0, z + dir * 0.4 - 0.04, z + dir * 0.4 + 0.04, M.white, { collide: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 6, 16), M.red);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-34, 3.05, z + dir * 0.7);
    ctx.root.add(ring);
  }

  // Two facing 3D Football Goals in the school's east yard (x: 2..18, z: 4.5..21.5)
  const netMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', transparent: true, opacity: 0.42, side: THREE.DoubleSide, roughness: 0.9 });
  const buildFootballGoal = (gx: number, gz: number, dirZ: 1 | -1) => {
    const gw = 3.6;
    const gh = 2.15;
    const gd = 1.15;
    // Left & right upright posts + crossbar
    boxMM(ctx, gx - gw / 2 - 0.05, gx - gw / 2 + 0.05, 0, gh, gz - 0.05, gz + 0.05, M.white);
    boxMM(ctx, gx + gw / 2 - 0.05, gx + gw / 2 + 0.05, 0, gh, gz - 0.05, gz + 0.05, M.white);
    boxMM(ctx, gx - gw / 2 - 0.05, gx + gw / 2 + 0.05, gh - 0.05, gh + 0.05, gz - 0.05, gz + 0.05, M.white, { collide: false });
    // Rear frame & net
    const backZ = gz - dirZ * gd;
    boxMM(ctx, gx - gw / 2, gx + gw / 2, 0, 0.08, backZ - 0.04, backZ + 0.04, M.white, { collide: false });
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), netMat);
    backNet.position.set(gx, gh / 2, backZ);
    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(gx, gh, (gz + backZ) / 2);
    const sideL = new THREE.Mesh(new THREE.PlaneGeometry(gd, gh), netMat);
    sideL.rotation.y = Math.PI / 2;
    sideL.position.set(gx - gw / 2, gh / 2, (gz + backZ) / 2);
    const sideR = sideL.clone();
    sideR.position.x = gx + gw / 2;
    ctx.root.add(backNet, topNet, sideL, sideR);
  };
  buildFootballGoal(9.5, 4.8, 1);
  buildFootballGoal(9.5, 21.8, -1);

  // ---------------------------------------------------------------- Atatürk Köşesi & Bayrak Direği
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#ece9e2', roughness: 0.32, metalness: 0.05 });
  const marbleTrimMat = new THREE.MeshStandardMaterial({ color: '#c7c1b6', roughness: 0.5 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: '#a87d44', roughness: 0.3, metalness: 0.78 });
  boxMM(ctx, -24.2, -19.8, 0, 0.14, -12.6, -9.8, marbleTrimMat, { collide: false });
  boxMM(ctx, -24.0, -20.0, 0.14, 0.18, -12.4, -10.0, marbleMat, { collide: false });
  const bx = -22.6, bz = -11.2;
  boxMM(ctx, bx - 0.58, bx + 0.58, 0.18, 1.52, bz - 0.58, bz + 0.58, marbleMat, { tag: 'ataturk-pedestal' });
  addSign(['MUSTAFA KEMAL', 'ATATÜRK', 'NE MUTLU TÜRKÜM DİYENE'], bx, 0.9, bz + 0.6, 0.96, 0.76, 0, '#262320', '#e9cfa0', '#c49b52');
  const bustGroup = new THREE.Group();
  bustGroup.position.set(bx, 1.56, bz);
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.24), bronzeMat);
  shoulders.position.y = 0.26;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), bronzeMat);
  head.position.set(0, 0.62, 0.01);
  bustGroup.add(shoulders, head);
  ctx.root.add(bustGroup);

  const fx = -20.6, fz = -11.2;
  boxMM(ctx, fx - 0.25, fx + 0.25, 0.18, 0.56, fz - 0.25, fz + 0.25, marbleTrimMat);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 10, 8), M.metal);
  pole.position.set(fx, 5.18, fz);
  ctx.root.add(pole);
  const flagGeo = new THREE.PlaneGeometry(2.4, 1.6, 16, 8);
  flagGeo.translate(1.2, 0, 0);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.8 }));
  flag.position.set(fx + 0.05, 9.15, fz);
  ctx.root.add(flag);
  const fpos = flagGeo.attributes.position as THREE.BufferAttribute;
  const base = Float32Array.from(fpos.array as Float32Array);
  ctx.updaters.push((t) => {
    for (let i = 0; i < fpos.count; i++) {
      const x = base[i * 3];
      fpos.setZ(i, Math.sin(x * 2.2 - t * 5) * 0.16 * x + Math.sin(base[i * 3 + 1] * 3 + t * 3) * 0.04 * x);
    }
    fpos.needsUpdate = true;
  });

  // ---------------------------------------------------------------- Reference 5. Sınıflar Building (Across the road from school!)
  {
    const R5 = { x0: -26, x1: -10, z0: 45, z1: 54 };
    boxMM(ctx, R5.x0, R5.x1, 0, 2.1, R5.z0, R5.z1, M.brick, {}, worldUVBox(16, 2.1, 9, 2.2, 2.2));
    boxMM(ctx, R5.x0, R5.x1, 2.1, 6.6, R5.z0, R5.z1, M.interiorUpper, {}, worldUVBox(16, 4.5, 9, 3, 2.4));
    const r5Roof = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1), new THREE.MeshStandardMaterial({ color: '#a8452c', roughness: 0.78, flatShading: true }));
    r5Roof.rotation.y = Math.PI / 4;
    r5Roof.scale.set(16.8, 2.4, 9.8);
    r5Roof.position.set(-18, 7.8, 49.5);
    ctx.root.add(r5Roof);
    addSign(['5. SINIFLAR BİNASI', 'Hasan Şükran Saruhan Ortaokulu'], -18, 3.2, R5.z0 - 0.08, 6.2, 0.9, Math.PI, '#9b3f2e', '#fff8ec', '#f5c542');
    ctx.map.push({ x0: R5.x0, z0: R5.z0, x1: R5.x1, z1: R5.z1, color: '#d48b6a', layer: 5, label: '5. SINIFLAR' });
  }

  // Trees, bushes, benches
  for (let x = LOT.x0 + 3; x < LOT.x1 - 2; x += 7) {
    if (x > -17 && x < 1) continue;
    ctx.props.addTree(x, LOT.z1 - 1.6, 0.9 + Math.random() * 0.3);
  }
  const bush = (x: number, z: number, s = 1) => {
    ctx.props.addBush(x, z, s);
    ctx.hideSpots.push({ pos: V(x, 0, z), radius: 1.25 * s });
  };
  [-2, 1.5, 5, 8.5].forEach((z) => bush(LOT.x0 + 1.6, z, 1.1));
  bush(-28.0, -14.8); bush(-31.0, -14.8); bush(-1.8, -14.8); bush(1.4, -14.8);
  ctx.props.addBench(0, LOT.z1 - 2.8, Math.PI);
  ctx.props.addBench(18, LOT.z1 - 2.8, Math.PI);

  // ---------------------------------------------------------------- Zones
  ctx.zones.push(
    { id: 'kantin', label: 'Okul Kantini', minX: -14.8, maxX: -5.2, minZ: -29.8, maxZ: CZ, school: true },
    { id: 'bilisim', label: 'Bilişim Teknolojileri Sınıfı', minX: -33.4, maxX: -25.4, minZ: -29.8, maxZ: CZ, school: true },
    { id: '6g', label: '6-G Sınıfı (1. Kat)', minX: g6X0, maxX: g6X1, minZ: -29.8, maxZ: CZ, school: true },
    { id: 'teachers', label: 'Öğretmenler Odası (2. Kat)', minX: 8.0, maxX: 19.7, minZ: -29.8, maxZ: CZ, school: true },
    { id: 'corridor', label: 'Okul İçi Koridor', minX: A.x0, maxX: A.x1, minZ: A.z0, maxZ: A.z1, school: true },
    { id: 'school', label: 'Okul Bahçesi', minX: LOT.x0, maxX: LOT.x1, minZ: LOT.z0, maxZ: LOT.z1, school: true },
  );

  return {
    gate: V(-8, 0, LOT.z1),
    entrance: V(-10, Y0, -15.0),
    lobby: V(-10, Y0, -19.8),
    desk6G: V(g6Cols[0] - 0.28, Y1, g6Rows[3] + 0.5),
    sefaSeat: V(g6Cols[0] + 0.28, Y1, g6Rows[3] + 0.5),
    betulSeat: V(g6Cols[1] + 0.28, Y1, g6Rows[2] + 0.5),
    lenaSeat: V(g6Cols[1] - 0.28, Y1, g6Rows[2] + 0.5),
    ihsanSeat: V(g6Cols[2] - 0.28, Y1, g6Rows[3] + 0.5),
    teacherSpot: V(g6X0 + 2.9, Y1, -28.6),
    blackboard: dynamicBoard,
    kantin: V(-10.0, Y0, -24.4),
    sadikPos: V(-10.0, Y0, -27.2),
    bilisimSpot: V(-29.5, Y0, -26.0),
    kemalLabPos,
    bilisimStudents,
    elevatorSpots,
    infoBoardSpot: V(3.5, Y0, -20.5),
    teachersRoomFloorY: Y2,
    class6GFloorY: Y1,
    detention: V(-10, Y0, -19.5),
    pages: [V(-22, 0, -35.5), V(39.5, 0, -18), V(-40.5, 0, 21.5)],
    patrolPrincipal: [V(-10, 0, -8.2), V(-26, 0, -7.0), V(-22, 0, 12), V(-8, 0, 21), V(18, 0, 18), V(18, 0, -6)],
    patrolBulent: [V(-36, Y0, -20.2), V(-10, Y0, -20.2), V(16, Y0, -20.2), V(-10, Y0, -20.2)],
    patrolRagip: [V(-8, 0, 21), V(38, 0, 21), V(39, 0, 16), V(39, 0, -35), V(-44, 0, -35), V(-44, 0, -9), V(-30, 0, 21)],
  };
}
