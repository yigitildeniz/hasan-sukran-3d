import * as THREE from 'three';
import { CharacterModel, type CharacterLook } from './Character';
import { nameTagTexture, roundRect } from '../world/textures';

/**
 * 6-H Sınıfı öğrencileri.
 * İsimler şimdilik boş (`name: ''`) bırakılmıştır; gerçek isimler eklendiğinde
 * doğrudan `name` alanını doldurmak yeterlidir (boşsa otomatik "Öğrenci 1", "Öğrenci 2"... görünür).
 */
export interface Student6HSpec {
  id: string;
  name: string;
  col: 0 | 1 | 2; // 0 = Sol sıra, 1 = Orta sıra, 2 = Sağ sıra
  row: 0 | 1 | 2 | 3; // 0 = en ön, 3 = en arka
  side: 'left' | 'right';
  look: CharacterLook;
  tagColor: string;
  line?: string;
}

interface Student6HEntry {
  id: string;
  displayName: string;
  seatPos: THREE.Vector3;
  model: CharacterModel;
  tag: THREE.Sprite;
  line: string;
  tagColor: string;
}

const COL_X = [-37.6, -34.0, -30.4] as const;
const ROW_Z = [-27.2, -25.85, -24.5, -23.15] as const;
const FLOOR_Y = 0.6;

function boy(top: string, hair: string, bottom = '#2b3445', accent?: string): CharacterLook {
  return {
    skin: '#e4b896',
    hair,
    hairStyle: 'short',
    top,
    topStyle: accent ? 'hoodie' : 'sweater',
    accent,
    bottom,
    shoes: '#f2f2f0',
    scale: 0.81,
  };
}

function girl(top: string, hair: string, bottom = '#2d3345', opts: Partial<CharacterLook> = {}): CharacterLook {
  return {
    skin: '#ecc5a7',
    hair,
    hairStyle: 'long',
    top,
    topStyle: 'sweater',
    bottom,
    shoes: '#f3f3f1',
    scale: 0.79,
    ...opts,
  };
}

// 6-H sınıfındaki öğrenciler — gerçek isimler daha sonra `name` alanına kolayca yazılabilir.
export const STUDENTS_6H: Student6HSpec[] = [
  // Sol Sıra (col 0)
  { id: '6h-1', name: '', col: 0, row: 0, side: 'left', look: boy('#3b82f6', '#231c16', '#273142', '#93c5fd'), tagColor: '#60a5fa' },
  { id: '6h-2', name: '', col: 0, row: 0, side: 'right', look: girl('#ec4899', '#3d281c', '#334155'), tagColor: '#f472b6' },
  { id: '6h-3', name: '', col: 0, row: 1, side: 'left', look: girl('#a855f7', '#261b14', '#2e3748'), tagColor: '#c084fc' },
  { id: '6h-4', name: '', col: 0, row: 1, side: 'right', look: boy('#10b981', '#2c2017', '#1f2937'), tagColor: '#34d399' },
  { id: '6h-5', name: '', col: 0, row: 2, side: 'left', look: boy('#f59e0b', '#332419', '#2b3445', '#fde68a'), tagColor: '#fbbf24' },
  { id: '6h-6', name: '', col: 0, row: 2, side: 'right', look: girl('#14b8a6', '#4a3121', '#2d3748'), tagColor: '#2dd4bf' },

  // Orta Sıra (col 1)
  { id: '6h-7', name: '', col: 1, row: 0, side: 'left', look: girl('#f43f5e', '#1e1815', '#2b3445'), tagColor: '#fb7185' },
  { id: '6h-8', name: '', col: 1, row: 0, side: 'right', look: boy('#6366f1', '#1c1816', '#252f3f'), tagColor: '#818cf8' },
  { id: '6h-9', name: '', col: 1, row: 1, side: 'left', look: boy('#0ea5e9', '#3b291d', '#2b3445', '#bae6fd'), tagColor: '#38bdf8' },
  { id: '6h-10', name: '', col: 1, row: 1, side: 'right', look: girl('#eab308', '#523824', '#334155'), tagColor: '#facc15' },
  { id: '6h-11', name: '', col: 1, row: 2, side: 'left', look: girl('#22c55e', '#2a1f18', '#2d3345'), tagColor: '#4ade80' },
  { id: '6h-12', name: '', col: 1, row: 2, side: 'right', look: boy('#ef4444', '#231b15', '#273142'), tagColor: '#f87171' },

  // Sağ Sıra (col 2)
  { id: '6h-13', name: '', col: 2, row: 0, side: 'left', look: boy('#8b5cf6', '#271e17', '#1f2937'), tagColor: '#a78bfa' },
  { id: '6h-14', name: '', col: 2, row: 0, side: 'right', look: girl('#06b6d4', '#352319', '#2b3445'), tagColor: '#22d3ee' },
  { id: '6h-15', name: '', col: 2, row: 1, side: 'left', look: girl('#fb923c', '#211915', '#334155'), tagColor: '#fdba74' },
  { id: '6h-16', name: '', col: 2, row: 1, side: 'right', look: boy('#14b8a6', '#2d2118', '#2b3445', '#99f6e4'), tagColor: '#2dd4bf' },
  { id: '6h-17', name: '', col: 2, row: 2, side: 'left', look: boy('#64748b', '#1b1715', '#1e293b'), tagColor: '#94a3b8' },
  { id: '6h-18', name: '', col: 2, row: 2, side: 'right', look: girl('#d946ef', '#3f2a1d', '#2d3345'), tagColor: '#e879f9' },
];

