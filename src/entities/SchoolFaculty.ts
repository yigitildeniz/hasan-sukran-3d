import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { CharacterModel, type CharacterLook } from './Character';
import { nameTagTexture } from '../world/textures';

export type FacultyBranch =
  | 'Türkçe'
  | 'Matematik'
  | 'Fen Bilimleri'
  | 'Sosyal Bilgiler'
  | 'İngilizce'
  | 'Din Kültürü'
  | 'Bilişim Teknolojileri'
  | 'Beden Eğitimi'
  | 'Görsel / Geleneksel Sanatlar'
  | 'Müzik'
  | 'Teknoloji ve Tasarım';

interface RawFacultyDef {
  name: string;
  gender: 'F' | 'M';
  branch: FacultyBranch;
  x: number;
  y: number;
  z: number;
  yaw: number;
  sit?: boolean;
}

interface FacultyRuntime {
  id: string;
  name: string;
  branch: FacultyBranch;
  accent: string;
  pos: THREE.Vector3;
  yaw: number;
  sit: boolean;
  model: CharacterModel;
  tag: THREE.Sprite | null;
  line: string;
}

const BRANCH_COLORS: Record<FacultyBranch, string> = {
  Türkçe: '#ef4444',
  Matematik: '#38bdf8',
  'Fen Bilimleri': '#22c55e',
  'Sosyal Bilgiler': '#f59e0b',
  İngilizce: '#a78bfa',
  'Din Kültürü': '#34d399',
  'Bilişim Teknolojileri': '#06b6d4',
  'Beden Eğitimi': '#f97316',
  'Görsel / Geleneksel Sanatlar': '#ec4899',
  Müzik: '#f472b6',
  'Teknoloji ve Tasarım': '#eab308',
};

const BRANCH_LINES: Record<FacultyBranch, string[]> = {
  Türkçe: [
    'Kitap okuma alışkanlığı hem derslerde hem hayatta ufkunuzu açar gençler!',
    'Paragraf sorularında ana düşünceyi yakalamak için metni dikkatle okuyun.',
    'Güzel Türkçemizi özenli ve doğru kullanalım çocuklar, iyi dersler!',
  ],
  Matematik: [
    'Matematikte düzenli soru çözümü ve işlem pratiği başarının anahtarıdır!',
    'Formülleri ezberlemek yerine mantığını kavradığınızda her soru kolaylaşır.',
    'Takıldığınız soruları teneffüste sormaktan çekinmeyin çocuklar!',
  ],
  'Fen Bilimleri': [
    'Doğayı ve çevremizi gözlemlemek Fen Bilimleri’nin ilk adımıdır!',
    'Deney ve gözlem yaparak öğrendiğiniz bilgileri asla unutmazsınız.',
    'Bilim fuarı projelerinizi merakla bekliyoruz gençler!',
  ],
  'Sosyal Bilgiler': [
    'Tarihimizi ve coğrafyamızı iyi bilmek geleceğe ışık tutar çocuklar!',
    'Harita okuma ve vatandaşlık bilinci günlük hayatta hep yanınızdadır.',
    'Okulumuza ve çevremize karşı sorumluluklarımızı unutmayalım!',
  ],
  İngilizce: [
    'Hello! Her gün birkaç yeni İngilizce kelime tekrar etmeyi unutmayın!',
    'Practice makes perfect! İngilizce konuşmaktan hiç çekinmeyin gençler.',
    'Have a great day at Hasan Şükran Saruhan Secondary School!',
  ],
  'Din Kültürü': [
    'Güzel ahlak, saygı ve yardımlaşma okulumuzu çok daha huzurlu kılar.',
    'Arkadaşlarımıza karşı her zaman kırıcı olmadan, nezaketle yaklaşalım.',
    'Hayırlı ve verimli dersler diliyorum evladım!',
  ],
  'Bilişim Teknolojileri': [
    'Bilişim laboratuvarımızda algoritma ve kodlama çalışmalarımız tam gaz sürüyor!',
    'Dijital dünyada güvenli şifre ve bilinçli internet kullanımı çok önemli.',
    '3D oyunlar ve yazılımlar hep temiz algoritmalarla başlar gençler!',
  ],
  'Beden Eğitimi': [
    'Sağlam kafa sağlam vücutta bulunur! Sahada ısınmadan koşmayın gençler.',
    'Maçlarda her zaman centilmenlik ve takım ruhu ön planda olsun!',
    'Basketbol ve futbol sahasında enerjinizi sporla değerlendirin!',
  ],
  'Görsel / Geleneksel Sanatlar': [
    'Sanat bakmakla görmek arasındaki farktır; hayal gücünüzü özgür bırakın!',
    'Renk uyumu ve perspektif çalışmalarınızı koridor panosunda sergileyeceğiz.',
    'Geleneksel sanatlarımız kültürümüzün en zarif mirasıdır çocuklar.',
  ],
  Müzik: [
    'Müzik ruhun gıdasıdır! Ritim ve nefes çalışmalarımıza devam ediyoruz.',
    'Okul koromuz bu dönem harika şarkılar hazırlıyor!',
  ],
  'Teknoloji ve Tasarım': [
    'Günlük hayattaki bir sorunu fark etmek her yeni buluşun başlangıcıdır!',
    'Tasarım atölyesi projelerinizde özgün ve işlevsel fikirler üretin gençler.',
    'Maket ve prototip yaparken malzeme güvenliğine dikkat edelim!',
  ],
};

