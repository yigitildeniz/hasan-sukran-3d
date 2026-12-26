import * as THREE from 'three';
import studentsData from '../data/students.json';
import { CONFIG } from '../game/config';
import { getClassScheduleInfo } from '../systems/SchoolSchedule';
import type { ClassroomRegistry } from '../world/ClassroomTemplate';
import { nameTagTexture, roundRect } from '../world/textures';
import {
  CharacterModel,
  type CharacterAccessory,
  type CharacterHairStyle,
  type CharacterLook,
  type CharacterTopStyle,
} from './Character';

export interface CommunityStudentDef {
  id: string;
  fileSlug: string;
  name: string;
  className: string;
  roleTag?: string;
  gender: 'M' | 'F';
  accent: string;
  pos: [number, number, number];
  yaw: number;
  classPos?: [number, number, number];
  classYaw?: number;
  hairStyle: CharacterHairStyle;
  hair: string;
  top: string;
  topStyle: CharacterTopStyle;
  accessory?: CharacterAccessory;
  specialNote?: string;
}

export type StudentActivityMode = 'class' | 'pe' | 'recess';

export interface CommunityStudentRuntime {
  def: CommunityStudentDef;
  pos: THREE.Vector3;
  recessPos: THREE.Vector3;
  recessYaw: number;
  pePos: THREE.Vector3;
  peWaypoints: THREE.Vector3[];
  classPos: THREE.Vector3 | null;
  classYaw: number;
  roomFloor: number;
  roomFacing: 'north' | 'east';
  doorInsidePos: THREE.Vector3 | null;
  doorFrontPos: THREE.Vector3 | null;
  pathQueue: THREE.Vector3[];
  pathIdx: number;
  exitDelay: number;
  baseYaw: number;
  mode: StudentActivityMode;
  inClass: boolean;
  waypoints: THREE.Vector3[];
  wpIdx: number;
  walkSpeed: number;
  pauseTimer: number;
  look: CharacterLook;
  model: CharacterModel;
  tag: THREE.Sprite;
  claimedByPlayer: boolean;
}

const SKIN_TONES = ['#e7bc9e', '#ecc5a7', '#e2b490', '#ebd0b8', '#dfae89'];
const EYE_COLORS = ['#3b281c', '#4a3222', '#2f5d42', '#334e68'];

function makeStudentLook(def: CommunityStudentDef, idx: number): CharacterLook {
  const is8 = def.className.startsWith('8/');
  const is7 = def.className.startsWith('7/');
  const baseScale = def.gender === 'F' ? (is8 ? 0.86 : is7 ? 0.83 : 0.8) : is8 ? 0.89 : is7 ? 0.86 : 0.83;
  const builds = def.gender === 'F' ? (['slim', 'regular'] as const) : (['regular', 'athletic', 'slim'] as const);
  const exprs = ['cheerful', 'warm', 'cool', 'excited'] as const;

  return {
    skin: SKIN_TONES[idx % SKIN_TONES.length],
    hair: def.hair,
    hairStyle: def.hairStyle,
    capColor: def.hairStyle === 'cap' ? '#1e293b' : undefined,
    top: def.top,
    topStyle: def.topStyle,
    shirt: '#f8fafc',
    accent: def.accent,
    bottom: idx % 3 === 0 ? '#1e293b' : idx % 3 === 1 ? '#2b3445' : '#262b38',
    shoes: '#f8fafc',
    backpack: idx % 4 === 0 ? '#334155' : undefined,
    scale: baseScale,
    build: builds[idx % builds.length],
    expression: exprs[idx % exprs.length],
    eyeColor: EYE_COLORS[idx % EYE_COLORS.length],
    accessory: def.accessory,
  };
}

