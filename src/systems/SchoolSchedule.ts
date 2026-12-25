import type { CharacterLook } from '../entities/Character';
import schedulesJson from '../data/schedules.json';

export interface OfficialLessonSlot {
  period: number;
  start: string;
  end: string;
  code: string;
  subject: string;
  teacher: string;
  isPE: boolean;
}

export interface OfficialClassSchedule {
  className: string;
  homeroomTeacher: string;
  weeklyHours: number;
  days: Record<string, OfficialLessonSlot[]>;
}

interface SchedulesDatabase {
  schoolName: string;
  principal: string;
  effectiveDate: string;
  periods: Array<{ period: number; start: string; end: string }>;
  lunchBreak: { start: string; end: string };
  classes: Record<string, OfficialClassSchedule>;
}

export const SCHEDULES_DB = schedulesJson as SchedulesDatabase;

export type TeacherId =
  | 'mihrican'
  | 'semiha'
  | 'derya'
  | 'yasemin_d'
  | 'yesim'
  | 'fatma'
  | 'ebruhan'
  | 'yasemin_t'
  | 'ergun'
  | 'kemal'
  | 'muharrem';

export interface TeacherDef {
  id: TeacherId;
  name: string;
  gender: 'female' | 'male';
  subjectLabel: string;
  accent: string;
  look: CharacterLook;
}

export interface CourseDef {
  code: string;
  name: string;
  teacherId: TeacherId;
  boardLines: [string, string, string];
  teacherLines: [string, string, string];
  studentReaction: string;
}

export interface ScheduleSnapshot {
  dayName: string;
  timeText: string;
  dayPhase: 'Sabah' | 'Öğle' | 'İkindi' | 'Akşam' | 'Gece';
  timeScale: number;
  period: number; // 1..7
  isRecess: boolean;
  isLunchBreak: boolean;
  isPE: boolean;
  isSchoolHours: boolean;
  eveningBusActive: boolean;
  course: CourseDef;
  teacher: TeacherDef;
  nextCourse: CourseDef;
  minutesLeft: number;
}

export const DAYS_TR = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'] as const;

