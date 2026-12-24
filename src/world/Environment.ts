import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { CONFIG, COLORS } from '../game/config';
import { setVehicleNightHeadlights } from '../entities/VehicleModels';

/**
 * Dynamic 24-hour Ankara daylight & night cycle (Sabah, Öğle, İkindi, Akşam, Gece):
 * physically based Sky, directional sun/moon with snapped shadow frustum,
 * smooth hemisphere & fog color transitions, and subtle night stars.
 */
export class Environment {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly sunDir = new THREE.Vector3();
  readonly sky: Sky;

  private readonly scene: THREE.Scene;
  private readonly stars: THREE.Points;
  private readonly fogColor = new THREE.Color(COLORS.fog);
  private readonly sunColor = new THREE.Color(0xfff1dc);
  private readonly hemiSky = new THREE.Color(0xcfe3ff);
  private readonly hemiGround = new THREE.Color(0x8a7a62);

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    scene.fog = new THREE.Fog(COLORS.fog, 140, 580);

    this.sky = new Sky();
    this.sky.scale.setScalar(4500);
    const u = this.sky.material.uniforms;
    u['turbidity'].value = 5.5;
    u['rayleigh'].value = 1.35;
    u['mieCoefficient'].value = 0.004;
    u['mieDirectionalG'].value = 0.82;

    const elevation = THREE.MathUtils.degToRad(40);
    const azimuth = THREE.MathUtils.degToRad(155);
    this.sunDir.setFromSphericalCoords(1, Math.PI / 2 - elevation, azimuth);
    u['sunPosition'].value.copy(this.sunDir);
    scene.add(this.sky);

