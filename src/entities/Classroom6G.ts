import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { CharacterModel, LOOKS, type CharacterLook } from './Character';
import { nameTagTexture, roundRect, signTexture } from '../world/textures';
import { TEACHERS, type ScheduleSnapshot, type TeacherId } from '../systems/SchoolSchedule';

type RecessGroup = 'basketball' | 'yard' | 'kantin';

interface StudentEntry {
  name: string;
  col: 0 | 1 | 2;
  look: CharacterLook;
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
  claimedByPlayer: boolean;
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

const COL_X = [-2.4, 1.8, 5.8] as const;
const ROW_Z = [-27.2, -26.05, -24.9, -23.75, -22.6] as const;
const FLOOR_Y = 0.6;

// Waypoints out of 6-G right-corner door -> corridor -> main entrance stairs -> yard / teachers' room
const DOOR_IN = new THREE.Vector3(5.6, FLOOR_Y, -21.8);
const CORRIDOR_G6 = new THREE.Vector3(5.6, FLOOR_Y, -18.6);
const CORRIDOR_MAIN = new THREE.Vector3(-10.0, FLOOR_Y, -18.6);
const ENTRANCE_OUT = new THREE.Vector3(-10.0, 0, -11.5);
const KANTIN_DOOR = new THREE.Vector3(21.5, FLOOR_Y, -18.6);
const TR_CORRIDOR = new THREE.Vector3(10.4, FLOOR_Y, -18.8);
const TR_DOOR_IN = new THREE.Vector3(10.4, FLOOR_Y, -22.2);
const PE_TEACHER_YARD_SPOT = new THREE.Vector3(-22.8, 0, 11.2);

interface TeacherEntry {
  id: TeacherId;
  model: CharacterModel;
  tag: THREE.Sprite;
  pos: THREE.Vector3;
  heading: number;
  loungeSeat: THREE.Vector3;
  loungeHeading: number;
  loungeSit: boolean;
  outdoorHome: boolean;
  path: THREE.Vector3[];
  pathIdx: number;
  mode: 'lounge' | 'to_class' | 'in_class' | 'to_lounge';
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
];

// ALL 11 timetable teachers sit neatly inside the enlarged Öğretmenler Odası (west end of Table A, z = -28.80)!
// When their period starts, the active teacher walks cleanly from Öğretmenler Odası to 6-G classroom.
const TEACHER_LOUNGE_SEATS: { pos: THREE.Vector3; heading: number; sit: boolean; outdoor?: boolean }[] = Array.from(
  { length: 11 },
  (_, i) => ({
    pos: new THREE.Vector3(9.75 + i * 1.08, FLOOR_Y, -28.8),
    heading: Math.PI,
    sit: true,
  }),
);

let boySeed = 0;
function boy(top: string, hair: string, bottom = '#2b3445', accent?: string, opts: Partial<CharacterLook> = {}): CharacterLook {
  const idx = boySeed++;
  const hairs = ['parted', 'short', 'curly', 'parted', 'short'] as const;
  const builds = ['regular', 'athletic', 'slim', 'regular'] as const;
  const exprs = ['cheerful', 'cool', 'excited', 'warm'] as const;
  const props = ['book', undefined, 'basketball', undefined] as const;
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
    scale: 0.79 + (idx % 4) * 0.015,
    build: builds[idx % builds.length],
    expression: exprs[idx % exprs.length],
    accessory: props[idx % props.length],
    ...opts,
  };
}

let girlSeed = 0;
function girl(top: string, hair: string, bottom = '#2d3345', opts: Partial<CharacterLook> = {}): CharacterLook {
  const idx = girlSeed++;
  const hairs = ['wavy_long', 'ponytail', 'long', 'bun', 'wavy_long'] as const;
  const builds = ['slim', 'regular', 'slim'] as const;
  const exprs = ['cheerful', 'warm', 'excited'] as const;
  const props = ['book', undefined, 'phone', undefined] as const;
  return {
    skin: '#ecc5a7',
    hair,
    hairStyle: hairs[idx % hairs.length],
    top,
    topStyle: idx % 3 === 1 ? 'jacket' : 'sweater',
    shirt: '#ffffff',
    bottom,
    shoes: '#f3f3f1',
    scale: 0.77 + (idx % 4) * 0.015,
    build: builds[idx % builds.length],
    expression: exprs[idx % exprs.length],
    accessory: props[idx % props.length],
    ...opts,
  };
}

