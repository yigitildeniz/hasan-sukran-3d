import * as THREE from 'three';
import type { Input } from '../game/Input';
import type { CollisionWorld } from '../systems/Collision';
import { assets } from '../systems/AssetLoader';
import { CONFIG } from '../game/config';
import type { VehicleSpawn } from '../world/Atakent';
import { surfaceAt, type SurfaceInfo } from '../world/surfaces';
import {
  createRealisticCar,
  createRealisticEScooter,
  createRealisticMoto,
  sharedVehicleAssets,
} from './VehicleModels';

export type VehicleKind = 'car' | 'scooter' | 'escooter';

interface Spec {
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  brake: number;
  drag: number;
  turnRate: number;
  halfWidth: number;
  halfLength: number;
  seatOffset: THREE.Vector3;
  eyeOffset: THREE.Vector3;
  chaseDist: number;
  chaseHeight: number;
  chaseLookAhead: number;
  chaseLookHeight: number;
  modelKey: string;
}

const SPECS: Record<VehicleKind, Spec> = {
  car: {
    maxSpeed: 36,
    reverseSpeed: 11,
    accel: 24,
    brake: 32,
    drag: 1.75,
    turnRate: 2.2,
    halfWidth: 0.92,
    halfLength: 2.05,
    seatOffset: new THREE.Vector3(-0.36, 0.42, 0.14),
    // Forward & slightly elevated above steering wheel, clear view through windshield & over hood
    eyeOffset: new THREE.Vector3(-0.36, 1.38, -0.44),
    chaseDist: 6.2,
    chaseHeight: 2.75,
    chaseLookAhead: 4.5,
    chaseLookHeight: 1.25,
    modelKey: 'car',
  },
  scooter: {
    maxSpeed: 38,
    reverseSpeed: 6,
    accel: 31,
    brake: 30,
    drag: 1.65,
    turnRate: 2.95,
    halfWidth: 0.42,
    halfLength: 1.0,
    seatOffset: new THREE.Vector3(0, 0.42, 0.22),
    // Forward & slightly above handlebar/dash so road & bars are unobstructed
    eyeOffset: new THREE.Vector3(0, 1.56, -0.22),
    chaseDist: 4.5,
    chaseHeight: 2.15,
    chaseLookAhead: 3.8,
    chaseLookHeight: 1.12,
    modelKey: 'scooter',
  },
  escooter: {
    maxSpeed: 19,
    reverseSpeed: 4,
    accel: 17,
    brake: 21,
    drag: 2.2,
    turnRate: 2.95,
    halfWidth: 0.34,
    halfLength: 0.68,
    seatOffset: new THREE.Vector3(0, 0.18, 0.14),
    // Clear eye-level above handlebar stem looking over the bar and road ahead
    eyeOffset: new THREE.Vector3(0, 1.76, -0.22),
    chaseDist: 3.9,
    chaseHeight: 2.15,
    chaseLookAhead: 3.2,
    chaseLookHeight: 1.15,
    modelKey: 'escooter',
  },
};

/**
 * Drivable cars, mopeds/scooters and electric scooters with responsive GTA-style handling,
 * first-person dashboard/handlebar view, wheel spin, lean and optional .glb model swap.
 */
export class Vehicle {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly pos = new THREE.Vector3();
  readonly kind: VehicleKind;
  readonly name: string;
  readonly halfWidth: number;
  readonly halfLength: number;

  heading: number;
  headingDelta = 0;
  /** Signed forward speed (m/s). */
  speed = 0;
  steer = 0;
  hitTree = false;
  hitCar = false;
  occupied = false;
  /** Toggleable Drift Mode (PC: G/X, Mobile: DRIFT button). Lowers rear lateral grip for smooth sliding! */
  driftMode = false;

  /** World-space planar velocity (allows lateral slide / drift). */
  readonly vel = new THREE.Vector3();
  /** 0..1 lateral slip amount (tyre squeal / skid audio). */
  slip = 0;
  /** Impact speed (m/s) of a collision during the last update, 0 if none. */
  impact = 0;
  braking = false;
  throttle = 0;
  /** Smoothed longitudinal acceleration (m/s²) for camera pitch / body dive. */
  longAccel = 0;
  surface: SurfaceInfo = surfaceAt(0, 0);

