import * as THREE from 'three';
import { CONFIG } from '../game/config';
import { signTexture } from '../world/textures';

export interface BuiltVehicleModel {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  frontPivots: THREE.Object3D[];
  handleBar: THREE.Object3D | null;
  brakeLights: THREE.MeshStandardMaterial[];
}

export const sharedVehicleAssets = (() => {
  let cache: {
    dark: THREE.MeshStandardMaterial;
    trim: THREE.MeshStandardMaterial;
    chrome: THREE.MeshStandardMaterial;
    tire: THREE.MeshStandardMaterial;
    glass: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    headLight: THREE.MeshStandardMaterial;
    drl: THREE.MeshStandardMaterial;
    beamMat: THREE.MeshBasicMaterial;
    carBeamGeo: THREE.BufferGeometry;
    motoBeamGeo: THREE.BufferGeometry;
    smokeMat: THREE.MeshBasicMaterial;
    smokeGeo: THREE.BufferGeometry;
    skidMat: THREE.MeshBasicMaterial;
    skidGeo: THREE.BufferGeometry;
    carWheel: THREE.BufferGeometry;
    carRim: THREE.BufferGeometry;
    carHub: THREE.BufferGeometry;
    carSpoke: THREE.BufferGeometry;
    motoWheel: THREE.BufferGeometry;
    motoRim: THREE.BufferGeometry;
    escooterWheel: THREE.BufferGeometry;
    plateMat: THREE.MeshStandardMaterial;
    riderJacket: THREE.MeshStandardMaterial;
    riderHelmet: THREE.MeshStandardMaterial;
  } | null = null;

  return () => {
    if (!cache) {
      const mobile = CONFIG.graphics.isMobile;
      // Procedural Turkish license plate (06 ATK 06)
      const pc = document.createElement('canvas');
      pc.width = 256;
      pc.height = 64;
      const pg = pc.getContext('2d')!;
      pg.fillStyle = '#f8fafc';
      pg.fillRect(0, 0, 256, 64);
      pg.fillStyle = '#1d4ed8';
      pg.fillRect(0, 0, 32, 64);
      pg.fillStyle = '#ffffff';
      pg.font = 'bold 20px Segoe UI, Arial';
      pg.textAlign = 'center';
      pg.fillText('TR', 16, 46);
      pg.fillStyle = '#111827';
      pg.font = 'bold 34px Segoe UI, Arial';
      pg.fillText('06 ATK 06', 142, 45);
      pg.strokeStyle = '#1e293b';
      pg.lineWidth = 4;
      pg.strokeRect(2, 2, 252, 60);
      const plateTex = new THREE.CanvasTexture(pc);
      plateTex.colorSpace = THREE.SRGBColorSpace;

      cache = {
        dark: new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.72, metalness: 0.25 }),
        trim: new THREE.MeshStandardMaterial({ color: '#111419', roughness: 0.55, metalness: 0.35 }),
        chrome: new THREE.MeshStandardMaterial({ color: '#dce3ea', roughness: 0.22, metalness: mobile ? 0.58 : 0.88 }),
        tire: new THREE.MeshStandardMaterial({ color: '#151618', roughness: 0.92 }),
        glass: mobile
          ? new THREE.MeshStandardMaterial({
              color: '#1e3244',
              roughness: 0.14,
              metalness: 0.35,
              transparent: true,
              opacity: 0.52,
              depthWrite: false,
            })
          : new THREE.MeshPhysicalMaterial({
              color: '#1e3548',
              roughness: 0.08,
              metalness: 0.18,
              transparent: true,
              opacity: 0.44,
              depthWrite: false,
            }),
        headLight: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#eef6ff', emissiveIntensity: 1.8 }),
        drl: new THREE.MeshStandardMaterial({ color: '#e0f2fe', emissive: '#bae6fd', emissiveIntensity: 2.0 }),
        beamMat: new THREE.MeshBasicMaterial({
          color: '#fef9c3',
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
        carBeamGeo: new THREE.PlaneGeometry(2.3, 5.4).rotateX(-Math.PI / 2),
        motoBeamGeo: new THREE.PlaneGeometry(1.3, 4.4).rotateX(-Math.PI / 2),
        smokeMat: new THREE.MeshBasicMaterial({ color: '#d8dee6', transparent: true, opacity: 0.36, depthWrite: false }),
        smokeGeo: new THREE.SphereGeometry(0.18, 6, 5),
        skidMat: new THREE.MeshBasicMaterial({
          color: '#14161a',
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
        skidGeo: new THREE.PlaneGeometry(0.24, 0.78).rotateX(-Math.PI / 2),
        carWheel: new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14).rotateZ(Math.PI / 2),
        carRim: new THREE.CylinderGeometry(0.21, 0.21, 0.25, 12).rotateZ(Math.PI / 2),
        carHub: new THREE.CylinderGeometry(0.06, 0.06, 0.27, 8).rotateZ(Math.PI / 2),
        carSpoke: new THREE.BoxGeometry(0.26, 0.36, 0.045),
        motoWheel: new THREE.CylinderGeometry(0.28, 0.28, 0.13, 14).rotateZ(Math.PI / 2),
        motoRim: new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10).rotateZ(Math.PI / 2),
        escooterWheel: new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10).rotateZ(Math.PI / 2),
        plateMat: new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.45 }),
        riderJacket: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 }),
        riderHelmet: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.25, metalness: 0.2 }),
      };
    }
    return cache;
  };
})();

