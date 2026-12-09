import * as THREE from 'three';
import { materials } from './materials';
import { signTexture } from './textures';
import { boxMM, groundPlane, type WorldContext } from './types';

export interface KomageneSpots {
  counterSpot: THREE.Vector3;
  staffPos: THREE.Vector3;
  entrance: THREE.Vector3;
}

/**
 * Walkable "Komagene - Etsiz Çiğ Köfte" shop right next to Kardeş Payı Market
 * along Atakent Caddesi (x: 86.0..95.5, z: 18.8..25.6):
 * - Corporate yellow-red exterior with crisp "KOMAGENE - Etsiz Çiğ Köfte" signs
 * - Walkable tiled interior with serving counter, stainless çiğ köfte tray,
 *   greens/lavash section, drink cooler, and wall price/menu board.
 */
export function buildKomageneShop(ctx: WorldContext): KomageneSpots {
  const M = materials();
  const X0 = 86.0;
  const X1 = 95.5;
  const Z0 = 18.8;
  const Z1 = 25.6;
  const H = 4.0;
  const W = 0.28;

  const redMat = new THREE.MeshStandardMaterial({ color: '#dc1e25', roughness: 0.45 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.48 });
  const innerWall = new THREE.MeshStandardMaterial({ color: '#fff8e7', roughness: 0.85 });

  // Sidewalk extension connecting Kardeş Payı Market promenade smoothly to Komagene entrance
  groundPlane(ctx, 82, 86, 18, 26, 0.025, M.sidewalk, 1.5);
  // Shop interior tiled floor
  groundPlane(ctx, X0 + W, X1 - W, Z0 + W, Z1 - W, 0.032, M.floorTile, 1.1);

  // Outer walls (Back east, North, South) + Roof slab
  boxMM(ctx, X1 - W, X1, 0, H, Z0 + W, Z1 - W, [redMat, innerWall, M.roof, M.ceiling, redMat, redMat]);
  boxMM(ctx, X0, X1, 0, H, Z0, Z0 + W, [redMat, redMat, M.roof, M.ceiling, innerWall, redMat]);
  boxMM(ctx, X0, X1, 0, H, Z1 - W, Z1, [redMat, redMat, M.roof, M.ceiling, redMat, innerWall]);
  boxMM(ctx, X0 - 0.12, X1 + 0.12, H, H + 0.35, Z0 - 0.12, Z1 + 0.12, yellowMat, { collide: false });

  // West front wall with wide 3.2m open walkable entrance (z: 20.6..23.8)
  const dZ0 = 20.6;
  const dZ1 = 23.8;
  // North & south storefront flanks (kickplate + display glass + red transom)
  for (const [zA, zB] of [[Z0 + W, dZ0], [dZ1, Z1 - W]] as const) {
    boxMM(ctx, X0, X0 + W, 0, 0.72, zA, zB, redMat);
    boxMM(ctx, X0 + 0.08, X0 + 0.2, 0.72, 3.0, zA, zB, M.glass, { cast: false, seeThrough: true });
    boxMM(ctx, X0, X0 + W, 3.0, H, zA, zB, redMat, { collide: false });
  }
  // Open entrance header (collide: false)
  boxMM(ctx, X0, X0 + W, 3.0, H, dZ0, dZ1, redMat, { collide: false });

  // Corporate Yellow-Red Signboards ("KOMAGENE - Etsiz Çiğ Köfte") on BOTH West & South facades!
  const fasciaMat = new THREE.MeshStandardMaterial({
    map: signTexture(['KOMAGENE - Etsiz Çiğ Köfte', 'Taze Günlük Çiğ Köfte • Dürüm • Ayran'], {
      w: 1024, h: 192, bg: '#dc1e25', fg: '#facc15', border: '#facc15',
    }),
    emissive: '#3a0608',
    roughness: 0.38,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const westSign = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.92), fasciaMat);
  westSign.position.set(X0 - 0.15, 3.55, (Z0 + Z1) / 2);
  westSign.rotation.y = -Math.PI / 2;
  const southSign = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 0.95), fasciaMat);
  southSign.position.set((X0 + X1) / 2, 3.55, Z1 + 0.15);
  ctx.root.add(westSign, southSign);

  // Interior warm light + ceiling panel
  const light = new THREE.PointLight(0xfff4d6, 15, 16, 1.3);
  light.position.set(90.6, 3.5, 22.2);
  ctx.root.add(light);
  const lp = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), M.lightPanel);
  lp.rotation.x = Math.PI / 2;
  lp.position.set(90.6, H - 0.04, 22.2);
  ctx.root.add(lp);

  // Serving Counter (x: 91.2..92.4, z: 19.8..24.6) + Glass Sneeze-Guard
  boxMM(ctx, 91.2, 92.4, 0, 0.96, 19.8, 24.6, redMat, { tag: 'komagene-counter' });
  boxMM(ctx, 91.15, 92.45, 0.96, 1.02, 19.75, 24.65, yellowMat, { collide: false });
  boxMM(ctx, 91.22, 91.55, 1.02, 1.48, 20.1, 24.3, M.glass, { collide: false, cast: false });

  // Stainless Steel Çiğ Köfte Tray (çiğ köfte tepsisi) + Spiced Çiğ Köfte Mound
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.07, 16), M.metal);
  tray.position.set(91.75, 1.055, 21.5);
  const cigKofteMat = new THREE.MeshStandardMaterial({ color: '#5c1f16', roughness: 0.78 });
  const mound = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), cigKofteMat);
  mound.scale.set(1.0, 0.65, 1.0);
  mound.position.set(91.75, 1.08, 21.5);
  ctx.root.add(tray, mound);

  // Greens (yeşillik: marul, nane, limon, turşu) & Lavash (lavaş) Section
  const lettuceMat = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.8 });
  const lemonMat = new THREE.MeshStandardMaterial({ color: '#fde047', roughness: 0.6 });
  const lavashMat = new THREE.MeshStandardMaterial({ color: '#f3e5c2', roughness: 0.85 });
  boxMM(ctx, 91.45, 92.05, 1.02, 1.15, 22.35, 23.05, lettuceMat, { collide: false });
  boxMM(ctx, 91.45, 92.05, 1.02, 1.12, 23.15, 23.55, lemonMat, { collide: false });
  // Stack of lavash flatbreads
  boxMM(ctx, 91.5, 92.1, 1.02, 1.14, 23.7, 24.35, lavashMat, { collide: false });

  // Mini Ayran Cooler beside back wall
  boxMM(ctx, 94.1, 95.1, 0, 2.0, 23.5, 24.9, M.white);
  boxMM(ctx, 94.04, 94.1, 0.35, 1.85, 23.65, 24.75, M.glass, { collide: false, cast: false });

  // Wall Menu & Price Board behind counter (exact requested prices!)
  const menuBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.55),
    new THREE.MeshStandardMaterial({
      map: signTexture(
        [
          'KOMAGENE MENÜ',
          'Mega Çiğ Köfte Dürüm — 130 TL',
          'Çiğ Köfte Dürüm — 95 TL',
          'Aile Boyu Porsiyon — 320 TL',
          'Ayran — 25 TL',
        ],
        { w: 1024, h: 420, bg: '#261010', fg: '#facc15', border: '#dc1e25' },
      ),
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  menuBoard.position.set(X1 - W - 0.04, 2.45, 22.0);
  menuBoard.rotation.y = -Math.PI / 2;
  ctx.root.add(menuBoard);

  // Minimap & Zone
  ctx.map.push({ x0: X0, z0: Z0, x1: X1, z1: Z1, color: '#dc1e25', layer: 5, label: 'KOMAGENE' });
  ctx.zones.push({
    id: 'komagene',
    label: 'Komagene Etsiz Çiğ Köfte',
    minX: X0,
    maxX: X1,
    minZ: Z0,
    maxZ: Z1,
  });

  return {
    counterSpot: new THREE.Vector3(90.0, 0, 22.2),
    staffPos: new THREE.Vector3(93.1, 0, 22.2),
    entrance: new THREE.Vector3(84.4, 0, 22.2),
  };
}