/** Gender-accurate teacher definitions (8 female, 3 male). */
export const TEACHERS: Record<TeacherId, TeacherDef> = {
  // ---- Kadın Öğretmenler
  mihrican: {
    id: 'mihrican',
    name: 'Mehrican Kırçiçek Karlıdağ',
    gender: 'female',
    subjectLabel: 'Matematik',
    accent: '#38bdf8',
    look: {
      skin: '#e7bc9e', hair: '#3d261a', hairStyle: 'wavy_long', top: '#1d4f6b', topStyle: 'jacket',
      shirt: '#f6f2e8', bottom: '#252b38', shoes: '#1f1a18', glasses: true, scale: 0.95,
      build: 'slim', expression: 'warm', accessory: 'book', accent: '#38bdf8',
    },
  },
  semiha: {
    id: 'semiha',
    name: 'Semiha Şentürk',
    gender: 'female',
    subjectLabel: 'Din Kültürü ve Ahlak Bilgisi',
    accent: '#34d399',
    look: {
      skin: '#e9c2a4', hair: '#4a3121', hairStyle: 'bun', top: '#2f6f5e', topStyle: 'jacket',
      shirt: '#f7f4ec', bottom: '#2b303a', shoes: '#221d1a', scale: 0.94,
      build: 'regular', expression: 'warm', accessory: 'book', accent: '#34d399',
    },
  },
  derya: {
    id: 'derya',
    name: 'Derya Değirmenci',
    gender: 'female',
    subjectLabel: 'Sosyal Bilgiler • Ahlak ve Vatandaşlık',
    accent: '#f59e0b',
    look: {
      skin: '#e8bea0', hair: '#5a3520', hairStyle: 'wavy_long', top: '#8c3f4a', topStyle: 'jacket',
      shirt: '#fff9f0', bottom: '#2c3140', shoes: '#251e1b', scale: 0.95,
      build: 'regular', expression: 'cheerful', accessory: 'clipboard',
    },
  },
  yasemin_d: {
    id: 'yasemin_d',
    name: 'Yasemin Dündar',
    gender: 'female',
    subjectLabel: 'Fen Bilimleri',
    accent: '#22c55e',
    look: {
      skin: '#ecc6a9', hair: '#4f2f1e', hairStyle: 'ponytail', top: '#f1f5f9', topStyle: 'jacket',
      shirt: '#dbeafe', bottom: '#273449', shoes: '#1e2430', glasses: true, scale: 0.95,
      build: 'slim', expression: 'cheerful', accessory: 'clipboard', accent: '#22c55e',
    },
  },
  yesim: {
    id: 'yesim',
    name: 'Yeşim Atasoy Ervan',
    gender: 'female',
    subjectLabel: 'Görsel / Geleneksel Sanatlar',
    accent: '#ec4899',
    look: {
      skin: '#edc8ac', hair: '#6b4423', hairStyle: 'wavy_long', top: '#7c4d8b', topStyle: 'jacket',
      shirt: '#ffffff', bottom: '#2b2d3c', shoes: '#231c1a', scale: 0.94,
      build: 'slim', expression: 'warm', accessory: 'coffee',
    },
  },
  fatma: {
    id: 'fatma',
    name: 'Fatma Doğan',
    gender: 'female',
    subjectLabel: 'İngilizce',
    accent: '#a78bfa',
    look: {
      skin: '#e6ba9c', hair: '#2a1b14', hairStyle: 'bun', top: '#3b4e8c', topStyle: 'jacket',
      shirt: '#f8fafc', bottom: '#252936', shoes: '#1e1b18', scale: 0.95,
      build: 'regular', expression: 'cheerful', accessory: 'book', accent: '#a78bfa',
    },
  },
  ebruhan: {
    id: 'ebruhan',
    name: 'Ebruhan Parlar',
    gender: 'female',
    subjectLabel: 'Beden Eğitimi ve Spor',
    accent: '#f97316',
    look: {
      skin: '#e4b795', hair: '#3a2216', hairStyle: 'ponytail', top: '#d9532f', topStyle: 'hoodie',
      accent: '#ffffff', bottom: '#1f2937', shoes: '#f8fafc', scale: 0.96,
      build: 'athletic', expression: 'excited', accessory: 'whistle',
    },
  },
  yasemin_t: {
    id: 'yasemin_t',
    name: 'Yasemin Topal',
    gender: 'female',
    subjectLabel: 'Müzik',
    accent: '#f472b6',
    look: {
      skin: '#ecc5a7', hair: '#522e1d', hairStyle: 'wavy_long', top: '#b8426e', topStyle: 'sweater',
      shirt: '#fff5f7', bottom: '#2c2f3d', shoes: '#221d1a', scale: 0.94,
      build: 'slim', expression: 'cheerful', accessory: 'book', accent: '#f472b6',
    },
  },

  // ---- Erkek Öğretmenler
  ergun: {
    id: 'ergun',
    name: 'Ergün Sevmez',
    gender: 'male',
    subjectLabel: 'Türkçe',
    accent: '#ef4444',
    look: {
      skin: '#dca882', hair: '#2c2623', hairStyle: 'parted', top: '#2b3a55', topStyle: 'suit',
      shirt: '#f8fafc', tie: '#9e2a2b', bottom: '#222b3d', shoes: '#191512', mustache: '#2c2623', scale: 1.0,
      build: 'regular', expression: 'warm', accessory: 'book', accent: '#ef4444',
    },
  },
  kemal: {
    id: 'kemal',
    name: 'Kemal Yıldırım',
    gender: 'male',
    subjectLabel: 'Bilişim Teknolojileri ve Yazılım',
    accent: '#06b6d4',
    look: {
      skin: '#dfae89', hair: '#1d1b1a', hairStyle: 'curly', top: '#1e3a4c', topStyle: 'jacket',
      shirt: '#e0f2fe', bottom: '#272c36', shoes: '#1b1d22', glasses: true, scale: 1.01,
      build: 'athletic', expression: 'cool', accessory: 'coffee',
    },
  },
  muharrem: {
    id: 'muharrem',
    name: 'Muharrem Mutaf',
    gender: 'male',
    subjectLabel: 'Görsel Sanatlar',
    accent: '#eab308',
    look: {
      skin: '#d8a57f', hair: '#4a4643', hairStyle: 'parted', top: '#4f5d42', topStyle: 'sweater',
      shirt: '#f5f1e6', bottom: '#36322b', shoes: '#241e18', mustache: '#4a4643', scale: 0.99,
      build: 'regular', expression: 'warm', accessory: 'clipboard',
    },
  },
};

