import * as THREE from 'three';
import { CharacterModel, type CharacterLook } from './Character';
import { nameTagTexture, roundRect, signTexture } from '../world/textures';
import { TEACHERS, type ScheduleSnapshot, type TeacherId } from '../systems/SchoolSchedule';

type RecessGroup = 'basketball' | 'yard' | 'kantin';

interface StudentEntry {
  name: string;
  seatPos: THREE.Vector3;
  pos: THREE.Vector3;
  heading: number;
  model: CharacterModel;
  tag: THREE.Sprite;
  classLine: string;
  recessLine: string;
  recessGroup: RecessGroup;
  recessHome: THREE.Vector3;
  recessTarget: THREE.Vector3;
  roamTimer: number;
  exitDelay: number;
  path: THREE.Vector3[];
  pathIdx: number;
  seated: boolean;
}

interface StudentSpec {
  name: string;
  col: 0 | 1 | 2; // 0 = Cam Kenarı (Sol), 1 = Orta Sıra, 2 = Duvar Kenarı (Sağ)
  row: 0 | 1 | 2 | 3 | 4; // 0 = en ön, 4 = en arka
  side: 'left' | 'right' | 'center';
  look: CharacterLook;
  line: string;
  recessLine: string;
  recessGroup: RecessGroup;
  tagColor: string;
}

const COL_X = [0.0, 4.2, 8.2] as const;
const ROW_Z = [-27.4, -26.3, -25.2, -24.1, -23.0] as const;
const ZEMIN_Y = 0.6;
const FLOOR_Y = 4.0; // Kat 1 — 6. Sınıflar Katı
const TEACHERS_Y = 7.4; // Kat 2 — 7. Sınıflar Katı & Öğretmenler Odası

// Multi-floor waypoints (Kat 1 6-G <-> Right Stairwell <-> Zemin Kat Kantin/Yard <-> Kat 2 Öğretmenler Odası)
const DOOR_IN = new THREE.Vector3(8.3, FLOOR_Y, -22.2);
const CORRIDOR_G6 = new THREE.Vector3(8.3, FLOOR_Y, -20.4);
const STAIR_R_1_TOP = new THREE.Vector3(-3.4, FLOOR_Y, -28.6);
const STAIR_R_0_BOT = new THREE.Vector3(-3.4, ZEMIN_Y, -22.4);
const STAIR_R_2_TOP = new THREE.Vector3(-3.4, TEACHERS_Y, -28.6);
const STAIR_R_1_BOT = new THREE.Vector3(-3.4, FLOOR_Y, -22.4);
const STAIR_L_0_BOT = new THREE.Vector3(-16.6, ZEMIN_Y, -22.4);
const STAIR_L_1_TOP = new THREE.Vector3(-16.6, FLOOR_Y, -28.6);
const CORRIDOR_MAIN = new THREE.Vector3(-10.0, ZEMIN_Y, -20.4);
const ENTRANCE_OUT = new THREE.Vector3(-10.0, 0, -11.5);
const KANTIN_DOOR = new THREE.Vector3(-10.0, ZEMIN_Y, -23.2);
const BILISIM_CORR = new THREE.Vector3(-26.7, ZEMIN_Y, -20.4);
const BILISIM_DOOR = new THREE.Vector3(-26.7, ZEMIN_Y, -22.2);
const TR_CORRIDOR = new THREE.Vector3(10.4, TEACHERS_Y, -20.4);
const TR_DOOR_IN = new THREE.Vector3(10.4, TEACHERS_Y, -22.2);

interface TeacherEntry {
  id: TeacherId;
  model: CharacterModel;
  tag: THREE.Sprite;
  pos: THREE.Vector3;
  heading: number;
  loungeSeat: THREE.Vector3;
  loungeHeading: number;
  path: THREE.Vector3[];
  pathIdx: number;
  mode: 'lounge' | 'stroll' | 'to_class' | 'in_class' | 'to_lounge';
  roamTimer: number;
}

interface LabStudentEntry {
  name: string;
  pos: THREE.Vector3;
  model: CharacterModel;
  tag: THREE.Sprite;
  line: string;
}

const TEACHER_IDS: TeacherId[] = [
  'mihrican',
  'semiha',
  'derya',
  'yasemin_d',
  'yesim',
  'fatma',
  'ebruhan',
  'yasemin_t',
  'ergun',
  'kemal',
  'muharrem',
  'cagla',
];

// 12 neat seats around the Kat 2 Öğretmenler Odası conference table (x: 10..18, z: -26.5..-24.5)
const TEACHER_LOUNGE_SEATS: { pos: THREE.Vector3; heading: number }[] = [
  { pos: new THREE.Vector3(10.6, TEACHERS_Y, -27.2), heading: Math.PI },
  { pos: new THREE.Vector3(12.2, TEACHERS_Y, -27.2), heading: Math.PI },
  { pos: new THREE.Vector3(13.8, TEACHERS_Y, -27.2), heading: Math.PI },
  { pos: new THREE.Vector3(15.4, TEACHERS_Y, -27.2), heading: Math.PI },
  { pos: new THREE.Vector3(17.0, TEACHERS_Y, -27.2), heading: Math.PI },
  { pos: new THREE.Vector3(10.6, TEACHERS_Y, -23.8), heading: 0 },
  { pos: new THREE.Vector3(12.2, TEACHERS_Y, -23.8), heading: 0 },
  { pos: new THREE.Vector3(13.8, TEACHERS_Y, -23.8), heading: 0 },
  { pos: new THREE.Vector3(15.4, TEACHERS_Y, -23.8), heading: 0 },
  { pos: new THREE.Vector3(17.0, TEACHERS_Y, -23.8), heading: 0 },
  { pos: new THREE.Vector3(18.6, TEACHERS_Y, -25.5), heading: Math.PI / 2 },
  { pos: new THREE.Vector3(9.4, TEACHERS_Y, -25.5), heading: -Math.PI / 2 },
];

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

