import type { CharacterLook } from '../entities/Character';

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

/** 5-day timetable covering every single course in the prompt. */
const TIMETABLE: readonly (readonly string[])[] = [
  // Pazartesi (starts with MAT6 so Mihrican & math are right there at start!)
  ['MAT6', 'TRK6', 'FEN6', 'DİN6', 'SOS6', 'YD6', 'BTY6'],
  // Salı
  ['TRK6', 'MAT6', 'YD6', 'GÖ.KN6', 'FEN6', 'MÜZ6', 'BED6'],
  // Çarşamba
  ['FEN6', 'MAT/B6', 'SOS6', 'TRK6', 'AVE6', 'GS6', 'REH6'],
  // Perşembe (1. saat BTY6 — Kemal Yıldırım)
  ['BTY6', 'MAT6', 'DİN6', 'YD6', 'TRK6', 'BED6', 'SOS6'],
  // Cuma
  ['MAT6', 'FEN6', 'TRK6', 'GÖ.KN6', 'MÜZ6', 'GS6', 'REH6'],
];

const START_MIN = 8 * 60 + 30; // 08:30
const LESSON_MIN = 40;
const RECESS_MIN = 10;
const SLOT_MIN = LESSON_MIN + RECESS_MIN; // 50 min per period+recess
const PERIODS_PER_DAY = 7;
const DAY_END_MIN = START_MIN + PERIODS_PER_DAY * SLOT_MIN; // 14:20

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

  /** Compute how many minutes to jump to reach the next school bell (for shared worldState). */
  minutesToNextBell(): number {
    if (this.minutesOfDay < START_MIN) {
      return START_MIN - this.minutesOfDay + 0.2;
    }
    if (this.minutesOfDay >= DAY_END_MIN) {
      return 1440 - this.minutesOfDay + START_MIN + 0.2;
    }
    const offset = this.minutesOfDay - START_MIN;
    const slotIdx = Math.floor(offset / SLOT_MIN);
    const inSlot = offset % SLOT_MIN;
    if (inSlot < LESSON_MIN) {
      return LESSON_MIN - inSlot + 0.2;
    }
    const nextSlot = slotIdx + 1;
    if (nextSlot >= PERIODS_PER_DAY) {
      return DAY_END_MIN - this.minutesOfDay + 0.2;
    }
    return SLOT_MIN - inSlot + 0.2;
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
    const isSchoolHours = this.minutesOfDay >= START_MIN && this.minutesOfDay < DAY_END_MIN;
    const offset = Math.max(0, this.minutesOfDay - START_MIN);
    const slotIdx = Math.min(PERIODS_PER_DAY - 1, Math.floor(offset / SLOT_MIN));
    const inSlot = offset - slotIdx * SLOT_MIN;
    const isRecess = !isSchoolHours || inSlot >= LESSON_MIN;

    const dayPlan = TIMETABLE[this.dayIndex];
    const code = dayPlan[slotIdx];
    const nextCode =
      slotIdx + 1 < PERIODS_PER_DAY
        ? dayPlan[slotIdx + 1]
        : TIMETABLE[(this.dayIndex + 1) % DAYS_TR.length][0];

    const course = COURSES[code] ?? COURSES.MAT6;
    const nextCourse = COURSES[nextCode] ?? COURSES.MAT6;
    const teacher = TEACHERS[course.teacherId];

    const totalMin = Math.floor(this.minutesOfDay) % 1440;
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    const minutesLeft = isSchoolHours
      ? Math.max(1, Math.ceil(isRecess ? SLOT_MIN - inSlot : LESSON_MIN - inSlot))
      : 0;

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
      isSchoolHours,
      eveningBusActive,
      course,
      teacher,
      nextCourse,
      minutesLeft,
    };
  }
}
