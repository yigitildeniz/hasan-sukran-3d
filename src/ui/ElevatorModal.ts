import type { SchoolFloorNumber } from '../world/ClassroomTemplate';

export interface ElevatorFloorOption {
  floor: SchoolFloorNumber;
  title: string;
  desc: string;
  badge: string;
}

const FLOORS: ElevatorFloorOption[] = [
  { floor: 1, title: '1. Kat (Zemin)', desc: '6/G, 7/F, 8/A, 8/N • Okul Kantini, Müdür & Öğretmenler Odası', badge: 'ZEMİN' },
  { floor: 2, title: '2. Kat', desc: '5. Sınıflar (5/A, 5/B, 5/C, 5/D, 5/E, 5/F, 5/G, 5/H, 5/I, 5/K, 5/L, 5/M)', badge: 'KAT 2' },
  { floor: 3, title: '3. Kat', desc: '5/N ve 6. Sınıflar (6/A, 6/B, 6/C, 6/D, 6/E, 6/F, 6/H, 6/I, 6/K, 6/L, 6/M)', badge: 'KAT 3' },
  { floor: 4, title: '4. Kat', desc: '6/N ve 7. Sınıflar (7/A, 7/B, 7/C, 7/D, 7/E, 7/G, 7/H, 7/I, 7/K, 7/L, 7/M)', badge: 'KAT 4' },
  { floor: 5, title: '5. Kat', desc: '7/N ve 8. Sınıflar (8/B, 8/C, 8/D, 8/E, 8/F, 8/G, 8/H, 8/I, 8/K, 8/L, 8/M)', badge: 'KAT 5' },
];

export interface ElevatorModalCallbacks {
  getCurrentFloor: () => SchoolFloorNumber;
  onSelectFloor: (floor: SchoolFloorNumber) => void;
  onToggleOpen: (open: boolean) => void;
}

/**
 * Clean, mobile-friendly 5-floor school elevator panel covering all 52 classrooms.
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
            <div class="kantin-kicker">🛗 OKUL ASANSÖRÜ • 52 SINIF</div>
            <div class="kantin-title">Kat Seçimi (1. – 5. Kat)</div>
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
