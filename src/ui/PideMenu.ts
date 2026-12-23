export interface PideMenuItem {
  id: string;
  name: string;
  price: number;
  icon: string;
  desc: string;
  energyPct: number;
  scoreBonus: number;
}

export const PIDE_MENU_ITEMS: PideMenuItem[] = [
  {
    id: 'lahmacun',
    name: 'Lahmacun',
    price: 65,
    icon: '🫓',
    desc: 'Taş fırından yeni çıkmış çıtır lahmacun + yeşillik & limon',
    energyPct: 45,
    scoreBonus: 45,
  },
  {
    id: 'ogrenci_servis',
    name: 'Öğrenci Servis',
    price: 140,
    icon: '🍽️',
    desc: 'Doyurucu öğrenci porsiyon pide/kebap servisi + salata',
    energyPct: 100,
    scoreBonus: 110,
  },
  {
    id: 'durum_ayran',
    name: 'Dürüm + Ayran',
    price: 120,
    icon: '🌯',
    desc: 'Sıcak kebap dürüm ve soğuk yayık ayran ikilisi',
    energyPct: 85,
    scoreBonus: 90,
  },
];

const HATICE_GREETINGS = [
  'Hoş geldin kuzum! Taş fırından sıcak sıcak lahmacun çıktı, ne hazırlayayım?',
  'Buyur yavrum! Öğrenci servisimiz çok doyurucu, dürüm + ayran da mis gibi!',
  'Afiyet şifa olsun canım! Derslerden sonra karnını güzelce doyur bakalım.',
];

export interface PideMenuCallbacks {
  getBalance: () => number;
  getScore: () => number;
  onToggleOpen: (open: boolean) => void;
  onPurchase: (item: PideMenuItem) => { ok: boolean; message: string };
}

/**
 * Interactive "Has Atakent Pide Kebab" ordering menu hosted by Hatice Abla.
 */
export class PideMenuModal {
  private overlay: HTMLElement;
  private balanceEl: HTMLElement;
  private scoreEl: HTMLElement;
  private quoteEl: HTMLElement;
  private feedbackEl: HTMLElement;
  private listEl: HTMLElement;
  private greetIdx = 0;
  open = false;

  constructor(container: HTMLElement, private cb: PideMenuCallbacks) {
    this.overlay = document.createElement('div');
    this.overlay.className = 'kantin-overlay';
    this.overlay.innerHTML = `
      <div class="hud-panel kantin-modal komagene-modal">
        <div class="kantin-header">
          <div>
            <div class="kantin-kicker">🔥 HAS ATAKENT PİDE KEBAB</div>
            <div class="kantin-title">Hatice Abla • Taş Fırın</div>
          </div>
          <div class="kantin-wallet">
            <span class="kantin-balance">₺0</span>
            <span class="kantin-score">0 Puan</span>
          </div>
        </div>
        <div class="kantin-quote"></div>
        <div class="kantin-list"></div>
        <div class="kantin-feedback"></div>
        <div class="kantin-footer">
          <span>Satın alınan ürünler 🎒 Çantana eklenir</span>
          <button type="button" class="kantin-close-btn">Kapat [ESC]</button>
        </div>
      </div>
    `;
    container.appendChild(this.overlay);

    this.balanceEl = this.overlay.querySelector('.kantin-balance')!;
    this.scoreEl = this.overlay.querySelector('.kantin-score')!;
    this.quoteEl = this.overlay.querySelector('.kantin-quote')!;
    this.feedbackEl = this.overlay.querySelector('.kantin-feedback')!;
    this.listEl = this.overlay.querySelector('.kantin-list')!;

    this.overlay.querySelector('.kantin-close-btn')!.addEventListener('click', () => this.setOpen(false));
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.setOpen(false);
    });
    window.addEventListener('keydown', (e) => {
      if (this.open && e.code === 'Escape') {
        e.preventDefault();
        this.setOpen(false);
      }
    });

    this.renderItems();
  }

  private renderItems(): void {
    this.listEl.innerHTML = '';
    for (const item of PIDE_MENU_ITEMS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kantin-item';
      btn.innerHTML = `
        <span class="kantin-item-icon">${item.icon}</span>
        <span class="kantin-item-info">
          <strong>${item.name}</strong>
          <small>${item.desc} · +%${item.energyPct} Enerji</small>
        </span>
        <span class="kantin-item-price">${item.price} TL</span>
      `;
      btn.addEventListener('click', () => {
        const res = this.cb.onPurchase(item);
        this.feedbackEl.textContent = res.message;
        this.feedbackEl.className = `kantin-feedback ${res.ok ? 'ok' : 'err'}`;
        this.refreshHeader();
      });
      this.listEl.appendChild(btn);
    }
  }

  private refreshHeader(): void {
    this.balanceEl.textContent = `₺${this.cb.getBalance()}`;
    this.scoreEl.textContent = `${this.cb.getScore()} Puan`;
  }

  setOpen(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    this.overlay.classList.toggle('open', open);
    if (open) {
      this.quoteEl.textContent = `Hatice Abla: "${HATICE_GREETINGS[this.greetIdx++ % HATICE_GREETINGS.length]}"`;
      this.feedbackEl.textContent = '';
      this.feedbackEl.className = 'kantin-feedback';
      this.refreshHeader();
    }
    this.cb.onToggleOpen(open);
  }
}