/** All 14 courses in the 6-G curriculum. */
export const COURSES: Record<string, CourseDef> = {
  MAT6: {
    code: 'MAT6',
    name: 'Matematik',
    teacherId: 'mihrican',
    boardLines: ['1) Kesirler: 3/4 + 1/8 = 7/8', '2) Denklem: 2x + 6 = 14  →  x = 4', 'Ödev: Ders Kitabı s. 112 (1–10)'],
    teacherLines: [
      'Çocuklar kesirlerde payda eşitlemeyi unutmayın: 3/4 + 1/8 = 7/8!',
      'Tahtadaki 2x + 6 = 14 denklemini kim çözmek ister? Evet, x = 4!',
      '6-G matematikte harikasınız, ödev sayfa 112 unutulmasın!',
    ],
    studentReaction: 'Mihrican hoca kesirleri çok net anlatıyor, deftere hemen geçtim!',
  },
  'MAT/B6': {
    code: 'MAT/B6',
    name: 'Matematik Uygulamaları',
    teacherId: 'mihrican',
    boardLines: ['Problem Çözme Atölyesi', 'Oran-Orantı: 3 kalem ₺60 ise 5 kalem = ?', 'Grup Çalışması: Akıl Oyunları'],
    teacherLines: [
      'Matematik uygulamalarında pratik düşünme zamanı! Orantıyı kuralım.',
      'Sıra arkadaşınızla birlikte problemi tartışabilirsiniz, sessizce!',
      'Harika çözüm! Günlük hayattan örneklerle pekiştiriyoruz.',
    ],
    studentReaction: 'Matematik Uygulamaları problem soruları eğlenceli, sıra arkadaşımla çözüyoruz!',
  },
  REH6: {
    code: 'REH6',
    name: 'Rehberlik',
    teacherId: 'mihrican',
    boardLines: ['Verimli Ders Çalışma Planı', 'Hedef Belirleme ve Zaman Yönetimi', 'Sınıf İçi İletişim & Empati'],
    teacherLines: [
      'Rehberlik saatimizde haftalık çalışma planlarımızı konuşuyoruz.',
      'Arkadaşlarımızı dinlemek ve empati kurmak en büyük gücümüzdür.',
      'Kendinize küçük ve ulaşılabilir hedefler koyun, 6-G başarır!',
    ],
    studentReaction: 'Rehberlik dersinde haftalık plan çıkardık, çok iyi geldi!',
  },
  'DİN6': {
    code: 'DİN6',
    name: 'Din Kültürü ve Ahlak Bilgisi',
    teacherId: 'semiha',
    boardLines: ['Konu: Yardımlaşma ve Paylaşma', 'Güzel Ahlak ve Doğruluk İlkeleri', 'Etkinlik: Günlük İyilik Örnekleri'],
    teacherLines: [
      'Çocuklar, yardımlaşma ve paylaşma toplumumuzu güçlü kılar.',
      'Güzel ahlak önce sınıfımızda birbirimize saygıyla başlar.',
      'Defterlerinize bir iyilik örneği yazalım, sonra paylaşacağız.',
    ],
    studentReaction: 'Semiha hoca çok sakin ve güzel anlatıyor, dinlemesi huzurlu.',
  },
  SOS6: {
    code: 'SOS6',
    name: 'Sosyal Bilgiler',
    teacherId: 'derya',
    boardLines: ['Ünite: Anadolu Medeniyetleri', 'Ankara ve Çevresinin Tarihi Coğrafyası', 'Harita Okuma: Ölçek ve Yönler'],
    teacherLines: [
      'Anadolu tarih boyunca pek çok büyük medeniyete ev sahipliği yaptı.',
      'Haritada yönleri ve ölçeği doğru okumayı tekrar edelim.',
      'Etimesgut ve Ankara’nın tarihini araştıran var mı çocuklar?',
    ],
    studentReaction: 'Derya hoca harita açtı, Anadolu uygarlıklarını işliyoruz!',
  },
  AVE6: {
    code: 'AVE6',
    name: 'Ahlak ve Vatandaşlık',
    teacherId: 'derya',
    boardLines: ['Haklarımız ve Sorumluluklarımız', 'Ortak Yaşam Alanlarına Saygı', 'Demokratik Katılım ve Kurallar'],
    teacherLines: [
      'Okulumuz ve mahallemiz hepimizin ortak alanı; korumak sorumluluğumuz.',
      'Haklarımızı bilmek kadar başkalarının haklarına saygı da önemlidir.',
      'Sınıf kurallarını hep birlikte belirlemek demokrasinin temelidir.',
    ],
    studentReaction: 'Ahlak ve Vatandaşlık dersinde sınıf kurallarını konuşuyoruz.',
  },
  TRK6: {
    code: 'TRK6',
    name: 'Türkçe',
    teacherId: 'ergun',
    boardLines: ['Konu: Paragrafta Ana Düşünce', 'İsim ve Sıfat Tamlamaları', 'Okuma Saati: Kitap Özeti'],
    teacherLines: [
      'Gençler, paragrafta ana düşünceyi bulmak için son cümleye dikkat!',
      'Türkçemizi doğru ve özenli kullanalım; kitap okumayı ihmal etmeyin.',
      'Sıfat tamlamalarına günlük hayattan üç örnek kim verecek?',
    ],
    studentReaction: 'Ergün hoca tamlamaları sordu, umarım beni kaldırmaz!',
  },
  FEN6: {
    code: 'FEN6',
    name: 'Fen Bilimleri',
    teacherId: 'yasemin_d',
    boardLines: ['Ünite: Güneş Sistemi ve Tutulmalar', 'Kuvvet, Hareket ve Bileşke Kuvvet', 'Deney: Sürtünme Kuvveti Gözlemi'],
    teacherLines: [
      'Çocuklar, sürtünme kuvveti asfalt ve çimde neden farklıdır düşünelim!',
      'Güneş ve Ay tutulmalarının sırasını defterimize şema ile çizelim.',
      'Bilim merak etmekle başlar; soru sormaktan hiç çekinmeyin!',
    ],
    studentReaction: 'Yasemin Dündar hoca deney anlatıyor, Fen dersi çok ilginç!',
  },
  'GÖ.KN6': {
    code: 'GÖ.KN6',
    name: 'Görgü Kuralları ve Nezaket',
    teacherId: 'yesim',
    boardLines: ['Nezaket İfadeleri: Teşekkür & Rica', 'Sofra ve Misafirlik Adabı', 'Dijital Ortamda Saygılı İletişim'],
    teacherLines: [
      'Günaydın, teşekkür ederim ve lütfen kelimeleri her kapıyı açar.',
      'Koridorda ve kantinde sıra beklemek en temel nezaket kuralıdır.',
      'İyi bir dinleyici olmak karşımızdakine değer vermektir çocuklar.',
    ],
    studentReaction: 'Yeşim hoca nezaket kurallarını anlatıyor, kantine girerken sıraya geçeceğiz!',
  },
  YD6: {
    code: 'YD6',
    name: 'İngilizce',
    teacherId: 'fatma',
    boardLines: ['Unit 4: Weather & Emotions', 'Present Continuous: I am studying!', 'Dialogue Practice: At the Market'],
    teacherLines: [
      'Good morning 6-G! How is the weather in Etimesgut today?',
      'Repeat after me: "I am studying English in classroom 6-G!"',
      'Great pronunciation! Now practice the dialogue with your deskmate.',
    ],
    studentReaction: 'Fatma hoca İngilizce diyalog yaptırıyor: "How are you today?"',
  },
  BED6: {
    code: 'BED6',
    name: 'Beden Eğitimi ve Spor',
    teacherId: 'ebruhan',
    boardLines: ['Isınma ve Esneme Hareketleri', 'Basketbol: Pas ve Turnike Tekniği', 'Fair-Play ve Takım Ruhu'],
    teacherLines: [
      'Hazırlanın 6-G! Az sonra bahçede ısınma koşusu ve basketbol var!',
      'Sporda kazanmaktan önce fair-play ve takım dayanışması gelir.',
      'Esneme hareketlerini eksiksiz yapmadan sahaya çıkmıyoruz!',
    ],
    studentReaction: 'Ebruhan hoca bahçede basketbol oynatacak, süper!',
  },
  'MÜZ6': {
    code: 'MÜZ6',
    name: 'Müzik',
    teacherId: 'yasemin_t',
    boardLines: ['Ritim ve Tartım Çalışması (4/4)', 'Do – Re – Mi – Fa – Sol – La – Si', 'Koro: İstiklâl Marşı & Okul Şarkısı'],
    teacherLines: [
      'Hep birlikte ritim tutuyoruz: bir-ki-üç-dört, harika gidiyorsunuz!',
      'Notaları doğru sesle söyleyelim, nefes kontrolüne dikkat!',
      '6-G korosu bugün çok uyumlu, alkışlıyorum sizi!',
    ],
    studentReaction: 'Yasemin Topal hocayla ritim tutuyoruz, sınıf çok neşeli!',
  },
  BTY6: {
    code: 'BTY6',
    name: 'Bilişim Teknolojileri',
    teacherId: 'kemal',
    boardLines: ['Algoritma ve Akış Şemaları', 'Blok Tabanlı Kodlama: Döngüler', 'Güvenli İnternet ve Dijital İz'],
    teacherLines: [
      'Gençler, iyi bir oyun veya uygulama önce temiz bir algoritmayla başlar!',
      'Döngüleri kullanarak tekrar eden işleri tek blokta çözebiliriz.',
      'Şifrelerinizi kimseyle paylaşmayın, dijital güvenliğiniz her şeyden önemli!',
    ],
    studentReaction: 'Kemal hoca kodlama anlatıyor, belki kendi 3D oyunumuzu yaparız!',
  },
  GS6: {
    code: 'GS6',
    name: 'Görsel Sanatlar',
    teacherId: 'muharrem',
    boardLines: ['Perspektif ve Derinlik Çalışması', 'Sıcak – Soğuk Renk Uyumu', 'Proje: Atakent Mahallesi Çizimi'],
    teacherLines: [
      'Kağıtta derinlik hissi vermek için kaçış noktasını doğru belirleyin.',
      'Sıcak kiremit tonlarıyla gökyüzü mavisinin kontrastına dikkat edin!',
      'Çok yaratıcı çizimler görüyorum, renk geçişlerini yumuşatın.',
    ],
    studentReaction: 'Muharrem hocayla okulumuzun perspektif resmini çiziyoruz!',
  },
};

