import * as THREE from 'three';

/** Procedural canvas textures so the game looks good with zero external assets. */

type Ctx = CanvasRenderingContext2D;

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toTexture(c: HTMLCanvasElement, srgb = true, repeat = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

let seed = 1337;
export function rand(): number {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function noise(ctx: Ctx, w: number, h: number, amount: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const v = Math.floor(rand() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${amount * rand()})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
  }
}

const cache = new Map<string, THREE.Texture>();
function cached<T extends THREE.Texture>(key: string, make: () => T): T {
  let t = cache.get(key) as T | undefined;
  if (!t) cache.set(key, (t = make()));
  return t;
}

export interface FacadeOpts {
  wall: string;
  wallDark: string;
  frame: string;
  /** window rect in 0..1 (x0,y0,x1,y1) from top-left */
  win: [number, number, number, number];
  bricks?: boolean;
  balcony?: boolean;
  band?: string;
  /** Render richer Turkish residential apartment masonry, pilasters, curtains & architectural trim. */
  detailedApt?: boolean;
}

/** One window bay. Returns [colorMap, roughnessMap]. */
export function facadeTextures(key: string, o: FacadeOpts): [THREE.Texture, THREE.Texture] {
  const color = cached(`facade-c-${key}`, () => {
    const S = o.detailedApt ? 512 : 256;
    const sc = S / 256;
    const [c, ctx] = canvas(S, S);
    ctx.fillStyle = o.wall;
    ctx.fillRect(0, 0, S, S);
    if (o.bricks) {
      for (let y = 0; y < S; y += 10 * sc) {
        const off = (Math.round(y / (10 * sc)) % 2) ? 12 * sc : 0;
        for (let x = -24 * sc; x < S; x += 24 * sc) {
          const l = 0.85 + rand() * 0.25;
          ctx.fillStyle = shade(o.wall, l);
          ctx.fillRect(x + off + sc, y + sc, 22 * sc, 8 * sc);
        }
      }
    } else {
      noise(ctx, S, S, o.detailedApt ? 0.055 : 0.08, o.detailedApt ? 4200 : 2500);
    }
    if (o.detailedApt) {
      // Subtle vertical architectural pilasters on bay edges & top floor-slab shadow
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(0, 0, 10 * sc, S);
      ctx.fillStyle = 'rgba(0,0,0,0.07)';
      ctx.fillRect(S - 8 * sc, 0, 8 * sc, S);
      ctx.fillStyle = 'rgba(0,0,0,0.11)';
      ctx.fillRect(0, 0, S, 7 * sc);
      // Fine plaster expansion grooves
      ctx.fillStyle = 'rgba(0,0,0,0.055)';
      ctx.fillRect(0, Math.round(S * 0.5), S, 2 * sc);
    }
    if (o.band) {
      ctx.fillStyle = o.band;
      ctx.fillRect(0, S - 18 * sc, S, 18 * sc);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(0, S - 18 * sc, S, 2.5 * sc);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, S - 3 * sc, S, 3 * sc);
    }
    const [x0, y0, x1, y1] = o.win.map((v) => v * S);
    if (x1 <= x0) return toTexture(c);
    // Deep architectural window recess shadow
    ctx.fillStyle = o.wallDark;
    ctx.fillRect(x0 - 6 * sc, y0 - 6 * sc, x1 - x0 + 12 * sc, y1 - y0 + 14 * sc);
    if (o.detailedApt) {
      // Decorative light surround trim (söve)
      ctx.strokeStyle = 'rgba(248, 245, 238, 0.72)';
      ctx.lineWidth = 4 * sc;
      ctx.strokeRect(x0 - 6 * sc, y0 - 6 * sc, x1 - x0 + 12 * sc, y1 - y0 + 12 * sc);
    }
    // Outer PVC frame
    ctx.fillStyle = o.frame;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // Tinted sky/interior glass gradient
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, o.detailedApt ? '#8cb4cf' : '#9fc1d8');
    g.addColorStop(0.45, '#35536b');
    g.addColorStop(1, '#182838');
    const f = 7 * sc;
    ctx.fillStyle = g;
    ctx.fillRect(x0 + f, y0 + f, x1 - x0 - 2 * f, y1 - y0 - 2 * f);
    if (o.detailedApt) {
      // Subtle warm interior tulle curtain hints on left/right window edges
      const curW = (x1 - x0 - 2 * f) * 0.22;
      ctx.fillStyle = 'rgba(246, 242, 232, 0.24)';
      ctx.fillRect(x0 + f, y0 + f, curW, y1 - y0 - 2 * f);
      ctx.fillRect(x1 - f - curW, y0 + f, curW, y1 - y0 - 2 * f);
      // Warm interior room glow tint at bottom of glass
      const warm = ctx.createLinearGradient(0, y0 + (y1 - y0) * 0.55, 0, y1 - f);
      warm.addColorStop(0, 'rgba(255, 215, 160, 0)');
      warm.addColorStop(1, 'rgba(255, 205, 140, 0.14)');
      ctx.fillStyle = warm;
      ctx.fillRect(x0 + f, y0 + (y1 - y0) * 0.55, x1 - x0 - 2 * f, (y1 - y0) * 0.45 - f);
    }
    // Diagonal sky reflection streak
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(x0 + f, y0 + (y1 - y0) * 0.55);
    ctx.lineTo(x0 + (x1 - x0) * 0.45, y0 + f);
    ctx.lineTo(x0 + (x1 - x0) * 0.62, y0 + f);
    ctx.lineTo(x0 + f, y0 + (y1 - y0) * 0.8);
    ctx.fill();
    // Mullions & sash lines
    ctx.fillStyle = o.frame;
    ctx.fillRect((x0 + x1) / 2 - 3 * sc, y0, 6 * sc, y1 - y0);
    ctx.fillRect(x0, y0 + (y1 - y0) * 0.3 - 3 * sc, x1 - x0, 6 * sc);
    if (o.detailedApt) {
      // Crisp sash shadow + silver window handle
      ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
      ctx.fillRect((x0 + x1) / 2 - 0.5 * sc, y0 + f, 1.5 * sc, y1 - y0 - 2 * f);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect((x0 + x1) / 2 + 5 * sc, y0 + (y1 - y0) * 0.58, 3 * sc, 10 * sc);
    }
    // Marble windowsill (denizlik) + drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x0 - 8 * sc, y1 + 6 * sc, x1 - x0 + 16 * sc, 5 * sc);
    ctx.fillStyle = '#e2ddd4';
    ctx.fillRect(x0 - 8 * sc, y1, x1 - x0 + 16 * sc, 6 * sc);
    if (o.balcony) {
      ctx.fillStyle = 'rgba(32,36,44,0.88)';
      ctx.fillRect(x0 - 14 * sc, y1 - (y1 - y0) * 0.36, x1 - x0 + 28 * sc, 4 * sc);
      for (let x = x0 - 14 * sc; x < x1 + 14 * sc; x += 9 * sc) {
        ctx.fillRect(x, y1 - (y1 - y0) * 0.36, 2 * sc, (y1 - y0) * 0.36 + 6 * sc);
      }
    }
    return toTexture(c);
  });
  const rough = cached(`facade-r-${key}`, () => {
    const S = 128;
    const [c, ctx] = canvas(S, S);
    ctx.fillStyle = '#e6e6e6';
    ctx.fillRect(0, 0, S, S);
    const [x0, y0, x1, y1] = o.win.map((v) => v * S);
    ctx.fillStyle = '#141414';
    ctx.fillRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6);
    return toTexture(c, false);
  });
  return [color, rough];
}

