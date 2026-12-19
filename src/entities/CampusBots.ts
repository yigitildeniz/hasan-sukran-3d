import * as THREE from 'three';
import { CharacterModel, type CharacterLook } from './Character';
import { nameTagTexture, roundRect, signTexture } from '../world/textures';
import type { CollisionWorld } from '../systems/Collision';

function speechBubbleTexture(speaker: string, text: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 660;
  c.height = 172;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = 'rgba(13, 18, 28, 0.94)';
  roundRect(ctx, 10, 8, 640, 138, 24);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Speech tail
  ctx.beginPath();
  ctx.moveTo(312, 146);
  ctx.lineTo(330, 166);
  ctx.lineTo(348, 146);
  ctx.closePath();
  ctx.fillStyle = 'rgba(13, 18, 28, 0.94)';
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.font = 'bold 26px Segoe UI, Arial, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(speaker, 28, 20);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 29px Segoe UI, Arial, sans-serif';
  ctx.fillText(text, 28, 62);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const GOKTURK_LOOK: CharacterLook = {
  skin: '#e5ba97',
  hair: '#1f1916',
  hairStyle: 'short',
  top: '#0f766e',
  topStyle: 'hoodie',
  accent: '#5eead4',
  bottom: '#1e293b',
  shoes: '#f8fafc',
  scale: 0.86,
};

const KEREM_OMER_LOOK: CharacterLook = {
  skin: '#e8c1a0',
  hair: '#2a1d14',
  hairStyle: 'short',
  top: '#eab308',
  topStyle: 'hoodie',
  accent: '#1e293b',
  bottom: '#253145',
  shoes: '#ffffff',
  scale: 0.84,
};

const GOKTURK_WAYPOINTS: THREE.Vector3[] = [
  new THREE.Vector3(-8.5, 0, 8.0),
  new THREE.Vector3(-4.0, 0, -4.0),
  new THREE.Vector3(-10.0, 0, -11.8),
  new THREE.Vector3(-10.0, 0.6, -18.5),
  new THREE.Vector3(-26.0, 0.6, -18.5),
  new THREE.Vector3(10.0, 0.6, -18.5),
  new THREE.Vector3(-10.0, 0.6, -18.5),
  new THREE.Vector3(-10.0, 0, -11.5),
  new THREE.Vector3(-16.0, 0, 3.5),
  new THREE.Vector3(-14.0, 0, 18.0),
];

const GOKTURK_LINES = [
  'Öylesine okul bahçesinde ve koridorlarda takılıyorum ya!',
  'Bahçedeki yılbaşı ağacı çok şık olmuş, ışıkları parlıyor!',
  'Koridorda Bülent Hoca’ya denk gelmezsem rahat rahat geziyorum.',
  'Birazdan beton sahada top oynayalım mı?',
];

const KEREM_LINES = [
  'Serviste en öne ben oturacağım! Kimseye kaptırmam!',
  'Zil çalar çalmaz kapıdan fırlayıp ön koltuğu kapıyorum!',
  'Şoför abinin hemen yanı benim yerim, anlaştık mı?',
];

/**
 * Adds two custom campus bot NPCs:
 * 1. Göktürk: casually roams around the school yard and corridors.
 * 2. Kerem Ömer: hangs out eagerly beside the parked yellow "OKUL SERVİSİ" minibus
 *    outside the school gate with a persistent floating speech bubble:
 *    "Serviste en öne ben oturacağım!"
 */
export class CampusBots {
  private readonly root = new THREE.Group();

  // Göktürk state
  private readonly gokturkModel: CharacterModel;
  private readonly gokturkTag: THREE.Sprite;
  private readonly gokturkPos = GOKTURK_WAYPOINTS[0].clone();
  private gokturkYaw = 0;
  private gokturkWpIdx = 1;
  private gokturkPause = 0;
  private gokturkLineIdx = 0;

  // Kerem Ömer state (beside school bus outside gate)
  private readonly keremModel: CharacterModel;
  private readonly keremTag: THREE.Sprite;
  private readonly keremBubble: THREE.Sprite;
  private readonly keremAnchor = new THREE.Vector3(-17.8, 0, 27.7);
  private readonly keremPos = new THREE.Vector3(-17.8, 0, 27.7);
  private keremPhase = 0;
  private keremLineIdx = 0;

  constructor(scene: THREE.Scene, collision: CollisionWorld) {
    scene.add(this.root);

    // ---------------------------------------------------------------- 1. Göktürk (Yard & Corridor Roamer)
    this.gokturkModel = new CharacterModel(GOKTURK_LOOK);
    this.gokturkModel.root.position.copy(this.gokturkPos);
    this.gokturkModel.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = false;
    });
    this.root.add(this.gokturkModel.root);

    this.gokturkTag = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: nameTagTexture('Göktürk', 'Okulda Takılıyor', '#2dd4bf'),
        transparent: true,
        depthTest: false,
      }),
    );
    this.gokturkTag.scale.set(1.55, 0.42, 1);
    this.gokturkTag.position.set(0, 1.92, 0);
    this.gokturkTag.renderOrder = 12;
    this.gokturkModel.root.add(this.gokturkTag);

    // ---------------------------------------------------------------- 2. Parked Yellow Okul Servisi (School Bus)
    this.buildSchoolBus(new THREE.Vector3(-22.2, 0, 28.0), collision);

    // ---------------------------------------------------------------- 3. Kerem Ömer (By the School Bus)
    this.keremModel = new CharacterModel(KEREM_OMER_LOOK);
    this.keremModel.root.position.copy(this.keremPos);
    this.keremModel.root.rotation.y = Math.PI * 0.35;
    this.keremModel.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = false;
    });
    this.root.add(this.keremModel.root);

    this.keremTag = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: nameTagTexture('Kerem Ömer', 'Okul Servisi', '#facc15'),
        transparent: true,
        depthTest: false,
      }),
    );
    this.keremTag.scale.set(1.58, 0.42, 1);
    this.keremTag.position.set(0, 1.88, 0);
    this.keremTag.renderOrder = 12;
    this.keremModel.root.add(this.keremTag);

    // Persistent floating speech bubble above Kerem Ömer's head!
    this.keremBubble = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: speechBubbleTexture('Kerem Ömer', 'Serviste en öne ben oturacağım!', '#facc15'),
        transparent: true,
        depthTest: false,
      }),
    );
    this.keremBubble.scale.set(3.2, 0.84, 1);
    this.keremBubble.position.set(0, 2.52, 0);
    this.keremBubble.renderOrder = 18;
    this.keremModel.root.add(this.keremBubble);
  }

  private buildSchoolBus(pos: THREE.Vector3, collision: CollisionWorld): void {
    const bus = new THREE.Group();
    bus.position.copy(pos);

    const yellowMat = new THREE.MeshStandardMaterial({ color: '#f5b81d', roughness: 0.42, metalness: 0.15 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.65 });
    const glassMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.15, metalness: 0.6 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#7f1d1d', emissiveIntensity: 0.5 });

    // Lower body + upper cabin (oriented along X, front facing +X toward the gate)
    const lower = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.25, 2.25), yellowMat);
    lower.position.set(0, 1.0, 0);
    lower.castShadow = true;
    lower.receiveShadow = true;
    bus.add(lower);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.05, 2.15), whiteMat);
    upper.position.set(-0.1, 2.1, 0);
    upper.castShadow = true;
    bus.add(upper);

    // Side & front windows
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.72, 2.2), glassMat);
    sideWin.position.set(-0.2, 2.12, 0);
    bus.add(sideWin);
    const windShield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 1.92), glassMat);
    windShield.position.set(2.86, 2.02, 0);
    bus.add(windShield);

    // "OKUL SERVİSİ" signage on both sides and roof header
    const busSignMat = new THREE.MeshStandardMaterial({
      map: signTexture(['OKUL SERVİSİ', 'HASAN ŞÜKRAN SARUHAN'], {
        w: 640,
        h: 120,
        bg: '#facc15',
        fg: '#111827',
        border: '#111827',
      }),
      roughness: 0.45,
    });
    for (const s of [-1, 1]) {
      const sideSign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.56), busSignMat);
      sideSign.position.set(-0.2, 1.15, s * 1.14);
      if (s < 0) sideSign.rotation.y = Math.PI;
      bus.add(sideSign);
    }
    const frontSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.32),
      new THREE.MeshStandardMaterial({
        map: signTexture(['OKUL TAŞITI'], { w: 380, h: 80, bg: '#111827', fg: '#facc15' }),
      }),
    );
    frontSign.position.set(2.88, 2.55, 0);
    frontSign.rotation.y = Math.PI / 2;
    bus.add(frontSign);

    // Rear STOP light + wheels
    const stopSign = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.55), redMat);
    stopSign.position.set(-3.12, 1.35, 0);
    bus.add(stopSign);

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14);
    wheelGeo.rotateX(Math.PI / 2);
    for (const wx of [-1.95, 1.95]) {
      for (const wz of [-1.06, 1.06]) {
        const w = new THREE.Mesh(wheelGeo, darkMat);
        w.position.set(wx, 0.42, wz);
        bus.add(w);
      }
    }

    this.root.add(bus);
    collision.addBox(pos.x - 3.15, pos.x + 3.15, 0, 2.7, pos.z - 1.2, pos.z + 1.2, { tag: 'school-bus' });
  }

  getPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    if (Math.hypot(playerPos.x - this.gokturkPos.x, playerPos.z - this.gokturkPos.z) < 2.6 && Math.abs(playerPos.y - this.gokturkPos.y) < 1.4) {
      return 'Göktürk ile konuş';
    }
    if (Math.hypot(playerPos.x - this.keremPos.x, playerPos.z - this.keremPos.z) < 2.9 && Math.abs(playerPos.y - this.keremPos.y) < 1.4) {
      return 'Kerem Ömer ile konuş (Okul Servisi)';
    }
    return null;
  }

  tryInteract(playerPos: THREE.Vector3, inVehicle: boolean): { speaker: string; line: string } | null {
    if (inVehicle) return null;
    if (Math.hypot(playerPos.x - this.gokturkPos.x, playerPos.z - this.gokturkPos.z) < 2.6 && Math.abs(playerPos.y - this.gokturkPos.y) < 1.4) {
      const line = GOKTURK_LINES[this.gokturkLineIdx++ % GOKTURK_LINES.length];
      return { speaker: 'Göktürk', line };
    }
    if (Math.hypot(playerPos.x - this.keremPos.x, playerPos.z - this.keremPos.z) < 2.9 && Math.abs(playerPos.y - this.keremPos.y) < 1.4) {
      const line = KEREM_LINES[this.keremLineIdx++ % KEREM_LINES.length];
      return { speaker: 'Kerem Ömer', line };
    }
    return null;
  }

  update(dt: number, playerPos: THREE.Vector3): void {
    // 1. Update Göktürk casual patrol across school yard & corridors
    const gDist = Math.hypot(playerPos.x - this.gokturkPos.x, playerPos.z - this.gokturkPos.z);
    this.gokturkModel.root.visible = gDist < 120;
    this.gokturkTag.visible = gDist < 28;

    if (this.gokturkPause > 0) {
      this.gokturkPause -= dt;
      if (gDist < 65) this.gokturkModel.update(dt, 0, { wave: gDist < 4.5 });
    } else {
      const target = GOKTURK_WAYPOINTS[this.gokturkWpIdx];
      const dx = target.x - this.gokturkPos.x;
      const dz = target.z - this.gokturkPos.z;
      const d = Math.hypot(dx, dz);
      const spd = 2.05;
      if (d < 0.3) {
        this.gokturkPos.copy(target);
        this.gokturkWpIdx = (this.gokturkWpIdx + 1) % GOKTURK_WAYPOINTS.length;
        this.gokturkPause = 1.6 + Math.random() * 2.4;
      } else {
        const step = Math.min(d, spd * dt);
        this.gokturkPos.x += (dx / d) * step;
        this.gokturkPos.z += (dz / d) * step;
        this.gokturkPos.y += (target.y - this.gokturkPos.y) * Math.min(1, dt * 8);
        this.gokturkYaw = Math.atan2(-dx, -dz);
        if (gDist < 65) this.gokturkModel.update(dt, spd, {});
      }
      this.gokturkModel.root.position.copy(this.gokturkPos);
      this.gokturkModel.root.rotation.y = this.gokturkYaw;
    }

    // 2. Update Kerem Ömer pacing excitedly beside the school bus door
    this.keremPhase += dt;
    const kDist = Math.hypot(playerPos.x - this.keremPos.x, playerPos.z - this.keremPos.z);
    this.keremModel.root.visible = kDist < 130;
    this.keremTag.visible = kDist < 34;
    this.keremBubble.visible = kDist < 42;

    const paceOffset = Math.sin(this.keremPhase * 1.4) * 0.9;
    this.keremPos.set(this.keremAnchor.x + paceOffset, 0, this.keremAnchor.z);
    this.keremModel.root.position.copy(this.keremPos);
    const paceDir = Math.cos(this.keremPhase * 1.4);
    this.keremModel.root.rotation.y = paceDir >= 0 ? -Math.PI * 0.45 : Math.PI * 0.45;
    if (kDist < 65) {
      this.keremModel.update(dt, Math.abs(paceDir) * 1.15, { wave: kDist < 6.0 });
    }
  }
}
