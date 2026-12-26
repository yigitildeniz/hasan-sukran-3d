import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { getClassScheduleInfo } from '../systems/SchoolSchedule';
import { CharacterModel, type CharacterLook } from './Character';
import { nameTagTexture, roundRect, signTexture } from '../world/textures';

export interface Student8NSpec {
  id: string;
  name: string;
  col: 0 | 1 | 2; // 0 = Sol sıra, 1 = Orta sıra, 2 = Sağ sıra
  row: 0 | 1 | 2 | 3 | 4; // 0 = en ön, 4 = en arka
  side: 'left' | 'right';
  look: CharacterLook;
  tagColor: string;
  line?: string;
}

interface Student8NEntry {
  id: string;
  displayName: string;
  col: 0 | 1 | 2;
  look: CharacterLook;
  seatPos: THREE.Vector3;
  pos: THREE.Vector3;
  outWaypoints: THREE.Vector3[];
  doorPath: THREE.Vector3[];
  doorPathIdx: number;
  wpIdx: number;
  walkSpeed: number;
  pauseTimer: number;
  inClass: boolean;
  model: CharacterModel;
  tag: THREE.Sprite;
  line: string;
  tagColor: string;
  claimedByPlayer: boolean;
}

const COL_X = [-37.8, -34.0, -30.2] as const;
const ROW_Z = [-27.2, -26.05, -24.9, -23.75, -22.6] as const;
const FLOOR_Y = 0.6;

let boy8Seed = 0;
function boy(top: string, hair: string, bottom = '#2b3445', accent?: string): CharacterLook {
  const idx = boy8Seed++;
  const hairs = ['parted', 'curly', 'short', 'parted', 'short'] as const;
  const builds = ['regular', 'athletic', 'slim', 'regular'] as const;
  const exprs = ['cool', 'cheerful', 'warm', 'excited'] as const;
  const props = ['book', undefined, 'phone', undefined] as const;
  return {
    skin: '#e4b896',
    hair,
    hairStyle: hairs[idx % hairs.length],
    top,
    topStyle: accent ? 'hoodie' : idx % 2 === 0 ? 'sweater' : 'jacket',
    shirt: '#f8fafc',
    accent,
    bottom,
    shoes: '#f2f2f0',
    scale: 0.86 + (idx % 4) * 0.015,
    build: builds[idx % builds.length],
    expression: exprs[idx % exprs.length],
    accessory: props[idx % props.length],
  };
}

let girl8Seed = 0;
function girl(top: string, hair: string, bottom = '#2d3345', opts: Partial<CharacterLook> = {}): CharacterLook {
  const idx = girl8Seed++;
  const hairs = ['wavy_long', 'ponytail', 'bun', 'long'] as const;
  const builds = ['slim', 'regular', 'slim'] as const;
  const exprs = ['cheerful', 'warm', 'cool'] as const;
  const props = ['book', undefined, 'coffee', undefined] as const;
  return {
    skin: '#ecc5a7',
    hair,
    hairStyle: hairs[idx % hairs.length],
    top,
    topStyle: idx % 2 === 0 ? 'sweater' : 'jacket',
    shirt: '#ffffff',
    bottom,
    shoes: '#f3f3f1',
    scale: 0.83 + (idx % 4) * 0.015,
    build: builds[idx % builds.length],
    expression: exprs[idx % exprs.length],
    accessory: props[idx % props.length],
    ...opts,
  };
}

/**
 * 8/N Sınıfı (Giriş Kat — eski 6-H yeri) tam 26 kişilik öğrenci listesi.
 * Sol sırada 4 sıra (8 öğrenci), orta sırada 5 sıra (10 öğrenci), sağ sırada 4 sıra (8 öğrenci) = 26 öğrenci.
 * Kapı önü (sol 5. sıra) rahat giriş için tamamen açık bırakılmıştır.
 */