/** Official 6/G 5-day timetable from ders_programi.pdf (Page 20 — Mehrican Kırçiçek Karlıdağ). */
const TIMETABLE: readonly (readonly string[])[] = DAYS_TR.map((day) =>
  SCHEDULES_DB.classes['6/G'].days[day].map((slot) => slot.code),
);

/**
 * Official Hasan Şükran Saruhan Ortaokulu bell times (minutes from 00:00):
 * 1. Ders: 08:40-09:20 | 2. Ders: 09:40-10:20 | 3. Ders: 10:35-11:15 | 4. Ders: 11:30-12:10
 * Öğle Arası: 12:10-13:00
 * 5. Ders: 13:00-13:40 | 6. Ders: 13:55-14:35 | 7. Ders: 14:50-15:30
 */
export const OFFICIAL_PERIOD_WINDOWS: readonly { period: number; startMin: number; endMin: number }[] = [
  { period: 1, startMin: 8 * 60 + 40, endMin: 9 * 60 + 20 },   // 520..560
  { period: 2, startMin: 9 * 60 + 40, endMin: 10 * 60 + 20 },  // 580..620
  { period: 3, startMin: 10 * 60 + 35, endMin: 11 * 60 + 15 }, // 635..675
  { period: 4, startMin: 11 * 60 + 30, endMin: 12 * 60 + 10 }, // 690..730
  { period: 5, startMin: 13 * 60 + 0, endMin: 13 * 60 + 40 },  // 780..820
  { period: 6, startMin: 13 * 60 + 55, endMin: 14 * 60 + 35 }, // 835..875
  { period: 7, startMin: 14 * 60 + 50, endMin: 15 * 60 + 30 }, // 890..930
];

