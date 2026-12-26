import * as THREE from 'three';
import { resolveSchoolFloor, SCHOOL_FLOOR_Y, type SchoolFloorNumber } from './ClassroomTemplate';
import { signTexture } from './textures';
import { boxMM, type WorldContext } from './types';

export type ElevatorState = 'idle_closed' | 'opening' | 'open' | 'closing' | 'moving';

export const FLOOR_LABELS: Record<SchoolFloorNumber, string> = {
  0: '0. Kat (Zemin • Kantin, 6/G, 7/F, 8/A, 8/N)',
  1: '1. Kat (6. Sınıflar)',
  2: '2. Kat (7. Sınıflar)',
  3: '3. Kat (8. Sınıflar)',
};

const ALL_FLOORS: readonly SchoolFloorNumber[] = [0, 1, 2, 3];

/**
 * Real walk-in 4-level (0, 1, 2, 3) 3D school elevator with panoramic glass shaft,
 * animated sliding double doors, and crosshair-clickable physical 3D floor buttons inside the cabin!
 * No popup modal needed — simply aim your center crosshair at 0 / 1 / 2 / 3 and Left-Click (or press E)!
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

  currentFloor: SchoolFloorNumber = 0;
  targetFloor: SchoolFloorNumber = 0;
  cabinY: number = SCHOOL_FLOOR_Y[0];
  state: ElevatorState = 'idle_closed';

  private doorOpen = 0;
  private doorHoldTimer = 0;
  private cabinDoorL: THREE.Mesh;
  private cabinDoorR: THREE.Mesh;
  private floorDoors: Record<SchoolFloorNumber, { left: THREE.Mesh; right: THREE.Mesh }> = {} as Record<
    SchoolFloorNumber,
    { left: THREE.Mesh; right: THREE.Mesh }
  >;
  private buttonMeshes: THREE.Mesh[] = [];
  private buttonMats: Record<SchoolFloorNumber, THREE.MeshStandardMaterial> = {} as Record<
    SchoolFloorNumber,
    THREE.MeshStandardMaterial
  >;
  private buttonBaseX = 0.855;
  private aimedFloor: SchoolFloorNumber | null = null;
  private pressedFloor: SchoolFloorNumber | null = null;
  private pressTimer = 0;
  private insideDisplayMat: THREE.MeshStandardMaterial;
  private lastDisplayFloor: SchoolFloorNumber = 0;
  private raycaster = new THREE.Raycaster();
  private screenCenter = new THREE.Vector2(0, 0);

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

    // 1) Exterior-backed 4-level Panoramic Elevator Shaft (y: 0..14.3)
    const shaftTop = 14.3;
    boxMM(ctx, 11.35, 11.6, 0, shaftTop, -16.0, -13.6, frameMat, { cast: false, parent: this.root });
    boxMM(ctx, 13.6, 13.85, 0, shaftTop, -16.0, -13.6, frameMat, { cast: false, parent: this.root });
    boxMM(ctx, 11.58, 13.62, 0, 0.65, -13.85, -13.6, frameMat, { cast: false, parent: this.root });
    boxMM(ctx, 11.58, 13.62, shaftTop - 0.45, shaftTop + 0.1, -16.0, -13.6, frameMat, { cast: false, parent: this.root });
    const shaftGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.02, shaftTop - 1.0), glassMat);
    shaftGlass.position.set(this.centerX, shaftTop * 0.5, -13.72);
    this.root.add(shaftGlass);
    ctx.collision.addBox(11.35, 13.85, 0, shaftTop + 0.2, -13.86, -13.55);

    // 2) Landing Frames, Sliding Doors & Floor Signs on Floors 0, 1, 2, 3
    const doorGeo = new THREE.BoxGeometry(0.94, 2.38, 0.06);
    const callBtnMat = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 1.5 });

    for (const fl of ALL_FLOORS) {
      const fy = SCHOOL_FLOOR_Y[fl];
      boxMM(ctx, 11.52, 11.66, fy, fy + 2.52, -16.36, -16.14, frameMat, { collide: false, cast: false, parent: this.root });
      boxMM(ctx, 13.54, 13.68, fy, fy + 2.52, -16.36, -16.14, frameMat, { collide: false, cast: false, parent: this.root });
      boxMM(ctx, 11.52, 13.68, fy + 2.42, fy + 2.56, -16.36, -16.14, frameMat, { collide: false, cast: false, parent: this.root });

      const dL = new THREE.Mesh(doorGeo, doorMat);
      dL.position.set(this.centerX - 0.48, fy + 1.2, -16.24);
      const dR = new THREE.Mesh(doorGeo, doorMat);
      dR.position.set(this.centerX + 0.48, fy + 1.2, -16.24);
      this.root.add(dL, dR);
      this.floorDoors[fl] = { left: dL, right: dR };

      const ledLabel =
        fl === 0 ? 'ASANSÖR • 0. KAT (ZEMİN)' : `ASANSÖR • ${fl}. KAT (${fl + 5}. SINIFLAR)`;
      const led = new THREE.Mesh(
        new THREE.PlaneGeometry(2.15, 0.36),
        new THREE.MeshStandardMaterial({
          map: signTexture([ledLabel], {
            w: 540,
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

      boxMM(ctx, 13.72, 13.9, fy + 1.05, fy + 1.48, -16.36, -16.26, frameMat, { collide: false, cast: false, parent: this.root });
      const cBtn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), callBtnMat);
      cBtn.position.set(13.81, fy + 1.26, -16.37);
      this.root.add(cBtn);
    }

    // 3) Moving 3D Elevator Cabin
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

    this.cabinDoorL = new THREE.Mesh(doorGeo, doorMat);
    this.cabinDoorL.position.set(-0.48, 1.2, -1.06);
    this.cabinDoorR = new THREE.Mesh(doorGeo, doorMat);
    this.cabinDoorR.position.set(0.48, 1.2, -1.06);
    this.cabin.add(this.cabinDoorL, this.cabinDoorR);

    // 4) Large, Easy-to-Aim 3D Clickable Button Panel (Right Cabin Wall: 0, 1, 2, 3!)
    const panelBack = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.18, 0.62), frameMat);
    panelBack.position.set(0.895, 1.42, -0.32);
    this.cabin.add(panelBack);

    const btnGeo = new THREE.BoxGeometry(0.05, 0.19, 0.5);
    const btnLabels: Record<SchoolFloorNumber, [string, string]> = {
      0: ['0. KAT', 'ZEMİN • KANTİN'],
      1: ['1. KAT', '6. SINIFLAR'],
      2: ['2. KAT', '7. SINIFLAR'],
      3: ['3. KAT', '8. SINIFLAR'],
    };

    for (const fl of ALL_FLOORS) {
      const bm = new THREE.MeshStandardMaterial({
        map: signTexture(btnLabels[fl], { w: 280, h: 112, bg: '#1e293b', fg: '#f8fafc', border: '#38bdf8' }),
        emissive: fl === 0 ? '#22c55e' : '#0f172a',
        emissiveIntensity: fl === 0 ? 0.65 : 0.15,
      });
      this.buttonMats[fl] = bm;
      const bMesh = new THREE.Mesh(btnGeo, bm);
      bMesh.position.set(this.buttonBaseX, 0.98 + fl * 0.23, -0.32);
      bMesh.userData.elevatorFloor = fl;
      this.cabin.add(bMesh);
      this.buttonMeshes.push(bMesh);
    }

    // Inside digital floor display above buttons
    this.insideDisplayMat = new THREE.MeshStandardMaterial({
      map: signTexture(['KAT: 0 (ZEMİN)'], { w: 256, h: 72, bg: '#090d16', fg: '#38bdf8', border: '#38bdf8' }),
    });
    const insideDisp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.15), this.insideDisplayMat);
    insideDisp.position.set(0.865, 1.92, -0.32);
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

  /**
   * Raycast from the center crosshair (`(0, 0)`) to detect which physical 3D elevator button
   * the player is looking at inside the cabin! Highlights the aimed button cleanly.
   */
  raycastAimedButton(camera: THREE.Camera, playerPos: THREE.Vector3): { floor: SchoolFloorNumber; label: string } | null {
    if (!this.isInsideCabin(playerPos)) {
      if (this.aimedFloor !== null) {
        this.aimedFloor = null;
        this.refreshButtonGlow();
      }
      return null;
    }
    this.raycaster.setFromCamera(this.screenCenter, camera);
    this.raycaster.far = 2.6;
    const hits = this.raycaster.intersectObjects(this.buttonMeshes, false);
    const nextFloor: SchoolFloorNumber | null =
      hits.length > 0 ? (hits[0].object.userData.elevatorFloor as SchoolFloorNumber) : null;

    if (nextFloor !== this.aimedFloor) {
      this.aimedFloor = nextFloor;
      this.refreshButtonGlow();
    }
    return nextFloor !== null ? { floor: nextFloor, label: FLOOR_LABELS[nextFloor] } : null;
  }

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

  selectFloor(floor: SchoolFloorNumber): void {
    this.targetFloor = floor;
    this.pressedFloor = floor;
    this.pressTimer = 0.22;
    if (Math.abs(this.cabinY - SCHOOL_FLOOR_Y[floor]) < 0.06) {
      this.state = 'opening';
      this.doorHoldTimer = 6.0;
    } else {
      this.state = this.doorOpen > 0.02 ? 'closing' : 'moving';
    }
    this.refreshButtonGlow();
  }

  private refreshButtonGlow(): void {
    for (const fl of ALL_FLOORS) {
      const m = this.buttonMats[fl];
      if (fl === this.aimedFloor) {
        m.emissive.set('#38bdf8');
        m.emissiveIntensity = 1.25;
      } else if (fl === this.targetFloor && this.state === 'moving') {
        m.emissive.set('#f59e0b');
        m.emissiveIntensity = 1.05;
      } else if (fl === this.currentFloor) {
        m.emissive.set('#22c55e');
        m.emissiveIntensity = 0.7;
      } else {
        m.emissive.set('#0f172a');
        m.emissiveIntensity = 0.15;
      }
    }
  }

  private updateDoorsVisual(): void {
    const slide = this.doorOpen * 0.86;
    this.cabinDoorL.position.x = -0.48 - slide;
    this.cabinDoorR.position.x = 0.48 + slide;

    for (const fl of ALL_FLOORS) {
      const fd = this.floorDoors[fl];
      const here = Math.abs(this.cabinY - SCHOOL_FLOOR_Y[fl]) < 0.14;
      const flSlide = here ? slide : 0;
      fd.left.position.x = this.centerX - 0.48 - flSlide;
      fd.right.position.x = this.centerX + 0.48 + flSlide;
    }
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    inVehicle: boolean,
    onFloorPass?: (floor: SchoolFloorNumber) => void,
  ): void {
    // Animate physical 3D button press inward
    if (this.pressTimer > 0) {
      this.pressTimer = Math.max(0, this.pressTimer - dt);
      for (const bm of this.buttonMeshes) {
        const isPressed = this.pressTimer > 0 && bm.userData.elevatorFloor === this.pressedFloor;
        bm.position.x = isPressed ? this.buttonBaseX + 0.022 : this.buttonBaseX;
      }
    }

    const inside = !inVehicle && this.isInsideCabin(playerPos);
    const nearOutside = !inVehicle && this.isNearCallButton(playerPos);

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
        this.insideDisplayMat.map = signTexture(
          [passFloor === 0 ? 'KAT: 0 (ZEMİN)' : `KAT: ${passFloor}`],
          { w: 256, h: 72, bg: '#090d16', fg: '#38bdf8', border: '#38bdf8' },
        );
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

    if (inside) {
      playerPos.y = this.cabinY;
      if (this.doorOpen < 0.72 || this.state === 'moving' || this.state === 'closing') {
        playerPos.x = THREE.MathUtils.clamp(playerPos.x, this.shaftMinX + 0.34, this.shaftMaxX - 0.34);
        playerPos.z = THREE.MathUtils.clamp(playerPos.z, this.shaftMinZ + 0.36, this.shaftMaxZ - 0.34);
      }
    } else if (!inVehicle) {
      const inDoorX = playerPos.x > this.shaftMinX - 0.25 && playerPos.x < this.shaftMaxX + 0.25;
      const pFloor = resolveSchoolFloor(playerPos.y);
      const cabinHereAndOpen = Math.abs(this.cabinY - SCHOOL_FLOOR_Y[pFloor]) < 0.2 && this.doorOpen > 0.65;
      if (inDoorX && !cabinHereAndOpen && playerPos.z > -16.62 && playerPos.z < -15.6) {
        playerPos.z = -16.62;
      }
    }
  }
}