  private spec: Spec;
  private wheels: THREE.Object3D[] = [];
  private frontPivots: THREE.Object3D[] = [];
  private handleBar: THREE.Object3D | null = null;
  private brakeLights: THREE.MeshStandardMaterial[] = [];
  private smokePuffs: { mesh: THREE.Mesh; life: number; vx: number; vz: number }[] = [];
  private smokeCooldown = 0;
  private skidMarks: { mesh: THREE.Mesh; life: number }[] = [];
  private skidCooldown = 0;
  private readonly spawnPos = new THREE.Vector3();
  private readonly spawnHeading: number;
  private rumblePhase = 0;
  private sleeping = true;

  constructor(spawn: VehicleSpawn, scene: THREE.Scene) {
    this.kind = spawn.kind;
    this.name = spawn.name;
    this.spec = SPECS[spawn.kind];
    this.halfWidth = this.spec.halfWidth;
    this.halfLength = this.spec.halfLength;
    this.pos.copy(spawn.pos);
    this.heading = spawn.heading;
    this.spawnPos.copy(spawn.pos);
    this.spawnHeading = spawn.heading;

    this.root.add(this.body);
    this.buildProcedural(spawn.color);
    if (this.kind === 'car') {
      const sh = sharedVehicleAssets();
      const smokeCount = CONFIG.graphics.isMobile ? 6 : 10;
      for (let i = 0; i < smokeCount; i++) {
        const m = new THREE.Mesh(sh.smokeGeo, sh.smokeMat);
        m.visible = false;
        scene.add(m);
        this.smokePuffs.push({ mesh: m, life: 0, vx: 0, vz: 0 });
      }
      const skidCount = CONFIG.graphics.isMobile ? 12 : 20;
      for (let i = 0; i < skidCount; i++) {
        const sk = new THREE.Mesh(sh.skidGeo, sh.skidMat);
        sk.visible = false;
        scene.add(sk);
        this.skidMarks.push({ mesh: sk, life: 0 });
      }
    }
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.heading;
    scene.add(this.root);

    assets.swapIn(this.spec.modelKey, this.body);
  }

