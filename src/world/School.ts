import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { materials } from './materials';
import { createDynamicBlackboard, flagTexture, signTexture, worldUVBox, yardTexture, type DynamicBlackboard } from './textures';
import { boxMM, groundPlane, type WorldContext } from './types';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface SchoolSpots {
  gate: THREE.Vector3;
  eylulSpot: THREE.Vector3;
  serapMemorial: THREE.Vector3;
  setMemorialFlowers: (count: number) => void;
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
  chessTable: THREE.Vector3;
  footballCenter: THREE.Vector3;
  elevatorSpots: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  detention: THREE.Vector3;
  pages: THREE.Vector3[];
  patrolPrincipal: THREE.Vector3[];
  patrolBulent: THREE.Vector3[];
  patrolRagip: THREE.Vector3[];
}

// Building constants (metres)
const FLOOR = 0.6; // ground-floor slab height (building sits on a plinth)
const GF_TOP = 4.0; // top of ground floor
const FLOOR_H = 3.4;
const UPPER_FLOORS = 4; // => 5 storeys total
const ROOF = GF_TOP + FLOOR_H * UPPER_FLOORS; // 17.6
const BAY = 3.6; // window bay width

// Wing A (long wing, faces the yard to the south) and wing B (short wing, faces the yard to the west)
const A = { x0: -40, x1: 20, z0: -30, z1: -16 };
const B = { x0: 20, x1: 34, z0: -30, z1: 12 };
// School lot
export const LOT = { x0: -48, x1: 44, z0: -40, z1: 26 };

/**
 * Hasan Şükran Saruhan Ortaokulu, reconstructed from the reference photo:
 * L-shaped 5-storey block, warm terracotta upper facades, dark burgundy brick base,
 * rows of white-framed windows, stepped/recessed main entrance with signage + stairs,
 * and a wide yard with painted markings. Ground floor of wing A is fully walkable.
 */