    // Lightweight night starfield dome (visible only after sunset)
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.18 + Math.random() * 0.82);
      const r = 460;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#e2ecff',
      size: 2.2,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    scene.add(this.stars);

    this.hemi = new THREE.HemisphereLight(0xcfe3ff, 0x8a7a62, CONFIG.graphics.isMobile ? 1.15 : 0.85);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff1dc, 3.1);
    this.sun.castShadow = !CONFIG.graphics.isMobile;
    const s = this.sun.shadow;
    s.mapSize.set(CONFIG.graphics.shadowMapSize, CONFIG.graphics.shadowMapSize);
    const e = CONFIG.graphics.shadowExtent;
    s.camera.left = -e; s.camera.right = e; s.camera.top = e; s.camera.bottom = -e;
    s.camera.near = 1; s.camera.far = 320;
    s.bias = -0.0004;
    s.normalBias = 0.035;
    s.radius = 2.5;
    // Layer 1 holds the first-person body: hidden from the main camera, still casts shadows.
    s.camera.layers.enable(1);
    scene.add(this.sun, this.sun.target);

    // Reflection environment from the sky itself.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const skyCopy = new Sky();
    skyCopy.scale.setScalar(1000);
    const u2 = skyCopy.material.uniforms;
    for (const k of Object.keys(u)) {
      const v = u[k].value;
      u2[k].value = v && typeof v === 'object' && 'clone' in v ? (v as THREE.Vector3).clone() : v;
    }
    envScene.add(skyCopy);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6b6458 }));
    ground.position.y = -5;
    envScene.add(ground);
    const env = pmrem.fromScene(envScene, 0.02).texture;
    scene.environment = env;
    (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.55;
    pmrem.dispose();
  }

  /**
   * Smoothly transition sun arc, sky atmosphere, fog, hemisphere fill, and stars
   * across the 24-hour clock (`minutesOfDay` in 0..1440).
   */
  setTimeOfDay(minutesOfDay: number): void {
    const hour = ((minutesOfDay % 1440) + 1440) % 1440 / 60; // 0..24
    // Sun rises at 06:00, peaks at 13:00 (elevation ~56 deg), sets at 20:00
    const sunT = (hour - 6) / 14; // 0 at 06:00, 0.5 at 13:00, 1 at 20:00
    const rawElevDeg = Math.sin(THREE.MathUtils.clamp(sunT, -0.2, 1.2) * Math.PI) * 56;
    const isNight = hour < 5.7 || hour >= 20.3;

    // Sky sun position (keep slightly above -3 deg at night so Sky shader stays deep twilight blue)
    const skyElevRad = THREE.MathUtils.degToRad(isNight ? -4.5 : Math.max(-2.5, rawElevDeg));
    const azimuthRad = THREE.MathUtils.degToRad(85 + THREE.MathUtils.clamp(sunT, 0, 1) * 185);
    const skySun = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - skyElevRad, azimuthRad);
    const u = this.sky.material.uniforms;
    u['sunPosition'].value.copy(skySun);

    // Directional light stays above horizon (acts as moonlight at night so shadows remain clean)
    const lightElevRad = THREE.MathUtils.degToRad(isNight ? 34 : Math.max(8, rawElevDeg));
    const lightAzRad = isNight ? THREE.MathUtils.degToRad(220) : azimuthRad;
    this.sunDir.setFromSphericalCoords(1, Math.PI / 2 - lightElevRad, lightAzRad);

    // Daylight factor (0 = full night, 1 = full day) & golden-hour factor (sunrise/sunset)
    const dayFactor = THREE.MathUtils.smoothstep(rawElevDeg, -3, 18);
    const golden = Math.exp(-Math.pow((rawElevDeg - 5) / 10, 2)) * (1 - (isNight ? 1 : 0));

    // Turbidity & Rayleigh for warm Ankara sunrise/sunset
    u['turbidity'].value = THREE.MathUtils.lerp(2.2, 5.8, dayFactor) + golden * 4.5;
    u['rayleigh'].value = THREE.MathUtils.lerp(0.6, 1.4, dayFactor) + golden * 1.4;

    // Sun / moon light color & intensity
    this.sunColor.setRGB(
      THREE.MathUtils.lerp(0.45, 1.0, dayFactor),
      THREE.MathUtils.lerp(0.56, 0.94 - golden * 0.24, dayFactor),
      THREE.MathUtils.lerp(0.85, 0.86 - golden * 0.44, dayFactor),
    );
    this.sun.color.copy(this.sunColor);
    this.sun.intensity = THREE.MathUtils.lerp(0.68, 3.05, dayFactor) - golden * 0.35;

    // Hemisphere ambient fill
    this.hemiSky.setRGB(
      THREE.MathUtils.lerp(0.11, 0.81, dayFactor) + golden * 0.14,
      THREE.MathUtils.lerp(0.16, 0.89 - golden * 0.18, dayFactor),
      THREE.MathUtils.lerp(0.32, 1.0 - golden * 0.32, dayFactor),
    );
    this.hemiGround.setRGB(
      THREE.MathUtils.lerp(0.08, 0.54, dayFactor),
      THREE.MathUtils.lerp(0.09, 0.48, dayFactor),
      THREE.MathUtils.lerp(0.14, 0.38, dayFactor),
    );
    this.hemi.color.copy(this.hemiSky);
    this.hemi.groundColor.copy(this.hemiGround);
    this.hemi.intensity = CONFIG.graphics.isMobile
      ? THREE.MathUtils.lerp(0.74, 1.18, dayFactor)
      : THREE.MathUtils.lerp(0.42, 0.88, dayFactor);

    // Fog color
    if (this.scene.fog instanceof THREE.Fog) {
      this.fogColor.setRGB(
        THREE.MathUtils.lerp(0.05, 0.78, dayFactor) + golden * 0.15,
        THREE.MathUtils.lerp(0.07, 0.85 - golden * 0.18, dayFactor),
        THREE.MathUtils.lerp(0.15, 0.93 - golden * 0.3, dayFactor),
      );
      this.scene.fog.color.copy(this.fogColor);
    }

    // Environment reflection intensity & night stars
    (this.scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity =
      THREE.MathUtils.lerp(0.18, 0.56, dayFactor);
    const starMat = this.stars.material as THREE.PointsMaterial;
    starMat.opacity = THREE.MathUtils.clamp((1 - dayFactor) * 0.9, 0, 0.9);
    this.stars.visible = starMat.opacity > 0.04;
    setVehicleNightHeadlights(1 - dayFactor);
  }

  /** Keep the shadow frustum centred on the player, snapped to texels to avoid shimmering. */
  update(focus: THREE.Vector3): void {
    const texel = (CONFIG.graphics.shadowExtent * 2) / CONFIG.graphics.shadowMapSize;
    const fx = Math.round(focus.x / texel) * texel;
    const fz = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx + this.sunDir.x * 150, this.sunDir.y * 150, fz + this.sunDir.z * 150);
    this.sky.position.set(focus.x, 0, focus.z);
    this.stars.position.set(focus.x, 0, focus.z);
  }
}
