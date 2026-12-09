import * as THREE from 'three';

interface CatAgent {
  name: string;
  root: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Mesh[];
  pos: THREE.Vector3;
  home: THREE.Vector3;
  target: THREE.Vector3;
  heading: number;
  roamTimer: number;
  meowCooldown: number;
  phase: number;
}

const CAT_SPECS: { name: string; x: number; z: number; coat: string; accent: string }[] = [
  // Okul bahçesi kedileri
  { name: 'Sarman', x: -16.5, z: 8.5, coat: '#e08e3a', accent: '#f8e6c8' },
  { name: 'Tekir', x: 16.5, z: -8.5, coat: '#7d828a', accent: '#d8dde3' },
  // Kardeş Payı Market & Komagene önü kedileri
  { name: 'Pamuk', x: 83.2, z: 16.4, coat: '#f3f1eb', accent: '#d4843a' },
  { name: 'Duman', x: 83.4, z: 22.8, coat: '#4b5563', accent: '#e5e7eb' },
  // Sokak ve Atakent Parkı kedileri
  { name: 'Zeytin', x: -24.0, z: 42.2, coat: '#1e1f24', accent: '#f5f5f5' },
  { name: 'Boncuk', x: 20.5, z: 42.2, coat: '#c97a38', accent: '#262320' },
  { name: 'Minnoş', x: 76.0, z: 68.0, coat: '#d6b48a', accent: '#ffffff' },
  { name: 'Mırnav', x: -96.0, z: 60.5, coat: '#6b7280', accent: '#f3f4f6' },
];

/**
 * Animated 3D Turkish neighborhood stray cats strolling around the school yard,
 * Kardeş Payı Market / Komagene promenade, Atakent Caddesi & Park.
 * Uses shared geometries & distance culling for high FPS; wags tail & meows on approach.
 */
export class StreetCats {
  readonly root = new THREE.Group();
  private cats: CatAgent[] = [];

  constructor(scene: THREE.Scene) {
    // Shared cat geometries
    const bodyGeo = new THREE.CapsuleGeometry(0.11, 0.28, 4, 8).rotateX(Math.PI / 2);
    const headGeo = new THREE.SphereGeometry(0.105, 10, 8);
    const earGeo = new THREE.ConeGeometry(0.036, 0.08, 4);
    const legGeo = new THREE.CylinderGeometry(0.026, 0.022, 0.19, 6);
    const tailGeo = new THREE.CylinderGeometry(0.016, 0.022, 0.3, 6);
    const eyeGeo = new THREE.SphereGeometry(0.015, 6, 4);
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#4ade80', emissive: '#15803d', emissiveIntensity: 0.35 });

    for (const spec of CAT_SPECS) {
      const coatMat = new THREE.MeshStandardMaterial({ color: spec.coat, roughness: 0.85 });
      const accMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.85 });

      const root = new THREE.Group();
      root.position.set(spec.x, 0, spec.z);