export function setVehicleNightHeadlights(nightFactor: number): void {
  const sh = sharedVehicleAssets();
  const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
  sh.headLight.emissiveIntensity = THREE.MathUtils.lerp(1.5, 3.8, nf);
  sh.drl.emissiveIntensity = THREE.MathUtils.lerp(1.7, 3.2, nf);
  sh.beamMat.opacity = nf * 0.22;
}

function makePaintMaterial(hexColor: string): THREE.Material {
  if (CONFIG.graphics.isMobile) {
    return new THREE.MeshStandardMaterial({ color: hexColor, roughness: 0.3, metalness: 0.32 });
  }
  return new THREE.MeshPhysicalMaterial({
    color: hexColor,
    roughness: 0.2,
    metalness: 0.38,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
  });
}

function configureShadows(group: THREE.Group): void {
  if (CONFIG.graphics.isMobile) return;
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.computeBoundingSphere();
      const r = m.geometry.boundingSphere?.radius ?? 1;
      m.castShadow = r > 0.18;
      m.receiveShadow = r > 0.3;
    }
  });
}

/**
 * Shared Realistic Car Factory — used identically by BOTH player/parked cars AND road traffic bots!
 * Features sloped hood, bumpers, side mirrors, tinted front/side/rear windows with cabin silhouette,
 * Turkish plates, LED headlights/DRL, reactive red brake lights, and 4 detailed spinning alloy wheels.
 */
