import type * as THREE from 'three';
import type { MapFeature } from '../world/types';
import type { Vehicle } from '../entities/Vehicle';
import type { MinimapPlayerDot } from './Minimap';

export interface FullMapState {
  playerPos: THREE.Vector3;
  playerYaw: number;
  vehicles: Vehicle[];
  remotePlayers?: MinimapPlayerDot[];
  missionTarget: THREE.Vector3 | null;
  missionColor: string;
}

const LANDMARKS: { x: number; z: number; label: string; color: string }[] = [
  { x: -10, z: -22, label: '🏫 Hasan Şükran Saruhan O.O.', color: '#f5c542' },
  { x: -6, z: -37, label: '🕊️ Serap Güner Anıtı', color: '#e2e8f0' },
  { x: -2, z: 24, label: '🛡️ Güvenlik Eylül', color: '#38bdf8' },
  { x: 94, z: -22, label: '✏️ Aktaş Kırtasiye', color: '#60a5fa' },
  { x: 94, z: 10, label: '🍜 Kardeş Payı Market', color: '#ff6b54' },
  { x: 91, z: 22, label: '🌯 Komagene Çiğ Köfte', color: '#dc1e25' },
  { x: -104, z: 76, label: '🕌 Atakent Camii', color: '#34d399' },
  { x: 100, z: 76, label: '🌳 Atakent Parkı', color: '#4ade80' },
  { x: 40, z: 42, label: '🚓 Polis 155', color: '#3b82f6' },
  { x: 63, z: 47, label: '🚒 İtfaiye 112', color: '#ef4444' },
];

/**
 * Full-screen top-down neighborhood & campus map toggled via 'M' key or the on-screen Map button.
 * Shows school building, avenues, shops, mosque, park, vehicles, mission marker & live player position.
 */
export class FullMapModal {
  open = false;
  private root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private features: MapFeature[];

  constructor(
    container: HTMLElement,
    mapFeatures: MapFeature[],
    private onToggleOpen: (open: boolean) => void,
  ) {
    this.features = [...mapFeatures].sort((a, b) => a.layer - b.layer);

    this.root = document.createElement('div');
    this.root.className = 'fullmap-overlay';
    this.root.innerHTML = `
      <div class="fullmap-modal hud-panel">
        <div class="fullmap-header">
          <div>
            <div class="fullmap-kicker">HASAN ŞÜKRAN 3D • ATAKENT MAHALLESİ</div>
            <div class="fullmap-title">🗺️ Kuş Bakışı Harita</div>
          </div>
          <button type="button" class="mod-close fullmap-close-btn" title="Kapat (M / Esc)">✕</button>
        </div>
        <div class="fullmap-canvas-wrap">
          <canvas width="720" height="540"></canvas>
        </div>
        <div class="fullmap-legend">
          <span><i style="background:#fb923c"></i> Sen (Anlık Konum)</span>
          <span><i style="background:#38bdf8"></i> Diğer Oyuncular</span>
          <span><i style="background:#57d38c"></i> Araçlar</span>
          <span><i style="background:#f5c542"></i> Aktif Görev</span>
          <button type="button" class="mod-resume fullmap-exit-btn">Kapat [M]</button>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    this.canvas = this.root.querySelector('canvas')!;
    this.ctx = this.canvas.getContext('2d')!;

    const closeFn = (e: Event) => {
      e.stopPropagation();
      this.setOpen(false);
    };
    this.root.querySelector('.fullmap-close-btn')!.addEventListener('click', closeFn);
    this.root.querySelector('.fullmap-exit-btn')!.addEventListener('click', closeFn);

    window.addEventListener('keydown', (e) => {
      if (!this.open) return;
      if (e.code === 'Escape' || (e.code === 'KeyM' && !e.ctrlKey && !e.shiftKey)) {
        e.preventDefault();
        this.setOpen(false);
      }
    });
  }

  setOpen(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    this.root.classList.toggle('open', open);
    this.onToggleOpen(open);
  }

  render(state: FullMapState): void {
    if (!this.open) return;
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;

    // World bounds mapped cleanly onto the 720x540 canvas (x: -165..165, z: -135..135)
    const minX = -165;
    const maxX = 165;
    const minZ = -130;
    const maxZ = 130;
    const toX = (wx: number) => ((wx - minX) / (maxX - minX)) * W;
    const toY = (wz: number) => ((wz - minZ) / (maxZ - minZ)) * H;

    ctx.fillStyle = '#1b2230';
    ctx.fillRect(0, 0, W, H);

    // Draw world map features (streets, sidewalks, buildings, school, shops, park, mosque)
    for (const f of this.features) {
      const x0 = toX(f.x0);
      const y0 = toY(f.z0);
      const x1 = toX(f.x1);
      const y1 = toY(f.z1);
      ctx.fillStyle = f.color;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }

    // Street name label
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = 'bold 12px Segoe UI, Arial';
    ctx.textAlign = 'center';
    ctx.fillText('ATAKENT CADDESİ', toX(10), toY(35.5) + 4);

    // Drivable vehicles
    ctx.fillStyle = '#57d38c';
    for (const v of state.vehicles) {
      const vx = toX(v.pos.x);
      const vy = toY(v.pos.z);
      ctx.beginPath();
      ctx.arc(vx, vy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active mission marker
    if (state.missionTarget) {
      const mx = toX(state.missionTarget.x);
      const my = toY(state.missionTarget.z);
      ctx.strokeStyle = state.missionColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(mx, my, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = state.missionColor;
      ctx.beginPath();
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Landmark labels
    ctx.font = 'bold 11.5px Segoe UI, Arial';
    ctx.textAlign = 'center';
    for (const lm of LANDMARKS) {
      const lx = toX(lm.x);
      const ly = toY(lm.z);
      const tw = ctx.measureText(lm.label).width + 12;
      ctx.fillStyle = 'rgba(11, 14, 22, 0.84)';
      ctx.fillRect(lx - tw / 2, ly - 10, tw, 18);
      ctx.strokeStyle = lm.color;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(lx - tw / 2, ly - 10, tw, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(lm.label, lx, ly + 3);
    }

    // Live Multiplayer Players (distinct colored dot + crisp username pill!)
    if (state.remotePlayers && state.remotePlayers.length > 0) {
      ctx.font = 'bold 11px Segoe UI, Arial';
      ctx.textAlign = 'center';
      for (const rp of state.remotePlayers) {
        const rx = toX(rp.pos.x);
        const ry = toY(rp.pos.z);
        const col = rp.color || '#38bdf8';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.beginPath();
        ctx.arc(rx, ry, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Username label right above the player's dot
        const label = rp.name.slice(0, 18);
        const tw = ctx.measureText(label).width + 10;
        ctx.fillStyle = 'rgba(11, 14, 22, 0.88)';
        ctx.fillRect(rx - tw / 2, ry - 24, tw, 15);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(rx - tw / 2, ry - 24, tw, 15);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, rx, ry - 13);
      }
    }

    // Live player arrow (bright orange/gold arrow)
    const px = toX(state.playerPos.x);
    const py = toY(state.playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-state.playerYaw);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