const FEMALE_TOPS = ['#1e4e68', '#7c3f58', '#2e6b5e', '#4c4688', '#8a4b38', '#335c67', '#6d4c7d', '#2b5876'];
const MALE_TOPS = ['#1f2d42', '#2c3e50', '#3b4252', '#2f4842', '#4a3b32', '#27364b', '#374151', '#1e3a5f'];
const HAIR_TONES = ['#221915', '#3b2618', '#4f3220', '#1a1715', '#5c3c24', '#2e241f', '#423934'];
const SKIN_TONES = ['#e7bc9d', '#e2b28f', '#ecc5a8', '#dca983', '#e5b898'];

function makeFacultyLook(name: string, gender: 'F' | 'M', branch: FacultyBranch, idx: number): CharacterLook {
  let h = idx * 17;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  const abs = Math.abs(h);
  const skin = SKIN_TONES[abs % SKIN_TONES.length];
  const hair = HAIR_TONES[(abs >> 2) % HAIR_TONES.length];
  const isPE = branch === 'Beden Eğitimi';
  const builds = ['slim', 'regular', 'athletic', 'stocky'] as const;
  const exprs = ['warm', 'cheerful', 'serious', 'cool'] as const;
  const fHairs = ['wavy_long', 'bun', 'ponytail', 'long'] as const;
  const mHairs = ['parted', 'short', 'curly', 'parted', 'short', 'balding'] as const;
  const props = ['book', 'coffee', 'clipboard', undefined] as const;

  if (gender === 'F') {
    return {
      skin,
      hair,
      hairStyle: isPE ? 'ponytail' : fHairs[abs % fHairs.length],
      top: isPE ? '#c2410c' : FEMALE_TOPS[abs % FEMALE_TOPS.length],
      topStyle: isPE ? 'hoodie' : abs % 3 === 0 ? 'sweater' : 'jacket',
      shirt: '#f8fafc',
      accent: isPE ? '#ffffff' : BRANCH_COLORS[branch],
      bottom: '#252c3b',
      shoes: isPE ? '#f8fafc' : '#1f1a18',
      glasses: abs % 4 === 0 && !isPE,
      scale: 0.92 + (abs % 5) * 0.012,
      build: isPE ? 'athletic' : builds[abs % 3],
      expression: exprs[abs % exprs.length],
      accessory: isPE ? 'whistle' : props[abs % props.length],
    };
  }
  return {
    skin,
    hair,
    hairStyle: isPE ? 'short' : mHairs[abs % mHairs.length],
    top: isPE ? '#1d4ed8' : MALE_TOPS[abs % MALE_TOPS.length],
    topStyle: isPE ? 'hoodie' : abs % 2 === 0 ? 'suit' : 'jacket',
    shirt: '#f8fafc',
    tie: !isPE && abs % 2 === 0 ? '#8c2d2d' : undefined,
    accent: isPE ? '#facc15' : BRANCH_COLORS[branch],
    bottom: '#1f2837',
    shoes: isPE ? '#f8fafc' : '#181512',
    glasses: abs % 4 === 1 && !isPE,
    mustache: abs % 3 === 0 ? hair : undefined,
    scale: 0.97 + (abs % 5) * 0.012,
    build: isPE ? 'athletic' : builds[(abs >> 1) % builds.length],
    expression: exprs[(abs >> 2) % exprs.length],
    accessory: isPE ? 'whistle' : props[(abs >> 1) % props.length],
  };
}

