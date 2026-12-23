export interface KantinItem {
  id: string;
  icon: string;
  name: string;
  desc: string;
  price: number;
  energyPct: number;
  scoreBonus: number;
  reply: string;
}

export const KANTIN_ITEMS: KantinItem[] = [
  {
    id: 'kasarli_tost',
    icon: '🥪',
    name: 'Kaşarlı Tost',
    desc: 'Tost makinesinden yeni çıktı, çıtır çıtır',
    price: 25,
    energyPct: 60,
    scoreBonus: 35,
    reply: 'Sıcak kaşarlı tostun hazır evladım, afiyet olsun!',
  },
  {
    id: 'simit',
    icon: '🥨',
    name: 'Sıcak Simit',
    desc: 'Bol susamlı, taze teneffüs simidi',
    price: 15,
    energyPct: 35,
    scoreBonus: 20,
    reply: 'Çıtır susamlı simit hemen geldi, afiyet şeker olsun!',
  },
  {
    id: 'pogaca',
    icon: '🥐',
    name: 'Peynirli Poğaça',
    desc: 'Fırından yeni gelen yumuşacık poğaça',
    price: 18,
    energyPct: 40,
    scoreBonus: 25,
    reply: 'Sıcacık peynirli poğaçan hazır, derslere tam güç!',
  },
  {
    id: 'ayran',
    icon: '🥛',
    name: 'Soğuk Ayran',
    desc: 'Tostun ve simidin vazgeçilmez arkadaşı',
    price: 10,
    energyPct: 25,
    scoreBonus: 15,
    reply: 'Buz gibi ayran dolaptan geldi, serinletir!',
  },
  {
    id: 'meyve_suyu',
    icon: '🧃',
    name: 'Meyve Suyu',
    desc: 'Şeftali / vişne karışık kutu meyve suyu',
    price: 15,
    energyPct: 30,
    scoreBonus: 20,
    reply: 'Soğuk meyve suyun pipetiyle birlikte hazır!',
  },
  {
    id: 'kola',
    icon: '🥤',
    name: 'Soğuk Kola',
    desc: 'Buz gibi kutu içecek',
    price: 22,
    energyPct: 35,
    scoreBonus: 25,
    reply: 'Soğuk kolan hazır şampiyon, afiyet olsun!',
  },
  {
    id: 'gofret_kraker',
    icon: '🍫',
    name: 'Gofret & Kraker',
    desc: 'Çikolatalı gofret ve tuzlu kraker paketi',
    price: 12,
    energyPct: 25,
    scoreBonus: 18,
    reply: 'Tatlı krizine birebir gofret & kraker hemen senin!',
  },
  {
    id: 'kantin_noodle',
    icon: '🍜',
    name: 'Sıcak Bardak Noodle',
    desc: 'Sıcak suyla anında hazır kantin noodle',
    price: 30,
    energyPct: 80,
    scoreBonus: 45,
    reply: 'Sıcak suyunu doldurdum, dumanı üstünde noodle hazır!',
  },
];

const GREETINGS = [
  'Hoş geldin evladım! Sıcak kaşarlı tost yeni çıktı, ne istersin?',
  'Teneffüs kısa şampiyon, hemen ne alacaksan hazırlayayım!',
  'Buyur bakalım 6-G’nin yıldızı! Dolapta buz gibi ayran da var.',
  'Karnın acıktıysa doğru yerdesin, Sadık Abi’nin kantini hep taze!',
];

export interface KantinMenuCallbacks {
  getBalance: () => number;
  getScore: () => number;
  onToggleOpen: (open: boolean) => void;
  onPurchase: (item: KantinItem) => { ok: boolean; message: string };
}

/**
 * Interactive school canteen menu hosted by Sadık Abi.
 * Responsive across desktop and narrow portrait mobile screens.
 */
