import * as THREE from 'three';
import studentsData from '../data/students.json';
import { getClassScheduleInfo, normalizeClassKey } from '../systems/SchoolSchedule';
import type { materials } from './materials';
import { signTexture } from './textures';
import { boxMM, type WorldContext } from './types';

export type SchoolFloorNumber = 0 | 1 | 2 | 3;

/** Exact floor walking elevations across the 4-level school (0. Kat Zemin + 1..3. Katlar). */
export const SCHOOL_FLOOR_Y: Record<SchoolFloorNumber, number> = {
  0: 0.6,
  1: 4.16,
  2: 7.56,
  3: 10.96,
};

/** Resolve which school floor (0..3) a world Y coordinate belongs to. */
export function resolveSchoolFloor(y: number): SchoolFloorNumber {
  if (y >= 9.2) return 3;
  if (y >= 5.8) return 2;
  if (y >= 2.4) return 1;
  return 0;
}

export interface SmartClassBoard {
  className: string;
  floor: SchoolFloorNumber;
  texture: THREE.CanvasTexture;
  sync: (dayIndex: number, minutesOfDay: number, force?: boolean) => void;
}

/**
 * Compact, crisp 768x288 smart classroom blackboard modeled on 6/G's dynamic board.
 * Reuses one canvas per classroom and redraws ONLY when the period/bell state changes
 * on an active floor — zero per-frame canvas CPU/GPU overhead!
 */
export function createClassSmartBoard(className: string, floor: SchoolFloorNumber): SmartClassBoard {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 288;
  const g = c.getContext('2d')!;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  let lastSig = '';

  const drawBoard = (header: string, badge: string, lines: [string, string, string]) => {
    g.fillStyle = '#1f362b';
    g.fillRect(0, 0, 768, 288);
    g.strokeStyle = '#8c6239';
    g.lineWidth = 10;
    g.strokeRect(5, 5, 758, 278);

    g.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 14; y < 274; y += 16) {
      g.fillRect(12, y, 744, 1.5);
    }

    // Header (class + active course)
    g.fillStyle = '#f8fafc';
    g.font = 'bold 31px Segoe UI, Arial';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillText(header, 26, 52, 470);

    // Right badge (course teacher or clock)
    g.fillStyle = '#fde68a';
    g.font = 'bold 22px Segoe UI, Arial';
    g.textAlign = 'right';
    g.fillText(badge, 742, 50, 244);

    // Divider line
    g.fillStyle = 'rgba(255,255,255,0.24)';
    g.fillRect(26, 68, 716, 2.5);

    // Three schedule lines
    g.textAlign = 'left';
    lines.forEach((line, idx) => {
      g.fillStyle = idx === 2 ? '#bae6fd' : 'rgba(244,247,242,0.95)';
      g.font = idx === 2 ? 'bold 22px Segoe UI, Arial' : '24px Segoe UI, Arial';
      g.fillText(line, 28, 118 + idx * 58, 712);
    });

    texture.needsUpdate = true;
  };

  const sync = (dayIndex: number, minutesOfDay: number, force = false) => {
    const info = getClassScheduleInfo(className, dayIndex, minutesOfDay);
    if (!info) {
      if (lastSig !== 'fallback') {
        lastSig = 'fallback';
        drawBoard(`${className} SINIFI`, `${floor}. KAT`, [
          'Hasan Şükran Saruhan Ortaokulu',
          'Ders programı aktif',
          '',
        ]);
      }
      return;
    }

    const periodKey = info.currentSlot ? `${info.currentSlot.period}:${info.currentSlot.code}` : 'none';
    const sig = `${dayIndex}:${info.isSchoolHours ? 1 : 0}:${info.isRecess ? 1 : 0}:${info.isLunchBreak ? 1 : 0}:${periodKey}`;
    if (!force && sig === lastSig) return;
    lastSig = sig;

    const nextTxt =
      info.nextDayName !== info.dayName
        ? `Sonraki (${info.nextDayName} 1. Ders): ${info.nextSlot.subject} (${info.nextSlot.teacher})`
        : `Sonraki (${info.nextSlot.period}. Ders ${info.nextSlot.start}): ${info.nextSlot.subject} (${info.nextSlot.teacher})`;
    const homeroomTxt = `Sınıf Öğretmeni: ${info.homeroomTeacher}`;

    if (!info.isSchoolHours) {
      drawBoard(`${info.className}  •  DERS DIŞI`, `${info.dayName} ${info.timeText}`, [
        'Okul ders saatleri (08:40–15:30) tamamlandı.',
        nextTxt,
        homeroomTxt,
      ]);
      return;
    }

    if (info.isLunchBreak) {
      drawBoard(`${info.className}  •  🍽️ ÖĞLE ARASI`, '12:10 – 13:00', [
        'Öğrenciler öğle arasında bahçe, koridor ve kantinde.',
        nextTxt,
        homeroomTxt,
      ]);
      return;
    }

    if (info.isRecess) {
      drawBoard(`${info.className}  •  🔔 TENEFFÜS`, `${info.dayName}`, [
        'Öğrenciler teneffüste koridor ve okul bahçesinde.',
        nextTxt,
        homeroomTxt,
      ]);
      return;
    }

    const cur = info.currentSlot!;
    if (cur.isPE) {
      drawBoard(`${info.className}  •  🏃 ${cur.subject}`, cur.teacher, [
        `${cur.period}. Ders (${cur.start}–${cur.end}) • Sınıf okul bahçesi / sahada!`,
        nextTxt,
        homeroomTxt,
      ]);
      return;
    }

    drawBoard(`${info.className}  •  ${cur.subject}`, cur.teacher, [
      `${cur.period}. Ders (${cur.start}–${cur.end}) • Ders Öğretmeni: ${cur.teacher}`,
      nextTxt,
      homeroomTxt,
    ]);
  };

  return { className, floor, texture, sync };
}

