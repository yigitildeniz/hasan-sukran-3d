export interface KomageneItem {
  id: string;
  icon: string;
  name: string;
  desc: string;
  price: number;
  energyPct: number;
  scoreBonus: number;
  reply: string;
}

export const KOMAGENE_ITEMS: KomageneItem[] = [
  {
    id: 'mega_durum',
    icon: '🌯',
    name: 'Mega Çiğ Köfte Dürüm',
    desc: 'Çift lavaş, bol yeşillik, nar ekşisi ve limon',
    price: 130,
    energyPct: 100,
    scoreBonus: 65,
    reply: 'Mega dürümün bol nar ekşili hazır, afiyet olsun!',
  },
  {
    id: 'cig_kofte_durum',
    icon: '🥙',
    name: 'Çiğ Köfte Dürüm',
    desc: 'Taze marul, nane, turşu ve özel soslu dürüm',
    price: 95,
    energyPct: 75,
    scoreBonus: 45,
    reply: 'Sımsıcak taze lavaşta çiğ köfte dürümün hazır!',
  },
  {
    id: 'aile_porsiyon',
    icon: '🍽️',
    name: 'Aile Boyu Porsiyon',
    desc: 'Bol porsiyon, ekstra lavaş ve yeşillik tabağı',
    price: 320,
    energyPct: 100,
    scoreBonus: 140,
    reply: 'Aile boyu porsiyon paketlendi, 6-G’ye bile yeter!',
  },
  {
    id: 'komagene_ayran',
    icon: '🥛',
    name: 'Ayran',
    desc: 'Çiğ köftenin yanına buz gibi ayran',
    price: 25,
    energyPct: 35,
    scoreBonus: 20,
    reply: 'Buz gibi ayranın hazır, afiyet olsun!',
  },
];

export interface KomageneMenuCallbacks {
  getBalance: () => number;
  getScore: () => number;
  onToggleOpen: (open: boolean) => void;
  onPurchase: (item: KomageneItem) => { ok: boolean; message: string };
}

/** Interactive Komagene Etsiz Çiğ Köfte shop menu modal. */
export class KomageneMenuModal {
  private root: HTMLElement;
  private quoteEl: HTMLElement;
  private balanceEl: HTMLElement;
  private feedbackEl: HTMLElement;
  private listEl: HTMLElement;

  open = false;

  constructor(container: HTMLElement, private cb: KomageneMenuCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'kantin-overlay';
    this.root.innerHTML = `
      <div class="kantin-modal hud-panel" style="border-color: rgba(220, 30, 37, 0.55)">
        <div class="kantin-header">
          <div>
            <div class="kantin-kicker" style="color: #facc15">KOMAGENE • ETSİZ ÇİĞ KÖFTE</div>
            <div class="kantin-title">Çiğ Köfte Menüsü</div>
          </div>
          <div class="kantin-header-right">
            <span class="kantin-balance">₺150</span>
            <button type="button" class="mod-close komagene-close-btn" title="Kapat (Esc)">✕</button>
          </div>
        </div>

        <div class="kantin-quote">Komagene Ustası: "Hoş geldin! Acılı mı olsun, bol nar ekşili mi hazırlayayım?"</div>
        <div class="kantin-feedback"></div>
        <div class="kantin-list"></div>

        <div class="kantin-footer">
          <span>Satın alınan ürünler 🎒 Çantana eklenir; istediğin an kullanabilirsin</span>
          <button type="button" class="mod-resume komagene-exit-btn">Kapat</button>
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
    this.root.querySelector('.komagene-close-btn')!.addEventListener('click', closeFn);
    this.root.querySelector('.komagene-exit-btn')!.addEventListener('click', closeFn);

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
    for (const item of KOMAGENE_ITEMS) {
      const row = document.createElement('div');
      row.className = 'kantin-item';
      row.innerHTML = `
        <div class="kantin-item-icon">${item.icon}</div>
        <div class="kantin-item-info">
          <div class="kantin-item-name">${item.name}</div>
          <div class="kantin-item-desc">${item.desc} · +%${item.energyPct} Enerji</div>
        </div>
        <button type="button" class="kantin-buy-btn" data-price="${item.price}">${item.price} TL Al</button>
      `;
      row.querySelector('.kantin-buy-btn')!.addEventListener('click', (e) => {
        e.stopPropagation();
        const res = this.cb.onPurchase(item);
        this.feedbackEl.className = `kantin-feedback visible ${res.ok ? 'ok' : 'err'}`;
        this.feedbackEl.textContent = res.message;
        if (res.ok) {
          this.quoteEl.textContent = `Komagene Ustası: "${item.reply}"`;
        }
        this.refreshBalance();
      });
      this.listEl.appendChild(row);
    }
  }
}