export class KantinMenuModal {
  private root: HTMLElement;
  private quoteEl: HTMLElement;
  private balanceEl: HTMLElement;
  private feedbackEl: HTMLElement;
  private listEl: HTMLElement;
  private greetIdx = 0;

  open = false;

  constructor(container: HTMLElement, private cb: KantinMenuCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'kantin-overlay';
    this.root.innerHTML = `
      <div class="kantin-modal hud-panel">
        <div class="kantin-header">
          <div>
            <div class="kantin-kicker">OKUL KANTİNİ • SADIK ABİ</div>
            <div class="kantin-title">Yiyecek & İçecek Menüsü</div>
          </div>
          <div class="kantin-header-right">
            <span class="kantin-balance">₺150</span>
            <button type="button" class="mod-close kantin-close-btn" title="Kapat (Esc)">✕</button>
          </div>
        </div>

        <div class="kantin-quote"></div>
        <div class="kantin-feedback"></div>
        <div class="kantin-list"></div>

        <div class="kantin-footer">
          <span>Satın alınan ürünler 🎒 Çantana eklenir ve otomatik kaydedilir</span>
          <button type="button" class="mod-resume kantin-exit-btn">Kapat</button>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    this.quoteEl = this.root.querySelector('.kantin-quote')!;
    this.balanceEl = this.root.querySelector('.kantin-balance')!;
    this.feedbackEl = this.root.querySelector('.kantin-feedback')!;
    this.listEl = this.root.querySelector('.kantin-list')!;

    const closeFn = (e: Event) => {
      e.stopPropagation();
      this.setOpen(false);
    };
    this.root.querySelector('.kantin-close-btn')!.addEventListener('click', closeFn);
    this.root.querySelector('.kantin-exit-btn')!.addEventListener('click', closeFn);

    window.addEventListener('keydown', (e) => {
      if (this.open && e.code === 'Escape') {
        e.preventDefault();
        this.setOpen(false);
      }
    });

    this.renderList();
  }

  setOpen(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    this.root.classList.toggle('open', open);
    if (open) {
      this.quoteEl.textContent = `Sadık Abi: "${GREETINGS[this.greetIdx % GREETINGS.length]}"`;
      this.greetIdx += 1;
      this.feedbackEl.className = 'kantin-feedback';
      this.feedbackEl.textContent = '';
      this.refreshBalance();
    }
    this.cb.onToggleOpen(open);
  }

  private refreshBalance(): void {
    const bal = this.cb.getBalance();
    const score = this.cb.getScore();
    this.balanceEl.textContent = `₺${bal}  •  ${score} Puan`;
    this.listEl.querySelectorAll<HTMLButtonElement>('.kantin-buy-btn').forEach((btn) => {
      const price = Number(btn.dataset.price || 0);
      btn.classList.toggle('cant-afford', bal < price);
    });
  }

  private renderList(): void {
    this.listEl.innerHTML = '';
    for (const item of KANTIN_ITEMS) {
      const row = document.createElement('div');
      row.className = 'kantin-item';
      row.innerHTML = `
        <div class="kantin-item-icon">${item.icon}</div>
        <div class="kantin-item-info">
          <div class="kantin-item-name">${item.name}</div>
          <div class="kantin-item-desc">${item.desc} · +%${item.energyPct} Enerji · +${item.scoreBonus} Puan</div>
        </div>
        <button type="button" class="kantin-buy-btn" data-price="${item.price}">₺${item.price} Al</button>
      `;
      row.querySelector('.kantin-buy-btn')!.addEventListener('click', (e) => {
        e.stopPropagation();
        const res = this.cb.onPurchase(item);
        this.feedbackEl.className = `kantin-feedback visible ${res.ok ? 'ok' : 'err'}`;
        this.feedbackEl.textContent = res.message;
        if (res.ok) {
          this.quoteEl.textContent = `Sadık Abi: "${item.reply}"`;
        }
        this.refreshBalance();
      });
      this.listEl.appendChild(row);
    }
  }
}
