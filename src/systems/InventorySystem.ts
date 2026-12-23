import type { SaveManager } from './SaveManager';

export interface InventoryItemDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  category: 'icecek' | 'yiyecek' | 'ozel' | 'kirtasiye';
  energyPct: number;
  scoreBonus: number;
  /** Optional temporary speed multiplier boost in seconds. */
  speedBoostSec?: number;
  /** Special items like flowers that can also be placed on the Serap Güner Memorial. */
  isFlower?: boolean;
}

export const ITEM_CATALOG: Record<string, InventoryItemDef> = {
  // ---- Kardeş Payı Market Ürünleri
  su: {
    id: 'su',
    name: 'Doğal Kaynak Suyu',
    icon: '💧',
    desc: 'Serinletici 500 ml su · +%30 Enerji',
    category: 'icecek',
    energyPct: 30,
    scoreBonus: 15,
  },
  cicek: {
    id: 'cicek',
    name: 'Taze Çiçek Demeti',
    icon: '💐',
    desc: 'Serap Güner Anıtı’na bırakılabilir veya +%25 Enerji verir',
    category: 'ozel',
    energyPct: 25,
    scoreBonus: 40,
    isFlower: true,
  },
  cikolata: {
    id: 'cikolata',
    name: 'Fıstıklı Çikolata',
    icon: '🍫',
    desc: 'Tatlı enerji + 15 sn Hız Takviyesi',
    category: 'yiyecek',
    energyPct: 40,
    scoreBonus: 25,
    speedBoostSec: 15,
  },
  soguk_cay: {
    id: 'soguk_cay',
    name: 'Şeftalili Soğuk Çay',
    icon: '🧋',
    desc: 'Buz gibi ferahlatıcı içecek · +%45 Enerji',
    category: 'icecek',
    energyPct: 45,
    scoreBonus: 25,
  },
  enerji_icecegi: {
    id: 'enerji_icecegi',
    name: 'Sporcu İçeceği',
    icon: '⚡',
    desc: '+%75 Enerji + 22 sn Hız Takviyesi',
    category: 'icecek',
    energyPct: 75,
    scoreBonus: 35,
    speedBoostSec: 22,
  },
  market_noodle: {
    id: 'market_noodle',
    name: 'Sıcak Bardak Noodle',
    icon: '🍜',
    desc: 'Sıcak suyla demlenmiş dumanı üstünde noodle · +%100 Enerji',
    category: 'yiyecek',
    energyPct: 100,
    scoreBonus: 60,
  },

  // ---- Okul Kantini (Sadık Abi) Ürünleri
  kasarli_tost: {
    id: 'kasarli_tost',
    name: 'Kaşarlı Tost',
    icon: '🥪',
    desc: 'Tost makinesinden çıtır kaşarlı tost · +%60 Enerji',
    category: 'yiyecek',
    energyPct: 60,
    scoreBonus: 35,
  },
  simit: {
    id: 'simit',
    name: 'Sıcak Simit',
    icon: '🥨',
    desc: 'Bol susamlı taze Ankara simidi · +%35 Enerji',
    category: 'yiyecek',
    energyPct: 35,
    scoreBonus: 20,
  },
  pogaca: {
    id: 'pogaca',
    name: 'Peynirli Poğaça',
    icon: '🥐',
    desc: 'Fırından sıcak poğaça · +%40 Enerji',
    category: 'yiyecek',
    energyPct: 40,
    scoreBonus: 25,
  },
  ayran: {
    id: 'ayran',
    name: 'Soğuk Ayran',
    icon: '🥛',
    desc: 'Buz gibi kantin ayranı · +%25 Enerji',
    category: 'icecek',
    energyPct: 25,
    scoreBonus: 15,
  },
  meyve_suyu: {
    id: 'meyve_suyu',
    name: 'Meyve Suyu',
    icon: '🧃',
    desc: 'Karışık kutu meyve suyu · +%30 Enerji',
    category: 'icecek',
    energyPct: 30,
    scoreBonus: 20,
  },
  kola: {
    id: 'kola',
    name: 'Soğuk Kola',
    icon: '🥤',
    desc: 'Soğuk kutu içecek · +%35 Enerji',
    category: 'icecek',
    energyPct: 35,
    scoreBonus: 25,
  },
  gofret_kraker: {
    id: 'gofret_kraker',
    name: 'Gofret & Kraker',
    icon: '🍪',
    desc: 'Çikolatalı gofret ve kraker paketi · +%25 Enerji',
    category: 'yiyecek',
    energyPct: 25,
    scoreBonus: 18,
  },
  kantin_noodle: {
    id: 'kantin_noodle',
    name: 'Kantin Bardak Noodle',
    icon: '🍜',
    desc: 'Sadık Abi’nin sıcak bardak noodle’ı · +%80 Enerji',
    category: 'yiyecek',
    energyPct: 80,
    scoreBonus: 45,
  },

  // ---- Komagene Etsiz Çiğ Köfte Ürünleri
  mega_durum: {
    id: 'mega_durum',
    name: 'Mega Çiğ Köfte Dürüm',
    icon: '🌯',
    desc: 'Çift lavaş bol nar ekşili mega dürüm · +%100 Enerji + Hız',
    category: 'yiyecek',
    energyPct: 100,
    scoreBonus: 65,
    speedBoostSec: 18,
  },
  cig_kofte_durum: {
    id: 'cig_kofte_durum',
    name: 'Çiğ Köfte Dürüm',
    icon: '🥙',
    desc: 'Taze yeşillikli çiğ köfte dürüm · +%75 Enerji',
    category: 'yiyecek',
    energyPct: 75,
    scoreBonus: 45,
  },
  aile_porsiyon: {
    id: 'aile_porsiyon',
    name: 'Aile Boyu Çiğ Köfte',
    icon: '🍽️',
    desc: 'Bol porsiyon çiğ köfte paketi · +%100 Enerji + 25 sn Hız',
    category: 'yiyecek',
    energyPct: 100,
    scoreBonus: 140,
    speedBoostSec: 25,
  },
  komagene_ayran: {
    id: 'komagene_ayran',
    name: 'Komagene Ayran',
    icon: '🥛',
    desc: 'Bol köpüklü soğuk ayran · +%35 Enerji',
    category: 'icecek',
    energyPct: 35,
    scoreBonus: 20,
  },

  // ---- Has Atakent Pide Kebab (Hatice Abla) Ürünleri
  lahmacun: {
    id: 'lahmacun',
    name: 'Taş Fırın Lahmacun',
    icon: '🫓',
    desc: 'Çıtır lahmacun + limon & maydanoz · +%50 Enerji',
    category: 'yiyecek',
    energyPct: 50,
    scoreBonus: 45,
  },
  ogrenci_servis: {
    id: 'ogrenci_servis',
    name: 'Öğrenci Servis Pide & Kebap',
    icon: '🍽️',
    desc: 'Doyurucu porsiyon + salata · +%100 Enerji + 20 sn Hız',
    category: 'yiyecek',
    energyPct: 100,
    scoreBonus: 110,
    speedBoostSec: 20,
  },
  durum_ayran: {
    id: 'durum_ayran',
    name: 'Kebap Dürüm + Ayran',
    icon: '🌯',
    desc: 'Sıcak kebap dürüm ve yayık ayran · +%85 Enerji',
    category: 'yiyecek',
    energyPct: 85,
    scoreBonus: 90,
  },

  // ---- Kırtasiye, Market & Yerden Alınabilen Özel Ürünler
  kalem_seti: {
    id: 'kalem_seti',
    name: 'Kalem Seti',
    icon: '✏️',
    desc: 'Aktaş Kırtasiye renkli kalem seti · +40 Puan',
    category: 'kirtasiye',
    energyPct: 10,
    scoreBonus: 40,
  },
  kareli_defter: {
    id: 'kareli_defter',
    name: 'Kareli Defter',
    icon: '📓',
    desc: 'Aktaş Kırtasiye kareli okul defteri · +45 Puan',
    category: 'kirtasiye',
    energyPct: 10,
    scoreBonus: 45,
  },
  silgi_cetvel: {
    id: 'silgi_cetvel',
    name: 'Silgi & Cetvel',
    icon: '📐',
    desc: 'Aktaş Kırtasiye silgi ve cetvel takımı · +35 Puan',
    category: 'kirtasiye',
    energyPct: 10,
    scoreBonus: 35,
  },
  squishy_butter: {
    id: 'squishy_butter',
    name: 'Squishy Butter',
    icon: '🧈',
    desc: 'Zümra’nın favorisi yumuşacık sarı squishy butter · +%35 Enerji + 12 sn Hız',
    category: 'ozel',
    energyPct: 35,
    scoreBonus: 55,
    speedBoostSec: 12,
  },
  cips: {
    id: 'cips',
    name: 'Çıtır Cips',
    icon: '🥔',
    desc: 'Kardeş Payı Market atıştırmalığı · +%35 Enerji',
    category: 'yiyecek',
    energyPct: 35,
    scoreBonus: 22,
  },
  kedi_mamasi: {
    id: 'kedi_mamasi',
    name: 'Kedi Maması',
    icon: '🐾',
    desc: 'Abla Fatma ve sokak kedileri için lezzetli mama · +50 Puan',
    category: 'ozel',
    energyPct: 20,
    scoreBonus: 50,
  },
};