export const STUDENTS_8N: Student8NSpec[] = [
  // Sol Sıra (col 0, rows 0..3 -> 8 öğrenci)
  { id: '8n-1', name: 'Mahmut Rüzgar', col: 0, row: 0, side: 'left', look: boy('#2563eb', '#1f1916', '#1e293b', '#93c5fd'), tagColor: '#60a5fa' },
  { id: '8n-2', name: 'Sude Gül', col: 0, row: 0, side: 'right', look: girl('#ec4899', '#3d2518', '#334155'), tagColor: '#f472b6' },
  { id: '8n-3', name: 'Kayra', col: 0, row: 1, side: 'left', look: boy('#0ea5e9', '#2b1e16', '#263042', '#bae6fd'), tagColor: '#38bdf8' },
  { id: '8n-4', name: 'Öznur', col: 0, row: 1, side: 'right', look: girl('#a855f7', '#261a14', '#2e3748'), tagColor: '#c084fc' },
  { id: '8n-5', name: 'Mehmet', col: 0, row: 2, side: 'left', look: boy('#10b981', '#1b1715', '#1f2937'), tagColor: '#34d399' },
  { id: '8n-6', name: 'Hasan Hüseyin', col: 0, row: 2, side: 'right', look: boy('#f59e0b', '#2e2017', '#273142', '#fde68a'), tagColor: '#fbbf24' },
  { id: '8n-7', name: 'Sinem', col: 0, row: 3, side: 'left', look: girl('#14b8a6', '#4a3121', '#2d3748'), tagColor: '#2dd4bf' },
  { id: '8n-8', name: 'Yağmur', col: 0, row: 3, side: 'right', look: girl('#22c55e', '#3a2216', '#2b3445'), tagColor: '#4ade80' },

  // Orta Sıra (col 1, rows 0..4 -> 10 öğrenci)
  { id: '8n-9', name: 'Ebrar', col: 1, row: 0, side: 'left', look: girl('#f43f5e', '#211815', '#2b3445'), tagColor: '#fb7185' },
  { id: '8n-10', name: 'Nehir', col: 1, row: 0, side: 'right', look: girl('#06b6d4', '#4a2e1e', '#334155'), tagColor: '#22d3ee' },
  { id: '8n-11', name: 'Abdusamed', col: 1, row: 1, side: 'left', look: boy('#4f46e5', '#1c1816', '#252f3f', '#a5b4fc'), tagColor: '#818cf8' },
  { id: '8n-12', name: 'Yunus', col: 1, row: 1, side: 'right', look: boy('#0284c7', '#2a1f18', '#1e293b'), tagColor: '#38bdf8' },
  { id: '8n-13', name: 'Belkıs Elif', col: 1, row: 2, side: 'left', look: girl('#eab308', '#523824', '#334155'), tagColor: '#facc15' },
  { id: '8n-14', name: 'Ceylin Duru', col: 1, row: 2, side: 'right', look: girl('#d946ef', '#3d2418', '#2d3345'), tagColor: '#e879f9' },
  { id: '8n-15', name: 'Yusuf Tuna', col: 1, row: 3, side: 'left', look: boy('#ef4444', '#231b15', '#273142', '#fecaca'), tagColor: '#f87171' },
  { id: '8n-16', name: 'Hümeyra', col: 1, row: 3, side: 'right', look: girl('#fb7185', '#2f1e15', '#2b3445'), tagColor: '#fda4af' },
  { id: '8n-17', name: 'Ege', col: 1, row: 4, side: 'left', look: boy('#0d9488', '#332419', '#1f2937', '#99f6e4'), tagColor: '#2dd4bf' },
  { id: '8n-18', name: 'Mahir Mehmet', col: 1, row: 4, side: 'right', look: boy('#334155', '#1b1715', '#1e293b', '#cbd5e1'), tagColor: '#94a3b8' },

  // Sağ Sıra (col 2, rows 0..3 -> 8 öğrenci)
  { id: '8n-19', name: 'Kemal Efe', col: 2, row: 0, side: 'left', look: boy('#8b5cf6', '#271e17', '#1f2937'), tagColor: '#a78bfa' },
  { id: '8n-20', name: 'Abdullah', col: 2, row: 0, side: 'right', look: boy('#15803d', '#1e1916', '#262f40', '#bbf7d0'), tagColor: '#4ade80' },
  { id: '8n-21', name: 'Duru Buğlem', col: 2, row: 1, side: 'left', look: girl('#fb923c', '#3c2519', '#334155'), tagColor: '#fdba74' },
  { id: '8n-22', name: 'Mustafa', col: 2, row: 1, side: 'right', look: boy('#1d4ed8', '#241b15', '#2b3445', '#bfdbfe'), tagColor: '#60a5fa' },
  { id: '8n-23', name: 'Oğuz', col: 2, row: 2, side: 'left', look: boy('#b45309', '#1f1a17', '#1e293b'), tagColor: '#f59e0b' },
  { id: '8n-24', name: 'Elif Zümra', col: 2, row: 2, side: 'right', look: girl('#e11d48', '#382218', '#2d3345'), tagColor: '#fb7185' },
  { id: '8n-25', name: 'Neşe Sena', col: 2, row: 3, side: 'left', look: girl('#6366f1', '#492e1f', '#2b3445'), tagColor: '#818cf8' },
  { id: '8n-26', name: 'Yusuf Burak', col: 2, row: 3, side: 'right', look: boy('#475569', '#201916', '#1e293b', '#38bdf8'), tagColor: '#38bdf8' },
];

