import * as THREE from 'three';
import { COLORS, CONFIG } from '../game/config';
import {
  asphaltTexture, dirtTexture, facadeTextures, grassTexture, plainAsphaltTexture,
  plasterGrainTexture, schoolTileTexture, sidewalkTexture, woodGrainTexture,
} from './textures';

/** Shared material library (created once, reused everywhere to keep draw state small). */
function std(p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial(p);
}

function interiorTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eee8da';
  ctx.fillRect(0, 0, 64, 256);
  // Subtle plaster grain for upper cream paint
  for (let i = 0; i < 420; i++) {
    const v = 220 + (i % 25);
    ctx.fillStyle = `rgba(${v},${v - 4},${v - 12},0.16)`;
    ctx.fillRect((i * 19) % 64, (i * 37) % 158, 2, 2);
  }
  ctx.fillStyle = '#7ea39b'; // refined Turkish school two-tone oil paint
  ctx.fillRect(0, 256 * 0.62, 64, 256 * 0.38);
  ctx.fillStyle = '#53726b';
  ctx.fillRect(0, 256 * 0.62, 64, 5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

let lib: ReturnType<typeof create> | null = null;

function create() {
  const [terraMap, terraRough] = facadeTextures('terracotta', {
    wall: COLORS.terracotta, wallDark: COLORS.terracottaDark, frame: COLORS.windowFrame,
    win: [0.17, 0.2, 0.83, 0.74], band: '#9a4a33',
  });
  const [terraDarkMap, terraDarkRough] = facadeTextures('terracotta-dark', {
    wall: '#8c4a35', wallDark: '#6a3424', frame: COLORS.windowFrame,
    win: [0.3, 0.12, 0.7, 0.82], band: '#7a3d2b',
  });
  const [brickMap, brickRough] = facadeTextures('brick', {
    wall: COLORS.brick, wallDark: COLORS.brickDark, frame: COLORS.windowFrame,
    win: [0.2, 0.22, 0.8, 0.7], bricks: true,
  });
  const [brickPlainMap] = facadeTextures('brick-plain', {
    wall: COLORS.brick, wallDark: COLORS.brick, frame: COLORS.brick,
    win: [0, 0, 0, 0], bricks: true,
  });
  const walk = sidewalkTexture();
  return {
    terracotta: std({ map: terraMap, roughnessMap: terraRough, roughness: 1, metalness: 0.05 }),
    terracottaDark: std({ map: terraDarkMap, roughnessMap: terraDarkRough, roughness: 1, metalness: 0.05 }),
    brickWindows: std({ map: brickMap, roughnessMap: brickRough, roughness: 1, metalness: 0.03 }),
    brick: std({ map: brickPlainMap, roughness: 0.9 }),
    interior: std({ map: interiorTexture(), roughness: 0.85 }),
    interiorUpper: std({ map: plasterGrainTexture('#eee8da'), roughness: 0.86 }),
    ceiling: std({ color: '#f3f1ea', roughness: 0.95 }),
    roof: std({ color: '#8d8a85', roughness: 0.95 }),
    parapet: std({ color: '#d9cbb5', roughness: 0.8 }),
    stone: std({ color: '#7a6f66', roughness: 0.9 }),
    concrete: std({ color: '#c9c3b8', roughness: 0.9 }),
    floorTile: std({
      map: schoolTileTexture(),
      color: '#f2ece0',
      roughness: 0.28,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    asphalt: std({ map: asphaltTexture(), roughness: 0.92 }),
    asphaltPlain: std({ map: plainAsphaltTexture(), roughness: 0.92 }),
    sidewalk: std({ map: walk, roughness: 0.85 }),
    grass: std({ map: grassTexture(), roughness: 1 }),
    dirt: std({ map: dirtTexture(), roughness: 1 }),
    lotConcrete: std({ map: walk, color: '#bdb6aa', roughness: 0.9 }),
    wood: std({ map: woodGrainTexture('#825432', '#52321b'), roughness: 0.62 }),
    woodLight: std({ map: woodGrainTexture('#c49866', '#9a7144'), roughness: 0.56 }),
    metal: std({ color: '#5d646b', roughness: 0.4, metalness: 0.8 }),
    metalDark: std({ color: '#2b2f33', roughness: 0.5, metalness: 0.7 }),
    locker: std({ color: '#5f7d93', roughness: 0.45, metalness: 0.5 }),
    glass: CONFIG.graphics.isMobile
      ? std({ color: '#a9c8d8', roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.36, depthWrite: false })
      : new THREE.MeshPhysicalMaterial({
          color: '#a9c8d8', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35,
          envMapIntensity: 1.5, depthWrite: false,
        }),
    white: std({ color: '#f2f2ee', roughness: 0.6 }),
    lightPanel: std({ color: '#ffffff', emissive: '#fff8e8', emissiveIntensity: 1.6 }),
    red: std({ color: '#c8102e', roughness: 0.5 }),
    chairBlue: std({ color: '#2f5d8a', roughness: 0.5 }),
    deskTop: std({ map: woodGrainTexture('#d8c4a2', '#b59c73'), roughness: 0.52 }),
  };
}

export function materials(): ReturnType<typeof create> {
  if (!lib) lib = create();
  return lib;
}