const STUDENTS: StudentSpec[] = [
  // ---- CAM KENARI (SOL, col 0)
  { name: 'Emir', col: 0, row: 0, side: 'left', look: boy('#2b6cb0', '#241914', '#263042', '#f5c542'), tagColor: '#60a5fa', line: 'Ömer, hoca tahtaya yazdı, hemen deftere geçelim!', recessLine: 'Basketbol sahasında 3’e 3 maç yapıyoruz, gelsene!', recessGroup: 'basketball' },
  { name: 'Ömer', col: 0, row: 0, side: 'right', look: boy('#2f855a', '#1b1715'), tagColor: '#34d399', line: 'En önde oturunca dersten kaçış yok Emir!', recessLine: 'Emir pas ver! Bu turnikeyi kaçırmam!', recessGroup: 'basketball' },
  { name: 'Zümra', col: 0, row: 1, side: 'left', look: girl('#f2846b', '#e5c678', '#3b4d70', { scale: 0.76 }), tagColor: '#ff8f5c', line: 'Teneffüs zili çalsa da kantinde veya markette bir şeyler yesem!', recessLine: 'Yağmur gel kantine bakalım, çıkınca da sıcak noodle yeriz!', recessGroup: 'kantin' },
  { name: 'Yağmur', col: 0, row: 1, side: 'right', look: girl('#38a169', '#4a2e1e'), tagColor: '#4ade80', line: 'Zümra bütün ders yemek sayıklıyorsun, az kaldı zil çalacak!', recessLine: 'Teneffüste kantin sırası hep uzun ama tost çok güzel!', recessGroup: 'kantin' },
  { name: 'Doğa', col: 0, row: 2, side: 'left', look: girl('#d69e2e', '#523420'), tagColor: '#fbbf24', line: 'Cam kenarından bahçe çok net görünüyor, Müdür dolaşıyor!', recessLine: 'Bahçede hava çok güzel, güneşli Etimesgut sabahı!', recessGroup: 'yard' },
  { name: 'Zeynep', col: 0, row: 2, side: 'right', look: girl('#805ad5', '#2a1b14'), tagColor: '#a78bfa', line: 'Doğa sessiz ol, hoca bizi tahtaya kaldıracak!', recessLine: 'Zil çalmadan biraz yürüyüş yapalım Doğa!', recessGroup: 'yard' },
  { name: 'Sefa', col: 0, row: 3, side: 'right', look: boy('#c62f2f', '#3b2414', '#2e4a7a', '#ffffff'), tagColor: '#57d38c', line: 'Hoş geldin Yiğit! Yanındaki yerini boş tuttum, yoklamada varsın!', recessLine: 'Yiğit teneffüsteyiz! Müdür Mehmet Sait’e yakalanmadan bahçede turlayalım!', recessGroup: 'yard' },
  { name: 'İrem', col: 0, row: 4, side: 'left', look: girl('#dd6b8b', '#3a2216'), tagColor: '#f472b6', line: 'Arka cam sırası en iyisi, tahtayı da rahat görüyoruz.', recessLine: 'Beril gel bahçede sohbet edelim, 10 dakika çabuk bitiyor!', recessGroup: 'yard' },
  { name: 'Beril', col: 0, row: 4, side: 'right', look: girl('#319795', '#5b3922'), tagColor: '#2dd4bf', line: 'İrem silgini uzatsana, soruyu yanlış yazmışım!', recessLine: 'Bir sonraki derse defterler hazır, şimdi oyun vakti!', recessGroup: 'yard' },

  // ---- ORTA SIRA (col 1)
  { name: 'Eymen', col: 1, row: 0, side: 'left', look: boy('#3182ce', '#1d1916', '#252c38', '#ffffff'), tagColor: '#38bdf8', line: 'Atakan bu konuyu kaptım galiba, çok iyi gidiyor!', recessLine: 'Basket sahasında takım kurduk, koş Yiğit!', recessGroup: 'basketball' },
  { name: 'Atakan', col: 1, row: 0, side: 'right', look: boy('#c05621', '#2e1f16'), tagColor: '#fb923c', line: 'Helal Eymen, ben de notları tamamladım!', recessLine: 'Eymen şut atıyorum, ribaund sende!', recessGroup: 'basketball' },
  { name: 'Deniz', col: 1, row: 1, side: 'left', look: boy('#4c51bf', '#3b281c'), tagColor: '#818cf8', line: 'Muhammet Ömer, teneffüste okul kantininden tost alalım mı?', recessLine: 'Koridordan hemen kantine girdik, sıcak tost kokusu geliyor!', recessGroup: 'kantin' },
  { name: 'Muhammet Ömer', col: 1, row: 1, side: 'right', look: boy('#2c7a7b', '#1b1815', '#2a303c', '#f5c542'), tagColor: '#2dd4bf', line: 'Olur Deniz, koridorun sonundan hemen kantine geçeriz!', recessLine: 'Ayran + kaşarlı tost ikilisi efsane Deniz!', recessGroup: 'kantin' },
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
      glasses: false,
      scale: 0.8,
    },
    tagColor: '#f472b6',
    line: 'Betül notları düzenli tutalım, sınavda hepsi lazım olacak!',
    recessLine: 'Betül biraz temiz hava alalım, bahçe çok canlı!',
    recessGroup: 'yard',
  },
  { name: 'Betül', col: 1, row: 2, side: 'right', look: girl('#6a4c9c', '#5a3220', '#2b2b3a', { topStyle: 'jacket', shirt: '#ffffff' }), tagColor: '#c084fc', line: 'Aynen Lena, hepsini yazdım; ders bitince tekrar bakarız!', recessLine: 'Lena ders çok iyiydi, teneffüste biraz dinlenelim!', recessGroup: 'yard' },
  { name: 'Beren', col: 1, row: 3, side: 'left', look: girl('#e53e6d', '#482a1c'), tagColor: '#fb7185', line: 'Esila tahtadaki soruyu çözebildin mi?', recessLine: 'Esila seksek oynayalım mı, bahçede çizgiler boş!', recessGroup: 'yard' },
  { name: 'Esila', col: 1, row: 3, side: 'right', look: girl('#5a67d8', '#241a15'), tagColor: '#818cf8', line: 'Evet Beren, cevabı buldum bile!', recessLine: 'Olur Beren, zil çalmadan iki tur atalım!', recessGroup: 'yard' },
  { name: 'Alperen', col: 1, row: 4, side: 'center', look: boy('#38a169', '#201a16', '#262b36', '#e2e8f0'), tagColor: '#4ade80', line: 'Arka sırada tek başına oturmak gibisi yok, kafa rahat!', recessLine: 'Bahçede gezip arkadaşları izlemek en keyiflisi.', recessGroup: 'yard' },

  // ---- DUVAR KENARI (SAĞ / KAPI TARAFI, col 2)
  { name: 'Yiğithan', col: 2, row: 0, side: 'center', look: boy('#d97706', '#211914', '#262f40', '#ffffff'), tagColor: '#fbbf24', line: 'Kapı tarafı ön sıra bende, koridordan geçeni anında görürüm!', recessLine: 'Basket sahasında kimse beni tutamaz!', recessGroup: 'basketball' },
  { name: 'Miraç', col: 2, row: 1, side: 'left', look: boy('#2563eb', '#1a1715'), tagColor: '#60a5fa', line: 'Ertuğrul, teneffüste bahçede basketbol maçı var unutma!', recessLine: 'Ertuğrul top bende, potaya koş!', recessGroup: 'basketball' },
  { name: 'Ertuğrul', col: 2, row: 1, side: 'right', look: boy('#b91c1c', '#2c1e16', '#252b36', '#f5c542'), tagColor: '#f87171', line: 'Hazırım Miraç, ilk üçlüğü ben atacağım!', recessLine: 'Üçlük geliyor Miraç, izle!', recessGroup: 'basketball' },
  { name: 'Aysima', col: 2, row: 2, side: 'left', look: girl('#ec4899', '#3d2418'), tagColor: '#f472b6', line: 'Miray, kalemim bitti Aktaş Kırtasiye’ye uğramam lazım.', recessLine: 'Miray bahçede biraz dolaşalım, rüzgâr çok tatlı!', recessGroup: 'yard' },
  { name: 'Miray', col: 2, row: 2, side: 'right', look: girl('#0d9488', '#231814'), tagColor: '#2dd4bf', line: 'Bende yedek kalem var Aysima, alabilirsin!', recessLine: 'Teneffüs zili çalınca herkes bahçeye döküldü!', recessGroup: 'yard' },
  { name: 'İhsan', col: 2, row: 3, side: 'left', look: boy('#24587a', '#1e1b18', '#2b303a', '#f5c542'), tagColor: '#60a5fa', line: 'Çınar, arkada Nisa yine Enes Batur hayalleri kuruyor!', recessLine: 'Çınar hadi bahçede ebelemece oynayalım!', recessGroup: 'yard' },
  { name: 'Çınar', col: 2, row: 3, side: 'right', look: boy('#475569', '#2b1e16', '#1f2937', '#38bdf8'), tagColor: '#38bdf8', line: 'Bırak İhsan, Enes Batur tişörtüyle çok mutlu görünüyor!', recessLine: 'Koşma İhsan, Bülent Hoca koridorda!', recessGroup: 'yard' },
  { name: 'Nisa', col: 2, row: 4, side: 'center', look: girl('#1b1d24', '#141418', '#272a33', { scale: 0.88 }), tagColor: '#e11d48', line: 'İhsan, Çınar beni duydunuz! Çıkışta Kardeş Payı Market önüne gidiyoruz!', recessLine: 'Kantin tarafında biraz takılalım, belki Enes Batur yine geçer!', recessGroup: 'kantin' },
];