const START_MIN = OFFICIAL_PERIOD_WINDOWS[0].startMin; // 08:40 (520)
const DAY_END_MIN = OFFICIAL_PERIOD_WINDOWS[OFFICIAL_PERIOD_WINDOWS.length - 1].endMin; // 15:30 (930)
const LUNCH_START_MIN = 12 * 60 + 10; // 12:10 (730)
const LUNCH_END_MIN = 13 * 60 + 0;    // 13:00 (780)
const PERIODS_PER_DAY = OFFICIAL_PERIOD_WINDOWS.length;

interface TimeWindowState {
  isSchoolHours: boolean;
  isRecess: boolean;
  isLunchBreak: boolean;
  slotIdx: number; // 0..6 (active period if in lesson, or most-recent period if in recess)
  nextSlotIdx: number; // 0..6
  nextIsTomorrow: boolean;
  minutesLeft: number;
}

function resolveOfficialWindow(minutesOfDay: number): TimeWindowState {
  const m = ((minutesOfDay % 1440) + 1440) % 1440;
  if (m < START_MIN) {
    return {
      isSchoolHours: false,
      isRecess: true,
      isLunchBreak: false,
      slotIdx: 0,
      nextSlotIdx: 0,
      nextIsTomorrow: false,
      minutesLeft: Math.max(1, Math.ceil(START_MIN - m)),
    };
  }
  if (m >= DAY_END_MIN) {
    return {
      isSchoolHours: false,
      isRecess: true,
      isLunchBreak: false,
      slotIdx: PERIODS_PER_DAY - 1,
      nextSlotIdx: 0,
      nextIsTomorrow: true,
      minutesLeft: 0,
    };
  }

  for (let i = 0; i < PERIODS_PER_DAY; i++) {
    const w = OFFICIAL_PERIOD_WINDOWS[i];
    if (m >= w.startMin && m < w.endMin) {
      const nextIsTomorrow = i + 1 >= PERIODS_PER_DAY;
      return {
        isSchoolHours: true,
        isRecess: false,
        isLunchBreak: false,
        slotIdx: i,
        nextSlotIdx: nextIsTomorrow ? 0 : i + 1,
        nextIsTomorrow,
        minutesLeft: Math.max(1, Math.ceil(w.endMin - m)),
      };
    }
    const nextW = OFFICIAL_PERIOD_WINDOWS[i + 1];
    if (nextW && m >= w.endMin && m < nextW.startMin) {
      const isLunchBreak = m >= LUNCH_START_MIN && m < LUNCH_END_MIN;
      return {
        isSchoolHours: true,
        isRecess: true,
        isLunchBreak,
        slotIdx: i,
        nextSlotIdx: i + 1,
        nextIsTomorrow: false,
        minutesLeft: Math.max(1, Math.ceil(nextW.startMin - m)),
      };
    }
  }

  return {
    isSchoolHours: false,
    isRecess: true,
    isLunchBreak: false,
    slotIdx: 0,
    nextSlotIdx: 0,
    nextIsTomorrow: false,
    minutesLeft: 0,
  };
}

/** Normalizes class identifiers like "6-G", "6/g", "8N" -> "6/G", "8/N". */
export function normalizeClassKey(raw: string): string {
  const cleaned = raw.trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, '').replace('-', '/');
  const m = cleaned.match(/^([5678])\/?([A-N])$/);
  return m ? `${m[1]}/${m[2]}` : cleaned;
}

export interface ClassLiveStatus {
  className: string;
  homeroomTeacher: string;
  dayName: string;
  timeText: string;
  isSchoolHours: boolean;
  isRecess: boolean;
  isLunchBreak: boolean;
  isPE: boolean;
  currentSlot: OfficialLessonSlot | null;
  nextSlot: OfficialLessonSlot;
  nextDayName: string;
  minutesLeft: number;
}

export function getClassScheduleInfo(
  rawClassName: string,
  dayIndex: number,
  minutesOfDay: number,
): ClassLiveStatus | null {
  const key = normalizeClassKey(rawClassName);
  const cls = SCHEDULES_DB.classes[key];
  if (!cls) return null;

  const dIdx = ((dayIndex % DAYS_TR.length) + DAYS_TR.length) % DAYS_TR.length;
  const dayName = DAYS_TR[dIdx];
  const win = resolveOfficialWindow(minutesOfDay);
  const todaySlots = cls.days[dayName];
  const currentSlot = win.isSchoolHours && !win.isRecess ? todaySlots[win.slotIdx] : null;
  const nextDIdx = win.nextIsTomorrow ? (dIdx + 1) % DAYS_TR.length : dIdx;
  const nextDayName = DAYS_TR[nextDIdx];
  const nextSlot = cls.days[nextDayName][win.nextSlotIdx];

  const totalMin = Math.floor(minutesOfDay) % 1440;
  const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
  const mm = String(totalMin % 60).padStart(2, '0');

  return {
    className: cls.className,
    homeroomTeacher: cls.homeroomTeacher,
    dayName,
    timeText: `${hh}:${mm}`,
    isSchoolHours: win.isSchoolHours,
    isRecess: win.isRecess,
    isLunchBreak: win.isLunchBreak,
    isPE: !!currentSlot?.isPE,
    currentSlot,
    nextSlot,
    nextDayName,
    minutesLeft: win.minutesLeft,
  };
}