export interface InventoryItemStack {
  def: InventoryItemDef;
  count: number;
}

export interface UseItemResult {
  ok: boolean;
  def?: InventoryItemDef;
  placedOnMemorial?: boolean;
  message: string;
}

export interface InventoryCallbacks {
  onApplyEffect: (def: InventoryItemDef) => void;
  onPlaceMemorialFlower?: () => boolean;
  isNearMemorial?: () => boolean;
  onItemUsedQuestHook?: (itemId: string) => void;
}

/**
 * Persistent Player Bag (Çanta / Envanter) backed directly by SaveManager.
 */
export class InventorySystem {
  constructor(private save: SaveManager, private cb: InventoryCallbacks) {}

  getTotalCount(): number {
    let total = 0;
    for (const [id, cnt] of Object.entries(this.save.snapshot.inventory)) {
      if (ITEM_CATALOG[id] && cnt > 0) total += cnt;
    }
    return total;
  }

  getCount(itemId: string): number {
    return this.save.snapshot.inventory[itemId] ?? 0;
  }

  getStacks(): InventoryItemStack[] {
    const out: InventoryItemStack[] = [];
    for (const [id, cnt] of Object.entries(this.save.snapshot.inventory)) {
      const def = ITEM_CATALOG[id];
      if (def && cnt > 0) {
        out.push({ def, count: cnt });
      }
    }
    return out;
  }

