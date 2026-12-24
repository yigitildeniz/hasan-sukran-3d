import * as THREE from 'three';
import { materials } from './materials';
import { facadeTextures, signTexture, worldUVBox } from './textures';
import { boxMM, groundPlane, type WorldContext } from './types';
import { buildKomageneShop, type KomageneSpots } from './Komagene';
import { buildPideKebabShop, type PideKebabSpots } from './PideKebab';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface StationerySpot {
  id: string;
  name: string;
  price: number;
  pos: THREE.Vector3;
}

export interface KettleVisuals {
  setBoiling: (active: boolean, progress: number, time: number) => void;
}

export interface CommercialSpots {
  stationery: StationerySpot[];
  ablaFatmaSpot: THREE.Vector3;
  manavKasap: THREE.Vector3;
  marketCounter: THREE.Vector3;
  noodleShelf: THREE.Vector3;
  kettleStation: THREE.Vector3;
  kettleVisuals: KettleVisuals;
  parkingCenter: THREE.Vector3;
  komagene: KomageneSpots;
  pideKebab: PideKebabSpots;
}

/**
 * Long 5-storey apartment + ground-floor commercial strip immediately east of
 * Hasan Şükran Saruhan Ortaokulu (x: [62, 140], z: [-40, 26]):
 *
 * - Front car parking lot (x: 62..82, z: -32..22) with clear driveways, bay markings & parked cars
 * - Left-to-right ground-floor shops facing the school / parking lot (-X):
 *   1) Aktaş Kırtasiye (walkable interior, buyable stationery items)
 *   2) Manav & Kasap (rich produce & butcher storefront, view-only / non-purchasable)
 *   3) Kardeş Payı Market (walkable interior, buy noodle + hot-water kettle station)
 */
