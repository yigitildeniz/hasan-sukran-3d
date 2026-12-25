import * as THREE from 'three';
import studentsData from '../data/students.json';
import { CONFIG } from '../game/config';
import { getClassScheduleInfo } from '../systems/SchoolSchedule';
import { nameTagTexture } from '../world/textures';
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

export interface CommunityStudentRuntime {
  def: CommunityStudentDef;
  pos: THREE.Vector3;
  recessPos: THREE.Vector3;
  recessYaw: number;
  classPos: THREE.Vector3 | null;
  classYaw: number;
  baseYaw: number;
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

/** Build a safe, obstacle-free natural roaming loop around each NPC's home area. */
function makeWanderLoop(def: CommunityStudentDef, idx: number, home: THREE.Vector3): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [home.clone()];
  const seed = idx * 1.6180339;

  // Mezun Yiğit Efe Mor stays proudly right beside Atatürk Köşesi with gentle movement
  if (def.id === 'mezun_yigit_efe_mor') {
    pts.push(new THREE.Vector3(-22.4, 0, -9.1), new THREE.Vector3(-20.8, 0, -9.2));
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

  // Outdoor yard students roam smoothly across open yard triangles (avoiding tree, pedestal & walls)
  const clampYard = (x: number, z: number): THREE.Vector3 => {
    let cx = THREE.MathUtils.clamp(x, -36.5, 18.5);
    let cz = THREE.MathUtils.clamp(z, -10.5, 22.8);
    // Keep clear of the Christmas tree at (-17.2, -2.2)
    const td = Math.hypot(cx - -17.2, cz - -2.2);
    if (td < 3.4) {
      const ang = Math.atan2(cz - -2.2, cx - -17.2);
      cx = -17.2 + Math.cos(ang) * 3.5;
      cz = -2.2 + Math.sin(ang) * 3.5;
    }
    // Keep clear of Atatürk pedestal (-22.6, -11.2)
    const ad = Math.hypot(cx - -22.6, cz - -11.2);
    if (ad < 2.6) {
      cz = -8.4;
    }
    return new THREE.Vector3(cx, 0, cz);
  };

  const rad = 3.2 + (idx % 5) * 0.75;
  const a1 = seed % (Math.PI * 2);
  const a2 = a1 + 2.1;
  const a3 = a1 + 4.2;
  pts.push(
    clampYard(home.x + Math.cos(a1) * rad, home.z + Math.sin(a1) * rad),
    clampYard(home.x + Math.cos(a2) * rad, home.z + Math.sin(a2) * rad),
    clampYard(home.x + Math.cos(a3) * (rad * 0.75), home.z + Math.sin(a3) * (rad * 0.75)),
  );
  return pts;
}

/**
 * Dynamic community student NPC system loaded directly from `src/data/students.json`.
 * Preserves mobile FPS with shared CharacterModel geometry/materials and distance-aware animation.
 */
export class CommunityStudents {
  readonly root = new THREE.Group();
  readonly list: CommunityStudentRuntime[] = [];
  private isRecess = true;