function clampYardPoint(x: number, z: number): THREE.Vector3 {
  let cx = THREE.MathUtils.clamp(x, -36.5, 18.5);
  let cz = THREE.MathUtils.clamp(z, -10.5, 22.8);
  const td = Math.hypot(cx - -17.2, cz - -2.2);
  if (td < 3.4) {
    const ang = Math.atan2(cz - -2.2, cx - -17.2);
    cx = -17.2 + Math.cos(ang) * 3.5;
    cz = -2.2 + Math.sin(ang) * 3.5;
  }
  const ad = Math.hypot(cx - -22.6, cz - -11.2);
  if (ad < 2.6) {
    cz = -8.4;
  }
  return new THREE.Vector3(cx, 0, cz);
}

/** Build a safe, obstacle-free natural roaming loop around each NPC's home area. */
function makeWanderLoop(def: CommunityStudentDef, idx: number, home: THREE.Vector3): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [home.clone()];
  const seed = idx * 1.6180339;

  // Mezunlar Bölümü (beside Atatürk Köşesi) — gentle hangout movement right next to the monument!
  if (def.className === 'Mezun' || def.id === 'mezun_yigit_efe_mor') {
    pts.push(
      new THREE.Vector3(THREE.MathUtils.clamp(home.x - 0.7, -25.6, -18.5), 0, -9.1),
      new THREE.Vector3(THREE.MathUtils.clamp(home.x + 0.7, -25.6, -18.5), 0, -8.5),
    );
    return pts;
  }

  // Yard-only hangout trio (Levent Küçükköy "Okul Abisi", Kadir Şeker, Furkan Aras Özdemir)
  if (def.className === 'Bahçe') {
    pts.push(
      clampYardPoint(home.x - 1.8, home.z + 1.5),
      clampYardPoint(home.x + 1.6, home.z + 1.2),
      clampYardPoint(home.x + 0.4, home.z - 1.6),
    );
    return pts;
  }

  // Corridor students (y ≈ 0.6) stroll gently along the hallway clear of elevator door (x = 12.6)
  if (home.y >= 0.3 && home.y < 2.0) {
    const minX = -36.5;
    const maxX = home.x > 13.5 ? 18.5 : 10.6;
    const span = 2.6 + (idx % 4) * 0.85;
    const x1 = THREE.MathUtils.clamp(home.x - span, minX, maxX);
    const x2 = THREE.MathUtils.clamp(home.x + span, minX, maxX);
    const zBase = THREE.MathUtils.clamp(home.z, -19.2, -18.2);
    pts.push(new THREE.Vector3(x1, home.y, zBase), new THREE.Vector3(x2, home.y, zBase + (idx % 2 === 0 ? 0.35 : -0.35)));
    return pts;
  }

  const rad = 3.2 + (idx % 5) * 0.75;
  const a1 = seed % (Math.PI * 2);
  const a2 = a1 + 2.1;
  const a3 = a1 + 4.2;
  pts.push(
    clampYardPoint(home.x + Math.cos(a1) * rad, home.z + Math.sin(a1) * rad),
    clampYardPoint(home.x + Math.cos(a2) * rad, home.z + Math.sin(a2) * rad),
    clampYardPoint(home.x + Math.cos(a3) * (rad * 0.75), home.z + Math.sin(a3) * (rad * 0.75)),
  );
  return pts;
}

/** Dedicated outdoor sports-court / schoolyard loop used when a class has `BED` (Beden Eğitimi ve Spor)! */
function makePeCourtSpot(idx: number): { pePos: THREE.Vector3; peWaypoints: THREE.Vector3[] } {
  // Alternate between the concrete football pitch (x: 1.5..14.5, z: -2.0..14.5) and basketball court (x: -36..-25, z: 4..20)
  const onFootballPitch = idx % 2 === 0;
  const col = idx % 6;
  const row = Math.floor(idx / 6) % 5;
  const baseX = onFootballPitch ? 2.2 + col * 2.05 : -36.0 + col * 1.9;
  const baseZ = onFootballPitch ? -1.4 + row * 3.3 : 5.2 + row * 3.1;
  const pePos = clampYardPoint(baseX, baseZ);
  const peWaypoints = [
    pePos.clone(),
    clampYardPoint(pePos.x + (idx % 2 === 0 ? 2.2 : -2.2), pePos.z + 1.8),
    clampYardPoint(pePos.x + (idx % 3 === 0 ? -1.8 : 1.8), pePos.z - 1.8),
  ];
  return { pePos, peWaypoints };
}

