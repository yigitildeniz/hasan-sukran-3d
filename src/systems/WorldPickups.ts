import * as THREE from 'three';
import { CONFIG } from '../game/config';

export interface GroundPickupDef {
  id: string;
  itemId: string;
  label: string;
  color: string;
  pos: THREE.Vector3;
}

interface PickupRuntime {
  def: GroundPickupDef;
  group: THREE.Group;
  collected: boolean;
  respawnTimer: number;
}

const PICKUP_DEFS: GroundPickupDef[] = [
  { id: 'pk_su_yard', itemId: 'su', label: 'Doğal Kaynak Suyu', color: '#38bdf8', pos: new THREE.Vector3(-4.5, 0, 12.2) },
  { id: 'pk_butter_market', itemId: 'squishy_butter', label: 'Squishy Butter', color: '#fde047', pos: new THREE.Vector3(83.8, 0, 11.4) },
  { id: 'pk_cicek_yard', itemId: 'cicek', label: 'Taze Çiçek Demeti', color: '#f472b6', pos: new THREE.Vector3(-12.2, 0, -32.4) },
  { id: 'pk_kedi_kirtasiye', itemId: 'kedi_mamasi', label: 'Kedi Maması', color: '#fb923c', pos: new THREE.Vector3(89.4, 0, -18.8) },
  { id: 'pk_kalem_kirtasiye', itemId: 'kalem_seti', label: 'Kalem Seti', color: '#3b82f6', pos: new THREE.Vector3(93.8, 0, -24.2) },
  { id: 'pk_cips_market', itemId: 'cips', label: 'Çıtır Cips', color: '#ef4444', pos: new THREE.Vector3(96.0, 0, 10.3) },
  { id: 'pk_cikolata_market', itemId: 'cikolata', label: 'Fıstıklı Çikolata', color: '#a855f7', pos: new THREE.Vector3(95.2, 0, 6.9) },
  { id: 'pk_defter_corr', itemId: 'kareli_defter', label: 'Kareli Defter', color: '#60a5fa', pos: new THREE.Vector3(-16.5, 0.6, -18.5) },
  { id: 'pk_silgi_corr', itemId: 'silgi_cetvel', label: 'Silgi & Cetvel', color: '#34d399', pos: new THREE.Vector3(7.4, 0.6, -18.7) },
];

/**
 * Interactive glowing ground pickups across the school yard, corridor, Kardeş Payı Market & Aktaş Kırtasiye.
 * Uses shared geometry/materials and 25m distance culling for mobile FPS.
 */
export class WorldPickups {
  readonly root = new THREE.Group();
  private items: PickupRuntime[] = [];

  constructor(scene: THREE.Scene) {
    const boxGeo = new THREE.BoxGeometry(0.28, 0.22, 0.22);
    const ringGeo = new THREE.RingGeometry(0.26, 0.36, 16).rotateX(-Math.PI / 2);

    for (const def of PICKUP_DEFS) {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 0.35,
        roughness: 0.4,
      });
      const mesh = new THREE.Mesh(boxGeo, mat);
      mesh.position.y = 0.24;
      const halo = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: def.color, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }),
      );
      halo.position.y = 0.04;
      g.add(mesh, halo);
      g.position.copy(def.pos);
      this.root.add(g);
      this.items.push({ def, group: g, collected: false, respawnTimer: 0 });
    }
    scene.add(this.root);
  }

  getPrompt(playerPos: THREE.Vector3, inVehicle: boolean): string | null {
    if (inVehicle) return null;
    for (const it of this.items) {
      if (it.collected) continue;
      if (Math.abs(playerPos.y - it.def.pos.y) > 1.4) continue;
      if (Math.hypot(playerPos.x - it.def.pos.x, playerPos.z - it.def.pos.z) <= 2.3) {
        return `Yerden Al: ${it.def.label}`;
      }
    }
    return null;
  }

  tryPickup(playerPos: THREE.Vector3, inVehicle: boolean): { itemId: string; label: string } | null {
    if (inVehicle) return null;
    for (const it of this.items) {
      if (it.collected) continue;
      if (Math.abs(playerPos.y - it.def.pos.y) > 1.4) continue;
      if (Math.hypot(playerPos.x - it.def.pos.x, playerPos.z - it.def.pos.z) <= 2.3) {
        it.collected = true;
        it.respawnTimer = 45;
        it.group.visible = false;
        return { itemId: it.def.itemId, label: it.def.label };
      }
    }
    return null;
  }

  update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    // Keep small ground detail items culled at 38–52 units for clean mobile FPS
    const maxDist = CONFIG.graphics.isMobile ? 38 : 52;
    for (const it of this.items) {
      if (it.collected) {
        it.respawnTimer -= dt;
        if (it.respawnTimer <= 0) it.collected = false;
        continue;
      }
      const d = Math.hypot(playerPos.x - it.def.pos.x, playerPos.z - it.def.pos.z);
      it.group.visible = d < maxDist;
      if (!it.group.visible) continue;
      const box = it.group.children[0];
      box.position.y = 0.24 + Math.sin(elapsed * 3.2 + it.def.pos.x) * 0.06;
      box.rotation.y = elapsed * 1.5;
    }
  }
}
