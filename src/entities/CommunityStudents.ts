import * as THREE from 'three';
import studentsData from '../data/students.json';
import { CONFIG } from '../game/config';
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
  baseYaw: number;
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

/**
 * Dynamic community student NPC system loaded directly from `src/data/students.json`.
 * Preserves mobile FPS with shared CharacterModel geometry/materials and 25m distance culling.
 */
export class CommunityStudents {
  readonly root = new THREE.Group();
  readonly list: CommunityStudentRuntime[] = [];

  constructor(scene: THREE.Scene) {
    const defs = studentsData as CommunityStudentDef[];
    defs.forEach((def, idx) => {
      const look = makeStudentLook(def, idx);
      const model = new CharacterModel(look);
      const pos = new THREE.Vector3(def.pos[0], def.pos[1], def.pos[2]);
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

      this.root.add(model.root);
      this.list.push({
        def,
        pos,
        baseYaw: def.yaw,
        look,
        model,
        tag,
        claimedByPlayer: false,
      });
    });

    scene.add(this.root);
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
    // Balanced culling: yard students stay visible across the whole yard (70u mobile / 95u desktop),
    // while corridor students (y >= 0.3) are hidden when the player is outside the building.
    const playerIndoors = playerPos.y >= 0.3 && playerPos.z < -15.5 && playerPos.x < 35 && playerPos.x > -42;
    const cullDist = CONFIG.graphics.isMobile ? 68 : 95;
    const animDist = CONFIG.graphics.isMobile ? 24 : 32;
    for (const s of this.list) {
      if (s.claimedByPlayer) {
        s.model.root.visible = false;
        s.tag.visible = false;
        continue;
      }
      const studentIndoors = s.pos.y >= 0.3 && s.pos.z < -15.8;
      if (studentIndoors && !playerIndoors) {
        s.model.root.visible = false;
        s.tag.visible = false;
        continue;
      }
      const d = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      const visible = d < cullDist;
      s.model.root.visible = visible;
      if (!visible || d > animDist) {
        s.tag.visible = false;
        continue;
      }

      s.tag.visible = d < 5.6 && Math.abs(playerPos.y - s.pos.y) < 1.8;
      if (d < 5.5 && Math.abs(playerPos.y - s.pos.y) < 1.8) {
        const targetYaw = Math.atan2(-(playerPos.x - s.pos.x), -(playerPos.z - s.pos.z));
        const diff = THREE.MathUtils.euclideanModulo(targetYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        s.model.root.rotation.y += diff * (1 - Math.exp(-dt * 4.5));
      } else {
        const diff = THREE.MathUtils.euclideanModulo(s.baseYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        s.model.root.rotation.y += diff * (1 - Math.exp(-dt * 2.5));
      }
      s.model.update(dt, 0, { wave: d < 4.8 && d > 1.6 });
    }
  }
}