/**
 * Dynamic community student NPC system loaded directly from `src/data/students.json`
 * and automatically mapped into the 52-classroom registry (`1. Kat` .. `5. Kat`).
 * Preserves mobile FPS with shared CharacterModel geometry/materials, floor culling, and 250u/45u distance culling.
 */
export class CommunityStudents {
  readonly root = new THREE.Group();
  readonly list: CommunityStudentRuntime[] = [];
  private isRecess = true;
  private trioBubble: THREE.Sprite;
  private trioBubbleTimer = 0;
  private trioLineIdx = 0;
  private trioSpeechCooldown = 3.0;
  private distantAccum = 0;
  private hamzaRef: CommunityStudentRuntime | null = null;
  private bugra7DRef: CommunityStudentRuntime | null = null;
  private furkan7ARef: CommunityStudentRuntime | null = null;

  constructor(scene: THREE.Scene, classrooms?: ClassroomRegistry) {
    const defs = studentsData as CommunityStudentDef[];

    defs.forEach((def, idx) => {
      const look = makeStudentLook(def, idx);
      const model = new CharacterModel(look);
      const recessPos = new THREE.Vector3(def.pos[0], def.pos[1], def.pos[2]);

      // Map every enrolled student (except alumni, yard-only trio & transferred 7c_zeynep) to their own door-signed classroom!
      let classPos: THREE.Vector3 | null = def.classPos
        ? new THREE.Vector3(def.classPos[0], def.classPos[1], def.classPos[2])
        : null;
      let classYaw = def.classYaw ?? 0;
      let doorInsidePos: THREE.Vector3 | null = null;
      let doorFrontPos: THREE.Vector3 | null = null;
      let roomFloor = 0;
      let roomFacing: 'north' | 'east' = 'north';

      const room =
        def.id !== '7c_zeynep' && def.className !== 'Mezun' && def.className !== 'Bahçe' && classrooms
          ? classrooms.get(def.className)
          : undefined;
      if (room) {
        roomFloor = room.floor;
        roomFacing = room.facing;
        doorInsidePos = room.doorInsidePos.clone();
        doorFrontPos = room.doorFrontPos.clone();
        if (!classPos) {
          const allocated = room.allocateSeat();
          classPos = allocated.pos;
          classYaw = allocated.yaw;
        }
      }

      const { pePos, peWaypoints } = makePeCourtSpot(idx);
      // Enrolled students spawn strictly inside their own classroom at their own desk!
      const startInClass = !!classPos;
      const pos = startInClass ? classPos!.clone() : recessPos.clone();
      model.root.position.copy(pos);
      model.root.rotation.y = startInClass ? classYaw : def.yaw;
      if (startInClass) model.update(0.016, 0, { sit: true });
      model.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = false;
          m.receiveShadow = !CONFIG.graphics.isMobile;
        }
      });

