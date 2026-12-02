import * as THREE from 'three';
import { materials } from './materials';
import { signTexture } from './textures';
import { boxMM, groundPlane, type WorldContext } from './types';

export interface MosqueBlock {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** Procedural emerald-turquoise Anatolian mosque carpet texture with prayer-row (saf) lines. */
function mosqueCarpetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Rich emerald-turquoise base
  ctx.fillStyle = '#0f6a5c';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven noise
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }

  // Horizontal prayer rows (saf çizgileri)
  for (let row = 0; row < 4; row++) {
    const ry = row * 128;
    // Golden border line between prayer rows
    ctx.fillStyle = '#d9b566';
    ctx.fillRect(0, ry + 6, 512, 5);
    ctx.fillStyle = '#094a40';
    ctx.fillRect(0, ry + 13, 512, 3);

    // Repeating prayer-niche (seccade) arch motifs across each row
    ctx.strokeStyle = 'rgba(227, 198, 128, 0.55)';
    ctx.lineWidth = 3;
    for (let col = 0; col < 4; col++) {
      const mx = col * 128 + 64;
      ctx.beginPath();
      ctx.moveTo(mx - 42, ry + 116);
      ctx.lineTo(mx - 42, ry + 48);
      ctx.quadraticCurveTo(mx, ry + 20, mx + 42, ry + 48);
      ctx.lineTo(mx + 42, ry + 116);
      ctx.stroke();

      // Small central rosette
      ctx.fillStyle = 'rgba(227, 198, 128, 0.35)';
      ctx.beginPath();
      ctx.arc(mx, ry + 76, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  t.anisotropy = 8;
  return t;
}

/** Procedural interior dome plaster medallion texture (seen when looking up inside the mosque). */
function innerDomeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f5eedc';
  ctx.fillRect(0, 0, 512, 256);

  // Ornamental turquoise & gold horizontal bands (kalem işi)
  ctx.fillStyle = '#1b5e63';
  ctx.fillRect(0, 18, 512, 24);
  ctx.fillStyle = '#c9a14a';
  ctx.fillRect(0, 44, 512, 8);
  ctx.fillRect(0, 210, 512, 10);
  ctx.fillStyle = '#1b5e63';
  ctx.fillRect(0, 224, 512, 16);

  ctx.strokeStyle = 'rgba(195, 150, 66, 0.45)';
  ctx.lineWidth = 3;
  for (let x = 16; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 56);
    ctx.lineTo(x, 206);
    ctx.stroke();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Walkable, architecturally detailed Turkish neighborhood mosque (Atakent Camii):
 * - Exterior courtyard with octagonal şadırvan (ablution fountain) and smooth entry steps
 * - Grand central dome on windowed drum, 4 half-domes, 4 corner domelets & brass crescent alem
 * - Tall slender minaret with stone base, cylindrical shaft, carved şerefe balcony & conical spire
 * - Open arched wooden double doorway (zero collision snagging)
 * - Spacious interior with turquoise saf-lined carpet, recessed İznik-tile mihrap, stepped walnut
 *   minber, 4 marble columns with arches, tall arched windows and hanging ring chandelier.
 */
export function buildDetailedMosque(ctx: WorldContext, b: MosqueBlock): THREE.Vector3 {
  const M = materials();
  const cx = (b.x0 + b.x1) / 2;
  const cz = (b.z0 + b.z1) / 2;

  // Shared mosque materials
  const stone = new THREE.MeshStandardMaterial({ color: '#ebe2d0', roughness: 0.78 });
  const stoneTrim = new THREE.MeshStandardMaterial({ color: '#d5c7ae', roughness: 0.7 });
  const innerWall = new THREE.MeshStandardMaterial({ color: '#f7f1e3', roughness: 0.84 });
  const iznikTile = new THREE.MeshStandardMaterial({ color: '#1b6d72', roughness: 0.35, metalness: 0.08 });
  const lead = new THREE.MeshStandardMaterial({ color: '#73828b', roughness: 0.36, metalness: 0.58 });
  const brass = new THREE.MeshStandardMaterial({ color: '#d9b14a', roughness: 0.28, metalness: 0.85 });
  const walnut = new THREE.MeshStandardMaterial({ color: '#5c3820', roughness: 0.62 });
  const marble = new THREE.MeshStandardMaterial({ color: '#f1ede4', roughness: 0.28, metalness: 0.05 });
  const winGlass = new THREE.MeshStandardMaterial({
    color: '#6ca0be',
    emissive: '#223e54',
    emissiveIntensity: 0.25,
    roughness: 0.15,
    metalness: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Courtyard paving
  groundPlane(ctx, cx - 25, cx + 25, cz - 24, cz + 22, 0.012, M.sidewalk, 2.2);

  // Building footprint: 20m x 20m, raised 0.40m stone plinth (walkable via 2 smooth steps)
  const HW = 10.0;
  const HD = 10.0;
  const FLOOR = 0.4;
  const WALL_H = 9.0;
  const WT = 0.48;
  const DOOR_HALF = 2.1; // 4.2m wide clear open entrance on the north (-Z) facade!

  // Raised stone plinth (solid walkable floor slab)
  boxMM(ctx, cx - HW, cx + HW, 0, FLOOR, cz - HD, cz + HD, stoneTrim);

  // Smooth walkable North entry steps (2 x 0.20m risers — well below stepHeight 0.45m!)
  boxMM(ctx, cx - 3.6, cx + 3.6, 0, 0.2, cz - HD - 1.5, cz - HD - 0.75, marble);
  boxMM(ctx, cx - 3.4, cx + 3.4, 0, FLOOR, cz - HD - 0.75, cz - HD, marble);

  // Interior patterned turquoise mosque carpet (saf çizgileri, polygonOffset prevents plinth flicker)
  const carpetMat = new THREE.MeshStandardMaterial({
    map: mosqueCarpetTexture(),
    roughness: 0.92,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  groundPlane(ctx, cx - HW + WT, cx + HW - WT, cz - HD + WT, cz + HD - WT, FLOOR + 0.014, carpetMat, 0);

  // Helper for two-sided stone/plaster walls with clean colliders
  const wallMats = (extFace: number): THREE.Material[] => {
    const arr: THREE.Material[] = [innerWall, innerWall, stoneTrim, stoneTrim, innerWall, innerWall];
    arr[extFace] = stone;
    return arr;
  };

  // North wall (with wide open central doorway cx - 2.1 .. cx + 2.1)
  boxMM(ctx, cx - HW, cx - DOOR_HALF, FLOOR, WALL_H, cz - HD, cz - HD + WT, wallMats(5));
  boxMM(ctx, cx + DOOR_HALF, cx + HW, FLOOR, WALL_H, cz - HD, cz - HD + WT, wallMats(5));
  // Overhead arch lintel above doorway (collide: false so walking in/out is effortless)
  boxMM(ctx, cx - DOOR_HALF, cx + DOOR_HALF, 3.85, WALL_H, cz - HD, cz - HD + WT, wallMats(5), { collide: false });

  // South (Kıble), West & East outer walls
  boxMM(ctx, cx - HW, cx + HW, FLOOR, WALL_H, cz + HD - WT, cz + HD, wallMats(4));
  boxMM(ctx, cx - HW, cx - HW + WT, FLOOR, WALL_H, cz - HD + WT, cz + HD - WT, wallMats(1));
  boxMM(ctx, cx + HW - WT, cx + HW, FLOOR, WALL_H, cz - HD + WT, cz + HD - WT, wallMats(0));

  // Decorative interior İznik-tile lower dado band along inner walls
  const dadoH = 1.65;
  boxMM(ctx, cx - HW + WT + 0.01, cx - DOOR_HALF, FLOOR, FLOOR + dadoH, cz - HD + WT, cz - HD + WT + 0.04, iznikTile, { collide: false });
  boxMM(ctx, cx + DOOR_HALF, cx + HW - WT - 0.01, FLOOR, FLOOR + dadoH, cz - HD + WT, cz - HD + WT + 0.04, iznikTile, { collide: false });
  boxMM(ctx, cx - HW + WT + 0.01, cx + HW - WT - 0.01, FLOOR, FLOOR + dadoH, cz + HD - WT - 0.04, cz + HD - WT, iznikTile, { collide: false });
  boxMM(ctx, cx - HW + WT, cx - HW + WT + 0.04, FLOOR, FLOOR + dadoH, cz - HD + WT, cz + HD - WT, iznikTile, { collide: false });
  boxMM(ctx, cx + HW - WT - 0.04, cx + HW - WT, FLOOR, FLOOR + dadoH, cz - HD + WT, cz + HD - WT, iznikTile, { collide: false });

  // Grand North Portal (Taç Kapı): marble columns, carved walnut open doors & signboard
  for (const sx of [-1, 1]) {
    const px = cx + sx * (DOOR_HALF + 0.22);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.6, 12), marble);
    col.position.set(px, FLOOR + 1.8, cz - HD - 0.16);
    col.castShadow = true;
    ctx.root.add(col);
    // Open carved wooden door leaves resting neatly against inner wall
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.25, 1.45), walnut);
    leaf.position.set(cx + sx * (DOOR_HALF - 0.12), FLOOR + 1.65, cz - HD + WT + 0.78);
    ctx.root.add(leaf);
  }
  // Portal crown & plaque
  boxMM(ctx, cx - 2.9, cx + 2.9, 3.7, 4.9, cz - HD - 0.32, cz - HD + 0.05, marble, { collide: false });
  const mosqueSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.72),
    new THREE.MeshStandardMaterial({
      map: signTexture(['ATAKENT CAMİİ', 'Etimesgut • Ankara'], {
        w: 640, h: 130, bg: '#134447', fg: '#f4df9e', border: '#d9b14a',
      }),
      roughness: 0.45,
    }),
  );
  mosqueSign.position.set(cx, 4.3, cz - HD - 0.34);
  mosqueSign.rotation.y = Math.PI;
  ctx.root.add(mosqueSign);

  // Arched exterior & interior windows (shared geometry for FPS)
  const winPaneGeo = new THREE.PlaneGeometry(1.35, 2.2);
  const winArchGeo = new THREE.CircleGeometry(0.675, 12, 0, Math.PI);
  const addWindowPair = (wx: number, wy: number, wz: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(wx, wy, wz);
    g.rotation.y = rotY;
    const pane = new THREE.Mesh(winPaneGeo, winGlass);
    const arch = new THREE.Mesh(winArchGeo, winGlass);
    arch.position.y = 1.1;
    g.add(pane, arch);
    ctx.root.add(g);
  };
  for (const offset of [-6.0, 0, 6.0]) {
    // West & East walls (both outside & inside)
    addWindowPair(cx - HW - 0.02, 3.0, cz + offset, -Math.PI / 2);
    addWindowPair(cx - HW + WT + 0.05, 3.0, cz + offset, Math.PI / 2);
    addWindowPair(cx + HW + 0.02, 3.0, cz + offset, Math.PI / 2);
    addWindowPair(cx + HW - WT - 0.05, 3.0, cz + offset, -Math.PI / 2);
    // Upper tier windows
    addWindowPair(cx - HW - 0.02, 6.4, cz + offset, -Math.PI / 2);
    addWindowPair(cx + HW + 0.02, 6.4, cz + offset, Math.PI / 2);
    if (offset !== 0) {
      // North & South flanking windows
      addWindowPair(cx + offset, 3.0, cz - HD - 0.02, Math.PI);
      addWindowPair(cx + offset, 6.4, cz - HD - 0.02, Math.PI);
      addWindowPair(cx + offset, 3.0, cz + HD + 0.02, 0);
      addWindowPair(cx + offset, 6.4, cz + HD + 0.02, 0);
      addWindowPair(cx + offset, 3.0, cz + HD - WT - 0.05, Math.PI);
    }
  }

  // ----------------------------------------------------------------- Roof: Drum, Main Dome, Half-Domes & Finial
  // Flat corner roof deck
  boxMM(ctx, cx - HW - 0.2, cx + HW + 0.2, WALL_H, WALL_H + 0.45, cz - HD - 0.2, cz + HD + 0.2, stoneTrim, { collide: false });

  // Windowed cylindrical drum (kasnak) supporting the central dome
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(7.3, 7.5, 1.5, 24), stone);
  drum.position.set(cx, WALL_H + 1.1, cz);
  drum.castShadow = true;
  ctx.root.add(drum);

  // Exterior central lead dome
  const outerDome = new THREE.Mesh(new THREE.SphereGeometry(7.3, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lead);
  outerDome.position.set(cx, WALL_H + 1.8, cz);
  outerDome.castShadow = true;
  ctx.root.add(outerDome);

  // Interior painted dome ceiling (seen from inside!)
  const innerDome = new THREE.Mesh(
    new THREE.SphereGeometry(7.0, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: innerDomeTexture(), side: THREE.BackSide, roughness: 0.85 }),
  );
  innerDome.position.set(cx, WALL_H + 1.55, cz);
  ctx.root.add(innerDome);

  // 4 flanking half-domes (yarım kubbe) + 4 corner domelets (küçük kubbe)
  const halfDomeGeo = new THREE.SphereGeometry(3.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const [dx, dz] of [[7.1, 0], [-7.1, 0], [0, 7.1], [0, -7.1]]) {
    const hd = new THREE.Mesh(halfDomeGeo, lead);
    hd.position.set(cx + dx, WALL_H + 0.4, cz + dz);
    ctx.root.add(hd);
  }
  const smallDomeGeo = new THREE.SphereGeometry(1.9, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const sx of [-7.3, 7.3]) {
    for (const sz of [-7.3, 7.3]) {
      const sd = new THREE.Mesh(smallDomeGeo, lead);
      sd.position.set(cx + sx, WALL_H + 0.42, cz + sz);
      ctx.root.add(sd);
    }
  }

  // Golden brass finial (alem) on main dome
  const alemPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 8), brass);
  alemPole.position.set(cx, WALL_H + 10.2, cz);
  const alemOrb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), brass);
  alemOrb.position.set(cx, WALL_H + 9.8, cz);
  const alemCrescent = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 6, 14, Math.PI * 1.45), brass);
  alemCrescent.position.set(cx, WALL_H + 11.4, cz);
  alemCrescent.rotation.z = Math.PI * 0.25;
  ctx.root.add(alemPole, alemOrb, alemCrescent);

  // ----------------------------------------------------------------- Interior: Columns, Mihrap, Minber & Chandelier
  // 4 Marble supporting columns (clean tight colliders so central hall stays wide open)
  const colGeo = new THREE.CylinderGeometry(0.38, 0.44, WALL_H - FLOOR, 14);
  const capGeo = new THREE.BoxGeometry(1.15, 0.42, 1.15);
  for (const sx of [-5.2, 5.2]) {
    for (const sz of [-4.6, 4.6]) {
      const col = new THREE.Mesh(colGeo, marble);
      col.position.set(cx + sx, FLOOR + (WALL_H - FLOOR) / 2, cz + sz);
      col.castShadow = false;
      col.receiveShadow = true;
      const cap = new THREE.Mesh(capGeo, stoneTrim);
      cap.position.set(cx + sx, WALL_H - 0.25, cz + sz);
      ctx.root.add(col, cap);
      ctx.collision.addBox(cx + sx - 0.44, cx + sx + 0.44, FLOOR, WALL_H, cz + sz - 0.44, cz + sz + 0.44);
    }
  }

  // Ornate Mihrap (centered on South / Kıble wall)
  const mihrapZ = cz + HD - WT - 0.16;
  boxMM(ctx, cx - 1.65, cx + 1.65, FLOOR, FLOOR + 4.3, mihrapZ - 0.25, mihrapZ + 0.15, marble, { tag: 'mihrap' });
  boxMM(ctx, cx - 1.15, cx + 1.15, FLOOR + 0.15, FLOOR + 3.55, mihrapZ - 0.3, mihrapZ - 0.22, iznikTile, { collide: false });
  const mihrapFrame = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 3.2),
    new THREE.MeshStandardMaterial({
      map: signTexture(['MİHRAP', '✦', 'Kıble'], {
        w: 380, h: 560, bg: '#124e53', fg: '#f3d98b', border: '#d9b14a',
      }),
      roughness: 0.4,
    }),
  );
  mihrapFrame.position.set(cx, FLOOR + 1.9, mihrapZ - 0.32);
  mihrapFrame.rotation.y = Math.PI;
  ctx.root.add(mihrapFrame);

  // Stepped Walnut Minber (right of Mihrap when facing Kıble: west side of south wall)
  const minX = cx - 4.1;
  const minZ = cz + HD - WT - 1.6;
  boxMM(ctx, minX - 0.65, minX + 0.65, FLOOR, FLOOR + 2.5, minZ + 0.2, minZ + 1.4, walnut, { tag: 'minber' });
  // 5 carved steps leading up to the pulpit
  for (let s = 0; s < 5; s++) {
    const sh = (s + 1) * 0.42;
    boxMM(ctx, minX - 0.52, minX + 0.52, FLOOR, FLOOR + sh, minZ - 1.8 + s * 0.42, minZ - 1.38 + s * 0.42, walnut, { collide: false });
  }
  // Minber conical spire canopy
  const minberCap = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.5, 8), brass);
  minberCap.position.set(minX, FLOOR + 3.45, minZ + 0.8);
  ctx.root.add(minberCap);

  // Hanging brass ring chandelier (avize) + warm interior lighting
  const avizeY = FLOOR + 4.3;
  const avizeRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.08, 8, 28), brass);
  avizeRing.rotation.x = Math.PI / 2;
  avizeRing.position.set(cx, avizeY, cz);
  const avizeChain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 11.4, 6), brass);
  avizeChain.position.set(cx, avizeY + 5.7, cz);
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#ffdf8c', emissiveIntensity: 1.5 });
  const bulbGeo = new THREE.SphereGeometry(0.14, 8, 6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(cx + Math.cos(a) * 2.8, avizeY + 0.14, cz + Math.sin(a) * 2.8);
    ctx.root.add(bulb);
  }
  ctx.root.add(avizeRing, avizeChain);

  const mosqueLight = new THREE.PointLight(0xfff1d4, 24, 28, 1.2);
  mosqueLight.position.set(cx, avizeY + 0.4, cz);
  ctx.root.add(mosqueLight);

  // ----------------------------------------------------------------- Detailed Minaret (Minare)
  const mx = cx + 12.6;
  const mz = cz - 8.6;
  // Square stone base (kürsü)
  boxMM(ctx, mx - 1.5, mx + 1.5, 0, 5.2, mz - 1.5, mz + 1.5, stone);
  // Cylindrical shaft (gövde)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.12, 24.0, 14), stone);
  shaft.position.set(mx, 17.2, mz);
  shaft.castShadow = true;
  // Carved Şerefe balcony
  const serefeBase = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.05, 1.1, 14), stoneTrim);
  serefeBase.position.set(mx, 23.4, mz);
  const serefeRail = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.85, 14, 1, true), marble);
  serefeRail.position.set(mx, 24.35, mz);
  // Conical spire (külah) & brass finial
  const kulah = new THREE.Mesh(new THREE.ConeGeometry(0.95, 6.2, 14), lead);
  kulah.position.set(mx, 32.2, mz);
  kulah.castShadow = true;
  const minAlem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.8, 6), brass);
  minAlem.position.set(mx, 36.0, mz);
  ctx.root.add(shaft, serefeBase, serefeRail, kulah, minAlem);

  // ----------------------------------------------------------------- Courtyard Octagonal Şadırvan (Fountain)
  const sx = cx - 8.8;
  const sz = cz - 16.0;
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 0.85, 8), marble);
  basin.position.set(sx, 0.425, sz);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.3, 8), lead);
  roof.position.set(sx, 3.65, sz);
  ctx.root.add(basin, roof);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.3, 8), marble);
    p.position.set(sx + Math.cos(a) * 1.9, 1.95, sz + Math.sin(a) * 1.9);
    ctx.root.add(p);
  }
  ctx.collision.addBox(sx - 2.1, sx + 2.1, 0, 3.2, sz - 2.1, sz + 2.1);

  // Trees around mosque courtyard perimeter
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const tx = cx + Math.cos(a) * 27;
    const tz = cz + Math.sin(a) * 24;
    if (Math.abs(tx - cx) < 6 && tz < cz - 12) continue; // keep front approach clear
    ctx.props.addTree(tx, tz, 1.05);
  }

  // Minimap + Zone registration
  ctx.map.push(
    { x0: cx - 25, z0: cz - 24, x1: cx + 25, z1: cz + 22, color: '#d5cdc0', layer: 2 },
    { x0: cx - HW, z0: cz - HD, x1: cx + HW, z1: cz + HD, color: '#ebe2d0', layer: 5, label: 'CAMİ' },
  );
  ctx.zones.push({
    id: 'camii',
    label: 'Atakent Camii',
    minX: cx - HW,
    maxX: cx + HW,
    minZ: cz - HD,
    maxZ: cz + HD,
  });

  // Return front entrance approach spot for teleport / navigation
  return new THREE.Vector3(cx, 0, cz - HD - 3.6);
}
