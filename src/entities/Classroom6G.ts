import * as THREE from 'three';
import { CharacterModel, type CharacterLook } from './Character';
import { nameTagTexture, roundRect, signTexture } from '../world/textures';

interface StudentEntry {
  name: string;
  pos: THREE.Vector3;
  model: CharacterModel;
  tag: THREE.Sprite;
  line: string;
}

interface StudentSpec {
  name: string;
  col: 0 | 1 | 2; // 0 = Cam Kenarı (Sol), 1 = Orta Sıra, 2 = Duvar Kenarı (Sağ)
  row: 0 | 1 | 2 | 3 | 4; // 0 = en ön, 4 = en arka
  side: 'left' | 'right' | 'center';
  look: CharacterLook;
  line: string;
  tagColor: string;
}

const COL_X = [-2.4, 1.8, 5.8] as const;
const ROW_Z = [-27.2, -26.05, -24.9, -23.75, -22.6] as const;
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

/**
 * Full 6-G seating chart (teacher desk on left, door on right corner):
 * - Cam Kenarı (Sol):
 *   1) Emir & Ömer, 2) Zümra & Yağmur, 3) Doğa & Zeynep, 4) Yiğit (oyuncu — boş koltuk) & Sefa, 5) İrem & Beril
 * - Orta Sıra:
 *   1) Eymen & Atakan, 2) Deniz & Muhammet Ömer, 3) Lena & Betül, 4) Beren & Esila, 5) Alperen
 * - Duvar Kenarı (Sağ / kapı tarafı):
 *   1) Yiğithan, 2) Miraç & Ertuğrul, 3) Aysima & Miray, 4) İhsan & Çınar, 5) Nisa (İhsan ve Çınar'ın arkasında)
 */