export function createRealisticCar(hexColor: string): BuiltVehicleModel {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const frontPivots: THREE.Object3D[] = [];
  const shared = sharedVehicleAssets();
  const paint = makePaintMaterial(hexColor);
  const { dark, trim, chrome, tire, glass, headLight, drl, plateMat } = shared;
  const tailLight = new THREE.MeshStandardMaterial({ color: '#b91c1c', emissive: '#ff1e38', emissiveIntensity: 0.25 });

  // Lower chassis + side skirts + door seam & chrome handles
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 4.02), paint);
  lower.position.set(0, 0.55, 0);
  const skirtL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 2.35), trim);
  skirtL.position.set(-0.9, 0.32, 0);
  const skirtR = skirtL.clone();
  skirtR.position.x = 0.9;
  for (const sx of [-0.905, 0.905]) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.42, 0.025), trim);
    seam.position.set(sx, 0.56, 0.08);
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.15), chrome);
    h1.position.set(sx, 0.72, -0.15);
    const h2 = h1.clone();
    h2.position.z = 0.65;
    root.add(seam, h1, h2);
  }

  // Sculpted Front & Rear Bumpers + Exhaust
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.24, 0.22), trim);
  bumperF.position.set(0, 0.37, -2.04);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.06, 0.26), dark);
  splitter.position.set(0, 0.24, -2.05);
  const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.25, 0.2), trim);
  bumperR.position.set(0, 0.38, 2.04);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 8).rotateX(Math.PI / 2), chrome);
  exhaust.position.set(0.56, 0.27, 2.12);

  // Sloped Hood & Rear Trunk Deck
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 1.24), paint);
  hood.position.set(0, 0.82, -1.42);
  hood.rotation.x = 0.09;
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 0.82), paint);
  trunk.position.set(0, 0.85, 1.58);
  trunk.rotation.x = -0.05;

  // Cabin Roofline + Interior Silhouette (seats, dashboard, steering wheel)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.88), paint);
  roof.position.set(0, 1.54, 0.18);
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.24, 0.44), dark);
  dash.position.set(0, 0.9, -0.74);
  const seatBackL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.12), trim);
  seatBackL.position.set(-0.38, 0.96, 0.22);
  const seatBackR = seatBackL.clone();
  seatBackR.position.x = 0.38;
  const steering = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 16), dark);
  steering.position.set(-0.36, 1.03, -0.5);
  steering.rotation.x = 0.35;

  // Sloped A/B/C Pillars + Side Mirrors
  for (const sx of [-0.74, 0.74]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.78, 0.07), paint);
    aPillar.position.set(sx, 1.2, -0.82);
    aPillar.rotation.x = 0.34;
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.08), trim);
    bPillar.position.set(sx, 1.2, 0.12);
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.78, 0.12), paint);
    cPillar.position.set(sx, 1.2, 1.12);
    cPillar.rotation.x = -0.28;
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.13), paint);
    mir.position.set(sx + Math.sign(sx) * 0.22, 0.94, -0.66);
    root.add(aPillar, bPillar, cPillar, mir);
  }

  // Tinted Front, Rear & Side Windows
  const wind = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.78), glass);
  wind.position.set(0, 1.22, -0.84);
  wind.rotation.x = -0.34;
  const rearWind = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.74), glass);
  rearWind.position.set(0, 1.22, 1.14);
  rearWind.rotation.y = Math.PI;
  rearWind.rotation.x = -0.28;
  for (const sx of [-0.77, 0.77]) {
    const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 0.56), glass);
    sideWin.position.set(sx, 1.21, 0.16);
    sideWin.rotation.y = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
    root.add(sideWin);
  }

  // Front Grille, Badge, Plates, LED Headlights + DRL, Rear LED Taillights
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, 0.07), trim);
  grille.position.set(0, 0.58, -2.02);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10).rotateX(Math.PI / 2), chrome);
  badge.position.set(0, 0.6, -2.06);
  const plateF = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.13), plateMat);
  plateF.position.set(0, 0.37, -2.16);
  plateF.rotation.y = Math.PI;
  const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.13), plateMat);
  plateR.position.set(0, 0.42, 2.15);

  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), headLight);
    hl.position.set(sx, 0.62, -2.02);
    const drlStrip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.09), drl);
    drlStrip.position.set(sx, 0.54, -2.03);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.08), tailLight);
    tl.position.set(sx, 0.65, 2.02);
    root.add(hl, drlStrip, tl);
  }
  const tlBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.04, 0.06), tailLight);
  tlBar.position.set(0, 0.67, 2.03);
  const nightBeam = new THREE.Mesh(shared.carBeamGeo, shared.beamMat);
  nightBeam.position.set(0, 0.035, -4.75);
  root.add(nightBeam);

  // 4 Detailed Spinning Wheels (Rubber Tire + Alloy Rim + Cross Spokes + Center Lug Cap)
  const { carWheel, carRim, carHub, carSpoke } = shared;
  for (const [wx, wz] of [[-0.88, -1.28], [0.88, -1.28], [-0.88, 1.28], [0.88, 1.28]]) {
    const wg = new THREE.Group();
    const sp1 = new THREE.Mesh(carSpoke, chrome);
    const sp2 = new THREE.Mesh(carSpoke, chrome);
    sp2.rotation.x = Math.PI / 2;
    wg.add(new THREE.Mesh(carWheel, tire), new THREE.Mesh(carRim, trim), sp1, sp2, new THREE.Mesh(carHub, chrome));
    wheels.push(wg);
    if (wz < 0) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.33, wz);
      pivot.add(wg);
      frontPivots.push(pivot);
      root.add(pivot);
    } else {
      wg.position.set(wx, 0.33, wz);
      root.add(wg);
    }
  }

  root.add(
    lower, skirtL, skirtR, bumperF, splitter, bumperR, exhaust, hood, trunk,
    roof, dash, seatBackL, seatBackR, steering, wind, rearWind, grille, badge, plateF, plateR, tlBar,
  );
  configureShadows(root);

  return { root, wheels, frontPivots, handleBar: steering, brakeLights: [tailLight] };
}

/**
 * Shared Realistic Motorcycle Factory — used identically by BOTH player motorcycles AND traffic bot riders!
 */
