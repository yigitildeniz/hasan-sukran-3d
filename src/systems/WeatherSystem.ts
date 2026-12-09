import * as THREE from 'three';
import type { Environment } from '../world/Environment';

export type WeatherKind = 'sunny' | 'cloudy' | 'rainy';

export interface WeatherSnapshot {
  kind: WeatherKind;
  label: string;
  icon: string;
}

interface WeatherPreset {
  label: string;
  icon: string;
  sunIntensity: number;
  sunColor: THREE.Color;
  hemiIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  fogColor: THREE.Color;
  fogNear: number;
  fogFar: number;
  turbidity: number;
  rayleigh: number;
  rainOpacity: number;
}

const PRESETS: Record<WeatherKind, WeatherPreset> = {
  sunny: {
    label: 'Güneşli',
    icon: '☀️',
    sunIntensity: 3.1,
    sunColor: new THREE.Color(0xfff1dc),
    hemiIntensity: 0.85,
    hemiSky: new THREE.Color(0xcfe3ff),
    hemiGround: new THREE.Color(0x8a7a62),
    fogColor: new THREE.Color(0xc8dced),
    fogNear: 90,
    fogFar: 420,
    turbidity: 5.5,
    rayleigh: 1.35,
    rainOpacity: 0,
  },
  cloudy: {
    label: 'Bulutlu',
    icon: '☁️',
    sunIntensity: 1.65,
    sunColor: new THREE.Color(0xdce5f0),
    hemiIntensity: 0.92,
    hemiSky: new THREE.Color(0xb6c4d4),
    hemiGround: new THREE.Color(0x736d64),
    fogColor: new THREE.Color(0xa9b7c4),
    fogNear: 68,
    fogFar: 295,
    turbidity: 11.5,
    rayleigh: 0.85,
    rainOpacity: 0,
  },
  rainy: {
    label: 'Yağmurlu',
    icon: '🌧️',
    sunIntensity: 1.15,
    sunColor: new THREE.Color(0xb7c7d9),
    hemiIntensity: 0.82,
    hemiSky: new THREE.Color(0x8c9fb3),
    hemiGround: new THREE.Color(0x5d5c5a),
    fogColor: new THREE.Color(0x8292a3),
    fogNear: 46,
    fogFar: 215,
    turbidity: 17.5,
    rayleigh: 0.55,
    rainOpacity: 0.44,
  },
};

const ORDER: WeatherKind[] = ['sunny', 'cloudy', 'rainy'];
const AUTO_CYCLE_SECONDS = 95;
const RAIN_COUNT = 620;
const RAIN_BOX_XZ = 36;
const RAIN_BOX_Y = 20;

/**
 * Delta-driven dynamic weather system (Sunny / Cloudy / Rainy):
 * - Smoothly interpolates directional sun, hemisphere light, sky turbidity & fog
 * - Renders rain streaks in a single draw call (THREE.LineSegments) wrapped around the player
 * - Automatically hides rain streaks while indoors so rain never falls through ceilings
 */
export class WeatherSystem {
  kind: WeatherKind = 'sunny';
  private autoTimer = 0;

  private rainMesh: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private rainPositions: Float32Array;
  private rainOffsets: Float32Array; // local x, y, z, speed per drop

  constructor(private scene: THREE.Scene, private env: Environment) {
    this.rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
    this.rainOffsets = new Float32Array(RAIN_COUNT * 4);

    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainOffsets[i * 4 + 0] = (Math.random() - 0.5) * RAIN_BOX_XZ;
      this.rainOffsets[i * 4 + 1] = Math.random() * RAIN_BOX_Y;
      this.rainOffsets[i * 4 + 2] = (Math.random() - 0.5) * RAIN_BOX_XZ;
      this.rainOffsets[i * 4 + 3] = 16 + Math.random() * 8;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcfe4ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainMesh = new THREE.LineSegments(geo, this.rainMat);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    scene.add(this.rainMesh);
  }

  setWeather(next: WeatherKind): WeatherSnapshot {
    this.kind = next;
    this.autoTimer = 0;
    return this.snapshot();
  }

  cycleWeather(): WeatherSnapshot {
    const idx = ORDER.indexOf(this.kind);
    this.kind = ORDER[(idx + 1) % ORDER.length];
    this.autoTimer = 0;
    return this.snapshot();
  }

  snapshot(): WeatherSnapshot {
    const p = PRESETS[this.kind];
    return { kind: this.kind, label: p.label, icon: p.icon };
  }

  update(dt: number, playerPos: THREE.Vector3, indoors: boolean): void {
    this.autoTimer += dt;
    if (this.autoTimer >= AUTO_CYCLE_SECONDS) {
      this.autoTimer = 0;
      const idx = ORDER.indexOf(this.kind);
      this.kind = ORDER[(idx + 1) % ORDER.length];
    }

    const target = PRESETS[this.kind];
    const k = 1 - Math.exp(-dt * 1.4);

    // Smoothly blend lighting & sky
    this.env.sun.intensity += (target.sunIntensity - this.env.sun.intensity) * k;
    this.env.sun.color.lerp(target.sunColor, k);
    this.env.hemi.intensity += (target.hemiIntensity - this.env.hemi.intensity) * k;
    this.env.hemi.color.lerp(target.hemiSky, k);
    this.env.hemi.groundColor.lerp(target.hemiGround, k);

    const u = this.env.sky.material.uniforms;
    u['turbidity'].value += (target.turbidity - u['turbidity'].value) * k;
    u['rayleigh'].value += (target.rayleigh - u['rayleigh'].value) * k;

    const fog = this.scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.lerp(target.fogColor, k);
      fog.near += (target.fogNear - fog.near) * k;
      fog.far += (target.fogFar - fog.far) * k;
    }

    // Rain particle volume (single draw call, automatically hidden indoors)
    const desiredOpacity = indoors ? 0 : target.rainOpacity;
    this.rainMat.opacity += (desiredOpacity - this.rainMat.opacity) * (1 - Math.exp(-dt * 4));
    this.rainMesh.visible = this.rainMat.opacity > 0.015;
    if (!this.rainMesh.visible) return;

    const posAttr = this.rainMesh.geometry.attributes.position as THREE.BufferAttribute;
    const px = playerPos.x;
    const py = playerPos.y;
    const pz = playerPos.z;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const oi = i * 4;
      let y = this.rainOffsets[oi + 1] - this.rainOffsets[oi + 3] * dt;
      if (y < 0) y += RAIN_BOX_Y;
      this.rainOffsets[oi + 1] = y;

      const rx = px + this.rainOffsets[oi + 0];
      const ry = py + y;
      const rz = pz + this.rainOffsets[oi + 2];

      const pi = i * 6;
      this.rainPositions[pi + 0] = rx;
      this.rainPositions[pi + 1] = ry;
      this.rainPositions[pi + 2] = rz;
      this.rainPositions[pi + 3] = rx - 0.08;
      this.rainPositions[pi + 4] = ry - 0.58;
      this.rainPositions[pi + 5] = rz - 0.04;
    }
    posAttr.needsUpdate = true;
  }
}