  addItem(itemId: string, amount = 1): InventoryItemDef | null {
    const def = ITEM_CATALOG[itemId];
    if (!def || amount <= 0) return null;
    this.save.update((draft) => {
      draft.inventory[itemId] = Math.min(999, (draft.inventory[itemId] ?? 0) + amount);
    });
    return def;
  }

  useItem(itemId: string): UseItemResult {
    const def = ITEM_CATALOG[itemId];
    const current = this.getCount(itemId);
    if (!def || current <= 0) {
      return { ok: false, message: 'Bu eşya çantanda kalmadı.' };
    }

    // Special flower placement when standing near Serap Güner Memorial
    const nearMemorial = !!this.cb.isNearMemorial?.();
    if (def.isFlower && nearMemorial && this.cb.onPlaceMemorialFlower) {
      const placed = this.cb.onPlaceMemorialFlower();
      if (placed) {
        this.save.update((draft) => {
          const next = (draft.inventory[itemId] ?? 1) - 1;
          if (next <= 0) delete draft.inventory[itemId];
          else draft.inventory[itemId] = next;
          draft.quests.bagItemUsed = true;
        });
        this.cb.onApplyEffect(def);
        this.cb.onItemUsedQuestHook?.(itemId);
        return {
          ok: true,
          def,
          placedOnMemorial: true,
          message: '💐 Serap Güner Anıtı’na saygıyla taze çiçek bıraktın.',
        };
      }
    }

    this.save.update((draft) => {
      const next = (draft.inventory[itemId] ?? 1) - 1;
      if (next <= 0) delete draft.inventory[itemId];
      else draft.inventory[itemId] = next;
      draft.quests.bagItemUsed = true;
    });

    this.cb.onApplyEffect(def);
    this.cb.onItemUsedQuestHook?.(itemId);

    const speedNote = def.speedBoostSec ? ` · ⚡ ${def.speedBoostSec} sn Hız` : '';
    return {
      ok: true,
      def,
      message: `${def.icon} ${def.name} kullanıldı! (+%${def.energyPct} Enerji · +${def.scoreBonus} Puan${speedNote})`,
    };
  }
}