const STUDENTS: StudentSpec[] = [
  // ---- CAM KENARI (SOL, col 0)
  { name: 'Emir', col: 0, row: 0, side: 'left', look: boy('#2b6cb0', '#241914', '#263042', '#f5c542'), tagColor: '#60a5fa', line: 'Ömer, Mihrican hoca tahtaya yazdı, hemen deftere geçelim!' },
  { name: 'Ömer', col: 0, row: 0, side: 'right', look: boy('#2f855a', '#1b1715'), tagColor: '#34d399', line: 'En önde oturunca dersten kaçış yok Emir!' },
  { name: 'Zümra', col: 0, row: 1, side: 'left', look: girl('#f2846b', '#e5c678', '#3b4d70', { scale: 0.76 }), tagColor: '#ff8f5c', line: 'Teneffüs zili çalsa da Kardeşler Market’te sıcak noodle yesem!' },
  { name: 'Yağmur', col: 0, row: 1, side: 'right', look: girl('#38a169', '#4a2e1e'), tagColor: '#4ade80', line: 'Zümra bütün ders noodle sayıklıyorsun, az kaldı zil çalacak!' },
  { name: 'Doğa', col: 0, row: 2, side: 'left', look: girl('#d69e2e', '#523420'), tagColor: '#fbbf24', line: 'Cam kenarından bahçe çok net görünüyor, Müdür dolaşıyor!' },
  { name: 'Zeynep', col: 0, row: 2, side: 'right', look: girl('#805ad5', '#2a1b14'), tagColor: '#a78bfa', line: 'Doğa sessiz ol, Mihrican hoca bizi tahtaya kaldıracak!' },
  // Row 3 left = Yiğit (player's own seat — left empty with desk nameplate!), right = Sefa
  { name: 'Sefa', col: 0, row: 3, side: 'right', look: boy('#c62f2f', '#3b2414', '#2e4a7a', '#ffffff'), tagColor: '#57d38c', line: 'Hoş geldin Yiğit! Yanındaki yerini boş tuttum, yoklamada varsın!' },
  { name: 'İrem', col: 0, row: 4, side: 'left', look: girl('#dd6b8b', '#3a2216'), tagColor: '#f472b6', line: 'Arka cam sırası en iyisi, tahtayı da rahat görüyoruz.' },
  { name: 'Beril', col: 0, row: 4, side: 'right', look: girl('#319795', '#5b3922'), tagColor: '#2dd4bf', line: 'İrem silgini uzatsana, 2x + 6 = 14’ü yanlış yazmışım!' },

  // ---- ORTA SIRA (col 1)
  { name: 'Eymen', col: 1, row: 0, side: 'left', look: boy('#3182ce', '#1d1916', '#252c38', '#ffffff'), tagColor: '#38bdf8', line: 'Atakan kesirlerde payda eşitlemeyi kaptım galiba!' },
  { name: 'Atakan', col: 1, row: 0, side: 'right', look: boy('#c05621', '#2e1f16'), tagColor: '#fb923c', line: 'Helal Eymen, ben de 3/4 + 1/8 = 7/8 buldum!' },
  { name: 'Deniz', col: 1, row: 1, side: 'left', look: boy('#4c51bf', '#3b281c'), tagColor: '#818cf8', line: 'Muhammet Ömer, teneffüste okul kantininden tost alalım mı?' },
  { name: 'Muhammet Ömer', col: 1, row: 1, side: 'right', look: boy('#2c7a7b', '#1b1815', '#2a303c', '#f5c542'), tagColor: '#2dd4bf', line: 'Olur Deniz, koridorun sonundan hemen kantine geçeriz!' },
  {
    name: 'Lena',
    col: 1,
    row: 2,
    side: 'left',
    look: {
      skin: '#ecd0b8',
      hair: '#3b2316',
      hairStyle: 'long',
      top: '#f6f6f4',
      topStyle: 'sweater',
      shirt: '#ffffff',
      bottom: '#2c364a',
      shoes: '#e9ecf0',
      glasses: true,
      scale: 0.8,
    },
    tagColor: '#f472b6',
    line: 'Betül notları düzenli tutalım, Mihrican hoca ödev sayfa 112 dedi!',
  },
  { name: 'Betül', col: 1, row: 2, side: 'right', look: girl('#6a4c9c', '#5a3220', '#2b2b3a', { topStyle: 'jacket', shirt: '#ffffff' }), tagColor: '#c084fc', line: 'Aynen Lena, hepsini yazdım; ders bitince tekrar bakarız!' },
  { name: 'Beren', col: 1, row: 3, side: 'left', look: girl('#e53e6d', '#482a1c'), tagColor: '#fb7185', line: 'Esila tahtadaki ikinci soruyu çözebildin mi?' },
  { name: 'Esila', col: 1, row: 3, side: 'right', look: girl('#5a67d8', '#241a15'), tagColor: '#818cf8', line: 'Evet Beren, x = 4 çıkıyor, çok kolaymış!' },
  { name: 'Alperen', col: 1, row: 4, side: 'center', look: boy('#38a169', '#201a16', '#262b36', '#e2e8f0'), tagColor: '#4ade80', line: 'Arka sırada tek başına oturmak gibisi yok, kafa rahat!' },

  // ---- DUVAR KENARI (SAĞ / KAPI TARAFI, col 2)
  { name: 'Yiğithan', col: 2, row: 0, side: 'center', look: boy('#d97706', '#211914', '#262f40', '#ffffff'), tagColor: '#fbbf24', line: 'Kapı tarafı ön sıra bende, koridordan geçeni anında görürüm!' },
  { name: 'Miraç', col: 2, row: 1, side: 'left', look: boy('#2563eb', '#1a1715'), tagColor: '#60a5fa', line: 'Ertuğrul, teneffüste bahçede basketbol maçı var unutma!' },
  { name: 'Ertuğrul', col: 2, row: 1, side: 'right', look: boy('#b91c1c', '#2c1e16', '#252b36', '#f5c542'), tagColor: '#f87171', line: 'Hazırım Miraç, ilk üçlüğü ben atacağım!' },
  { name: 'Aysima', col: 2, row: 2, side: 'left', look: girl('#ec4899', '#3d2418'), tagColor: '#f472b6', line: 'Miray, kalemim bitti Aktaş Kırtasiye’ye uğramam lazım.' },
  { name: 'Miray', col: 2, row: 2, side: 'right', look: girl('#0d9488', '#231814'), tagColor: '#2dd4bf', line: 'Bende yedek kalem var Aysima, alabilirsin!' },
  { name: 'İhsan', col: 2, row: 3, side: 'left', look: boy('#24587a', '#1e1b18', '#2b303a', '#f5c542'), tagColor: '#60a5fa', line: 'Çınar, arkada Nisa yine Enes Batur hayalleri kuruyor!' },
  { name: 'Çınar', col: 2, row: 3, side: 'right', look: boy('#475569', '#2b1e16', '#1f2937', '#38bdf8'), tagColor: '#38bdf8', line: 'Bırak İhsan, Enes Batur tişörtüyle çok mutlu görünüyor!' },
  { name: 'Nisa', col: 2, row: 4, side: 'center', look: girl('#1b1d24', '#141418', '#272a33', { scale: 0.88 }), tagColor: '#e11d48', line: 'İhsan, Çınar beni duydunuz! Çıkışta Kardeşler Market önüne gidiyoruz!' },
];