export function buildSchool(ctx: WorldContext): SchoolSpots {
  const M = materials();
  const W = 0.3; // wall thickness

  // ---------------------------------------------------------------- lot ground + yard
  groundPlane(ctx, LOT.x0, LOT.x1, LOT.z0, LOT.z1, 0.004, M.lotConcrete, 2);
  const yw = A.x1 - LOT.x0, yh = LOT.z1 - A.z1; // 68 x 42
  const yardMat = new THREE.MeshStandardMaterial({ map: yardTexture(yw, yh), roughness: 0.88 });
  groundPlane(ctx, LOT.x0, A.x1, A.z1, LOT.z1, 0.012, yardMat, 0);
  ctx.map.push(
    { x0: LOT.x0, z0: LOT.z0, x1: LOT.x1, z1: LOT.z1, color: '#9a958c', layer: 2 },
    { x0: -44, z0: 2, x1: -24, z1: 24, color: '#a85a42', layer: 3 },
    { x0: 0, z0: -4, x1: 16, z1: 16, color: '#8f969d', layer: 3, label: 'FUTBOL' },
    { x0: -19.2, z0: -4.2, x1: -15.2, z1: -0.2, color: '#15803d', layer: 4, label: 'YILBAŞI' },
    { x0: A.x0, z0: A.z0, x1: A.x1, z1: A.z1, color: '#c06646', layer: 5, label: 'OKUL' },
    { x0: B.x0, z0: B.z0, x1: B.x1, z1: B.z1, color: '#c06646', layer: 5 },
  );

  // ---------------------------------------------------------------- materials per face
  const ext = M.brickWindows, int = M.interior;
  const faces = (out: number): THREE.Material[] => {
    const arr: THREE.Material[] = [int, int, M.stone, M.stone, int, int];
    if (out >= 0) arr[out] = ext;
    return arr;
  };
  const wall = (x0: number, x1: number, z0: number, z1: number, out: number) =>
    boxMM(ctx, x0, x1, FLOOR, GF_TOP, z0, z1, faces(out), {}, worldUVBox(x1 - x0, GF_TOP - FLOOR, z1 - z0, BAY, FLOOR_H));

  // ---------------------------------------------------------------- WING A ground floor (walkable)
  boxMM(ctx, A.x0, A.x1, 0, FLOOR, A.z0, A.z1, M.stone); // plinth / slab
  groundPlane(ctx, A.x0 + W, A.x1 - W, A.z0 + W, A.z1 - W, FLOOR + 0.008, M.floorTile, 1.2);
  // exterior walls ( +x=0, -x=1, +z=4, -z=5 ) — corners trimmed cleanly so zero walls overlap
  const doorA = { x0: -13, x1: -7 };
  wall(A.x0, doorA.x0, A.z1 - W, A.z1, 4);
  wall(doorA.x1, A.x1, A.z1 - W, A.z1, 4);
  wall(A.x0, A.x1, A.z0, A.z0 + W, 5);
  wall(A.x0, A.x0 + W, A.z0 + W, -20.5, 1);
  wall(A.x0, A.x0 + W, -17.5, A.z1 - W, 1);
  // West side doorway header (clean brick outside, cream plaster inside — no open gap at top)
  boxMM(
    ctx,
    A.x0,
    A.x0 + W,
    3.0,
    GF_TOP,
    -20.5,
    -17.5,
    [M.interiorUpper, M.brick, M.stone, M.stone, M.stone, M.stone],
    { collide: false },
    worldUVBox(W, GF_TOP - 3.0, 3.0, 1.8, 1.8),
  );
  // East end of Wing A opens directly into:
  // - Öğretmenler Odası extension (z: -29.7..-21.15, seamlessly merged into x: 8..34!)
  // - Indoor Kantin archway (z: -20.85..-17.0)
  wall(A.x1 - W, A.x1, -21.15, -20.85, -1);
  wall(A.x1 - W, A.x1, -17.0, A.z1 - W, -1);
  boxMM(ctx, A.x1 - W - 0.04, A.x1 + W + 0.04, FLOOR, 2.94, -20.94, -20.84, M.wood, { collide: false });
  boxMM(ctx, A.x1 - W - 0.04, A.x1 + W + 0.04, FLOOR, 2.94, -17.02, -16.92, M.wood, { collide: false });
  boxMM(ctx, A.x1 - W - 0.04, A.x1 + W + 0.04, 2.94, 3.04, -20.94, -16.92, M.wood, { collide: false });
  boxMM(ctx, A.x1 - W + 0.008, A.x1 + W - 0.008, 3.04, GF_TOP - 0.004, -20.84, -17.02, M.interiorUpper, { collide: false });
  const kantinArchSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.52),
    new THREE.MeshStandardMaterial({
      map: signTexture(['OKUL KANTİNİ →'], { w: 560, h: 112, bg: '#f2c230', fg: '#2a1d10', border: '#8a5a35' }),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  kantinArchSign.position.set(A.x1 - W - 0.06, 3.46, -18.92);
  kantinArchSign.rotation.y = -Math.PI / 2;
  ctx.root.add(kantinArchSign);
  // west side door steps
  boxMM(ctx, A.x0 - 1.2, A.x0, 0, 0.4, -20.5, -17.5, M.concrete);
  boxMM(ctx, A.x0 - 2.4, A.x0 - 1.2, 0, 0.2, -20.5, -17.5, M.concrete);

  // corridor wall with classroom doors
  const rooms = [
    { x0: -40, x1: -28, name: '8/N' },
    { x0: -28, x1: -16, name: 'AKIL OYUNLARI' },
    { x0: -16, x1: -4, name: 'MÜDÜR ODASI' },
    { x0: -4, x1: 8, name: '6-G' },
    { x0: 8, x1: 20, name: 'ÖĞRETMENLER ODASI' },
  ];
  const CZ = -21; // corridor wall centre
  let cursor = A.x0 + W;
  for (const r of rooms) {
    // 6-G door sits on the right (east) corner; other rooms on their left corner
    const d0 = r.name === '6-G' ? r.x1 - 3.3 : r.x0 + 1.5;
    const d1 = d0 + 1.8;
    if (d0 > cursor) wall(cursor, d0, CZ - 0.15, CZ + 0.15, -1);
    cursor = d1;
    // door sign (clean offset + polygonOffset to prevent any wall shimmer)
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(r.name.length > 4 ? 2.2 : 1.1, 0.32),
      new THREE.MeshStandardMaterial({
        map: signTexture([r.name], { w: r.name.length > 4 ? 512 : 256, h: 72, bg: '#1d3a6b', fg: '#ffffff' }),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    sign.position.set((d0 + d1) / 2, 3.46, CZ + 0.175);
    ctx.root.add(sign);
    // door frame: jambs step 2cm inside doorway & stop below header so zero coplanar faces touch wall or header
    boxMM(ctx, d0 - 0.085, d0 + 0.02, FLOOR, 2.92, CZ - 0.195, CZ + 0.195, M.wood, { collide: false });
    boxMM(ctx, d1 - 0.02, d1 + 0.085, FLOOR, 2.92, CZ - 0.195, CZ + 0.195, M.wood, { collide: false });
    boxMM(ctx, d0 - 0.085, d1 + 0.085, 2.92, 3.02, CZ - 0.195, CZ + 0.195, M.wood, { collide: false });
    // overhead door fill (inset cleanly between walls & above header: zero z-fighting)
    boxMM(ctx, d0 + 0.004, d1 - 0.004, 3.02, GF_TOP - 0.004, CZ - 0.146, CZ + 0.146, M.interiorUpper, { collide: false });
  }
  wall(cursor, A.x1 - W, CZ - 0.15, CZ + 0.15, -1);
  for (const x of [-28, -16, -4, 8]) wall(x - 0.15, x + 0.15, A.z0 + W + 0.004, CZ - 0.154, -1);

  // ceiling lights
  const panel = (x: number, z: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.4), M.lightPanel);
    p.rotation.x = Math.PI / 2;
    p.position.set(x, GF_TOP - 0.02, z);
    ctx.root.add(p);
  };
  for (let x = -36; x < 19; x += 6) panel(x, -18.6);
  for (const r of rooms) for (const dz of [-27.5, -24]) { panel(r.x0 + 4, dz); panel(r.x0 + 8, dz); }
  for (const lx of [23, 27, 31]) for (const lz of [-27.5, -24]) panel(lx, lz);
  const corridorLight = new THREE.PointLight(0xfff4e0, 14, 34, 1.4);
  corridorLight.position.set(-10, 3.6, -18.6);
  const classLight = new THREE.PointLight(0xfff4e0, 10, 16, 1.4);
  classLight.position.set(2, 3.6, -25.5);
  const class8NLight = new THREE.PointLight(0xfff4e0, 10, 16, 1.4);
  class8NLight.position.set(-34, 3.6, -25.5);
  const trLightA = new THREE.PointLight(0xfff4e0, 12, 22, 1.4);
  trLightA.position.set(15, 3.6, -25.5);
  const trLightB = new THREE.PointLight(0xfff4e0, 12, 22, 1.4);
  trLightB.position.set(27, 3.6, -25.5);
  ctx.root.add(corridorLight, classLight, class8NLight, trLightA, trLightB);

  // lockers + notice board along the corridor
  for (let x = -38; x < -15; x += 1.0) {
    if (x > -14.5) break;
    boxMM(ctx, x, x + 0.95, FLOOR, FLOOR + 1.9, A.z1 - W - 0.5, A.z1 - W, M.locker, { collide: false });
  }
  ctx.collision.addBox(-38, -15.05, FLOOR, FLOOR + 1.9, A.z1 - W - 0.5, A.z1 - W);
  // Notice board centered cleanly on the solid wall between Öğretmenler Odası door (11.3) and Kantin arch (19.7)
  boxMM(ctx, 13.42, 16.98, 1.58, 3.18, CZ + 0.15, CZ + 0.18, M.wood, { collide: false });
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 1.45),
    new THREE.MeshStandardMaterial({
      map: signTexture(
        ['DUYURULAR', 'Bilim Fuarı: 2 Aralık', 'Satranç Turnuvası • Kütüphane', '6-G Ders Programı Güncel'],
        { w: 1088, h: 464, bg: '#f5ead2', fg: '#1e2c4a', border: '#6b4a2a' },
      ),
      roughness: 0.78,
    }),
  );
  board.position.set(15.2, 2.38, CZ + 0.19);
  ctx.root.add(board);

  // Corridor architectural polish: dark baseboards (süpürgelik), school bulletin boards, wall clocks,
  // fire extinguishers & trash bins — built with shared geometries/materials for rock-solid mobile FPS!
  {
    const baseMat = M.metalDark;
    // Slim dark baseboards along corridor north & south walls
    boxMM(ctx, A.x0 + W, doorA.x0, FLOOR, FLOOR + 0.12, A.z1 - W - 0.03, A.z1 - W + 0.01, baseMat, { collide: false, cast: false });
    boxMM(ctx, doorA.x1, A.x1 - W, FLOOR, FLOOR + 0.12, A.z1 - W - 0.03, A.z1 - W + 0.01, baseMat, { collide: false, cast: false });
    boxMM(ctx, A.x0 + W, A.x1 - W, FLOOR, FLOOR + 0.12, CZ + 0.15, CZ + 0.185, baseMat, { collide: false, cast: false });

    // Shared geometries for corridor wall clocks, fire extinguishers & trash bins
    const clkGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.05, 16);
    const clkMat = new THREE.MeshStandardMaterial({
      map: signTexture(['10:15'], { w: 200, h: 200, bg: '#f8f5ef', fg: '#1e2430', border: '#2f3b4c' }),
    });
    for (const cx of [-21.8, 1.8]) {
      const clk = new THREE.Mesh(clkGeo, clkMat);
      clk.rotation.x = Math.PI / 2;
      clk.position.set(cx, 3.05, CZ + 0.19);
      ctx.root.add(clk);
    }

    // Secondary school bulletin board (west corridor)
    boxMM(ctx, -23.72, -20.28, 1.65, 3.0, CZ + 0.15, CZ + 0.18, M.wood, { collide: false, cast: false });
    const infoBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.25, 1.22),
      new THREE.MeshStandardMaterial({
        map: signTexture(
          ['ATAKENT • OKUL PANOSU', 'Kitap Okuma Haftası', 'Satranç & Akıl Oyunları Kulübü'],
          { w: 720, h: 280, bg: '#f1e9d8', fg: '#1f2d45', border: '#5c4028' },
        ),
        roughness: 0.8,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    infoBoard.position.set(-22.0, 2.32, CZ + 0.19);
    ctx.root.add(infoBoard);

    // 3 Fire Extinguishers (shared cylinder + nozzle geometry)
    const extBodyGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.56, 10);
    const extTopGeo = new THREE.CylinderGeometry(0.035, 0.055, 0.12, 8);
    const extBodyMat = M.red;
    for (const ex of [-27.8, 7.6, 19.35]) {
      const body = new THREE.Mesh(extBodyGeo, extBodyMat);
      body.position.set(ex, FLOOR + 0.28, A.z1 - W - 0.18);
      const top = new THREE.Mesh(extTopGeo, M.metalDark);
      top.position.set(ex, FLOOR + 0.62, A.z1 - W - 0.18);
      ctx.root.add(body, top);
    }

    // 3 Corridor Trash Bins (shared geometry)
    const binGeo = new THREE.CylinderGeometry(0.18, 0.15, 0.52, 10);
    const rimGeo = new THREE.TorusGeometry(0.18, 0.025, 6, 14);
    for (const bx of [-15.2, -3.4, 17.9]) {
      const bin = new THREE.Mesh(binGeo, M.metal);
      bin.position.set(bx, FLOOR + 0.26, A.z1 - W - 0.28);
      const rim = new THREE.Mesh(rimGeo, M.metalDark);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(bx, FLOOR + 0.52, A.z1 - W - 0.28);
      ctx.root.add(bin, rim);
    }
  }

  // Mirror in the corridor (you can see your streetwear outfit here)
  const mirror = new Reflector(new THREE.PlaneGeometry(2.6, 1.9), {
    textureWidth: 512, textureHeight: 380, color: 0xb8c4c8, clipBias: 0.003,
  });
  mirror.position.set(4, 1.85, A.z1 - W - 0.02);
  mirror.rotation.y = Math.PI;
  const camLayers = (mirror as unknown as { camera?: THREE.Camera }).camera;
  camLayers?.layers.enableAll();
  ctx.root.add(mirror);
  boxMM(ctx, 2.6, 5.4, 0.85, 2.85, A.z1 - W - 0.03, A.z1 - W, M.metalDark, { collide: false, cast: false });
  const mirrorPos = mirror.position.clone();
  ctx.updaters.push(() => {
    const v = ctx.viewer;
    mirror.visible = v.distanceTo(mirrorPos) < 16 && v.z < A.z1 && v.z > A.z0;
  });

  // ---------------------------------------------------------------- 6-G classroom (3 cols x 5 rows, double chairs)
  const g6 = rooms[3];
  const g6Cols = [-2.4, 1.8, 5.8]; // Cam Kenarı (Sol), Orta Sıra, Duvar Kenarı (Sağ)
  const g6Rows = [-27.2, -26.05, -24.9, -23.75, -22.6];
  const g6Desks: THREE.Vector3[] = [];
  // 8/N classroom (rooms[0]: x -40..-28; 13 double desks = 26 seats: 4 left, 5 middle, 4 right; doorway clear!)
  const n8 = rooms[0];
  const n8Cols = [-37.8, -34.0, -30.2];
  const n8Rows = [-27.2, -26.05, -24.9, -23.75, -22.6];
  const n8Desks: THREE.Vector3[] = [];
  const addDeskCol = (x: number, z: number, list: THREE.Vector3[]) => {
    list.push(V(x, 0, z));
    ctx.collision.addBox(x - 0.56, x + 0.56, FLOOR, FLOOR + 0.77, z - 0.24, z + 0.24);
  };
  for (const cx of g6Cols) for (const rz of g6Rows) addDeskCol(cx, rz, g6Desks);
  n8Cols.forEach((cx, colIdx) => {
    const rowCount = colIdx === 1 ? 5 : 4;
    for (let r = 0; r < rowCount; r++) {
      addDeskCol(cx, n8Rows[r], n8Desks);
    }
  });

  const allDesks = [...g6Desks, ...n8Desks];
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
  buildInst(dtGeo, M.deskTop, allDesks, (p, out) => out.set(p.x, FLOOR + 0.745, p.z));
  buildInst(dfGeo, M.metalDark, allDesks, (p, out) => out.set(p.x, FLOOR + 0.37, p.z - 0.2));

  // Two chairs per double desk in 6-G and 8/N
  const chairPts: THREE.Vector3[] = [];
  for (const p of g6Desks) {
    chairPts.push(V(p.x - 0.28, 0, p.z + 0.52), V(p.x + 0.28, 0, p.z + 0.52));
  }
  for (const p of n8Desks) {
    chairPts.push(V(p.x - 0.28, 0, p.z + 0.52), V(p.x + 0.28, 0, p.z + 0.52));
  }
  buildInst(seatGeo, M.chairBlue, chairPts, (p, out) => out.set(p.x, FLOOR + 0.44, p.z));
  buildInst(backGeo, M.chairBlue, chairPts, (p, out) => out.set(p.x, FLOOR + 0.66, p.z + 0.18));
  buildInst(legGeo, M.metalDark, chairPts, (p, out) => out.set(p.x, FLOOR + 0.21, p.z));

  // Blackboard (dynamic per active course) + teacher desk on the LEFT side + Atatürk portrait
  const dynamicBoard = createDynamicBlackboard();
  const bb = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.5), new THREE.MeshStandardMaterial({ map: dynamicBoard.texture, roughness: 0.9 }));
  bb.position.set(g6.x0 + 6, 2.1, A.z0 + W + 0.02);
  ctx.root.add(bb);
  boxMM(ctx, g6.x0 + 3.7, g6.x0 + 8.3, 1.3, 1.35, A.z0 + W, A.z0 + W + 0.1, M.wood, { collide: false });
  const portrait = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshStandardMaterial({
    map: signTexture(['ATATÜRK', '1881 – 1938'], { w: 256, h: 320, bg: '#3b3328', fg: '#e8dcc0', border: '#c9a24a' }),
  }));
  portrait.position.set(g6.x0 + 6, 3.4, A.z0 + W + 0.02);
  ctx.root.add(portrait);
  // Teacher desk on the LEFT side of 6-G (x: -3.4..-1.6, z: -29.0..-28.3)
  boxMM(ctx, g6.x0 + 0.6, g6.x0 + 2.4, FLOOR, FLOOR + 0.78, -29.0, -28.3, M.wood);
  // 8/N classroom blackboard, Atatürk portrait & teacher desk
  const bb8N = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.5),
    new THREE.MeshStandardMaterial({
      map: signTexture(['8/N SINIFI', 'Hasan Şükran Saruhan Ortaokulu'], {
        w: 880, h: 300, bg: '#163c2c', fg: '#f4f8f5', border: '#8c6239',
      }),
      roughness: 0.9,
    }),
  );
  bb8N.position.set(n8.x0 + 6, 2.1, A.z0 + W + 0.02);
  ctx.root.add(bb8N);
  boxMM(ctx, n8.x0 + 3.7, n8.x0 + 8.3, 1.3, 1.35, A.z0 + W, A.z0 + W + 0.1, M.wood, { collide: false });
  const portrait8N = portrait.clone();
  portrait8N.position.set(n8.x0 + 6, 3.4, A.z0 + W + 0.02);
  ctx.root.add(portrait8N);
  boxMM(ctx, n8.x0 + 9.2, n8.x0 + 11.0, FLOOR, FLOOR + 0.78, -29.0, -28.3, M.wood);
  // ---------------------------------------------------------------- Modern Makam Odası — Müdür Odası (rooms[2]: x -16..-4, z -30..-21)
  {
    const po = rooms[2];
    const pCx = (po.x0 + po.x1) / 2; // -10.0
    const pMinX = po.x0 + 0.16; // -15.84
    const pMaxX = po.x1 - 0.16; // -4.16
    const pMinZ = A.z0 + W + 0.01; // -29.69
    const pMaxZ = CZ - 0.16; // -21.16

    // Shared materials (FPS-friendly, zero redundant texture/shader clones)
    const walnutTex = (() => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const g = c.getContext('2d')!;
      g.fillStyle = '#4a2e1b';
      g.fillRect(0, 0, 256, 256);
      const planks = 8;
      const ph = 256 / planks;
      for (let i = 0; i < planks; i++) {
        const shade = (i % 3) * 8 - 8;
        g.fillStyle = `rgb(${78 + shade}, ${49 + Math.round(shade * 0.6)}, ${30 + Math.round(shade * 0.4)})`;
        g.fillRect(0, i * ph + 1, 256, ph - 2);
        g.fillStyle = 'rgba(28,16,8,0.45)';
        g.fillRect(0, i * ph, 256, 1.5);
        // Subtle staggered vertical board joints
        const jx = ((i * 83) % 220) + 18;
        g.fillRect(jx, i * ph, 1.5, ph);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(5, 4);
      return t;
    })();
    const poParquet = new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.42, metalness: 0.04 });
    const poWalnut = new THREE.MeshStandardMaterial({ color: '#4c301d', roughness: 0.48, metalness: 0.06 });
    const poWalnutDark = new THREE.MeshStandardMaterial({ color: '#2e1d12', roughness: 0.44, metalness: 0.08 });
    const poCharcoal = new THREE.MeshStandardMaterial({ color: '#1f2329', roughness: 0.55, metalness: 0.2 });
    const poLeather = new THREE.MeshStandardMaterial({ color: '#1b1817', roughness: 0.36, metalness: 0.08 });
    const poBrass = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.28, metalness: 0.78 });
    const poCream = new THREE.MeshStandardMaterial({ color: '#f3eee4', roughness: 0.85 });
    const poLampGlow = new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffdf9e', emissiveIntensity: 1.55, roughness: 0.3 });
    const poLeafMat = new THREE.MeshStandardMaterial({ color: '#2d6a3e', roughness: 0.72 });
    const poPotMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.6 });

    // 1) Dark Walnut Parquet Floor (polygonOffset cleanly above corridor tile)
    const parquetFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(pMaxX - pMinX, pMaxZ - pMinZ),
      new THREE.MeshStandardMaterial({
        map: walnutTex,
        roughness: 0.42,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    parquetFloor.rotation.x = -Math.PI / 2;
    parquetFloor.position.set(pCx, FLOOR + 0.014, (pMinZ + pMaxZ) / 2);
    parquetFloor.receiveShadow = true;
    ctx.root.add(parquetFloor);
    void poParquet;

    // Elegant Makam Rug under desk & guest seating area
    const rugTex = (() => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 384;
      const g = c.getContext('2d')!;
      g.fillStyle = '#4e1d23';
      g.fillRect(0, 0, 512, 384);
      g.strokeStyle = '#c8a34d';
      g.lineWidth = 14;
      g.strokeRect(20, 20, 472, 344);
      g.strokeStyle = '#1e2c45';
      g.lineWidth = 10;
      g.strokeRect(42, 42, 428, 300);
      g.strokeStyle = 'rgba(200,163,77,0.45)';
      g.lineWidth = 3;
      g.strokeRect(58, 58, 396, 268);
      // Subtle central medallion
      g.fillStyle = '#1e2c45';
      g.beginPath();
      g.ellipse(256, 192, 74, 48, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#c8a34d';
      g.lineWidth = 4;
      g.stroke();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const rugMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 5.4),
      new THREE.MeshStandardMaterial({
        map: rugTex,
        roughness: 0.92,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.set(-9.4, FLOOR + 0.022, -25.1);
    rugMesh.receiveShadow = true;
    ctx.root.add(rugMesh);

    // 2) Cream interior wall linings + slatted dark wood accent wall behind desk
    const wallLineGeo = new THREE.BoxGeometry(0.03, GF_TOP - FLOOR, pMaxZ - pMinZ);
    const westCream = new THREE.Mesh(wallLineGeo, poCream);
    westCream.position.set(pMinX + 0.015, (FLOOR + GF_TOP) / 2, (pMinZ + pMaxZ) / 2);
    const eastCream = new THREE.Mesh(wallLineGeo, poCream);
    eastCream.position.set(pMaxX - 0.015, (FLOOR + GF_TOP) / 2, (pMinZ + pMaxZ) / 2);
    ctx.root.add(westCream, eastCream);

    // Back wall (z = -29.69): full cream base + central slatted wood lambri backdrop
    boxMM(ctx, pMinX, pMaxX, FLOOR, GF_TOP, pMinZ, pMinZ + 0.03, poCream, { collide: false, cast: false });
    boxMM(ctx, -13.2, -6.4, FLOOR, GF_TOP - 0.06, pMinZ + 0.03, pMinZ + 0.08, poWalnutDark, { collide: false, cast: false });
    // Vertical wood slats (InstancedMesh: 1 draw call for all 30 slats!)
    const slatGeo = new THREE.BoxGeometry(0.09, GF_TOP - FLOOR - 0.14, 0.045);
    const slatPts: THREE.Vector3[] = [];
    for (let sx = -13.02; sx <= -6.58; sx += 0.22) {
      slatPts.push(V(sx, (FLOOR + GF_TOP - 0.06) / 2, pMinZ + 0.1));
    }
    buildInst(slatGeo, poWalnut, slatPts, (p, out) => out.copy(p));
    // Subtle top & bottom brass trim strips framing the wood accent panel
    boxMM(ctx, -13.2, -6.4, FLOOR + 0.02, FLOOR + 0.06, pMinZ + 0.08, pMinZ + 0.11, poBrass, { collide: false, cast: false });
    boxMM(ctx, -13.2, -6.4, GF_TOP - 0.1, GF_TOP - 0.06, pMinZ + 0.08, pMinZ + 0.11, poBrass, { collide: false, cast: false });

    // 3) Ceiling Recessed Spotlights, Linear Strips & Modern Brass Ring Chandelier
    const spotGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12);
    for (const sx of [-13.6, -10.8, -8.2, -5.8]) {
      for (const sz of [-28.2, -23.0]) {
        const sp = new THREE.Mesh(spotGeo, poLampGlow);
        sp.position.set(sx, GF_TOP - 0.03, sz);
        ctx.root.add(sp);
      }
    }
    // Linear warm LED wash above slatted back wall
    boxMM(ctx, -12.8, -6.8, GF_TOP - 0.06, GF_TOP - 0.02, pMinZ + 0.28, pMinZ + 0.36, poLampGlow, { collide: false, cast: false });
    // Modern minimalist chandelier (rod + brass ring + 4 glowing frosted globes)
    const chX = -9.6, chZ = -25.1;
    const chRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 8), poBrass);
    chRod.position.set(chX, GF_TOP - 0.28, chZ);
    const chRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.03, 8, 28), poBrass);
    chRing.rotation.x = Math.PI / 2;
    chRing.position.set(chX, GF_TOP - 0.56, chZ);
    ctx.root.add(chRod, chRing);
    const bulbGeo = new THREE.SphereGeometry(0.085, 10, 8);
    for (let i = 0; i < 4; i++) {
      const ba = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const b = new THREE.Mesh(bulbGeo, poLampGlow);
      b.position.set(chX + Math.cos(ba) * 0.68, GF_TOP - 0.56, chZ + Math.sin(ba) * 0.68);
      ctx.root.add(b);
    }
    const officeWarmLight = new THREE.PointLight(0xffe9c2, 18, 20, 1.3);
    officeWarmLight.position.set(chX, 3.25, chZ);
    const deskWarmLight = new THREE.PointLight(0xffdfb0, 7, 9, 1.5);
    deskWarmLight.position.set(-10.8, 1.7, -27.0);
    ctx.root.add(officeWarmLight, deskWarmLight);

    // 4) Back Wall: Gold-framed Atatürk Portrait, Turkish Flag & School/MEB Banner
    const pp = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 1.46),
      new THREE.MeshStandardMaterial({
        map: signTexture(['ATATÜRK', '1881 – 1938'], { w: 320, h: 400, bg: '#2f271e', fg: '#f4e6c1', border: '#d4af37' }),
        roughness: 0.45,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    pp.position.set(-9.8, 2.58, pMinZ + 0.145);
    ctx.root.add(pp);
    // Crisp dark wood outer frame around portrait
    boxMM(ctx, -10.45, -9.15, 1.79, 3.37, pMinZ + 0.11, pMinZ + 0.138, poBrass, { collide: false, cast: false });

    const buildStandingFlag = (fx: number, tex: THREE.Texture) => {
      const fz = pMinZ + 0.62;
      const baseD = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 14), poBrass);
      baseD.position.set(fx, FLOOR + 0.04, fz);
      const poleD = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 2.45, 10), poBrass);
      poleD.position.set(fx, FLOOR + 1.26, fz);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), poBrass);
      finial.position.set(fx, FLOOR + 2.52, fz);
      const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(0.86, 1.28),
        new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.72 }),
      );
      cloth.position.set(fx + 0.05, FLOOR + 1.78, fz + 0.22);
      cloth.rotation.y = Math.PI / 2 - 0.18;
      cloth.rotation.z = -0.14;
      ctx.root.add(baseD, poleD, finial, cloth);
    };
    buildStandingFlag(-12.2, flagTexture());
    buildStandingFlag(
      -7.4,
      signTexture(['T.C. MEB', 'HASAN ŞÜKRAN', 'SARUHAN O.O.'], {
        w: 360, h: 540, bg: '#162d59', fg: '#ffd166', border: '#d4af37',
      }),
    );

    // 5) L-Shaped Modern Executive Desk & High-Back Leather Chair
    // Main desk body (facing south toward visitors)
    boxMM(ctx, -11.35, -8.25, FLOOR, FLOOR + 0.74, -27.45, -26.62, poCharcoal);
    boxMM(ctx, -11.42, -8.18, FLOOR + 0.74, FLOOR + 0.79, -27.52, -26.55, poWalnut, { collide: false });
    // Brass accent line along front modesty panel
    boxMM(ctx, -11.2, -8.4, FLOOR + 0.56, FLOOR + 0.6, -26.615, -26.595, poBrass, { collide: false, cast: false });
    // L-wing side return (east side of desk)
    boxMM(ctx, -8.92, -8.2, FLOOR, FLOOR + 0.72, -28.65, -27.45, poCharcoal);
    boxMM(ctx, -8.98, -8.14, FLOOR + 0.72, FLOOR + 0.77, -28.7, -27.45, poWalnut, { collide: false });

    // Desk accessories: leather blotter (sümen), monitor, keyboard, brass desk lamp, pen holder, stacked files & nameplate!
    const deskY = FLOOR + 0.79;
    // Sümen takımı (leather desk pad)
    boxMM(ctx, -10.35, -9.25, deskY, deskY + 0.015, -27.25, -26.78, poLeather, { collide: false, cast: false });
    // Computer monitor + stand on L-corner
    boxMM(ctx, -9.05, -8.65, deskY, deskY + 0.03, -27.38, -27.18, poCharcoal, { collide: false, cast: false });
    boxMM(ctx, -8.88, -8.82, deskY + 0.03, deskY + 0.22, -27.3, -27.24, poCharcoal, { collide: false, cast: false });
    const poScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.36, 0.03),
      new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#1d4ed8', emissiveIntensity: 0.45, roughness: 0.22 }),
    );
    poScreen.position.set(-8.85, deskY + 0.36, -27.26);
    poScreen.rotation.y = -0.35;
    ctx.root.add(poScreen);
    // Brass executive desk lamp (west side)
    const dlBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.03, 12), poBrass);
    dlBase.position.set(-11.0, deskY + 0.015, -27.15);
    const dlStem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 8), poBrass);
    dlStem.position.set(-11.0, deskY + 0.2, -27.15);
    const dlShade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.14, 12), poLampGlow);
    dlShade.position.set(-10.96, deskY + 0.38, -27.12);
    ctx.root.add(dlBase, dlStem, dlShade);
    // Pen holder (kalemlik) & stacked document folders
    const penCup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.11, 10), poBrass);
    penCup.position.set(-10.62, deskY + 0.055, -27.18);
    ctx.root.add(penCup);
    boxMM(ctx, -11.2, -10.75, deskY, deskY + 0.04, -26.95, -26.68, new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.6 }), { collide: false, cast: false });
    boxMM(ctx, -11.18, -10.77, deskY + 0.04, deskY + 0.08, -26.93, -26.7, new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.6 }), { collide: false, cast: false });
    // Engraved Principal Nameplate (MÜDÜR - Mehmet Sait Bildirici) facing visitors
    boxMM(ctx, -10.22, -9.38, deskY, deskY + 0.13, -26.68, -26.61, poBrass, { collide: false, cast: false });
    const plateMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.11),
      new THREE.MeshStandardMaterial({
        map: signTexture(['MÜDÜR - Mehmet Sait Bildirici'], { w: 640, h: 96, bg: '#1a1510', fg: '#ffd166', border: '#d4af37' }),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    plateMesh.position.set(-9.8, deskY + 0.068, -26.605);
    ctx.root.add(plateMesh);

    // High-back black/dark leather executive chair behind desk
    const chx = -9.8, chz = -28.08;
    boxMM(ctx, chx - 0.32, chx + 0.32, FLOOR + 0.44, FLOOR + 0.54, chz - 0.28, chz + 0.28, poLeather);
    boxMM(ctx, chx - 0.3, chx + 0.3, FLOOR + 0.54, FLOOR + 1.28, chz - 0.32, chz - 0.2, poLeather, { collide: false });
    boxMM(ctx, chx - 0.36, chx - 0.28, FLOOR + 0.54, FLOOR + 0.72, chz - 0.22, chz + 0.22, poLeather, { collide: false });
    boxMM(ctx, chx + 0.28, chx + 0.36, FLOOR + 0.54, FLOOR + 0.72, chz - 0.22, chz + 0.22, poLeather, { collide: false });
    const chBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.44, 8), poBrass);
    chBase.position.set(chx, FLOOR + 0.22, chz);
    const chLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 10), poCharcoal);
    chLegs.position.set(chx, FLOOR + 0.05, chz);
    ctx.root.add(chBase, chLegs);

    // 6) Glass/Wood Bookcase along East Wall (with binders, books & gold trophies!)
    boxMM(ctx, -4.86, -4.2, FLOOR, FLOOR + 2.35, -28.9, -24.5, poWalnutDark);
    const bookGeo = new THREE.BoxGeometry(0.18, 0.28, 0.075);
    const bookMats = ['#1d4ed8', '#991b1b', '#14532d', '#b45309', '#374151', '#4c1d95'].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }),
    );
    for (let sRow = 0; sRow < 4; sRow++) {
      const sy = FLOOR + 0.46 + sRow * 0.48;
      boxMM(ctx, -4.82, -4.22, sy - 0.03, sy, -28.85, -24.55, poWalnut, { collide: false, cast: false });
      for (let bi = 0; bi < 10; bi++) {
        const bm = new THREE.Mesh(bookGeo, bookMats[(bi + sRow * 2) % bookMats.length]);
        bm.position.set(-4.62, sy + 0.14, -28.6 + bi * 0.24 + (sRow % 2) * 0.05);
        ctx.root.add(bm);
      }
      // Gold trophy cups on middle/upper shelves
      if (sRow >= 1) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.04, 0.22, 10), poBrass);
        cup.position.set(-4.6, sy + 0.14, -25.1 - sRow * 0.32);
        const cupBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.14), poCharcoal);
        cupBase.position.set(-4.6, sy + 0.03, -25.1 - sRow * 0.32);
        ctx.root.add(cup, cupBase);
      }
    }
    // Glass sliding doors on lower half of bookcase
    boxMM(ctx, -4.88, -4.86, FLOOR + 0.1, FLOOR + 1.42, -28.8, -24.6, M.glass, { collide: false, cast: false });

    // 7) Dark Leather Guest Seating Group (2-seater sofa + 2 armchairs + glass/wood coffee table)
    const addArmchair = (ax: number, az: number, rotY: number) => {
      const g = new THREE.Group();
      g.position.set(ax, FLOOR, az);
      g.rotation.y = rotY;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.7), poLeather);
      seat.position.y = 0.24;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.16), poLeather);
      back.position.set(0, 0.58, -0.28);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.7), poLeather);
      armL.position.set(-0.36, 0.42, 0);
      const armR = armL.clone();
      armR.position.x = 0.36;
      g.add(seat, back, armL, armR);
      ctx.root.add(g);
      ctx.collision.addBox(ax - 0.42, ax + 0.42, FLOOR, FLOOR + 0.78, az - 0.42, az + 0.42);
    };
    // 2-seater sofa along east-south side facing west
    boxMM(ctx, -6.55, -5.85, FLOOR + 0.08, FLOOR + 0.44, -24.55, -22.75, poLeather);
    boxMM(ctx, -6.01, -5.85, FLOOR + 0.44, FLOOR + 0.92, -24.55, -22.75, poLeather, { collide: false });
    boxMM(ctx, -6.55, -5.85, FLOOR + 0.44, FLOOR + 0.64, -24.55, -24.41, poLeather, { collide: false });
    boxMM(ctx, -6.55, -5.85, FLOOR + 0.44, FLOOR + 0.64, -22.89, -22.75, poLeather, { collide: false });
    // Two matching armchairs facing the coffee table
    addArmchair(-9.25, -23.65, Math.PI / 2);
    addArmchair(-7.9, -22.25, Math.PI);
    // Sleek wood & glass coffee table centered in seating group
    boxMM(ctx, -8.35, -7.25, FLOOR, FLOOR + 0.42, -24.15, -23.15, poWalnutDark);
    boxMM(ctx, -8.3, -7.3, FLOOR + 0.42, FLOOR + 0.45, -24.1, -23.2, M.glass, { collide: false, cast: false });

    // 8) Two Large Potted Plants + Wall Clock & School Plaque
    const addCornerPlant = (px: number, pz: number) => {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.52, 12), poPotMat);
      pot.position.set(px, FLOOR + 0.26, pz);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.65, 8), poWalnut);
      stem.position.set(px, FLOOR + 0.78, pz);
      ctx.root.add(pot, stem);
      const leafGeo = new THREE.SphereGeometry(0.32, 9, 7);
      for (let li = 0; li < 4; li++) {
        const la = (li / 4) * Math.PI * 2;
        const lf = new THREE.Mesh(leafGeo, poLeafMat);
        lf.scale.set(0.85, 1.15, 0.85);
        lf.position.set(px + Math.cos(la) * 0.16, FLOOR + 1.18 + (li % 2) * 0.22, pz + Math.sin(la) * 0.16);
        ctx.root.add(lf);
      }
      ctx.collision.addBox(px - 0.3, px + 0.3, FLOOR, FLOOR + 1.2, pz - 0.3, pz + 0.3);
    };
    addCornerPlant(-15.05, -28.85);
    addCornerPlant(-4.95, -22.05);

    // Wall clock & framed school plaque on west wall (clear of doorway)
    const clockFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.05, 20),
      new THREE.MeshStandardMaterial({
        map: signTexture(['10:15'], { w: 256, h: 256, bg: '#f8f5ef', fg: '#1e2430', border: '#c9a24a' }),
      }),
    );
    clockFace.rotation.z = -Math.PI / 2;
    clockFace.position.set(pMinX + 0.05, 2.75, -26.2);
    ctx.root.add(clockFace);

    const schoolPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 0.78),
      new THREE.MeshStandardMaterial({
        map: signTexture(['HASAN ŞÜKRAN SARUHAN', 'ORTAOKULU', 'Etimesgut / Ankara'], {
          w: 580, h: 312, bg: '#1b263b', fg: '#ffd166', border: '#d4af37',
        }),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    schoolPlaque.rotation.y = Math.PI / 2;
    schoolPlaque.position.set(pMinX + 0.055, 2.35, -24.2);
    ctx.root.add(schoolPlaque);
  }
  // Enlarged Öğretmenler Odası (x: 8..34, z: -30..-21) — spacious hall for all teachers with 2 long conference banks!
  // Table A (North): z -28.35..-27.55, seats at z = -28.80 (facing +Z) & z = -27.10 (facing -Z)
  // Table B (South): z -24.35..-23.55, seats at z = -24.80 (facing +Z) & z = -23.10 (facing -Z, doorway x=9.5..11.3 open!)
  boxMM(ctx, 9.2, 32.9, FLOOR, FLOOR + 0.78, -28.35, -27.55, M.woodLight);
  boxMM(ctx, 9.2, 32.9, FLOOR, FLOOR + 0.78, -24.35, -23.55, M.woodLight);
  // Two tea samovars along the conference tables
  const samovarGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.44, 12);
  const samovarA = new THREE.Mesh(samovarGeo, M.metal);
  samovarA.position.set(16.0, FLOOR + 1.0, -27.95);
  const samovarB = new THREE.Mesh(samovarGeo, M.metal);
  samovarB.position.set(26.5, FLOOR + 1.0, -23.95);
  ctx.root.add(samovarA, samovarB);
  // 86 instanced chairs matching exact teacher seat coordinates (Classroom6G + SchoolFaculty)
  const trChairPts: THREE.Vector3[] = [];
  for (let i = 0; i < 22; i++) {
    const cx = 9.75 + i * 1.08;
    trChairPts.push(V(cx, 0, -28.8), V(cx, 0, -27.1), V(cx, 0, -24.8));
    if (i >= 2) trChairPts.push(V(cx, 0, -23.1)); // keep doorway lane clear at x=9.5..11.3
  }
  const trBackPtsNorth: THREE.Vector3[] = [];
  const trBackPtsSouth: THREE.Vector3[] = [];
  for (let i = 0; i < 22; i++) {
    const cx = 9.75 + i * 1.08;
    trBackPtsNorth.push(V(cx, 0, -28.98), V(cx, 0, -24.98));
    trBackPtsSouth.push(V(cx, 0, -26.92));
    if (i >= 2) trBackPtsSouth.push(V(cx, 0, -22.92));
  }
  buildInst(seatGeo, M.chairBlue, trChairPts, (p, out) => out.set(p.x, FLOOR + 0.44, p.z));
  buildInst(backGeo, M.chairBlue, [...trBackPtsNorth, ...trBackPtsSouth], (p, out) => out.set(p.x, FLOOR + 0.66, p.z));
  buildInst(legGeo, M.metalDark, trChairPts, (p, out) => out.set(p.x, FLOOR + 0.21, p.z));
  // Subtle sign inside east wing of Öğretmenler Odası
  const trWallSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.52),
    new THREE.MeshStandardMaterial({
      map: signTexture(['ÖĞRETMENLER ODASI'], { w: 640, h: 112, bg: '#1d3a6b', fg: '#ffd166', border: '#c9a24a' }),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  trWallSign.position.set(21.0, 2.8, A.z0 + W + 0.04);
  ctx.root.add(trWallSign);

  // ---------------------------------------------------------------- Akıl Oyunları & Bilişim Teknolojileri Lab (rooms[1]: x -28..-16)
  const mg = rooms[1];
  const chessCenter = V(mg.x0 + 6, FLOOR, -25.4); // (-22, 0.6, -25.4)
  // Bilişim Teknolojileri Lab Computer Bench along west wall (x: -27.4..-26.4, z: -28.6..-23.2)
  boxMM(ctx, -27.55, -26.55, FLOOR, FLOOR + 0.76, -28.6, -23.2, M.deskTop);
  const monScreenMat = new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#0284c7', emissiveIntensity: 0.75, roughness: 0.25 });
  const monGeo = new THREE.BoxGeometry(0.08, 0.36, 0.56);
  for (let mIdx = 0; mIdx < 4; mIdx++) {
    const mz = -27.9 + mIdx * 1.3;
    const mon = new THREE.Mesh(monGeo, monScreenMat);
    mon.position.set(-27.2, FLOOR + 0.98, mz);
    ctx.root.add(mon);
    boxMM(ctx, -27.26, -27.14, FLOOR + 0.76, FLOOR + 0.82, mz - 0.1, mz + 0.1, M.metalDark, { collide: false, cast: false });
  }
  const labBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 0.52),
    new THREE.MeshStandardMaterial({
      map: signTexture(['BİLİŞİM TEKNOLOJİLERİ LAB'], { w: 640, h: 110, bg: '#0f172a', fg: '#38bdf8', border: '#38bdf8' }),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  labBanner.position.set(-27.66, 2.55, -25.9);
  labBanner.rotation.y = Math.PI / 2;
  ctx.root.add(labBanner);
  // Wall banner
  const mgBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.1),
    new THREE.MeshStandardMaterial({
      map: signTexture(['AKIL OYUNLARI SINIFI', 'Satranç • Strateji • Zekâ Oyunları'], {
        w: 960, h: 280, bg: '#1e3a5f', fg: '#f8fafc', border: '#f5c542',
      }),
      roughness: 0.6,
    }),
  );
  mgBanner.position.set(mg.x0 + 6, 2.55, A.z0 + W + 0.03);
  ctx.root.add(mgBanner);
  // Centerpiece 3D Chess Table with procedural 8x8 board & 3D chess pieces
  boxMM(ctx, chessCenter.x - 0.85, chessCenter.x + 0.85, FLOOR, FLOOR + 0.78, chessCenter.z - 0.85, chessCenter.z + 0.85, M.wood, { tag: 'chess-table' });
  const boardTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d')!;
    for (let r = 0; r < 8; r++) {
      for (let col = 0; col < 8; col++) {
        g.fillStyle = (r + col) % 2 === 0 ? '#f0d9b5' : '#8b5a2b';
        g.fillRect(col * 32, r * 32, 32, 32);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 1.12),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.45 }),
  );
  boardMesh.rotation.x = -Math.PI / 2;
  boardMesh.position.set(chessCenter.x, FLOOR + 0.785, chessCenter.z);
  ctx.root.add(boardMesh);
  // 3D decorative chess pieces on the table (white & black ranks)
  const wPieceMat = new THREE.MeshStandardMaterial({ color: '#f5f2ea', roughness: 0.35 });
  const bPieceMat = new THREE.MeshStandardMaterial({ color: '#1e2026', roughness: 0.35 });
  const pieceGeo = new THREE.CylinderGeometry(0.028, 0.042, 0.13, 8);
  for (let col = 0; col < 8; col++) {
    const px = chessCenter.x - 0.49 + col * 0.14;
    for (const [rz, mat, hScale] of [
      [-0.49, bPieceMat, 1.2],
      [-0.35, bPieceMat, 0.85],
      [0.35, wPieceMat, 0.85],
      [0.49, wPieceMat, 1.2],
    ] as const) {
      const pm = new THREE.Mesh(pieceGeo, mat);
      pm.scale.y = hScale;
      pm.position.set(px, FLOOR + 0.785 + 0.065 * hScale, chessCenter.z + rz);
      ctx.root.add(pm);
    }
  }
  // Two chairs across the chess table + warm room light
  for (const dz of [-1.25, 1.25]) {
    boxMM(ctx, chessCenter.x - 0.24, chessCenter.x + 0.24, FLOOR, FLOOR + 0.46, chessCenter.z + dz - 0.22, chessCenter.z + dz + 0.22, M.chairBlue);
  }
  const mgLight = new THREE.PointLight(0xfff4df, 12, 18, 1.3);
  mgLight.position.set(chessCenter.x, 3.5, chessCenter.z);
  ctx.root.add(mgLight);

  // ---------------------------------------------------------------- upper floors (exterior shell + walkable Kat 2 & Kat 3 via Elevator)
  const shell = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, facade: THREE.Material, under: THREE.Material) => {
    const mats = [facade, facade, M.roof, under, facade, facade];
    boxMM(ctx, x0, x1, y0, y1, z0, z1, mats, { collide: false }, worldUVBox(x1 - x0, y1 - y0, z1 - z0, BAY, FLOOR_H));
  };
  // Exterior shell for upper floors (collide: false so Kat 2 & Kat 3 interiors are fully walkable!)
  shell(A.x0, A.x1, A.z0, A.z1, GF_TOP, ROOF, M.terracotta, M.ceiling);
  // Wing B: north section (z: -30..-21) is now the enlarged Öğretmenler Odası extension!
  boxMM(ctx, B.x0, B.x1, 0, FLOOR, B.z0, -21, M.stone);
  groundPlane(ctx, B.x0 - 0.02, B.x1 - W, B.z0 + W, -21, FLOOR + 0.008, M.floorTile, 1.2);
  wall(B.x0, B.x1, B.z0, B.z0 + W, 5); // north exterior wall
  wall(B.x1 - W, B.x1, B.z0 + W, -21, 0); // east exterior wall
  // South section of Wing B (x: 20..34, z: -10..12) => Walkable Ground-Floor 7/F & 8/A Classrooms!
  boxMM(ctx, B.x0, B.x1, 0, FLOOR, -10.006, B.z1, M.stone); // plinth / ground slab
  groundPlane(ctx, B.x0 + W, B.x1 - W, -10 + W, B.z1 - W, FLOOR + 0.008, M.floorTile, 1.2);
  wall(B.x1 - W, B.x1, -10 + W, B.z1 - W, 0); // east exterior wall
  wall(B.x0, B.x1, B.z1 - W, B.z1, 4); // south exterior wall
  // West yard-facing exterior wall with TWO wide open classroom doorways:
  //   - 7/F doorway: z = -6.2 .. -3.6
  //   - 8/A doorway: z =  5.2 ..  7.8
  wall(B.x0, B.x0 + W, -10.006, -6.2, 1);
  wall(B.x0, B.x0 + W, -3.6, 5.2, 1);
  wall(B.x0, B.x0 + W, 7.8, B.z1 - W, 1);
  // Divider wall between 7/F (z: -10..1) and 8/A (z: 1..12) with interior hallway doorway (x: 21.2..23.2)
  wall(B.x0 + W, 21.2, 0.85, 1.15, -1);
  wall(23.2, B.x1 - W, 0.85, 1.15, -1);
  boxMM(ctx, 21.2, 23.2, 2.94, GF_TOP - 0.004, 0.85, 1.15, M.interiorUpper, { collide: false });
  // Door headers, frames, smooth yard steps & crisp 7/F / 8/A signs!
  const wbDoorMats: THREE.Material[] = [M.interiorUpper, M.brick, M.stone, M.stone, M.stone, M.stone];
  for (const [dStart, dEnd, title] of [
    [-6.2, -3.6, '7/F SINIFI'],
    [5.2, 7.8, '8/A SINIFI'],
  ] as const) {
    boxMM(
      ctx,
      B.x0,
      B.x0 + W,
      3.04,
      GF_TOP - 0.004,
      dStart + 0.004,
      dEnd - 0.004,
      wbDoorMats,
      { collide: false },
      worldUVBox(W, GF_TOP - 3.04, dEnd - dStart - 0.008, 1.8, 1.8),
    );
    boxMM(ctx, B.x0 - 0.04, B.x0 + W + 0.04, FLOOR, 2.94, dStart - 0.08, dStart + 0.02, M.metalDark, { collide: false });
    boxMM(ctx, B.x0 - 0.04, B.x0 + W + 0.04, FLOOR, 2.94, dEnd - 0.02, dEnd + 0.08, M.metalDark, { collide: false });
    boxMM(ctx, B.x0 - 0.04, B.x0 + W + 0.04, 2.94, 3.04, dStart - 0.08, dEnd + 0.08, M.metalDark, { collide: false });
    // Smooth yard steps
    boxMM(ctx, B.x0 - 0.8, B.x0, 0, 0.4, dStart, dEnd, M.concrete);
    boxMM(ctx, B.x0 - 1.5, B.x0 - 0.8, 0, 0.2, dStart, dEnd, M.concrete);
    // Exterior classroom door sign facing the yard (-X)
    const extSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 0.56),
      new THREE.MeshStandardMaterial({
        map: signTexture([title], { w: 512, h: 128, bg: '#1d3a6b', fg: '#ffffff', border: '#f5c542' }),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    extSign.position.set(B.x0 - 0.06, 3.48, (dStart + dEnd) / 2);
    extSign.rotation.y = -Math.PI / 2;
    ctx.root.add(extSign);
  }
  // Ground-floor 7/F & 8/A blackboards on the east wall + teacher desks + bright ceiling panels
  for (const [cz, label] of [
    [-4.5, '7/F SINIFI'],
    [6.5, '8/A SINIFI'],
  ] as const) {
    const bbRoom = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.5),
      new THREE.MeshStandardMaterial({
        map: signTexture([label, 'Hasan Şükran Saruhan Ortaokulu'], {
          w: 880, h: 300, bg: '#163c2c', fg: '#f4f8f5', border: '#8c6239',
        }),
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    bbRoom.position.set(B.x1 - W - 0.04, 2.1, cz);
    bbRoom.rotation.y = -Math.PI / 2;
    ctx.root.add(bbRoom);
    // Teacher desk near east board
    boxMM(ctx, 32.35, 33.15, FLOOR, FLOOR + 0.78, cz - 3.6, cz - 2.2, M.wood);
    panel(24.5, cz - 2.0);
    panel(29.5, cz - 2.0);
    panel(24.5, cz + 2.2);
    panel(29.5, cz + 2.2);
    const roomLight = new THREE.PointLight(0xfff4df, 14, 20, 1.3);
    roomLight.position.set(27.0, 3.45, cz);
    ctx.root.add(roomLight);
  }
  // Shared instanced desks & double chairs for Ground-Floor 7/F (24 seats) and 8/A (28 seats)!
  {
    const gfDeskGeo = new THREE.BoxGeometry(0.62, 0.05, 1.38);
    const gfSeatGeo = new THREE.BoxGeometry(0.42, 0.05, 0.44);
    const gfDesks: THREE.Vector3[] = [];
    const gfChairs: THREE.Vector3[] = [];
    // 7/F (z: -10..1): 3 cols x 4 rows = 12 double desks (24 seats), facing east (+X) toward board
    for (const dx of [24.6, 27.6, 30.6]) {
      for (const rz of [-8.2, -6.0, -3.8, -1.6]) {
        gfDesks.push(V(dx, FLOOR, rz));
        gfChairs.push(V(dx - 0.48, FLOOR, rz - 0.36), V(dx - 0.48, FLOOR, rz + 0.36));
        ctx.collision.addBox(dx - 0.32, dx + 0.32, FLOOR, FLOOR + 0.78, rz - 0.68, rz + 0.68);
      }
    }
    // 8/A (z: 1..12): 14 double desks (28 seats) — west col leaves doorway (z: 5.2..7.8) wide open!
    const cols8AGround: Array<{ dx: number; rows: number[] }> = [
      { dx: 24.6, rows: [2.4, 4.1, 8.8, 10.5] },
      { dx: 27.6, rows: [2.3, 4.3, 6.3, 8.3, 10.3] },
      { dx: 30.6, rows: [2.3, 4.3, 6.3, 8.3, 10.3] },
    ];
    for (const c of cols8AGround) {
      for (const rz of c.rows) {
        gfDesks.push(V(c.dx, FLOOR, rz));
        gfChairs.push(V(c.dx - 0.48, FLOOR, rz - 0.36), V(c.dx - 0.48, FLOOR, rz + 0.36));
        ctx.collision.addBox(c.dx - 0.32, c.dx + 0.32, FLOOR, FLOOR + 0.78, rz - 0.68, rz + 0.68);
      }
    }
    buildInst(gfDeskGeo, M.deskTop, gfDesks, (p, out) => out.set(p.x, p.y + 0.745, p.z));
    buildInst(gfSeatGeo, M.chairBlue, gfChairs, (p, out) => out.set(p.x, p.y + 0.44, p.z));
  }
  shell(B.x0, B.x1, B.z0, B.z1, GF_TOP, ROOF, M.terracotta, M.ceiling);

  // ---------------------------------------------------------------- Modern 3-Floor School Elevator + Walkable Kat 2 & Kat 3 Demo Classrooms
  const FLOOR2 = GF_TOP; // 4.0m
  const FLOOR3 = GF_TOP + FLOOR_H; // 7.4m
  const ELEV_X = 12.6;
  const ELEV_Z = A.z1 - W - 0.04; // flush against south corridor wall (-16.34)
  {
    const elevDoorMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.28, metalness: 0.72 });
    const elevFrameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.65 });
    const elevBtnMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 1.4 });

    const buildElevatorFront = (fy: number, _floorNum: 1 | 2 | 3) => {
      // Dark steel surround frame & silver double sliding doors
      boxMM(ctx, ELEV_X - 1.08, ELEV_X + 1.08, fy, fy + 2.55, ELEV_Z - 0.14, ELEV_Z + 0.04, elevFrameMat, { collide: false });
      boxMM(ctx, ELEV_X - 0.92, ELEV_X - 0.02, fy + 0.02, fy + 2.42, ELEV_Z - 0.16, ELEV_Z - 0.08, elevDoorMat, { collide: false });
      boxMM(ctx, ELEV_X + 0.02, ELEV_X + 0.92, fy + 0.02, fy + 2.42, ELEV_Z - 0.16, ELEV_Z - 0.08, elevDoorMat, { collide: false });
      // Digital LED floor indicator above doors (locked/closed)
      const led = new THREE.Mesh(
        new THREE.PlaneGeometry(1.95, 0.38),
        new THREE.MeshStandardMaterial({
          map: signTexture(['ASANSÖR • KAPALI'], { w: 480, h: 96, bg: '#1e1b24', fg: '#f87171', border: '#ef4444' }),
          emissive: '#221015',
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      led.position.set(ELEV_X, fy + 2.78, ELEV_Z - 0.16);
      led.rotation.y = Math.PI;
      ctx.root.add(led);
      // Side call button panel
      boxMM(ctx, ELEV_X + 1.14, ELEV_X + 1.32, fy + 1.05, fy + 1.48, ELEV_Z - 0.14, ELEV_Z - 0.04, elevFrameMat, { collide: false });
      const callBtn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), elevBtnMat);
      callBtn.position.set(ELEV_X + 1.23, fy + 1.26, ELEV_Z - 0.15);
      ctx.root.add(callBtn);
    };

    buildElevatorFront(FLOOR, 1);
    buildElevatorFront(FLOOR2, 2);
    buildElevatorFront(FLOOR3, 3);

    // Walkable Kat 2 (7-A..7-E) & Kat 3 (8-A..8-E) Demo Classrooms using 3 shared InstancedMeshes for high FPS!
    const demoDeskPts: THREE.Vector3[] = [];
    const demoChairPts: THREE.Vector3[] = [];
    const demoBoardPts: THREE.Vector3[] = [];

    const upperFloorsSpec = [
      { y: FLOOR2, names: ['7-A', '7-B', '7-C', '7-D', '7/F'], tag: '2. KAT • 7. SINIFLAR (7/F)' },
      { y: FLOOR3, names: ['8/A', '8-B', '8-C', '8-D', '8-E'], tag: '3. KAT • 8. SINIFLAR (8/A)' },
    ];

    for (const fl of upperFloorsSpec) {
      const fy = fl.y;
      const topY = fy + FLOOR_H;

      // Walkable floor slab for the entire Wing A upper floor (x: -40..20, z: -30..-16)
      boxMM(ctx, A.x0 + 0.1, A.x1 - 0.1, fy - 0.18, fy, A.z0 + 0.1, A.z1 - 0.1, M.floorTile);
      // Solid outer boundary colliders on all 4 sides so player stays safely inside the floor
      ctx.collision.addBox(A.x0, A.x0 + W, fy, topY, A.z0, A.z1);
      ctx.collision.addBox(A.x1 - W, A.x1, fy, topY, A.z0, A.z1);
      ctx.collision.addBox(A.x0, A.x1, fy, topY, A.z0, A.z0 + W);
      ctx.collision.addBox(A.x0, A.x1, fy, topY, A.z1 - W, A.z1);
      // Clean interior wall linings
      boxMM(ctx, A.x0 + W, A.x0 + W + 0.04, fy, topY, A.z0 + W, A.z1 - W, M.interior, { collide: false, cast: false });
      boxMM(ctx, A.x1 - W - 0.04, A.x1 - W, fy, topY, A.z0 + W, A.z1 - W, M.interior, { collide: false, cast: false });
      boxMM(ctx, A.x0 + W, A.x1 - W, fy, topY, A.z0 + W, A.z0 + W + 0.04, M.interior, { collide: false, cast: false });
      boxMM(ctx, A.x0 + W, A.x1 - W, fy, topY, A.z1 - W - 0.04, A.z1 - W, M.interior, { collide: false, cast: false });

      // Corridor divider wall with 5 open classroom doorways + door signs
      let curX = A.x0 + W;
      fl.names.forEach((roomName, rIdx) => {
        const rx0 = -40 + rIdx * 12;
        const d0 = rx0 + 1.5;
        const d1 = d0 + 1.8;
        if (d0 > curX) boxMM(ctx, curX, d0, fy, topY, CZ - 0.14, CZ + 0.14, M.interior);
        curX = d1;
        const dSign = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 0.34),
          new THREE.MeshStandardMaterial({
            map: signTexture([roomName], { w: 256, h: 72, bg: '#1d3a6b', fg: '#ffffff' }),
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          }),
        );
        dSign.position.set((d0 + d1) / 2, fy + 2.75, CZ + 0.18);
        ctx.root.add(dSign);

        if (rIdx > 0) {
          boxMM(ctx, rx0 - 0.14, rx0 + 0.14, fy, topY, A.z0 + W, CZ - 0.14, M.interior);
        }

        // Classroom interior desks/chairs: full seating for 7/F (24 seats) & 8/A (28 seats), compact for demo rooms
        if (roomName === '7/F') {
          for (const colOff of [2.6, 6.0, 9.4]) {
            for (const rowZ of [-27.9, -26.2, -24.5, -22.8]) {
              const dx = rx0 + colOff;
              demoDeskPts.push(V(dx, fy, rowZ));
              demoChairPts.push(V(dx - 0.36, fy, rowZ + 0.45), V(dx + 0.36, fy, rowZ + 0.45));
              ctx.collision.addBox(dx - 0.62, dx + 0.62, fy, fy + 0.78, rowZ - 0.24, rowZ + 0.24);
            }
          }
        } else if (roomName === '8/A') {
          const cols8A: Array<{ off: number; rows: number[] }> = [
            { off: 2.6, rows: [-28.2, -26.6, -25.0, -23.4] },
            { off: 6.0, rows: [-28.2, -26.6, -25.0, -23.4, -21.9] },
            { off: 9.4, rows: [-28.2, -26.6, -25.0, -23.4, -21.9] },
          ];
          for (const c of cols8A) {
            for (const rowZ of c.rows) {
              const dx = rx0 + c.off;
              demoDeskPts.push(V(dx, fy, rowZ));
              demoChairPts.push(V(dx - 0.36, fy, rowZ + 0.45), V(dx + 0.36, fy, rowZ + 0.45));
              ctx.collision.addBox(dx - 0.62, dx + 0.62, fy, fy + 0.78, rowZ - 0.24, rowZ + 0.24);
            }
          }
        } else {
          for (const colOff of [3.0, 6.0, 9.0]) {
            for (const rowZ of [-26.8, -24.4]) {
              const dx = rx0 + colOff;
              demoDeskPts.push(V(dx, fy, rowZ));
              demoChairPts.push(V(dx, fy, rowZ + 0.52));
              ctx.collision.addBox(dx - 0.55, dx + 0.55, fy, fy + 0.78, rowZ - 0.24, rowZ + 0.24);
            }
          }
        }
        demoBoardPts.push(V(rx0 + 6.0, fy + 1.65, A.z0 + W + 0.08));
      });
      if (A.x1 - W > curX) boxMM(ctx, curX, A.x1 - W, fy, topY, CZ - 0.14, CZ + 0.14, M.interior);

      // Floor indicator banner on east wall
      const flSign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 0.5),
        new THREE.MeshStandardMaterial({
          map: signTexture([fl.tag], { w: 560, h: 108, bg: '#0f766e', fg: '#ffffff' }),
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      flSign.position.set(A.x1 - W - 0.06, fy + 2.65, -18.5);
      flSign.rotation.y = -Math.PI / 2;
      ctx.root.add(flSign);

      const flLight = new THREE.PointLight(0xfff4e0, 12, 38, 1.4);
      flLight.position.set(-10, fy + 2.8, -18.6);
      ctx.root.add(flLight);
    }

    buildInst(dtGeo, M.deskTop, demoDeskPts, (p, out) => out.set(p.x, p.y + 0.745, p.z));
    buildInst(seatGeo, M.chairBlue, demoChairPts, (p, out) => out.set(p.x, p.y + 0.44, p.z));
    const demoBbGeo = new THREE.BoxGeometry(3.8, 1.25, 0.06);
    const demoBbMat = new THREE.MeshStandardMaterial({ color: '#163c2c', roughness: 0.88 });
    buildInst(demoBbGeo, demoBbMat, demoBoardPts, (p, out) => out.set(p.x, p.y, p.z));
  }

  // ---------------------------------------------------------------- Walkable Indoor Kantin (x: 20..34, z: -21..-10)
  // Accessible directly from Wing A corridor (z: -20.85..-17.0) AND from the school yard (z: -13.2..-10.6)
  boxMM(ctx, B.x0, B.x1, 0, FLOOR, -20.994, -10.006, M.stone);
  groundPlane(ctx, B.x0 + 0.05, B.x1 - W, -21 + W, -10 - W, FLOOR + 0.008, M.floorTile, 1.2);
  wall(B.x1 - W, B.x1, -21 + W, -10 - W, 0); // east exterior wall (trimmed between north & south dividers)
  wall(B.x0 + W, B.x1, -20.994, -21 + W, -1); // solid north divider (cleanly restored)
  // South divider of Kantin (z = -10) with interior passage doorway (x: 21.2..23.2) into 7/F & 8/A!
  wall(B.x0 + W, 21.2, -10 - W, -10.006, -1);
  wall(23.2, B.x1, -10 - W, -10.006, -1);
  boxMM(ctx, 21.2, 23.2, 2.94, GF_TOP - 0.004, -10 - W, -10.006, M.interiorUpper, { collide: false });
  const kantinTo7FSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.42),
    new THREE.MeshStandardMaterial({
      map: signTexture(['7/F • 8/A SINIFLARI →'], { w: 512, h: 96, bg: '#1d3a6b', fg: '#ffd166', border: '#38bdf8' }),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  kantinTo7FSign.position.set(22.2, 3.38, -10 - W - 0.05);
  kantinTo7FSign.rotation.y = Math.PI;
  ctx.root.add(kantinTo7FSign);
  // West yard-facing wall of Kantin with open yard door (z: -13.2..-10.6)
  wall(B.x0, B.x0 + W, -16.0, -13.2, 1);
  wall(B.x0, B.x0 + W, -10.6, -10.006, 1);
  const kantinDoorHeaderMats: THREE.Material[] = [M.interiorUpper, M.brick, M.stone, M.stone, M.stone, M.stone];
  boxMM(
    ctx,
    B.x0,
    B.x0 + W,
    3.04,
    GF_TOP - 0.004,
    -13.196,
    -10.604,
    kantinDoorHeaderMats,
    { collide: false },
    worldUVBox(W, GF_TOP - 3.04, 2.592, 1.8, 1.8),
  );
  boxMM(ctx, B.x0 - 0.04, B.x0 + W + 0.04, FLOOR, 2.94, -13.28, -13.18, M.metalDark, { collide: false });
  boxMM(ctx, B.x0 - 0.04, B.x0 + W + 0.04, FLOOR, 2.94, -10.62, -10.52, M.metalDark, { collide: false });
  boxMM(ctx, B.x0 - 0.04, B.x0 + W + 0.04, 2.94, 3.04, -13.28, -10.52, M.metalDark, { collide: false });
  // Smooth yard steps into Kantin yard doorway
  boxMM(ctx, B.x0 - 0.8, B.x0, 0, 0.4, -13.2, -10.6, M.concrete);
  boxMM(ctx, B.x0 - 1.5, B.x0 - 0.8, 0, 0.2, -13.2, -10.6, M.concrete);

  // Kantin interior lighting
  panel(24, -17.5); panel(29, -17.5); panel(24, -13.0); panel(29, -13.0);
  const kantinLight = new THREE.PointLight(0xfff4dd, 16, 22, 1.3);
  kantinLight.position.set(26.5, 3.5, -15.5);
  ctx.root.add(kantinLight);

  // Serving counter, glass tost/poğaça showcase, tost press, POS register, snack shelves, cold drink fridge & café tables
  boxMM(ctx, 28.4, 29.6, FLOOR, FLOOR + 0.95, -19.6, -11.4, M.wood);
  boxMM(ctx, 28.45, 29.02, FLOOR + 0.95, FLOOR + 1.48, -17.6, -13.5, M.glass, { collide: false, cast: false });
  // Tost, poğaça & simit models inside the glass showcase (shared geometries for FPS)
  const tostMat = new THREE.MeshStandardMaterial({ color: '#d49a47', roughness: 0.65 });
  const pogacaMat = new THREE.MeshStandardMaterial({ color: '#c98236', roughness: 0.72 });
  const simitMat = new THREE.MeshStandardMaterial({ color: '#b4692c', roughness: 0.7 });
  const snackColors = ['#ef4444', '#f59e0b', '#3b82f6', '#22c55e', '#a855f7', '#ec4899'];
  for (let i = 0; i < 6; i++) {
    boxMM(ctx, 28.56, 28.88, FLOOR + 0.97, FLOOR + 1.09, -17.2 + i * 0.62, -16.85 + i * 0.62, tostMat, { collide: false, cast: false });
  }
  const pogacaGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const simitGeo = new THREE.TorusGeometry(0.1, 0.036, 6, 12);
  for (let i = 0; i < 4; i++) {
    const pg = new THREE.Mesh(pogacaGeo, pogacaMat);
    pg.scale.set(1.1, 0.65, 0.9);
    pg.position.set(28.72, FLOOR + 1.24, -17.0 + i * 0.45);
    ctx.root.add(pg);
    const sm = new THREE.Mesh(simitGeo, simitMat);
    sm.rotation.x = Math.PI / 2;
    sm.position.set(28.72, FLOOR + 1.23, -15.0 + i * 0.36);
    ctx.root.add(sm);
  }
  // Stainless steel Tost Makinesi (north end of counter) + POS register (south end of counter)
  boxMM(ctx, 28.6, 29.35, FLOOR + 0.95, FLOOR + 1.18, -19.1, -18.2, M.metal, { collide: false, cast: false });
  boxMM(ctx, 28.58, 28.63, FLOOR + 1.04, FLOOR + 1.1, -18.72, -18.62, M.red, { collide: false, cast: false });
  boxMM(ctx, 28.65, 29.25, FLOOR + 0.95, FLOOR + 1.24, -12.9, -12.1, M.metalDark, { collide: false, cast: false });
  boxMM(ctx, 28.58, 28.72, FLOOR + 0.95, FLOOR + 1.16, -13.3, -13.1, M.white, { collide: false, cast: false });

  // Back wall multi-tier snack shelves (gofret, kraker, çikolata, bardak noodle)
  boxMM(ctx, 32.4, 33.5, FLOOR, FLOOR + 2.2, -20.2, -15.0, M.woodLight);
  const packGeo = new THREE.BoxGeometry(0.18, 0.24, 0.28);
  const snackMats = snackColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 10; i++) {
      const pm = new THREE.Mesh(packGeo, snackMats[(i + row * 2) % snackMats.length]);
      pm.position.set(32.34, FLOOR + 0.85 + row * 0.44, -19.8 + i * 0.48);
      ctx.root.add(pm);
    }
  }

  // Illuminated Cold Beverage Fridge stocked with Ayran, Meyve Suyu, Kola & Su
  boxMM(ctx, 32.3, 33.5, FLOOR, FLOOR + 2.25, -14.4, -11.2, M.white);
  boxMM(ctx, 32.24, 32.3, FLOOR + 0.35, FLOOR + 2.05, -14.1, -11.5, M.glass, { collide: false, cast: false });
  const drinkGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.2, 8);
  const drinkMats = [
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }), // Ayran
    new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4 }), // Meyve suyu
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.3, metalness: 0.2 }), // Kola
    new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.25 }), // Su
  ];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 7; col++) {
      const dm = new THREE.Mesh(drinkGeo, drinkMats[row]);
      dm.position.set(32.38, FLOOR + 0.62 + row * 0.38, -13.85 + col * 0.35);
      ctx.root.add(dm);
    }
  }

  // Two student café tables + stools (neatly placed on the west side, clear of both doorways & aisle)
  for (const [tx, tz] of [[23.6, -19.2], [23.6, -12.0]] as const) {
    boxMM(ctx, tx - 0.55, tx + 0.55, FLOOR + 0.72, FLOOR + 0.78, tz - 0.55, tz + 0.55, M.deskTop);
    boxMM(ctx, tx - 0.08, tx + 0.08, FLOOR, FLOOR + 0.72, tz - 0.08, tz + 0.08, M.metalDark, { collide: false });
    for (const dx of [-0.75, 0.75]) {
      boxMM(ctx, tx + dx - 0.18, tx + dx + 0.18, FLOOR, FLOOR + 0.46, tz - 0.18, tz + 0.18, M.chairBlue, { collide: false });
    }
  }
  // Trash bin neatly beside the west wall between the two doorways
  boxMM(ctx, 20.45, 20.95, FLOOR, FLOOR + 0.72, -14.6, -14.1, M.metalDark);

  // Kantin menu board & section labels behind counter (with polygonOffset for crisp zero-flicker text)
  const kantinMenu = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.05),
    new THREE.MeshStandardMaterial({
      map: signTexture(['SADIK ABİ • OKUL KANTİNİ', 'Tost ₺25 • Simit ₺15 • Poğaça ₺18 • Ayran ₺10 • Noodle ₺30'], {
        w: 1024, h: 256, bg: '#2b1d12', fg: '#ffd166', border: '#f2c230',
      }),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  kantinMenu.position.set(33.62, 2.86, -15.5);
  kantinMenu.rotation.y = -Math.PI / 2;
  ctx.root.add(kantinMenu);

  const snackLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.36),
    new THREE.MeshStandardMaterial({
      map: signTexture(['ATIŞTIRMALIKLAR'], { w: 480, h: 80, bg: '#1d3a6b', fg: '#ffffff' }),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  snackLabel.position.set(32.38, FLOOR + 2.42, -17.6);
  snackLabel.rotation.y = -Math.PI / 2;
  const drinkLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.36),
    new THREE.MeshStandardMaterial({
      map: signTexture(['SOĞUK İÇECEKLER'], { w: 480, h: 80, bg: '#0f766e', fg: '#ffffff' }),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  drinkLabel.position.set(32.28, FLOOR + 2.44, -12.8);
  drinkLabel.rotation.y = -Math.PI / 2;
  ctx.root.add(snackLabel, drinkLabel);
  // floor slab lines (thin horizontal cornices — trimmed cleanly around L-corner & entrance tower)
  const E = { x0: -14.5, x1: -5.5 };
  for (let f = 0; f <= UPPER_FLOORS; f++) {
    const y = GF_TOP + f * FLOOR_H;
    boxMM(ctx, A.x0 - 0.12, E.x0 - 0.01, y - 0.06, y + 0.1, A.z1 + 0.005, A.z1 + 0.14, M.parapet, { collide: false, receive: false });
    boxMM(ctx, E.x1 + 0.01, B.x0 - 0.145, y - 0.06, y + 0.1, A.z1 + 0.005, A.z1 + 0.14, M.parapet, { collide: false, receive: false });
    boxMM(ctx, B.x0 - 0.14, B.x0 - 0.005, y - 0.06, y + 0.1, A.z1 + 0.005, B.z1 + 0.14, M.parapet, { collide: false, receive: false });
    boxMM(ctx, B.x0, B.x1 + 0.12, y - 0.06, y + 0.1, B.z1 + 0.005, B.z1 + 0.14, M.parapet, { collide: false, receive: false });
  }
  // parapets (non-overlapping corners)
  const par = (x0: number, x1: number, z0: number, z1: number) => boxMM(ctx, x0, x1, ROOF + 0.005, ROOF + 0.8, z0, z1, M.parapet, { collide: false });
  par(A.x0, B.x1, A.z0, A.z0 + 0.3);
  par(A.x0, B.x0, A.z1 - 0.3, A.z1);
  par(A.x0, A.x0 + 0.3, A.z0 + 0.3, A.z1 - 0.3);
  par(B.x1 - 0.3, B.x1, B.z0 + 0.3, B.z1 - 0.3);
  par(B.x0, B.x1, B.z1 - 0.3, B.z1);
  par(B.x0, B.x0 + 0.3, A.z1, B.z1 - 0.3);
  boxMM(ctx, -24, -18, ROOF + 0.005, ROOF + 2.6, -27, -22, M.parapet, { collide: false });
  boxMM(ctx, 24, 30, ROOF + 0.005, ROOF + 1.6, -6, 0, M.metal, { collide: false });

  // ---------------------------------------------------------------- stepped main entrance
  shell(E.x0, E.x1, A.z1 + 0.01, A.z1 + 1.0, GF_TOP + 0.4, ROOF + 0.8, M.terracottaDark, M.ceiling);
  boxMM(ctx, E.x0, E.x1, 0, FLOOR, A.z1 + 0.005, -13.6, M.stone);
  boxMM(ctx, E.x0, E.x1, 0, 0.4, -13.6, -13.0, M.concrete);
  boxMM(ctx, E.x0, E.x1, 0, 0.2, -13.0, -12.4, M.concrete);
  // Entrance canopy cleanly separated from ground-floor wall and upper shell
  boxMM(ctx, E.x0 - 0.2, E.x1 + 0.2, GF_TOP - 0.1, GF_TOP + 0.395, A.z1 + 0.01, -12.2, M.white, { collide: false });
  // Brick entrance columns with properly tiled world UVs, seated cleanly on top of the lower step (y: 0.2..GF_TOP - 0.105)
  boxMM(ctx, E.x0 + 0.2, E.x0 + 0.8, 0.205, GF_TOP - 0.105, -12.95, -12.42, M.brick, {}, worldUVBox(0.6, GF_TOP - 0.31, 0.53, 1.8, 1.8));
  boxMM(ctx, E.x1 - 0.8, E.x1 - 0.2, 0.205, GF_TOP - 0.105, -12.95, -12.42, M.brick, {}, worldUVBox(0.6, GF_TOP - 0.31, 0.53, 1.8, 1.8));
  // Entrance glass doors (frames inset cleanly inside doorway, zero overlap with brick walls or transom)
  boxMM(ctx, doorA.x0 + 0.006, doorA.x0 + 0.1, FLOOR + 0.008, GF_TOP - 0.006, A.z1 - 0.22, A.z1 - 0.08, M.metalDark, { collide: false });
  boxMM(ctx, doorA.x1 - 0.1, doorA.x1 - 0.006, FLOOR + 0.008, GF_TOP - 0.006, A.z1 - 0.22, A.z1 - 0.08, M.metalDark, { collide: false });
  boxMM(ctx, -10.045, -9.955, 3.08, GF_TOP - 0.006, A.z1 - 0.22, A.z1 - 0.08, M.metalDark, { collide: false });
  boxMM(ctx, doorA.x0 + 0.1, doorA.x1 - 0.1, 3.0, 3.08, A.z1 - 0.22, A.z1 - 0.08, M.metalDark, { collide: false });
  boxMM(ctx, doorA.x0 + 0.1, doorA.x1 - 0.1, 3.08, GF_TOP - 0.006, A.z1 - 0.17, A.z1 - 0.13, M.glass, { collide: false, cast: false });
  // signage
  const signMat = new THREE.MeshStandardMaterial({
    map: signTexture(['HASAN ŞÜKRAN SARUHAN ORTAOKULU', 'ATAKENT MAH. • ETİMESGUT / ANKARA'], { w: 1400, h: 220, bg: '#f6f2e8', fg: '#16326b', border: '#16326b' }),
    roughness: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.35), signMat);
  sign.position.set((E.x0 + E.x1) / 2, GF_TOP + 1.25, A.z1 + 1.04);
  ctx.root.add(sign);
  const mebSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.45),
    new THREE.MeshStandardMaterial({
      map: signTexture(['T.C. MİLLÎ EĞİTİM BAKANLIĞI'], { w: 700, h: 100, bg: '#c8102e', fg: '#ffffff' }),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mebSign.position.set((E.x0 + E.x1) / 2, GF_TOP + 0.15, -12.17);
  ctx.root.add(mebSign);

  // ---------------------------------------------------------------- kantin exterior sign (above yard door)
  const kSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.65),
    new THREE.MeshStandardMaterial({
      map: signTexture(['OKUL KANTİNİ'], { w: 512, h: 100, bg: '#f2c230', fg: '#2a1d10' }),
      emissive: '#332200',
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  kSign.position.set(B.x0 - 0.05, 3.45, -11.9);
  kSign.rotation.y = -Math.PI / 2;
  ctx.root.add(kSign);

  // ---------------------------------------------------------------- perimeter fence + gates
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
  fenceMat.map = fenceTex; // also drives shadow cut-out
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
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 0.5);
    const p = new THREE.Mesh(g, fenceMat);
    p.position.set((x0 + x1) / 2, 0.55 + 0.825, (z0 + z1) / 2);
    if (!alongX) p.rotation.y = Math.PI / 2;
    p.castShadow = true;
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
  const gateSignMat = new THREE.MeshStandardMaterial({
    map: signTexture(['HASAN ŞÜKRAN SARUHAN ORTAOKULU'], { w: 1400, h: 110, bg: '#16326b', fg: '#ffffff' }),
  });
  for (const side of [1, -1]) {
    const gs = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 0.8), gateSignMat);
    gs.position.set(-8, 4.05, LOT.z1 + side * 0.26);
    if (side < 0) gs.rotation.y = Math.PI;
    ctx.root.add(gs);
  }

  // ---------------------------------------------------------------- Okul Güvenlik Kulübesi (Güvenlik Eylül — Ana Giriş Kapısı Yanı)
  const eylulSpot = V(-1.6, 0, 23.6);
  {
    const gx0 = -0.7, gx1 = 2.1, gz0 = 22.7, gz1 = 25.1;
    const boothWall = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.65 });
    const boothTrim = new THREE.MeshStandardMaterial({ color: '#16326b', roughness: 0.45 });
    boxMM(ctx, gx0, gx1, 0, 0.15, gz0, gz1, M.concrete);
    boxMM(ctx, gx0 + 0.08, gx1 - 0.08, 0.15, 1.05, gz0 + 0.08, gz1 - 0.08, boothWall);
    boxMM(ctx, gx0 + 0.12, gx1 - 0.12, 1.05, 2.35, gz0 + 0.12, gz1 - 0.12, M.glass, { cast: false, seeThrough: true });
    boxMM(ctx, gx0 - 0.12, gx1 + 0.12, 2.35, 2.56, gz0 - 0.12, gz1 + 0.12, boothTrim, { collide: false });
    const secSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 0.36),
      new THREE.MeshStandardMaterial({
        map: signTexture(['OKUL GÜVENLİK • EYLÜL'], { w: 520, h: 86, bg: '#16326b', fg: '#ffffff', border: '#38bdf8' }),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    secSign.position.set(gx0 - 0.13, 2.16, (gz0 + gz1) / 2);
    secSign.rotation.y = -Math.PI / 2;
    ctx.root.add(secSign);
  }

  // ---------------------------------------------------------------- Arka Bahçe "Serap Güner" Anıtı (Saygı ve Rahmetle)
  const serapMemorial = V(-6.0, 0, -35.6);
  const placedBouquets: THREE.Group[] = [];
  {
    const mx = -6.0;
    const mz = -37.1;
    const creamStone = new THREE.MeshStandardMaterial({ color: '#ebe5d8', roughness: 0.42, metalness: 0.04 });
    const darkMarble = new THREE.MeshStandardMaterial({ color: '#262b34', roughness: 0.28, metalness: 0.12 });
    const goldTrim = new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.32, metalness: 0.72 });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#5b432c', roughness: 0.95 });

    // Peaceful stone garden path & low stepped marble platform (collide: false on low 0.1m steps so walking up is effortless)
    groundPlane(ctx, mx - 3.6, mx + 3.6, mz - 1.2, mz + 3.3, 0.018, M.sidewalk, 1.4);
    boxMM(ctx, mx - 2.3, mx + 2.3, 0, 0.12, mz - 0.95, mz + 1.15, creamStone, { collide: false });
    boxMM(ctx, mx - 1.65, mx + 1.65, 0.12, 0.26, mz - 0.72, mz + 0.85, creamStone, { collide: false });

    // Offering flower ledge in front of stele + dignified upright marble memorial stele
    boxMM(ctx, mx - 1.25, mx + 1.25, 0.26, 0.44, mz - 0.45, mz + 0.56, creamStone);
    boxMM(ctx, mx - 0.98, mx + 0.98, 0.44, 2.32, mz - 0.36, mz + 0.08, darkMarble, { tag: 'serap-memorial' });
    boxMM(ctx, mx - 1.06, mx + 1.06, 2.32, 2.44, mz - 0.42, mz + 0.14, creamStone, { collide: false });
    boxMM(ctx, mx - 0.92, mx + 0.92, 0.86, 2.02, mz + 0.08, mz + 0.11, goldTrim, { collide: false });

    // Commemorative engraved plaque facing south (+Z)
    const serapPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.72, 1.06),
      new THREE.MeshStandardMaterial({
        map: signTexture(
          ['SERAP GÜNER', 'Hatıra Köşesi', 'Saygı ve Rahmetle...'],
          { w: 768, h: 472, bg: '#181c24', fg: '#f6ebd2', border: '#d4af37' },
        ),
        roughness: 0.36,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    serapPlaque.position.set(mx, 1.44, mz + 0.125);
    ctx.root.add(serapPlaque);

    // Symmetrical flower beds & two young green saplings (fidan) flanking the memorial
    const saplingTrunkMat = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.9 });
    const saplingLeafMat = new THREE.MeshStandardMaterial({ color: '#2f7d44', roughness: 0.78 });
    const blossomColors = ['#f43f5e', '#fde047', '#f472b6', '#ffffff', '#c084fc'];
    const blossomMats = blossomColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
    const blossomGeo = new THREE.SphereGeometry(0.065, 7, 5);
    const stemGeo = new THREE.CylinderGeometry(0.014, 0.016, 0.18, 5);

    for (const side of [-1, 1] as const) {
      const fx = mx + side * 1.85;
      boxMM(ctx, fx - 0.52, fx + 0.52, 0, 0.24, mz - 0.52, mz + 0.52, creamStone);
      boxMM(ctx, fx - 0.44, fx + 0.44, 0.24, 0.28, mz - 0.44, mz + 0.44, soilMat, { collide: false });
      // Young sapling (fidan)
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.05, 7), saplingTrunkMat);
      trunk.position.set(fx, 0.78, mz);
      trunk.castShadow = true;
      const crown1 = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.15, 9), saplingLeafMat);
      crown1.position.set(fx, 1.55, mz);
      crown1.castShadow = true;
      const crown2 = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.88, 9), saplingLeafMat);
      crown2.position.set(fx, 2.08, mz);
      crown2.castShadow = true;
      ctx.root.add(trunk, crown1, crown2);

      // Planted flowers around sapling base
      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2;
        const bx = fx + Math.cos(ang) * 0.28;
        const bz = mz + Math.sin(ang) * 0.28;
        const st = new THREE.Mesh(stemGeo, saplingLeafMat);
        st.position.set(bx, 0.34, bz);
        const bl = new THREE.Mesh(blossomGeo, blossomMats[(b + (side > 0 ? 2 : 0)) % blossomMats.length]);
        bl.position.set(bx, 0.44, bz);
        ctx.root.add(st, bl);
      }
    }

    // Quiet wooden bench beside the memorial garden + warm respectful accent light
    ctx.props.addBench(mx - 3.3, mz + 1.5, Math.PI / 3);
    const memorialLight = new THREE.PointLight(0xfff1d6, 9, 14, 1.4);
    memorialLight.position.set(mx, 2.85, mz + 1.35);
    ctx.root.add(memorialLight);

    // Pre-allocated visual flower bouquets that appear on the front marble ledge when player leaves flowers!
    const wrapMat = new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.65 });
    for (let i = 0; i < 10; i++) {
      const bq = new THREE.Group();
      const row = Math.floor(i / 5);
      const col = i % 5;
      bq.position.set(mx - 0.84 + col * 0.42, 0.45, mz + 0.24 + row * 0.16);
      bq.rotation.x = -0.35;
      bq.rotation.y = (col - 2) * 0.15;
      const wrap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 7), wrapMat);
      wrap.rotation.x = Math.PI;
      wrap.position.y = 0.06;
      bq.add(wrap);
      for (let p = 0; p < 4; p++) {
        const pa = (p / 4) * Math.PI * 2;
        const bloom = new THREE.Mesh(blossomGeo, blossomMats[(i + p) % blossomMats.length]);
        bloom.position.set(Math.cos(pa) * 0.055, 0.19, Math.sin(pa) * 0.055);
        bq.add(bloom);
      }
      bq.visible = false;
      ctx.root.add(bq);
      placedBouquets.push(bq);
    }

    ctx.map.push({ x0: mx - 2.6, z0: mz - 1.1, x1: mx + 2.6, z1: mz + 2.2, color: '#e2d9c8', layer: 4, label: 'ANIT' });
  }

  // yard furniture
  // concrete football pitch (x: 0..16, z: -4..16 — clear of buildings, walkways, benches & patrols)
  {
    const FP = { x0: 0, x1: 16, z0: -4, z1: 16 };
    const fpW = FP.x1 - FP.x0; // 16m
    const fpL = FP.z1 - FP.z0; // 20m
    const fpCx = (FP.x0 + FP.x1) / 2; // 8
    const fpCz = (FP.z0 + FP.z1) / 2; // 6

    // Procedural grey concrete slab + crisp white football pitch markings
    const pitchCanvas = document.createElement('canvas');
    pitchCanvas.width = 1024;
    pitchCanvas.height = 1280;
    const pg = pitchCanvas.getContext('2d')!;
    // Base grey concrete
    pg.fillStyle = '#8b9096';
    pg.fillRect(0, 0, 1024, 1280);
    // Subtle concrete aggregate noise & weathering
    for (let i = 0; i < 9000; i++) {
      const shade = 126 + Math.floor(Math.random() * 28);
      pg.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      pg.fillRect(Math.random() * 1024, Math.random() * 1280, 3 + Math.random() * 4, 3 + Math.random() * 4);
    }
    // Concrete expansion joints
    pg.strokeStyle = 'rgba(72, 76, 82, 0.32)';
    pg.lineWidth = 3;
    for (let x = 128; x < 1024; x += 128) {
      pg.beginPath(); pg.moveTo(x, 0); pg.lineTo(x, 1280); pg.stroke();
    }
    for (let y = 160; y < 1280; y += 160) {
      pg.beginPath(); pg.moveTo(0, y); pg.lineTo(1024, y); pg.stroke();
    }
    // Crisp white painted pitch lines
    const padX = 56;
    const padY = 64;
    const innerW = 1024 - padX * 2;
    const innerH = 1280 - padY * 2;
    pg.strokeStyle = 'rgba(248, 250, 252, 0.94)';
    pg.fillStyle = 'rgba(248, 250, 252, 0.94)';
    pg.lineWidth = 10;
    // Outer boundary
    pg.strokeRect(padX, padY, innerW, innerH);
    // Halfway line
    pg.beginPath();
    pg.moveTo(padX, 640);
    pg.lineTo(1024 - padX, 640);
    pg.stroke();
    // Center circle & spot
    pg.beginPath();
    pg.arc(512, 640, 126, 0, Math.PI * 2);
    pg.stroke();
    pg.beginPath();
    pg.arc(512, 640, 11, 0, Math.PI * 2);
    pg.fill();
    // Penalty areas (ceza sahası), goalkeeper boxes (kaleci alanı), penalty spots & arcs
    const penW = 460, penH = 210;
    const gkW = 240, gkH = 86;
    // Top (North) end
    pg.strokeRect(512 - penW / 2, padY, penW, penH);
    pg.strokeRect(512 - gkW / 2, padY, gkW, gkH);
    pg.beginPath(); pg.arc(512, padY + 148, 8, 0, Math.PI * 2); pg.fill();
    pg.beginPath(); pg.arc(512, padY + 148, 92, 0.24 * Math.PI, 0.76 * Math.PI); pg.stroke();
    // Bottom (South) end
    pg.strokeRect(512 - penW / 2, 1280 - padY - penH, penW, penH);
    pg.strokeRect(512 - gkW / 2, 1280 - padY - gkH, gkW, gkH);
    pg.beginPath(); pg.arc(512, 1280 - padY - 148, 8, 0, Math.PI * 2); pg.fill();
    pg.beginPath(); pg.arc(512, 1280 - padY - 148, 92, 1.24 * Math.PI, 1.76 * Math.PI); pg.stroke();
    // Corner arcs
    const cr = 26;
    pg.beginPath(); pg.arc(padX, padY, cr, 0, Math.PI * 0.5); pg.stroke();
    pg.beginPath(); pg.arc(1024 - padX, padY, cr, Math.PI * 0.5, Math.PI); pg.stroke();
    pg.beginPath(); pg.arc(1024 - padX, 1280 - padY, cr, Math.PI, Math.PI * 1.5); pg.stroke();
    pg.beginPath(); pg.arc(padX, 1280 - padY, cr, Math.PI * 1.5, Math.PI * 2); pg.stroke();

    const pitchTex = new THREE.CanvasTexture(pitchCanvas);
    pitchTex.colorSpace = THREE.SRGBColorSpace;
    pitchTex.anisotropy = 4;
    const pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: 0.86,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pitchMesh = new THREE.Mesh(new THREE.PlaneGeometry(fpW, fpL), pitchMat);
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.position.set(fpCx, 0.022, fpCz);
    pitchMesh.receiveShadow = true;
    ctx.root.add(pitchMesh);

    // Goal net procedural texture (crisp white diamond/grid mesh)
    const netCanvas = document.createElement('canvas');
    netCanvas.width = 128;
    netCanvas.height = 128;
    const ng = netCanvas.getContext('2d')!;
    ng.clearRect(0, 0, 128, 128);
    ng.strokeStyle = 'rgba(245, 248, 252, 0.92)';
    ng.lineWidth = 4;
    for (let i = 0; i <= 128; i += 24) {
      ng.beginPath(); ng.moveTo(i, 0); ng.lineTo(i, 128); ng.stroke();
      ng.beginPath(); ng.moveTo(0, i); ng.lineTo(128, i); ng.stroke();
    }
    const netTex = new THREE.CanvasTexture(netCanvas);
    netTex.wrapS = THREE.RepeatWrapping;
    netTex.wrapT = THREE.RepeatWrapping;
    netTex.repeat.set(6, 3);
    const netMat = new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.85,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: '#f3f5f8', roughness: 0.35, metalness: 0.45 });

    // Build two facing goals (North goal at z = FP.z0 + 0.85, South goal at z = FP.z1 - 0.85)
    const goalW = 4.4;
    const goalH = 2.15;
    const goalD = 1.1;
    const postR = 0.055;
    const postGeo = new THREE.CylinderGeometry(postR, postR, goalH, 10);
    const barGeo = new THREE.CylinderGeometry(postR, postR, goalW + postR * 2, 10);
    barGeo.rotateZ(Math.PI / 2);
    const depthBarGeo = new THREE.CylinderGeometry(postR * 0.72, postR * 0.72, goalD, 8);
    depthBarGeo.rotateX(Math.PI / 2);

    const buildGoal = (goalZ: number, backDir: -1 | 1) => {
      const gGroup = new THREE.Group();
      const backZ = goalZ + backDir * goalD;
      const midZ = (goalZ + backZ) / 2;

      // Front left & right posts
      for (const sx of [-1, 1]) {
        const px = fpCx + sx * (goalW / 2);
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(px, goalH / 2, goalZ);
        post.castShadow = true;
        gGroup.add(post);

        // Rear support post
        const rear = new THREE.Mesh(postGeo, postMat);
        rear.position.set(px, goalH / 2, backZ);
        gGroup.add(rear);

        // Top & bottom side depth bars
        const topDepth = new THREE.Mesh(depthBarGeo, postMat);
        topDepth.position.set(px, goalH, midZ);
        const botDepth = new THREE.Mesh(depthBarGeo, postMat);
        botDepth.position.set(px, 0.05, midZ);
        gGroup.add(topDepth, botDepth);

        // Tight post collider
        ctx.collision.addBox(px - 0.09, px + 0.09, 0, goalH, goalZ - 0.09, goalZ + 0.09);
      }

      // Crossbar + rear top & bottom bars
      const crossbar = new THREE.Mesh(barGeo, postMat);
      crossbar.position.set(fpCx, goalH, goalZ);
      crossbar.castShadow = true;
      const rearTop = new THREE.Mesh(barGeo, postMat);
      rearTop.position.set(fpCx, goalH, backZ);
      const rearBot = new THREE.Mesh(barGeo, postMat);
      rearBot.position.set(fpCx, 0.05, backZ);
      gGroup.add(crossbar, rearTop, rearBot);

      // Net panels (back, top, left, right)
      const backNet = new THREE.Mesh(new THREE.PlaneGeometry(goalW, goalH), netMat);
      backNet.position.set(fpCx, goalH / 2, backZ);
      const topNet = new THREE.Mesh(new THREE.PlaneGeometry(goalW, goalD), netMat);
      topNet.rotation.x = Math.PI / 2;
      topNet.position.set(fpCx, goalH, midZ);
      const sideNetGeo = new THREE.PlaneGeometry(goalD, goalH);
      const leftNet = new THREE.Mesh(sideNetGeo, netMat);
      leftNet.rotation.y = Math.PI / 2;
      leftNet.position.set(fpCx - goalW / 2, goalH / 2, midZ);
      const rightNet = new THREE.Mesh(sideNetGeo, netMat);
      rightNet.rotation.y = Math.PI / 2;
      rightNet.position.set(fpCx + goalW / 2, goalH / 2, midZ);
      gGroup.add(backNet, topNet, leftNet, rightNet);

      // Crossbar collider so high shots can hit the crossbar and bounce realistically!
      ctx.collision.addBox(
        fpCx - goalW / 2,
        fpCx + goalW / 2,
        goalH - 0.08,
        goalH + 0.08,
        goalZ - 0.08,
        goalZ + 0.08,
        { seeThrough: true, tag: 'goalpost' },
      );
      // Back net collider so player/vehicles/ball can't clip through the back of the goal
      ctx.collision.addBox(
        fpCx - goalW / 2,
        fpCx + goalW / 2,
        0,
        goalH,
        Math.min(backZ - 0.08, backZ + 0.08),
        Math.max(backZ - 0.08, backZ + 0.08),
        { seeThrough: true, tag: 'goalnet' },
      );
      ctx.root.add(gGroup);
    };

    buildGoal(FP.z0 + 1.0, -1); // North goal (net extends toward z = -4.1)
    buildGoal(FP.z1 - 1.0, 1);  // South goal (net extends toward z = 16.1)
  }

  // ---------------------------------------------------------------- Büyük, Işıklı ve Süslü 3D Yılbaşı Ağacı
  // Prominent spot in the school yard plaza (x: -17.2, z: -2.2), clear of walkways, courts & patrols
  {
    const tx = -17.2;
    const tz = -2.2;
    const treeGroup = new THREE.Group();
    treeGroup.name = 'newyear-tree';
    treeGroup.position.set(tx, 0, tz);

    // Festive red base skirt & wooden trunk
    const skirtMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.72 });
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 0.14, 18), skirtMat);
    skirt.position.y = 0.07;
    skirt.receiveShadow = true;
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.35, 10), trunkMat);
    trunk.position.y = 0.68;
    trunk.castShadow = true;
    treeGroup.add(skirt, trunk);

    // 5 lush layered pine tiers reaching ~6.9m tall
    const pineMat1 = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.82 });
    const pineMat2 = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.8 });
    const tiers = [
      { y: 1.95, r: 2.35, h: 2.15 },
      { y: 3.15, r: 1.92, h: 1.95 },
      { y: 4.25, r: 1.48, h: 1.72 },
      { y: 5.2, r: 1.05, h: 1.45 },
      { y: 6.02, r: 0.64, h: 1.12 },
    ];
    tiers.forEach((tier, idx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 14), idx % 2 === 0 ? pineMat1 : pineMat2);
      cone.position.y = tier.y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      treeGroup.add(cone);
    });

    // Colorful glossy ornament spheres spiraling around every tier
    const orbGeo = new THREE.SphereGeometry(0.115, 10, 8);
    const orbColors = ['#ef4444', '#facc15', '#3b82f6', '#ec4899', '#22d3ee', '#e2e8f0'];
    const orbMats = orbColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.22, metalness: 0.65, emissive: c, emissiveIntensity: 0.16 }),
    );
    let orbIdx = 0;
    tiers.forEach((tier, tIdx) => {
      const count = 11 - tIdx * 2;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + tIdx * 0.7;
        const frac = 0.28 + (i % 3) * 0.18;
        const oy = tier.y - tier.h * 0.42 + frac * tier.h * 0.62;
        const or = tier.r * (1 - frac * 0.78) + 0.04;
        const orb = new THREE.Mesh(orbGeo, orbMats[orbIdx++ % orbMats.length]);
        orb.position.set(Math.cos(angle) * or, oy, Math.sin(angle) * or);
        treeGroup.add(orb);
      }
    });

    // Glowing twinkling fairy lights spiraling around the tree
    const lightGeo = new THREE.SphereGeometry(0.068, 8, 6);
    const lightColors = ['#fde047', '#fb7185', '#38bdf8', '#4ade80', '#fb923c', '#f8fafc'];
    const lightMats = lightColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5, roughness: 0.2 }),
    );
    for (let i = 0; i < 38; i++) {
      const t = i / 37;
      const angle = t * Math.PI * 10;
      const ly = 1.2 + t * 5.05;
      const lr = 2.15 * (1 - t * 0.84) + 0.08;
      const bulb = new THREE.Mesh(lightGeo, lightMats[i % lightMats.length]);
      bulb.position.set(Math.cos(angle) * lr, ly, Math.sin(angle) * lr);
      treeGroup.add(bulb);
    }

    // Glowing golden star topper + warm point light
    const starMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#f59e0b',
      emissiveIntensity: 1.8,
      roughness: 0.25,
      metalness: 0.5,
    });
    const starA = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), starMat);
    starA.position.y = 6.72;
    const starB = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), starMat);
    starB.position.y = 6.72;
    starB.rotation.y = Math.PI / 4;
    treeGroup.add(starA, starB);

    const treeGlow = new THREE.PointLight(0xffdd88, 12, 16, 1.5);
    treeGlow.position.set(0, 4.4, 0);
    treeGroup.add(treeGlow);

    // Colorful wrapped gift boxes around the tree base
    const giftSpecs = [
      { x: 0.95, z: 0.65, w: 0.52, h: 0.42, d: 0.52, color: '#dc2626' },
      { x: -0.95, z: 0.72, w: 0.58, h: 0.36, d: 0.44, color: '#2563eb' },
      { x: 0.22, z: 1.15, w: 0.44, h: 0.48, d: 0.44, color: '#16a34a' },
      { x: -0.78, z: -0.82, w: 0.5, h: 0.4, d: 0.5, color: '#d97706' },
      { x: 0.86, z: -0.76, w: 0.46, h: 0.34, d: 0.56, color: '#9333ea' },
    ];
    const ribbonMat = new THREE.MeshStandardMaterial({ color: '#fde047', roughness: 0.35 });
    for (const g of giftSpecs) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(g.w, g.h, g.d),
        new THREE.MeshStandardMaterial({ color: g.color, roughness: 0.55 }),
      );
      box.position.set(g.x, 0.14 + g.h / 2, g.z);
      const rib1 = new THREE.Mesh(new THREE.BoxGeometry(g.w + 0.02, g.h + 0.02, 0.07), ribbonMat);
      rib1.position.copy(box.position);
      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, g.h + 0.02, g.d + 0.02), ribbonMat);
      rib2.position.copy(box.position);
      treeGroup.add(box, rib1, rib2);
    }

    ctx.root.add(treeGroup);
    ctx.collision.addBox(tx - 1.15, tx + 1.15, 0, 4.2, tz - 1.15, tz + 1.15, { tag: 'newyear-tree' });

    // Gentle twinkling lights & rotating star topper
    ctx.updaters.push((t) => {
      starA.rotation.y = t * 0.9;
      starB.rotation.y = -t * 0.9;
      for (let i = 0; i < lightMats.length; i++) {
        lightMats[i].emissiveIntensity = 1.05 + 0.85 * Math.sin(t * 3.4 + i * 1.1);
      }
      treeGlow.intensity = 10.5 + Math.sin(t * 2.4) * 2.0;
    });
  }

  // basketball hoops
  for (const [z, dir] of [[1.6, 1], [24.4, -1]] as const) {
    boxMM(ctx, -34.1, -33.9, 0, 3.4, z - 0.1, z + 0.1, M.metal);
    boxMM(ctx, -34.9, -33.1, 2.9, 4.0, z + dir * 0.4 - 0.04, z + dir * 0.4 + 0.04, M.white, { collide: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 6, 16), M.red);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-34, 3.05, z + dir * 0.7);
    ctx.root.add(ring);
  }
  // ---------------------------------------------------------------- Atatürk Köşesi & Bayrak Direği
  // Positioned neatly beside the entrance ceremonial area (x: -24.2..-19.8, z: -12.6..-9.8),
  // clear of the main walkway, basketball court and patrol lanes.
  const marbleMat = new THREE.MeshStandardMaterial({ color: '#ece9e2', roughness: 0.32, metalness: 0.05 });
  const marbleTrimMat = new THREE.MeshStandardMaterial({ color: '#c7c1b6', roughness: 0.5 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: '#a87d44', roughness: 0.3, metalness: 0.78 });

  // Low walkable ceremonial step (height 0.14 <= stepHeight, zero snagging)
  boxMM(ctx, -24.2, -19.8, 0, 0.14, -12.6, -9.8, marbleTrimMat, { collide: false });
  boxMM(ctx, -24.0, -20.0, 0.14, 0.18, -12.4, -10.0, marbleMat, { collide: false });

  // Main marble pedestal (clean, tight collider only on the plinth itself)
  const bx = -22.6, bz = -11.2;
  boxMM(ctx, bx - 0.58, bx + 0.58, 0.18, 1.52, bz - 0.58, bz + 0.58, marbleMat, { tag: 'ataturk-pedestal' });
  boxMM(ctx, bx - 0.68, bx + 0.68, 0.18, 0.34, bz - 0.68, bz + 0.68, marbleTrimMat, { collide: false });
  boxMM(ctx, bx - 0.64, bx + 0.64, 1.46, 1.56, bz - 0.64, bz + 0.64, marbleTrimMat, { collide: false });

  // Engraved front plaque facing the school yard (+Z)
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.76),
    new THREE.MeshStandardMaterial({
      map: signTexture(['MUSTAFA KEMAL', 'ATATÜRK', 'NE MUTLU TÜRKÜM DİYENE'], {
        w: 512, h: 400, bg: '#262320', fg: '#e9cfa0', border: '#c49b52',
      }),
      roughness: 0.4,
    }),
  );
  plaque.position.set(bx, 0.9, bz + 0.59);
  ctx.root.add(plaque);

  // Sculpted bronze Atatürk bust cleanly centered on top of pedestal
  const bustGroup = new THREE.Group();
  bustGroup.position.set(bx, 1.56, bz);
  const bustBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.12, 16), bronzeMat);
  bustBase.position.y = 0.06;
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.24), bronzeMat);
  shoulders.position.y = 0.26;
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.26), bronzeMat);
  lapelL.position.set(-0.11, 0.27, 0.02);
  lapelL.rotation.z = 0.22;
  const lapelR = lapelL.clone();
  lapelR.position.x = 0.11;
  lapelR.rotation.z = -0.22;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 12), bronzeMat);
  neck.position.y = 0.45;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), bronzeMat);
  head.scale.set(0.92, 1.12, 0.98);
  head.position.set(0, 0.64, 0.01);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.04, 0.05), bronzeMat);
  brow.position.set(0, 0.69, 0.14);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), bronzeMat);
  hair.position.set(0, 0.67, -0.01);
  hair.rotation.x = -0.25;
  bustGroup.add(bustBase, shoulders, lapelL, lapelR, neck, head, brow, hair);
  bustGroup.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
  });
  ctx.root.add(bustGroup);

  // Flag pole symmetrically placed right beside the bust on the same marble plinth
  const fx = -20.6, fz = -11.2;
  boxMM(ctx, fx - 0.25, fx + 0.25, 0.18, 0.56, fz - 0.25, fz + 0.25, marbleTrimMat);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 10, 8), M.metal);
  pole.position.set(fx, 5.18, fz);
  pole.castShadow = true;
  ctx.root.add(pole);
  const flagGeo = new THREE.PlaneGeometry(2.4, 1.6, 16, 8);
  flagGeo.translate(1.2, 0, 0);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.8 }));
  flag.position.set(fx + 0.05, 9.15, fz);
  flag.castShadow = true;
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

  // Indoor Atatürk Köşesi cleanly mounted on the lobby wall with wooden frame (clear of doorways & NPC name tags)
  boxMM(ctx, -10.08, -7.12, 1.7, 3.14, CZ + 0.15, CZ + 0.18, M.wood, { collide: false });
  const indoorAtaturk = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 1.3),
    new THREE.MeshStandardMaterial({
      map: signTexture(['ATATÜRK KÖŞESİ', 'İstiklâl Marşı • Gençliğe Hitabe'], {
        w: 896, h: 416, bg: '#5a1e22', fg: '#f4e8ce', border: '#d4af37',
      }),
      roughness: 0.72,
    }),
  );
  indoorAtaturk.position.set(-8.6, 2.42, CZ + 0.19);
  ctx.root.add(indoorAtaturk);

  // trees, bushes, benches
  for (let x = LOT.x0 + 3; x < LOT.x1 - 2; x += 7) {
    if (x > -17 && x < 1) continue;
    ctx.props.addTree(x, LOT.z1 - 1.6, 0.9 + Math.random() * 0.3);
  }
  for (let x = LOT.x0 + 4; x < LOT.x1 - 2; x += 9) ctx.props.addTree(x, LOT.z0 + 1.5, 1.0);
  const bush = (x: number, z: number, s = 1) => {
    ctx.props.addBush(x, z, s);
    ctx.hideSpots.push({ pos: V(x, 0, z), radius: 1.25 * s });
  };
  [-2, 1.5, 5, 8.5].forEach((z) => bush(LOT.x0 + 1.6, z, 1.1));
  bush(-28.0, -14.8); bush(-31.0, -14.8); bush(-1.8, -14.8); bush(1.4, -14.8);
  bush(41.5, -12, 1.2); bush(41.5, -25, 1.2); bush(-30, -37.8, 1.2);
  ctx.props.addBench(B.x0 - 1.4, 3, -Math.PI / 2);
  ctx.props.addBench(B.x0 - 1.4, 8, -Math.PI / 2);
  ctx.props.addBench(0, LOT.z1 - 2.8, Math.PI);
  ctx.props.addBench(7, LOT.z1 - 2.8, Math.PI);

  // ---------------------------------------------------------------- zones
  ctx.zones.push(
    { id: '8n', label: '8/N Sınıfı', minX: -40, maxX: -28, minZ: A.z0, maxZ: CZ, school: true },
    { id: 'office', label: 'Müdür Odası', minX: -16, maxX: -4, minZ: A.z0, maxZ: CZ, restricted: true, school: true },
    { id: 'mind_games', label: 'Akıl Oyunları Sınıfı', minX: -28, maxX: -16, minZ: A.z0, maxZ: CZ, school: true },
    { id: 'teachers', label: 'Öğretmenler Odası', minX: 8, maxX: 34, minZ: A.z0, maxZ: CZ, school: true },
    { id: '6g', label: '6-G Sınıfı', minX: -4, maxX: 8, minZ: A.z0, maxZ: CZ, school: true },
    { id: 'kantin', label: 'Okul Kantini', minX: 20, maxX: 34, minZ: -21, maxZ: -10, school: true },
    { id: '7f', label: '7/F Sınıfı', minX: 20, maxX: 34, minZ: -10, maxZ: 1, school: true },
    { id: '8a', label: '8/A Sınıfı', minX: 20, maxX: 34, minZ: 1, maxZ: 12, school: true },
    { id: 'memorial', label: 'Serap Güner Anıtı • Arka Bahçe', minX: -10.2, maxX: -1.8, minZ: -39.2, maxZ: -33.2, school: true },
    { id: 'corridor', label: 'Koridor', minX: A.x0, maxX: A.x1, minZ: A.z0, maxZ: A.z1, school: true },
    { id: 'school', label: 'Okul Bahçesi', minX: LOT.x0, maxX: LOT.x1, minZ: LOT.z0, maxZ: LOT.z1, school: true },
  );

  return {
    gate: V(-8, 0, LOT.z1),
    eylulSpot,
    serapMemorial,
    setMemorialFlowers: (count: number) => {
      for (let i = 0; i < placedBouquets.length; i++) {
        placedBouquets[i].visible = i < count;
      }
    },
    entrance: V(-10, FLOOR, -15),
    lobby: V(-10, FLOOR, -18.6),
    desk6G: V(-2.4 - 0.28, FLOOR, -23.75 + 0.52), // Yiğit's seat (Cam Kenarı 4. sıra)
    sefaSeat: V(-2.4 + 0.28, FLOOR, -23.75 + 0.52), // Sefa beside Yiğit
    betulSeat: V(1.8 + 0.28, FLOOR, -24.9 + 0.52), // Betül beside Lena
    lenaSeat: V(1.8 - 0.28, FLOOR, -24.9 + 0.52), // Lena (Orta Sıra 3. sıra)
    ihsanSeat: V(5.8 - 0.28, FLOOR, -23.75 + 0.52), // İhsan (Duvar Kenarı 4. sıra)
    teacherSpot: V(g6.x0 + 2.9, FLOOR, -28.5), // Active teacher beside left teacher desk & blackboard
    blackboard: dynamicBoard,
    kantin: V(27.4, FLOOR, -15.5), // Inside the walkable indoor Kantin counter!
    chessTable: chessCenter,
    footballCenter: V(8, 0, 6),
    elevatorSpots: [V(ELEV_X, FLOOR, -17.65), V(ELEV_X, FLOOR2, -17.65), V(ELEV_X, FLOOR3, -17.65)],
    detention: V(-10, FLOOR, -18.8),
    pages: [V(-22, 0, -35.5), V(39.5, 0, -18), V(-40.5, 0, 21.5)],
    patrolPrincipal: [V(-10, 0, -8.2), V(-26, 0, -7.0), V(-22, 0, 12), V(-8, 0, 21), V(10, 0, 19), V(14, 0, -6)],
    patrolBulent: [V(-36, FLOOR, -18.6), V(-10, FLOOR, -18.6), V(16, FLOOR, -18.6), V(5.6, FLOOR, -18.6), V(5.6, FLOOR, -21.8), V(5.6, FLOOR, -18.6)],
    patrolRagip: [V(-8, 0, 21), V(38, 0, 21), V(39, 0, 16), V(39, 0, -32.5), V(-44, 0, -32.5), V(-44, 0, -9), V(-30, 0, 21)],
  };
}
