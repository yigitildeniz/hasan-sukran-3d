import * as THREE from 'three';
import { CharacterModel, LOOKS, type CharacterLook } from './Character';
import { nameTagTexture, roundRect, signTexture } from '../world/textures';

function speechBubbleTexture(speaker: string, text: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 680;
  c.height = 176;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = 'rgba(13, 18, 28, 0.94)';
  roundRect(ctx, 10, 8, 660, 140, 24);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Speech tail
  ctx.beginPath();
  ctx.moveTo(322, 148);
  ctx.lineTo(340, 168);
  ctx.lineTo(358, 148);
  ctx.closePath();
  ctx.fillStyle = 'rgba(13, 18, 28, 0.94)';
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.font = 'bold 26px Segoe UI, Arial, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(speaker, 28, 20);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 28px Segoe UI, Arial, sans-serif';
  ctx.fillText(text, 28, 62);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const GOKTURK_LOOK: CharacterLook = {
  skin: '#e5ba97',
  hair: '#1f1916',
  hairStyle: 'curly',
  top: '#0f766e',
  topStyle: 'hoodie',
  accent: '#5eead4',
  bottom: '#1e293b',
  shoes: '#f8fafc',
  scale: 0.86,
  build: 'athletic',
  expression: 'cheerful',
  accessory: 'basketball',
};

const ALI_KEREM_LOOK: CharacterLook = {
  skin: '#e8c1a0',
  hair: '#2a1d14',
  hairStyle: 'parted',
  top: '#eab308',
  topStyle: 'hoodie',
  accent: '#1e293b',
  bottom: '#253145',
  shoes: '#ffffff',
  scale: 0.84,
  build: 'regular',
  expression: 'excited',
  accessory: 'bus_key',
};

const ENES_LOOK: CharacterLook = {
  skin: '#e8bf9c',
  hair: '#221a14',
  hairStyle: 'parted',
  top: '#111827',
  topStyle: 'hoodie',
  accent: '#38bdf8',
  bottom: '#1f2937',
  shoes: '#ffffff',
  glasses: true,
  scale: 1.02,
  build: 'athletic',
  expression: 'cool',
  accessory: 'camera',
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
  'Üst katlara çıkan merdivenleri denedin mi? 7. ve 8. sınıflara çıkılabiliyor!',
  'Koridorda Bülent Hoca’ya denk gelmezsem rahat rahat geziyorum.',
  'Birazdan beton sahada top oynayalım mı?',
];

const ALI_KEREM_LINES = [
  'Serviste en öne ben oturacağım! Kimseye kaptırmam!',
  'Zil çalar çalmaz kapıdan fırlayıp ön koltuğu kapıyorum!',
  'Şoför abinin hemen yanı benim yerim, sen arkaya geç!',
];

const SINEM_LINES = [
  'Vay be, biz de bu okuldan mezun olduk! Eski teneffüslerimiz gözümde canlandı!',
  'Derslerinize iyi çalışın gençler, ortaokul yılları çok çabuk geçiyor!',
  'Kantin tostunun kokusu hâlâ aynı, Selen’le her geçtiğimizde özlüyoruz!',
  'Müdür beye yakalanmadan koridorda koşturduğumuz günler ne güzeldi ya!',
];

const SELEN_LINES = [
  'Sinem’le okulun önünden geçerken eski sınıfımızı hatırladık, çok güzel anılarımız var!',
  'Biz mezun olduk ama bu mahalleden kopamıyoruz, çıkışta Kardeş Payı’na uğrardık!',
  'Derslerinizi aksatmayın ama arkadaşlarınızla teneffüslerin de tadını çıkarın gençler!',
  'Hasan Şükran Saruhan Ortaokulu’ndan mezun olmak ayrıcalıktır, başarılar hepinize!',
];

export type CampusBotInteraction =
  | { kind: 'chat'; speaker: string; line: string }
  | { kind: 'board_bus'; seatPos: THREE.Vector3; yaw: number }
  | { kind: 'enes_selfie' };

export interface CampusBotsCallbacks {
  onBusArrived?: () => void;
  onEnesEventStart?: () => void;
  onEnesEventEnd?: () => void;
}

/**
 * Manages:
 * 1. Göktürk: casual roamer across school yard & corridors (gathers at Enes Batur event!).
 * 2. Evening School Bus + Ali Kerem: arrives in front of the school during evening hours
 *    (16:00..20:00 shared world time), Ali Kerem insists on sitting in the front seat,
 *    and the player can board the bus!
 * 3. Synced Enes Batur Schoolyard Easter Egg: triggered globally via Firebase `worldState`.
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

  // Evening School Bus + Driver + Ali Kerem
  private readonly busGroup = new THREE.Group();
  private readonly busWheels: THREE.Object3D[] = [];
  private readonly busTargetX = -22.2;
  private readonly busOffscreenX = -46.0;
  private readonly busZ = 28.0;
  private busCurrentX = -46.0;
  private busActive = false;
  private concertStagePos: THREE.Vector3 | null = null;
  private concertIsLive = false;

  private readonly keremModel: CharacterModel;
  private readonly keremTag: THREE.Sprite;
  private readonly keremBubble: THREE.Sprite;
  private readonly keremPos = new THREE.Vector3(-17.8, 0, 27.7);
  private keremPhase = 0;
  private keremLineIdx = 0;

  // Global Enes Batur Schoolyard Easter Egg
  private readonly enesGroup = new THREE.Group();
  private readonly enesModel: CharacterModel;
  private readonly enesRing: THREE.Mesh;
  private readonly enesPos = new THREE.Vector3(-9.5, 0, 4.5);
  private enesActive = false;
  private enesSelfieDone = false;
  private enesAnim = 0;

  // Sinem Abla & Selen Abla (alumni sisters/friends chatting along Atakent / Çarşı walkway)
  private readonly sinemModel: CharacterModel;
  private readonly selenModel: CharacterModel;
  private readonly sinemTag: THREE.Sprite;
  private readonly selenTag: THREE.Sprite;
  private readonly sinemPos = new THREE.Vector3(60.2, 0, 27.6);
  private readonly selenPos = new THREE.Vector3(61.55, 0, 27.6);
  private sinemLineIdx = 0;
  private selenLineIdx = 0;

  constructor(scene: THREE.Scene, private cb: CampusBotsCallbacks = {}) {
    scene.add(this.root);

    // ---------------------------------------------------------------- 1. Göktürk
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

    // ---------------------------------------------------------------- 2. Evening Okul Servisi
    this.buildSchoolBus();
    this.busGroup.position.set(this.busOffscreenX, 0, this.busZ);
    this.busGroup.visible = false;
    this.root.add(this.busGroup);

    // ---------------------------------------------------------------- 3. Ali Kerem
    this.keremModel = new CharacterModel(ALI_KEREM_LOOK);
    this.keremModel.root.position.copy(this.keremPos);
    this.keremModel.root.rotation.y = Math.PI * 0.35;
    this.keremModel.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = false;
    });
    this.root.add(this.keremModel.root);

    this.keremTag = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: nameTagTexture('Ali Kerem', 'Okul Servisi', '#facc15'),
        transparent: true,
        depthTest: false,
      }),
    );
    this.keremTag.scale.set(1.58, 0.42, 1);
    this.keremTag.position.set(0, 1.88, 0);
    this.keremTag.renderOrder = 12;
    this.keremModel.root.add(this.keremTag);

    this.keremBubble = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: speechBubbleTexture('Ali Kerem', 'Serviste en öne ben oturacağım!', '#facc15'),
        transparent: true,
        depthTest: false,
      }),
    );
    this.keremBubble.scale.set(3.2, 0.84, 1);
    this.keremBubble.position.set(0, 2.52, 0);
    this.keremBubble.renderOrder = 18;
    this.keremModel.root.add(this.keremBubble);

    // ---------------------------------------------------------------- 4. Global Enes Batur Yard Event
    this.enesGroup.position.copy(this.enesPos);
    this.enesGroup.visible = false;
    this.enesModel = new CharacterModel(ENES_LOOK);
    this.enesModel.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = false;
    });
    this.enesGroup.add(this.enesModel.root);

    const enesTag = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: nameTagTexture('Enes Batur', 'Sürpriz Etkinlik ★', '#38bdf8'),
        transparent: true,
        depthTest: false,
      }),
    );
    enesTag.scale.set(1.75, 0.44, 1);
    enesTag.position.set(0, 2.08, 0);
    enesTag.renderOrder = 15;
    this.enesGroup.add(enesTag);

    const enesBubble = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: speechBubbleTexture('Enes Batur', 'Selam Hasan Şükran! Bahçede buluşalım! 📸', '#38bdf8'),
        transparent: true,
        depthTest: false,
      }),
    );
    enesBubble.scale.set(3.5, 0.9, 1);
    enesBubble.position.set(0, 2.74, 0);
    enesBubble.renderOrder = 20;
    this.enesGroup.add(enesBubble);

    this.enesRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.55, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.82, side: THREE.DoubleSide }),
    );
    this.enesRing.position.y = 0.06;
    this.enesGroup.add(this.enesRing);
    this.root.add(this.enesGroup);

    // ---------------------------------------------------------------- 5. Sinem Abla & Selen Abla (Mezun Ablalar)
    this.sinemModel = new CharacterModel(LOOKS.sinemAbla);
    this.sinemModel.root.position.copy(this.sinemPos);
    this.sinemModel.root.rotation.y = -Math.PI * 0.35; // angled slightly toward Selen Abla
    this.sinemModel.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = false;
    });
    this.sinemTag = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: nameTagTexture('Sinem Abla', 'Okul Mezunu', '#a78bfa'),
        transparent: true,
        depthTest: false,
      }),
    );
    this.sinemTag.scale.set(1.55, 0.42, 1);
    this.sinemTag.position.set(0, 1.98, 0);
    this.sinemTag.renderOrder = 12;
    this.sinemModel.root.add(this.sinemTag);
    this.root.add(this.sinemModel.root);

    this.selenModel = new CharacterModel(LOOKS.selenAbla);
    this.selenModel.root.position.copy(this.selenPos);
    this.selenModel.root.rotation.y = Math.PI * 0.35; // angled slightly toward Sinem Abla
    this.selenModel.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = false;
    });
    this.selenTag = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: nameTagTexture('Selen Abla', 'Okul Mezunu', '#2dd4bf'),
        transparent: true,
        depthTest: false,
      }),
    );
    this.selenTag.scale.set(1.55, 0.42, 1);
    this.selenTag.position.set(0, 1.98, 0);
    this.selenTag.renderOrder = 12;
    this.selenModel.root.add(this.selenTag);
    this.root.add(this.selenModel.root);
  }

  private buildSchoolBus(): void {
    const bus = this.busGroup;
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#f5b81d', roughness: 0.42, metalness: 0.15 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.65 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#7f1d1d', emissiveIntensity: 0.7 });
    const headlightMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 1.8 });

    const lower = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.76, 2.3), yellowMat);
    lower.position.set(0, 0.76, 0);
    lower.receiveShadow = true;
    bus.add(lower);

    // Real Hollow Walk-In / Sit-In Interior Bus Cabin!
    const interiorFloor = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 0.08, 2.12),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 }),
    );
    interiorFloor.position.set(0, 1.14, 0);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.14, 2.28), whiteMat);
    roofCap.position.set(0, 2.66, 0);
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.48, 2.24), yellowMat);
    rearWall.position.set(-3.13, 1.88, 0);
    const frontDash = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 2.1), darkMat);
    frontDash.position.set(2.75, 1.44, 0);
    const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 14), darkMat);
    steerWheel.position.set(2.42, 1.72, -0.52);
    steerWheel.rotation.y = Math.PI / 2;
    steerWheel.rotation.x = 0.35;
    bus.add(interiorFloor, roofCap, rearWall, frontDash, steerWheel);

    // Side structural window pillars + clear panoramic glass so you see right inside/outside!
    const clearGlassMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.28,
    });
    const pillarGeo = new THREE.BoxGeometry(0.12, 1.46, 0.08);
    for (const px of [-3.0, -1.6, -0.2, 1.2, 2.95]) {
      for (const pz of [-1.09, 1.09]) {
        const pil = new THREE.Mesh(pillarGeo, whiteMat);
        pil.position.set(px, 1.88, pz);
        bus.add(pil);
      }
    }
    const leftGlass = new THREE.Mesh(new THREE.PlaneGeometry(5.85, 1.18), clearGlassMat);
    leftGlass.position.set(-0.05, 1.94, 1.1);
    const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.18), clearGlassMat);
    rightGlass.position.set(-0.78, 1.94, -1.1);
    rightGlass.rotation.y = Math.PI;
    const windShield = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 1.18), clearGlassMat);
    windShield.position.set(3.04, 1.98, 0);
    windShield.rotation.y = Math.PI / 2;
    bus.add(leftGlass, rightGlass, windShield);

    // Boarding steps at open right-front side doorway (x: 1.4..2.4, z: -1.14)
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.32), darkMat);
    step1.position.set(1.9, 0.42, -1.22);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.32), darkMat);
    step2.position.set(1.9, 0.78, -1.04);
    bus.add(step1, step2);

    // 4 Rows of Cushioned School Bus Passenger Seats + Overhead Grab Rails
    const seatCushMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.72 });
    const seatFrameMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.7 });
    const sBaseGeo = new THREE.BoxGeometry(0.44, 0.12, 0.68);
    const sBackGeo = new THREE.BoxGeometry(0.1, 0.62, 0.68);
    for (const sx of [-2.4, -1.35, -0.3, 0.75]) {
      for (const sz of [-0.66, 0.66]) {
        const sb = new THREE.Mesh(sBaseGeo, seatCushMat);
        sb.position.set(sx, 1.42, sz);
        const bk = new THREE.Mesh(sBackGeo, seatCushMat);
        bk.position.set(sx - 0.19, 1.72, sz);
        bus.add(sb, bk);
      }
    }
    // Overhead silver handrails running along the bus aisle
    for (const rz of [-0.32, 0.32]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 4.9, 8), seatFrameMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(-0.3, 2.48, rz);
      bus.add(rail);
    }

    // Headlights (glow nicely in the evening!)
    for (const hz of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.34), headlightMat);
      hl.position.set(3.22, 0.92, hz);
      bus.add(hl);
    }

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
      sideSign.position.set(-0.3, 0.88, s * 1.16);
      if (s < 0) sideSign.rotation.y = Math.PI;
      bus.add(sideSign);
    }
    const frontSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.32),
      new THREE.MeshStandardMaterial({
        map: signTexture(['OKUL TAŞITI'], { w: 380, h: 80, bg: '#111827', fg: '#facc15' }),
      }),
    );
    frontSign.position.set(3.16, 2.55, 0);
    frontSign.rotation.y = Math.PI / 2;
    bus.add(frontSign);

    const stopSign = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.55), redMat);
    stopSign.position.set(-3.22, 1.35, 0);
    bus.add(stopSign);

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14);
    wheelGeo.rotateX(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10);
    hubGeo.rotateX(Math.PI / 2);
    const hubMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3, metalness: 0.7 });
    for (const wx of [-1.95, 1.95]) {
      for (const wz of [-1.06, 1.06]) {
        const wg = new THREE.Group();
        wg.position.set(wx, 0.42, wz);
        wg.add(new THREE.Mesh(wheelGeo, darkMat), new THREE.Mesh(hubGeo, hubMat));
        this.busWheels.push(wg);
        bus.add(wg);
      }
    }
    // Seated School Bus Driver inside the front cab!
    const driver = new CharacterModel({
      skin: '#d9a77f',
      hair: '#374151',
      hairStyle: 'cap',
      capColor: '#1e293b',
      top: '#1e3a8a',
      topStyle: 'jacket',
      shirt: '#f8fafc',
      bottom: '#1f2937',
      shoes: '#111827',
      mustache: '#374151',
      scale: 0.94,
    });
    driver.root.position.set(2.15, 0.92, -0.52);
    driver.root.rotation.y = -Math.PI / 2;
    driver.update(0.016, 0, { sit: true });
    bus.add(driver.root);
  }

  setConcertGatherTarget(stagePos: THREE.Vector3 | null, isLive = false): void {
    this.concertStagePos = stagePos ? stagePos.clone() : null;
    this.concertIsLive = isLive;
  }

  getPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    if (
      this.enesActive &&
      Math.hypot(playerPos.x - this.enesPos.x, playerPos.z - this.enesPos.z) < 3.4 &&
      Math.abs(playerPos.y) < 1.5
    ) {
      return '📸 Enes Batur ile Fotoğraf Çek (+100 Puan)';
    }
    if (
      this.busActive &&
      Math.abs(this.busCurrentX - this.busTargetX) < 1.2 &&
      Math.hypot(playerPos.x - (this.busTargetX + 2.2), playerPos.z - this.busZ) < 3.6 &&
      Math.abs(playerPos.y) < 1.5
    ) {
      return '🚌 Akşam Okul Servisine Bin (Ali Kerem ile)';
    }
    if (Math.hypot(playerPos.x - this.gokturkPos.x, playerPos.z - this.gokturkPos.z) < 2.6 && Math.abs(playerPos.y - this.gokturkPos.y) < 1.4) {
      return 'Göktürk ile konuş';
    }
    if (Math.hypot(playerPos.x - this.keremPos.x, playerPos.z - this.keremPos.z) < 2.9 && Math.abs(playerPos.y - this.keremPos.y) < 1.4) {
      return 'Ali Kerem ile konuş (Okul Servisi)';
    }
    if (Math.hypot(playerPos.x - this.sinemPos.x, playerPos.z - this.sinemPos.z) < 2.6 && Math.abs(playerPos.y) < 1.4) {
      return 'Sinem Abla ile konuş (Mezun)';
    }
    if (Math.hypot(playerPos.x - this.selenPos.x, playerPos.z - this.selenPos.z) < 2.6 && Math.abs(playerPos.y) < 1.4) {
      return 'Selen Abla ile konuş (Mezun)';
    }
    return null;
  }

  tryInteract(playerPos: THREE.Vector3, inVehicle: boolean): CampusBotInteraction | null {
    if (inVehicle) return null;
    if (
      this.enesActive &&
      Math.hypot(playerPos.x - this.enesPos.x, playerPos.z - this.enesPos.z) < 3.4 &&
      Math.abs(playerPos.y) < 1.5
    ) {
      if (!this.enesSelfieDone) {
        this.enesSelfieDone = true;
        return { kind: 'enes_selfie' };
      }
      return { kind: 'chat', speaker: 'Enes Batur', line: 'Harika poz verdik! Okulunuz gerçekten efsane olmuş!' };
    }
    if (
      this.busActive &&
      Math.abs(this.busCurrentX - this.busTargetX) < 1.2 &&
      Math.hypot(playerPos.x - (this.busTargetX + 2.2), playerPos.z - this.busZ) < 3.6 &&
      Math.abs(playerPos.y) < 1.5
    ) {
      return {
        kind: 'board_bus',
        seatPos: new THREE.Vector3(this.busTargetX + 0.6, 0.95, this.busZ),
        yaw: -Math.PI / 2,
      };
    }
    if (Math.hypot(playerPos.x - this.gokturkPos.x, playerPos.z - this.gokturkPos.z) < 2.6 && Math.abs(playerPos.y - this.gokturkPos.y) < 1.4) {
      const line = GOKTURK_LINES[this.gokturkLineIdx++ % GOKTURK_LINES.length];
      return { kind: 'chat', speaker: 'Göktürk', line };
    }
    if (Math.hypot(playerPos.x - this.keremPos.x, playerPos.z - this.keremPos.z) < 2.9 && Math.abs(playerPos.y - this.keremPos.y) < 1.4) {
      const line = ALI_KEREM_LINES[this.keremLineIdx++ % ALI_KEREM_LINES.length];
      return { kind: 'chat', speaker: 'Ali Kerem', line };
    }
    if (Math.hypot(playerPos.x - this.sinemPos.x, playerPos.z - this.sinemPos.z) < 2.6 && Math.abs(playerPos.y) < 1.4) {
      const line = SINEM_LINES[this.sinemLineIdx++ % SINEM_LINES.length];
      return { kind: 'chat', speaker: 'Sinem Abla', line };
    }
    if (Math.hypot(playerPos.x - this.selenPos.x, playerPos.z - this.selenPos.z) < 2.6 && Math.abs(playerPos.y) < 1.4) {
      const line = SELEN_LINES[this.selenLineIdx++ % SELEN_LINES.length];
      return { kind: 'chat', speaker: 'Selen Abla', line };
    }
    return null;
  }

  update(dt: number, playerPos: THREE.Vector3, eveningBusActive: boolean, enesEventActive: boolean): void {
    // 1. Evening School Bus arrival / departure
    if (eveningBusActive && !this.busActive) {
      this.busActive = true;
      this.busCurrentX = this.busOffscreenX;
      this.busGroup.visible = true;
      this.cb.onBusArrived?.();
    } else if (!eveningBusActive && this.busActive) {
      this.busActive = false;
    }

    if (this.busActive) {
      this.busGroup.visible = true;
      const prevX = this.busCurrentX;
      this.busCurrentX += (this.busTargetX - this.busCurrentX) * Math.min(1, dt * 2.2);
      const dxBus = this.busCurrentX - prevX;
      for (const w of this.busWheels) w.rotation.z -= dxBus / 0.42;
      this.busGroup.position.set(this.busCurrentX, 0, this.busZ);
    } else if (this.busGroup.visible) {
      const prevX = this.busCurrentX;
      this.busCurrentX += (this.busOffscreenX - this.busCurrentX) * Math.min(1, dt * 2.0);
      const dxBus = this.busCurrentX - prevX;
      for (const w of this.busWheels) w.rotation.z -= dxBus / 0.42;
      this.busGroup.position.set(this.busCurrentX, 0, this.busZ);
      if (Math.abs(this.busCurrentX - this.busOffscreenX) < 0.8) {
        this.busGroup.visible = false;
      }
    }

    // 2. Global Enes Batur Schoolyard Event
    if (enesEventActive && !this.enesActive) {
      this.enesActive = true;
      this.enesSelfieDone = false;
      this.enesGroup.visible = true;
      this.cb.onEnesEventStart?.();
    } else if (!enesEventActive && this.enesActive) {
      this.enesActive = false;
      this.enesGroup.visible = false;
      this.cb.onEnesEventEnd?.();
    }
    if (this.enesActive) {
      this.enesAnim += dt;
      this.enesModel.root.rotation.y = Math.atan2(playerPos.x - this.enesPos.x, playerPos.z - this.enesPos.z) + Math.PI;
      this.enesModel.update(dt, 0, { wave: true });
      const pulse = 1 + Math.sin(this.enesAnim * 4.0) * 0.1;
      this.enesRing.scale.set(pulse, pulse, 1);
    }

    // 3. Göktürk casual patrol (gathers at Manifest concert stage OR near Enes Batur!)
    const cullDist = 250;
    const animDist = 45;
    const gDist = Math.hypot(playerPos.x - this.gokturkPos.x, playerPos.z - this.gokturkPos.z);
    this.gokturkModel.root.visible = gDist < cullDist;
    this.gokturkTag.visible = gDist < 6.8;

    const target = this.concertStagePos
      ? new THREE.Vector3(this.concertStagePos.x + 2.6, 0, this.concertStagePos.z + 2.4)
      : this.enesActive
        ? new THREE.Vector3(this.enesPos.x + 2.4, 0, this.enesPos.z + 1.6)
        : GOKTURK_WAYPOINTS[this.gokturkWpIdx];

    if (!this.concertStagePos && !this.enesActive && this.gokturkPause > 0) {
      this.gokturkPause -= dt;
      if (gDist < animDist) this.gokturkModel.update(dt, 0, { wave: gDist < 4.5 });
    } else {
      const dx = target.x - this.gokturkPos.x;
      const dz = target.z - this.gokturkPos.z;
      const d = Math.hypot(dx, dz);
      const spd = this.concertStagePos || this.enesActive ? 3.4 : 2.05;
      if (d < 0.35) {
        this.gokturkPos.copy(target);
        if (this.concertStagePos) {
          this.gokturkYaw = Math.atan2(-(this.concertStagePos.x - this.gokturkPos.x), -(this.concertStagePos.z - this.gokturkPos.z));
          if (gDist < animDist) this.gokturkModel.update(dt, 0, this.concertIsLive ? { dance: 0.85 } : { wave: true });
        } else if (this.enesActive) {
          this.gokturkYaw = Math.atan2(-(this.enesPos.x - this.gokturkPos.x), -(this.enesPos.z - this.gokturkPos.z));
          if (gDist < animDist) this.gokturkModel.update(dt, 0, { wave: true });
        } else {
          this.gokturkWpIdx = (this.gokturkWpIdx + 1) % GOKTURK_WAYPOINTS.length;
          this.gokturkPause = 1.6 + Math.random() * 2.4;
        }
      } else {
        const step = Math.min(d, spd * dt);
        this.gokturkPos.x += (dx / d) * step;
        this.gokturkPos.z += (dz / d) * step;
        this.gokturkPos.y += (target.y - this.gokturkPos.y) * Math.min(1, dt * 8);
        this.gokturkYaw = Math.atan2(-dx, -dz);
        if (gDist < animDist) this.gokturkModel.update(dt, spd, {});
      }
      this.gokturkModel.root.position.copy(this.gokturkPos);
      this.gokturkModel.root.rotation.y = this.gokturkYaw;
    }

    // 4. Ali Kerem: sits at the front seat / door when the evening bus is here, or paces eagerly waiting!
    this.keremPhase += dt;
    const kDist = Math.hypot(playerPos.x - this.keremPos.x, playerPos.z - this.keremPos.z);
    this.keremModel.root.visible = kDist < cullDist;
    this.keremTag.visible = kDist < 7.2;
    this.keremBubble.visible = kDist < 16;

    if (this.busActive && Math.abs(this.busCurrentX - this.busTargetX) < 1.5) {
      // Inside/at the front seat of the evening school bus!
      this.keremPos.set(this.busCurrentX + 2.25, 0.85, this.busZ + 0.55);
      this.keremModel.root.position.copy(this.keremPos);
      this.keremModel.root.rotation.y = -Math.PI / 2;
      if (kDist < animDist) this.keremModel.update(dt, 0, { sit: true, wave: kDist < 6.0 });
    } else {
      const paceOffset = Math.sin(this.keremPhase * 1.4) * 0.9;
      this.keremPos.set(-17.8 + paceOffset, 0, 27.7);
      this.keremModel.root.position.copy(this.keremPos);
      const paceDir = Math.cos(this.keremPhase * 1.4);
      this.keremModel.root.rotation.y = paceDir >= 0 ? -Math.PI * 0.45 : Math.PI * 0.45;
      if (kDist < animDist) {
        this.keremModel.update(dt, Math.abs(paceDir) * 1.15, { wave: kDist < 6.0 });
      }
    }

    // 5. Sinem Abla & Selen Abla chatting on the Atakent / Çarşı walkway
    const sinemDist = Math.hypot(playerPos.x - this.sinemPos.x, playerPos.z - this.sinemPos.z);
    const selenDist = Math.hypot(playerPos.x - this.selenPos.x, playerPos.z - this.selenPos.z);
    this.sinemModel.root.visible = sinemDist < cullDist;
    this.selenModel.root.visible = selenDist < cullDist;
    this.sinemTag.visible = sinemDist < 6.8;
    this.selenTag.visible = selenDist < 6.8;
    if (sinemDist < animDist) this.sinemModel.update(dt, 0, { wave: sinemDist < 4.8 });
    if (selenDist < animDist) this.selenModel.update(dt, 0, { wave: selenDist < 4.8 });
  }

  /** Gentle non-lethal push-out when walking into Göktürk, Ali Kerem, Sinem Abla, or Selen Abla. */
  separatePlayerFromBots(playerPos: THREE.Vector3): void {
    const spots = [this.gokturkPos, this.keremPos, this.sinemPos, this.selenPos];
    const minR = 0.68;
    for (const p of spots) {
      if (Math.abs(playerPos.y - p.y) > 1.2) continue;
      const dx = playerPos.x - p.x;
      const dz = playerPos.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < minR) {
        const push = minR - d;
        playerPos.x += (dx / d) * push;
        playerPos.z += (dz / d) * push;
      }
    }
  }

  /** Proximity lookup for Gemini AI NPC chat (within maxDist units). */
  getNearestChatNpc(
    playerPos: THREE.Vector3,
    maxDist = 3.6,
  ): { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3; canBoardBus?: boolean } | null {
    const candidates: Array<{ id: string; name: string; color: string; pos: THREE.Vector3; canBoardBus?: boolean }> = [
      { id: 'gokturk', name: 'Göktürk', color: '#2dd4bf', pos: this.gokturkPos },
      {
        id: 'ali_kerem',
        name: 'Ali Kerem',
        color: '#facc15',
        pos: this.keremPos,
        canBoardBus: this.busActive && Math.abs(this.busCurrentX - this.busTargetX) < 1.5,
      },
      { id: 'sinem_abla', name: 'Sinem Abla', color: '#a78bfa', pos: this.sinemPos },
      { id: 'selen_abla', name: 'Selen Abla', color: '#2dd4bf', pos: this.selenPos },
    ];
    if (this.enesActive) {
      candidates.push({ id: 'enes_batur', name: 'Enes Batur', color: '#38bdf8', pos: this.enesPos });
    }
    let best: { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3; canBoardBus?: boolean } | null = null;
    for (const c of candidates) {
      if (Math.abs(playerPos.y - c.pos.y) > 1.6) continue;
      const d = Math.hypot(playerPos.x - c.pos.x, playerPos.z - c.pos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = { id: c.id, name: c.name, color: c.color, dist: d, getPos: () => c.pos, canBoardBus: c.canBoardBus };
      }
    }
    return best;
  }

  getBusBoardSeat(): { seatPos: THREE.Vector3; yaw: number } {
    return {
      seatPos: new THREE.Vector3(this.busTargetX + 0.6, 0.95, this.busZ),
      yaw: -Math.PI / 2,
    };
  }
}
