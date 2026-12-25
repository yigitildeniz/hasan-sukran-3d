import * as THREE from 'three';
import { resolveSchoolFloor, SCHOOL_FLOOR_Y, type SchoolFloorNumber } from './ClassroomTemplate';
import { signTexture } from './textures';
import { boxMM, type WorldContext } from './types';

export type ElevatorState = 'idle_closed' | 'opening' | 'open' | 'closing' | 'moving';

/**
 * Real walk-in 5-floor 3D school elevator with panoramic glass shaft,
 * animated sliding double doors, glowing interior 1–5 button panel,
 * and smooth vertical cabin ride carrying the player between floors 1..5!
 */
export class RealElevator {
  readonly root = new THREE.Group();
  readonly cabin = new THREE.Group();

  readonly shaftMinX = 11.6;
  readonly shaftMaxX = 13.6;
  readonly shaftMinZ = -16.1;
  readonly shaftMaxZ = -13.85;
  readonly centerX = 12.6;
  readonly doorwayZ = -16.3;

  currentFloor: SchoolFloorNumber = 1;
  targetFloor: SchoolFloorNumber = 1;
  cabinY: number = SCHOOL_FLOOR_Y[1];
  state: ElevatorState = 'idle_closed';

  private doorOpen = 0; // 0 = closed, 1 = open
  private doorHoldTimer = 0;
  private cabinDoorL: THREE.Mesh;
  private cabinDoorR: THREE.Mesh;
  private floorDoors: Record<SchoolFloorNumber, { left: THREE.Mesh; right: THREE.Mesh }> = {} as Record<
    SchoolFloorNumber,
    { left: THREE.Mesh; right: THREE.Mesh }
  >;
  private buttonMats: Record<SchoolFloorNumber, THREE.MeshStandardMaterial> = {} as Record<
    SchoolFloorNumber,
    THREE.MeshStandardMaterial
  >;
  private insideDisplayMat: THREE.MeshStandardMaterial;
  private lastDisplayFloor = 1;