export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

export function asphaltTexture(): THREE.Texture {
  return cached('asphalt', () => {
    const S = 256;
    const [c, ctx] = canvas(S, S);
    ctx.fillStyle = '#3b3d40';
    ctx.fillRect(0, 0, S, S);
    noise(ctx, S, S, 0.25, 9000);
    // centre dashed line (texture repeats along U)
    ctx.fillStyle = '#e8e2cf';
    ctx.fillRect(0, S / 2 - 3, S * 0.5, 6);
    // edge lines
    ctx.fillStyle = 'rgba(235,235,235,0.8)';
    ctx.fillRect(0, 10, S, 4);
    ctx.fillRect(0, S - 14, S, 4);
    return toTexture(c);
  });
}

export function plainAsphaltTexture(): THREE.Texture {
  return cached('asphalt-plain', () => {
    const S = 256;
    const [c, ctx] = canvas(S, S);
    ctx.fillStyle = '#3b3d40';
    ctx.fillRect(0, 0, S, S);
    noise(ctx, S, S, 0.25, 9000);
    return toTexture(c);
  });
}

export function sidewalkTexture(): THREE.Texture {
  return cached('sidewalk', () => {
    const S = 128;
    const [c, ctx] = canvas(S, S);
    ctx.fillStyle = '#b9b2a6';
    ctx.fillRect(0, 0, S, S);
    noise(ctx, S, S, 0.12, 1500);
    ctx.strokeStyle = 'rgba(80,70,60,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= S; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
    }
    return toTexture(c);
  });
}