      const roleText = def.roleTag ?? `${def.className} • Öğrenci`;
      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nameTagTexture(def.name, roleText, def.accent),
          transparent: true,
          depthTest: false,
        }),
      );
      tag.scale.set(1.52, 0.39, 1);
      tag.position.set(0, 2.02, 0);
      tag.renderOrder = 14;
      tag.visible = false;
      model.root.add(tag);

      // Outdoor yard recess waypoints for everyone (upper-floor students take the elevator down to 0. Kat -> main entrance -> yard!)
      const waypoints = makeWanderLoop(def, idx, recessPos);

      this.root.add(model.root);
      this.list.push({
        def,
        pos,
        recessPos,
        recessYaw: def.yaw,
        pePos,
        peWaypoints,
        classPos,
        classYaw,
        roomFloor,
        roomFacing,
        doorInsidePos,
        doorFrontPos,
        pathQueue: [],
        pathIdx: 0,
        exitDelay: 0,
        baseYaw: startInClass ? classYaw : def.yaw,
        mode: startInClass ? 'class' : 'recess',
        inClass: startInClass,
        waypoints,
        wpIdx: idx % waypoints.length,
        walkSpeed: 1.15 + (idx % 6) * 0.14,
        pauseTimer: (idx % 7) * 0.45,
        look,
        model,
        tag,
        claimedByPlayer: false,
      });
    });

    this.hamzaRef = this.list.find((s) => s.def.id === '7d_hamza_emir') ?? null;
    this.bugra7DRef = this.list.find((s) => s.def.id === '7d_bugra') ?? null;
    this.furkan7ARef = this.list.find((s) => s.def.id === '7a_furkan') ?? null;

    this.trioBubble = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, depthTest: false }),
    );
    this.trioBubble.scale.set(3.2, 0.86, 1);
    this.trioBubble.visible = false;
    this.trioBubble.renderOrder = 22;
    this.root.add(this.trioBubble);

    scene.add(this.root);
  }

  /** Allow the player to claim any community student's identity & classroom desk on game start. */
  claimStudentByName(rawName: string): {
    name: string;
    className: string;
    look: CharacterLook;
    seatPos: THREE.Vector3 | null;
    seatYaw: number;
  } | null {
    const target = rawName.trim().toLocaleLowerCase('tr-TR');
    if (!target) return null;
    for (const s of this.list) {
      s.claimedByPlayer = false;
    }
    const found = this.list.find((s) => s.def.name.toLocaleLowerCase('tr-TR') === target);
    if (!found) return null;
    found.claimedByPlayer = true;
    found.model.root.visible = false;
    found.tag.visible = false;
    return {
      name: found.def.name,
      className: found.def.className,
      look: { ...found.look },
      seatPos: found.classPos ? found.classPos.clone() : null,
      seatYaw: found.classYaw,
    };
  }

  /**
   * Synchronizes every registered student with `schedules.json`:
   * - Regular lessons: seated inside their own classroom (walking back through main entrance -> elevator -> doorway!).
   * - Recess / Lunch / PE: EVERY student walks out their classroom doorway -> corridor -> elevator (for upper floors!) -> main entrance -> yard!
   */
  applySchedule(dayIndex: number, minutesOfDay: number): void {
    const modeCache = new Map<string, StudentActivityMode>();
    let anyOut = false;

    const elevExitGround = new THREE.Vector3(12.6, 0.6, -17.6);
    const elevCabinGround = new THREE.Vector3(12.6, 0.6, -15.3);
    const mainCorrGround = new THREE.Vector3(-10.0, 0.6, -18.5);
    const mainDoorOut = new THREE.Vector3(-10.0, 0, -13.6);

    for (let idx = 0; idx < this.list.length; idx++) {
      const s = this.list[idx];
      if (!s.classPos) continue;
      let nextMode = modeCache.get(s.def.className);
      if (!nextMode) {
        const info = getClassScheduleInfo(s.def.className, dayIndex, minutesOfDay);
        if (!info || !info.isSchoolHours || info.isRecess) {
          nextMode = 'recess';
        } else if (info.isPE) {
          nextMode = 'pe';
        } else {
          nextMode = 'class';
        }
        modeCache.set(s.def.className, nextMode);
      }

      if (nextMode !== 'class') anyOut = true;
      if (s.mode === nextMode) continue;

      s.mode = nextMode;
      s.exitDelay = (idx % 12) * 0.35;

      if (nextMode === 'class') {
        // Walk cleanly back from yard -> main entrance -> elevator (if upper floor) -> doorway -> desk seat!
        if (!s.inClass && s.doorFrontPos && s.doorInsidePos) {
          if (s.roomFloor >= 1) {
            const fy = s.classPos.y;
            const elevCabinUp = new THREE.Vector3(12.6, fy, -15.3);
            const elevExitUp = new THREE.Vector3(12.6, fy, -17.6);
            const path: THREE.Vector3[] = [];
            if (s.pos.y < 0.3) path.push(mainDoorOut, mainCorrGround);
            if (s.pos.y < 2.2) path.push(elevExitGround, elevCabinGround, elevCabinUp, elevExitUp);
            if (s.roomFacing === 'east') path.push(new THREE.Vector3(21.9, fy, -18.5));
            path.push(s.doorFrontPos, s.doorInsidePos, s.classPos);
            s.pathQueue = path;
          } else {
            s.pathQueue = [s.doorFrontPos, s.doorInsidePos, s.classPos];
          }
          s.pathIdx = 0;
        } else {
          s.pathQueue = [];
          s.pathIdx = 0;
          s.inClass = true;
          s.pos.copy(s.classPos);
          s.baseYaw = s.classYaw;
          s.model.root.position.copy(s.pos);
          s.model.root.rotation.y = s.baseYaw;
          s.model.update(0.016, 0, { sit: true });
          s.tag.position.set(0, 1.84, 0);
        }
      } else {
        // Exit classroom smoothly through open doorway -> corridor -> elevator (if upper floor) -> yard!
        const dest = nextMode === 'pe' ? s.pePos : s.recessPos;
        s.inClass = false;
        s.wpIdx = 0;
        s.tag.position.set(0, 2.02, 0);
        if (s.doorInsidePos && s.doorFrontPos) {
          if (s.roomFloor >= 1) {
            const fy = s.classPos.y;
            const elevEntryUp = new THREE.Vector3(12.6, fy, -17.6);
            const elevCabinUp = new THREE.Vector3(12.6, fy, -15.3);
            const path: THREE.Vector3[] = [s.doorInsidePos, s.doorFrontPos];
            if (s.roomFacing === 'east') path.push(new THREE.Vector3(21.9, fy, -18.5));
            path.push(elevEntryUp, elevCabinUp, elevCabinGround, elevExitGround, mainCorrGround, mainDoorOut, dest);
            s.pathQueue = path;
          } else {
            s.pathQueue = [s.doorInsidePos, s.doorFrontPos, dest];
          }
          s.pathIdx = 0;
        } else {
          s.pathQueue = [];
          s.pathIdx = 0;
          s.pos.copy(dest);
          s.baseYaw = s.recessYaw;
          s.model.root.position.copy(s.pos);
          s.model.root.rotation.y = s.baseYaw;
        }
      }
    }
    this.isRecess = anyOut;
  }

  /** Studio/helper override: force all classroom students out to recess or into their seats. */
  setRecess(isRecess: boolean): void {
    this.isRecess = isRecess;
    for (const s of this.list) {
      if (!s.classPos) continue;
      if (isRecess) {
        s.mode = 'recess';
        s.inClass = false;
        s.pos.copy(s.recessPos);
        s.baseYaw = s.recessYaw;
      } else {
        s.mode = 'class';
        s.inClass = true;
        s.pos.copy(s.classPos);
        s.baseYaw = s.classYaw;
      }
      s.model.root.position.copy(s.pos);
      s.model.root.rotation.y = s.baseYaw;
      s.model.update(0.016, 0, { sit: s.inClass });
      s.tag.position.set(0, s.inClass ? 1.84 : 2.02, 0);
    }
  }

  get recessActive(): boolean {
    return this.isRecess;
  }

  getById(id: string): CommunityStudentRuntime | undefined {
    return this.list.find((s) => s.def.id === id);
  }

  /** Proximity lookup for Gemini AI NPC chat across all community students. */
  getNearestChatNpc(
    playerPos: THREE.Vector3,
    maxDist = 3.6,
  ): { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null {
    let best: { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null = null;
    for (const s of this.list) {
      if (s.claimedByPlayer || Math.abs(playerPos.y - s.pos.y) > 1.6) continue;
      const d = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = {
          id: `student_${s.def.id}`,
          name: `${s.def.name} (${s.def.className})`,
          color: s.def.accent,
          dist: d,
          getPos: () => s.pos,
        };
      }
    }
    return best;
  }

  /** Gentle non-lethal body separation when walking into community student NPCs on foot. */
  separatePlayer(playerPos: THREE.Vector3): void {
    const minR = 0.68;
    for (const s of this.list) {
      if (s.claimedByPlayer || Math.abs(playerPos.y - s.pos.y) > 1.2) continue;
      const dx = playerPos.x - s.pos.x;
      const dz = playerPos.z - s.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < minR) {
        const push = minR - d;
        playerPos.x += (dx / d) * push;
        playerPos.z += (dz / d) * push;
      }
    }
  }

  update(dt: number, playerPos: THREE.Vector3): void {
    // Smart LOD, floor culling, and 500ms distant-NPC throttling for ultra-high FPS!
    const cullDist = CONFIG.graphics.isMobile ? 55 : 95;
    const animDist = CONFIG.graphics.isMobile ? 22 : 34;
    const detailDist = CONFIG.graphics.isMobile ? 11 : 16;
    this.distantAccum += dt;
    const allowDistantTick = this.distantAccum >= 0.5;
    if (allowDistantTick) this.distantAccum = 0;
    for (const s of this.list) {
      if (s.claimedByPlayer) {
        s.model.root.visible = false;
        s.tag.visible = false;
        continue;
      }
      // Floor-based interior culling: still advance elevator/doorway transit even if student is on another floor!
      const isTransiting = s.pathIdx < s.pathQueue.length;
      if (s.pos.y >= 0.3 && Math.abs(playerPos.y - s.pos.y) > 2.0) {
        s.model.root.visible = false;
        s.tag.visible = false;
        if (!isTransiting || !allowDistantTick) continue;
        // Advance off-floor elevator/corridor transit at 500ms step so upper-floor students arrive downstairs in the yard!
        const tTarget = s.pathQueue[s.pathIdx];
        const tdx = tTarget.x - s.pos.x;
        const tdy = tTarget.y - s.pos.y;
        const tdz = tTarget.z - s.pos.z;
        const tDist = Math.hypot(tdx, tdy, tdz);
        if (tDist < 0.35) {
          s.pos.copy(tTarget);
          s.pathIdx += 1;
          if (s.pathIdx >= s.pathQueue.length && s.mode === 'class' && s.classPos) {
            s.inClass = true;
            s.baseYaw = s.classYaw;
            s.model.root.rotation.y = s.classYaw;
            s.model.update(0.016, 0, { sit: true });
          }
        } else {
          const step = Math.min(tDist, 3.0 * 0.5);
          s.pos.x += (tdx / tDist) * step;
          s.pos.y += (tdy / tDist) * step;
          s.pos.z += (tdz / tDist) * step;
        }
        s.model.root.position.copy(s.pos);
        continue;
      }
      const d = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      const visible = d < cullDist;
      s.model.root.visible = visible;
      if (!visible) {
        s.tag.visible = false;
        continue;
      }
      s.model.setDetailVisible(d < detailDist);
      if (d > animDist && !allowDistantTick) continue;

      const sameFloor = Math.abs(playerPos.y - s.pos.y) < 1.8;
      const tagDist = s.inClass ? 2.65 : 4.8;
      s.tag.visible = d < tagDist && d <= animDist && sameFloor;

      if (s.exitDelay > 0) {
        s.exitDelay -= d > animDist ? 0.5 : dt;
        continue;
      }

      // Follow door-entry / elevator / door-exit waypoint queue cleanly so students ALWAYS use open doorways & elevator!
      if (s.pathIdx < s.pathQueue.length) {
        const target = s.pathQueue[s.pathIdx];
        const dx = target.x - s.pos.x;
        const dy = target.y - s.pos.y;
        const dz = target.z - s.pos.z;
        const dist = Math.hypot(dx, dy, dz);
        const stepDt = d > animDist ? 0.5 : dt;
        const isVerticalRide = Math.abs(dy) > 0.4 && Math.hypot(dx, dz) < 0.35;
        const spd = isVerticalRide ? 3.0 : 2.6;
        if (dist < 0.25) {
          s.pos.copy(target);
          s.model.root.position.copy(s.pos);
          s.pathIdx += 1;
          if (s.pathIdx >= s.pathQueue.length && s.mode === 'class' && s.classPos) {
            s.inClass = true;
            s.baseYaw = s.classYaw;
            s.model.root.rotation.y = s.classYaw;
            s.model.update(0.016, 0, { sit: true });
            s.tag.position.set(0, 1.84, 0);
          }
        } else {
          const step = Math.min(dist, spd * stepDt);
          s.pos.x += (dx / dist) * step;
          s.pos.y += (dy / dist) * step;
          s.pos.z += (dz / dist) * step;
          s.model.root.position.copy(s.pos);
          if (!isVerticalRide && Math.hypot(dx, dz) > 0.05) {
            const walkYaw = Math.atan2(-dx, -dz);
            const diff = THREE.MathUtils.euclideanModulo(walkYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
            s.model.root.rotation.y += diff * (1 - Math.exp(-stepDt * 6.5));
          }
          if (d <= animDist) s.model.update(dt, isVerticalRide ? 0 : spd, {});
        }
        continue;
      }

      // Classroom seated students sit naturally at their desks
      if (s.inClass) {
        s.model.root.position.copy(s.pos);
        if (d <= animDist) {
          const diff = THREE.MathUtils.euclideanModulo(s.baseYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
          s.model.root.rotation.y += diff * (1 - Math.exp(-dt * 3.5));
          s.model.update(dt, 0, { sit: true });
        }
        continue;
      }

      // Special dynamic trio: 7/D Buğra always walks side-by-side with 7/D Hamza Emir,
      // while 7/A Furkan playfully tries to squeeze between them and break up their duo!
      if (s === this.bugra7DRef && this.hamzaRef && !this.hamzaRef.inClass) {
        const hy = this.hamzaRef.model.root.rotation.y;
        const targetX = this.hamzaRef.pos.x + Math.cos(hy) * 1.05;
        const targetZ = this.hamzaRef.pos.z - Math.sin(hy) * 1.05;
        const dx = targetX - s.pos.x;
        const dz = targetZ - s.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.18) {
          const step = Math.min(dist, Math.max(s.walkSpeed * 1.15, 1.8) * dt);
          s.pos.x += (dx / dist) * step;
          s.pos.z += (dz / dist) * step;
          s.pos.y = this.hamzaRef.pos.y;
          s.model.root.position.copy(s.pos);
          const walkYaw = Math.atan2(-dx, -dz);
          const diff = THREE.MathUtils.euclideanModulo(walkYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
          s.model.root.rotation.y += diff * (1 - Math.exp(-dt * 6.0));
          if (d <= animDist) s.model.update(dt, 1.5, {});
        } else if (d <= animDist) {
          s.model.update(dt, 0, {});
        }
        continue;
      }

      if (s === this.furkan7ARef && this.hamzaRef && this.bugra7DRef && !this.hamzaRef.inClass && !this.bugra7DRef.inClass) {
        const midX = (this.hamzaRef.pos.x + this.bugra7DRef.pos.x) * 0.5;
        const midZ = (this.hamzaRef.pos.z + this.bugra7DRef.pos.z) * 0.5;
        const dx = midX - s.pos.x;
        const dz = midZ - s.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.95) {
          const step = Math.min(dist - 0.85, 1.95 * dt);
          s.pos.x += (dx / dist) * step;
          s.pos.z += (dz / dist) * step;
          s.pos.y = this.hamzaRef.pos.y;
          s.model.root.position.copy(s.pos);
          const walkYaw = Math.atan2(-dx, -dz);
          const diff = THREE.MathUtils.euclideanModulo(walkYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
          s.model.root.rotation.y += diff * (1 - Math.exp(-dt * 6.0));
          if (d <= animDist) s.model.update(dt, 1.8, { wave: dist < 2.2 });
        } else if (d <= animDist) {
          s.model.update(dt, 0, { wave: true });
        }

        // Periodic playful banter bubbles when player is watching nearby
        this.trioSpeechCooldown -= dt;
        if (this.trioSpeechCooldown <= 0 && d < 14 && sameFloor) {
          this.trioSpeechCooldown = 7.5;
          const lines: Array<{ who: CommunityStudentRuntime; text: string; color: string }> = [
            { who: this.furkan7ARef, text: 'Hamza Emir, Buğra’yı bırak gel maça gidelim!', color: '#f97316' },
            { who: this.hamzaRef, text: 'Furkan rahat bırak bizi ya, 7/D ikilisiyiz biz!', color: '#38bdf8' },
            { who: this.furkan7ARef, text: 'İkiniz hep yapışıksınız, bugün aranızı bozacağım 😄', color: '#f97316' },
            { who: this.bugra7DRef, text: 'Boşuna uğraşma Furkan, kankamla ayrılmayız!', color: '#34d399' },
          ];
          const pick = lines[this.trioLineIdx % lines.length];
          this.trioLineIdx += 1;
          const mat = this.trioBubble.material as THREE.SpriteMaterial;
          mat.map?.dispose();
          mat.map = makeTrioBubbleTexture(`${pick.who.def.name} (${pick.who.def.className})`, pick.text, pick.color);
          mat.needsUpdate = true;
          this.trioBubble.position.set(pick.who.pos.x, pick.who.pos.y + 2.45, pick.who.pos.z);
          this.trioBubble.visible = true;
          this.trioBubbleTimer = 4.2;
        }
        continue;
      }

      // Autonomous natural roaming across the schoolyard (or sports pitch during BED!) & corridors
      const activeWaypoints = s.mode === 'pe' ? s.peWaypoints : s.waypoints;
      const playerTalkingRange = d < 3.1 && sameFloor;
      if (playerTalkingRange) {
        const targetYaw = Math.atan2(-(playerPos.x - s.pos.x), -(playerPos.z - s.pos.z));
        const diff = THREE.MathUtils.euclideanModulo(targetYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        s.model.root.rotation.y += diff * (1 - Math.exp(-dt * 5.0));
        s.model.update(dt, 0, { wave: d > 1.5 });
      } else if (s.pauseTimer > 0) {
        s.pauseTimer -= dt;
        if (d <= animDist) {
          s.model.update(dt, 0, { wave: d < 5.2 && d > 1.6 });
        }
      } else if (activeWaypoints.length > 1) {
        const target = activeWaypoints[s.wpIdx % activeWaypoints.length];
        const dx = target.x - s.pos.x;
        const dz = target.z - s.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.35) {
          s.wpIdx = (s.wpIdx + 1) % activeWaypoints.length;
          s.pauseTimer = 1.4 + ((s.wpIdx * 1.37 + Math.abs(s.recessPos.x)) % 2.4);
          if (d <= animDist) s.model.update(dt, 0, {});
        } else {
          const step = Math.min(dist, s.walkSpeed * dt);
          s.pos.x += (dx / dist) * step;
          s.pos.z += (dz / dist) * step;
          s.model.root.position.copy(s.pos);
          const walkYaw = Math.atan2(-dx, -dz);
          const diff = THREE.MathUtils.euclideanModulo(walkYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
          s.model.root.rotation.y += diff * (1 - Math.exp(-dt * 5.5));
          if (d <= animDist) s.model.update(dt, s.walkSpeed, {});
        }
      }
    }
    if (this.trioBubbleTimer > 0) {
      this.trioBubbleTimer -= dt;
      if (this.trioBubbleTimer <= 0) this.trioBubble.visible = false;
    }
  }
}

function makeTrioBubbleTexture(speaker: string, text: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 720;
  c.height = 180;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(13, 18, 28, 0.94)';
  roundRect(ctx, 8, 8, 704, 152, 22);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = 'bold 28px Segoe UI, Arial, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(speaker, 26, 20);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px Segoe UI, Arial, sans-serif';
  ctx.fillText(text, 26, 66, 668);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