const DEFAULT_LINES = [
  'Selam! 8/N sınıfına hoş geldin!',
  'LGS hazırlıkları tam gaz devam ediyor, teneffüste nefes alıyoruz!',
  '8/N sınıfı olarak hepimiz buradayız, iyi dersler!',
  'Teneffüs zili çalsa da kantine Sadık Abi’nin yanına insek!',
];

export class Classroom8N {
  private readonly root = new THREE.Group();
  private readonly students: Student8NEntry[] = [];
  private readonly speechBubble: THREE.Sprite;
  private readonly playerDeskTag: THREE.Mesh;
  private bubbleTimer = 0;
  private lineCursor = 0;
  private distantAccum = 0;

  constructor(scene: THREE.Scene) {
    scene.add(this.root);

    STUDENTS_8N.forEach((spec, idx) => {
      const displayName = spec.name;
      const seatOffset = spec.side === 'left' ? -0.28 : 0.28;
      const seatPos = new THREE.Vector3(COL_X[spec.col] + seatOffset, FLOOR_Y, ROW_Z[spec.row] + 0.52);

      const model = new CharacterModel(spec.look);
      model.root.position.copy(seatPos);
      model.root.rotation.y = 0;
      model.update(0.016, 0, { sit: true });
      model.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = false;
      });
      this.root.add(model.root);

      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nameTagTexture(displayName, '8/N', spec.tagColor),
          transparent: true,
          depthTest: false,
        }),
      );
      tag.scale.set(1.22, 0.31, 1);
      tag.position.set(0, 1.66, 0);
      tag.renderOrder = 10;
      tag.visible = false;
      model.root.add(tag);

      // Natural outdoor/corridor spots for 8/N during recess, lunch break, and BED8 PE lessons!
      const inWestCorridor = idx < 6;
      const outHome = inWestCorridor
        ? new THREE.Vector3(-36.8 + idx * 2.4, FLOOR_Y, idx % 2 === 0 ? -18.3 : -19.1)
        : new THREE.Vector3(
            -42.0 + ((idx - 6) % 5) * 3.8,
            0,
            -1.0 + Math.floor((idx - 6) / 5) * 5.2,
          );
      const outWaypoints = inWestCorridor
        ? [
            outHome.clone(),
            new THREE.Vector3(THREE.MathUtils.clamp(outHome.x + 2.8, -37.5, -20.5), FLOOR_Y, outHome.z),
          ]
        : [
            outHome.clone(),
            new THREE.Vector3(THREE.MathUtils.clamp(outHome.x + 2.6, -43.5, -23.5), 0, THREE.MathUtils.clamp(outHome.z + 2.2, -3.5, 22.0)),
            new THREE.Vector3(THREE.MathUtils.clamp(outHome.x - 2.2, -43.5, -23.5), 0, THREE.MathUtils.clamp(outHome.z - 1.8, -3.5, 22.0)),
          ];

      this.students.push({
        id: spec.id,
        displayName,
        col: spec.col,
        look: spec.look,
        seatPos,
        pos: seatPos.clone(),
        outWaypoints,
        doorPath: [],
        doorPathIdx: 0,
        wpIdx: idx % outWaypoints.length,
        walkSpeed: 1.2 + (idx % 5) * 0.14,
        pauseTimer: (idx % 6) * 0.5,
        inClass: true,
        model,
        tag,
        line: spec.line ?? DEFAULT_LINES[idx % DEFAULT_LINES.length],
        tagColor: spec.tagColor,
        claimedByPlayer: false,
      });
    });

    this.playerDeskTag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.14),
      new THREE.MeshStandardMaterial({
        map: signTexture(['8/N SIRAN'], { w: 256, h: 80, bg: '#16326b', fg: '#ffd166' }),
      }),
    );
    this.playerDeskTag.rotation.x = -Math.PI / 2;
    this.playerDeskTag.visible = false;
    this.root.add(this.playerDeskTag);

    this.speechBubble = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, depthTest: false }),
    );
    this.speechBubble.scale.set(3.2, 0.86, 1);
    this.speechBubble.visible = false;
    this.speechBubble.renderOrder = 22;
    this.root.add(this.speechBubble);
  }

  /** Match entered player name against 8/N roster (Turkish case-insensitive). */
  claimStudentByName(rawName: string): {
    name: string;
    look: CharacterLook;
    seatPos: THREE.Vector3;
    colLabel: string;
  } | null {
    const norm = rawName.trim().toLocaleLowerCase('tr-TR');
    let matched: Student8NEntry | null = null;
    for (const s of this.students) {
      s.claimedByPlayer = false;
      s.model.root.visible = true;
      if (norm && s.displayName.toLocaleLowerCase('tr-TR') === norm) {
        matched = s;
      }
    }
    if (!matched) {
      this.playerDeskTag.visible = false;
      return null;
    }
    matched.claimedByPlayer = true;
    matched.model.root.visible = false;
    matched.tag.visible = false;
    const tagMat = this.playerDeskTag.material as THREE.MeshStandardMaterial;
    tagMat.map?.dispose();
    tagMat.map = signTexture([`${matched.displayName.toLocaleUpperCase('tr-TR')} (SEN)`], {
      w: 300,
      h: 80,
      bg: '#16326b',
      fg: '#ffd166',
    });
    tagMat.needsUpdate = true;
    this.playerDeskTag.position.set(matched.seatPos.x, FLOOR_Y + 0.775, matched.seatPos.z - 0.52);
    this.playerDeskTag.visible = true;

    const colLabel =
      matched.col === 0 ? 'Sol Sıra' : matched.col === 1 ? 'Orta Sıra' : 'Sağ Sıra';
    return {
      name: matched.displayName,
      look: matched.look,
      seatPos: matched.seatPos.clone(),
      colLabel,
    };
  }

  private nearestStudent(playerPos: THREE.Vector3): { entry: Student8NEntry; dist: number } | null {
    let best: Student8NEntry | null = null;
    let bestDist = 2.4;
    for (const s of this.students) {
      if (s.claimedByPlayer) continue;
      const d = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      if (d < bestDist && Math.abs(playerPos.y - s.pos.y) < 1.5) {
        best = s;
        bestDist = d;
      }
    }
    return best ? { entry: best, dist: bestDist } : null;
  }

  getPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    const near = this.nearestStudent(playerPos);
    if (!near) return null;
    return `${near.entry.displayName} (8/N) ile konuş`;
  }

  /** Proximity lookup for Gemini AI chat across all 26 8/N students (tracks both desk & recess/PE yard positions!). */
  getNearestChatNpc(
    playerPos: THREE.Vector3,
    maxDist = 3.4,
  ): { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null {
    let best: { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null = null;
    for (const s of this.students) {
      if (s.claimedByPlayer || Math.abs(playerPos.y - s.pos.y) > 1.5) continue;
      const d = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = { id: s.id, name: `${s.displayName} (8/N)`, color: s.tagColor, dist: d, getPos: () => s.pos };
      }
    }
    return best;
  }

  /** Syncs 8/N students with 8/N's official schedule in `schedules.json` using real doorway pathing (max 3 outside during recess!). */
  applySchedule(dayIndex: number, minutesOfDay: number): void {
    const info = getClassScheduleInfo('8/N', dayIndex, minutesOfDay);
    const shouldBeOut = !info || !info.isSchoolHours || info.isRecess || info.isPE;
    const isPE = !!info?.isPE;
    const doorIn = new THREE.Vector3(-37.6, FLOOR_Y, -21.85);
    const doorOut = new THREE.Vector3(-37.6, FLOOR_Y, -19.6);
    const corrMid = new THREE.Vector3(-10.0, FLOOR_Y, -18.6);
    const yardOut = new THREE.Vector3(-10.0, 0, -14.2);

    for (let i = 0; i < this.students.length; i++) {
      const s = this.students[i];
      const studentOut = shouldBeOut && (isPE || i < 3);
      if (studentOut && s.inClass) {
        s.inClass = false;
        const dest =
          info?.isPE && s.outWaypoints[0].y > 0.2
            ? new THREE.Vector3(-38.0 + (i % 6) * 2.2, 0, 4.0)
            : s.outWaypoints[0];
        s.doorPath =
          dest.y < 0.2
            ? [doorIn, doorOut, corrMid, yardOut, dest]
            : [doorIn, doorOut, dest];
        s.doorPathIdx = 0;
        s.tag.position.set(0, 1.98, 0);
      } else if (!studentOut && !s.inClass) {
        s.doorPath =
          s.pos.y < 0.2
            ? [yardOut, corrMid, doorOut, doorIn, s.seatPos]
            : [doorOut, doorIn, s.seatPos];
        s.doorPathIdx = 0;
      }
    }
  }

  /** Gentle non-lethal separation when walking among 8/N students during recess or PE. */
  separatePlayer(playerPos: THREE.Vector3): void {
    const minR = 0.66;
    for (const s of this.students) {
      if (s.claimedByPlayer || s.inClass || Math.abs(playerPos.y - s.pos.y) > 1.2) continue;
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

  tryInteract(playerPos: THREE.Vector3, inVehicle: boolean): { speaker: string; line: string } | null {
    if (inVehicle) return null;
    const near = this.nearestStudent(playerPos);
    if (!near) return null;
    const { entry } = near;
    this.lineCursor += 1;
    const pool = [
      entry.line,
      `${entry.displayName}: LGS denemeleri yoğun ama 8/N olarak moralimiz süper!`,
      'Teneffüste Sadık Abi’den sıcak tost alıp bahçeye çıkalım mı?',
      'Çıkışta Abla Fatma’nın kırtasiyesinden yeni test defteri alacağım!',
    ];
    const line = pool[this.lineCursor % pool.length];
    this.showBubble(entry.pos, `${entry.displayName} • 8/N`, line, entry.tagColor);
    return { speaker: `${entry.displayName} (8/N)`, line };
  }

  private showBubble(pos: THREE.Vector3, speaker: string, text: string, accent: string): void {
    const mat = this.speechBubble.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = bubbleTexture(speaker, text, accent);
    mat.needsUpdate = true;
    this.speechBubble.position.set(pos.x, pos.y + 2.18, pos.z);
    this.speechBubble.visible = true;
    this.bubbleTimer = 4.2;
  }

  update(dt: number, playerPos: THREE.Vector3): void {
    const indoors = playerPos.y >= 0.3 && playerPos.y < 2.4 && playerPos.z < -15.5 && playerPos.x < 35 && playerPos.x > -42;
    const cullDist = CONFIG.graphics.isMobile ? 55 : 95;
    const animDist = CONFIG.graphics.isMobile ? 22 : 34;
    const detailDist = CONFIG.graphics.isMobile ? 11 : 16;
    this.distantAccum += dt;
    const allowDistantTick = this.distantAccum >= 0.5;
    if (allowDistantTick) this.distantAccum = 0;
    this.root.visible = true;

    for (const s of this.students) {
      if (s.claimedByPlayer) {
        s.model.root.visible = false;
        s.tag.visible = false;
        continue;
      }
      // Hide indoor seated/corridor students when player is outdoors; keep yard students visible!
      const studentIndoors = s.pos.y >= 0.3 && s.pos.z < -15.8;
      if (studentIndoors && !indoors) {
        s.model.root.visible = false;
        s.tag.visible = false;
        continue;
      }
      const sd = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      const visible = sd < cullDist;
      s.model.root.visible = visible;
      if (!visible) {
        s.tag.visible = false;
        continue;
      }
      s.model.setDetailVisible(sd < detailDist);
      if (sd > animDist && !allowDistantTick) continue;

      const sameFloor = Math.abs(playerPos.y - s.pos.y) < 1.8;
      s.tag.visible = sd < 2.8 && sd <= animDist && sameFloor;

      // Follow doorway waypoint queue cleanly so 8/N students NEVER walk through walls!
      if (s.doorPathIdx < s.doorPath.length) {
        const target = s.doorPath[s.doorPathIdx];
        const dx = target.x - s.pos.x;
        const dz = target.z - s.pos.z;
        const dist = Math.hypot(dx, dz);
        const stepDt = sd > animDist ? 0.5 : dt;
        const spd = 2.1;
        if (dist < 0.25) {
          s.pos.copy(target);
          s.model.root.position.copy(s.pos);
          s.doorPathIdx += 1;
          if (s.doorPathIdx >= s.doorPath.length && target === s.seatPos) {
            s.inClass = true;
            s.model.root.rotation.y = 0;
            s.model.update(0.016, 0, { sit: true });
            s.tag.position.set(0, 1.66, 0);
          }
        } else {
          const step = Math.min(dist, spd * stepDt);
          s.pos.x += (dx / dist) * step;
          s.pos.z += (dz / dist) * step;
          s.pos.y = THREE.MathUtils.lerp(s.pos.y, target.y, Math.min(1, stepDt * 6));
          s.model.root.position.copy(s.pos);
          const walkYaw = Math.atan2(-dx, -dz);
          const diff = THREE.MathUtils.euclideanModulo(walkYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
          s.model.root.rotation.y += diff * (1 - Math.exp(-stepDt * 6.5));
          if (sd <= animDist) s.model.update(dt, spd, {});
        }
        continue;
      }

      if (s.inClass) {
        if (sd <= animDist) {
          s.model.update(dt, 0, { sit: true });
        }
        continue;
      }

      // Roaming naturally in the yard / corridor during recess, lunch break, or BED8 PE!
      if (sd < 3.0 && sameFloor) {
        const targetYaw = Math.atan2(-(playerPos.x - s.pos.x), -(playerPos.z - s.pos.z));
        const diff = THREE.MathUtils.euclideanModulo(targetYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        s.model.root.rotation.y += diff * (1 - Math.exp(-dt * 5.0));
        s.model.update(dt, 0, { wave: sd > 1.4 });
      } else if (s.pauseTimer > 0) {
        s.pauseTimer -= dt;
        if (sd <= animDist) s.model.update(dt, 0, { wave: sd < 4.5 });
      } else if (s.outWaypoints.length > 1) {
        const target = s.outWaypoints[s.wpIdx];
        const dx = target.x - s.pos.x;
        const dz = target.z - s.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.35) {
          s.wpIdx = (s.wpIdx + 1) % s.outWaypoints.length;
          s.pauseTimer = 1.5 + ((s.wpIdx * 1.3) % 2.2);
          if (sd <= animDist) s.model.update(dt, 0, {});
        } else {
          const step = Math.min(dist, s.walkSpeed * dt);
          s.pos.x += (dx / dist) * step;
          s.pos.z += (dz / dist) * step;
          s.model.root.position.copy(s.pos);
          const walkYaw = Math.atan2(-dx, -dz);
          const diff = THREE.MathUtils.euclideanModulo(walkYaw - s.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
          s.model.root.rotation.y += diff * (1 - Math.exp(-dt * 5.5));
          if (sd <= animDist) s.model.update(dt, s.walkSpeed, {});
        }
      }
    }

    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) this.speechBubble.visible = false;
    }
  }
}

function bubbleTexture(speaker: string, text: string, accent: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 740;
  c.height = 200;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(13, 17, 25, 0.92)';
  roundRect(ctx, 8, 8, 724, 174, 24);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = 'bold 32px Segoe UI, Arial';
  ctx.textBaseline = 'top';
  ctx.fillText(speaker, 30, 22);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '30px Segoe UI, Arial';
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > 670 && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, 30, 70 + i * 42));

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