const F1 = 0.6; // 1. Kat (Zemin)

/**
 * All 78 additional faculty members of Hasan Şükran Saruhan Ortaokulu
 * (complementing Okul Müdürü Mehmet Sait Bildirici + the 11 active 6-G timetable teachers = 90 total).
 *
 * Clean, spacious layout:
 * - ONLY 3 Nöbetçi Öğretmen (duty teachers) patrol/stand in the corridor & yard:
 *   1) Ali Ağca (Koridor Nöbetçisi — 1. Kat Ana Koridor)
 *   2) Esin Fidanoğlu (Bahçe Nöbetçisi — Spor Sahası Kenarı)
 *   3) Fatma Uçar Erkılıç (Ön Bahçe Nöbetçisi — Giriş Yürüyüş Yolu)
 * - ALL remaining 75 teachers sit comfortably inside the enlarged Öğretmenler Odası (x: 8..34, z: -30..-21)
 *   around two full-length conference tables (zero corridor crowding, zero clipping).
 */
const DUTY_TEACHERS: Record<string, { x: number; y: number; z: number; yaw: number }> = {
  'Ali Ağca': { x: -10.5, y: F1, z: -18.0, yaw: 0 }, // Koridor Nöbetçisi
  'Esin Fidanoğlu': { x: -23.2, y: 0, z: 6.5, yaw: Math.PI / 2 }, // Bahçe / Saha Nöbetçisi
  'Fatma Uçar Erkılıç': { x: -4.8, y: 0, z: 18.0, yaw: Math.PI }, // Ön Bahçe Nöbetçisi
};

const LOUNGE_SEAT_SLOTS: { x: number; y: number; z: number; yaw: number; sit: boolean }[] = (() => {
  const slots: { x: number; y: number; z: number; yaw: number; sit: boolean }[] = [];
  // Table A North (slots 11..21; slots 0..10 are reserved for Classroom6G's 11 timetable teachers)
  for (let i = 11; i < 22; i++) slots.push({ x: 9.75 + i * 1.08, y: F1, z: -28.8, yaw: Math.PI, sit: true });
  // Table A South (slots 0..21)
  for (let i = 0; i < 22; i++) slots.push({ x: 9.75 + i * 1.08, y: F1, z: -27.1, yaw: 0, sit: true });
  // Table B North (slots 0..21)
  for (let i = 0; i < 22; i++) slots.push({ x: 9.75 + i * 1.08, y: F1, z: -24.8, yaw: Math.PI, sit: true });
  // Table B South (slots 2..21; slots 0..1 stay open for the doorway at x=9.5..11.3)
  for (let i = 2; i < 22; i++) slots.push({ x: 9.75 + i * 1.08, y: F1, z: -23.1, yaw: 0, sit: true });
  return slots;
})();

