export interface ElevatorFloorOption {
  floor: 1 | 2 | 3;
  title: string;
  desc: string;
  badge: string;
}

const FLOORS: ElevatorFloorOption[] = [
  { floor: 1, title: '1. Kat', desc: 'Zemin • Okul Kantini & 6. Sınıflar (6-G, 6-H)', badge: 'ZEMİN' },
  { floor: 2, title: '2. Kat', desc: '7. Sınıflar (7-A, 7-B, 7-C, 7-D, 7-E)', badge: 'KAT 2' },
  { floor: 3, title: '3. Kat', desc: '8. Sınıflar (8-A, 8-B, 8-C, 8-D, 8-E)', badge: 'KAT 3' },
];

export interface ElevatorModalCallbacks {
  getCurrentFloor: () => 1 | 2 | 3;
  onSelectFloor: (floor: 1 | 2 | 3) => void;
  onToggleOpen: (open: boolean) => void;
}

/**
 * Clean, mobile-friendly 3-floor school elevator panel with smooth fade transition.
 */
export class ElevatorModal {
  private overlay: HTMLElement;
  private fadeEl: HTMLElement;
  private listEl: HTMLElement;
  open = false;

  constructor(container: HTMLElement, private cb: ElevatorModalCallbacks) {
    this.overlay = document.createElement('div');
    this.overlay.className = 'kantin-overlay';
    this.overlay.innerHTML = `
      <div class="hud-panel kantin-modal">
        <div class="kantin-header">
          <div>
            <div class="kantin-kicker">🛗 OKUL ASANSÖRÜ</div>
            <div class="kantin-title">Kat Seçimi</div>
          </div>
        </div>
        <div class="kantin-list"></div>
        <div class="kantin-footer">
          <button type="button" class="kantin-close-btn">Kapat [ESC]</button>
        </div>
      </div>
    `;
    container.appendChild(this.overlay);

    this.fadeEl = document.createElement('div');
    this.fadeEl.className = 'elevator-fade';
    container.appendChild(this.fadeEl);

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
  }

  private render(): void {
    const current = this.cb.getCurrentFloor();
    this.listEl.innerHTML = '';
    for (const f of FLOORS) {
      const isHere = f.floor === current;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kantin-item';
      if (isHere) btn.style.borderColor = '#38bdf8';
      btn.innerHTML = `
        <span class="kantin-item-icon">${f.floor}️⃣</span>
        <span class="kantin-item-info">
          <strong>${f.title} ${isHere ? '(Mevcut Kat)' : ''}</strong>
          <small>${f.desc}</small>
        </span>
        <span class="kantin-item-price">${f.badge}</span>
      `;
      btn.addEventListener('click', () => {
        this.setOpen(false);
        this.fadeEl.classList.add('active');
        setTimeout(() => {
          this.cb.onSelectFloor(f.floor);
          setTimeout(() => this.fadeEl.classList.remove('active'), 160);
        }, 140);
      });
      this.listEl.appendChild(btn);
    }
  }

  setOpen(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    this.overlay.classList.toggle('open', open);
    if (open) this.render();
    this.cb.onToggleOpen(open);
  }
}