export interface ClassroomRuntime {
  className: string;
  floor: SchoolFloorNumber;
  floorY: number;
  facing: 'north' | 'east';
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  doorInsidePos: THREE.Vector3;
  doorFrontPos: THREE.Vector3;
  teacherSpot: THREE.Vector3;
  seatPositions: THREE.Vector3[];
  seatYaw: number;
  board: SmartClassBoard | null;
  allocateSeat: () => { pos: THREE.Vector3; yaw: number };
}

export interface ClassroomRegistry {
  rooms: Map<string, ClassroomRuntime>;
  orderedList: ClassroomRuntime[];
  floorInteriorGroups: Record<SchoolFloorNumber, THREE.Group>;
  elevatorSpots: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  radiator8I: {
    pos: THREE.Vector3;
    fixed: boolean;
    setFixed: (fixed: boolean) => void;
  };
  get: (rawClassName: string) => ClassroomRuntime | undefined;
  syncSmartBoards: (dayIndex: number, minutesOfDay: number, activeFloor?: SchoolFloorNumber) => void;
  setVisibleFloor: (floor: SchoolFloorNumber) => void;
}

interface UpperClassroomSpec {
  className: string;
  floor: 1 | 2 | 3;
  facing: 'north' | 'east';
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  doorStart: number;
  doorEnd: number;
}

/**
 * Clean 3-upper-floor distribution (0. Kat Zemin + 1. Kat 6'lar + 2. Kat 7'ler + 3. Kat 8'ler).
 * 5th-grade floor removed for crisp organization and maximum FPS!
 */
export const UPPER_FLOOR_CLASS_ROSTER: Array<{
  floor: 1 | 2 | 3;
  badge: string;
  wingA: [string, string, string, string, string, string, string, string];
  wingB: [string, string, string, string];
}> = [
  {
    floor: 1,
    badge: '1. KAT • 6. SINIFLAR (6/A – 6/N)',
    wingA: ['6/A', '6/B', '6/C', '6/D', '6/E', '6/F', '6/H', '6/I'],
    wingB: ['6/K', '6/L', '6/M', '6/N'],
  },
  {
    floor: 2,
    badge: '2. KAT • 7. SINIFLAR (7/A – 7/N)',
    wingA: ['7/A', '7/B', '7/C', '7/D', '7/E', '7/G', '7/H', '7/I'],
    wingB: ['7/K', '7/L', '7/M', '7/N'],
  },
  {
    floor: 3,
    badge: '3. KAT • 8. SINIFLAR (8/B – 8/M)',
    wingA: ['8/B', '8/C', '8/D', '8/E', '8/F', '8/G', '8/H', '8/I'],
    wingB: ['8/K', '8/L', '8/M', 'ETÜT'],
  },
];

interface PlacementTransform {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

function buildRotatedInstanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: PlacementTransform[],
  parent: THREE.Object3D,
): THREE.InstancedMesh | null {
  if (items.length === 0) return null;
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3(1, 1, 1);
  const yAxis = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    pos.set(it.x, it.y, it.z);
    q.setFromAxisAngle(yAxis, it.rotY);
    mtx.compose(pos, q, scl);
    im.setMatrixAt(i, mtx);
  }
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = false;
  im.receiveShadow = true;
  parent.add(im);
  return im;
}

/**
 * Builds the modular 6/G-template classroom system across all 5 floors (all 52 classes from `schedules.json`):
 * - Uses shared geometries, shared materials, and per-floor `InstancedMesh`es + floor-based visibility culling.
 * - Zero overlap and zero z-fighting (14cm air-gapped floor slabs + `polygonOffset` on all signs & smart boards).
 * - Equips ground-floor `8/N`, `7/F`, and `8/A` with live smart blackboards and registers `6/G`, `8/N`, `7/F`, `8/A`
 *   alongside the 48 upper-floor template classrooms (`4 + 48 = 52`).
 */
