import * as THREE from 'three';
import { materials } from './materials';
import { signTexture } from './textures';
import { boxMM, groundPlane, type WorldContext } from './types';

export interface PideKebabSpots {
  counterSpot: THREE.Vector3;
  staffPos: THREE.Vector3;
  entrance: THREE.Vector3;
}

/**
 * Walkable "Has Atakent Pide Kebab" restaurant on the north end of the commercial strip
 * right beside Aktaş Kırtasiye (x: 86.0..95.5, z: -37.2..-30.4):
 * - Warm terracotta/wood exterior with crisp "HAS ATAKENT PİDE KEBAB" fascia signs
 * - Walkable tiled interior with brick stone oven (taş fırın with glowing embers),
 *   serving counter, wooden dining tables, and wall menu board.
 */
export function buildPideKebabShop(ctx: WorldContext): PideKebabSpots {
  const M = materials();
  const X0 = 86.0;
  const X1 = 95.5;
  const Z0 = -37.2;
  const Z1 = -30.4;
  const H = 4.0;
  const W = 0.28;

  const brickRedMat = new THREE.MeshStandardMaterial({ color: '#9a2a1f', roughness: 0.58 });
  const warmWoodMat = new THREE.MeshStandardMaterial({ color: '#7c4a26', roughness: 0.65 });
  const creamWall = new THREE.MeshStandardMaterial({ color: '#fdf5e6', roughness: 0.85 });
  const goldTrim = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.42 });

  // Sidewalk promenade extension & interior floor
  groundPlane(ctx, 82, 86, -37.5, -30.0, 0.025, M.sidewalk, 1.5);
  groundPlane(ctx, X0 + W, X1 - W, Z0 + W, Z1 - W, 0.032, M.floorTile, 1.1);

  // Outer walls (East back, North, South) + Roof fascia
  boxMM(ctx, X1 - W, X1, 0, H, Z0 + W, Z1 - W, [brickRedMat, creamWall, M.roof, M.ceiling, brickRedMat, brickRedMat]);
  boxMM(ctx, X0, X1, 0, H, Z0, Z0 + W, [brickRedMat, brickRedMat, M.roof, M.ceiling, creamWall, brickRedMat]);
  boxMM(ctx, X0, X1, 0, H, Z1 - W, Z1, [brickRedMat, brickRedMat, M.roof, M.ceiling, brickRedMat, creamWall]);
  boxMM(ctx, X0 - 0.12, X1 + 0.12, H, H + 0.36, Z0 - 0.12, Z1 + 0.12, goldTrim, { collide: false });

  // West front wall with wide 3.2m open walkable entrance (z: -35.4..-32.2)
  const dZ0 = -35.4;
  const dZ1 = -32.2;
  for (const [zA, zB] of [[Z0 + W, dZ0], [dZ1, Z1 - W]] as const) {
    boxMM(ctx, X0, X0 + W, 0, 0.72, zA, zB, brickRedMat);
    boxMM(ctx, X0 + 0.08, X0 + 0.2, 0.72, 3.0, zA, zB, M.glass, { cast: false, seeThrough: true });
    boxMM(ctx, X0, X0 + W, 3.0, H, zA, zB, brickRedMat, { collide: false });
  }
  boxMM(ctx, X0, X0 + W, 3.0, H, dZ0, dZ1, brickRedMat, { collide: false });

  // Crisp exterior fascia signs ("HAS ATAKENT PİDE KEBAB")
  const fasciaMat = new THREE.MeshStandardMaterial({
    map: signTexture(['HAS ATAKENT PİDE KEBAB', 'Taş Fırın Lahmacun • Öğrenci Servis • Dürüm'], {
      w: 1024, h: 192, bg: '#7f1d1d', fg: '#fef08a', border: '#f59e0b',
    }),
    emissive: '#2c0707',
    roughness: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const westSign = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.94), fasciaMat);
  westSign.position.set(X0 - 0.15, 3.55, (Z0 + Z1) / 2);
  westSign.rotation.y = -Math.PI / 2;
  const northSign = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 0.94), fasciaMat);
  northSign.position.set((X0 + X1) / 2, 3.55, Z0 - 0.15);
  northSign.rotation.y = Math.PI;
  ctx.root.add(westSign, northSign);

  // Serving counter (Hatice Abla stands behind at x = 92.4)
  boxMM(ctx, 90.6, 91.5, 0.03, 1.0, Z0 + 1.1, Z1 - 1.1, warmWoodMat);
  boxMM(ctx, 90.52, 91.58, 1.0, 1.08, Z0 + 1.05, Z1 - 1.05, M.white, { collide: false });

  // Traditional brick stone oven (Taş Fırın) with glowing ember interior on the east back wall!
  boxMM(ctx, 93.4, 95.15, 0.03, 2.35, -35.2, -32.4, M.brick);
  const fireMat = new THREE.MeshStandardMaterial({
    color: '#f97316',
    emissive: '#ea580c',
    emissiveIntensity: 1.8,
    roughness: 0.4,
  });
  const ovenMouth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 1.1), fireMat);
  ovenMouth.position.set(93.36, 1.32, -33.8);
  ctx.root.add(ovenMouth);

  // Pide & Lahmacun wooden serving paddle on counter
  const lahmacunMat = new THREE.MeshStandardMaterial({ color: '#c87338', roughness: 0.72 });
  for (let i = 0; i < 3; i++) {
    const lh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12), lahmacunMat);
    lh.position.set(91.02, 1.1, -34.8 + i * 0.72);
    ctx.root.add(lh);
  }

  // Two cozy wooden dining tables inside
  for (const tz of [-35.8, -31.8]) {
    boxMM(ctx, 87.6, 88.8, 0.74, 0.8, tz - 0.45, tz + 0.45, warmWoodMat);
    boxMM(ctx, 88.1, 88.3, 0.03, 0.74, tz - 0.1, tz + 0.1, M.metalDark, { collide: false });
  }

  // Wall Menu Board behind Hatice Abla
  const menuBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.25),
    new THREE.MeshStandardMaterial({
      map: signTexture(
        ['HAS ATAKENT PİDE KEBAB • HATİCE ABLA', 'Lahmacun: 65 TL • Dürüm + Ayran: 120 TL', 'Öğrenci Servis: 140 TL • Afiyet Olsun!'],
        { w: 1024, h: 320, bg: '#3b1512', fg: '#fef3c7', border: '#f59e0b' },
      ),
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  menuBoard.position.set(X1 - W - 0.05, 2.75, (Z0 + Z1) / 2);
  menuBoard.rotation.y = -Math.PI / 2;
  ctx.root.add(menuBoard);

  // Warm interior restaurant light
  const shopLight = new THREE.PointLight(0xffdfb0, 14, 18, 1.4);
  shopLight.position.set(90.5, 3.4, (Z0 + Z1) / 2);
  ctx.root.add(shopLight);

  ctx.zones.push({
    id: 'pidekebab',
    label: 'Has Atakent Pide Kebab',
    minX: X0,
    maxX: X1,
    minZ: Z0,
    maxZ: Z1,
  });
  ctx.map.push({ x0: X0, z0: Z0, x1: X1, z1: Z1, color: '#9a2a1f', layer: 5, label: 'PİDE' });

  return {
    counterSpot: new THREE.Vector3(89.6, 0, (Z0 + Z1) / 2),
    staffPos: new THREE.Vector3(92.35, 0.03, (Z0 + Z1) / 2),
    entrance: new THREE.Vector3(84.8, 0, (Z0 + Z1) / 2),
  };
}