  getSeatWorldPos(): THREE.Vector3 {
    return this.spec.seatOffset
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), this.heading)
      .add(this.pos);
  }

  getFirstPersonEyeWorld(): THREE.Vector3 {
    return this.spec.eyeOffset
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), this.heading)
      .add(this.pos);
  }

  getChaseCameraConfig(): { dist: number; height: number; lookAhead: number; lookHeight: number } {
    return {
      dist: this.spec.chaseDist,
      height: this.spec.chaseHeight,
      lookAhead: this.spec.chaseLookAhead,
      lookHeight: this.spec.chaseLookHeight,
    };
  }

  get kmh(): number {
    return Math.round(Math.abs(this.speed) * 3.6);
  }

  get maxSpeed(): number {
    return this.spec.maxSpeed;
  }

  update(dt: number, input: Input | null, collision: CollisionWorld, speedMultiplier = 1): void {
    const s = this.spec;
    const mult = Math.max(0.5, speedMultiplier);
    this.impact = 0;
    this.headingDelta = 0;

    let throttle = 0;
    let steerInput = 0;
    let handbrake = false;
    if (this.occupied && input) {
      throttle = input.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']);
      steerInput = input.axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']);
      handbrake = input.isDown('Space');
    }
    this.throttle = throttle;
    this.hitTree = false;
    this.hitCar = false;

    // Parked & at rest: skip physics entirely (cheap for all idle vehicles in the world)
    if (!this.occupied && this.vel.lengthSq() < 0.0004) {
      if (!this.sleeping) {
        this.vel.set(0, 0, 0);
        this.speed = 0;
        this.slip = 0;
        this.braking = false;
        this.longAccel = 0;
        this.steer = 0;
        this.body.rotation.set(0, 0, 0);
        this.body.position.y = 0;
        if (this.frontPivots.length) for (const p of this.frontPivots) p.rotation.y = 0;
        if (this.handleBar) this.handleBar.rotation.y = 0;
        for (const bl of this.brakeLights) bl.emissiveIntensity = 0.15;
        this.sleeping = true;
      }
      return;
    }
    this.sleeping = false;

    const surf = surfaceAt(this.pos.x, this.pos.z);
    this.surface = surf;

    // --- decompose velocity into forward / lateral components
    let fx = -Math.sin(this.heading), fz = -Math.cos(this.heading);
    let rx = Math.cos(this.heading), rz = -Math.sin(this.heading);
    let vf = this.vel.x * fx + this.vel.z * fz;
    let vl = this.vel.x * rx + this.vel.z * rz;
    const prevVf = vf;

    const top = s.maxSpeed * mult * surf.speed;
    const braking =
      this.occupied && (handbrake || (throttle < 0 && vf > 0.6) || (throttle > 0 && vf < -0.6));
    this.braking = braking;

    if (braking) {
      const decel = s.brake * mult * (handbrake ? 0.8 : 1) * (0.55 + 0.45 * surf.grip) * dt;
      vf = Math.abs(vf) <= decel ? 0 : vf - Math.sign(vf) * decel;
    } else if (throttle > 0) {
      // Strong acceleration curve: punchy launch with sustained pull right up to top speed
      const ratio = THREE.MathUtils.clamp(vf / top, 0, 1);
      const curve = 1 - ratio * ratio * 0.62;
      vf = Math.min(Math.max(vf, top), vf + s.accel * mult * curve * (0.75 + 0.25 * surf.grip) * dt);
    } else if (throttle < 0) {
      vf = Math.max(-s.reverseSpeed * mult, vf - s.accel * 0.72 * mult * dt);
    }

    // Rolling resistance (stronger on grass / dirt) and gentle bleed-off above surface top speed
    const roll = s.drag * surf.drag * (throttle === 0 ? 1 : 0.25) * dt;
    vf = Math.abs(vf) <= roll ? 0 : vf - Math.sign(vf) * roll;
    if (vf > top) vf -= (vf - top) * (1 - Math.exp(-dt * 2.2));

    // --- steering: less lock at high speed for stability
    const speedAbs = Math.abs(vf);
    const lockScale = 1 - Math.min(0.55, speedAbs / (s.maxSpeed * 1.6));
    this.steer += (steerInput * lockScale - this.steer) * (1 - Math.exp(-dt * 9));

    // Recompose with old axes, then rotate the chassis: forward momentum becomes lateral slip
    this.vel.x = fx * vf + rx * vl;
    this.vel.z = fz * vf + rz * vl;
    if (speedAbs > 0.08) {
      const sf = Math.min(1, speedAbs / 4.5);
      const driftTurnBoost = this.kind === 'car' && this.driftMode && throttle > 0 ? 1.2 : 1.0;
      const yaw = this.steer * s.turnRate * driftTurnBoost * sf * Math.sign(vf) * dt;
      this.heading += yaw;
      this.headingDelta = yaw;
    }
    fx = -Math.sin(this.heading); fz = -Math.cos(this.heading);
    rx = Math.cos(this.heading); rz = -Math.sin(this.heading);
    vf = this.vel.x * fx + this.vel.z * fz;
    vl = this.vel.x * rx + this.vel.z * rz;

    // Lateral tyre grip: Drift Mode lowers rear lateral grip so tail slides smoothly & recovers with counter-steer!
    const baseGrip = this.kind === 'car' ? (this.driftMode ? 3.1 : 7.2) : 9.5;
    const sharp = Math.abs(this.steer) * Math.min(1, speedAbs / (s.maxSpeed * 0.7));
    const grip = baseGrip * surf.grip * (handbrake ? 0.25 : 1) * (1 - 0.45 * sharp);
    vl *= Math.exp(-grip * dt);
    this.vel.x = fx * vf + rx * vl;
    this.vel.z = fz * vf + rz * vl;
    this.slip = THREE.MathUtils.clamp(Math.abs(vl) / 5, 0, 1);

    // --- integrate with sub-steps (no tunnelling through thin walls at high speed)
    const travel = Math.hypot(this.vel.x, this.vel.z) * dt;
    const steps = Math.min(10, Math.max(1, Math.ceil(travel / 0.28)));
    const sdt = dt / steps;
    const bound = CONFIG.world.half - 2.5;
    for (let i = 0; i < steps; i++) {
      this.pos.x += this.vel.x * sdt;
      this.pos.z += this.vel.z * sdt;
      if (Math.abs(this.pos.x) > bound) { this.pos.x = Math.sign(this.pos.x) * bound; this.vel.x *= -0.2; }
      if (Math.abs(this.pos.z) > bound) { this.pos.z = Math.sign(this.pos.z) * bound; this.vel.z *= -0.2; }
      this.resolveCollisions(collision, fx, fz);
    }

    // Safety net: never leave the playable world
    if (!Number.isFinite(this.pos.x) || !Number.isFinite(this.pos.z) || !Number.isFinite(this.vel.x)) {
      this.pos.copy(this.spawnPos);
      this.heading = this.spawnHeading;
      this.vel.set(0, 0, 0);
    }

    const radius = this.kind === 'car' ? 0.9 : 0.4;
    const gy = collision.groundHeight(this.pos.x, this.pos.z, radius, this.pos.y, 0.3);
    this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 18);
    if (Math.abs(gy - this.pos.y) < 0.005) this.pos.y = gy;

    this.speed = this.vel.x * fx + this.vel.z * fz;
    const rawAccel = (this.speed - prevVf) / Math.max(dt, 1e-3);
    this.longAccel += (THREE.MathUtils.clamp(rawAccel, -40, 40) - this.longAccel) * (1 - Math.exp(-dt * 8));

    this.root.position.copy(this.pos);
    this.root.rotation.y = this.heading;

    // --- chassis animation: realistic body roll, brake dive / accel squat, motorcycle banking lean
    const sp = Math.abs(this.speed);
    const latRatio = THREE.MathUtils.clamp(vl / 6, -1, 1);
    const kBody = 1 - Math.exp(-dt * 10);
    if (this.kind === 'car') {
      const rollTarget = this.steer * Math.min(1, sp / 12) * 0.068 + latRatio * 0.042;
      this.body.rotation.z += (rollTarget - this.body.rotation.z) * kBody;
    } else {
      // Motorcycles lean clearly INTO turns for authentic banking feel!
      const maxLean = this.kind === 'scooter' ? 0.42 : 0.24;
      const leanTarget = -this.steer * Math.min(1, sp / 8.5) * maxLean - latRatio * 0.08;
      this.body.rotation.z += (leanTarget - this.body.rotation.z) * kBody;
    }
    const pitchTarget = THREE.MathUtils.clamp(this.longAccel * 0.0042, -0.065, 0.05);
    this.body.rotation.x += (pitchTarget - this.body.rotation.x) * kBody;
    this.rumblePhase += dt * (6 + sp * 2.2);
    this.body.position.y = Math.sin(this.rumblePhase) * surf.rough * 0.018 * Math.min(1, sp / 5);

    // Lightweight pooled tyre drift/handbrake smoke particles + short-lived asphalt skid marks
    if (this.smokePuffs.length > 0) {
      const drifting =
        this.occupied &&
        sp > 4.8 &&
        (this.slip > (this.driftMode ? 0.16 : 0.26) || handbrake);
      this.smokeCooldown -= dt;
      if (drifting && this.smokeCooldown <= 0) {
        this.smokeCooldown = 0.06;
        for (const side of [-0.78, 0.78]) {
          const puff = this.smokePuffs.find((p) => p.life <= 0);
          if (!puff) break;
          puff.life = 0.48;
          puff.mesh.visible = true;
          puff.mesh.scale.setScalar(0.55);
          puff.mesh.position.set(
            this.pos.x + rx * side - fx * 1.32,
            this.pos.y + 0.16,
            this.pos.z + rz * side - fz * 1.32,
          );
          puff.vx = (Math.random() - 0.5) * 0.9 - fx * 1.2;
          puff.vz = (Math.random() - 0.5) * 0.9 - fz * 1.2;
        }
      }
      for (const puff of this.smokePuffs) {
        if (puff.life <= 0) continue;
        puff.life -= dt;
        if (puff.life <= 0) {
          puff.mesh.visible = false;
        } else {
          puff.mesh.position.x += puff.vx * dt;
          puff.mesh.position.y += dt * 0.85;
          puff.mesh.position.z += puff.vz * dt;
          const sScale = 0.55 + (0.48 - puff.life) * 2.6;
          puff.mesh.scale.setScalar(sScale);
        }
      }

      // Pooled tyre skid marks on the road surface
      this.skidCooldown -= dt;
      if (drifting && this.skidCooldown <= 0) {
        this.skidCooldown = 0.075;
        for (const side of [-0.82, 0.82]) {
          const mark = this.skidMarks.find((m) => m.life <= 0) ?? this.skidMarks[0];
          if (!mark) break;
          mark.life = 3.2;
          mark.mesh.visible = true;
          mark.mesh.position.set(
            this.pos.x + rx * side - fx * 1.28,
            this.pos.y + 0.032,
            this.pos.z + rz * side - fz * 1.28,
          );
          mark.mesh.rotation.y = this.heading;
        }
      }
      for (const mark of this.skidMarks) {
        if (mark.life <= 0) continue;
        mark.life -= dt;
        if (mark.life <= 0) mark.mesh.visible = false;
      }
    }

    // Wheel spin, visible front-wheel / handlebar steering angle
    const wheelR = this.kind === 'car' ? 0.33 : this.kind === 'scooter' ? 0.28 : 0.13;
    const spin = (-this.speed * dt) / wheelR;
    for (const w of this.wheels) w.rotation.x += spin;
    const steerAngle = this.steer * (this.kind === 'car' ? 0.5 : 0.46);
    for (const p of this.frontPivots) p.rotation.y = steerAngle;
    if (this.handleBar) this.handleBar.rotation.y = this.kind === 'car' ? 0 : steerAngle;
    if (this.kind === 'car' && this.handleBar) this.handleBar.rotation.z = -this.steer * 1.6;
    for (const bl of this.brakeLights) {
      bl.emissiveIntensity = braking ? 3.2 : this.occupied ? 0.85 : 0.18;
    }
  }

  /** Multi-circle chassis collision with velocity reflection (no snagging, no launching). */
  private resolveCollisions(collision: CollisionWorld, fx: number, fz: number): void {
    const probes = this.kind === 'car' ? [-1.12, 1.12] : this.kind === 'scooter' ? [-0.45, 0.45] : [0];
    const r = this.kind === 'car' ? 0.92 : this.kind === 'scooter' ? 0.36 : 0.34;
    let nx = 0, nz = 0;
    for (const off of probes) {
      const p = Vehicle.tmp.set(this.pos.x + fx * off, this.pos.y, this.pos.z + fz * off);
      const bx = p.x, bz = p.z;
      if (collision.resolveCircle(p, r, 1.5, 0.3)) {
        if (collision.lastHitTag === 'tree') this.hitTree = true;
        if (collision.lastHitTag === 'police-car' || collision.lastHitTag === 'fire-truck' || collision.lastHitTag === 'parked-car') {
          this.hitCar = true;
        }
        const dx = p.x - bx, dz = p.z - bz;
        // Cap per-probe correction so a deep overlap never "launches" the vehicle
        const len = Math.hypot(dx, dz);
        const cap = len > 0.6 ? 0.6 / len : 1;
        this.pos.x += dx * cap;
        this.pos.z += dz * cap;
        nx += dx;
        nz += dz;
      }
    }
    const nl = Math.hypot(nx, nz);
    if (nl < 1e-6) return;
    nx /= nl; nz /= nl;
    const vn = this.vel.x * nx + this.vel.z * nz;
    if (vn < 0) {
      // Remove inbound component with small bounce, scrub tangential speed a bit
      const restitution = 0.22;
      this.vel.x -= (1 + restitution) * vn * nx;
      this.vel.z -= (1 + restitution) * vn * nz;
      const tx = this.vel.x - (this.vel.x * nx + this.vel.z * nz) * nx;
      const tz = this.vel.z - (this.vel.x * nx + this.vel.z * nz) * nz;
      const scrub = 0.12 + Math.min(0.5, -vn * 0.04);
      this.vel.x -= tx * scrub;
      this.vel.z -= tz * scrub;
      this.impact = Math.max(this.impact, -vn);
    }
  }

  /** Collide this vehicle against another drivable or traffic vehicle (pushes apart + exchanges impulse). */
  collideWithCircle(otherX: number, otherZ: number, otherR: number, pushOther?: (dx: number, dz: number) => void): boolean {
    const myR = this.kind === 'car' ? 1.55 : this.kind === 'scooter' ? 0.85 : 0.55;
    const dx = this.pos.x - otherX;
    const dz = this.pos.z - otherZ;
    const minDist = myR + otherR;
    const d2 = dx * dx + dz * dz;
    if (d2 >= minDist * minDist || d2 < 1e-6) return false;

    const d = Math.sqrt(d2);
    const nx = dx / d;
    const nz = dz / d;
    const overlap = minDist - d;
    if (pushOther) {
      this.pos.x += nx * overlap * 0.55;
      this.pos.z += nz * overlap * 0.55;
      pushOther(-nx * overlap * 0.45, -nz * overlap * 0.45);
    } else {
      this.pos.x += nx * overlap;
      this.pos.z += nz * overlap;
    }

    const vn = this.vel.x * nx + this.vel.z * nz;
    if (vn < 0) {
      this.vel.x -= 1.35 * vn * nx;
      this.vel.z -= 1.35 * vn * nz;
      this.impact = Math.max(this.impact, -vn);
    } else {
      this.impact = Math.max(this.impact, Math.hypot(this.vel.x, this.vel.z) * 0.35);
    }
    this.hitCar = true;
    this.root.position.copy(this.pos);
    return true;
  }

  private static tmp = new THREE.Vector3();

  private buildProcedural(hexColor: string): void {
    const built =
      this.kind === 'car'
        ? createRealisticCar(hexColor)
        : this.kind === 'scooter'
          ? createRealisticMoto(hexColor, false)
          : createRealisticEScooter(hexColor);
    this.body.add(built.root);
    this.wheels.push(...built.wheels);
    this.frontPivots.push(...built.frontPivots);
    this.handleBar = built.handleBar;
    this.brakeLights.push(...built.brakeLights);
  }
}