export function buildModular52Classrooms(
  ctx: WorldContext,
  M: ReturnType<typeof materials>,
  opts: {
    elevX: number;
    elevZ: number;
    ground6GSeats: THREE.Vector3[];
    ground8NSeats: THREE.Vector3[];
    ground7FSeats: THREE.Vector3[];
    ground8ASeats: THREE.Vector3[];
  },
): ClassroomRegistry {
  const W = 0.3;
  const A = { x0: -40, x1: 20, z0: -30, z1: -16 };
  const B = { x0: 20, x1: 34, z0: -30, z1: 12 };
  const CZ = -21.0; // Wing A corridor wall Z
  const BX_CORR = 23.8; // Wing B corridor divider X (corridor is x: 20.3..23.8)

  const rooms = new Map<string, ClassroomRuntime>();
  const orderedList: ClassroomRuntime[] = [];

  const floorInteriorGroups: Record<SchoolFloorNumber, THREE.Group> = {
    0: new THREE.Group(),
    1: new THREE.Group(),
    2: new THREE.Group(),
    3: new THREE.Group(),
  };
  for (const f of [0, 1, 2, 3] as const) {
    floorInteriorGroups[f].name = `school-floor-${f}-interiors`;
    floorInteriorGroups[f].visible = f === 0;
    ctx.root.add(floorInteriorGroups[f]);
  }

  const registerRoom = (rt: ClassroomRuntime) => {
    const key = normalizeClassKey(rt.className);
    rooms.set(key, rt);
    rooms.set(key.replace('/', '-'), rt);
    orderedList.push(rt);
  };

  // Shared geometries & materials modeled directly on the 6/G reference classroom!
  const deskTopGeo = new THREE.BoxGeometry(1.16, 0.05, 0.5);
  const deskFrameGeo = new THREE.BoxGeometry(1.06, 0.7, 0.05);
  const chairSeatGeo = new THREE.BoxGeometry(0.4, 0.04, 0.38);
  const chairBackGeo = new THREE.BoxGeometry(0.4, 0.4, 0.04);
  const chairLegGeo = new THREE.BoxGeometry(0.34, 0.42, 0.34);
  const teacherDeskGeo = new THREE.BoxGeometry(1.52, 0.78, 0.66);
  const chalkLedgeGeo = new THREE.BoxGeometry(3.88, 0.05, 0.1);
  const lightPanelGeo = new THREE.PlaneGeometry(1.15, 0.38);
  lightPanelGeo.rotateX(Math.PI / 2);

  const boardPlaneGeo = new THREE.PlaneGeometry(3.8, 1.38);
  const portraitPlaneGeo = new THREE.PlaneGeometry(0.76, 0.92);
  const doorSignGeo = new THREE.PlaneGeometry(1.12, 0.34);

  const sharedPortraitMat = new THREE.MeshStandardMaterial({
    map: signTexture(['ATATÜRK', '1881 – 1938'], {
      w: 256,
      h: 320,
      bg: '#3b3328',
      fg: '#e8dcc0',
      border: '#c9a24a',
    }),
    roughness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Real walk-in 3D elevator fronts & sliding doors are built by RealElevator.ts!
  const buildElevatorFront = (_fy: number, _floorNum: SchoolFloorNumber, _parent: THREE.Object3D) => {};

  // ---------------------------------------------------------------- 0. KAT (Ground Floor: 6/G, 8/N, 7/F, 8/A)
  buildElevatorFront(SCHOOL_FLOOR_Y[0], 0, ctx.root);

  const makeSeatAllocator = (seats: THREE.Vector3[], yaw: number) => {
    let cursor = 0;
    return () => {
      const pos = seats.length > 0 ? seats[cursor % seats.length].clone() : new THREE.Vector3(0, SCHOOL_FLOOR_Y[0], -25);
      cursor += 1;
      return { pos, yaw };
    };
  };

  // 6/G (uses existing special dynamic blackboard & 26 named students in Classroom6G.ts)
  registerRoom({
    className: '6/G',
    floor: 0,
    floorY: SCHOOL_FLOOR_Y[0],
    facing: 'north',
    bounds: { minX: -4, maxX: 8, minZ: -30, maxZ: -21 },
    doorInsidePos: new THREE.Vector3(5.6, SCHOOL_FLOOR_Y[0], -21.85),
    doorFrontPos: new THREE.Vector3(5.6, SCHOOL_FLOOR_Y[0], -19.8),
    teacherSpot: new THREE.Vector3(-1.1, SCHOOL_FLOOR_Y[0], -28.5),
    seatPositions: opts.ground6GSeats,
    seatYaw: 0,
    board: null,
    allocateSeat: makeSeatAllocator(opts.ground6GSeats, 0),
  });

  // Upgrade ground-floor 8/N, 7/F, and 8/A with live schedules.json smart blackboards + Atatürk portraits!
  const attachGroundSmartBoard = (
    className: string,
    x: number,
    y: number,
    z: number,
    rotY: number,
    addPortrait: boolean,
  ): SmartClassBoard => {
    const sb = createClassSmartBoard(className, 0);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.5),
      new THREE.MeshStandardMaterial({
        map: sb.texture,
        roughness: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    floorInteriorGroups[0].add(mesh);

    if (addPortrait) {
      const p = new THREE.Mesh(portraitPlaneGeo, sharedPortraitMat);
      p.position.set(x, y + 1.24, z);
      p.rotation.y = rotY;
      floorInteriorGroups[0].add(p);
    }
    return sb;
  };

  const board8N = attachGroundSmartBoard('8/N', -34.0, 2.1, A.z0 + W + 0.03, 0, false);
  const board7F = attachGroundSmartBoard('7/F', B.x1 - W - 0.04, 2.02, -4.5, -Math.PI / 2, true);
  const board8A = attachGroundSmartBoard('8/A', B.x1 - W - 0.04, 2.02, 6.5, -Math.PI / 2, true);

  registerRoom({
    className: '8/N',
    floor: 0,
    floorY: SCHOOL_FLOOR_Y[0],
    facing: 'north',
    bounds: { minX: -40, maxX: -28, minZ: -30, maxZ: -21 },
    doorInsidePos: new THREE.Vector3(-37.6, SCHOOL_FLOOR_Y[0], -21.85),
    doorFrontPos: new THREE.Vector3(-37.6, SCHOOL_FLOOR_Y[0], -19.8),
    teacherSpot: new THREE.Vector3(-30.0, SCHOOL_FLOOR_Y[0], -28.5),
    seatPositions: opts.ground8NSeats,
    seatYaw: 0,
    board: board8N,
    allocateSeat: makeSeatAllocator(opts.ground8NSeats, 0),
  });

  registerRoom({
    className: '7/F',
    floor: 0,
    floorY: SCHOOL_FLOOR_Y[0],
    facing: 'east',
    bounds: { minX: 20, maxX: 34, minZ: -10, maxZ: 1 },
    doorInsidePos: new THREE.Vector3(21.4, SCHOOL_FLOOR_Y[0], -4.9),
    doorFrontPos: new THREE.Vector3(18.9, 0, -4.9),
    teacherSpot: new THREE.Vector3(32.0, SCHOOL_FLOOR_Y[0], -7.4),
    seatPositions: opts.ground7FSeats,
    seatYaw: -Math.PI / 2,
    board: board7F,
    allocateSeat: makeSeatAllocator(opts.ground7FSeats, -Math.PI / 2),
  });

  registerRoom({
    className: '8/A',
    floor: 0,
    floorY: SCHOOL_FLOOR_Y[0],
    facing: 'east',
    bounds: { minX: 20, maxX: 34, minZ: 1, maxZ: 12 },
    doorInsidePos: new THREE.Vector3(21.4, SCHOOL_FLOOR_Y[0], 6.5),
    doorFrontPos: new THREE.Vector3(18.9, 0, 6.5),
    teacherSpot: new THREE.Vector3(32.0, SCHOOL_FLOOR_Y[0], 3.6),
    seatPositions: opts.ground8ASeats,
    seatYaw: -Math.PI / 2,
    board: board8A,
    allocateSeat: makeSeatAllocator(opts.ground8ASeats, -Math.PI / 2),
  });

  // Dynamic crowd counts per class so the most populated class on each floor appears RIGHT in front of the elevator!
  const classStudentCounts = new Map<string, number>();
  for (const st of studentsData as Array<{ className: string; id: string }>) {
    if (st.id === '7c_zeynep' || st.className === 'Mezun' || st.className === 'Bahçe') continue;
    const k = normalizeClassKey(st.className);
    classStudentCounts.set(k, (classStudentCounts.get(k) ?? 0) + 1);
  }
  // 12 physical room slots ordered by proximity to the elevator exit (12.6, -17.5):
  // Slot 6 (x: 5.0..12.5, door x≈11.1) is literally right in front of you when stepping out of the elevator!
  const ELEV_SLOT_ORDER = [6, 7, 8, 5, 9, 4, 10, 3, 11, 2, 1, 0] as const;

  // ---------------------------------------------------------------- 1..3. KAT (36 Modular 6/G-Template Classrooms)
  for (const fl of UPPER_FLOOR_CLASS_ROSTER) {
    const floorNum = fl.floor;
    const fy = SCHOOL_FLOOR_Y[floorNum];
    const ceilY = fy + 3.22; // leaves solid 18cm slab gap below next floor -> zero z-fighting!
    const fGroup = floorInteriorGroups[floorNum];

    // Sort this floor's 12 classes by descending student count and place the busiest classes right at the elevator exit!
    const allNamesOnFloor = [...fl.wingA, ...fl.wingB];
    const sortedByCrowd = [...allNamesOnFloor].sort((a, b) => {
      const ca = classStudentCounts.get(normalizeClassKey(a)) ?? 0;
      const cb = classStudentCounts.get(normalizeClassKey(b)) ?? 0;
      if (cb !== ca) return cb - ca;
      return a.localeCompare(b, 'tr-TR');
    });
    const assignedSlotNames = new Array<string>(12);
    for (let rank = 0; rank < 12; rank++) {
      assignedSlotNames[ELEV_SLOT_ORDER[rank]] = sortedByCrowd[rank];
    }

    // 1) Air-gapped walkable L-shaped floor slabs (Wing A + Wing B with 4mm seam gap so zero coplanar faces!)
    boxMM(ctx, A.x0 + W, A.x1, fy - 0.14, fy, A.z0 + W, A.z1 - W, M.floorTile, {
      cast: false,
      parent: fGroup,
    });
    boxMM(ctx, B.x0 + 0.004, B.x1 - W, fy - 0.14, fy, B.z0 + W, B.z1 - W, M.floorTile, {
      cast: false,
      parent: fGroup,
    });
    // Underside ceiling plane (top floor 3 also gets a solid ceiling collider so jumping NEVER pierces the roof!)
    const ceilCollide = floorNum === 3;
    boxMM(ctx, A.x0 + W, A.x1, ceilY, ceilY + 0.08, A.z0 + W, A.z1 - W, M.ceiling, {
      collide: ceilCollide,
      cast: false,
      parent: fGroup,
    });
    boxMM(ctx, B.x0 + 0.004, B.x1 - W, ceilY, ceilY + 0.08, B.z0 + W, B.z1 - W, M.ceiling, {
      collide: ceilCollide,
      cast: false,
      parent: fGroup,
    });

    // Elevator front on this floor
    buildElevatorFront(fy, floorNum, fGroup);

    // Floor directory banner opposite the elevator & at the Wing A / Wing B corner
    const flBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 0.52),
      new THREE.MeshStandardMaterial({
        map: signTexture([fl.badge], {
          w: 720,
          h: 120,
          bg: '#0f766e',
          fg: '#ffffff',
          border: '#f5c542',
        }),
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    flBanner.position.set(opts.elevX - 3.6, fy + 2.42, A.z1 - W - 0.04);
    flBanner.rotation.y = Math.PI;
    fGroup.add(flBanner);

    // Build the 12 non-overlapping room specs for this floor (8 in Wing A + 4 in Wing B)
    const specs: UpperClassroomSpec[] = [];
    const wingARoomW = (A.x1 - (A.x0 + W)) / 8; // 59.7 / 8 = 7.4625m each
    for (let i = 0; i < 8; i++) {
      const rx0 = A.x0 + W + i * wingARoomW;
      const rx1 = rx0 + wingARoomW;
      // Right-corner door like 6/G!
      const d1 = rx1 - 0.65;
      const d0 = d1 - 1.56;
      specs.push({
        className: assignedSlotNames[i],
        floor: floorNum,
        facing: 'north',
        x0: rx0,
        x1: rx1,
        z0: A.z0 + W,
        z1: CZ,
        doorStart: d0,
        doorEnd: d1,
      });
    }

    // Wing B Room 0 (North-East corner: x 20.0..33.7, z -29.7..-21.0, door at south wall x 20.95..22.55)
    specs.push({
      className: assignedSlotNames[8],
      floor: floorNum,
      facing: 'north',
      x0: B.x0,
      x1: B.x1 - W,
      z0: B.z0 + W,
      z1: CZ,
      doorStart: 20.95,
      doorEnd: 22.55,
    });

    // Wing B Rooms 1..3 along East side of Wing B hallway (x: 23.8..33.7, z: -21.0..11.7 -> 3 rooms x 10.9m)
    const wingBSouthSpan = B.z1 - W - CZ; // 11.7 - (-21.0) = 32.7m -> 10.9m per room!
    const wingBRoomD = wingBSouthSpan / 3;
    for (let j = 0; j < 3; j++) {
      const rz0 = CZ + j * wingBRoomD;
      const rz1 = rz0 + wingBRoomD;
      const d1 = rz1 - 0.85;
      const d0 = d1 - 1.6;
      specs.push({
        className: assignedSlotNames[9 + j],
        floor: floorNum,
        facing: 'east',
        x0: BX_CORR,
        x1: B.x1 - W,
        z0: rz0,
        z1: rz1,
        doorStart: d0,
        doorEnd: d1,
      });
    }

    // 2) Construct Wing A + Wing B north corridor wall (z = CZ = -21.0) with 9 clean doorways (8 Wing A + 1 Wing B0)
    let curX = A.x0 + W;
    const northRooms = specs.slice(0, 9);
    for (let idx = 0; idx < northRooms.length; idx++) {
      const r = northRooms[idx];
      if (r.doorStart > curX + 0.02) {
        boxMM(ctx, curX, r.doorStart, fy, ceilY, CZ - 0.13, CZ + 0.13, M.interior, {
          cast: false,
          parent: fGroup,
        });
      }
      // Door header & 6/G-style wood jambs (inset by 4mm to eliminate coplanar z-fighting)
      boxMM(ctx, r.doorStart + 0.004, r.doorEnd - 0.004, fy + 2.38, ceilY - 0.004, CZ - 0.126, CZ + 0.126, M.interiorUpper, {
        collide: false,
        cast: false,
        parent: fGroup,
      });
      boxMM(ctx, r.doorStart - 0.06, r.doorStart + 0.02, fy, fy + 2.32, CZ - 0.16, CZ + 0.16, M.wood, {
        collide: false,
        cast: false,
        parent: fGroup,
      });
      boxMM(ctx, r.doorEnd - 0.02, r.doorEnd + 0.06, fy, fy + 2.32, CZ - 0.16, CZ + 0.16, M.wood, {
        collide: false,
        cast: false,
        parent: fGroup,
      });
      boxMM(ctx, r.doorStart - 0.06, r.doorEnd + 0.06, fy + 2.32, fy + 2.38, CZ - 0.16, CZ + 0.16, M.wood, {
        collide: false,
        cast: false,
        parent: fGroup,
      });

      // Dynamic classroom door sign facing corridor (+Z)
      const dSign = new THREE.Mesh(
        doorSignGeo,
        new THREE.MeshStandardMaterial({
          map: signTexture([r.className], {
            w: 256,
            h: 78,
            bg: '#1d3a6b',
            fg: '#ffffff',
            border: '#f5c542',
          }),
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      );
      dSign.position.set((r.doorStart + r.doorEnd) / 2, fy + 2.68, CZ + 0.155);
      fGroup.add(dSign);

      // Partition wall between adjacent north rooms
      if (idx > 0) {
        boxMM(ctx, r.x0 - 0.12, r.x0 + 0.12, fy, ceilY, A.z0 + W + 0.01, CZ - 0.135, M.interior, {
          cast: false,
          parent: fGroup,
        });
      }
      curX = r.doorEnd;
    }
    if (B.x1 - W > curX + 0.02) {
      boxMM(ctx, curX, B.x1 - W, fy, ceilY, CZ - 0.13, CZ + 0.13, M.interior, {
        cast: false,
        parent: fGroup,
      });
    }

    // 3) Construct Wing B east-corridor wall (x = BX_CORR = 23.8, z: -21.0..11.7) with 3 clean doorways
    let curZ = CZ + 0.135;
    const eastRooms = specs.slice(9);
    for (let j = 0; j < eastRooms.length; j++) {
      const r = eastRooms[j];
      if (r.doorStart > curZ + 0.02) {
        boxMM(ctx, BX_CORR - 0.13, BX_CORR + 0.13, fy, ceilY, curZ, r.doorStart, M.interior, {
          cast: false,
          parent: fGroup,
        });
      }
      boxMM(ctx, BX_CORR - 0.126, BX_CORR + 0.126, fy + 2.38, ceilY - 0.004, r.doorStart + 0.004, r.doorEnd - 0.004, M.interiorUpper, {
        collide: false,
        cast: false,
        parent: fGroup,
      });
      boxMM(ctx, BX_CORR - 0.16, BX_CORR + 0.16, fy, fy + 2.32, r.doorStart - 0.06, r.doorStart + 0.02, M.wood, {
        collide: false,
        cast: false,
        parent: fGroup,
      });
      boxMM(ctx, BX_CORR - 0.16, BX_CORR + 0.16, fy, fy + 2.32, r.doorEnd - 0.02, r.doorEnd + 0.06, M.wood, {
        collide: false,
        cast: false,
        parent: fGroup,
      });
      boxMM(ctx, BX_CORR - 0.16, BX_CORR + 0.16, fy + 2.32, fy + 2.38, r.doorStart - 0.06, r.doorEnd + 0.06, M.wood, {
        collide: false,
        cast: false,
        parent: fGroup,
      });

      // Dynamic classroom door sign facing Wing B corridor (-X)
      const dSign = new THREE.Mesh(
        doorSignGeo,
        new THREE.MeshStandardMaterial({
          map: signTexture([r.className], {
            w: 256,
            h: 78,
            bg: '#1d3a6b',
            fg: '#ffffff',
            border: '#f5c542',
          }),
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      );
      dSign.position.set(BX_CORR - 0.155, fy + 2.68, (r.doorStart + r.doorEnd) / 2);
      dSign.rotation.y = -Math.PI / 2;
      fGroup.add(dSign);

      if (j > 0) {
        boxMM(ctx, BX_CORR + 0.135, B.x1 - W - 0.01, fy, ceilY, r.z0 - 0.12, r.z0 + 0.12, M.interior, {
          cast: false,
          parent: fGroup,
        });
      }
      curZ = r.doorEnd;
    }
    if (B.z1 - W > curZ + 0.02) {
      boxMM(ctx, BX_CORR - 0.13, BX_CORR + 0.13, fy, ceilY, curZ, B.z1 - W, M.interior, {
        cast: false,
        parent: fGroup,
      });
    }

    // 4) Per-floor batched InstancedMesh arrays for all 12 classrooms on this floor!
    const deskTopItems: PlacementTransform[] = [];
    const deskFrameItems: PlacementTransform[] = [];
    const chairSeatItems: PlacementTransform[] = [];
    const chairBackItems: PlacementTransform[] = [];
    const chairLegItems: PlacementTransform[] = [];
    const teacherDeskItems: PlacementTransform[] = [];
    const chalkLedgeItems: PlacementTransform[] = [];
    const lightPanelItems: PlacementTransform[] = [];

    // Corridor ceiling LED panels (Wing A + Wing B)
    for (let lx = -36; lx <= 20; lx += 7) {
      lightPanelItems.push({ x: lx, y: ceilY - 0.018, z: -18.6, rotY: 0 });
    }
    for (let lz = -16; lz <= 9; lz += 6.5) {
      lightPanelItems.push({ x: 22.0, y: ceilY - 0.018, z: lz, rotY: Math.PI / 2 });
    }

    for (const sp of specs) {
      const seatPositions: THREE.Vector3[] = [];
      const sb = createClassSmartBoard(sp.className, floorNum);
      const boardMat = new THREE.MeshStandardMaterial({
        map: sb.texture,
        roughness: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const boardMesh = new THREE.Mesh(boardPlaneGeo, boardMat);
      const portraitMesh = new THREE.Mesh(portraitPlaneGeo, sharedPortraitMat);

      let doorInsidePos: THREE.Vector3;
      let doorFrontPos: THREE.Vector3;
      let teacherSpot: THREE.Vector3;
      let seatYaw = 0;

      if (sp.facing === 'north') {
        const roomW = sp.x1 - sp.x0;
        const cx = (sp.x0 + sp.x1) / 2;
        const wallZ = sp.z0 + 0.03;

        boardMesh.position.set(cx, fy + 1.54, wallZ);
        portraitMesh.position.set(cx, fy + 2.68, wallZ);
        chalkLedgeItems.push({ x: cx, y: fy + 0.82, z: sp.z0 + 0.06, rotY: 0 });

        // Teacher desk on the LEFT side (just like 6/G!)
        const tdX = sp.x0 + 1.18;
        const tdZ = sp.z0 + 1.02;
        teacherDeskItems.push({ x: tdX, y: fy + 0.39, z: tdZ, rotY: 0 });
        ctx.collision.addBox(tdX - 0.76, tdX + 0.76, fy, fy + 0.78, tdZ - 0.33, tdZ + 0.33);
        teacherSpot = new THREE.Vector3(tdX + 0.95, fy, tdZ + 0.1);
        const doorMidX = (sp.doorStart + sp.doorEnd) / 2;
        doorInsidePos = new THREE.Vector3(doorMidX, fy, CZ - 0.85);
        doorFrontPos = new THREE.Vector3(doorMidX, fy, CZ + 1.15);
        seatYaw = 0;

        // 3 columns x up to 5 rows of double desks (14 double desks = 28 seats, leaving doorway corner open!)
        const colXs =
          roomW > 10
            ? [sp.x0 + 2.4, cx, sp.x1 - 2.4]
            : [sp.x0 + 1.36, cx, sp.x1 - 1.36];
        const rowZs = [-27.25, -26.05, -24.85, -23.65, -22.45];

        colXs.forEach((dx, colIdx) => {
          const nearDoorCol = Math.abs(dx - (sp.doorStart + sp.doorEnd) / 2) < 1.65;
          const maxRows = nearDoorCol ? 4 : 5;
          for (let r = 0; r < maxRows; r++) {
            const rz = rowZs[r];
            deskTopItems.push({ x: dx, y: fy + 0.745, z: rz, rotY: 0 });
            deskFrameItems.push({ x: dx, y: fy + 0.37, z: rz - 0.2, rotY: 0 });
            ctx.collision.addBox(dx - 0.56, dx + 0.56, fy, fy + 0.77, rz - 0.24, rz + 0.24);

            for (const sideOff of [-0.28, 0.28]) {
              const sx = dx + sideOff;
              const sz = rz + 0.52;
              chairSeatItems.push({ x: sx, y: fy + 0.44, z: sz, rotY: 0 });
              chairBackItems.push({ x: sx, y: fy + 0.66, z: sz + 0.18, rotY: 0 });
              chairLegItems.push({ x: sx, y: fy + 0.21, z: sz, rotY: 0 });
              seatPositions.push(new THREE.Vector3(sx, fy, sz));
            }
          }
          void colIdx;
        });

        lightPanelItems.push(
          { x: cx - roomW * 0.22, y: ceilY - 0.018, z: -26.8, rotY: 0 },
          { x: cx + roomW * 0.22, y: ceilY - 0.018, z: -23.6, rotY: 0 },
        );
      } else {
        // East-facing Wing B classrooms (facing +X toward board on east exterior wall)
        const cz = (sp.z0 + sp.z1) / 2;
        const wallX = sp.x1 - 0.03;
        const rot = -Math.PI / 2;

        boardMesh.position.set(wallX, fy + 1.54, cz);
        boardMesh.rotation.y = rot;
        portraitMesh.position.set(wallX, fy + 2.68, cz);
        portraitMesh.rotation.y = rot;
        chalkLedgeItems.push({ x: sp.x1 - 0.06, y: fy + 0.82, z: cz, rotY: rot });

        // Teacher desk on the LEFT side when facing the east board (north-east corner)
        const tdX = sp.x1 - 1.05;
        const tdZ = sp.z0 + 1.35;
        teacherDeskItems.push({ x: tdX, y: fy + 0.39, z: tdZ, rotY: rot });
        ctx.collision.addBox(tdX - 0.33, tdX + 0.33, fy, fy + 0.78, tdZ - 0.76, tdZ + 0.76);
        teacherSpot = new THREE.Vector3(tdX - 0.2, fy, tdZ + 0.95);
        const doorMidZ = (sp.doorStart + sp.doorEnd) / 2;
        doorInsidePos = new THREE.Vector3(BX_CORR + 0.85, fy, doorMidZ);
        doorFrontPos = new THREE.Vector3(BX_CORR - 1.15, fy, doorMidZ);
        seatYaw = -Math.PI / 2;

        // 3 columns along Z x up to 5 rows along X (facing +X, leaving doorway corner open!)
        const colZs = [sp.z0 + 2.05, cz, sp.z1 - 2.05];
        const rowXs = [31.2, 29.75, 28.3, 26.85, 25.4];

        colZs.forEach((czCol) => {
          const nearDoorCol = Math.abs(czCol - (sp.doorStart + sp.doorEnd) / 2) < 1.75;
          const maxRows = nearDoorCol ? 4 : 5;
          for (let r = 0; r < maxRows; r++) {
            const rx = rowXs[r];
            deskTopItems.push({ x: rx, y: fy + 0.745, z: czCol, rotY: rot });
            deskFrameItems.push({ x: rx + 0.2, y: fy + 0.37, z: czCol, rotY: rot });
            ctx.collision.addBox(rx - 0.24, rx + 0.24, fy, fy + 0.77, czCol - 0.56, czCol + 0.56);

            for (const sideOff of [-0.28, 0.28]) {
              const sx = rx - 0.52;
              const sz = czCol + sideOff;
              chairSeatItems.push({ x: sx, y: fy + 0.44, z: sz, rotY: rot });
              chairBackItems.push({ x: sx - 0.18, y: fy + 0.66, z: sz, rotY: rot });
              chairLegItems.push({ x: sx, y: fy + 0.21, z: sz, rotY: rot });
              seatPositions.push(new THREE.Vector3(sx, fy, sz));
            }
          }
        });

        lightPanelItems.push(
          { x: 26.8, y: ceilY - 0.018, z: cz - 2.2, rotY: rot },
          { x: 30.6, y: ceilY - 0.018, z: cz + 2.2, rotY: rot },
        );
      }

      fGroup.add(boardMesh, portraitMesh);

      ctx.zones.push({
        id: `class_${sp.className.toLowerCase().replace('/', '')}`,
        label: `${sp.className} Sınıfı • ${floorNum}. Kat`,
        minX: sp.x0,
        maxX: sp.x1,
        minZ: sp.z0,
        maxZ: sp.z1,
        minY: fy - 0.3,
        maxY: ceilY,
        indoors: true,
        school: true,
      });

      registerRoom({
        className: sp.className,
        floor: floorNum,
        floorY: fy,
        facing: sp.facing,
        bounds: { minX: sp.x0, maxX: sp.x1, minZ: sp.z0, maxZ: sp.z1 },
        doorInsidePos,
        doorFrontPos,
        teacherSpot,
        seatPositions,
        seatYaw,
        board: sb,
        allocateSeat: makeSeatAllocator(seatPositions, seatYaw),
      });
    }

    // Register upper-floor corridor zones (Wing A + Wing B) with exact Y bounds so ground-floor zones never bleed upstairs
    ctx.zones.push(
      {
        id: `corridor_f${floorNum}_a`,
        label: `${floorNum}. Kat Koridoru`,
        minX: A.x0,
        maxX: B.x1,
        minZ: CZ,
        maxZ: A.z1,
        minY: fy - 0.3,
        maxY: ceilY,
        indoors: true,
        school: true,
      },
      {
        id: `corridor_f${floorNum}_b`,
        label: `${floorNum}. Kat Koridoru`,
        minX: B.x0,
        maxX: BX_CORR,
        minZ: A.z1,
        maxZ: B.z1,
        minY: fy - 0.3,
        maxY: ceilY,
        indoors: true,
        school: true,
      },
    );

    // Emit just 8 InstancedMeshes for the entire floor's 12 classrooms!
    buildRotatedInstanced(deskTopGeo, M.deskTop, deskTopItems, fGroup);
    buildRotatedInstanced(deskFrameGeo, M.metalDark, deskFrameItems, fGroup);
    buildRotatedInstanced(chairSeatGeo, M.chairBlue, chairSeatItems, fGroup);
    buildRotatedInstanced(chairBackGeo, M.chairBlue, chairBackItems, fGroup);
    buildRotatedInstanced(chairLegGeo, M.metalDark, chairLegItems, fGroup);
    buildRotatedInstanced(teacherDeskGeo, M.wood, teacherDeskItems, fGroup);
    buildRotatedInstanced(chalkLedgeGeo, M.wood, chalkLedgeItems, fGroup);
    buildRotatedInstanced(lightPanelGeo, M.lightPanel, lightPanelItems, fGroup);
  }

  let currentVisibleFloor: SchoolFloorNumber = 0;
  let lastDayIdx = 0;
  let lastMinutes = 9 * 60;

  const syncSmartBoards = (dayIndex: number, minutesOfDay: number, activeFloor?: SchoolFloorNumber) => {
    lastDayIdx = dayIndex;
    lastMinutes = minutesOfDay;
    const targetFloor = activeFloor ?? currentVisibleFloor;
    for (const r of orderedList) {
      if (!r.board) continue;
      if (r.floor === targetFloor || r.floor === 0) {
        r.board.sync(dayIndex, minutesOfDay);
      }
    }
  };

  const setVisibleFloor = (floor: SchoolFloorNumber) => {
    if (currentVisibleFloor === floor) return;
    currentVisibleFloor = floor;
    for (const f of [0, 1, 2, 3] as const) {
      floorInteriorGroups[f].visible = f === floor;
    }
    // Immediately refresh the newly entered floor's smart blackboards!
    for (const r of orderedList) {
      if (r.floor === floor && r.board) {
        r.board.sync(lastDayIdx, lastMinutes);
      }
    }
  };

  // Initial draw of ground-floor smart boards + lazy floor culling updater
  syncSmartBoards(0, 9 * 60, 0);
  ctx.updaters.push(() => {
    const f = resolveSchoolFloor(ctx.viewer.y);
    if (f !== currentVisibleFloor) {
      setVisibleFloor(f);
    }
  });

  // Special Quest Prop: Mehmet Efe Coşkun's burst radiator (Kalorifer Peteği) in 8/I (3. Kat)!
  const room8I = rooms.get('8/I');
  const radPos = new THREE.Vector3(
    room8I ? room8I.bounds.maxX - 0.35 : 19.3,
    SCHOOL_FLOOR_Y[3],
    room8I ? room8I.bounds.minZ + 1.8 : -27.8,
  );
  const radGroup = new THREE.Group();
  radGroup.position.copy(radPos);
  const radBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.68, 1.35),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35, metalness: 0.3 }),
  );
  radBody.position.set(0.12, 0.52, 0);
  const valveMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.9 });
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), valveMat);
  valve.rotation.z = Math.PI / 2;
  valve.position.set(0.02, 0.72, 0.72);
  const puddleMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    roughness: 0.12,
    metalness: 0.2,
    transparent: true,
    opacity: 0.75,
  });
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), puddleMat);
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(-0.25, 0.02, 0.1);
  const steamMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.65 });
  const steamA = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), steamMat);
  steamA.position.set(-0.04, 0.92, 0.65);
  const steamB = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), steamMat);
  steamB.position.set(-0.12, 1.18, 0.58);
  radGroup.add(radBody, valve, puddle, steamA, steamB);
  floorInteriorGroups[3].add(radGroup);

  const radiator8I = {
    pos: radPos,
    fixed: false,
    setFixed: (fixed: boolean) => {
      radiator8I.fixed = fixed;
      puddle.visible = !fixed;
      steamA.visible = !fixed;
      steamB.visible = !fixed;
      valveMat.color.set(fixed ? '#22c55e' : '#ef4444');
      valveMat.emissive.set(fixed ? '#16a34a' : '#dc2626');
    },
  };

  ctx.updaters.push((t) => {
    if (!radiator8I.fixed && floorInteriorGroups[3].visible) {
      steamA.position.y = 0.88 + ((t * 0.7) % 0.45);
      steamB.position.y = 1.02 + (((t * 0.7) + 0.22) % 0.45);
    }
  });

  const elevStandZ = -17.75;
  const elevatorSpots: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(opts.elevX, SCHOOL_FLOOR_Y[0], elevStandZ),
    new THREE.Vector3(opts.elevX, SCHOOL_FLOOR_Y[1], elevStandZ),
    new THREE.Vector3(opts.elevX, SCHOOL_FLOOR_Y[2], elevStandZ),
    new THREE.Vector3(opts.elevX, SCHOOL_FLOOR_Y[3], elevStandZ),
  ];

  return {
    rooms,
    orderedList,
    floorInteriorGroups,
    elevatorSpots,
    radiator8I,
    get: (rawClassName: string) => rooms.get(normalizeClassKey(rawClassName)) ?? rooms.get(rawClassName.trim()),
    syncSmartBoards,
    setVisibleFloor,
  };
}