/**
 * Manages the full 6-G classroom roster (26 classmates + Yiğit's empty desk nameplate).
 * Distance-culled so it costs zero GPU draw calls when the player is outside the school.
 */
export class Classroom6G {
  readonly root = new THREE.Group();
  readonly center = new THREE.Vector3(2.0, FLOOR_Y, -25.0);
  private students: StudentEntry[] = [];
  private speechBubble: THREE.Sprite;
  private bubbleTimer = 0;

  constructor(scene: THREE.Scene) {
    for (const s of STUDENTS) {
      const dx = s.side === 'left' ? -0.28 : s.side === 'right' ? 0.28 : 0;
      const pos = new THREE.Vector3(COL_X[s.col] + dx, FLOOR_Y, ROW_Z[s.row] + 0.52);

      const model = new CharacterModel(s.look);
      model.root.position.copy(pos);
      model.root.rotation.y = 0; // facing the blackboard (-Z)
      model.update(0.016, 0, { sit: true });
      // Disable per-mesh shadow casting on indoor classroom students to keep FPS high
      model.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = false;
          m.receiveShadow = true;
        }
      });

      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nameTagTexture(s.name, '6-G', s.tagColor),
          transparent: true,
          depthTest: false,
        }),
      );
      tag.scale.set(1.15, 0.28, 1);
      tag.position.set(0, 1.52, 0);
      tag.visible = false;
      model.root.add(tag);

      this.root.add(model.root);
      this.students.push({ name: s.name, pos, model, tag, line: s.line });
    }

    // Small nameplate on Yiğit's (player's) desk spot next to Sefa
    const yigitTag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.14),
      new THREE.MeshStandardMaterial({
        map: signTexture(['YİĞİT (SEN)'], { w: 256, h: 80, bg: '#16326b', fg: '#ffd166' }),
      }),
    );
    yigitTag.rotation.x = -Math.PI / 2;
    yigitTag.position.set(COL_X[0] - 0.28, FLOOR_Y + 0.775, ROW_Z[3]);
    this.root.add(yigitTag);

    // Floating speech bubble shown above whichever student the player interacts with
    this.speechBubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.speechBubble.scale.set(2.35, 0.66, 1);
    this.speechBubble.visible = false;
    this.root.add(this.speechBubble);

    scene.add(this.root);
  }

  private nearestStudent(playerPos: THREE.Vector3): StudentEntry | null {
    if (playerPos.x < -4.5 || playerPos.x > 8.5 || playerPos.z < -30.5 || playerPos.z > -20.5) return null;
    let best: StudentEntry | null = null;
    let bestD = 2.05;
    for (const s of this.students) {
      const d = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  getPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    const s = this.nearestStudent(playerPos);
    return s ? `${s.name} ile konuş` : null;
  }

  tryInteract(playerPos: THREE.Vector3, inVehicle: boolean): { name: string; line: string } | null {
    if (inVehicle) return null;
    const s = this.nearestStudent(playerPos);
    if (!s) return null;

    const mat = this.speechBubble.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = bubbleTexture(s.name, s.line);
    mat.needsUpdate = true;
    this.speechBubble.position.set(s.pos.x, s.pos.y + 1.92, s.pos.z);
    this.speechBubble.visible = true;
    this.bubbleTimer = 4.5;

    return { name: s.name, line: s.line };
  }

  update(dt: number, playerPos: THREE.Vector3): void {
    const dist = Math.hypot(playerPos.x - this.center.x, playerPos.z - this.center.z);
    this.root.visible = dist < 30;
    if (!this.root.visible) return;

    // Show name tags only for nearby classmates so labels stay clean and legible
    for (const s of this.students) {
      const sd = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      s.tag.visible = sd < 5.5;
    }

    if (this.bubbleTimer > 0) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) this.speechBubble.visible = false;
    }
  }
}

function bubbleTexture(speaker: string, text: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 720;
  c.height = 200;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(13, 17, 25, 0.9)';
  roundRect(ctx, 8, 8, 704, 172, 24);
  ctx.fill();
  ctx.strokeStyle = '#57d38c';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#57d38c';
  ctx.font = 'bold 32px Segoe UI, Arial';
  ctx.textBaseline = 'top';
  ctx.fillText(speaker, 30, 24);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '30px Segoe UI, Arial';
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > 650 && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, 30, 72 + i * 42));

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