// Pre-index teacher homeroom & teaching slots across all 52 classes for O(1) AI dialogue lookup
interface TeacherTeachingEntry {
  className: string;
  period: number;
  code: string;
  subject: string;
  isPE: boolean;
}

const TEACHER_HOMEROOM = new Map<string, string>();
const TEACHER_SLOTS = new Map<string, Map<string, TeacherTeachingEntry>>(); // normName -> `${day}:${period}` -> entry

function normPersonName(name: string): string {
  return name.trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');
}

for (const cls of Object.values(SCHEDULES_DB.classes)) {
  TEACHER_HOMEROOM.set(normPersonName(cls.homeroomTeacher), cls.className);
  for (const day of DAYS_TR) {
    for (const slot of cls.days[day]) {
      const tNorm = normPersonName(slot.teacher);
      let map = TEACHER_SLOTS.get(tNorm);
      if (!map) {
        map = new Map();
        TEACHER_SLOTS.set(tNorm, map);
      }
      map.set(`${day}:${slot.period}`, {
        className: cls.className,
        period: slot.period,
        code: slot.code,
        subject: slot.subject,
        isPE: slot.isPE,
      });
    }
  }
}

export interface TeacherLiveStatus {
  teacherName: string;
  homeroomClass: string | null;
  dayName: string;
  timeText: string;
  isSchoolHours: boolean;
  isRecess: boolean;
  isLunchBreak: boolean;
  currentTeaching: TeacherTeachingEntry | null;
  nextTeaching: (TeacherTeachingEntry & { dayName: string }) | null;
  minutesLeft: number;
}

export function getTeacherScheduleInfo(
  rawTeacherName: string,
  dayIndex: number,
  minutesOfDay: number,
): TeacherLiveStatus | null {
  // Strip parenthetical branch label like "Ahu Tunçel (Türkçe)" -> "Ahu Tunçel"
  const baseName = rawTeacherName.replace(/\s*\(.*?\)\s*$/, '').trim();
  let tNorm = normPersonName(baseName);
  if (tNorm === 'mihrican' || tNorm.includes('mehrican') || tNorm.includes('mihrican')) {
    tNorm = normPersonName('Mehrican Kırçiçek Karlıdağ');
  }
  const slotMap = TEACHER_SLOTS.get(tNorm);
  const homeroomClass = TEACHER_HOMEROOM.get(tNorm) ?? null;
  if (!slotMap && !homeroomClass) return null;

  const dIdx = ((dayIndex % DAYS_TR.length) + DAYS_TR.length) % DAYS_TR.length;
  const dayName = DAYS_TR[dIdx];
  const win = resolveOfficialWindow(minutesOfDay);
  const currentPeriod = win.slotIdx + 1;
  const currentTeaching =
    win.isSchoolHours && !win.isRecess && slotMap ? slotMap.get(`${dayName}:${currentPeriod}`) ?? null : null;

  let nextTeaching: (TeacherTeachingEntry & { dayName: string }) | null = null;
  if (slotMap) {
    // Search forward from upcoming period across the week
    let searchDayOffset = win.nextIsTomorrow ? 1 : 0;
    let startP = win.nextSlotIdx + 1;
    outer: for (let dOff = searchDayOffset; dOff < searchDayOffset + 5; dOff++) {
      const checkDay = DAYS_TR[(dIdx + dOff) % DAYS_TR.length];
      const pFrom = dOff === searchDayOffset ? startP : 1;
      for (let p = pFrom; p <= PERIODS_PER_DAY; p++) {
        const found = slotMap.get(`${checkDay}:${p}`);
        if (found) {
          nextTeaching = { ...found, dayName: checkDay };
          break outer;
        }
      }
    }
  }

  const totalMin = Math.floor(minutesOfDay) % 1440;
  const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
  const mm = String(totalMin % 60).padStart(2, '0');

  return {
    teacherName: baseName,
    homeroomClass,
    dayName,
    timeText: `${hh}:${mm}`,
    isSchoolHours: win.isSchoolHours,
    isRecess: win.isRecess,
    isLunchBreak: win.isLunchBreak,
    currentTeaching,
    nextTeaching,
    minutesLeft: win.minutesLeft,
  };
}

