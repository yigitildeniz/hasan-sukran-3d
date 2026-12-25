import * as THREE from 'three';
import { CONFIG } from '../game/config';

export type CharacterHairStyle =
  | 'short'
  | 'parted'
  | 'curly'
  | 'ponytail'
  | 'bun'
  | 'wavy_long'
  | 'long'
  | 'balding'
  | 'cap';

export type CharacterTopStyle = 'suit' | 'hoodie' | 'sweater' | 'jacket' | 'apron' | 'vest';
export type CharacterBuild = 'slim' | 'regular' | 'athletic' | 'stocky';
export type CharacterExpression = 'cheerful' | 'cool' | 'serious' | 'excited' | 'warm';
export type CharacterAccessory =
  | 'squishy_butter'
  | 'clipboard'
  | 'radio'
  | 'whistle'
  | 'coffee'
  | 'book'
  | 'basketball'
  | 'cat_treat'
  | 'bus_key'
  | 'mic'
  | 'camera'
  | 'tongs'
  | 'phone';

export interface CharacterLook {
  skin: string;
  hair: string;
  hairStyle: CharacterHairStyle;
  top: string;
  topStyle: CharacterTopStyle;
  shirt?: string;
  bottom: string;
  shoes: string;
  tie?: string;
  glasses?: boolean;
  mustache?: string;
  backpack?: string;
  capColor?: string;
  accent?: string;
  scale?: number;
  build?: CharacterBuild;
  expression?: CharacterExpression;
  eyeColor?: string;
  accessory?: CharacterAccessory;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, rough = 0.72, metal = 0, emissive?: string, emissiveInt = 0): THREE.MeshStandardMaterial {
  const k = `${color}-${rough}-${metal}-${emissive ?? ''}-${emissiveInt}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: rough,
      metalness: metal,
      ...(emissive ? { emissive, emissiveIntensity: emissiveInt } : {}),
    });
    matCache.set(k, m);
  }
  return m;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key) as T | undefined;
  if (!g) geoCache.set(key, (g = make()));
  return g;
}

/**
 * Rich procedural stylized humanoid with distinct body builds, 9 hairstyles,
 * expressive eyes/eyebrows/mouths, layered outfits, characteristic hand/hip props,
 * and living idle routines (breathing, natural head look-around, weight sway & concert dance).
 * 100% shared geometry & material caches keep mobile FPS rock-solid.
 * Root origin is at the feet, facing -Z.
 */
export class CharacterModel {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  private hips = new THREE.Group();
  private torso = new THREE.Group();
  private chestMesh: THREE.Mesh;
  private head = new THREE.Group();
  private faceDetails = new THREE.Group();
  private detailVisible = true;
  private lLeg = new THREE.Group();
  private rLeg = new THREE.Group();
  private lArm = new THREE.Group();
  private rArm = new THREE.Group();
  private propSquishy: THREE.Object3D | null = null;

  private phase = Math.random() * Math.PI * 2;
  private idlePhase = Math.random() * Math.PI * 2;
  private lookTimer = 1.2 + Math.random() * 2.8;
  private lookTargetYaw = (Math.random() - 0.5) * 0.34;
  private lookTargetPitch = (Math.random() - 0.5) * 0.1;
  private headYaw = 0;
  private headPitch = 0;
  private bob = 0;
  private baseChestScaleX = 1.08;
  private baseChestScaleZ = 0.64;
  private holdsRightHandProp = false;
  private holdsLeftHandProp = false;

  constructor(look: CharacterLook) {
    const s = look.scale ?? 1;
    const build: CharacterBuild = look.build ?? 'regular';
    const buildWidth =
      build === 'slim' ? 0.89 : build === 'athletic' ? 1.09 : build === 'stocky' ? 1.16 : 1.0;
    const buildDepth =
      build === 'slim' ? 0.9 : build === 'stocky' ? 1.14 : 1.0;

    this.root.add(this.body);
    this.body.scale.setScalar(s);
    this.body.add(this.hips);
    this.hips.position.y = 0.92;
    this.hips.add(this.torso, this.lLeg, this.rLeg);

    const skin = mat(look.skin, 0.58);
    const top = mat(look.top, look.topStyle === 'suit' || look.topStyle === 'vest' ? 0.52 : 0.8);
    const shirtMat = mat(look.shirt ?? '#f8fafc', 0.68);
    const bottom = mat(look.bottom, 0.78);
    const shoes = mat(look.shoes, 0.46);
    const accentMat = mat(look.accent ?? '#f8fafc', 0.48);

    // ---- Pelvis & Belt
    const pelvis = new THREE.Mesh(geo('pelvis-v2', () => new THREE.BoxGeometry(0.33, 0.18, 0.21)), bottom);
    pelvis.scale.set(buildWidth, 1, buildDepth);
    pelvis.position.y = 0.02;
    this.hips.add(pelvis);

    if (look.topStyle === 'suit' || look.topStyle === 'jacket' || look.topStyle === 'vest') {
      const belt = new THREE.Mesh(geo('belt', () => new THREE.BoxGeometry(0.345, 0.042, 0.222)), mat('#1c1917', 0.5));
      belt.scale.set(buildWidth, 1, buildDepth);
      belt.position.y = 0.1;
      const buckle = new THREE.Mesh(geo('buckle', () => new THREE.BoxGeometry(0.055, 0.046, 0.02)), mat('#d4af37', 0.3, 0.7));
      buckle.position.set(0, 0.1, -0.114 * buildDepth);
      this.hips.add(belt, buckle);
    }

    // ---- Legs & Layered Sneakers / Dress Shoes
    const legKey = build === 'slim' ? 'slim' : build === 'stocky' ? 'stocky' : 'reg';
    const thighR = build === 'slim' ? 0.068 : build === 'stocky' ? 0.086 : look.topStyle === 'hoodie' ? 0.082 : 0.075;
    const thighGeo = geo(`thigh-v2-${legKey}-${thighR}`, () => new THREE.CapsuleGeometry(thighR, 0.68, 4, 8));
    const shoeGeo = geo('shoe-v2', () => new THREE.BoxGeometry(0.132, 0.095, 0.275));
    const soleGeo = geo('sole-v2', () => new THREE.BoxGeometry(0.14, 0.034, 0.29));
    const toeCapGeo = geo('toecap-v2', () => new THREE.BoxGeometry(0.134, 0.048, 0.085));
    const legSpread = 0.1 * Math.min(1.08, buildWidth);

    for (const [leg, x] of [[this.lLeg, -legSpread], [this.rLeg, legSpread]] as const) {
      leg.position.set(x, 0, 0);
      const thigh = new THREE.Mesh(thighGeo, bottom);
      thigh.position.y = -0.43;
      const shoe = new THREE.Mesh(shoeGeo, shoes);
      shoe.position.set(0, -0.865, -0.048);
      const sole = new THREE.Mesh(soleGeo, look.topStyle === 'suit' ? mat('#141416', 0.6) : accentMat);
      sole.position.set(0, -0.915, -0.05);
      leg.add(thigh, shoe, sole);
      if (look.topStyle !== 'suit') {
        const toe = new THREE.Mesh(toeCapGeo, mat('#f8fafc', 0.55));
        toe.position.set(0, -0.885, -0.15);
        leg.add(toe);
      }
    }

    // ---- Sculpted Torso & Layered Outfit Combinations
    const bulk = (look.topStyle === 'hoodie' ? 1.09 : 1.0) * buildWidth;
    this.baseChestScaleX = 1.08 * buildWidth;
    this.baseChestScaleZ = 0.64 * buildDepth;
    this.chestMesh = new THREE.Mesh(geo('chest-v2', () => new THREE.CapsuleGeometry(0.19, 0.31, 5, 10)), top);
    this.chestMesh.scale.set(this.baseChestScaleX, 1, this.baseChestScaleZ);
    this.chestMesh.position.y = 0.36;
    this.torso.add(this.chestMesh);

    if (look.topStyle === 'suit' || look.topStyle === 'jacket') {
      const shirt = new THREE.Mesh(geo('shirt-v2', () => new THREE.PlaneGeometry(0.13, 0.32)), shirtMat);
      shirt.position.set(0, 0.49, -0.128 * buildDepth);
      shirt.rotation.y = Math.PI;
      const lapelGeo = geo('lapel-v2', () => new THREE.BoxGeometry(0.042, 0.28, 0.018));
      const lapelL = new THREE.Mesh(lapelGeo, top);
      lapelL.position.set(-0.075, 0.48, -0.128 * buildDepth);
      lapelL.rotation.z = -0.14;
      const lapelR = new THREE.Mesh(lapelGeo, top);
      lapelR.position.set(0.075, 0.48, -0.128 * buildDepth);
      lapelR.rotation.z = 0.14;
      this.torso.add(shirt, lapelL, lapelR);
    }

    if (look.topStyle === 'vest') {
      // Tactical / Security Uniform + Reflective Vest (Güvenlik Eylül!)
      const innerShirt = new THREE.Mesh(geo('vest-shirt', () => new THREE.PlaneGeometry(0.14, 0.26)), shirtMat);
      innerShirt.position.set(0, 0.52, -0.129 * buildDepth);
      innerShirt.rotation.y = Math.PI;
      const refMat = mat(look.accent ?? '#38bdf8', 0.35, 0.2, look.accent ?? '#38bdf8', 0.35);
      const band1 = new THREE.Mesh(geo('vest-band', () => new THREE.BoxGeometry(0.41, 0.036, 0.26)), refMat);
      band1.scale.set(buildWidth, 1, buildDepth);
      band1.position.y = 0.36;
      const band2 = new THREE.Mesh(geo('vest-band', () => new THREE.BoxGeometry(0.39, 0.03, 0.255)), refMat);
      band2.scale.set(buildWidth, 1, buildDepth);
      band2.position.y = 0.25;
      const badge = new THREE.Mesh(geo('sec-badge', () => new THREE.BoxGeometry(0.055, 0.068, 0.018)), mat('#facc15', 0.25, 0.8));
      badge.position.set(0.095 * buildWidth, 0.5, -0.132 * buildDepth);
      this.torso.add(innerShirt, band1, band2, badge);
    }

    if (look.topStyle === 'sweater') {
      const collar = new THREE.Mesh(
        geo('collar-v2', () => new THREE.TorusGeometry(0.088, 0.024, 6, 12)),
        look.shirt ? shirtMat : accentMat,
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.6;
      const hem = new THREE.Mesh(geo('sweater-hem', () => new THREE.BoxGeometry(0.38, 0.04, 0.24)), top);
      hem.scale.set(buildWidth, 1, buildDepth);
      hem.position.y = 0.14;
      this.torso.add(collar, hem);
    }

    if (look.topStyle === 'apron') {
      const apronMat = mat(look.accent ?? '#f8fafc', 0.72);
      const apron = new THREE.Mesh(geo('apron-v2', () => new THREE.BoxGeometry(0.32, 0.56, 0.022)), apronMat);
      apron.position.set(0, 0.23, -0.13 * buildDepth);
      const pocket = new THREE.Mesh(geo('apron-pocket', () => new THREE.BoxGeometry(0.18, 0.13, 0.026)), mat('#e2e8f0', 0.8));
      pocket.position.set(0, 0.18, -0.138 * buildDepth);
      this.torso.add(apron, pocket);
    }

    if (look.tie) {
      const tie = new THREE.Mesh(geo('tie-v2', () => new THREE.BoxGeometry(0.046, 0.26, 0.022)), mat(look.tie, 0.45));
      tie.position.set(0, 0.45, -0.132 * buildDepth);
      this.torso.add(tie);
    }

    if (look.topStyle === 'hoodie') {
      const hood = new THREE.Mesh(geo('hood-v2', () => new THREE.TorusGeometry(0.128, 0.048, 6, 12)), top);
      hood.rotation.x = Math.PI / 2 - 0.32;
      hood.position.set(0, 0.6, 0.045);
      const pouch = new THREE.Mesh(geo('hoodie-pouch', () => new THREE.BoxGeometry(0.24, 0.13, 0.03)), top);
      pouch.position.set(0, 0.23, -0.124 * buildDepth);
      this.torso.add(hood, pouch);
      if (look.accent) {
        const stripe = new THREE.Mesh(geo('stripe-v2', () => new THREE.BoxGeometry(0.42, 0.038, 0.26)), accentMat);
        stripe.scale.set(buildWidth, 1, buildDepth);
        stripe.position.y = 0.33;
        this.torso.add(stripe);
      }
    }

    if (look.backpack) {
      const bpMat = mat(look.backpack, 0.68);
      const bp = new THREE.Mesh(geo('bp-v2', () => new THREE.BoxGeometry(0.29, 0.37, 0.145)), bpMat);
      bp.position.set(0, 0.37, 0.175 * buildDepth);
      const bpPocket = new THREE.Mesh(geo('bp-pocket', () => new THREE.BoxGeometry(0.23, 0.16, 0.04)), bpMat);
      bpPocket.position.set(0, 0.28, 0.255 * buildDepth);
      this.torso.add(bp, bpPocket);
    }

    // ---- Arms & Sleeves
    const sleeveMat = look.topStyle === 'vest' ? shirtMat : top;
    const armR = build === 'slim' ? 0.051 : build === 'stocky' ? 0.064 : 0.057;
    const upperArmGeo = geo(`arm-v2-${armR}`, () => new THREE.CapsuleGeometry(armR, 0.48, 4, 8));
    const handGeo = geo('hand-v2', () => new THREE.SphereGeometry(0.053, 8, 6));
    const shoulderX = 0.245 * Math.max(0.92, bulk);
    for (const [arm, x] of [[this.lArm, -shoulderX], [this.rArm, shoulderX]] as const) {
      arm.position.set(x, 0.56, 0);
      const upper = new THREE.Mesh(upperArmGeo, sleeveMat);
      upper.position.y = -0.29;
      const hand = new THREE.Mesh(handGeo, skin);
      hand.position.y = -0.6;
      arm.add(upper, hand);
      this.torso.add(arm);
    }

    // ---- Expressive Head, Face, Eyes, Eyebrows, Mouth & Hair
    this.head.position.y = 0.66;
    this.torso.add(this.head);
    const neck = new THREE.Mesh(geo('neck-v2', () => new THREE.CylinderGeometry(0.048, 0.058, 0.1, 8)), skin);
    neck.position.y = 0.02;
    const skull = new THREE.Mesh(geo('skull-v2', () => new THREE.SphereGeometry(0.122, 14, 12)), skin);
    skull.scale.set(0.96, 1.09, 0.99);
    skull.position.y = 0.172;
    this.head.add(neck, skull, this.faceDetails);

    // Ears & Nose (grouped into faceDetails LOD — auto-hidden past 15m for 4x fewer draw calls!)
    const earGeo = geo('ear-v2', () => new THREE.SphereGeometry(0.026, 6, 5));
    for (const ex of [-0.114, 0.114]) {
      const ear = new THREE.Mesh(earGeo, skin);
      ear.scale.set(0.55, 1.1, 0.75);
      ear.position.set(ex, 0.17, -0.005);
      this.faceDetails.add(ear);
    }
    const nose = new THREE.Mesh(geo('nose-v2', () => new THREE.SphereGeometry(0.015, 6, 5)), skin);
    nose.scale.set(0.85, 1.15, 1.2);
    nose.position.set(0, 0.162, -0.122);
    this.faceDetails.add(nose);

    // Expressive Layered Eyes (Sclera + Colored Iris + Dark Pupil + Catchlight Sparkle)
    const scleraMat = mat('#ffffff', 0.25);
    const irisMat = mat(look.eyeColor ?? '#3b281c', 0.22);
    const pupilMat = mat('#111318', 0.15);
    const scleraGeo = geo('eye-sclera', () => new THREE.SphereGeometry(0.02, 7, 5));
    const irisGeo = geo('eye-iris', () => new THREE.SphereGeometry(0.014, 6, 5));
    const pupilGeo = geo('eye-pupil', () => new THREE.SphereGeometry(0.0075, 5, 4));
    const sparkGeo = geo('eye-spark', () => new THREE.SphereGeometry(0.0038, 4, 4));
    for (const x of [-0.043, 0.043]) {
      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      sclera.scale.set(1.05, 0.92, 0.55);
      sclera.position.set(x, 0.19, -0.11);
      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.scale.set(1, 1, 0.55);
      iris.position.set(x, 0.19, -0.117);
      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(x, 0.19, -0.123);
      const spark = new THREE.Mesh(sparkGeo, scleraMat);
      spark.position.set(x + 0.005, 0.196, -0.126);
      this.faceDetails.add(sclera, iris, pupil, spark);
    }

    // Eyebrows & Facial Expression
    const expr: CharacterExpression =
      look.expression ?? (look.mustache ? 'warm' : look.topStyle === 'suit' ? 'serious' : 'cheerful');
    const hairMat = mat(look.hair, 0.86);
    const browGeo = geo('brow-v2', () => new THREE.BoxGeometry(0.036, 0.008, 0.012));
    for (const side of [-1, 1]) {
      const brow = new THREE.Mesh(browGeo, hairMat);
      const by = expr === 'excited' || expr === 'cheerful' ? 0.222 : 0.216;
      brow.position.set(side * 0.043, by, -0.116);
      brow.rotation.z =
        expr === 'serious'
          ? side * 0.2
          : expr === 'excited'
            ? -side * 0.14
            : expr === 'cool'
              ? side * 0.06
              : -side * 0.06;
      this.faceDetails.add(brow);
    }

    // Mouth & Cheek Blush
    const mouthMat = mat('#8c3b3b', 0.55);
    if (expr === 'serious') {
      const firm = new THREE.Mesh(geo('mouth-firm', () => new THREE.BoxGeometry(0.044, 0.007, 0.01)), mouthMat);
      firm.position.set(0, 0.122, -0.118);
      this.faceDetails.add(firm);
    } else if (expr === 'excited') {
      const grin = new THREE.Mesh(
        geo('mouth-grin', () => new THREE.CylinderGeometry(0.022, 0.018, 0.012, 10, 1, false, 0, Math.PI)),
        mouthMat,
      );
      grin.rotation.set(Math.PI / 2, Math.PI / 2, 0);
      grin.position.set(0, 0.126, -0.116);
      this.faceDetails.add(grin);
    } else {
      const smile = new THREE.Mesh(
        geo('mouth-smile', () => new THREE.TorusGeometry(0.021, 0.0045, 5, 10, Math.PI * 0.85)),
        mouthMat,
      );
      smile.rotation.z = Math.PI * 1.075 + (expr === 'cool' ? 0.12 : 0);
      smile.position.set(expr === 'cool' ? 0.004 : 0, 0.132, -0.116);
      this.faceDetails.add(smile);
    }

    if (expr === 'cheerful' || expr === 'warm' || expr === 'excited') {
      const blushMat = mat('#eb8c83', 0.85);
      const blushGeo = geo('cheek-blush', () => new THREE.SphereGeometry(0.014, 6, 4));
      for (const bx of [-0.068, 0.068]) {
        const bl = new THREE.Mesh(blushGeo, blushMat);
        bl.scale.set(1.2, 0.65, 0.4);
        bl.position.set(bx, 0.16, -0.104);
        this.faceDetails.add(bl);
      }
    }

    // ---- 9 Distinct Hairstyles
    this.buildHair(look, hairMat);

    if (look.mustache) {
      const m = new THREE.Mesh(geo('mustache-v2', () => new THREE.BoxGeometry(0.082, 0.02, 0.022)), mat(look.mustache, 0.88));
      m.position.set(0, 0.132, -0.121);
      this.faceDetails.add(m);
    }

    if (look.glasses) {
      const gm = mat('#18181b', 0.28, 0.65);
      const lensGeo = geo('lens-v2', () => new THREE.TorusGeometry(0.03, 0.0055, 5, 14));
      for (const x of [-0.045, 0.045]) {
        const lens = new THREE.Mesh(lensGeo, gm);
        lens.position.set(x, 0.19, -0.124);
        this.faceDetails.add(lens);
      }
      const bridge = new THREE.Mesh(geo('bridge-v2', () => new THREE.BoxGeometry(0.03, 0.0055, 0.006)), gm);
      bridge.position.set(0, 0.194, -0.124);
      this.faceDetails.add(bridge);
    }

    // ---- Characteristic Hand / Hip Accessories
    if (look.accessory) {
      this.buildAccessory(look.accessory, look.accent ?? '#38bdf8');
    }

    // Never cast shadows from 40+ tiny NPC micro-meshes (massive FPS boost across all devices!)
    if (!CONFIG.graphics.isMobile) {
      this.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = false;
          m.receiveShadow = true;
        }
      });
    }
  }

  private buildHair(look: CharacterLook, hairMat: THREE.MeshStandardMaterial): void {
    const hs = look.hairStyle;
    if (hs === 'balding') {
      const ring = new THREE.Mesh(
        geo('hair-balding', () => new THREE.TorusGeometry(0.106, 0.036, 6, 14, Math.PI * 1.4)),
        hairMat,
      );
      ring.rotation.set(Math.PI / 2, 0, -Math.PI * 0.2 + Math.PI);
      ring.position.set(0, 0.2, 0.01);
      this.head.add(ring);
      return;
    }

    if (hs === 'cap') {
      const baseHair = new THREE.Mesh(
        geo('hair-under-cap', () => new THREE.SphereGeometry(0.125, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.48)),
        hairMat,
      );
      baseHair.position.set(0, 0.188, 0.016);
      baseHair.rotation.x = 0.24;
      const capMat = mat(look.capColor ?? '#111827', 0.55);
      const cap = new THREE.Mesh(
        geo('cap-dome-v2', () => new THREE.SphereGeometry(0.133, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.48)),
        capMat,
      );
      cap.position.y = 0.212;
      cap.rotation.x = 0.08;
      // Forward-facing visor brim (-Z is front!)
      const brim = new THREE.Mesh(geo('cap-brim-v2', () => new THREE.BoxGeometry(0.2, 0.016, 0.13)), capMat);
      brim.position.set(0, 0.215, -0.142);
      brim.rotation.x = 0.1;
      this.head.add(baseHair, cap, brim);
      return;
    }

    // Crown cap shared across non-balding hairstyles (+X rotation tilts crown toward back of head, keeping forehead & eyes clear!)
    const crown = new THREE.Mesh(
      geo('hair-crown-v2', () => new THREE.SphereGeometry(0.129, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      hairMat,
    );
    crown.scale.set(0.98, 1.1, 1.04);
    crown.position.set(0, 0.192, 0.018);
    crown.rotation.x = 0.3;
    this.head.add(crown);

    if (hs === 'parted') {
      const sweep = new THREE.Mesh(geo('hair-sweep', () => new THREE.BoxGeometry(0.17, 0.055, 0.075)), hairMat);
      sweep.position.set(0.024, 0.258, -0.095);
      sweep.rotation.set(0.15, -0.12, -0.16);
      this.head.add(sweep);
    } else if (hs === 'curly') {
      const puffGeo = geo('hair-curl-puff', () => new THREE.SphereGeometry(0.048, 7, 6));
      for (const [cx, cy, cz] of [
        [-0.075, 0.27, -0.06],
        [0, 0.295, -0.07],
        [0.075, 0.27, -0.06],
        [-0.1, 0.24, 0.02],
        [0.1, 0.24, 0.02],
        [0, 0.28, 0.06],
      ]) {
        const p = new THREE.Mesh(puffGeo, hairMat);
        p.position.set(cx, cy, cz);
        this.head.add(p);
      }
    } else if (hs === 'ponytail') {
      const tie = new THREE.Mesh(
        geo('hair-tie', () => new THREE.TorusGeometry(0.032, 0.01, 5, 10)),
        mat(look.accent ?? '#ec4899', 0.45),
      );
      tie.position.set(0, 0.21, 0.125);
      const tail = new THREE.Mesh(geo('hair-ponytail', () => new THREE.CapsuleGeometry(0.042, 0.2, 4, 8)), hairMat);
      tail.position.set(0, 0.1, 0.165);
      tail.rotation.x = 0.38;
      this.head.add(tie, tail);
    } else if (hs === 'bun') {
      const bun = new THREE.Mesh(geo('hair-bun', () => new THREE.SphereGeometry(0.064, 10, 8)), hairMat);
      bun.position.set(0, 0.27, 0.115);
      const strandGeo = geo('hair-temple', () => new THREE.BoxGeometry(0.038, 0.18, 0.045));
      for (const sx of [-0.112, 0.112]) {
        const st = new THREE.Mesh(strandGeo, hairMat);
        st.position.set(sx, 0.12, -0.03);
        this.head.add(st);
      }
      this.head.add(bun);
    } else if (hs === 'wavy_long' || hs === 'long') {
      const back = new THREE.Mesh(
        geo(hs === 'wavy_long' ? 'hair-wavy-back' : 'hair-long-back', () =>
          new THREE.BoxGeometry(hs === 'wavy_long' ? 0.26 : 0.24, 0.38, 0.085),
        ),
        hairMat,
      );
      back.position.set(0, 0.02, 0.096);
      const sideGeo = geo('hair-side-v2', () => new THREE.BoxGeometry(0.056, 0.3, 0.075));
      const sideL = new THREE.Mesh(sideGeo, hairMat);
      sideL.position.set(-0.114, 0.065, -0.016);
      const sideR = new THREE.Mesh(sideGeo, hairMat);
      sideR.position.set(0.114, 0.065, -0.016);
      this.head.add(back, sideL, sideR);
      if (hs === 'wavy_long') {
        const waveGeo = geo('hair-wave-puff', () => new THREE.SphereGeometry(0.052, 7, 6));
        for (const wx of [-0.11, 0.11]) {
          const w = new THREE.Mesh(waveGeo, hairMat);
          w.position.set(wx, -0.06, 0.02);
          this.head.add(w);
        }
      }
    }
  }

  private buildAccessory(kind: CharacterAccessory, accentHex: string): void {
    if (kind === 'squishy_butter') {
      // Zümra's signature yellow Squishy Butter cube with cute wrapper label!
      const g = new THREE.Group();
      const butter = new THREE.Mesh(
        geo('prop-butter', () => new THREE.BoxGeometry(0.13, 0.08, 0.095)),
        mat('#fde047', 0.38),
      );
      const band = new THREE.Mesh(
        geo('prop-butter-band', () => new THREE.BoxGeometry(0.055, 0.084, 0.099)),
        mat('#fffbeb', 0.5),
      );
      g.add(butter, band);
      g.position.set(0, -0.62, -0.07);
      this.rArm.add(g);
      this.propSquishy = g;
      this.holdsRightHandProp = true;
      return;
    }

    if (kind === 'radio') {
      // Güvenlik Eylül & Police walkie-talkie with antenna & active green LED
      const g = new THREE.Group();
      const body = new THREE.Mesh(geo('prop-radio', () => new THREE.BoxGeometry(0.065, 0.14, 0.04)), mat('#111827', 0.45));
      const ant = new THREE.Mesh(geo('prop-radio-ant', () => new THREE.CylinderGeometry(0.006, 0.008, 0.11, 6)), mat('#1f2937', 0.5));
      ant.position.set(0.018, 0.12, 0);
      const led = new THREE.Mesh(geo('prop-radio-led', () => new THREE.SphereGeometry(0.01, 5, 4)), mat('#22c55e', 0.2, 0, '#22c55e', 1.5));
      led.position.set(-0.014, 0.05, -0.022);
      g.add(body, ant, led);
      g.position.set(0.02, -0.61, -0.06);
      g.rotation.x = Math.PI * 0.35;
      this.rArm.add(g);
      return;
    }

    if (kind === 'clipboard') {
      const g = new THREE.Group();
      const board = new THREE.Mesh(geo('prop-clip-b', () => new THREE.BoxGeometry(0.19, 0.25, 0.016)), mat('#8b5a2b', 0.65));
      const paper = new THREE.Mesh(geo('prop-clip-p', () => new THREE.BoxGeometry(0.16, 0.21, 0.008)), mat('#f8fafc', 0.8));
      paper.position.z = -0.01;
      const clip = new THREE.Mesh(geo('prop-clip-c', () => new THREE.BoxGeometry(0.07, 0.025, 0.022)), mat('#cbd5e1', 0.3, 0.8));
      clip.position.set(0, 0.11, -0.01);
      g.add(board, paper, clip);
      g.position.set(-0.03, -0.58, -0.08);
      g.rotation.set(0.45, 0.2, 0);
      this.lArm.add(g);
      this.holdsLeftHandProp = true;
      return;
    }

    if (kind === 'whistle') {
      const lanyard = new THREE.Mesh(
        geo('prop-lanyard', () => new THREE.TorusGeometry(0.085, 0.007, 5, 14)),
        mat(accentHex, 0.5),
      );
      lanyard.rotation.x = Math.PI * 0.36;
      lanyard.position.set(0, 0.54, -0.07);
      const whistle = new THREE.Mesh(
        geo('prop-whistle', () => new THREE.CylinderGeometry(0.016, 0.016, 0.045, 8)),
        mat('#e2e8f0', 0.22, 0.85),
      );
      whistle.position.set(0, 0.45, -0.135);
      this.torso.add(lanyard, whistle);
      return;
    }

    if (kind === 'coffee') {
      const g = new THREE.Group();
      const cup = new THREE.Mesh(
        geo('prop-cup', () => new THREE.CylinderGeometry(0.042, 0.034, 0.1, 10)),
        mat('#fff7ed', 0.4),
      );
      const sleeve = new THREE.Mesh(
        geo('prop-cup-s', () => new THREE.CylinderGeometry(0.044, 0.038, 0.048, 10)),
        mat('#b45309', 0.7),
      );
      const lid = new THREE.Mesh(
        geo('prop-cup-l', () => new THREE.CylinderGeometry(0.045, 0.044, 0.016, 10)),
        mat('#1f2937', 0.5),
      );
      lid.position.y = 0.055;
      g.add(cup, sleeve, lid);
      g.position.set(0, -0.61, -0.07);
      g.rotation.x = -0.5;
      this.rArm.add(g);
      this.holdsRightHandProp = true;
      return;
    }

    if (kind === 'book') {
      const g = new THREE.Group();
      const cover = new THREE.Mesh(geo('prop-book', () => new THREE.BoxGeometry(0.17, 0.23, 0.038)), mat(accentHex, 0.55));
      const pages = new THREE.Mesh(geo('prop-book-p', () => new THREE.BoxGeometry(0.158, 0.218, 0.03)), mat('#fefce8', 0.8));
      pages.position.x = 0.008;
      g.add(cover, pages);
      g.position.set(-0.02, -0.56, -0.06);
      g.rotation.set(0.35, 0.25, 0.1);
      this.lArm.add(g);
      this.holdsLeftHandProp = true;
      return;
    }

    if (kind === 'basketball') {
      const ball = new THREE.Mesh(
        geo('prop-bball', () => new THREE.SphereGeometry(0.105, 10, 8)),
        mat('#ea580c', 0.65),
      );
      ball.position.set(0.04, -0.54, -0.08);
      this.rArm.add(ball);
      this.holdsRightHandProp = true;
      return;
    }

    if (kind === 'cat_treat') {
      // Abla Fatma's cute salmon-orange cat treat pouch!
      const g = new THREE.Group();
      const pack = new THREE.Mesh(geo('prop-catpack', () => new THREE.BoxGeometry(0.13, 0.17, 0.045)), mat('#fb923c', 0.45));
      const label = new THREE.Mesh(geo('prop-catlbl', () => new THREE.BoxGeometry(0.09, 0.08, 0.05)), mat('#fff7ed', 0.6));
      g.add(pack, label);
      g.position.set(0, -0.6, -0.07);
      g.rotation.x = -0.45;
      this.rArm.add(g);
      this.holdsRightHandProp = true;
      return;
    }

    if (kind === 'bus_key') {
      const card = new THREE.Mesh(geo('prop-buspass', () => new THREE.BoxGeometry(0.09, 0.13, 0.015)), mat('#facc15', 0.35));
      card.position.set(0, -0.61, -0.06);
      card.rotation.x = -0.4;
      this.rArm.add(card);
      this.holdsRightHandProp = true;
      return;
    }

    if (kind === 'mic') {
      // Wireless Concert Microphone for Manifest members!
      const g = new THREE.Group();
      const handle = new THREE.Mesh(
        geo('prop-mic-h', () => new THREE.CylinderGeometry(0.015, 0.012, 0.16, 8)),
        mat('#18181b', 0.35, 0.7),
      );
      const ring = new THREE.Mesh(
        geo('prop-mic-r', () => new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8)),
        mat(accentHex, 0.25, 0.3, accentHex, 1.4),
      );
      ring.position.y = 0.05;
      const grille = new THREE.Mesh(
        geo('prop-mic-g', () => new THREE.SphereGeometry(0.028, 8, 7)),
        mat('#d4d4d8', 0.28, 0.85),
      );
      grille.position.y = 0.095;
      g.add(handle, ring, grille);
      g.position.set(0, -0.61, -0.07);
      g.rotation.x = -Math.PI * 0.42;
      this.rArm.add(g);
      this.holdsRightHandProp = true;
      return;
    }

    if (kind === 'camera') {
      const g = new THREE.Group();
      const body = new THREE.Mesh(geo('prop-cam', () => new THREE.BoxGeometry(0.12, 0.08, 0.055)), mat('#111827', 0.4, 0.5));
      const lens = new THREE.Mesh(
        geo('prop-cam-l', () => new THREE.CylinderGeometry(0.028, 0.028, 0.04, 10).rotateX(Math.PI / 2)),
        mat('#38bdf8', 0.2, 0.7),
      );
      lens.position.z = -0.04;
      g.add(body, lens);
      g.position.set(0, -0.6, -0.07);
      this.rArm.add(g);
      this.holdsRightHandProp = true;
      return;
    }

    if (kind === 'tongs') {
      const spatula = new THREE.Mesh(
        geo('prop-spatula', () => new THREE.BoxGeometry(0.045, 0.22, 0.014)),
        mat('#cbd5e1', 0.25, 0.85),
      );
      spatula.position.set(0, -0.64, -0.07);
      spatula.rotation.x = -0.6;
      this.rArm.add(spatula);
      this.holdsRightHandProp = true;
      return;
    }

    if (kind === 'phone') {
      const phone = new THREE.Mesh(
        geo('prop-phone', () => new THREE.BoxGeometry(0.068, 0.13, 0.012)),
        mat('#0f172a', 0.2, 0.6, '#38bdf8', 0.45),
      );
      phone.position.set(0, -0.61, -0.065);
      phone.rotation.x = -0.55;
      this.rArm.add(phone);
      this.holdsRightHandProp = true;
    }
  }

  /** Put every mesh on a single render layer (layer 1 = first-person body: shadows/mirror only). */
  setLayer(layer: number): void {
    this.root.traverse((o) => o.layers.set(layer));
  }

  /** Toggle 18+ tiny face micro-meshes (eyes/pupils/brows/ears/mouth) based on distance for massive FPS savings. */
  setDetailVisible(visible: boolean): void {
    if (this.detailVisible === visible) return;
    this.detailVisible = visible;
    this.faceDetails.visible = visible;
  }

  update(
    dt: number,
    speed: number,
    state: { crouch?: boolean; sit?: boolean; wave?: boolean; airborne?: boolean; dance?: number } = {},
  ): void {
    const k = 1 - Math.exp(-dt * 12);
    const lerp = (g: THREE.Object3D, ax: 'x' | 'y' | 'z', v: number) => (g.rotation[ax] += (v - g.rotation[ax]) * k);

    // ---- Organic Idle Breathing & Natural Look-Around (never a frozen mannequin!)
    this.idlePhase += dt * 2.1;
    const breath = Math.sin(this.idlePhase) * 0.022;
    this.chestMesh.scale.set(
      this.baseChestScaleX * (1 + breath * 0.5),
      1 + breath,
      this.baseChestScaleZ * (1 + breath * 0.7),
    );

    if (this.propSquishy) {
      const sq = (Math.sin(this.idlePhase * 1.6) + 1) * 0.5;
      this.propSquishy.scale.set(1 + sq * 0.14, 1 - sq * 0.16, 1 + sq * 0.1);
    }

    this.lookTimer -= dt;
    if (this.lookTimer <= 0) {
      this.lookTimer = 1.8 + Math.random() * 3.2;
      this.lookTargetYaw = (Math.random() - 0.5) * (state.sit ? 0.28 : 0.46);
      this.lookTargetPitch = (Math.random() - 0.45) * 0.12;
    }
    const headLerp = 1 - Math.exp(-dt * 3.4);
    const targetHY = speed > 0.4 ? 0 : this.lookTargetYaw;
    const targetHP = speed > 0.4 ? 0 : this.lookTargetPitch + Math.sin(this.idlePhase * 0.7) * 0.025;
    this.headYaw += (targetHY - this.headYaw) * headLerp;
    this.headPitch += (targetHP - this.headPitch) * headLerp;
    this.head.rotation.y = this.headYaw;
    this.head.rotation.x = this.headPitch;

    // ---- Seated Pose (with subtle attentive breathing & note-taking/prop motion)
    if (state.sit) {
      lerp(this.lLeg, 'x', Math.PI / 2);
      lerp(this.rLeg, 'x', Math.PI / 2);
      lerp(this.lArm, 'x', 0.62 + Math.sin(this.idlePhase * 0.9) * 0.03);
      lerp(this.rArm, 'x', 0.64 + Math.cos(this.idlePhase * 1.1) * 0.04);
      lerp(this.lArm, 'z', -0.05);
      lerp(this.rArm, 'z', 0.05);
      this.hips.position.y += (0.5 + breath * 0.25 - this.hips.position.y) * k;
      lerp(this.torso, 'x', breath * 0.4);
      lerp(this.torso, 'z', 0);
      return;
    }

    // ---- Synchronized Concert Dance Routine (Manifest Stage & Crowd!)
    if (state.dance && state.dance > 0.05) {
      const d = state.dance;
      this.phase += dt * 7.2;
      const beat = Math.sin(this.phase);
      const halfBeat = Math.sin(this.phase * 0.5);
      const bounce = Math.abs(beat) * 0.075 * d;
      lerp(this.lLeg, 'x', beat * 0.28 * d);
      lerp(this.rLeg, 'x', -beat * 0.28 * d);
      lerp(this.lArm, 'x', (0.75 + beat * 0.55) * d);
      lerp(this.lArm, 'z', (-0.28 - halfBeat * 0.22) * d);
      if (this.holdsRightHandProp) {
        // Singing into stage microphone while grooving!
        lerp(this.rArm, 'x', 1.25 + beat * 0.14);
        lerp(this.rArm, 'z', -0.22);
      } else {
        lerp(this.rArm, 'x', (1.85 + Math.cos(this.phase) * 0.45) * d);
        lerp(this.rArm, 'z', (0.28 + halfBeat * 0.24) * d);
      }
      lerp(this.torso, 'z', halfBeat * 0.11 * d);
      lerp(this.torso, 'x', Math.abs(beat) * 0.06 * d);
      this.head.rotation.z = halfBeat * 0.09 * d;
      this.hips.position.y += (0.92 + bounce - this.hips.position.y) * k;
      return;
    }

    // ---- Walk / Run / Crouch / Living Standing Idle
    const run = Math.min(1, speed / 5.5);
    const amp = Math.min(1, speed / 2.5) * (0.55 + run * 0.35);
    this.phase += dt * (2.2 + speed * 1.6);
    const sw = Math.sin(this.phase) * amp;
    const idleSway = speed < 0.15 ? Math.sin(this.idlePhase * 0.65) * 0.025 : 0;

    lerp(this.lLeg, 'x', sw + (state.crouch ? 0.9 : 0));
    lerp(this.rLeg, 'x', -sw + (state.crouch ? 0.9 : 0));

    const leftHold = this.holdsLeftHandProp && speed < 0.25 ? 0.48 : 0;
    const rightHold = this.holdsRightHandProp && !state.wave && speed < 0.25 ? 0.52 : 0;
    lerp(this.lArm, 'x', leftHold || (-sw * 0.9 + Math.sin(this.idlePhase * 0.8) * 0.035));
    lerp(
      this.rArm,
      'x',
      state.wave ? Math.PI * 0.9 : rightHold || (sw * 0.9 - Math.sin(this.idlePhase * 0.8) * 0.035),
    );
    this.rArm.rotation.z = state.wave ? Math.sin(this.phase * 2.5) * 0.4 : 0.06 + Math.max(0, idleSway);
    this.lArm.rotation.z = -0.06 + Math.min(0, idleSway);
    lerp(this.torso, 'x', state.crouch ? 0.35 : -run * 0.18 + breath * 0.35);
    lerp(this.torso, 'z', idleSway);

    this.bob = Math.abs(Math.cos(this.phase)) * 0.04 * amp;
    const hipY = (state.crouch ? 0.62 : 0.92) + this.bob + (speed < 0.15 ? breath * 0.25 : 0);
    this.hips.position.y += (hipY - this.hips.position.y) * k;
  }
}

/** Rich character presets with distinct proportions, hairstyles, expressions & role props. */
export const LOOKS = {
  student: {
    skin: '#e0b18e', hair: '#2a1b12', hairStyle: 'cap', capColor: '#111214',
    top: '#2b2f45', topStyle: 'hoodie', accent: '#ff5a36', bottom: '#7a7458', shoes: '#f2f2f2',
    backpack: '#e2711d', scale: 0.84, build: 'regular', expression: 'cool', eyeColor: '#4a3222',
  },
  principal: {
    skin: '#d9a77f', hair: '#9a9a9a', hairStyle: 'parted', top: '#1f2a44', topStyle: 'suit',
    shirt: '#ffffff', tie: '#a3162b', bottom: '#1c2438', shoes: '#18120e', glasses: true, mustache: '#8d8d8d',
    scale: 1.0, build: 'stocky', expression: 'serious', accessory: 'clipboard',
  },
  bulent: {
    skin: '#d6a17a', hair: '#2b2420', hairStyle: 'balding', top: '#6b4e37', topStyle: 'jacket',
    shirt: '#a9c6e8', tie: '#22345e', bottom: '#3a3a3e', shoes: '#2a1d14', mustache: '#2b2420',
    scale: 0.98, build: 'regular', expression: 'serious', accessory: 'clipboard',
  },
  ragip: {
    skin: '#cf9c76', hair: '#151515', hairStyle: 'short', top: '#2f4f3a', topStyle: 'sweater',
    shirt: '#e8e2d4', bottom: '#4a4337', shoes: '#1b1b1b', glasses: true, mustache: '#151515',
    scale: 1.04, build: 'athletic', expression: 'serious', accessory: 'whistle',
  },
  sefa: {
    skin: '#e6b998', hair: '#3b2414', hairStyle: 'parted', top: '#c62f2f', topStyle: 'hoodie',
    accent: '#ffffff', bottom: '#2e4a7a', shoes: '#ffffff', backpack: '#2f6fd6',
    scale: 0.82, build: 'athletic', expression: 'cheerful',
  },
  betul: {
    skin: '#e9c0a0', hair: '#5a3220', hairStyle: 'ponytail', top: '#6a4c9c', topStyle: 'jacket',
    shirt: '#ffffff', bottom: '#2b2b3a', shoes: '#f0f0f0',
    scale: 0.8, build: 'slim', expression: 'cheerful', accessory: 'book',
  },
  lena: {
    // Open flowing hair, NO glasses!
    skin: '#ecd0b8', hair: '#3b2316', hairStyle: 'wavy_long', top: '#f6f6f4', topStyle: 'sweater',
    shirt: '#ffffff', bottom: '#2c364a', shoes: '#e9ecf0', glasses: false,
    scale: 0.8, build: 'slim', expression: 'warm', eyeColor: '#4e3629', accessory: 'book',
  },
  ihsan: {
    skin: '#e3b693', hair: '#1e1b18', hairStyle: 'curly', top: '#24587a', topStyle: 'hoodie',
    accent: '#f5c542', bottom: '#2b303a', shoes: '#f2f2f2',
    scale: 0.83, build: 'regular', expression: 'cool',
  },
  mihrican: {
    skin: '#e5b899', hair: '#3d261a', hairStyle: 'wavy_long', top: '#1d4f6b', topStyle: 'jacket',
    shirt: '#f6f2e8', bottom: '#252b38', shoes: '#1f1a18', glasses: true,
    scale: 0.96, build: 'slim', expression: 'warm', accessory: 'book',
  },
  mert: {
    skin: '#e0b08a', hair: '#251a12', hairStyle: 'curly', top: '#2b7a52', topStyle: 'hoodie',
    accent: '#f5c542', bottom: '#333b4a', shoes: '#f2f2f2',
    scale: 0.83, build: 'athletic', expression: 'cheerful', accessory: 'basketball',
  },
  simitci: {
    skin: '#c99670', hair: '#d0d0d0', hairStyle: 'cap', capColor: '#f4f4f0', top: '#6c6c6c', topStyle: 'apron',
    accent: '#fef3c7', bottom: '#3d3a35', shoes: '#222222', mustache: '#d0d0d0',
    scale: 0.97, build: 'stocky', expression: 'warm', accessory: 'tongs',
  },
  sadikAbi: {
    skin: '#dfa982', hair: '#4a4642', hairStyle: 'parted', top: '#2b4a6f', topStyle: 'apron',
    shirt: '#f8fafc', accent: '#f8fafc', bottom: '#272c36', shoes: '#1b1d22', mustache: '#4a4642',
    scale: 0.99, build: 'stocky', expression: 'warm', accessory: 'tongs',
  },
  komageneStaff: {
    skin: '#e2b490', hair: '#231d19', hairStyle: 'cap', capColor: '#dc1e25', top: '#dc1e25', topStyle: 'apron',
    accent: '#facc15', bottom: '#1f2937', shoes: '#18181b', mustache: '#231d19',
    scale: 0.97, build: 'regular', expression: 'cheerful', accessory: 'tongs',
  },
  haticeAbla: {
    skin: '#e8bfa0', hair: '#5a3622', hairStyle: 'bun', top: '#9a2a1f', topStyle: 'apron',
    shirt: '#fef3c7', accent: '#fffbeb', bottom: '#2b2d3c', shoes: '#1e1b18',
    scale: 0.94, build: 'regular', expression: 'warm', accessory: 'tongs',
  },
  sinemAbla: {
    skin: '#ecc6a8', hair: '#3b2416', hairStyle: 'wavy_long', top: '#7c3aed', topStyle: 'jacket',
    shirt: '#f8fafc', bottom: '#1e293b', shoes: '#f3f4f6',
    scale: 0.95, build: 'slim', expression: 'cheerful', accessory: 'phone',
  },
  selenAbla: {
    skin: '#e9c0a1', hair: '#5a351e', hairStyle: 'ponytail', top: '#0d9488', topStyle: 'sweater',
    shirt: '#ffffff', bottom: '#273142', shoes: '#f8fafc',
    scale: 0.94, build: 'slim', expression: 'cheerful', accessory: 'coffee',
  },
  eylulSecurity: {
    skin: '#eac2a3', hair: '#362116', hairStyle: 'ponytail', top: '#162c52', topStyle: 'vest',
    shirt: '#dbeafe', tie: '#1e3a8a', accent: '#38bdf8', bottom: '#111827', shoes: '#18181b',
    scale: 0.96, build: 'athletic', expression: 'warm', accessory: 'radio',
  },
  ablaFatma: {
    skin: '#ebd0b8', hair: '#4a2e1c', hairStyle: 'bun', top: '#c2594b', topStyle: 'sweater',
    shirt: '#fff7ed', bottom: '#2b3445', shoes: '#3f2e24', glasses: true,
    scale: 0.94, build: 'regular', expression: 'warm', accessory: 'cat_treat',
  },
} satisfies Record<string, CharacterLook>;