  constructor(ctx: WorldContext, private onArrival?: (floor: SchoolFloorNumber) => void) {
    ctx.root.add(this.root);

    const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.42, metalness: 0.62 });
    const cabinWallMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.32, metalness: 0.45 });
    const cabinFloorMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72, metalness: 0.15 });
    const doorMat = new THREE.MeshStandardMaterial({ color: '#dce4ee', roughness: 0.25, metalness: 0.72 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#93c5fd',
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.32,
    });
    const ledCeilMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#e0f2fe',
      emissiveIntensity: 1.4,
    });
    const railMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.25, metalness: 0.85 });

    // 1) Exterior-backed 5-storey Panoramic Elevator Shaft (x: 11.35..13.85, z: -16.0..-13.6, y: 0..17.65)
    boxMM(ctx, 11.35, 11.6, 0, 17.65, -16.0, -13.6, frameMat, { cast: false, parent: this.root }); // West shaft wall
    boxMM(ctx, 13.6, 13.85, 0, 17.65, -16.0, -13.6, frameMat, { cast: false, parent: this.root }); // East shaft wall
    // Panoramic south glass back + steel corner columns
    boxMM(ctx, 11.58, 13.62, 0, 0.65, -13.85, -13.6, frameMat, { cast: false, parent: this.root });
    boxMM(ctx, 11.58, 13.62, 17.2, 17.8, -16.0, -13.6, frameMat, { cast: false, parent: this.root });
    const shaftGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.02, 16.6), glassMat);
    shaftGlass.position.set(this.centerX, 8.95, -13.72);
    this.root.add(shaftGlass);
    // Solid invisible collider on back glass so player never walks out the back of the shaft
    ctx.collision.addBox(11.35, 13.85, 0, 17.8, -13.86, -13.55);

    // 2) Landing Frames, Sliding Doors & Floor Signs on all 5 Floors
    const doorGeo = new THREE.BoxGeometry(0.94, 2.38, 0.06);
    const callBtnMat = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 1.5 });

    for (const fl of [1, 2, 3, 4, 5] as const) {
      const fy = SCHOOL_FLOOR_Y[fl];
      // Steel frame around opening
      boxMM(ctx, 11.52, 11.66, fy, fy + 2.52, -16.36, -16.14, frameMat, { collide: false, cast: false, parent: this.root });
      boxMM(ctx, 13.54, 13.68, fy, fy + 2.52, -16.36, -16.14, frameMat, { collide: false, cast: false, parent: this.root });
      boxMM(ctx, 11.52, 13.68, fy + 2.42, fy + 2.56, -16.36, -16.14, frameMat, { collide: false, cast: false, parent: this.root });

      // Animated landing double doors
      const dL = new THREE.Mesh(doorGeo, doorMat);
      dL.position.set(this.centerX - 0.48, fy + 1.2, -16.24);
      const dR = new THREE.Mesh(doorGeo, doorMat);
      dR.position.set(this.centerX + 0.48, fy + 1.2, -16.24);
      this.root.add(dL, dR);
      this.floorDoors[fl] = { left: dL, right: dR };

      // Digital LED floor banner above doors
      const led = new THREE.Mesh(
        new THREE.PlaneGeometry(2.05, 0.36),
        new THREE.MeshStandardMaterial({
          map: signTexture([`ASANSÖR • ${fl}. KAT`], {
            w: 512,
            h: 92,
            bg: '#0f172a',
            fg: '#38bdf8',
            border: '#22c55e',
          }),
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      );
      led.position.set(this.centerX, fy + 2.74, -16.37);
      led.rotation.y = Math.PI;
      this.root.add(led);

      // Call button box beside doorway
      boxMM(ctx, 13.72, 13.9, fy + 1.05, fy + 1.48, -16.36, -16.26, frameMat, { collide: false, cast: false, parent: this.root });
      const cBtn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), callBtnMat);
      cBtn.position.set(13.81, fy + 1.26, -16.37);
      this.root.add(cBtn);
    }

    // 3) Moving 3D Elevator Cabin (walks inside & rides up/down!)
    this.cabin.position.set(this.centerX, this.cabinY, -14.95);
    this.root.add(this.cabin);

    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 2.16), cabinFloorMat);
    floorMesh.position.y = -0.06;
    const ceilMesh = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 2.16), frameMat);
    ceilMesh.position.y = 2.58;
    const ceilLed = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.3), ledCeilMat);
    ceilLed.rotation.x = Math.PI / 2;
    ceilLed.position.y = 2.51;
    const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.52, 2.12), cabinWallMat);
    wallW.position.set(-0.94, 1.26, 0);
    const wallE = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.52, 2.12), cabinWallMat);
    wallE.position.set(0.94, 1.26, 0);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.05), railMat);
    backRail.position.set(0, 0.98, 0.96);
    const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 2.35), glassMat);
    backGlass.position.set(0, 1.26, 1.04);
    backGlass.rotation.y = Math.PI;
    this.cabin.add(floorMesh, ceilMesh, ceilLed, wallW, wallE, backRail, backGlass);

    // Cabin sliding doors (north face of cabin: local z = -1.06)
    this.cabinDoorL = new THREE.Mesh(doorGeo, doorMat);
    this.cabinDoorL.position.set(-0.48, 1.2, -1.06);
    this.cabinDoorR = new THREE.Mesh(doorGeo, doorMat);
    this.cabinDoorR.position.set(0.48, 1.2, -1.06);
    this.cabin.add(this.cabinDoorL, this.cabinDoorR);

    // Inside 3D Illuminated 1–5 Button Control Panel (right cabin wall)
    const panelBack = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.88, 0.34), frameMat);
    panelBack.position.set(0.89, 1.34, -0.45);
    this.cabin.add(panelBack);

    const btnGeo = new THREE.BoxGeometry(0.03, 0.1, 0.18);
    for (const fl of [1, 2, 3, 4, 5] as const) {
      const bm = new THREE.MeshStandardMaterial({
        map: signTexture([`${fl}. KAT`], { w: 128, h: 64, bg: '#1e293b', fg: '#f8fafc', border: '#38bdf8' }),
        emissive: fl === 1 ? '#22c55e' : '#0f172a',
        emissiveIntensity: fl === 1 ? 0.9 : 0.25,
      });
      this.buttonMats[fl] = bm;
      const bMesh = new THREE.Mesh(btnGeo, bm);
      bMesh.position.set(0.865, 1.02 + (fl - 1) * 0.15, -0.45);
      this.cabin.add(bMesh);
    }

    // Inside digital floor display above buttons
    this.insideDisplayMat = new THREE.MeshStandardMaterial({
      map: signTexture(['KAT: 1'], { w: 192, h: 72, bg: '#090d16', fg: '#38bdf8', border: '#38bdf8' }),
    });
    const insideDisp = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.12), this.insideDisplayMat);
    insideDisp.position.set(0.86, 1.84, -0.45);
    insideDisp.rotation.y = -Math.PI / 2;
    this.cabin.add(insideDisp);
  }

  isInsideCabin(pos: THREE.Vector3): boolean {
    return (
      pos.x >= this.shaftMinX - 0.05 &&
      pos.x <= this.shaftMaxX + 0.05 &&
      pos.z >= this.shaftMinZ - 0.1 &&
      pos.z <= this.shaftMaxZ + 0.15 &&
      Math.abs(pos.y - this.cabinY) < 1.6
    );
  }

  isNearCallButton(pos: THREE.Vector3): boolean {
    return (
      Math.hypot(pos.x - this.centerX, pos.z - -17.35) <= 2.2 &&
      pos.z < this.shaftMinZ &&
      Math.abs(pos.y - SCHOOL_FLOOR_Y[resolveSchoolFloor(pos.y)]) < 1.2
    );
  }

  /** Call elevator to the player's current floor (opens immediately if already here, or rides to player). */
  callToFloor(floor: SchoolFloorNumber): void {
    this.targetFloor = floor;
    if (Math.abs(this.cabinY - SCHOOL_FLOOR_Y[floor]) < 0.06) {
      if (this.state === 'idle_closed' || this.state === 'closing') {
        this.state = 'opening';
      }
      this.doorHoldTimer = 6.0;
    } else {
      this.state = this.doorOpen > 0.02 ? 'closing' : 'moving';
    }
    this.refreshButtonGlow();
  }

  /** Ride inside the cabin to a destination floor (1..5). */
  selectFloor(floor: SchoolFloorNumber): void {
    this.targetFloor = floor;
    if (Math.abs(this.cabinY - SCHOOL_FLOOR_Y[floor]) < 0.06) {
      this.state = 'opening';
      this.doorHoldTimer = 6.0;
    } else {
      this.state = this.doorOpen > 0.02 ? 'closing' : 'moving';
    }
    this.refreshButtonGlow();
  }

  private refreshButtonGlow(): void {
    for (const fl of [1, 2, 3, 4, 5] as const) {
      const m = this.buttonMats[fl];
      if (fl === this.targetFloor && this.state === 'moving') {
        m.emissive.set('#f59e0b');
        m.emissiveIntensity = 1.1;
      } else if (fl === this.currentFloor) {
        m.emissive.set('#22c55e');
        m.emissiveIntensity = 0.85;
      } else {
        m.emissive.set('#0f172a');
        m.emissiveIntensity = 0.2;
      }
    }
  }

  private updateDoorsVisual(): void {
    const slide = this.doorOpen * 0.86;
    this.cabinDoorL.position.x = -0.48 - slide;
    this.cabinDoorR.position.x = 0.48 + slide;

    for (const fl of [1, 2, 3, 4, 5] as const) {
      const fd = this.floorDoors[fl];
      const here = Math.abs(this.cabinY - SCHOOL_FLOOR_Y[fl]) < 0.14;
      const flSlide = here ? slide : 0;
      fd.left.position.x = this.centerX - 0.48 - flSlide;
      fd.right.position.x = this.centerX + 0.48 + flSlide;
    }
  }

  /**
   * Steps door animation & smooth vertical cabin ride.
   * Safely carries the player vertically while inside the cabin and prevents walking into closed shafts!
   */
  update(
    dt: number,
    playerPos: THREE.Vector3,
    inVehicle: boolean,
    onFloorPass?: (floor: SchoolFloorNumber) => void,
  ): void {
    const inside = !inVehicle && this.isInsideCabin(playerPos);
    const nearOutside = !inVehicle && this.isNearCallButton(playerPos);

    // Auto-open doors smoothly when walking right up to the elevator on its parked floor!
    if (nearOutside && this.state === 'idle_closed') {
      const pFloor = resolveSchoolFloor(playerPos.y);
      if (pFloor === this.currentFloor) {
        this.state = 'opening';
        this.doorHoldTimer = 5.5;
      }
    }

    if (this.state === 'opening') {
      this.doorOpen = Math.min(1, this.doorOpen + dt * 2.2);
      if (this.doorOpen >= 1) {
        this.state = 'open';
        this.doorHoldTimer = 6.0;
      }
    } else if (this.state === 'open') {
      if (inside || nearOutside) {
        this.doorHoldTimer = 4.5;
      } else {
        this.doorHoldTimer -= dt;
        if (this.doorHoldTimer <= 0) {
          this.state = 'closing';
        }
      }
    } else if (this.state === 'closing') {
      this.doorOpen = Math.max(0, this.doorOpen - dt * 2.4);
      if (this.doorOpen <= 0) {
        const targetY = SCHOOL_FLOOR_Y[this.targetFloor];
        if (Math.abs(this.cabinY - targetY) > 0.05) {
          this.state = 'moving';
        } else {
          this.state = 'idle_closed';
        }
        this.refreshButtonGlow();
      }
    } else if (this.state === 'moving') {
      const targetY = SCHOOL_FLOOR_Y[this.targetFloor];
      const dy = targetY - this.cabinY;
      const speed = 2.9;
      const step = Math.sign(dy) * Math.min(Math.abs(dy), speed * dt);
      this.cabinY += step;
      this.cabin.position.y = this.cabinY;

      const passFloor = resolveSchoolFloor(this.cabinY);
      if (passFloor !== this.lastDisplayFloor) {
        this.lastDisplayFloor = passFloor;
        this.currentFloor = passFloor;
        this.insideDisplayMat.map?.dispose();
        this.insideDisplayMat.map = signTexture([`KAT: ${passFloor}`], {
          w: 192,
          h: 72,
          bg: '#090d16',
          fg: '#38bdf8',
          border: '#38bdf8',
        });
        this.insideDisplayMat.needsUpdate = true;
        onFloorPass?.(passFloor);
      }

      if (Math.abs(targetY - this.cabinY) <= 0.02) {
        this.cabinY = targetY;
        this.cabin.position.y = targetY;
        this.currentFloor = this.targetFloor;
        this.state = 'opening';
        this.doorHoldTimer = 6.5;
        this.refreshButtonGlow();
        this.onArrival?.(this.currentFloor);
      }
    }

    this.updateDoorsVisual();

    // Player cabin floor ride & closed-door safety barrier
    if (inside) {
      playerPos.y = this.cabinY;
      if (this.doorOpen < 0.72 || this.state === 'moving' || this.state === 'closing') {
        playerPos.x = THREE.MathUtils.clamp(playerPos.x, this.shaftMinX + 0.34, this.shaftMaxX - 0.34);
        playerPos.z = THREE.MathUtils.clamp(playerPos.z, this.shaftMinZ + 0.36, this.shaftMaxZ - 0.34);
      }
    } else if (!inVehicle) {
      // Prevent walking through closed landing doors into an empty shaft
      const inDoorX = playerPos.x > this.shaftMinX - 0.25 && playerPos.x < this.shaftMaxX + 0.25;
      const pFloor = resolveSchoolFloor(playerPos.y);
      const cabinHereAndOpen = Math.abs(this.cabinY - SCHOOL_FLOOR_Y[pFloor]) < 0.2 && this.doorOpen > 0.65;
      if (inDoorX && !cabinHereAndOpen && playerPos.z > -16.62 && playerPos.z < -15.6) {
        playerPos.z = -16.62;
      }
    }
  }
}
