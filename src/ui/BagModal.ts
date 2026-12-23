import type { InventoryItemStack } from '../systems/InventorySystem';

export interface BagModalCallbacks {
  getStacks: () => InventoryItemStack[];
  getBalance: () => number;
  isNearMemorial: () => boolean;
  onUseItem: (itemId: string) => { ok: boolean; message: string };
  onToggleOpen: (open: boolean) => void;
}

/**
 * Persistent Bag / Inventory Modal (Çanta).
 * Toggled via HUD "🎒 Çanta" button on mobile/desktop or 'I' / 'B' keys on PC.
 */
export class BagModal {
  private root: HTMLElement;
  private balanceEl: HTMLElement;
  private feedbackEl: HTMLElement;
  private listEl: HTMLElement;

  open = false;

  constructor(container: HTMLElement, private cb: BagModalCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'kantin-overlay bag-overlay';
    this.root.innerHTML = `
      <div class="kantin-modal bag-modal hud-panel">
        <div class="kantin-header">
          <div>
            <div class="kantin-kicker">ENVANTER • KALICI ÇANTA</div>
            <div class="kantin-title">🎒 Çantam</div>
          </div>
          <div class="kantin-header-right">
            <span class="kantin-balance">₺150</span>
            <button type="button" class="mod-close bag-close-btn" title="Kapat (B / I / Esc)">✕</button>
          </div>
        </div>

        <div class="kantin-feedback"></div>
        <div class="kantin-list bag-list"></div>

        <div class="kantin-footer">
          <span>Eşyalar otomatik kaydedilir · Kısayol: <b>B</b> veya <b>I</b></span>
          <button type="button" class="mod-resume bag-exit-btn">Kapat</button>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    this.balanceEl = this.root.querySelector('.kantin-balance')!;
    this.feedbackEl = this.root.querySelector('.kantin-feedback')!;
    this.listEl = this.root.querySelector('.bag-list')!;

    const closeFn = (e: Event) => {
      e.stopPropagation();
      this.setOpen(false);
    };
    this.root.querySelector('.bag-close-btn')!.addEventListener('click', closeFn);
    this.root.querySelector('.bag-exit-btn')!.addEventListener('click', closeFn);
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.setOpen(false);
    });

    window.addEventListener('keydown', (e) => {
      if (!this.open) return;
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return;
      if (e.code === 'Escape' || e.code === 'KeyB' || e.code === 'KeyI') {
        e.preventDefault();
        e.stopPropagation();
        this.setOpen(false);
      }
    });
  }

  setOpen(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    this.root.classList.toggle('open', open);
    if (open) {
      this.feedbackEl.className = 'kantin-feedback';
      this.feedbackEl.textContent = '';
      this.render();
    }
    this.cb.onToggleOpen(open);
  }

  refreshIfOpen(): void {
    if (this.open) this.render();
  }

  private render(): void {
    this.balanceEl.textContent = `Cüzdan: ₺${this.cb.getBalance()}`;
    const stacks = this.cb.getStacks();
    const nearMemorial = this.cb.isNearMemorial();
    this.listEl.innerHTML = '';

    if (stacks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'bag-empty-box';
      empty.innerHTML = `
        <div class="bag-empty-icon">🎒</div>
        <div class="bag-empty-title">Çantan şu an boş</div>
        <div class="bag-empty-sub">
          Kardeş Payı Market, Okul Kantini, Komagene veya Has Atakent Pide Kebab’dan aldığın yiyecek, içecek ve çiçekler burada saklanır.
        </div>
      `;
      this.listEl.appendChild(empty);
      return;
    }

    for (const { def, count } of stacks) {
      const row = document.createElement('div');
      row.className = 'kantin-item bag-item-row';
      const btnLabel = def.isFlower && nearMemorial ? '💐 Anıta Bırak' : 'Kullan';
      row.innerHTML = `
        <div class="kantin-item-icon">${def.icon}</div>
        <div class="kantin-item-info">
          <div class="kantin-item-name">
            ${def.name}
            <span class="bag-qty-badge">x${count}</span>
          </div>
          <div class="kantin-item-desc">${def.desc}</div>
        </div>
        <button type="button" class="kantin-buy-btn bag-use-btn">${btnLabel}</button>
      `;
      row.querySelector('.bag-use-btn')!.addEventListener('click', (e) => {
        e.stopPropagation();
        const res = this.cb.onUseItem(def.id);
        this.feedbackEl.className = `kantin-feedback visible ${res.ok ? 'ok' : 'err'}`;
        this.feedbackEl.textContent = res.message;
        this.render();
      });
      this.listEl.appendChild(row);
    }
  }
}