export function grassTexture(): THREE.Texture {
  return cached('grass', () => {
    const S = 256;
    const [c, ctx] = canvas(S, S);
    ctx.fillStyle = '#6f8f45';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) {
      const g = 110 + rand() * 70;
      ctx.fillStyle = `rgba(${g * 0.55},${g},${g * 0.35},0.5)`;
      ctx.fillRect(rand() * S, rand() * S, 1, 2 + rand() * 3);
    }
    // dry patches (Ankara steppe feel)
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(170,150,95,${0.12 + rand() * 0.15})`;
      ctx.beginPath();
      ctx.arc(rand() * S, rand() * S, 8 + rand() * 22, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTexture(c);
  });
}

export function dirtTexture(): THREE.Texture {
  return cached('dirt', () => {
    const S = 256;
    const [c, ctx] = canvas(S, S);
    ctx.fillStyle = '#a89878';
    ctx.fillRect(0, 0, S, S);
    noise(ctx, S, S, 0.2, 7000);
    for (let i = 0; i < 25; i++) {
      ctx.fillStyle = `rgba(110,140,70,${0.15 + rand() * 0.2})`;
      ctx.beginPath();
      ctx.arc(rand() * S, rand() * S, 6 + rand() * 18, 0, Math.PI * 2);
      ctx.fill();
    }
    return toTexture(c);
  });
}

/** School yard with painted assembly lines, basketball court and markings. Size in metres. */
export function yardTexture(w: number, h: number): THREE.Texture {
  return cached(`yard-${w}x${h}`, () => {
    const ppm = 16;
    const [c, ctx] = canvas(w * ppm, h * ppm);
    const W = c.width, H = c.height;
    ctx.fillStyle = '#a7a39b';
    ctx.fillRect(0, 0, W, H);
    noise(ctx, W, H, 0.12, 40000);
    // expansion joints
    ctx.strokeStyle = 'rgba(60,55,50,0.25)';
    ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 4 * ppm) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 4 * ppm) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const m = (v: number) => v * ppm;
    // Basketball court: x 4..24, y 16..38 (local metres from yard's NW corner)
    ctx.fillStyle = '#3f6e8e';
    ctx.fillRect(m(4), m(18), m(20), m(22));
    ctx.fillStyle = '#b4573d';
    ctx.fillRect(m(5), m(19), m(18), m(20));
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(m(5), m(19), m(18), m(20));
    ctx.beginPath(); ctx.moveTo(m(5), m(29)); ctx.lineTo(m(23), m(29)); ctx.stroke();
    ctx.beginPath(); ctx.arc(m(14), m(29), m(1.8), 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(m(12), m(19), m(4), m(5));
    ctx.strokeRect(m(12), m(34), m(4), m(5));
    ctx.beginPath(); ctx.arc(m(14), m(19), m(6.75), 0, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(m(14), m(39), m(6.75), Math.PI, Math.PI * 2); ctx.stroke();
    // Assembly (tören) lines in front of the entrance: rows of yellow dashes
    ctx.fillStyle = '#f2c230';
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 10; col++) {
        ctx.fillRect(m(30 + col * 1.6), m(9 + row * 1.6), m(1.0), m(0.18));
      }
    }
    // class labels
    ctx.font = `bold ${m(0.9)}px Segoe UI, Arial`;
    ctx.fillStyle = '#ffffff';
    ['5-A', '5-B', '6-A', '6-B', '6-G', '7-A', '7-B', '8-A'].forEach((t, i) => {
      ctx.fillText(t, m(27.4), m(9.4 + i * 1.6));
    });
    // Big circle
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(m(54), m(32), m(5), 0, Math.PI * 2); ctx.stroke();
    // walkway to the gate
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let y = m(22); y < H - m(1); y += m(2)) {
      ctx.fillRect(m(37), y, m(0.25), m(1.1));
      ctx.fillRect(m(42), y, m(0.25), m(1.1));
    }
    // Hopscotch
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) ctx.strokeRect(m(60), m(6 + i * 1.2), m(1.2), m(1.2));
    return toTexture(c, true, false);
  });
}

export function signTexture(lines: string[], opts: { bg?: string; fg?: string; w?: number; h?: number; font?: string; border?: string } = {}): THREE.Texture {
  const w = opts.w ?? 1024, h = opts.h ?? 160;
  const [c, ctx] = canvas(w, h);
  ctx.fillStyle = opts.bg ?? '#f5f1e6';
  ctx.fillRect(0, 0, w, h);
  const borderW = opts.border ? Math.max(8, Math.round(Math.min(w, h) * 0.026)) : 0;
  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = borderW;
    const inset = borderW / 2 + 3;
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  }
  ctx.fillStyle = opts.fg ?? '#1c2a4a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const padX = opts.border ? Math.max(48, Math.round(w * 0.065)) : Math.max(24, Math.round(w * 0.035));
  const padY = opts.border ? Math.max(20, Math.round(h * 0.11)) : Math.max(12, Math.round(h * 0.07));
  const maxW = Math.max(40, w - padX * 2);
  const innerH = Math.max(24, h - padY * 2);
  const lh = innerH / Math.max(1, lines.length);
  lines.forEach((l, i) => {
    const cy = padY + lh * (i + 0.5);
    if (opts.font) {
      ctx.font = opts.font;
    } else {
      let size = Math.round(lh * (lines.length === 1 ? 0.62 : i === 0 ? 0.55 : 0.42));
      ctx.font = `bold ${size}px Segoe UI, Arial`;
      const measured = ctx.measureText(l).width;
      if (measured > maxW && measured > 0) {
        size = Math.max(13, Math.floor((size * maxW) / measured));
        ctx.font = `bold ${size}px Segoe UI, Arial`;
      }
    }
    ctx.fillText(l, w / 2, cy, maxW);
  });
  return toTexture(c, true, false);
}

export interface DynamicBlackboard {
  texture: THREE.CanvasTexture;
  draw: (
    header: string,
    teacher: string,
    lines: [string, string, string],
  ) => void;
}

/** Live-updatable 6-G blackboard texture (reuses one canvas so lesson switches allocate zero GPU memory). */
export function createDynamicBlackboard(): DynamicBlackboard {
  const [c, ctx] = canvas(1024, 384);
  const texture = toTexture(c, true, false);

  const draw = (
    header: string,
    teacher: string,
    lines: [string, string, string],
  ) => {
    ctx.fillStyle = '#25382e';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < 384; y += 16) ctx.fillRect(0, y, 1024, 2);

    // Header bar (active course & teacher only — no duty student footer)
    ctx.fillStyle = 'rgba(245,245,235,0.96)';
    ctx.font = 'bold 44px Segoe UI, Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(header, 32, 68, 640);

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 30px Segoe UI, Arial';
    ctx.textAlign = 'right';
    ctx.fillText(teacher, 990, 66, 310);

    // Chalk divider
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(32, 88, 960, 3);

    // Lesson lines (clean generous vertical spacing)
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(244,244,234,0.94)';
    ctx.font = '35px Segoe UI, Arial';
    lines.forEach((line, idx) => {
      ctx.fillText(line, 36, 158 + idx * 78, 952);
    });

    texture.needsUpdate = true;
  };

  draw(
    '6-G  •  Matematik',
    'Mihrican',
    ['1) Kesirler: 3/4 + 1/8 = 7/8', '2) Denklem: 2x + 6 = 14  →  x = 4', 'Ödev: Ders Kitabı s. 112 (1–10)'],
  );

  return { texture, draw };
}

export function blackboardTexture(): THREE.Texture {
  return createDynamicBlackboard().texture;
}

export function flagTexture(): THREE.Texture {
  return cached('flag-tr', () => {
    const [c, ctx] = canvas(300, 200);
    ctx.fillStyle = '#e30a17';
    ctx.fillRect(0, 0, 300, 200);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(105, 100, 50, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e30a17';
    ctx.beginPath(); ctx.arc(118, 100, 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 9.5 : 25;
      const a = (i * Math.PI) / 5;
      ctx.lineTo(178 + Math.cos(a) * r, 100 + Math.sin(a) * r);
    }
    ctx.fill();
    return toTexture(c, true, false);
  });
}

/** Floating name tag above NPCs. */
export function nameTagTexture(name: string, role: string, color: string): THREE.Texture {
  const [c, ctx] = canvas(512, 128);
  ctx.fillStyle = 'rgba(12,14,18,0.72)';
  roundRect(ctx, 4, 4, 504, 120, 26);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(22, 30, 8, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Segoe UI, Arial';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 46, 50);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '28px Segoe UI, Arial';
  ctx.fillText(role, 46, 94);
  return toTexture(c, true, false);
}

export function iconTexture(symbol: string, color: string): THREE.Texture {
  return cached(`icon-${symbol}-${color}`, () => {
    const [c, ctx] = canvas(128, 128);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(64, 64, 56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.font = 'bold 86px Segoe UI, Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, 64, 70);
    return toTexture(c, true, false);
  });
}

/** Vertical gradient for GTA-style mission marker beams. */
export function beamTexture(): THREE.Texture {
  return cached('beam', () => {
    const [c, ctx] = canvas(4, 128);
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0.9)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
    return toTexture(c, false, false);
  });
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Lightweight 128x128 terrazzo/striped Turkish school corridor tile texture. */
export function schoolTileTexture(): THREE.Texture {
  return cached('school-tile', () => {
    const [c, ctx] = canvas(128, 128);
    ctx.fillStyle = '#e8e2d5';
    ctx.fillRect(0, 0, 128, 128);
    // Subtle checkerboard gloss variation
    ctx.fillStyle = '#dfd8c8';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillRect(64, 64, 64, 64);
    // Light diagonal terrazzo veining & speckles
    noise(ctx, 128, 128, 0.055, 650);
    ctx.strokeStyle = 'rgba(130, 120, 102, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 62, 62);
    ctx.strokeRect(65, 1, 62, 62);
    ctx.strokeRect(1, 65, 62, 62);
    ctx.strokeRect(65, 65, 62, 62);
    // Faint sheen stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, 0, 128, 4);
    ctx.fillRect(0, 64, 128, 3);
    return toTexture(c, true, true);
  });
}

/** Lightweight 128x128 fine plaster/paint grain texture for school walls. */
export function plasterGrainTexture(baseHex = '#eee8da'): THREE.Texture {
  return cached(`plaster-${baseHex}`, () => {
    const [c, ctx] = canvas(128, 128);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);
    noise(ctx, 128, 128, 0.045, 900);
    return toTexture(c, true, true);
  });
}

/** Lightweight 128x128 wood/walnut grain texture for doors, frames, and desks. */
export function woodGrainTexture(baseHex = '#8a5a35', grainHex = '#5f3b20'): THREE.Texture {
  return cached(`wood-${baseHex}-${grainHex}`, () => {
    const [c, ctx] = canvas(128, 128);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = grainHex;
    for (let y = 0; y < 128; y += 5) {
      const a = 0.08 + rand() * 0.14;
      ctx.globalAlpha = a;
      ctx.fillRect(0, y, 128, 1 + Math.floor(rand() * 2));
    }
    ctx.globalAlpha = 1;
    noise(ctx, 128, 128, 0.035, 350);
    return toTexture(c, true, true);
  });
}

/** Scale a BoxGeometry's per-face UVs so textures tile in world units (tileU x tileV metres). */
export function worldUVBox(w: number, h: number, d: number, tileU: number, tileV: number): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // face order: +x, -x, +y, -y, +z, -z ; 4 verts each
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [fu, fv] = dims[f];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, (uv.getX(idx) * fu) / tileU, (uv.getY(idx) * fv) / tileV);
    }
  }
  uv.needsUpdate = true;
  return g;
}