      const body = new THREE.Mesh(bodyGeo, coatMat);
      body.position.set(0, 0.24, 0);
      body.castShadow = false;
      body.receiveShadow = true;

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), accMat);
      belly.scale.set(0.9, 0.6, 1.3);
      belly.position.set(0, 0.2, -0.02);

      const head = new THREE.Mesh(headGeo, coatMat);
      head.position.set(0, 0.33, -0.22);
      const earL = new THREE.Mesh(earGeo, coatMat);
      earL.position.set(-0.06, 0.43, -0.22);
      const earR = new THREE.Mesh(earGeo, coatMat);
      earR.position.set(0.06, 0.43, -0.22);
      const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
      eyeL.position.set(-0.04, 0.35, -0.31);
      const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
      eyeR.position.set(0.04, 0.35, -0.31);

      const legs: THREE.Mesh[] = [];
      for (const [lx, lz] of [[-0.06, -0.14], [0.06, -0.14], [-0.06, 0.14], [0.06, 0.14]]) {
        const leg = new THREE.Mesh(legGeo, accMat);
        leg.position.set(lx, 0.1, lz);
        legs.push(leg);
        root.add(leg);
      }

      // Pivoting wagging tail
      const tail = new THREE.Group();
      tail.position.set(0, 0.28, 0.2);
      const tailMesh = new THREE.Mesh(tailGeo, coatMat);
      tailMesh.position.set(0, 0.12, 0.08);
      tailMesh.rotation.x = 0.65;
      tail.add(tailMesh);

      root.add(body, belly, head, earL, earR, eyeL, eyeR, tail);
      this.root.add(root);

      const home = new THREE.Vector3(spec.x, 0, spec.z);
      this.cats.push({
        name: spec.name,
        root,
        tail,
        legs,
        pos: home.clone(),
        home,
        target: home.clone(),
        heading: Math.random() * Math.PI * 2,
        roamTimer: 1 + Math.random() * 3,
        meowCooldown: 0,
        phase: Math.random() * 10,
      });
    }

    scene.add(this.root);
  }

  getPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    for (const c of this.cats) {
      if (Math.hypot(playerPos.x - c.pos.x, playerPos.z - c.pos.z) <= 2.2) {
        return `${c.name} (Kediyi Sev 🐱)`;
      }
    }
    return null;
  }

  tryPet(playerPos: THREE.Vector3, inVehicle: boolean): { name: string } | null {
    if (inVehicle) return null;
    for (const c of this.cats) {
      if (Math.hypot(playerPos.x - c.pos.x, playerPos.z - c.pos.z) <= 2.2) {
        c.meowCooldown = 5.0;
        return { name: c.name };
      }
    }
    return null;
  }

  update(dt: number, playerPos: THREE.Vector3, onMeow?: (catName: string) => void): void {
    for (const c of this.cats) {
      const distP = Math.hypot(playerPos.x - c.pos.x, playerPos.z - c.pos.z);
      c.root.visible = distP < 85;
      if (!c.root.visible) continue;

      c.phase += dt * 4.5;
      if (c.meowCooldown > 0) c.meowCooldown -= dt;

      // Tail wagging (faster & happier when player is close!)
      c.tail.rotation.z = Math.sin(c.phase * (distP < 5 ? 1.8 : 1.0)) * 0.42;

      // Meow & look at player when approached
      if (distP < 4.2) {
        const targetYaw = Math.atan2(-(playerPos.x - c.pos.x), -(playerPos.z - c.pos.z));
        const diff = THREE.MathUtils.euclideanModulo(targetYaw - c.heading + Math.PI, Math.PI * 2) - Math.PI;
        c.heading += diff * Math.min(1, dt * 6);
        c.root.rotation.y = c.heading;
        if (c.meowCooldown <= 0) {
          c.meowCooldown = 9.0 + Math.random() * 4.0;
          onMeow?.(c.name);
        }
        continue;
      }

      // Gentle neighborhood strolling around home spot
      const dx = c.target.x - c.pos.x;
      const dz = c.target.z - c.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.25) {
        const spd = 1.15;
        const step = Math.min(d, spd * dt);
        c.pos.x += (dx / d) * step;
        c.pos.z += (dz / d) * step;
        c.heading = Math.atan2(-dx, -dz);
        c.root.position.copy(c.pos);
        c.root.rotation.y = c.heading;
        const sw = Math.sin(c.phase * 2.2) * 0.45;
        c.legs[0].rotation.x = sw;
        c.legs[1].rotation.x = -sw;
        c.legs[2].rotation.x = -sw;
        c.legs[3].rotation.x = sw;
      } else {
        for (const l of c.legs) l.rotation.x *= 0.85;
        c.roamTimer -= dt;
        if (c.roamTimer <= 0) {
          c.roamTimer = 2.5 + Math.random() * 4.0;
          c.target.set(c.home.x + (Math.random() - 0.5) * 6.5, 0, c.home.z + (Math.random() - 0.5) * 6.5);
        }
      }
    }
  }
}