const FACULTY_BASE: { name: string; gender: 'F' | 'M'; branch: FacultyBranch }[] = [
  // Bilişim Teknolojileri (2 + Kemal Yıldırım)
  { name: 'Çağla Yıldırım', gender: 'F', branch: 'Bilişim Teknolojileri' },
  { name: 'Osman Kaya', gender: 'M', branch: 'Bilişim Teknolojileri' },
  // Beden Eğitimi (4 + Ebruhan Parlar)
  { name: 'Esin Fidanoğlu', gender: 'F', branch: 'Beden Eğitimi' },
  { name: 'Hüseyin Özyürek', gender: 'M', branch: 'Beden Eğitimi' },
  { name: 'Tuğrul Özdemir', gender: 'M', branch: 'Beden Eğitimi' },
  { name: 'Yılmaz Genç', gender: 'M', branch: 'Beden Eğitimi' },
  // Görsel / Geleneksel Sanatlar (2 + Muharrem Mutaf & Yeşim Atasoy Ervan)
  { name: 'Başak Aygüneş Küçükşağır', gender: 'F', branch: 'Görsel / Geleneksel Sanatlar' },
  { name: 'Tuğba Yücel', gender: 'F', branch: 'Görsel / Geleneksel Sanatlar' },
  // Müzik (1 + Yasemin Topal)
  { name: 'Nurseli Özbay', gender: 'F', branch: 'Müzik' },
  // Teknoloji ve Tasarım (5)
  { name: 'Ali Ünal', gender: 'M', branch: 'Teknoloji ve Tasarım' },
  { name: 'Engin Altundaşar', gender: 'M', branch: 'Teknoloji ve Tasarım' },
  { name: 'Funda Arıbaş', gender: 'F', branch: 'Teknoloji ve Tasarım' },
  { name: 'Meliha Ertürk', gender: 'F', branch: 'Teknoloji ve Tasarım' },
  { name: 'Nurdan Hakalmaz', gender: 'F', branch: 'Teknoloji ve Tasarım' },
  // Türkçe (16 + Ergün Sevmez)
  { name: 'Ahu Tunçel', gender: 'F', branch: 'Türkçe' },
  { name: 'Altın Çevik Kabakoğlu', gender: 'F', branch: 'Türkçe' },
  { name: 'Ayşe Gülay Öztürk', gender: 'F', branch: 'Türkçe' },
  { name: 'Ayşe Konak', gender: 'F', branch: 'Türkçe' },
  { name: 'Başak Özdemir', gender: 'F', branch: 'Türkçe' },
  { name: 'Funda Arslan', gender: 'F', branch: 'Türkçe' },
  { name: 'Hanife Mermer', gender: 'F', branch: 'Türkçe' },
  { name: 'Mehmet Öztürk', gender: 'M', branch: 'Türkçe' },
  { name: 'Mehmet Yüksek', gender: 'M', branch: 'Türkçe' },
  { name: 'Melek Koyuncu Gürlek', gender: 'F', branch: 'Türkçe' },
  { name: 'Nuray Işık', gender: 'F', branch: 'Türkçe' },
  { name: 'Özlem Tekin', gender: 'F', branch: 'Türkçe' },
  { name: 'Recep Özcan', gender: 'M', branch: 'Türkçe' },
  { name: 'Sevda Demirci', gender: 'F', branch: 'Türkçe' },
  { name: 'Sevilay Cinkaya', gender: 'F', branch: 'Türkçe' },
  { name: 'Zeki Marakoğlu', gender: 'M', branch: 'Türkçe' },
  // Matematik (15 + Mehrican Kırçiçek Karlıdağ)
  { name: 'Ahmet Furkan Özgül', gender: 'M', branch: 'Matematik' },
  { name: 'Derya Alban', gender: 'F', branch: 'Matematik' },
  { name: 'Fatma Özdemir', gender: 'F', branch: 'Matematik' },
  { name: 'Filiz Yumma', gender: 'F', branch: 'Matematik' },
  { name: 'Gencel Paksoy', gender: 'M', branch: 'Matematik' },
  { name: 'Güler Tiryaki', gender: 'F', branch: 'Matematik' },
  { name: 'İlhan Kaymak', gender: 'M', branch: 'Matematik' },
  { name: 'İshak Demirdağ', gender: 'M', branch: 'Matematik' },
  { name: 'Mehmet Salan', gender: 'M', branch: 'Matematik' },
  { name: 'Mustafa Özcan', gender: 'M', branch: 'Matematik' },
  { name: 'Özge Akyürek Yıldırım', gender: 'F', branch: 'Matematik' },
  { name: 'Rümeysa Karakaya', gender: 'F', branch: 'Matematik' },
  { name: 'Sahra Ünal', gender: 'F', branch: 'Matematik' },
  { name: 'Yeşim Çam', gender: 'F', branch: 'Matematik' },
  { name: 'Zafer Güreş', gender: 'M', branch: 'Matematik' },
  // Fen Bilimleri (11 + Yasemin Dündar)
  { name: 'Abdülkadir İmyan', gender: 'M', branch: 'Fen Bilimleri' },
  { name: 'Aygül Polat', gender: 'F', branch: 'Fen Bilimleri' },
  { name: 'Aysun Yaman', gender: 'F', branch: 'Fen Bilimleri' },
  { name: 'Ayşenur Melike Koltukçu', gender: 'F', branch: 'Fen Bilimleri' },
  { name: 'Çağlayan Evecen', gender: 'M', branch: 'Fen Bilimleri' },
  { name: 'Fatma Karslı Ertan', gender: 'F', branch: 'Fen Bilimleri' },
  { name: 'Meryem Acar', gender: 'F', branch: 'Fen Bilimleri' },
  { name: 'Nergiz Söker', gender: 'F', branch: 'Fen Bilimleri' },
  { name: 'Nilgün Yerli', gender: 'F', branch: 'Fen Bilimleri' },
  { name: 'Nuray Aydın', gender: 'F', branch: 'Fen Bilimleri' },
  { name: 'Özgür Şanver', gender: 'M', branch: 'Fen Bilimleri' },
  // Sosyal Bilgiler (7 + Derya Değirmenci)
  { name: 'Fatma Gezer', gender: 'F', branch: 'Sosyal Bilgiler' },
  { name: 'Fatma Uçar Erkılıç', gender: 'F', branch: 'Sosyal Bilgiler' },
  { name: 'Muammer Güngör', gender: 'M', branch: 'Sosyal Bilgiler' },
  { name: 'Özgür Duman', gender: 'M', branch: 'Sosyal Bilgiler' },
  { name: 'Saniye Budak', gender: 'F', branch: 'Sosyal Bilgiler' },
  { name: 'Tuba Çalık Demirel', gender: 'F', branch: 'Sosyal Bilgiler' },
  { name: 'Yeter Kesici', gender: 'F', branch: 'Sosyal Bilgiler' },
  // İngilizce (9 + Fatma Doğan)
  { name: 'Ali Ağca', gender: 'M', branch: 'İngilizce' },
  { name: 'Banu Gök', gender: 'F', branch: 'İngilizce' },
  { name: 'Burcu Çorumlu', gender: 'F', branch: 'İngilizce' },
  { name: 'Esra Topal', gender: 'F', branch: 'İngilizce' },
  { name: 'Hatice Vural', gender: 'F', branch: 'İngilizce' },
  { name: 'Nazlı Cebeci', gender: 'F', branch: 'İngilizce' },
  { name: 'Neslihan Aslantatar', gender: 'F', branch: 'İngilizce' },
  { name: 'Sabriye Yıldız', gender: 'F', branch: 'İngilizce' },
  { name: 'Sibel Sayın', gender: 'F', branch: 'İngilizce' },
  // Din Kültürü (6 + Semiha Şentürk)
  { name: 'Alime Çiçekli', gender: 'F', branch: 'Din Kültürü' },
  { name: 'Emine Uzun', gender: 'F', branch: 'Din Kültürü' },
  { name: 'Esma Kocabaş', gender: 'F', branch: 'Din Kültürü' },
  { name: 'Muammer Duyar', gender: 'M', branch: 'Din Kültürü' },
  { name: 'Şeyma Uğur', gender: 'F', branch: 'Din Kültürü' },
  { name: 'Vildan Ünlüsoy', gender: 'F', branch: 'Din Kültürü' },
];