/**
 * Manages the full 6-G roster (26 classmates), the active gender-accurate teacher for the
 * current period, and the bell-driven recess behaviour (students leave class, play/stroll
 * across the basketball court, yard & corridor/kantin, then return to their desks).
 */
export class Classroom6G {
  readonly root = new THREE.Group();
  readonly teacherSpot: THREE.Vector3;

  private students: StudentEntry[] = [];
  private labStudents: LabStudentEntry[] = [];
  private teachers = new Map<TeacherId, TeacherEntry>();
  private activeSnap: ScheduleSnapshot | null = null;
  private teacherLineIdx = 0;
  private initializedTeachers = false;

  private speechBubble: THREE.Sprite;
  private bubbleTimer = 0;
  private isRecess = false;

  constructor(
    scene: THREE.Scene,
    teacherSpot: THREE.Vector3,
    kemalLabPos: THREE.Vector3,
    bilisimStudents: THREE.Vector3[],
  ) {
    this.teacherSpot = teacherSpot.clone();

    // Assign neat spaced recess hangout spots for each group
    const groupCounts: Record<RecessGroup, number> = { basketball: 0, yard: 0, kantin: 0 };

    for (const s of STUDENTS) {
      const dx = s.side === 'left' ? -0.28 : s.side === 'right' ? 0.28 : 0;
      const seatPos = new THREE.Vector3(COL_X[s.col] + dx, FLOOR_Y, ROW_Z[s.row] + 0.52);

      const model = new CharacterModel(s.look);
      model.root.position.copy(seatPos);
      model.root.rotation.y = 0;
      model.update(0.016, 0, { sit: true });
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
      tag.scale.set(0.96, 0.24, 1);
      tag.position.set(0, 1.54, 0);
      tag.visible = false;
      model.root.add(tag);

      const gIdx = groupCounts[s.recessGroup]++;
      const recessHome = this.computeRecessHome(s.recessGroup, gIdx);

      this.root.add(model.root);
      this.students.push({
        name: s.name,
        seatPos,
        pos: seatPos.clone(),
        heading: 0,
        model,
        tag,
        classLine: s.line,
        recessLine: s.recessLine,
        recessGroup: s.recessGroup,
        recessHome,
        recessTarget: recessHome.clone(),
        roamTimer: 1.5 + (gIdx % 5) * 0.9,
        exitDelay: 0,
        path: [],
        pathIdx: 0,
        seated: true,
      });
    }

    // Yiğit (player) desk nameplate
    const yigitTag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.14),
      new THREE.MeshStandardMaterial({
        map: signTexture(['YİĞİT (SEN)'], { w: 256, h: 80, bg: '#16326b', fg: '#ffd166' }),
      }),
    );
    yigitTag.rotation.x = -Math.PI / 2;
    yigitTag.position.set(COL_X[0] - 0.28, FLOOR_Y + 0.775, ROW_Z[3]);
    this.root.add(yigitTag);

    this.speechBubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.speechBubble.scale.set(2.45, 0.68, 1);
    this.speechBubble.visible = false;
    this.root.add(this.speechBubble);

    // Spawn all 12 gender-accurate teachers (including single Çağla Yıldırım on Kat 2 & Kemal Hoca in Bilişim Lab!)
    TEACHER_IDS.forEach((id, idx) => {
      const def = TEACHERS[id];
      const isKemal = id === 'kemal';
      const seatPos = isKemal ? kemalLabPos.clone() : TEACHER_LOUNGE_SEATS[idx % TEACHER_LOUNGE_SEATS.length].pos.clone();
      const seatHeading = isKemal ? Math.PI : TEACHER_LOUNGE_SEATS[idx % TEACHER_LOUNGE_SEATS.length].heading;
      const model = new CharacterModel(def.look);
      model.root.position.copy(seatPos);
      model.root.rotation.y = seatHeading;
      model.update(0.016, 0, { sit: true });
      model.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = false;
          m.receiveShadow = true;
        }
      });

      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nameTagTexture(def.name, def.subjectLabel, def.accent),
          transparent: true,
          depthTest: false,
        }),
      );
      tag.scale.set(1.55, 0.36, 1);
      tag.position.set(0, 2.05, 0);
      tag.visible = false;
      model.root.add(tag);
      this.root.add(model.root);

      this.teachers.set(id, {
        id,
        model,
        tag,
        pos: seatPos.clone(),
        heading: seatHeading,
        loungeSeat: seatPos.clone(),
        loungeHeading: seatHeading,
        path: [],
        pathIdx: 0,
        mode: 'lounge',
        roamTimer: 8 + idx * 3.5,
      });
    });

    // Spawn 3 students beside Kemal Hoca's desk in Bilişim Teknolojileri Sınıfı
    const labSpecs: { name: string; look: CharacterLook; line: string }[] = [
      {
        name: 'Arda',
        look: boy('#0284c7', '#1f1916', '#242b38', '#38bdf8'),
        line: 'Kemal Hoca ile yeni bilgisayarda blok kodlama yapıyoruz, köşedeki 20 bilgisayar çok hızlı!',
      },
      {
        name: 'Ece',
        look: girl('#ec4899', '#3d2418'),
        line: 'Ortadaki 5 eski bilgisayar hâlâ çalışıyor ama yeni monitörlerde algoritma yazmak harika!',
      },
      {
        name: 'Kerem',
        look: boy('#16a34a', '#2b1e16', '#1f2937'),
        line: '5. sınıfları soruyorsan okulun hemen karşısındaki daha küçük ayrı binadalar!',
      },
    ];
    bilisimStudents.forEach((p, idx) => {
      const sp = labSpecs[idx % labSpecs.length];
      const model = new CharacterModel(sp.look);
      model.root.position.copy(p);
      model.root.rotation.y = Math.PI * 0.25 * (idx - 1);
      model.update(0.016, 0, {});
      model.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = false;
          m.receiveShadow = true;
        }
      });
      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nameTagTexture(sp.name, 'Bilişim Teknolojileri', '#38bdf8'),
          transparent: true,
          depthTest: false,
        }),
      );
      tag.scale.set(1.25, 0.28, 1);
      tag.position.set(0, 1.85, 0);
      tag.visible = false;
      model.root.add(tag);
      this.root.add(model.root);
      this.labStudents.push({ name: sp.name, pos: p.clone(), model, tag, line: sp.line });
    });

    scene.add(this.root);
  }

  private computeRecessHome(group: RecessGroup, idx: number): THREE.Vector3 {
    if (group === 'basketball') {
      const a = (idx / 7) * Math.PI * 2;
      return new THREE.Vector3(-33 + Math.cos(a) * 4.8, 0, 11 + Math.sin(a) * 5.6);
    }
    if (group === 'kantin') {
      // Spread cleanly INSIDE the new central Zemin Kat Kantin (facing main entrance)
      const spots: [number, number][] = [
        [-12.2, -25.4],
        [-10.8, -24.6],
        [-9.2, -24.6],
        [-7.8, -25.4],
        [-10.0, -23.6],
      ];
      const [kx, kz] = spots[idx % spots.length];
      return new THREE.Vector3(kx, ZEMIN_Y, kz);
    }
    // Yard friend circles (well spaced, clear of entrance steps and Atatürk bust)
    const cluster = idx % 3;
    const sub = Math.floor(idx / 3);
    const centers = [
      [-5, 5],
      [8, 9],
      [-15, 15],
    ];
    const [cx, cz] = centers[cluster];
    const a = (sub / 5) * Math.PI * 2;
    return new THREE.Vector3(cx + Math.cos(a) * 3.0, 0, cz + Math.sin(a) * 2.8);
  }

  /** Called whenever the active course or lesson/recess phase changes. */
  applySchedule(snap: ScheduleSnapshot): void {
    const recessChanged = snap.isRecess !== this.isRecess;
    this.activeSnap = snap;
    this.isRecess = snap.isRecess;

    // 1) Coordinate all 11 teachers between Öğretmenler Odası and 6-G classroom!
    const nextTeacherId = snap.teacher.id;
    const nextTeacher = this.teachers.get(nextTeacherId);

    if (!this.initializedTeachers) {
      this.initializedTeachers = true;
      if (nextTeacher && !snap.isRecess) {
        nextTeacher.pos.copy(this.teacherSpot);
        nextTeacher.heading = Math.PI;
        nextTeacher.model.root.position.copy(this.teacherSpot);
        nextTeacher.model.root.rotation.y = Math.PI;
        nextTeacher.mode = 'in_class';
        nextTeacher.path = [];
        nextTeacher.pathIdx = 0;
        this.updateTeacherTag(nextTeacher, snap.course.name);
      }
    } else {
      // Send any teacher who shouldn't be in 6-G back to Kat 2 Öğretmenler Odası (or Bilişim Lab for Kemal Hoca)
      for (const t of this.teachers.values()) {
        const shouldTeach = !snap.isRecess && t.id === nextTeacherId;
        if (!shouldTeach && (t.mode === 'in_class' || t.mode === 'to_class')) {
          t.mode = 'to_lounge';
          if (t.id === 'kemal') {
            t.path = [DOOR_IN, CORRIDOR_G6, STAIR_L_1_TOP, STAIR_L_0_BOT, BILISIM_CORR, BILISIM_DOOR, t.loungeSeat];
          } else {
            t.path = [DOOR_IN, CORRIDOR_G6, STAIR_R_1_BOT, STAIR_R_2_TOP, TR_CORRIDOR, TR_DOOR_IN, t.loungeSeat];
          }
          t.pathIdx = 0;
          this.updateTeacherTag(t, TEACHERS[t.id].subjectLabel);
        }
      }
      // Dispatch active period's teacher to Kat 1 6-G!
      if (nextTeacher && !snap.isRecess) {
        this.updateTeacherTag(nextTeacher, snap.course.name);
        if (nextTeacher.mode !== 'in_class' && nextTeacher.mode !== 'to_class') {
          nextTeacher.mode = 'to_class';
          if (nextTeacher.id === 'kemal') {
            nextTeacher.path = [BILISIM_DOOR, BILISIM_CORR, STAIR_L_0_BOT, STAIR_L_1_TOP, CORRIDOR_G6, DOOR_IN, this.teacherSpot];
          } else {
            nextTeacher.path = [TR_DOOR_IN, TR_CORRIDOR, STAIR_R_2_TOP, STAIR_R_1_BOT, CORRIDOR_G6, DOOR_IN, this.teacherSpot];
          }
          nextTeacher.pathIdx = 0;
        }
      }
    }

    // 2) Dispatch 6-G students (Kat 1 <-> Right Stairwell <-> Zemin Kat Kantin / Yard)
    if (recessChanged) {
      this.students.forEach((s, idx) => {
        const laneZ = -20.8 + (idx % 4) * 0.35;
        const corrG6 = new THREE.Vector3(CORRIDOR_G6.x + ((idx % 3) - 1) * 0.35, FLOOR_Y, laneZ);
        const stairTop = new THREE.Vector3(STAIR_R_1_TOP.x + ((idx % 3) - 1) * 0.4, FLOOR_Y, STAIR_R_1_TOP.z);
        const stairBot = new THREE.Vector3(STAIR_R_0_BOT.x + ((idx % 3) - 1) * 0.4, ZEMIN_Y, STAIR_R_0_BOT.z);
        const corrMain = new THREE.Vector3(CORRIDOR_MAIN.x + ((idx % 3) - 1) * 0.8, ZEMIN_Y, laneZ);
        const entOut = new THREE.Vector3(ENTRANCE_OUT.x + ((idx % 5) - 2) * 0.9, 0, ENTRANCE_OUT.z);

        s.exitDelay = (idx % 8) * 0.22;
        if (snap.isRecess) {
          s.seated = false;
          s.recessTarget.copy(s.recessHome);
          if (s.recessGroup === 'kantin') {
            s.path = s.pos.y > 2.2
              ? [DOOR_IN, corrG6, stairTop, stairBot, KANTIN_DOOR, s.recessHome]
              : [KANTIN_DOOR, s.recessHome];
          } else if (s.pos.y < 0.3) {
            s.path = [s.recessHome];
          } else {
            s.path = [DOOR_IN, corrG6, stairTop, stairBot, corrMain, entOut, s.recessHome];
          }
          s.pathIdx = 0;
        } else {
          if (s.pos.y > 2.2 && s.pos.z < -22.0) {
            s.path = [s.seatPos];
          } else if (s.pos.y > 0.3 && s.pos.z < -16.0) {
            s.path = [stairBot, stairTop, corrG6, DOOR_IN, s.seatPos];
          } else {
            s.path = [entOut, corrMain, stairBot, stairTop, corrG6, DOOR_IN, s.seatPos];
          }
          s.pathIdx = 0;
        }
      });
    }
  }

  /** Live world position of a named 6-G student (tracks both desk & recess positions). */
  getStudentPos(name: string): THREE.Vector3 | null {
    const found = this.students.find((s) => s.name === name);
    return found ? found.pos : null;
  }

  get inRecess(): boolean {
    return this.isRecess;
  }

  private nearestStudent(playerPos: THREE.Vector3): StudentEntry | null {
    let best: StudentEntry | null = null;
    let bestD = 2.2;
    for (const s of this.students) {
      const d = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      if (d < bestD && Math.abs(playerPos.y - s.pos.y) < 1.3) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  private updateTeacherTag(t: TeacherEntry, roleText: string): void {
    const def = TEACHERS[t.id];
    const mat = t.tag.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = nameTagTexture(def.name, roleText, def.accent);
    mat.needsUpdate = true;
  }

  private nearestTeacher(playerPos: THREE.Vector3): TeacherEntry | null {
    let best: TeacherEntry | null = null;
    let bestD = 3.1;
    for (const t of this.teachers.values()) {
      const d = Math.hypot(playerPos.x - t.pos.x, playerPos.z - t.pos.z);
      if (d < bestD && Math.abs(playerPos.y - t.pos.y) < 1.3) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  private nearestLabStudent(playerPos: THREE.Vector3): LabStudentEntry | null {
    let best: LabStudentEntry | null = null;
    let bestD = 2.4;
    for (const s of this.labStudents) {
      const d = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      if (d < bestD && Math.abs(playerPos.y - s.pos.y) < 1.3) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  getPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    const t = this.nearestTeacher(playerPos);
    if (t) {
      const def = TEACHERS[t.id];
      if (t.mode === 'in_class' && this.activeSnap && t.id === this.activeSnap.teacher.id) {
        return `${def.name} (${this.activeSnap.course.name} — Dersi Dinle)`;
      }
      const loc =
        t.id === 'kemal' && t.mode === 'lounge'
          ? 'Bilişim Teknolojileri Sınıfı'
          : t.mode === 'lounge'
            ? 'Öğretmenler Odası'
            : 'Okul Koridoru';
      return `${def.name} ile konuş (${loc})`;
    }
    const ls = this.nearestLabStudent(playerPos);
    if (ls) return `${ls.name} ile konuş (Bilişim Teknolojileri)`;
    const s = this.nearestStudent(playerPos);
    return s ? `${s.name} ile konuş` : null;
  }

  tryInteract(playerPos: THREE.Vector3, inVehicle: boolean): { speaker: string; line: string; isTeacher: boolean } | null {
    if (inVehicle) return null;

    const t = this.nearestTeacher(playerPos);
    if (t) {
      const def = TEACHERS[t.id];
      if (t.mode === 'in_class' && this.activeSnap && t.id === this.activeSnap.teacher.id) {
        const { course } = this.activeSnap;
        const line = course.teacherLines[this.teacherLineIdx % course.teacherLines.length];
        this.teacherLineIdx += 1;
        this.showBubble(def.name, line, def.accent, new THREE.Vector3(t.pos.x, t.pos.y + 2.35, t.pos.z));
        return { speaker: `${def.name} (${course.name})`, line, isTeacher: true };
      }
      const line =
        t.id === 'kemal' && t.mode === 'lounge'
          ? 'Bilişim Teknolojileri Sınıfına hoş geldin! Ortada 5 eski, köşelerde 20 yeni bilgisayarımız var.'
          : t.id === 'cagla'
            ? 'Merhaba! Ben Çağla Yıldırım. 5. sınıfları soruyorsan okulun karşısındaki daha küçük ayrı binadalar!'
            : t.mode === 'to_class'
              ? 'Ders zili çaldı çocuklar, 1. kattaki 6-G sınıfına geçiyorum!'
              : t.mode === 'to_lounge'
                ? 'Güzel bir dersti, şimdi 2. kattaki Öğretmenler Odası’nda kısa bir mola!'
                : t.mode === 'stroll'
                  ? `Koridorda biraz dolaşıyorum! 5. sınıflar okulun karşısındaki ayrı küçük binada, 6-7-8. sınıflar burada.`
                  : `Merhaba! ${def.subjectLabel} dersine hazırlanıyorum, Öğretmenler Odası’nda çay molasındayız.`;
      this.showBubble(def.name, line, def.accent, new THREE.Vector3(t.pos.x, t.pos.y + 2.2, t.pos.z));
      return { speaker: `${def.name} (${def.subjectLabel})`, line, isTeacher: true };
    }

    const ls = this.nearestLabStudent(playerPos);
    if (ls) {
      this.showBubble(ls.name, ls.line, '#38bdf8', new THREE.Vector3(ls.pos.x, ls.pos.y + 1.92, ls.pos.z));
      return { speaker: `Bilişim Teknolojileri • ${ls.name}`, line: ls.line, isTeacher: false };
    }

    const s = this.nearestStudent(playerPos);
    if (!s) return null;
    const line = this.isRecess
      ? s.recessLine
      : Math.random() < 0.45 && this.activeSnap
        ? this.activeSnap.course.studentReaction
        : s.classLine;
    this.showBubble(s.name, line, '#57d38c', new THREE.Vector3(s.pos.x, s.pos.y + 1.92, s.pos.z));
    return { speaker: `6-G • ${s.name}`, line, isTeacher: false };
  }

  private showBubble(speaker: string, text: string, accent: string, pos: THREE.Vector3): void {
    const mat = this.speechBubble.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = bubbleTexture(speaker, text, accent);
    mat.needsUpdate = true;
    this.speechBubble.position.copy(pos);
    this.speechBubble.visible = true;
    this.bubbleTimer = 4.5;
  }

  update(dt: number, playerPos: THREE.Vector3): void {
    // Distance culling: when far away in Atakent streets, skip student updates for max FPS
    const schoolDist = Math.hypot(playerPos.x + 6, playerPos.z + 10);
    this.root.visible = schoolDist < 105;
    if (!this.root.visible) return;

    // Update all 12 teachers (walking between Kat 2 Öğretmenler Odası, Kat 1 6-G, Zemin Kat Bilişim Lab + active corridor strolling!)
    for (const t of this.teachers.values()) {
      const td = Math.hypot(playerPos.x - t.pos.x, playerPos.z - t.pos.z);
      const sameFloor = Math.abs(playerPos.y - t.pos.y) < 1.8;
      t.tag.visible = sameFloor && td < 4.5 && !(this.speechBubble.visible && td < 2.2);

      if (t.pathIdx < t.path.length) {
        const target = t.path[t.pathIdx];
        const dx = target.x - t.pos.x;
        const dz = target.z - t.pos.z;
        const d = Math.hypot(dx, dz);
        const spd = t.mode === 'stroll' ? 1.65 : 3.2;
        if (d < 0.34) {
          t.pos.copy(target);
          t.pathIdx += 1;
          if (t.pathIdx >= t.path.length) {
            if (t.mode === 'to_class') {
              t.mode = 'in_class';
              t.heading = Math.PI;
              t.model.root.rotation.y = Math.PI;
            } else if (t.mode === 'to_lounge' || t.mode === 'stroll') {
              t.mode = 'lounge';
              t.heading = t.loungeHeading;
              t.model.root.rotation.y = t.loungeHeading;
              t.roamTimer = 14 + Math.random() * 18;
            }
          }
        } else {
          const step = Math.min(d, spd * dt);
          t.pos.x += (dx / d) * step;
          t.pos.z += (dz / d) * step;
          t.pos.y += (target.y - t.pos.y) * Math.min(1, dt * 8);
          t.heading = Math.atan2(-dx, -dz);
          t.model.root.position.copy(t.pos);
          t.model.root.rotation.y = t.heading;
          if (td < 50) t.model.update(dt, spd, {});
        }
      } else if (t.mode === 'lounge') {
        t.model.root.position.copy(t.loungeSeat);
        t.model.root.rotation.y = t.loungeHeading;
        if (td < 32 && sameFloor) t.model.update(dt, 0, { sit: true });
        // Active strolling/roaming behavior for teachers in Kat 2 Öğretmenler Odası!
        if (t.id !== 'kemal') {
          t.roamTimer -= dt;
          if (t.roamTimer <= 0) {
            t.mode = 'stroll';
            const strollX = -14 + Math.random() * 28;
            t.path = [
              TR_DOOR_IN,
              TR_CORRIDOR,
              new THREE.Vector3(strollX, TEACHERS_Y, -20.4),
              TR_CORRIDOR,
              TR_DOOR_IN,
              t.loungeSeat,
            ];
            t.pathIdx = 0;
          }
        }
      } else {
        t.model.root.position.copy(t.pos);
        if (td < 32 && sameFloor) t.model.update(dt, 0, { wave: td < 5.5 && td > 1.8 });
      }
    }

    // Update the 3 Bilişim Teknolojileri students beside Kemal Hoca
    for (const ls of this.labStudents) {
      const ld = Math.hypot(playerPos.x - ls.pos.x, playerPos.z - ls.pos.z);
      const sameFloor = Math.abs(playerPos.y - ls.pos.y) < 1.6;
      ls.tag.visible = sameFloor && ld < 3.4 && !(this.speechBubble.visible && ld < 1.8);
      if (sameFloor && ld < 24) ls.model.update(dt, 0, { wave: ld < 3.5 });
    }

    // Update all 26 students (staggered exits, separation during recess, clean non-overlapping labels)
    for (let i = 0; i < this.students.length; i++) {
      const s = this.students[i];
      const sd = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      const sameFloor = Math.abs(playerPos.y - s.pos.y) < 1.6;
      const nearNoticeBoard = s.pos.y < 1.5 && s.pos.x > 1.0 && s.pos.x < 6.0 && s.pos.z < -19.2 && s.pos.z > -21.5;
      s.tag.visible = sameFloor && sd < 2.9 && !nearNoticeBoard && !(this.speechBubble.visible && sd < 1.8);

      if (s.exitDelay > 0) {
        s.exitDelay -= dt;
        continue;
      }

      if (s.pathIdx < s.path.length) {
        const target = s.path[s.pathIdx];
        const dx = target.x - s.pos.x;
        const dz = target.z - s.pos.z;
        const d = Math.hypot(dx, dz);
        const walkSpd = this.isRecess ? 3.2 : 3.7;
        if (d < 0.38) {
          s.pos.copy(target);
          s.pathIdx += 1;
          if (s.pathIdx >= s.path.length && !this.isRecess) {
            s.seated = true;
            s.heading = 0;
            s.model.root.rotation.y = 0;
            s.model.update(dt, 0, { sit: true });
          }
        } else {
          const step = Math.min(d, walkSpd * dt);
          s.pos.x += (dx / d) * step;
          s.pos.z += (dz / d) * step;
          s.pos.y += (target.y - s.pos.y) * Math.min(1, dt * 8);
          s.heading = Math.atan2(-dx, -dz);
          s.model.root.position.copy(s.pos);
          s.model.root.rotation.y = s.heading;
          if (sd < 55) s.model.update(dt, walkSpd, {});
        }
      } else if (this.isRecess) {
        // Soft separation from other students so nobody stacks on top of each other
        for (let j = 0; j < this.students.length; j++) {
          if (i === j) continue;
          const o = this.students[j];
          if (Math.abs(o.pos.y - s.pos.y) > 0.4) continue;
          const sx = s.pos.x - o.pos.x;
          const sz = s.pos.z - o.pos.z;
          const dist2 = sx * sx + sz * sz;
          if (dist2 > 0.0001 && dist2 < 0.85 * 0.85) {
            const dist = Math.sqrt(dist2);
            const push = (0.85 - dist) * 1.4 * dt;
            s.pos.x += (sx / dist) * push;
            s.pos.z += (sz / dist) * push;
          }
        }

        // Playing / strolling around their recess zone!
        const dx = s.recessTarget.x - s.pos.x;
        const dz = s.recessTarget.z - s.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.3) {
          const playSpd = s.recessGroup === 'basketball' ? 3.4 : 1.55;
          const step = Math.min(d, playSpd * dt);
          s.pos.x += (dx / d) * step;
          s.pos.z += (dz / d) * step;
          s.heading = Math.atan2(-dx, -dz);
          s.model.root.position.copy(s.pos);
          s.model.root.rotation.y = s.heading;
          if (sd < 55) s.model.update(dt, playSpd, {});
        } else {
          s.model.root.position.copy(s.pos);
          if (sd < 45) s.model.update(dt, 0, { wave: sd < 4.5 });
          s.roamTimer -= dt;
          if (s.roamTimer <= 0) {
            s.roamTimer = s.recessGroup === 'basketball' ? 1.2 + Math.random() * 1.8 : 2.6 + Math.random() * 3.2;
            const spread = s.recessGroup === 'basketball' ? 4.2 : s.recessGroup === 'kantin' ? 1.3 : 2.8;
            let tx = s.recessHome.x + (Math.random() - 0.5) * spread * 2;
            let tz = s.recessHome.z + (Math.random() - 0.5) * spread * 2;
            if (s.recessGroup === 'kantin') {
              tx = THREE.MathUtils.clamp(tx, -13.0, -7.0);
              tz = THREE.MathUtils.clamp(tz, -26.2, -23.0);
            }
            s.recessTarget.set(tx, s.recessHome.y, tz);
          }
        }
      } else if (s.seated) {
        s.model.root.position.copy(s.seatPos);
        s.model.root.rotation.y = 0;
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