/** Concise Turkish live-schedule context string injected into student NPC AI system instructions & greetings. */
export function describeStudentScheduleForAi(
  rawClassName: string,
  dayIndex: number,
  minutesOfDay: number,
): string {
  const info = getClassScheduleInfo(rawClassName, dayIndex, minutesOfDay);
  if (!info) return '';
  const nextLabel =
    info.nextDayName !== info.dayName
      ? `Yarın (${info.nextDayName}) 1. ders: ${info.nextSlot.subject} (${info.nextSlot.teacher})`
      : `Bir sonraki ders (${info.nextSlot.period}. ders, ${info.nextSlot.start}): ${info.nextSlot.subject} (${info.nextSlot.teacher})`;

  if (!info.isSchoolHours) {
    return `Resmî Ders Programı Bilgisi (${info.className}): Sınıf öğretmenin ${info.homeroomTeacher}. Şu an ${info.dayName} saat ${info.timeText} (okul ders saatleri 08:40-15:30 dışındayız). ${nextLabel}.`;
  }
  if (info.isLunchBreak) {
    return `Resmî Ders Programı Bilgisi (${info.className}): Sınıf öğretmenin ${info.homeroomTeacher}. Şu an ${info.dayName} saat ${info.timeText}, öğle arasındayız (12:10-13:00, bitmesine ${info.minutesLeft} dk var). ${nextLabel}.`;
  }
  if (info.isRecess) {
    return `Resmî Ders Programı Bilgisi (${info.className}): Sınıf öğretmenin ${info.homeroomTeacher}. Şu an ${info.dayName} saat ${info.timeText}, teneffüsteyiz (zile ${info.minutesLeft} dk var). ${nextLabel}.`;
  }
  const cur = info.currentSlot!;
  const peNote = cur.isPE ? ' — Beden Eğitimi ve Spor dersi olduğu için şu an bahçede/sahadayız!' : '';
  return `Resmî Ders Programı Bilgisi (${info.className}): Sınıf öğretmenin ${info.homeroomTeacher}. Şu an ${info.dayName} saat ${info.timeText}, ${cur.period}. dersteyiz (${cur.start}-${cur.end}): ${cur.subject} (Ders öğretmeni: ${cur.teacher})${peNote}. ${nextLabel}.`;
}

/** Concise Turkish live-schedule context string injected into teacher NPC AI system instructions & greetings. */
export function describeTeacherScheduleForAi(
  rawTeacherName: string,
  dayIndex: number,
  minutesOfDay: number,
): string {
  const info = getTeacherScheduleInfo(rawTeacherName, dayIndex, minutesOfDay);
  if (!info) return '';
  const homeroomTxt = info.homeroomClass
    ? `Sınıf öğretmeni (rehber öğretmeni) olduğun sınıf: ${info.homeroomClass}.`
    : 'Sınıf öğretmenliğin yok, branş öğretmenisin.';
  const nextTxt = info.nextTeaching
    ? `Bir sonraki dersin: ${info.nextTeaching.dayName === info.dayName ? `${info.nextTeaching.period}. ders` : `${info.nextTeaching.dayName} ${info.nextTeaching.period}. ders`} ${info.nextTeaching.className} sınıfında ${info.nextTeaching.subject}.`
    : '';

  if (!info.isSchoolHours) {
    return `Resmî Ders Programı Bilgisi: ${homeroomTxt} Şu an ${info.dayName} saat ${info.timeText} (mesai/ders saatleri 08:40-15:30 dışındayız). ${nextTxt}`;
  }
  if (info.isLunchBreak) {
    return `Resmî Ders Programı Bilgisi: ${homeroomTxt} Şu an ${info.dayName} saat ${info.timeText}, öğle arasındayız (12:10-13:00). ${nextTxt}`;
  }
  if (info.isRecess) {
    return `Resmî Ders Programı Bilgisi: ${homeroomTxt} Şu an ${info.dayName} saat ${info.timeText}, teneffüsteyiz. ${nextTxt}`;
  }
  if (info.currentTeaching) {
    const cur = info.currentTeaching;
    return `Resmî Ders Programı Bilgisi: ${homeroomTxt} Şu an ${info.dayName} saat ${info.timeText}, ${cur.period}. derste ${cur.className} sınıfına ${cur.subject} dersine giriyorsun${cur.isPE ? ' (bahçede/sahada)' : ''}. ${nextTxt}`;
  }
  return `Resmî Ders Programı Bilgisi: ${homeroomTxt} Şu an ${info.dayName} saat ${info.timeText}; bu ders saatinde aktif sınıf dersin yok (Öğretmenler Odası / nöbet). ${nextTxt}`;
}

// 1 real day cycle = 20 real minutes (1440 game minutes / 1200 real seconds = 1.2 min/s)
const BASE_MIN_PER_SEC = 1.2;

export const TIME_SCALES = [0.5, 1, 2, 4, 8] as const;

export interface ScheduleTick {
  bellRang: 'recess' | 'lesson' | null;
  changed: boolean;
}

/**
 * Full 24-hour school & neighborhood clock (1 day = 20 real minutes at 1x).
 * Can be driven either by Firebase shared `worldState` (multiplayer single truth)
 * or local delta fallback.
 */
export class SchoolSchedule {
  dayIndex = 0; // 0..4
  minutesOfDay = START_MIN; // 0..1440
  timeScale = 1;