const STUDENTS: StudentSpec[] = [
  // ---- CAM KENARI (SOL, col 0)
  { name: 'Emir', col: 0, row: 0, side: 'left', look: boy('#2b6cb0', '#241914', '#263042', '#f5c542'), tagColor: '#60a5fa', line: 'Ömer, hoca tahtaya yazdı, hemen deftere geçelim!', recessLine: 'Basketbol sahasında 3’e 3 maç yapıyoruz, gelsene!', recessGroup: 'basketball' },
  { name: 'Ömer', col: 0, row: 0, side: 'right', look: boy('#2f855a', '#1b1715'), tagColor: '#34d399', line: 'En önde oturunca dersten kaçış yok Emir!', recessLine: 'Emir pas ver! Bu turnikeyi kaçırmam!', recessGroup: 'basketball' },
  { name: 'Zümra', col: 0, row: 1, side: 'left', look: girl('#f2846b', '#e5c678', '#3b4d70', { scale: 0.76, hairStyle: 'wavy_long', build: 'slim', expression: 'cheerful', eyeColor: '#2fa35c', accessory: 'squishy_butter' }), tagColor: '#ff8f5c', line: 'Sıranın altında sarı squishy butter’ımı sıkıyorum, tereyağı gibi yumuşacık! 🧈', recessLine: 'Yağmur gel bahçede yeni sarı squishy butter koleksiyonumu göstereyim! 🧈', recessGroup: 'kantin' },
  { name: 'Yağmur', col: 0, row: 1, side: 'right', look: girl('#38a169', '#4a2e1e'), tagColor: '#4ade80', line: 'Zümra bütün ders elindeki sarı squishy butter ile oynadın, çok tatlıymış!', recessLine: 'Teneffüste kantin sırası hep uzun ama Sadık Abi’nin tostu çok güzel!', recessGroup: 'kantin' },
  { name: 'Doğa', col: 0, row: 2, side: 'left', look: girl('#d69e2e', '#523420'), tagColor: '#fbbf24', line: 'Cam kenarından bahçe çok net görünüyor, Müdür dolaşıyor!', recessLine: 'Bahçede hava çok güzel, güneşli Etimesgut sabahı!', recessGroup: 'yard' },
  { name: 'Zeynep', col: 0, row: 2, side: 'right', look: girl('#805ad5', '#2a1b14'), tagColor: '#a78bfa', line: 'Doğa sessiz ol, hoca bizi tahtaya kaldıracak!', recessLine: 'Zil çalmadan biraz yürüyüş yapalım Doğa!', recessGroup: 'yard' },
  { name: 'Yiğit', col: 0, row: 3, side: 'left', look: LOOKS.student, tagColor: '#38bdf8', line: 'Sefa, bugünkü dersler çok hızlı geçiyor! Teneffüste bahçeye çıkalım.', recessLine: 'Bahçede yeni yılbaşı ağacını gördün mü? Çok iyi olmuş!', recessGroup: 'yard' },
  { name: 'Sefa', col: 0, row: 3, side: 'right', look: boy('#c62f2f', '#3b2414', '#2e4a7a', '#ffffff'), tagColor: '#57d38c', line: 'Hoş geldin! Yanındaki yer hazır, yoklamada varsın!', recessLine: 'Teneffüsteyiz! Müdür Mehmet Sait’e yakalanmadan bahçede turlayalım!', recessGroup: 'yard' },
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
      hairStyle: 'wavy_long',
      top: '#f6f6f4',
      topStyle: 'sweater',
      shirt: '#ffffff',
      bottom: '#2c364a',
      shoes: '#e9ecf0',
      glasses: false,
      scale: 0.8,
      build: 'slim',
      expression: 'warm',
      accessory: 'book',
      accent: '#f472b6',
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
  { name: 'Nisa', col: 2, row: 4, side: 'center', look: girl('#1b1d24', '#141418', '#272a33', { scale: 0.88, hairStyle: 'long', build: 'slim', expression: 'excited', accessory: 'phone' }), tagColor: '#e11d48', line: 'İhsan, Çınar beni duydunuz! Çıkışta Kardeş Payı Market önüne gidiyoruz!', recessLine: 'Bahçeyi kontrol ediyorum, Enes Batur okula gelirse hemen yanına koşacağım!', recessGroup: 'kantin' },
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
  private teachers = new Map<TeacherId, TeacherEntry>();
  private activeSnap: ScheduleSnapshot | null = null;
  private teacherLineIdx = 0;
  private initializedTeachers = false;

  private speechBubble: THREE.Sprite;
  private playerDeskTag: THREE.Mesh;
  private bubbleTimer = 0;
  private isRecess = false;
  private enesYardTarget: THREE.Vector3 | null = null;
  private nisaEnesBubbleTimer = 0;
  private nisaEnesLineIdx = 0;
  private concertStageTarget: THREE.Vector3 | null = null;
  private concertLive = false;
  private studentLineCursor = 0;

  constructor(scene: THREE.Scene, teacherSpot: THREE.Vector3) {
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
        col: s.col,
        look: s.look,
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
        claimedByPlayer: false,
      });
    }

    // Dynamic player desk nameplate (moves to whichever 6-G student's desk is claimed)
    this.playerDeskTag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.14),
      new THREE.MeshStandardMaterial({
        map: signTexture(['SENİN SIRAN'], { w: 256, h: 80, bg: '#16326b', fg: '#ffd166' }),
      }),
    );
    this.playerDeskTag.rotation.x = -Math.PI / 2;
    this.playerDeskTag.position.set(COL_X[0] - 0.28, FLOOR_Y + 0.775, ROW_Z[3]);
    this.root.add(this.playerDeskTag);

    this.speechBubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.speechBubble.scale.set(2.45, 0.68, 1);
    this.speechBubble.visible = false;
    this.root.add(this.speechBubble);

    // Spawn all 11 gender-accurate teachers in Öğretmenler Odası (active teacher moves to 6-G!)
    TEACHER_IDS.forEach((id, idx) => {
      const def = TEACHERS[id];
      const seat = TEACHER_LOUNGE_SEATS[idx % TEACHER_LOUNGE_SEATS.length];
      const model = new CharacterModel(def.look);
      model.root.position.copy(seat.pos);
      model.root.rotation.y = seat.heading;
      model.update(0.016, 0, { sit: seat.sit });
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
        pos: seat.pos.clone(),
        heading: seat.heading,
        loungeSeat: seat.pos.clone(),
        loungeHeading: seat.heading,
        loungeSit: seat.sit,
        outdoorHome: !!seat.outdoor,
        path: [],
        pathIdx: 0,
        mode: 'lounge',
      });
    });

    scene.add(this.root);
  }

  private computeRecessHome(group: RecessGroup, idx: number): THREE.Vector3 {
    if (group === 'basketball') {
      const a = (idx / 7) * Math.PI * 2;
      return new THREE.Vector3(-33 + Math.cos(a) * 4.8, 0, 11 + Math.sin(a) * 5.6);
    }
    if (group === 'kantin') {
      // Spread cleanly INSIDE the indoor Kantin (away from corridor DUYURULAR board!)
      const spots: [number, number][] = [
        [23.2, -18.4],
        [25.8, -18.2],
        [23.0, -15.4],
        [25.6, -14.8],
        [24.4, -12.8],
      ];
      const [kx, kz] = spots[idx % spots.length];
      return new THREE.Vector3(kx, FLOOR_Y, kz);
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

  /** Called whenever the active course or lesson/recess/PE phase changes. */
  applySchedule(snap: ScheduleSnapshot): void {
    const outNow = snap.isRecess || snap.isPE;
    const recessChanged = outNow !== this.isRecess;
    this.activeSnap = snap;
    this.isRecess = outNow;

    // 1) Coordinate all 11 teachers between Öğretmenler Odası, 6-G classroom, and schoolyard (for BED6)!
    const nextTeacherId = snap.teacher.id;
    const nextTeacher = this.teachers.get(nextTeacherId);
    const activeDest = snap.isPE ? PE_TEACHER_YARD_SPOT : this.teacherSpot;

    if (!this.initializedTeachers) {
      this.initializedTeachers = true;
      if (nextTeacher && !snap.isRecess) {
        nextTeacher.pos.copy(activeDest);
        nextTeacher.heading = Math.PI;
        nextTeacher.model.root.position.copy(activeDest);
        nextTeacher.model.root.rotation.y = Math.PI;
        nextTeacher.mode = 'in_class';
        nextTeacher.path = [];
        nextTeacher.pathIdx = 0;
        this.updateTeacherTag(nextTeacher, snap.course.name);
      }
    } else {
      // Send any teacher who shouldn't be teaching 6-G right now back to Öğretmenler Odası
      for (const t of this.teachers.values()) {
        const shouldTeach = !snap.isRecess && t.id === nextTeacherId;
        if (!shouldTeach && (t.mode === 'in_class' || t.mode === 'to_class')) {
          t.mode = 'to_lounge';
          if (t.pos.y < 0.2) {
            // Returning from outdoor PE yard spot into Öğretmenler Odası
            t.path = [ENTRANCE_OUT, CORRIDOR_MAIN, TR_CORRIDOR, TR_DOOR_IN, t.loungeSeat];
          } else if (t.outdoorHome) {
            t.path = [DOOR_IN, CORRIDOR_G6, CORRIDOR_MAIN, ENTRANCE_OUT, t.loungeSeat];
          } else if (t.loungeSit) {
            t.path =
              t.pos.z < -20.5 && t.pos.x < 8
                ? [DOOR_IN, CORRIDOR_G6, TR_CORRIDOR, TR_DOOR_IN, t.loungeSeat]
                : [TR_CORRIDOR, TR_DOOR_IN, t.loungeSeat];
          } else {
            t.path = [DOOR_IN, CORRIDOR_G6, t.loungeSeat];
          }
          t.pathIdx = 0;
          this.updateTeacherTag(t, TEACHERS[t.id].subjectLabel);
        }
      }
      // Dispatch active period's teacher from Öğretmenler Odası to 6-G (or to the schoolyard for BED6!)
      if (nextTeacher && !snap.isRecess) {
        this.updateTeacherTag(nextTeacher, snap.course.name);
        if (nextTeacher.mode !== 'in_class' && nextTeacher.mode !== 'to_class') {
          nextTeacher.mode = 'to_class';
          if (snap.isPE) {
            nextTeacher.path =
              nextTeacher.pos.y < 0.2
                ? [PE_TEACHER_YARD_SPOT]
                : [TR_DOOR_IN, TR_CORRIDOR, CORRIDOR_MAIN, ENTRANCE_OUT, PE_TEACHER_YARD_SPOT];
          } else if (nextTeacher.outdoorHome && nextTeacher.pos.z > -15) {
            nextTeacher.path = [ENTRANCE_OUT, CORRIDOR_MAIN, CORRIDOR_G6, DOOR_IN, this.teacherSpot];
          } else if (nextTeacher.pos.x > 8 && nextTeacher.pos.z < -20.5) {
            nextTeacher.path = [TR_DOOR_IN, TR_CORRIDOR, CORRIDOR_G6, DOOR_IN, this.teacherSpot];
          } else {
            nextTeacher.path = [CORRIDOR_G6, DOOR_IN, this.teacherSpot];
          }
          nextTeacher.pathIdx = 0;
        }
      }
    }

    // 2) Dispatch students out (for recess, lunch break, OR BED6 PE lesson!) with staggered delays
    if (recessChanged) {
      this.students.forEach((s, idx) => {
        const laneZ = -19.1 + (idx % 4) * 0.45; // spread across corridor width, away from DUYURULAR wall
        const corrG6 = new THREE.Vector3(CORRIDOR_G6.x + ((idx % 3) - 1) * 0.4, FLOOR_Y, laneZ);
        const corrMain = new THREE.Vector3(CORRIDOR_MAIN.x + ((idx % 3) - 1) * 0.8, FLOOR_Y, laneZ);
        const entOut = new THREE.Vector3(ENTRANCE_OUT.x + ((idx % 5) - 2) * 0.9, 0, ENTRANCE_OUT.z);
        const kDoor = new THREE.Vector3(KANTIN_DOOR.x, FLOOR_Y, laneZ);
        const peYardSpot = new THREE.Vector3(
          -20.5 + (idx % 6) * 2.1,
          0,
          5.5 + Math.floor(idx / 6) * 2.4,
        );
        const outHome = snap.isPE ? peYardSpot : s.recessHome;

        s.exitDelay = (idx % 8) * 0.24;
        // During recess only 3 students from 6/G go outside to keep schoolyard FPS silky-smooth; during PE all go out!
        const thisOut = outNow && (snap.isPE || idx < 3);
        if (thisOut) {
          s.seated = false;
          s.recessTarget.copy(outHome);
          if (!snap.isPE && s.recessGroup === 'kantin') {
            if (s.pos.x > 20.5) {
              s.path = [outHome];
            } else if (s.pos.z > -20.5) {
              s.path = [kDoor, outHome];
            } else {
              s.path = [DOOR_IN, corrG6, kDoor, outHome];
            }
          } else if (s.pos.z > -15.5) {
            s.path = [outHome];
          } else if (s.pos.z > -20.5) {
            s.path = [corrMain, entOut, outHome];
          } else {
            s.path = [DOOR_IN, corrG6, corrMain, entOut, outHome];
          }
          s.pathIdx = 0;
        } else {
          if (s.pos.z < -21.2 && s.pos.x > -4 && s.pos.x < 8) {
            s.path = [s.seatPos];
          } else if (s.pos.x > 20.2) {
            s.path = [kDoor, corrG6, DOOR_IN, s.seatPos];
          } else if (s.pos.z < -15.8) {
            s.path = [corrG6, DOOR_IN, s.seatPos];
          } else {
            s.path = [entOut, corrMain, corrG6, DOOR_IN, s.seatPos];
          }
          s.pathIdx = 0;
        }
      });
    }
  }

  /**
   * Match an entered player name against 6-G students (Turkish case-insensitive).
   * If matched, hides the NPC duplicate so the player takes over that student's look & seat!
   */
  claimStudentByName(rawName: string): {
    name: string;
    look: CharacterLook;
    seatPos: THREE.Vector3;
    colLabel: string;
  } | null {
    const norm = rawName.trim().toLocaleLowerCase('tr-TR');
    let matched: StudentEntry | null = null;
    for (const s of this.students) {
      s.claimedByPlayer = false;
      s.model.root.visible = true;
      if (norm && s.name.toLocaleLowerCase('tr-TR') === norm) {
        matched = s;
      }
    }
    const labelText = rawName.trim() ? `${rawName.trim().toLocaleUpperCase('tr-TR')} (SEN)` : 'SENİN SIRAN';
    const tagMat = this.playerDeskTag.material as THREE.MeshStandardMaterial;
    tagMat.map?.dispose();
    tagMat.map = signTexture([labelText], { w: 280, h: 80, bg: '#16326b', fg: '#ffd166' });
    tagMat.needsUpdate = true;

    if (!matched) {
      this.playerDeskTag.position.set(COL_X[0] - 0.28, FLOOR_Y + 0.775, ROW_Z[3]);
      return null;
    }
    matched.claimedByPlayer = true;
    matched.model.root.visible = false;
    matched.tag.visible = false;
    this.playerDeskTag.position.set(matched.seatPos.x, FLOOR_Y + 0.775, matched.seatPos.z - 0.52);

    const colLabel =
      matched.col === 0 ? 'Cam Kenarı' : matched.col === 1 ? 'Orta Sıra' : 'Duvar Kenarı';
    return {
      name: matched.name,
      look: matched.look,
      seatPos: matched.seatPos.clone(),
      colLabel,
    };
  }

  /** When Enes Batur visits the school yard, Nisa automatically walks right beside him! */
  setEnesEventTarget(pos: THREE.Vector3 | null): void {
    const wasActive = !!this.enesYardTarget;
    this.enesYardTarget = pos ? pos.clone() : null;
    if (!pos) {
      this.nisaEnesBubbleTimer = 0;
      this.nisaEnesLineIdx = 0;
      if (wasActive) {
        const nisa = this.students.find((s) => s.name === 'Nisa');
        if (nisa && !nisa.claimedByPlayer) {
          nisa.path = this.isRecess ? [nisa.recessHome] : [ENTRANCE_OUT, CORRIDOR_MAIN, CORRIDOR_G6, DOOR_IN, nisa.seatPos];
          nisa.pathIdx = 0;
        }
      }
      return;
    }
    if (!wasActive) {
      const nisa = this.students.find((s) => s.name === 'Nisa');
      if (nisa && !nisa.claimedByPlayer) {
        nisa.seated = false;
        const standSpot = new THREE.Vector3(pos.x + 1.35, 0, pos.z + 0.55);
        nisa.path =
          nisa.pos.z < -20.5
            ? [DOOR_IN, CORRIDOR_G6, CORRIDOR_MAIN, ENTRANCE_OUT, standSpot]
            : nisa.pos.z < -15.5
              ? [CORRIDOR_MAIN, ENTRANCE_OUT, standSpot]
              : [standSpot];
        nisa.pathIdx = 0;
      }
    }
  }

  /** During the 30s Manifest Concert countdown & live show, 6-G students gather in front of the yard stage! */
  setConcertGatherTarget(stagePos: THREE.Vector3 | null, isLive = false): void {
    const wasActive = !!this.concertStageTarget;
    this.concertLive = isLive;
    this.concertStageTarget = stagePos ? stagePos.clone() : null;
    if (stagePos && !wasActive) {
      this.students.forEach((s, idx) => {
        if (s.claimedByPlayer) return;
        s.seated = false;
        const row = Math.floor(idx / 9);
        const col = idx % 9;
        const crowdSpot = new THREE.Vector3(
          stagePos.x - 3.6 + col * 0.9 + (row % 2) * 0.35,
          0,
          stagePos.z + 3.0 + row * 1.15,
        );
        s.exitDelay = (idx % 6) * 0.2;
        s.path =
          s.pos.z < -20.5
            ? [DOOR_IN, CORRIDOR_G6, CORRIDOR_MAIN, ENTRANCE_OUT, crowdSpot]
            : s.pos.z < -15.5
              ? [CORRIDOR_MAIN, ENTRANCE_OUT, crowdSpot]
              : [crowdSpot];
        s.pathIdx = 0;
      });
    } else if (!stagePos && wasActive) {
      this.students.forEach((s) => {
        if (s.claimedByPlayer) return;
        s.path = this.isRecess
          ? [s.recessHome]
          : [ENTRANCE_OUT, CORRIDOR_MAIN, CORRIDOR_G6, DOOR_IN, s.seatPos];
        s.pathIdx = 0;
      });
    }
  }

  /** Live world position of a named 6-G student (tracks both desk & recess positions). */
  getStudentPos(name: string): THREE.Vector3 | null {
    const found = this.students.find((s) => s.name === name && !s.claimedByPlayer);
    return found ? found.pos : null;
  }

  get inRecess(): boolean {
    return this.isRecess;
  }

  /** Proximity lookup for Gemini AI chat across all 6-G students & teachers. */
  getNearestChatNpc(
    playerPos: THREE.Vector3,
    maxDist = 3.5,
  ): { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null {
    let best: { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null = null;
    for (const t of this.teachers.values()) {
      if (Math.abs(playerPos.y - t.pos.y) > 1.5) continue;
      const d = Math.hypot(playerPos.x - t.pos.x, playerPos.z - t.pos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        const def = TEACHERS[t.id];
        best = { id: t.id, name: def.name, color: def.accent, dist: d, getPos: () => t.pos };
      }
    }
    for (const s of this.students) {
      if (s.claimedByPlayer || Math.abs(playerPos.y - s.pos.y) > 1.5) continue;
      const d = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = { id: s.name.toLocaleLowerCase('tr-TR'), name: s.name, color: '#38bdf8', dist: d, getPos: () => s.pos };
      }
    }
    return best;
  }

  private nearestStudent(playerPos: THREE.Vector3): StudentEntry | null {
    let best: StudentEntry | null = null;
    let bestD = 2.2;
    for (const s of this.students) {
      if (s.claimedByPlayer) continue;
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

  getPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    const t = this.nearestTeacher(playerPos);
    if (t) {
      const def = TEACHERS[t.id];
      if (t.mode === 'in_class' && this.activeSnap && t.id === this.activeSnap.teacher.id) {
        return `${def.name} (${this.activeSnap.course.name} — Dersi Dinle)`;
      }
      return `${def.name} ile konuş (${t.mode === 'lounge' ? 'Öğretmenler Odası' : 'Koridor'})`;
    }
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
        t.mode === 'to_class'
          ? `Ders zili çaldı çocuklar, 6-G sınıfına geçiyorum!`
          : t.mode === 'to_lounge'
            ? `Güzel bir dersti, şimdi Öğretmenler Odası’nda kısa bir mola!`
            : `Merhaba! ${def.subjectLabel} dersine hazırlanıyorum, Öğretmenler Odası’nda çay molasındayız.`;
      this.showBubble(def.name, line, def.accent, new THREE.Vector3(t.pos.x, t.pos.y + 2.2, t.pos.z));
      return { speaker: `${def.name} (${def.subjectLabel})`, line, isTeacher: true };
    }

    const s = this.nearestStudent(playerPos);
    if (!s) return null;
    this.studentLineCursor += 1;
    let line: string;
    if (this.concertStageTarget) {
      const concertPool = [
        'Manifest bahçemizde canlı konser veriyor, inanılmaz bir enerji!! 🎤✨',
        'Şarkı çok iyi çalıyor, herkes sahne önünde toplandı!',
        s.recessLine,
      ];
      line = concertPool[this.studentLineCursor % concertPool.length];
    } else if (this.isRecess) {
      const recessPool = [
        s.recessLine,
        `${s.name}: Teneffüs zili çalmadan bahçenin ve kantinin tadını çıkaralım!`,
        `Bir sonraki ders ${this.activeSnap ? this.activeSnap.nextCourse.name : 'başlayacak'}, hazırlıklı olalım!`,
      ];
      line = recessPool[this.studentLineCursor % recessPool.length];
    } else {
      const classPool = [
        s.classLine,
        this.activeSnap ? this.activeSnap.course.studentReaction : s.classLine,
        `${this.activeSnap ? this.activeSnap.teacher.name : 'Hocamız'} tahtaya önemli bir not yazdı, kaçırmayalım!`,
      ];
      line = classPool[this.studentLineCursor % classPool.length];
    }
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
    // Keep outdoor yard/recess 6-G NPCs visible cleanly; hide indoor ground-floor ones when player is outdoors or upstairs
    const playerIndoors = playerPos.y >= 0.3 && playerPos.y < 2.4 && playerPos.z < -15.5 && playerPos.x < 35 && playerPos.x > -42;
    const cullDist = CONFIG.graphics.isMobile ? 55 : 95;
    const animDist = CONFIG.graphics.isMobile ? 22 : 34;
    const detailDist = CONFIG.graphics.isMobile ? 11 : 16;
    const schoolDist = Math.hypot(playerPos.x + 6, playerPos.z + 10);
    this.root.visible = schoolDist < (CONFIG.graphics.isMobile ? 95 : 140);
    if (!this.root.visible) return;

    // Update all 11 teachers (walking between Öğretmenler Odası and 6-G, sitting in lounge, teaching in 6-G)
    for (const t of this.teachers.values()) {
      const teacherIndoors = t.pos.y >= 0.3 && t.pos.z < -15.8;
      const td = Math.hypot(playerPos.x - t.pos.x, playerPos.z - t.pos.z);
      t.model.root.visible = !(teacherIndoors && !playerIndoors) && (td < cullDist || t.mode === 'to_class' || t.mode === 'to_lounge');
      if (t.model.root.visible) t.model.setDetailVisible(td < detailDist);
      t.tag.visible = td < 3.6 && Math.abs(playerPos.y - t.pos.y) < 1.8 && !(this.speechBubble.visible && td < 2.2);

      if (t.pathIdx < t.path.length) {
        const target = t.path[t.pathIdx];
        const dx = target.x - t.pos.x;
        const dz = target.z - t.pos.z;
        const d = Math.hypot(dx, dz);
        const spd = 3.1;
        if (d < 0.32) {
          t.pos.copy(target);
          t.pathIdx += 1;
          if (t.pathIdx >= t.path.length) {
            if (t.mode === 'to_class') {
              t.mode = 'in_class';
              t.heading = Math.PI;
              t.model.root.rotation.y = Math.PI;
            } else if (t.mode === 'to_lounge') {
              t.mode = 'lounge';
              t.heading = t.loungeHeading;
              t.model.root.rotation.y = t.loungeHeading;
            }
          }
        } else {
          const step = Math.min(d, spd * dt);
          t.pos.x += (dx / d) * step;
          t.pos.z += (dz / d) * step;
          t.heading = Math.atan2(-dx, -dz);
          t.model.root.position.copy(t.pos);
          t.model.root.rotation.y = t.heading;
          if (td < 45) t.model.update(dt, spd, {});
        }
      } else if (t.mode === 'lounge') {
        t.model.root.position.copy(t.loungeSeat);
        t.model.root.rotation.y = t.loungeHeading;
        if (td < 45) t.model.update(dt, 0, { sit: t.loungeSit, wave: !t.loungeSit && td < 5.0 && td > 1.8 });
      } else {
        t.model.root.position.copy(t.pos);
        if (td < 45) t.model.update(dt, 0, { wave: td < 5.5 && td > 1.8 });
      }
    }

    // Update all students (skip any student currently claimed by the player)
    for (let i = 0; i < this.students.length; i++) {
      const s = this.students[i];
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
      const sd = Math.hypot(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
      s.model.root.visible = sd < cullDist;
      if (!s.model.root.visible) {
        s.tag.visible = false;
        continue;
      }
      s.model.setDetailVisible(sd < detailDist);
      const nearNoticeBoard = s.pos.x > 12.5 && s.pos.x < 17.8 && s.pos.z < -19.2 && s.pos.z > -21.2;
      s.tag.visible = sd < 2.6 && Math.abs(playerPos.y - s.pos.y) < 1.8 && !nearNoticeBoard && !(this.speechBubble.visible && sd < 1.8);

      if (s.exitDelay > 0) {
        s.exitDelay -= dt;
        continue;
      }

      if (this.concertStageTarget && s.pathIdx >= s.path.length) {
        s.model.root.position.copy(s.pos);
        const faceYaw = Math.atan2(-(this.concertStageTarget.x - s.pos.x), -(this.concertStageTarget.z - s.pos.z));
        s.model.root.rotation.y = faceYaw;
        if (sd < animDist) s.model.update(dt, 0, this.concertLive ? { dance: 0.78 } : { wave: true });
      } else if (s.name === 'Nisa' && this.enesYardTarget && s.pathIdx >= s.path.length) {
        s.model.root.position.copy(s.pos);
        const faceYaw = Math.atan2(-(this.enesYardTarget.x - s.pos.x), -(this.enesYardTarget.z - s.pos.z));
        s.model.root.rotation.y = faceYaw;
        if (sd < animDist) s.model.update(dt, 0, { wave: true });
        this.nisaEnesBubbleTimer -= dt;
        if (this.nisaEnesBubbleTimer <= 0 && sd < 22) {
          const nisaFanLines = [
            'İnanamıyorum Enes Batur okulumuzda! Hemen yanına geldim!! ✨',
            'Enes Abi tişörtümü gördün mü?! Bir fotoğraf daha çekinelim mi? 📸',
            'Arkadaşlar koşun bahçeye, Enes Batur sürpriz ziyarete geldi!! ❤️',
          ];
          const text = nisaFanLines[this.nisaEnesLineIdx % nisaFanLines.length];
          this.nisaEnesLineIdx += 1;
          this.nisaEnesBubbleTimer = 5.6;
          this.showBubble('Nisa', text, '#e11d48', new THREE.Vector3(s.pos.x, s.pos.y + 2.0, s.pos.z));
        }
      } else if (s.pathIdx < s.path.length) {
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
          if (sd < 45) s.model.update(dt, walkSpd, {});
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
          if (sd < 45) s.model.update(dt, playSpd, {});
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
              tx = THREE.MathUtils.clamp(tx, 21.8, 27.3);
              tz = THREE.MathUtils.clamp(tz, -19.8, -11.4);
            }
            s.recessTarget.set(tx, s.recessHome.y, tz);
          }
        }
      } else if (s.seated) {
        s.model.root.position.copy(s.seatPos);
        s.model.root.rotation.y = 0;
        if (sd < 18) s.model.update(dt, 0, { sit: true });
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