const FACULTY_ROSTER: RawFacultyDef[] = (() => {
  let slotIdx = 0;
  return FACULTY_BASE.map((base) => {
    const duty = DUTY_TEACHERS[base.name];
    if (duty) {
      return { ...base, ...duty, sit: false };
    }
    const slot = LOUNGE_SEAT_SLOTS[slotIdx % LOUNGE_SEAT_SLOTS.length];
    slotIdx += 1;
    return { ...base, x: slot.x, y: slot.y, z: slot.z, yaw: slot.yaw, sit: slot.sit };
  });
})();

/**
 * High-performance Campus Faculty Manager:
 * - Renders ONLY teachers on the player's current floor (`|dy| < 2.2m`) and within `34m` (Distance Culling).
 * - Lazily generates 3D `nameTagTexture` sprites ONLY when the player first approaches within `12m`,
 *   showing crisp Name + Branch tags within `6.8m` to avoid mobile GPU & canvas bloat.
 * - Uses shared `CharacterModel` geometry/material caches with shadow-casting disabled on distant NPCs.
 */
export class SchoolFaculty {
  readonly root = new THREE.Group();
  private readonly members: FacultyRuntime[] = [];

  constructor(scene: THREE.Scene) {
    FACULTY_ROSTER.forEach((spec, idx) => {
      const look = makeFacultyLook(spec.name, spec.gender, spec.branch, idx);
      const model = new CharacterModel(look);
      const pos = new THREE.Vector3(spec.x, spec.y, spec.z);
      model.root.position.copy(pos);
      model.root.rotation.y = spec.yaw;
      model.root.visible = false; // culled until player is on same floor & within range
      model.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = false;
          m.receiveShadow = true;
        }
      });
      model.update(0.016, 0, { sit: !!spec.sit });
      this.root.add(model.root);

      const lines = BRANCH_LINES[spec.branch];
      const slug = spec.name
        .toLocaleLowerCase('tr-TR')
        .replace(/[^a-z0-9ğüşıöç]+/g, '_');