export function buildCommercialStrip(ctx: WorldContext): CommercialSpots {
  const M = materials();
  const W = 0.3;
  const GF_H = 4.2;
  const UPPER_FLOORS = 4;
  const FLOOR_H = 3.2;
  const ROOF_Y = GF_H + UPPER_FLOORS * FLOOR_H; // 17.0 m

  // Building footprint: 48 m long (z: -30..18), 16 m deep (x: 86..102)
  const BX0 = 86;
  const BX1 = 102;
  const BZ0 = -30;
  const BZ1 = 18;

  // ----------------------------------------------------------------- Block ground & Front Parking Lot
  // Base block sidewalk/concrete
  groundPlane(ctx, 62, 140, -40, 26, 0.006, M.lotConcrete, 3);

  // Parking lot asphalt (x: 62..82, z: -32..22) + smooth south driveway to Atakent Caddesi (z: 22..30)
  const parkMat = new THREE.MeshStandardMaterial({
    map: parkingLotTexture(),
    roughness: 0.9,
  });
  groundPlane(ctx, 62, 82, -32, 22, 0.022, parkMat, 0);
  // South driveway apron connecting parking lot to main avenue cleanly
  groundPlane(ctx, 65, 79, 22, 30, 0.022, M.asphaltPlain, 4);
  // West driveway apron connecting parking lot to school-side avenue (across from school east gate)
  groundPlane(ctx, 58, 62, 6, 20, 0.022, M.asphaltPlain, 4);

  // Flush shopfront tiled promenade (x: 82..86, z: -32..22) — zero step snagging
  groundPlane(ctx, 82, 86, -32, 22, 0.025, M.sidewalk, 1.5);

  // Parking lot signage ("OTOPARK") on north-west corner (clear of driveways)
  const parkPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.8, 8), M.metal);
  parkPole.position.set(62.8, 1.4, 21.2);
  parkPole.castShadow = true;
  const parkBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshStandardMaterial({
      map: signTexture(['P', 'OTOPARK'], { w: 256, h: 256, bg: '#164b9a', fg: '#ffffff', border: '#ffffff' }),
    }),
  );
  parkBoard.position.set(62.8, 2.7, 21.26);
  const parkBoardBack = parkBoard.clone();
  parkBoardBack.rotation.y = Math.PI;
  parkBoardBack.position.z = 21.14;
  ctx.root.add(parkPole, parkBoard, parkBoardBack);

  // Parked vehicles in the commercial strip parking lot are now live drivable Vehicles (see Atakent.ts)

  // Minimap entries
  ctx.map.push(
    { x0: 62, z0: -32, x1: 82, z1: 22, color: '#585d66', layer: 3, label: 'OTOPARK' },
    { x0: 82, z0: -32, x1: 86, z1: 22, color: '#cfc7b9', layer: 3 },
    { x0: BX0, z0: BZ0, x1: BX1, z1: BZ1, color: '#d8b794', layer: 5, label: 'DÜKKANLAR' },
  );

  // ----------------------------------------------------------------- Long Building Upper Floors (4 residential floors)
  const [aptMap, aptRough] = facadeTextures('strip-upper-v2', {
    wall: '#e6d8c3',
    wallDark: '#c4b196',
    frame: '#f6f4ef',
    win: [0.22, 0.16, 0.78, 0.72],
    balcony: true,
    band: '#cbb89e',
    detailedApt: true,
  });
  const upperMat = new THREE.MeshStandardMaterial({
    map: aptMap,
    roughnessMap: aptRough,
    roughness: 1,
    metalness: 0.04,
  });
  const upperMats = [upperMat, upperMat, M.roof, M.ceiling, upperMat, upperMat];
  boxMM(
    ctx,
    BX0,
    BX1,
    GF_H,
    ROOF_Y,
    BZ0,
    BZ1,
    upperMats,
    { collide: false },
    worldUVBox(BX1 - BX0, ROOF_Y - GF_H, BZ1 - BZ0, 3.6, FLOOR_H),
  );
  // Register collider ONLY for upper floors so ground-floor shop entrances remain wide open
  ctx.collision.addBox(BX0, BX1, GF_H, ROOF_Y, BZ0, BZ1);

  // Horizontal cornice trims & non-overlapping roof parapet
  for (let f = 0; f <= UPPER_FLOORS; f++) {
    const y = GF_H + f * FLOOR_H;
    boxMM(ctx, BX0 - 0.18, BX0 - 0.005, y - 0.08, y + 0.12, BZ0 - 0.1, BZ1 + 0.1, M.parapet, { collide: false });
  }
  boxMM(ctx, BX0, BX1, ROOF_Y + 0.005, ROOF_Y + 0.75, BZ0, BZ0 + 0.35, M.parapet, { collide: false });
  boxMM(ctx, BX0, BX1, ROOF_Y + 0.005, ROOF_Y + 0.75, BZ1 - 0.35, BZ1, M.parapet, { collide: false });
  boxMM(ctx, BX0, BX0 + 0.35, ROOF_Y + 0.005, ROOF_Y + 0.75, BZ0 + 0.35, BZ1 - 0.35, M.parapet, { collide: false });
  boxMM(ctx, BX1 - 0.35, BX1, ROOF_Y + 0.005, ROOF_Y + 0.75, BZ0 + 0.35, BZ1 - 0.35, M.parapet, { collide: false });
  boxMM(ctx, 91, 97, ROOF_Y + 0.005, ROOF_Y + 2.2, -18, -12, M.parapet, { collide: false });
  boxMM(ctx, 91, 97, ROOF_Y + 0.005, ROOF_Y + 2.2, 4, 10, M.parapet, { collide: false });

  // Ground-floor outer back/side/divider walls (corners trimmed cleanly so zero walls overlap)
  const shopWallMat = new THREE.MeshStandardMaterial({ color: '#f1ece2', roughness: 0.85 });
  const extPlaster = new THREE.MeshStandardMaterial({ color: '#ddd2c1', roughness: 0.88 });
  // Back wall (east), North end wall, South end wall
  boxMM(ctx, BX1 - W, BX1, 0, GF_H - 0.004, BZ0 + W, BZ1 - W, extPlaster);
  boxMM(ctx, BX0, BX1, 0, GF_H - 0.004, BZ0, BZ0 + W, extPlaster);
  boxMM(ctx, BX0, BX1, 0, GF_H - 0.004, BZ1 - W, BZ1, extPlaster);
  // Interior divider walls between the 3 shops (trimmed between west storefront & back wall)
  boxMM(ctx, BX0 + 0.29, BX1 - W - 0.004, 0, GF_H - 0.004, -14 - 0.15, -14 + 0.15, shopWallMat);
  boxMM(ctx, BX0 + 0.29, BX1 - W - 0.004, 0, GF_H - 0.004, 2 - 0.15, 2 + 0.15, shopWallMat);

  // Shared storefront fascia sign backing along west wall (cleanly offset in front of BX0)
  boxMM(ctx, BX0 - 0.12, BX0 - 0.005, 3.15, GF_H - 0.01, BZ0, BZ1, M.metalDark, { collide: false });

  // Helper for ceiling light panels inside walkable shops
  const addLightPanel = (x: number, z: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), M.lightPanel);
    p.rotation.x = Math.PI / 2;
    p.position.set(x, GF_H - 0.04, z);
    ctx.root.add(p);
  };

  // =================================================================
  // SHOP 1 (LEFT, z: -30..-14): AKTAŞ KIRTASİYE — Cozy Neighborhood Stationery + Abla Fatma & Cats!
  // =================================================================
  const kDoorZ0 = -23.8;
  const kDoorZ1 = -20.2; // 3.6 m wide clear open entrance!
  // Warm light oak / laminate parquet floor texture
  const oakFloorTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#c89e6c';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      const sh = (i % 3) * 9 - 9;
      g.fillStyle = `rgb(${202 + sh},${160 + Math.round(sh * 0.7)},${110 + Math.round(sh * 0.5)})`;
      g.fillRect(0, i * 32 + 1, 256, 30);
      g.fillStyle = 'rgba(110,72,38,0.32)';
      g.fillRect(0, i * 32, 256, 1.5);
      g.fillRect(((i * 79) % 210) + 20, i * 32, 1.5, 32);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 5);
    return t;
  })();
  const kirtasiyeFloorMat = new THREE.MeshStandardMaterial({
    map: oakFloorTex,
    roughness: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  groundPlane(ctx, BX0 + W, BX1 - W, BZ0 + W, -14 - 0.15, 0.032, kirtasiyeFloorMat, 0);
  // Warm cream wall baseboards (süpürgelik)
  boxMM(ctx, BX0 + W, BX1 - W, 0.03, 0.14, BZ0 + W, BZ0 + W + 0.04, M.wood, { collide: false, cast: false });
  boxMM(ctx, BX0 + W, BX1 - W, 0.03, 0.14, -14.19, -14.15, M.wood, { collide: false, cast: false });
  boxMM(ctx, BX1 - W - 0.04, BX1 - W, 0.03, 0.14, BZ0 + W, -14.15, M.wood, { collide: false, cast: false });

  // Front wall with large display glass windows flanking the open doorway
  buildShopFrontSegment(ctx, BX0, BZ0 + W, kDoorZ0, GF_H, '#1d4d8f');
  buildShopFrontSegment(ctx, BX0, kDoorZ1, -14 - 0.15, GF_H, '#1d4d8f');
  boxMM(ctx, BX0, BX0 + W, 3.1, GF_H, kDoorZ0, kDoorZ1, M.metalDark, { collide: false });

  // Aktaş Kırtasiye signboard facing west (-X)
  const kirtasiyeSign = new THREE.Mesh(
    new THREE.PlaneGeometry(15.2, 0.92),
    new THREE.MeshStandardMaterial({
      map: signTexture(['AKTAŞ KIRTASİYE', 'Defter • Kalem • Fotokopi • Abla Fatma 🐾'], {
        w: 1200, h: 150, bg: '#153b7a', fg: '#ffffff', border: '#f5c542',
      }),
      emissive: '#0a1c3d',
      roughness: 0.4,
    }),
  );
  kirtasiyeSign.position.set(BX0 - 0.14, 3.66, -22);
  kirtasiyeSign.rotation.y = -Math.PI / 2;
  ctx.root.add(kirtasiyeSign);

  // Warm cozy lighting inside Aktaş Kırtasiye
  const kirtasiyeLight = new THREE.PointLight(0xffeed4, 15, 22, 1.3);
  kirtasiyeLight.position.set(93.5, 3.6, -22);
  ctx.root.add(kirtasiyeLight);
  for (const lx of [90, 96]) for (const lz of [-26.5, -22, -17.5]) addLightPanel(lx, lz);

  // Packed back wall & north wall wooden bookshelves + InstancedMesh books, folders, paint sets & backpacks!
  boxMM(ctx, 100.1, 101.4, 0, 2.35, -29.2, -17.8, M.woodLight);
  boxMM(ctx, 88.0, 99.8, 0, 2.2, -29.6, -28.6, M.woodLight);
  {
    const bookGeo = new THREE.BoxGeometry(0.24, 0.3, 0.12);
    const bookColors = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#06b6d4', '#ec4899'];
    const mats = bookColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }));
    const buckets: THREE.Vector3[][] = bookColors.map(() => []);
    // Back wall 4 tiers of packed notebooks & binders
    for (let row = 0; row < 4; row++) {
      const y = 0.48 + row * 0.48;
      for (let i = 0; i < 24; i++) {
        buckets[(i + row * 2) % bookColors.length].push(V(100.05, y, -28.8 + i * 0.44));
      }
    }
    // North wall 3 tiers of colorful binders & paint boxes
    for (let row = 0; row < 3; row++) {
      const y = 0.55 + row * 0.52;
      for (let i = 0; i < 18; i++) {
        buckets[(i + row) % bookColors.length].push(V(88.6 + i * 0.54, y, -28.55));
      }
    }
    const mtx = new THREE.Matrix4();
    buckets.forEach((pts, idx) => {
      if (!pts.length) return;
      const im = new THREE.InstancedMesh(bookGeo, mats[idx], pts.length);
      pts.forEach((p, k) => im.setMatrixAt(k, mtx.makeTranslation(p.x, p.y, p.z)));
      ctx.root.add(im);
    });
    // School backpacks (çantalar) displayed on top shelf
    const bagGeo = new THREE.BoxGeometry(0.32, 0.42, 0.22);
    for (let b = 0; b < 5; b++) {
      const bag = new THREE.Mesh(bagGeo, mats[b % mats.length]);
      bag.position.set(100.2, 2.56, -26.5 + b * 1.6);
      ctx.root.add(bag);
    }
  }

  // Photocopier / Printer machine (Fotokopi Makinesi) in NE corner
  boxMM(ctx, 98.2, 99.6, 0, 1.02, -28.1, -26.7, M.white);
  boxMM(ctx, 98.25, 99.55, 1.02, 1.12, -28.05, -26.75, M.metalDark, { collide: false, cast: false });
  const copyLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.05, 0.08),
    new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.6 }),
  );
  copyLed.position.set(98.24, 1.04, -27.0);
  ctx.root.add(copyLed);

  // Checkout counter near south-east corner for Abla Fatma + POS + Pen cups
  const ablaFatmaSpot = V(97.2, 0, -14.95);
  boxMM(ctx, 95.4, 99.0, 0, 0.96, -16.6, -15.65, M.wood);
  boxMM(ctx, 98.0, 98.6, 0.96, 1.32, -16.25, -15.95, M.metalDark, { collide: false, cast: false });

  // Cat-Lover Details: 2 adorable sleeping 3D cats, cat food/water bowls & framed cat poster!
  {
    const catOrange = new THREE.MeshStandardMaterial({ color: '#ea8c3c', roughness: 0.78 });
    const catCream = new THREE.MeshStandardMaterial({ color: '#f3e3cc', roughness: 0.8 });
    const addSleepingCat = (cx: number, cy: number, cz: number, mat: THREE.Material) => {
      const g = new THREE.Group();
      g.position.set(cx, cy, cz);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 9, 7), mat);
      body.scale.set(1.25, 0.65, 0.95);
      body.position.y = 0.1;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat);
      head.position.set(0.16, 0.12, 0.05);
      const earGeo = new THREE.ConeGeometry(0.038, 0.08, 4);
      const earL = new THREE.Mesh(earGeo, mat);
      earL.position.set(0.18, 0.22, 0.01);
      const earR = new THREE.Mesh(earGeo, mat);
      earR.position.set(0.18, 0.22, 0.09);
      g.add(body, head, earL, earR);
      ctx.root.add(g);
    };
    addSleepingCat(96.0, 0.96, -16.1, catOrange); // sleeping peacefully on Abla Fatma's counter!
    addSleepingCat(97.8, 2.22, -28.9, catCream); // napping on sunny north shelf!
    // Cat food & water bowls beside counter + sitting 3D cat wagging its tail + pen holders!
    const bowlGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.07, 10);
    const b1 = new THREE.Mesh(bowlGeo, new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 }));
    b1.position.set(94.85, 0.07, -16.1);
    const b2 = new THREE.Mesh(bowlGeo, new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.4 }));
    b2.position.set(94.85, 0.07, -15.72);
    ctx.root.add(b1, b2);

    // Sitting gray tabby cat beside the food bowl with gentle tail sway
    const catGray = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.78 });
    const sitCat = new THREE.Group();
    sitCat.position.set(94.38, 0.03, -15.92);
    const scBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.16, 4, 8), catGray);
    scBody.position.y = 0.16;
    const scHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), catGray);
    scHead.position.set(0.04, 0.33, 0);
    const scEarGeo = new THREE.ConeGeometry(0.035, 0.075, 4);
    const scEarL = new THREE.Mesh(scEarGeo, catGray);
    scEarL.position.set(0.05, 0.42, -0.045);
    const scEarR = new THREE.Mesh(scEarGeo, catGray);
    scEarR.position.set(0.05, 0.42, 0.045);
    const scTail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 6), catGray);
    scTail.position.set(-0.1, 0.14, 0);
    scTail.rotation.z = 0.7;
    sitCat.add(scBody, scHead, scEarL, scEarR, scTail);
    ctx.root.add(sitCat);
    ctx.updaters.push((t) => {
      if (ctx.viewer.distanceToSquared(sitCat.position) < 625) {
        scTail.rotation.x = Math.sin(t * 3.4) * 0.35;
      }
    });

    // Shared-geometry colorful pen cups (kalemlikler) on counter
    const cupGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.12, 8);
    const penGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.17, 5);
    const cupMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45 });
    const penMatA = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.5 });
    const penMatB = new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.5 });
    for (const px of [96.65, 97.35]) {
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(px, 1.02, -16.12);
      const p1 = new THREE.Mesh(penGeo, penMatA);
      p1.position.set(px - 0.015, 1.08, -16.12);
      p1.rotation.z = 0.15;
      const p2 = new THREE.Mesh(penGeo, penMatB);
      p2.position.set(px + 0.015, 1.08, -16.11);
      p2.rotation.z = -0.15;
      ctx.root.add(cup, p1, p2);
    }

    // Framed Cat Posters inside Abla Fatma's stationery
    const catPoster = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.1),
      new THREE.MeshStandardMaterial({
        map: signTexture(['🐾 KEDİLERİ SEVİYORUZ', 'Abla Fatma’nın Kırtasiyesi', 'Minik Patilere Her Zaman Mama Var!'], {
          w: 640, h: 400, bg: '#fff4e0', fg: '#5c3317', border: '#ea8c3c',
        }),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    catPoster.position.set(97.2, 2.35, -14.2);
    catPoster.rotation.y = Math.PI;
    const catPoster2 = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 0.9),
      new THREE.MeshStandardMaterial({
        map: signTexture(['🐱 PATİ DOSTU DÜKKAN', 'Tarçın • Pamuk • Duman'], {
          w: 520, h: 320, bg: '#fef3c7', fg: '#7c2d12', border: '#f59e0b',
        }),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    catPoster2.position.set(92.0, 2.35, -14.2);
    catPoster2.rotation.y = Math.PI;
    ctx.root.add(catPoster, catPoster2);
  }

  // 3 Buyable Stationery Product Stands inside Aktaş Kırtasiye
  const stationery: StationerySpot[] = [
    { id: 'kalem_seti', name: 'Kalem Seti', price: 20, pos: V(91.5, 0, -26.2) },
    { id: 'kareli_defter', name: 'Kareli Defter', price: 25, pos: V(95.4, 0, -22.0) },
    { id: 'silgi_cetvel', name: 'Silgi & Cetvel', price: 15, pos: V(91.5, 0, -17.4) },
  ];
  const standColors = ['#3b82f6', '#f59e0b', '#10b981'];
  stationery.forEach((item, idx) => {
    const p = item.pos;
    boxMM(ctx, p.x - 0.72, p.x + 0.72, 0, 0.88, p.z - 0.5, p.z + 0.5, M.woodLight);
    const accentMat = new THREE.MeshStandardMaterial({ color: standColors[idx], roughness: 0.45 });
    boxMM(ctx, p.x - 0.48, p.x + 0.48, 0.88, 1.08, p.z - 0.32, p.z + 0.32, accentMat, { collide: false });
    const tag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.36),
      new THREE.MeshStandardMaterial({
        map: signTexture([item.name, `₺${item.price} • Çantaya`], { w: 340, h: 100, bg: '#153b7a', fg: '#ffd166' }),
      }),
    );
    tag.position.set(p.x, 1.4, p.z);
    tag.rotation.y = -Math.PI / 2;
    ctx.root.add(tag);
  });

  // =================================================================
  // SHOP 2 (MIDDLE, z: -14..+2): MANAV & KASAP — Visual Richness, No Buying
  // =================================================================
  // Front wall closed with storefront windows & decorative displays (no purchase allowed)
  buildShopFrontSegment(ctx, BX0, -13.85, 1.85, GF_H, '#2c6e3f');
  groundPlane(ctx, BX0 + W, BX1 - W, -13.85, 1.85, 0.03, M.floorTile, 1.2);

  // Split Manav & Kasap Signboard
  const manavKasapSign = new THREE.Mesh(
    new THREE.PlaneGeometry(15.2, 0.92),
    new THREE.MeshStandardMaterial({
      map: signTexture(['MANAV & KASAP', 'Taze Sebze Meyve  •  Günlük Kasap'], {
        w: 1200, h: 150, bg: '#215c34', fg: '#fff8e7', border: '#b81d2c',
      }),
      emissive: '#142617',
      roughness: 0.4,
    }),
  );
  manavKasapSign.position.set(BX0 - 0.14, 3.66, -6);
  manavKasapSign.rotation.y = -Math.PI / 2;
  ctx.root.add(manavKasapSign);

  // Awnings above Manav (green) and Kasap (burgundy)
  const manavAwning = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.1, 7.6),
    new THREE.MeshStandardMaterial({ color: '#2b8a3e', roughness: 0.65 }),
  );
  manavAwning.position.set(BX0 - 0.72, 2.95, -10);
  manavAwning.rotation.z = 0.2;
  manavAwning.castShadow = true;

  const kasapAwning = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.1, 7.6),
    new THREE.MeshStandardMaterial({ color: '#a61e2a', roughness: 0.65 }),
  );
  kasapAwning.position.set(BX0 - 0.72, 2.95, -2);
  kasapAwning.rotation.z = 0.2;
  kasapAwning.castShadow = true;
  ctx.root.add(manavAwning, kasapAwning);

  // Manav outdoor produce crates (tucked flush against storefront x: 84.9..86.0, leaving 2.9 m wide walkway!)
  const produceColors = ['#d93829', '#f5821f', '#4ca638', '#f2c929', '#8e44ad'];
  const fruitGeo = new THREE.SphereGeometry(0.11, 6, 5);
  for (let i = 0; i < 5; i++) {
    const cz = -13.1 + i * 1.45;
    boxMM(ctx, 84.95, 85.95, 0, 0.78, cz, cz + 1.2, M.woodLight);
    const fruitMat = new THREE.MeshStandardMaterial({ color: produceColors[i], roughness: 0.55 });
    for (let k = 0; k < 6; k++) {
      const fruit = new THREE.Mesh(fruitGeo, fruitMat);
      fruit.position.set(85.22 + (k % 2) * 0.36, 0.86, cz + 0.24 + Math.floor(k / 2) * 0.36);
      ctx.root.add(fruit);
    }
  }
  // Kasap refrigerated display showcase visible behind glass (z: -5.5..+1.2)
  boxMM(ctx, 87.2, 88.6, 0, 1.05, -5.2, 1.0, M.white, { collide: false });
  const meatMat = new THREE.MeshStandardMaterial({ color: '#b52832', roughness: 0.45 });
  const meatFatMat = new THREE.MeshStandardMaterial({ color: '#f3d5d0', roughness: 0.5 });
  for (let i = 0; i < 5; i++) {
    boxMM(ctx, 87.4, 88.3, 1.05, 1.22, -4.6 + i * 1.15, -3.8 + i * 1.15, i % 2 === 0 ? meatMat : meatFatMat, { collide: false });
  }
  const kasapLight = new THREE.PointLight(0xffeedd, 10, 14, 1.4);
  kasapLight.position.set(88.5, 2.8, -2.2);
  ctx.root.add(kasapLight);
  // Small "Şu an satış yok" window notice
  const closedNote = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.45),
    new THREE.MeshStandardMaterial({
      map: signTexture(['ŞU AN SATIŞ YOK', 'Toptan Hazırlık'], { w: 360, h: 110, bg: '#fff5f5', fg: '#9e1c24', border: '#9e1c24' }),
    }),
  );
  closedNote.position.set(BX0 - 0.04, 1.95, -5.8);
  closedNote.rotation.y = -Math.PI / 2;
  ctx.root.add(closedNote);

  // =================================================================
  // SHOP 3 (RIGHT, z: +2..+18): KARDEŞ PAYI MARKET — Walkable + Noodle + Kettle
  // =================================================================
  const mDoorZ0 = 8.2;
  const mDoorZ1 = 11.8; // 3.6 m wide clear open entrance!
  groundPlane(ctx, BX0 + W, BX1 - W, 2 + 0.15, BZ1 - W, 0.03, M.floorTile, 1.2);
  buildShopFrontSegment(ctx, BX0, 2 + 0.15, mDoorZ0, GF_H, '#b81d2c');
  buildShopFrontSegment(ctx, BX0, mDoorZ1, BZ1 - W, GF_H, '#b81d2c');
  boxMM(ctx, BX0, BX0 + W, 3.1, GF_H, mDoorZ0, mDoorZ1, M.metalDark, { collide: false });

  // Kardeş Payı signboard (crisp "KARDEŞ PAYI" branding!)
  const marketSign = new THREE.Mesh(
    new THREE.PlaneGeometry(15.2, 0.92),
    new THREE.MeshStandardMaterial({
      map: signTexture(['KARDEŞ PAYI', 'Market • Gıda • İçecek • Çiçek • Sıcak Su Köşesi'], {
        w: 1200, h: 150, bg: '#c8102e', fg: '#ffffff', border: '#ffd166',
      }),
      emissive: '#38050d',
      roughness: 0.4,
    }),
  );
  marketSign.position.set(BX0 - 0.14, 3.66, 10);
  marketSign.rotation.y = -Math.PI / 2;
  ctx.root.add(marketSign);

  // Lighting inside Kardeş Payı Market
  const marketLight = new THREE.PointLight(0xfff7ea, 16, 22, 1.3);
  marketLight.position.set(93.5, 3.6, 10);
  ctx.root.add(marketLight);
  for (const lx of [90, 96]) for (const lz of [5.5, 10, 14.5]) addLightPanel(lx, lz);

  // Market Simulator Style: Glass-Door Cold Beverage Fridge stocked with InstancedMesh bottles/cans!
  boxMM(ctx, 100.1, 101.4, 0, 2.45, 3.0, 16.8, M.white);
  boxMM(ctx, 100.0, 100.12, 0.35, 2.25, 3.6, 16.2, M.glass, { collide: false, cast: false });
  {
    const bottleGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.24, 7);
    const drinkCols = ['#38bdf8', '#ef4444', '#f97316', '#22c55e', '#facc15'];
    const drinkMats = drinkCols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 }));
    const mtx = new THREE.Matrix4();
    drinkCols.forEach((_, rIdx) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 24; i++) {
        pts.push(V(100.28, 0.55 + rIdx * 0.38, 3.9 + i * 0.5));
      }
      const im = new THREE.InstancedMesh(bottleGeo, drinkMats[rIdx], pts.length);
      pts.forEach((p, k) => im.setMatrixAt(k, mtx.makeTranslation(p.x, p.y, p.z)));
      ctx.root.add(im);
    });

    // Two Double-Sided Supermarket Gondola Aisles (z = 8.4 & z = 12.0) packed with 140+ instanced products!
    const aisleZs = [8.5, 12.1];
    for (const az of aisleZs) {
      boxMM(ctx, 93.4, 98.4, 0, 1.88, az - 0.45, az + 0.45, M.white);
      boxMM(ctx, 93.36, 98.44, 0, 0.16, az - 0.48, az + 0.48, M.red, { collide: false, cast: false });
    }
    const prodGeo = new THREE.BoxGeometry(0.24, 0.26, 0.18);
    const prodCols = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899'];
    const prodMats = prodCols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.48 }));
    const prodBuckets: THREE.Vector3[][] = prodCols.map(() => []);
    for (const az of aisleZs) {
      for (const side of [-0.42, 0.42]) {
        for (let row = 0; row < 3; row++) {
          const py = 0.52 + row * 0.48;
          for (let c = 0; c < 11; c++) {
            prodBuckets[(c + row * 2 + (side > 0 ? 1 : 0)) % prodCols.length].push(V(93.75 + c * 0.43, py, az + side));
          }
        }
      }
    }
    prodBuckets.forEach((pts, idx) => {
      if (!pts.length) return;
      const im = new THREE.InstancedMesh(prodGeo, prodMats[idx], pts.length);
      pts.forEach((p, k) => im.setMatrixAt(k, mtx.makeTranslation(p.x, p.y, p.z)));
      ctx.root.add(im);
    });

    // Hanging Market Simulator aisle category signs
    const aisleSignGeo = new THREE.PlaneGeometry(2.2, 0.36);
    const aisleLabels: [number, string, string][] = [
      [8.5, 'KORİDOR 1 • CİPS & BİSKÜVİ', '#dc2626'],
      [12.1, 'KORİDOR 2 • ÇİKOLATA & ATIŞTIRMALIK', '#2563eb'],
    ];
    for (const [az, txt, col] of aisleLabels) {
      const sMesh = new THREE.Mesh(
        aisleSignGeo,
        new THREE.MeshStandardMaterial({
          map: signTexture([txt], { w: 620, h: 96, bg: col, fg: '#ffffff', border: '#fde047' }),
          side: THREE.DoubleSide,
        }),
      );
      sMesh.position.set(95.9, 2.35, az);
      sMesh.rotation.y = -Math.PI / 2;
      ctx.root.add(sMesh);
    }
  }

  // Supermarket Checkout Counter with Dark Conveyor Belt, Red Barcode Scanner & POS Terminal!
  const marketCounterPos = V(89.5, 0, 4.4);
  boxMM(ctx, 88.2, 91.2, 0, 0.94, 3.1, 4.6, M.red);
  // Dark rubber conveyor belt on checkout top
  boxMM(ctx, 88.45, 90.2, 0.94, 0.99, 3.45, 4.25, M.metalDark, { collide: false, cast: false });
  // Red laser barcode scanner window + POS register screen
  boxMM(ctx, 90.3, 90.65, 0.94, 1.0, 3.65, 4.05, new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 1.4 }), { collide: false, cast: false });
  boxMM(ctx, 90.65, 91.05, 0.94, 1.38, 3.3, 3.7, M.metalDark, { collide: false, cast: false });
  const marketCounterSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.5),
    new THREE.MeshStandardMaterial({
      map: signTexture(['KARDEŞ PAYI • KASA & ÇİÇEK', 'Su • Çiçek • Cips • Çikolata • İçecek [E]'], {
        w: 620, h: 120, bg: '#15803d', fg: '#ffffff', border: '#fde047',
      }),
    }),
  );
  marketCounterSign.position.set(89.6, 2.2, 3.22);
  ctx.root.add(marketCounterSign);

  // Decorative 3D flower bucket stand right beside the Kardeş Payı Market checkout counter
  const bucketMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.6 });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.7 });
  const petalColors = ['#f43f5e', '#facc15', '#ec4899', '#a855f7', '#fb923c'];
  for (let b = 0; b < 3; b++) {
    const bx = 87.35;
    const bz = 3.8 + b * 0.75;
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.46, 10), bucketMat);
    bucket.position.set(bx, 0.23, bz);
    ctx.root.add(bucket);
    const petalMat = new THREE.MeshStandardMaterial({ color: petalColors[b % petalColors.length], roughness: 0.5 });
    for (let f = 0; f < 5; f++) {
      const a = (f / 5) * Math.PI * 2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 5), stemMat);
      stem.position.set(bx + Math.cos(a) * 0.08, 0.52, bz + Math.sin(a) * 0.08);
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 6), petalMat);
      bloom.position.set(bx + Math.cos(a) * 0.09, 0.7, bz + Math.sin(a) * 0.09);
      ctx.root.add(stem, bloom);
    }
  }

  // ---- NOODLE RAFI (Buyable Noodle shelf)
  const noodleShelfPos = V(94.6, 0, 5.8);
  boxMM(ctx, 93.2, 96.4, 0, 1.85, 5.2, 6.2, M.metal);
  const noodleCupGeo = new THREE.CylinderGeometry(0.11, 0.085, 0.22, 8);
  const noodleCupMats = ['#ef4444', '#f97316', '#facc15', '#22c55e'].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }),
  );
  for (let row = 0; row < 2; row++) {
    for (let c = 0; c < 6; c++) {
      const cup = new THREE.Mesh(noodleCupGeo, noodleCupMats[(c + row) % noodleCupMats.length]);
      cup.position.set(93.55 + c * 0.48, 0.96 + row * 0.52, 6.08);
      ctx.root.add(cup);
    }
  }
  const noodleBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.52),
    new THREE.MeshStandardMaterial({
      map: signTexture(['NOODLE RAFI  •  ₺30', 'Al ve Sıcak Su Köşesinde Hazırla!'], {
        w: 560, h: 120, bg: '#f97316', fg: '#ffffff', border: '#fffbeb',
      }),
    }),
  );
  noodleBanner.position.set(94.8, 2.22, 6.22);
  ctx.root.add(noodleBanner);

  // ---- SICAK SU / KETTLE KÖŞESİ (Hot-water kettle + cup slot + animated steam!)
  const kettlePos = V(92.0, 0, 15.2);
  boxMM(ctx, 90.4, 93.8, 0, 0.95, 14.7, 16.2, M.woodLight);
  const kettleSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.56),
    new THREE.MeshStandardMaterial({
      map: signTexture(['SICAK SU / KETTLE', 'Noodle İçin Kaynar Su'], {
        w: 560, h: 120, bg: '#1e293b', fg: '#ffd166', border: '#f97316',
      }),
    }),
  );
  kettleSign.position.set(92.1, 2.15, 16.15);
  kettleSign.rotation.y = Math.PI;
  ctx.root.add(kettleSign);

  // 3D Electric Kettle + base LED + Noodle Cup on counter
  const kettleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.06, 16), M.metalDark);
  kettleBase.position.set(91.5, 0.98, 15.3);
  const kettleBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.17, 0.36, 16),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.65 }),
  );
  kettleBody.position.set(91.5, 1.19, 15.3);
  kettleBody.castShadow = true;
  const kettleLedMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0284c7',
    emissiveIntensity: 0.4,
  });
  const kettleLed = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 20).rotateX(Math.PI / 2), kettleLedMat);
  kettleLed.position.set(91.5, 1.02, 15.3);

  // Noodle cup sitting beside the kettle (visible while boiling/ready)
  const activeCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.075, 0.2, 12),
    new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4 }),
  );
  activeCup.position.set(92.15, 1.05, 15.3);
  activeCup.visible = false;

  // Animated 3D rising steam puffs
  const steamGroup = new THREE.Group();
  steamGroup.position.set(91.85, 1.38, 15.3);
  const steamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false });
  const steamPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.08 + (i % 2) * 0.03, 8, 6), steamMat);
    puff.visible = false;
    steamGroup.add(puff);
    steamPuffs.push(puff);
  }
  ctx.root.add(kettleBase, kettleBody, kettleLed, activeCup, steamGroup);

  const kettleVisuals: KettleVisuals = {
    setBoiling(active: boolean, progress: number, time: number) {
      activeCup.visible = active || progress >= 1;
      if (active) {
        kettleLedMat.color.set('#ff6b35');
        kettleLedMat.emissive.set('#ff4500');
        kettleLedMat.emissiveIntensity = 1.6 + Math.sin(time * 12) * 0.7;
        // Subtle kettle vibration while boiling
        kettleBody.position.x = 91.5 + Math.sin(time * 42) * 0.008;
        steamPuffs.forEach((puff, i) => {
          puff.visible = true;
          const phase = (time * 0.9 + i / steamPuffs.length) % 1;
          puff.position.set(
            (i % 2 === 0 ? -0.32 : 0.25) + Math.sin(time * 3 + i) * 0.08,
            phase * 0.95,
            Math.cos(time * 2.5 + i) * 0.06,
          );
          const s = 0.5 + phase * 1.4;
          puff.scale.setScalar(s);
        });
      } else {
        kettleBody.position.x = 91.5;
        kettleLedMat.color.set(progress >= 1 ? '#22c55e' : '#38bdf8');
        kettleLedMat.emissive.set(progress >= 1 ? '#16a34a' : '#0284c7');
        kettleLedMat.emissiveIntensity = progress >= 1 ? 1.4 : 0.35;
        for (const puff of steamPuffs) puff.visible = false;
      }
    },
  };

  // ----------------------------------------------------------------- Rear residential buildings on east side of block
  // Keep x: 108..136 nicely populated behind the commercial strip
  const [backMap, backRough] = facadeTextures('strip-back', {
    wall: '#d9cbb8', wallDark: '#b3a38c', frame: '#f4f2ec', win: [0.24, 0.18, 0.76, 0.72], balcony: true, band: '#bfa98e',
  });
  const backMat = new THREE.MeshStandardMaterial({ map: backMap, roughnessMap: backRough, roughness: 1 });
  const backMats = [backMat, backMat, M.roof, M.roof, backMat, backMat];
  for (const [rz0, rz1] of [[-32, -12], [-4, 16]] as const) {
    boxMM(ctx, 112, 134, 0, 15, rz0, rz1, backMats, {}, worldUVBox(22, 15, rz1 - rz0, 3.4, 3.0));
    ctx.map.push({ x0: 112, z0: rz0, x1: 134, z1: rz1, color: '#d8cdb8', layer: 5 });
  }
  // Greenery along back and north border (strictly outside parking lot & driveways!)
  for (const tz of [-35, -18, 0, 18]) ctx.props.addTree(107, tz, 1.05);
  ctx.props.addTree(66, -36, 1.0);
  ctx.props.addTree(78, -36, 1.05);

  // ----------------------------------------------------------------- Zones
  ctx.zones.push(
    { id: 'kirtasiye', label: 'Aktaş Kırtasiye', minX: BX0, maxX: BX1, minZ: BZ0, maxZ: -14 },
    { id: 'manav_kasap', label: 'Manav & Kasap', minX: 82, maxX: BX1, minZ: -14, maxZ: 2 },
    { id: 'kardesler', label: 'Kardeş Payı Market', minX: BX0, maxX: BX1, minZ: 2, maxZ: BZ1 },
    { id: 'otopark', label: 'Dükkan Önü Otopark', minX: 62, maxX: 86, minZ: -32, maxZ: 22 },
  );

  // Build Komagene Etsiz Çiğ Köfte shop & Has Atakent Pide Kebab along the commercial strip
  const komagene = buildKomageneShop(ctx);
  const pideKebab = buildPideKebabShop(ctx);

  return {
    stationery,
    ablaFatmaSpot,
    manavKasap: V(83.8, 0, -6.0),
    marketCounter: marketCounterPos,
    noodleShelf: noodleShelfPos,
    kettleStation: kettlePos,
    kettleVisuals,
    parkingCenter: V(73, 0, -4),
    komagene,
    pideKebab,
  };
}