  constructor(scene: THREE.Scene) {
    const defs = studentsData as CommunityStudentDef[];
    defs.forEach((def, idx) => {
      const look = makeStudentLook(def, idx);
      const model = new CharacterModel(look);
      const recessPos = new THREE.Vector3(def.pos[0], def.pos[1], def.pos[2]);
      const classPos = def.classPos ? new THREE.Vector3(def.classPos[0], def.classPos[1], def.classPos[2]) : null;
      const pos = recessPos.clone();
      model.root.position.copy(pos);
      model.root.rotation.y = def.yaw;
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

      const waypoints = makeWanderLoop(def, idx, recessPos);
      this.root.add(model.root);
      this.list.push({
        def,
        pos,
        recessPos,
        recessYaw: def.yaw,
        classPos,
        classYaw: def.classYaw ?? 0,
        baseYaw: def.yaw,
        inClass: false,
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

    scene.add(this.root);
  }

  /**
   * Synchronizes 7/F and 8/A students with their real class timetable in `schedules.json`:
   * - Regular lessons: seated inside their ground-floor classrooms (7/F or 8/A).
   * - `BED` (Beden Eğitimi ve Spor) lessons: automatically go out to the schoolyard / sports court!
   * - Recess / Öğle Arası / Outside school hours: roam across the corridor & schoolyard.
   */
  applySchedule(dayIndex: number, minutesOfDay: number): void {
    const statusCache = new Map<string, boolean>();
    let anyOut = false;
    for (const s of this.list) {
      if (!s.classPos) continue;
      let shouldBeOut = statusCache.get(s.def.className);
      if (shouldBeOut === undefined) {
        const info = getClassScheduleInfo(s.def.className, dayIndex, minutesOfDay);
        // Out in yard/corridor if recess, lunch break, outside school hours, OR active `BED` (Beden Eğitimi) period!
        shouldBeOut = !info || !info.isSchoolHours || info.isRecess || info.isPE;
        statusCache.set(s.def.className, shouldBeOut);
      }
      if (shouldBeOut) {
        anyOut = true;
        if (s.inClass) {
          s.inClass = false;
          s.pos.copy(s.recessPos);
          s.baseYaw = s.recessYaw;
          s.model.root.position.copy(s.pos);
          s.model.root.rotation.y = s.baseYaw;
          s.tag.position.set(0, 2.02, 0);
        }
      } else if (!s.inClass) {
        s.inClass = true;
        s.pos.copy(s.classPos);
        s.baseYaw = s.classYaw;
        s.model.root.position.copy(s.pos);
        s.model.root.rotation.y = s.baseYaw;
        s.tag.position.set(0, 1.84, 0);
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
        s.inClass = false;
        s.pos.copy(s.recessPos);
        s.baseYaw = s.recessYaw;
      } else {
        s.inClass = true;
        s.pos.copy(s.classPos);
        s.baseYaw = s.classYaw;
      }
      s.model.root.position.copy(s.pos);
      s.model.root.rotation.y = s.baseYaw;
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
    // Keep 3D bodies visible from far away (250u); pause animations & hide nameplates strictly beyond 45u!
    const cullDist = 250;
    const animDist = 45;
    for (const s of this.list) {
      if (s.claimedByPlayer) {
        s.model.root.visible = false;
        s.tag.visible = false;
        continue;
      }
      // Upper-floor seated classroom students (y >= 3.5) only render when player is on that floor
      if (s.pos.y >= 3.5 && Math.abs(playerPos.y - s.pos.y) > 2.2) {
        s.model.root.visible = false;
        s.tag.visible = false;
        continue;
      }
      const d = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      const visible = d < cullDist;
      s.model.root.visible = visible;
      if (!visible) {
        s.tag.visible = false;
        continue;
      }

      const sameFloor = Math.abs(playerPos.y - s.pos.y) < 1.8;
      s.tag.visible = d < 5.6 && d <= animDist && sameFloor;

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

      // Autonomous natural roaming across the schoolyard & corridors!
      const playerTalkingRange = d < 3.1 && sameFloor;
      if (playerTalkingRange) {
        // Politely pause & face the player when they come right up to talk!
        const targetYaw = Math.atan2(-(playerPos.x - s.pos.x), -(playerPos.z - s.pos.z));
        const diff = THREE.MathUtils.euclideanModulo(targetYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        s.model.root.rotation.y += diff * (1 - Math.exp(-dt * 5.0));
        s.model.update(dt, 0, { wave: d > 1.5 });
      } else if (s.pauseTimer > 0) {
        s.pauseTimer -= dt;
        if (d <= animDist) {
          s.model.update(dt, 0, { wave: d < 5.2 && d > 1.6 });
        }
      } else if (s.waypoints.length > 1) {
        const target = s.waypoints[s.wpIdx];
        const dx = target.x - s.pos.x;
        const dz = target.z - s.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.35) {
          s.wpIdx = (s.wpIdx + 1) % s.waypoints.length;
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
  }
}
