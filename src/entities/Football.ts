import * as THREE from 'three';
import type { AABB, CollisionWorld } from '../systems/Collision';

const BALL_RADIUS = 0.18;
const GRAVITY = -19.5;
const GROUND_RESTITUTION = 0.62;
const WALL_RESTITUTION = 0.68;
const NET_DAMPING = 0.34;

// Goal mouth bounding boxes matching School.ts (North goal z: -4.1..-3.0, South goal z: 15.0..16.1)
const GOAL_X_MIN = 5.85;
const GOAL_X_MAX = 10.15;
const GOAL_H = 2.12;
const NORTH_GOAL_Z_MIN = -4.15;
const NORTH_GOAL_Z_MAX = -3.05;
const SOUTH_GOAL_Z_MIN = 15.05;
const SOUTH_GOAL_Z_MAX = 16.15;

function footballTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4f6f9';
  g.fillRect(0, 0, 512, 256);

  // Subtle seam lines
  g.strokeStyle = 'rgba(130, 140, 155, 0.35)';
  g.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
  }

  // Classic black pentagons arranged around the sphere
  const drawPentagon = (cx: number, cy: number, r: number) => {
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = '#1b2028';
    g.fill();
  };

  for (let i = 0; i < 5; i++) {
    drawPentagon(52 + i * 102, 74, 24);
    drawPentagon(102 + i * 102, 182, 24);
  }
  drawPentagon(256, 18, 18);
  drawPentagon(256, 238, 18);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

export interface FootballCallbacks {
  onBounce?: (speed: number) => void;
  onGoal?: (side: 'Kuzey Kale' | 'Güney Kale') => void;
}

/**
 * Playable 3D football with smooth dribbling, shooting/kicking, realistic bouncing
 * off ground/goalposts/nets/walls, goal detection, and instant reset to center spot.
 */
export class Football {
  readonly mesh: THREE.Mesh;
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  readonly home: THREE.Vector3;

  private readonly tmpBoxes: AABB[] = [];
  private readonly upAxis = new THREE.Vector3(0, 1, 0);
  private readonly rollAxis = new THREE.Vector3();
  private readonly stepQuat = new THREE.Quaternion();
  private dribbleCooldown = 0;
  private goalCooldown = 0;
  private bounceSoundCooldown = 0;

  constructor(scene: THREE.Scene, homeCenter: THREE.Vector3) {
    this.home = homeCenter.clone();
    this.home.y = BALL_RADIUS + 0.02;

    const geo = new THREE.SphereGeometry(BALL_RADIUS, 18, 14);
    const mat = new THREE.MeshStandardMaterial({
      map: footballTexture(),
      roughness: 0.42,
      metalness: 0.04,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);

    this.reset();
  }

  reset(): void {
    this.pos.copy(this.home);
    this.vel.set(0, 0, 0);
    this.mesh.position.copy(this.pos);
    this.goalCooldown = 0;
    this.dribbleCooldown = 0;
  }

  distTo(p: THREE.Vector3): number {
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
  }

  /** Shoot the ball forward along the player's facing & camera pitch direction. */
  shoot(playerYaw: number, cameraPitch: number, sprinting: boolean): void {
    const fx = -Math.sin(playerYaw);
    const fz = -Math.cos(playerYaw);
    const speed = sprinting ? 18.5 : 13.8;
    // Slight loft when looking level, higher chip when looking up
    const loft = THREE.MathUtils.clamp(4.4 + cameraPitch * 6.5 + (sprinting ? 1.4 : 0), 2.8, 9.2);
    this.vel.set(fx * speed, loft, fz * speed);
    this.dribbleCooldown = 0.24;
  }

  getPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    if (this.distTo(playerPos) < 2.25 && Math.abs(playerPos.y - this.pos.y) < 1.8) {
      return '⚽ Şut Çek (Sol Tık / E) · Sıfırla [R]';
    }
    const distToHome = Math.hypot(playerPos.x - this.home.x, playerPos.z - this.home.z);
    const ballFromHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
    if (distToHome < 2.4 && ballFromHome > 7.5 && Math.abs(playerPos.y) < 1.2) {
      return '⚽ Topu Santraya Çağır';
    }
    return null;
  }