const DEFAULT_LINES = [
  'Selam! 6-H sınıfına hoş geldin!',
  'Yan sınıftan 6-G’den misin? Dersimiz birazdan başlıyor.',
  '6-H olarak ödevleri bitirdik, teneffüsü bekliyoruz!',
  'Koridorda görüşürüz, iyi dersler!',
];

export class Classroom6H {
  private readonly root = new THREE.Group();
  private readonly students: Student6HEntry[] = [];
  private readonly speechBubble: THREE.Sprite;
  private bubbleTimer = 0;

  constructor(scene: THREE.Scene) {
    scene.add(this.root);

    STUDENTS_6H.forEach((spec, idx) => {
      const displayName = spec.name.trim() || `Öğrenci ${idx + 1}`;
      const seatOffset = spec.side === 'left' ? -0.28 : 0.28;
      const seatPos = new THREE.Vector3(COL_X[spec.col] + seatOffset, FLOOR_Y, ROW_Z[spec.row] + 0.52);

      const model = new CharacterModel(spec.look);
      model.root.position.copy(seatPos);
      model.root.rotation.y = 0;
      model.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = false;
      });
      this.root.add(model.root);

      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nameTagTexture(displayName, '6-H', spec.tagColor),
          transparent: true,
          depthTest: false,
        }),
      );
      tag.scale.set(1.38, 0.38, 1);
      tag.position.set(0, 1.72, 0);
      tag.renderOrder = 10;
      model.root.add(tag);

      this.students.push({
        id: spec.id,
        displayName,
        seatPos,
        model,
        tag,
        line: spec.line ?? DEFAULT_LINES[idx % DEFAULT_LINES.length],
        tagColor: spec.tagColor,
      });
    });

    this.speechBubble = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, depthTest: false }),
    );
    this.speechBubble.scale.set(3.2, 0.86, 1);
    this.speechBubble.visible = false;
    this.speechBubble.renderOrder = 22;
    this.root.add(this.speechBubble);
  }

  private nearestStudent(playerPos: THREE.Vector3): { entry: Student6HEntry; dist: number } | null {
    let best: Student6HEntry | null = null;
    let bestDist = 2.4;
    for (const s of this.students) {
      const d = Math.hypot(playerPos.x - s.seatPos.x, playerPos.z - s.seatPos.z);
      if (d < bestDist && Math.abs(playerPos.y - s.seatPos.y) < 1.5) {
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
    return `${near.entry.displayName} (6-H) ile konuş`;
  }

  /** Proximity lookup for Gemini AI chat across 6-H students. */
  getNearestChatNpc(
    playerPos: THREE.Vector3,
    maxDist = 3.4,
  ): { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null {
    let best: { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null = null;
    for (const s of this.students) {
      if (Math.abs(playerPos.y - s.seatPos.y) > 1.5) continue;
      const d = Math.hypot(playerPos.x - s.seatPos.x, playerPos.z - s.seatPos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = { id: s.id, name: `${s.displayName} (6-H)`, color: s.tagColor, dist: d, getPos: () => s.seatPos };
      }
    }
    return best;
  }

  tryInteract(playerPos: THREE.Vector3, inVehicle: boolean): { speaker: string; line: string } | null {
    if (inVehicle) return null;
    const near = this.nearestStudent(playerPos);
    if (!near) return null;
    const { entry } = near;
    this.showBubble(entry.seatPos, `${entry.displayName} • 6-H`, entry.line, entry.tagColor);
    return { speaker: `${entry.displayName} (6-H)`, line: entry.line };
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
    const roomDist = Math.hypot(playerPos.x - -34, playerPos.z - -25.5);
    this.root.visible = roomDist < 95;
    if (!this.root.visible) return;

    for (const s of this.students) {
      const sd = Math.hypot(playerPos.x - s.seatPos.x, playerPos.z - s.seatPos.z);
      s.tag.visible = sd < 10.5;
      if (sd < 28) {
        s.model.update(dt, 0, { sit: true });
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