export function createRealisticMoto(hexColor: string, withRider = false): BuiltVehicleModel {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const frontPivots: THREE.Object3D[] = [];
  const shared = sharedVehicleAssets();
  const paint = makePaintMaterial(hexColor);
  const { dark, trim, chrome, tire, glass, headLight, riderJacket, riderHelmet } = shared;
  const tailLight = new THREE.MeshStandardMaterial({ color: '#b91c1c', emissive: '#ff1e38', emissiveIntensity: 0.25 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 1.15), trim);
  frame.position.set(0, 0.46, 0.02);
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.46), chrome);
  engineBlock.position.set(0, 0.38, 0.02);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.62), paint);
  tank.position.set(0, 0.78, -0.22);
  tank.rotation.x = 0.14;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.68), dark);
  seat.position.set(0, 0.78, 0.34);
  const tailFairing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.46), paint);
  tailFairing.position.set(0, 0.74, 0.66);
  tailFairing.rotation.x = -0.18;
  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.85, 8).rotateX(Math.PI / 2), chrome);
  exhaustPipe.position.set(0.22, 0.34, 0.42);
  exhaustPipe.rotation.x = -0.12;
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.06), tailLight);
  tl.position.set(0, 0.76, 0.89);

  // Turning Handlebar + Front Fork + Fender + Headlight + Side Mirrors
  const barGroup = new THREE.Group();
  barGroup.position.set(0, 0.96, -0.52);
  const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.74, 8), chrome);
  forkL.position.set(-0.11, -0.34, -0.1);
  forkL.rotation.x = 0.24;
  const forkR = forkL.clone();
  forkR.position.x = 0.11;
  const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.42), paint);
  frontFender.position.set(0, -0.44, -0.18);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.74, 8).rotateZ(Math.PI / 2), dark);
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.12), headLight);
  hl.position.set(0, -0.05, -0.12);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.05), glass);
  visor.position.set(0, 0.12, -0.11);
  visor.rotation.x = -0.38;
  for (const sx of [-0.28, 0.28]) {
    const mStem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 6), trim);
    mStem.position.set(sx, 0.07, -0.02);
    const mHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.04), trim);
    mHead.position.set(sx + Math.sign(sx) * 0.04, 0.14, -0.02);
    barGroup.add(mStem, mHead);
  }
  barGroup.add(forkL, forkR, frontFender, bar, hl, visor);

  const { motoWheel, motoRim } = shared;
  for (const wz of [-0.7, 0.68]) {
    const wg = new THREE.Group();
    wg.add(new THREE.Mesh(motoWheel, tire), new THREE.Mesh(motoRim, chrome));
    wheels.push(wg);
    if (wz < 0) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.28, wz);
      pivot.add(wg);
      frontPivots.push(pivot);
      root.add(pivot);
    } else {
      wg.position.set(0, 0.28, wz);
      root.add(wg);
    }
  }

  root.add(frame, engineBlock, tank, seat, tailFairing, exhaustPipe, barGroup, tl);
  const motoBeam = new THREE.Mesh(shared.motoBeamGeo, shared.beamMat);
  motoBeam.position.set(0, 0.035, -3.15);
  root.add(motoBeam);

  if (withRider) {
    const riderTorso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.28), riderJacket);
    riderTorso.position.set(0, 1.12, 0.14);
    riderTorso.rotation.x = -0.24;
    const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), riderHelmet);
    riderHead.position.set(0, 1.54, 0.04);
    root.add(riderTorso, riderHead);
  }

  configureShadows(root);
  return { root, wheels, frontPivots, handleBar: barGroup, brakeLights: [tailLight] };
}

/** Shared Standing E-Scooter Factory. */
export function createRealisticEScooter(hexColor: string): BuiltVehicleModel {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const frontPivots: THREE.Object3D[] = [];
  const shared = sharedVehicleAssets();
  const paint = makePaintMaterial(hexColor);
  const { dark, tire, headLight } = shared;
  const tailLight = new THREE.MeshStandardMaterial({ color: '#b91c1c', emissive: '#ff1e38', emissiveIntensity: 0.25 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 1.05), dark);
  deck.position.set(0, 0.16, 0.02);
  const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.85), paint);
  trimStrip.position.set(0, 0.16, 0.02);

  const barGroup = new THREE.Group();
  barGroup.position.set(0, 0.18, -0.45);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.04, 10), paint);
  stem.position.set(0, 0.52, 0);
  stem.rotation.x = 0.12;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.54, 8).rotateZ(Math.PI / 2), dark);
  bar.position.set(0, 1.02, 0.06);
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.08), headLight);
  hl.position.set(0, 0.98, 0.0);
  barGroup.add(stem, bar, hl);

  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.04), tailLight);
  tl.position.set(0, 0.2, 0.55);

  for (const wz of [-0.48, 0.48]) {
    const w = new THREE.Mesh(shared.escooterWheel, tire);
    wheels.push(w);
    if (wz < 0) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.13, wz);
      pivot.add(w);
      frontPivots.push(pivot);
      root.add(pivot);
    } else {
      w.position.set(0, 0.13, wz);
      root.add(w);
    }
  }
  root.add(deck, trimStrip, barGroup, tl);
  configureShadows(root);
  return { root, wheels, frontPivots, handleBar: barGroup, brakeLights: [tailLight] };
}