/** West-facing shopfront wall segment with lower kickplate and clear display window. */
function buildShopFrontSegment(
  ctx: WorldContext,
  x0: number,
  z0: number,
  z1: number,
  h: number,
  trimColor: string,
): void {
  const M = materials();
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.55 });
  // Lower kickplate (0..0.72)
  boxMM(ctx, x0, x0 + 0.28, 0, 0.72, z0, z1, trimMat);
  // Glass showcase panel (0.72..3.05) — blocks movement, clear visibility inside
  boxMM(ctx, x0 + 0.08, x0 + 0.2, 0.72, 3.05, z0, z1, M.glass, { cast: false, seeThrough: true });
  // Upper transom (3.05..h)
  boxMM(ctx, x0, x0 + 0.28, 3.05, h, z0, z1, trimMat, { collide: false });
}

/** Crisp parking lot canvas texture (20 m wide x 54 m long). */
function parkingLotTexture(): THREE.Texture {
  const W = 512, H = 1380;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#383c42';
  ctx.fillRect(0, 0, W, H);

  // Subtle asphalt grain
  for (let i = 0; i < 16000; i++) {
    const v = 45 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }

  // Helper: local metres x in [0..20] (62..82), z in [0..54] (-32..22)
  const mx = (x: number) => (x / 20) * W;
  const mz = (z: number) => (z / 54) * H;

  ctx.strokeStyle = 'rgba(245, 245, 240, 0.85)';
  ctx.lineWidth = 4;

  // West row parking bays (x: 1.0..6.8, z: 3.5..34.7 -> 6 bays of 5.2 m each)
  for (let i = 0; i <= 6; i++) {
    const y = mz(3.5 + i * 5.2);
    ctx.beginPath();
    ctx.moveTo(mx(1.0), y);
    ctx.lineTo(mx(6.8), y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(mx(1.0), mz(3.5));
  ctx.lineTo(mx(1.0), mz(34.7));
  ctx.stroke();

  // North row parking bays (z: 0.8..6.2, x: 8.6..18.8 -> 3 bays)
  for (let i = 0; i <= 3; i++) {
    const x = mx(8.6 + i * 3.4);
    ctx.beginPath();
    ctx.moveTo(x, mz(0.8));
    ctx.lineTo(x, mz(6.2));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(mx(8.6), mz(0.8));
  ctx.lineTo(mx(18.8), mz(0.8));
  ctx.stroke();

  // Yellow parking curb guide along the west side (leaving open west entrance z: 38..52)
  ctx.fillStyle = '#f2c230';
  ctx.fillRect(mx(0.2), mz(1.5), mx(0.35), mz(35));

  // Painted "OTOPARK" & arrows in the driving lane
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = 'bold 28px Segoe UI, Arial';
  ctx.textAlign = 'center';
  ctx.fillText('↑', mx(13.5), mz(48));
  ctx.fillText('P', mx(13.5), mz(26));
  ctx.fillText('↓', mx(13.5), mz(16));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