      this.members.push({
        id: `teacher_${slug}`,
        name: spec.name,
        branch: spec.branch,
        accent: BRANCH_COLORS[spec.branch],
        pos,
        yaw: spec.yaw,
        sit: !!spec.sit,
        model,
        tag: null,
        line: lines[idx % lines.length],
      });
    });

    scene.add(this.root);
  }

  private ensureTag(m: FacultyRuntime): THREE.Sprite {
    if (!m.tag) {
      m.tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nameTagTexture(m.name, m.branch, m.accent),
          transparent: true,
          depthTest: false,
        }),
      );
      m.tag.scale.set(1.68, 0.41, 1);
      m.tag.position.set(0, m.sit ? 1.82 : 2.12, 0);
      m.tag.renderOrder = 12;
      m.model.root.add(m.tag);
    }
    return m.tag;
  }

  update(dt: number, playerPos: THREE.Vector3): void {
    // Coarse campus check + indoor culling: hide interior lounge teachers when outdoors, keep yard/PE teachers visible up to 250u
    const indoors = playerPos.y >= 0.3 && playerPos.z < -15.5 && playerPos.x < 35 && playerPos.x > -42;
    if (playerPos.x < -250 || playerPos.x > 250 || playerPos.z < -250 || playerPos.z > 250) {
      if (this.root.visible) this.root.visible = false;
      return;
    }
    this.root.visible = true;

    const cullD2 = CONFIG.graphics.isMobile ? 55 * 55 : 95 * 95;
    const detailD2 = CONFIG.graphics.isMobile ? 11 * 11 : 16 * 16;
    const animD2 = CONFIG.graphics.isMobile ? 22 * 22 : 34 * 34;

    for (let i = 0; i < this.members.length; i++) {
      const m = this.members[i];
      // Strict floor & indoor culling: hide interior teachers while player is outdoors in the yard!
      const sameFloor = Math.abs(playerPos.y - m.pos.y) < 2.25;
      const teacherIndoors = m.pos.y >= 0.3 && m.pos.z < -15.8;
      if (!sameFloor || (teacherIndoors && !indoors)) {
        if (m.model.root.visible) m.model.root.visible = false;
        continue;
      }

      const dx = playerPos.x - m.pos.x;
      const dz = playerPos.z - m.pos.z;
      const d2 = dx * dx + dz * dz;

      if (d2 > cullD2) {
        if (m.model.root.visible) m.model.root.visible = false;
        continue;
      }
      m.model.root.visible = true;
      m.model.setDetailVisible(d2 < detailD2);

      // Lazy nameplate creation within 8.5m (72.25), visible within 3.6m (12.96) so labels never pile up!
      if (d2 < 72.25) {
        const tag = this.ensureTag(m);
        tag.visible = d2 < 12.96;
      } else if (m.tag) {
        m.tag.visible = false;
      }

      // Animate & gently face player only when nearby for smooth FPS
      if (d2 < animD2) {
        if (!m.sit && d2 < 36) {
          const target = Math.atan2(-dx, -dz);
          const diff = THREE.MathUtils.euclideanModulo(target - m.model.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
          m.model.root.rotation.y += diff * (1 - Math.exp(-dt * 4.5));
        }
        m.model.update(dt, 0, { sit: m.sit, wave: !m.sit && d2 < 22 && d2 > 3.2 });
      }
    }
  }

  /** Gentle non-lethal separation from nearby same-floor teachers. */
  separatePlayer(playerPos: THREE.Vector3): void {
    const minR = 0.64;
    for (let i = 0; i < this.members.length; i++) {
      const p = this.members[i].pos;
      if (Math.abs(playerPos.y - p.y) > 1.2) continue;
      const dx = playerPos.x - p.x;
      const dz = playerPos.z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 1e-6 && d2 < minR * minR) {
        const d = Math.sqrt(d2);
        const push = minR - d;
        playerPos.x += (dx / d) * push;
        playerPos.z += (dz / d) * push;
      }
    }
  }

  /** Proximity lookup for Gemini AI chat & [E] interaction across all 78 distributed teachers. */
  getNearestChatNpc(
    playerPos: THREE.Vector3,
    maxDist = 3.4,
  ): { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null {
    let best: { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null = null;
    for (let i = 0; i < this.members.length; i++) {
      const m = this.members[i];
      if (Math.abs(playerPos.y - m.pos.y) > 1.5) continue;
      const d = Math.hypot(playerPos.x - m.pos.x, playerPos.z - m.pos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = {
          id: m.id,
          name: `${m.name} (${m.branch})`,
          color: m.accent,
          dist: d,
          getPos: () => m.pos,
        };
      }
    }
    return best;
  }
}