export interface BuiltPoliceCar extends BuiltVehicleModel {
  roofLight: THREE.PointLight | null;
  groundGlowMat: THREE.MeshBasicMaterial | null;
}

/**
 * Detailed Turkish Police Cruiser (Emniyet / POLİS 155 / 112):
 * Built directly on top of `createRealisticCar` with sloped hood, mirrors, tinted glass,
 * 4 spinning alloy wheels, navy stripes, hood & door POLİS decals, front bullbar,
 * alternating red/blue roof lightbar, and mobile-safe ground glow reflection.
 */
export function createTurkishPoliceCruiser(
  blueLampMat: THREE.MeshStandardMaterial,
  redLampMat: THREE.MeshStandardMaterial,
): BuiltPoliceCar {
  const base = createRealisticCar('#f4f6f9');
  const { root } = base;
  const shared = sharedVehicleAssets();
  const navyMat = new THREE.MeshStandardMaterial({ color: '#142d63', roughness: 0.34, metalness: 0.32 });

  // Navy side body stripes & front push-bar (bullbar)
  for (const sx of [-0.908, 0.908]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.22, 3.82), navyMat);
    stripe.position.set(sx, 0.56, 0);
    root.add(stripe);
  }
  const bullL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.08), shared.trim);
  bullL.position.set(-0.42, 0.48, -2.18);
  const bullR = bullL.clone();
  bullR.position.x = 0.42;
  const bullTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.07, 0.08), shared.trim);
  bullTop.position.set(0, 0.66, -2.18);
  const bullMid = bullTop.clone();
  bullMid.position.y = 0.48;
  root.add(bullL, bullR, bullTop, bullMid);

  // Side door "POLİS  155 / 112" decals
  const doorDecalMat = new THREE.MeshStandardMaterial({
    map: signTexture(['POLİS', '155 • 112'], { w: 420, h: 140, bg: '#142d63', fg: '#ffffff', border: '#60a5fa' }),
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  for (const sx of [-0.92, 0.92]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.34), doorDecalMat);
    decal.position.set(sx, 0.57, 0.06);
    decal.rotation.y = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
    root.add(decal);
  }

  // Hood "POLİS" decal following the sloped front hood angle
  const hoodDecalMat = new THREE.MeshStandardMaterial({
    map: signTexture(['POLİS'], { w: 380, h: 110, bg: '#142d63', fg: '#ffffff', border: '#93c5fd' }),
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const hoodDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.34), hoodDecalMat);
  hoodDecal.position.set(0, 0.885, -1.42);
  hoodDecal.rotation.x = -Math.PI / 2 + 0.09;
  root.add(hoodDecal);

  // Aerodynamic Roof Lightbar (Kırmızı-Mavi Çakar)
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.24), shared.trim);
  barBase.position.set(0, 1.61, 0.08);
  const barMid = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.22), shared.chrome);
  barMid.position.set(0, 1.68, 0.08);
  const blueLamp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.22), blueLampMat);
  blueLamp.position.set(-0.36, 1.68, 0.08);
  const redLamp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.22), redLampMat);
  redLamp.position.set(0.36, 1.68, 0.08);
  root.add(barBase, barMid, blueLamp, redLamp);

  // Ground reflection: PointLight on desktop, lightweight additive glow plane on mobile (zero FPS drop!)
  let roofLight: THREE.PointLight | null = null;
  let groundGlowMat: THREE.MeshBasicMaterial | null = null;
  if (!CONFIG.graphics.isMobile) {
    roofLight = new THREE.PointLight(0x3b82f6, 0, 14, 1.6);
    roofLight.position.set(0, 2.05, 0.08);
    root.add(roofLight);
  } else {
    groundGlowMat = new THREE.MeshBasicMaterial({
      color: '#3b82f6',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glowPlane = new THREE.Mesh(new THREE.CircleGeometry(2.6, 16).rotateX(-Math.PI / 2), groundGlowMat);
    glowPlane.position.set(0, 0.04, 0);
    root.add(glowPlane);
  }

  return { ...base, roofLight, groundGlowMat };
}

export const createRealisticPoliceCar = createTurkishPoliceCruiser;
