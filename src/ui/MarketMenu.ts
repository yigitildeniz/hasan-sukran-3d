export interface MarketProduct {
  id: string;
  icon: string;
  name: string;
  desc: string;
  price: number;
}

export const MARKET_PRODUCTS: MarketProduct[] = [
  {
    id: 'su',
    icon: '💧',
    name: 'Doğal Kaynak Suyu',
    desc: 'Serinletici 500 ml su · +%30 Enerji',
    price: 10,
  },
  {
    id: 'cicek',
    icon: '💐',
    name: 'Taze Çiçek Demeti',
    desc: 'Arka bahçedeki Serap Güner Anıtı’na bırakılabilir',
    price: 25,
  },
  {
    id: 'cikolata',
    icon: '🍫',
    name: 'Fıstıklı Çikolata',
    desc: '+%40 Enerji + 15 sn Hız Takviyesi',
    price: 20,
  },
  {
    id: 'soguk_cay',
    icon: '🧋',
    name: 'Şeftalili Soğuk Çay',
    desc: 'Soğuk kutu içecek · +%45 Enerji',
    price: 22,
  },
  {
    id: 'enerji_icecegi',
    icon: '⚡',
    name: 'Sporcu İçeceği',
    desc: '+%75 Enerji + 22 sn Hız Takviyesi',
    price: 35,
  },
  {
    id: 'market_noodle',
    icon: '🍜',
    name: 'Hazır Bardak Noodle',
    desc: 'Çantana eklenir · +%100 Enerji',
    price: 30,
  },
  {
    id: 'cips',
    icon: '🥔',
    name: 'Çıtır Cips',
    desc: 'Kardeş Payı atıştırmalığı · +%35 Enerji',
    price: 25,
  },
  {
    id: 'squishy_butter',
    icon: '🧈',
    name: 'Squishy Butter',
    desc: 'Zümra’nın favorisi sarı squishy butter · +%35 Enerji + Hız',
    price: 30,
  },
  {
    id: 'kedi_mamasi',
    icon: '🐾',
    name: 'Kedi Maması',
    desc: 'Abla Fatma ve sokak kedileri için mama · +50 Puan',
    price: 20,
  },
];

export interface MarketMenuCallbacks {
  getBalance: () => number;
  getScore: () => number;
  onToggleOpen: (open: boolean) => void;
  onPurchase: (item: MarketProduct) => { ok: boolean; message: string };
}

/**
 * Kardeş Payı Market shopping modal — adds purchased drinks, snacks, and flowers
 * directly into the player's persistent Bag (Çanta).
 */
export class MarketMenuModal {
  private root: HTMLElement;
  private balanceEl: HTMLElement;
  private feedbackEl: HTMLElement;
  private listEl: HTMLElement;

  open = false;

  constructor(container: HTMLElement, private cb: MarketMenuCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'kantin-overlay';
    this.root.innerHTML = `
      <div class="kantin-modal hud-panel" style="border-color: rgba(249, 115, 22, 0.5)">
        <div class="kantin-header">
          <div>
            <div class="kantin-kicker" style="color: #fb923c">KARDEŞ PAYI MARKET • ATAKENT</div>
            <div class="kantin-title">Market & Çiçek Reyonu</div>
          </div>
          <div class="kantin-header-right">
            <span class="kantin-balance">₺150</span>
            <button type="button" class="mod-close market-close-btn" title="Kapat (Esc)">✕</button>
          </div>
        </div>

        <div class="kantin-quote">Kardeş Payı Market: "Hoş geldin! Aldığın tüm ürünler doğrudan 🎒 Çantana eklenir."</div>
        <div class="kantin-feedback"></div>
        <div class="kantin-list"></div>

        <div class="kantin-footer">
          <span>Çantanı açmak için <b>B</b> / <b>I</b> tuşuna veya 🎒 butonuna bas</span>
          <button type="button" class="mod-resume market-exit-btn">Kapat</button>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    this.balanceEl = this.root.querySelector('.kantin-balance')!;
    this.feedbackEl = this.root.querySelector('.kantin-feedback')!;
    this.listEl = this.root.querySelector('.kantin-list')!;

    const closeFn = (e: Event) => {
      e.stopPropagation();
      this.setOpen(false);
    };
    this.root.querySelector('.market-close-btn')!.addEventListener('click', closeFn);
    this.root.querySelector('.market-exit-btn')!.addEventListener('click', closeFn);
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.setOpen(false);
    });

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
    for (const item of MARKET_PRODUCTS) {
      const row = document.createElement('div');
      row.className = 'kantin-item';
      row.innerHTML = `
        <div class="kantin-item-icon">${item.icon}</div>
        <div class="kantin-item-info">
          <div class="kantin-item-name">${item.name}</div>
          <div class="kantin-item-desc">${item.desc}</div>
        </div>
        <button type="button" class="kantin-buy-btn" data-price="${item.price}">₺${item.price} Al</button>
      `;
      row.querySelector('.kantin-buy-btn')!.addEventListener('click', (e) => {
        e.stopPropagation();
        const res = this.cb.onPurchase(item);
        this.feedbackEl.className = `kantin-feedback visible ${res.ok ? 'ok' : 'err'}`;
        this.feedbackEl.textContent = res.message;
        this.refreshBalance();
      });
      this.listEl.appendChild(row);
    }
  }
}