  tryShootNear(playerPos: THREE.Vector3, playerYaw: number, cameraPitch: number, sprinting: boolean, inVehicle: boolean): boolean {
    if (inVehicle) return false;
    if (this.distTo(playerPos) < 2.25 && Math.abs(playerPos.y - this.pos.y) < 1.8) {
      this.shoot(playerYaw, cameraPitch, sprinting);
      return true;
    }
    return false;
  }

  tryInteract(
    playerPos: THREE.Vector3,
    playerYaw: number,
    cameraPitch: number,
    sprinting: boolean,
    inVehicle: boolean,
  ): 'kick' | 'reset' | null {
    if (inVehicle) return null;
    if (this.tryShootNear(playerPos, playerYaw, cameraPitch, sprinting, inVehicle)) {
      return 'kick';
    }
    const distToHome = Math.hypot(playerPos.x - this.home.x, playerPos.z - this.home.z);
    const ballFromHome = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z);
    if (distToHome < 2.4 && ballFromHome > 7.5 && Math.abs(playerPos.y) < 1.2) {
      this.reset();
      return 'reset';
    }
    return null;
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    playerYaw: number,
    inVehicle: boolean,
    collision: CollisionWorld,
    callbacks: FootballCallbacks = {},
  ): void {
    if (this.dribbleCooldown > 0) this.dribbleCooldown -= dt;
    if (this.goalCooldown > 0) this.goalCooldown -= dt;
    if (this.bounceSoundCooldown > 0) this.bounceSoundCooldown -= dt;

    // Responsive dribbling when walking/running into the ball on foot
    if (!inVehicle && this.dribbleCooldown <= 0 && this.pos.y < playerPos.y + 0.85) {
      const dx = this.pos.x - playerPos.x;
      const dz = this.pos.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const touchR = 0.74;
      if (dist < touchR) {
        const pSpd = Math.hypot(playerVel.x, playerVel.z);
        const dirX = pSpd > 0.4 ? playerVel.x / pSpd : dist > 0.01 ? dx / dist : -Math.sin(playerYaw);
        const dirZ = pSpd > 0.4 ? playerVel.z / pSpd : dist > 0.01 ? dz / dist : -Math.cos(playerYaw);
        // Keep ball neatly just ahead of the player's feet
        const pushOut = touchR - dist + 0.06;
        this.pos.x += dirX * pushOut;
        this.pos.z += dirZ * pushOut;
        const targetSpd = Math.max(2.6, pSpd * 1.24);
        this.vel.x = dirX * targetSpd;
        this.vel.z = dirZ * targetSpd;
        if (this.pos.y <= BALL_RADIUS + 0.05) {
          this.vel.y = Math.max(this.vel.y, Math.min(1.6, pSpd * 0.14));
        }
        this.dribbleCooldown = 0.07;
      }
    }

    // Sub-stepped physics integration for crisp wall & goalpost collisions
    const subSteps = 2;
    const sdt = dt / subSteps;
    for (let step = 0; step < subSteps; step++) {
      this.vel.y += GRAVITY * sdt;
      this.pos.addScaledVector(this.vel, sdt);

      // Ground bounce (flat school yard & pitch concrete at y = 0.02)
      const floorY = BALL_RADIUS + 0.02;
      if (this.pos.y < floorY) {
        this.pos.y = floorY;
        if (this.vel.y < -1.1) {
          const impactSpd = -this.vel.y;
          this.vel.y = impactSpd * GROUND_RESTITUTION;
          if (this.bounceSoundCooldown <= 0) {
            callbacks.onBounce?.(impactSpd);
            this.bounceSoundCooldown = 0.09;
          }
        } else {
          this.vel.y = 0;
        }
        // Concrete rolling friction
        const drag = Math.pow(0.24, sdt);
        this.vel.x *= drag;
        this.vel.z *= drag;
      } else {
        // Gentle air resistance
        const airDrag = Math.pow(0.82, sdt);
        this.vel.x *= airDrag;
        this.vel.z *= airDrag;
      }

      // Sphere vs world AABB collisions (goalposts, crossbars, nets, walls, fences, trees)
      const boxes = collision.query(
        this.pos.x - BALL_RADIUS - 0.1,
        this.pos.x + BALL_RADIUS + 0.1,
        this.pos.z - BALL_RADIUS - 0.1,
        this.pos.z + BALL_RADIUS + 0.1,
        this.tmpBoxes,
      );
      for (const b of boxes) {
        const cx = Math.max(b.minX, Math.min(this.pos.x, b.maxX));
        const cy = Math.max(b.minY, Math.min(this.pos.y, b.maxY));
        const cz = Math.max(b.minZ, Math.min(this.pos.z, b.maxZ));
        const dx = this.pos.x - cx;
        const dy = this.pos.y - cy;
        const dz = this.pos.z - cz;
        const dist2 = dx * dx + dy * dy + dz * dz;
        if (dist2 < BALL_RADIUS * BALL_RADIUS && dist2 > 1e-8) {
          const dist = Math.sqrt(dist2);
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;
          const pen = BALL_RADIUS - dist;
          this.pos.x += nx * pen;
          this.pos.y += ny * pen;
          this.pos.z += nz * pen;

          const vn = this.vel.x * nx + this.vel.y * ny + this.vel.z * nz;
          if (vn < 0) {
            const isNet = b.tag === 'goalnet';
            const rest = isNet ? NET_DAMPING : WALL_RESTITUTION;
            this.vel.x -= (1 + rest) * vn * nx;
            this.vel.y -= (1 + rest) * vn * ny;
            this.vel.z -= (1 + rest) * vn * nz;
            if (isNet) {
              this.vel.multiplyScalar(0.55);
            } else if (-vn > 1.5 && this.bounceSoundCooldown <= 0) {
              callbacks.onBounce?.(-vn);
              this.bounceSoundCooldown = 0.09;
            }
          }
        }
      }
    }

    // Stop tiny micro-drift when resting
    const hSpd = Math.hypot(this.vel.x, this.vel.z);
    if (hSpd < 0.06 && this.pos.y <= BALL_RADIUS + 0.03) {
      this.vel.x = 0;
      this.vel.z = 0;
    }

    // Realistic rolling rotation proportional to horizontal velocity
    if (hSpd > 0.05) {
      this.rollAxis.set(this.vel.x, 0, this.vel.z).normalize().cross(this.upAxis).negate();
      const angle = (hSpd * dt) / BALL_RADIUS;
      this.stepQuat.setFromAxisAngle(this.rollAxis, angle);
      this.mesh.quaternion.premultiply(this.stepQuat);
    }

    // Goal detection!
    if (
      this.goalCooldown <= 0 &&
      this.pos.x >= GOAL_X_MIN &&
      this.pos.x <= GOAL_X_MAX &&
      this.pos.y <= GOAL_H
    ) {
      if (this.pos.z >= NORTH_GOAL_Z_MIN && this.pos.z <= NORTH_GOAL_Z_MAX) {
        this.goalCooldown = 3.5;
        callbacks.onGoal?.('Kuzey Kale');
      } else if (this.pos.z >= SOUTH_GOAL_Z_MIN && this.pos.z <= SOUTH_GOAL_Z_MAX) {
        this.goalCooldown = 3.5;
        callbacks.onGoal?.('Güney Kale');
      }
    }

    this.mesh.position.copy(this.pos);
    this.mesh.visible = Math.hypot(playerPos.x - this.pos.x, playerPos.z - this.pos.z) < 130;
  }
}