  private lastPeriod = 0;
  private lastRecess = false;
  private lastSchoolHours = true;

  cycleTimeScale(): number {
    const idx = TIME_SCALES.findIndex((s) => Math.abs(s - this.timeScale) < 0.01);
    this.timeScale = TIME_SCALES[(idx + 1) % TIME_SCALES.length];
    return this.timeScale;
  }

  setTimeScale(scale: number): void {
    this.timeScale = Math.max(0.25, Math.min(12, scale));
  }

  /** Sync directly from shared Firebase `worldState` clock so all players agree. */
  syncExternal(dayIndex: number, minutesOfDay: number): ScheduleTick {
    this.dayIndex = ((dayIndex % DAYS_TR.length) + DAYS_TR.length) % DAYS_TR.length;
    this.minutesOfDay = ((minutesOfDay % 1440) + 1440) % 1440;
    return this.detectTransition();
  }

  /** Compute how many minutes to jump to reach the next official school bell (for shared worldState). */
  minutesToNextBell(): number {
    const m = ((this.minutesOfDay % 1440) + 1440) % 1440;
    if (m < START_MIN) {
      return START_MIN - m + 0.2;
    }
    for (let i = 0; i < PERIODS_PER_DAY; i++) {
      const w = OFFICIAL_PERIOD_WINDOWS[i];
      if (m < w.startMin) return w.startMin - m + 0.2;
      if (m < w.endMin) return w.endMin - m + 0.2;
    }
    return 1440 - m + START_MIN + 0.2;
  }

  /** Instantly jump to the next bell (lesson -> recess or recess -> next lesson) for quick testing. */
  skipToNextBell(): ScheduleTick {
    const delta = this.minutesToNextBell();
    this.minutesOfDay += delta;
    if (this.minutesOfDay >= 1440) {
      this.minutesOfDay -= 1440;
      this.dayIndex = (this.dayIndex + 1) % DAYS_TR.length;
    }
    return this.detectTransition();
  }

  update(dt: number): ScheduleTick {
    this.minutesOfDay += dt * BASE_MIN_PER_SEC * this.timeScale;
    if (this.minutesOfDay >= 1440) {
      this.minutesOfDay -= 1440;
      this.dayIndex = (this.dayIndex + 1) % DAYS_TR.length;
    }
    return this.detectTransition();
  }

  private detectTransition(): ScheduleTick {
    const snap = this.snapshot();
    const changed =
      snap.period !== this.lastPeriod ||
      snap.isRecess !== this.lastRecess ||
      snap.isSchoolHours !== this.lastSchoolHours;
    let bellRang: 'recess' | 'lesson' | null = null;
    if (changed) {
      if (snap.isSchoolHours) {
        bellRang = snap.isRecess ? 'recess' : 'lesson';
      } else if (this.lastSchoolHours) {
        bellRang = 'recess'; // dismissal bell!
      }
      this.lastPeriod = snap.period;
      this.lastRecess = snap.isRecess;
      this.lastSchoolHours = snap.isSchoolHours;
    }
    return { bellRang, changed };
  }

  snapshot(): ScheduleSnapshot {
    const win = resolveOfficialWindow(this.minutesOfDay);
    const { isSchoolHours, isRecess, isLunchBreak, slotIdx, nextSlotIdx, nextIsTomorrow, minutesLeft } = win;

    const dayPlan = TIMETABLE[this.dayIndex];
    const code = dayPlan[slotIdx];
    const nextCode = nextIsTomorrow
      ? TIMETABLE[(this.dayIndex + 1) % DAYS_TR.length][nextSlotIdx]
      : dayPlan[nextSlotIdx];

    const course = COURSES[code] ?? COURSES.MAT6;
    const nextCourse = COURSES[nextCode] ?? COURSES.MAT6;
    const teacher = TEACHERS[course.teacherId];
    const isPE = isSchoolHours && !isRecess && course.code.startsWith('BED');

    const totalMin = Math.floor(this.minutesOfDay) % 1440;
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');

    let dayPhase: ScheduleSnapshot['dayPhase'] = 'Öğle';
    if (this.minutesOfDay >= 360 && this.minutesOfDay < 630) dayPhase = 'Sabah';
    else if (this.minutesOfDay >= 630 && this.minutesOfDay < 930) dayPhase = 'Öğle';
    else if (this.minutesOfDay >= 930 && this.minutesOfDay < 1110) dayPhase = 'İkindi';
    else if (this.minutesOfDay >= 1110 && this.minutesOfDay < 1230) dayPhase = 'Akşam';
    else dayPhase = 'Gece';

    const eveningBusActive = this.minutesOfDay >= 16 * 60 && this.minutesOfDay < 20 * 60;

    return {
      dayName: DAYS_TR[this.dayIndex],
      timeText: `${hh}:${mm}`,
      dayPhase,
      timeScale: this.timeScale,
      period: slotIdx + 1,
      isRecess,
      isLunchBreak,
      isPE,
      isSchoolHours,
      eveningBusActive,
      course,
      teacher,
      nextCourse,
      minutesLeft,
    };
  }
}
