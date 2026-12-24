import * as THREE from 'three';
import { CharacterModel, type CharacterLook } from './Character';
import { nameTagTexture, signTexture } from '../world/textures';

export type ManifestPhase = 'idle' | 'countdown' | 'live';

interface ManifestMemberSpec {
  id: string;
  name: string;
  accent: string;
  look: CharacterLook;
  offsetX: number;
  offsetZ: number;
}

const STAGE_POS = new THREE.Vector3(-29.5, 0, -2.0);

const MEMBERS: ManifestMemberSpec[] = [
  {
    id: 'manifest_mina',
    name: 'Mina',
    accent: '#f472b6',
    look: {
      skin: '#ecd0b8', hair: '#2a1812', hairStyle: 'wavy_long', top: '#db2777', topStyle: 'jacket',
      shirt: '#ffffff', accent: '#f472b6', bottom: '#1e1b2e', shoes: '#f8fafc', scale: 0.9,
      build: 'slim', expression: 'excited', eyeColor: '#5c3a21', accessory: 'mic',
    },
    offsetX: -2.25, offsetZ: -0.3,
  },
  {
    id: 'manifest_esin',
    name: 'Esin',
    accent: '#a78bfa',
    look: {
      skin: '#e8c1a0', hair: '#1d1816', hairStyle: 'ponytail', top: '#7c3aed', topStyle: 'hoodie',
      accent: '#f5d0fe', bottom: '#1f2937', shoes: '#ffffff', scale: 0.91,
      build: 'athletic', expression: 'cheerful', eyeColor: '#3b281c', accessory: 'mic',
    },
    offsetX: -1.35, offsetZ: 0.22,
  },
  {
    id: 'manifest_lidya',
    name: 'Lidya',
    accent: '#38bdf8',
    look: {
      skin: '#f0d5be', hair: '#c79a52', hairStyle: 'wavy_long', top: '#0284c7', topStyle: 'jacket',
      shirt: '#f8fafc', accent: '#38bdf8', bottom: '#1e293b', shoes: '#ffffff', scale: 0.89,
      build: 'slim', expression: 'cheerful', eyeColor: '#2563eb', accessory: 'mic',
    },
    offsetX: -0.45, offsetZ: -0.22,
  },
  {
    id: 'manifest_hilal',
    name: 'Hilal',
    accent: '#fb923c',
    look: {
      skin: '#e5ba97', hair: '#6b2c1a', hairStyle: 'curly', top: '#ea580c', topStyle: 'sweater',
      accent: '#fb923c', bottom: '#1f2937', shoes: '#f8fafc', scale: 0.9,
      build: 'slim', expression: 'excited', eyeColor: '#4a3222', accessory: 'mic',
    },
    offsetX: 0.45, offsetZ: 0.22,
  },
  {
    id: 'manifest_sueda',
    name: 'Sueda',
    accent: '#34d399',
    look: {
      skin: '#ecd0b8', hair: '#231915', hairStyle: 'long', top: '#059669', topStyle: 'jacket',
      shirt: '#ffffff', accent: '#34d399', bottom: '#1e293b', shoes: '#ffffff', scale: 0.9,
      build: 'slim', expression: 'cheerful', eyeColor: '#166534', accessory: 'mic',
    },
    offsetX: 1.35, offsetZ: -0.22,
  },
  {
    id: 'manifest_zeynep',
    name: 'Zeynep (Manifest)',
    accent: '#facc15',
    look: {
      skin: '#e8c1a0', hair: '#3b2416', hairStyle: 'ponytail', top: '#ca8a04', topStyle: 'hoodie',
      accent: '#fef08a', bottom: '#18181b', shoes: '#ffffff', scale: 0.89,
      build: 'slim', expression: 'cool', eyeColor: '#4a3222', accessory: 'mic',
    },
    offsetX: 2.25, offsetZ: 0.16,
  },
];

interface MemberRuntime {
  spec: ManifestMemberSpec;
  model: CharacterModel;
  tag: THREE.Sprite;
  pos: THREE.Vector3;
}

export interface ManifestConcertCallbacks {
  onCountdownStart?: () => void;
  onConcertStart?: () => void;
  onConcertEnd?: () => void;
  onSongEnded?: () => void;
}

/**
 * Event-Only Manifest Concert System:
 * - Hidden (`visible = false`) during normal gameplay for maximum FPS & realism.
 * - Spawns special concert stage (platform, LED screen, speakers, emissive pink/purple/blue lights —
 *   ZERO heavy PointLights on mobile!) and all 6 Manifest members when the 30s countdown begins.
 * - Plays real `/audio/manifest.mp3` via lazy HTML5 Audio (`preload = 'none'`) with distance & indoor volume.
 * - Hides everything cleanly when the concert/song ends.
 */
export class ManifestGroup {
  readonly root = new THREE.Group();
  readonly center = STAGE_POS.clone();

  private members: MemberRuntime[] = [];
  private lightMats: THREE.MeshStandardMaterial[] = [];
  private phase: ManifestPhase = 'idle';
  private animTime = 0;

  // Lazy HTML5 Audio (preload = 'none' so 0 bytes are downloaded at boot!)
  private audioEl: HTMLAudioElement | null = null;
  private userUnlocked = false;
  private muted = false;
  private playRequested = false;
  private playPending = false;

  constructor(scene: THREE.Scene, private cb: ManifestConcertCallbacks = {}) {
    // Stage materials (shared, mobile-friendly emissive lights, zero PointLights!)
    const stageMat = new THREE.MeshStandardMaterial({ color: '#161624', roughness: 0.48, metalness: 0.35 });
    const trussMat = new THREE.MeshStandardMaterial({ color: '#2b2f3c', roughness: 0.4, metalness: 0.7 });
    const speakerMat = new THREE.MeshStandardMaterial({ color: '#11131a', roughness: 0.72, metalness: 0.2 });
    const coneMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.45 });

    const pinkGlow = new THREE.MeshStandardMaterial({ color: '#ec4899', emissive: '#ec4899', emissiveIntensity: 1.6 });
    const purpleGlow = new THREE.MeshStandardMaterial({ color: '#a855f7', emissive: '#a855f7', emissiveIntensity: 1.6 });
    const blueGlow = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.6 });
    this.lightMats = [pinkGlow, purpleGlow, blueGlow];

    // Raised Concert Platform + Glowing Front Trim
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.3, 3.1), stageMat);
    deck.position.set(STAGE_POS.x, 0.15, STAGE_POS.z);
    deck.receiveShadow = true;
    const frontNeon = new THREE.Mesh(new THREE.BoxGeometry(6.86, 0.07, 0.08), pinkGlow);
    frontNeon.position.set(STAGE_POS.x, 0.29, STAGE_POS.z + 1.56);

    // Truss Frame + Overhead Emissive Stage Light Pods
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.25, 8);
    const poleL = new THREE.Mesh(poleGeo, trussMat);
    poleL.position.set(STAGE_POS.x - 3.15, 1.75, STAGE_POS.z - 1.35);
    const poleR = poleL.clone();
    poleR.position.x = STAGE_POS.x + 3.15;
    const topTruss = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.14, 0.16), trussMat);
    topTruss.position.set(STAGE_POS.x, 3.35, STAGE_POS.z - 1.35);

    const lampGeo = new THREE.BoxGeometry(0.42, 0.14, 0.22);
    for (let i = 0; i < 6; i++) {
      const lamp = new THREE.Mesh(lampGeo, this.lightMats[i % 3]);
      lamp.position.set(STAGE_POS.x - 2.35 + i * 0.94, 3.22, STAGE_POS.z - 1.25);
      this.root.add(lamp);
    }

    // LED Stage Backdrop Screen
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(5.9, 1.55),
      new THREE.MeshStandardMaterial({
        map: signTexture(['MANIFEST', 'HASAN ŞÜKRAN CANLI KONSER ✨'], {
          w: 960, h: 260, bg: '#1a0c2e', fg: '#f472b6', border: '#38bdf8',
        }),
        emissive: '#1e0b36',
        roughness: 0.4,
      }),
    );
    banner.position.set(STAGE_POS.x, 2.15, STAGE_POS.z - 1.3);

    // Stacked Concert Speakers (Hoparlörler) on left & right wings (shared geometries)
    const spkBoxGeo = new THREE.BoxGeometry(0.72, 1.15, 0.62);
    const spkConeGeo = new THREE.CylinderGeometry(0.22, 0.16, 0.06, 12).rotateX(Math.PI / 2);
    for (const sx of [-3.55, 3.55]) {
      const spk = new THREE.Mesh(spkBoxGeo, speakerMat);
      spk.position.set(STAGE_POS.x + sx, 0.72, STAGE_POS.z + 0.55);
      const coneTop = new THREE.Mesh(spkConeGeo, coneMat);
      coneTop.position.set(STAGE_POS.x + sx, 0.98, STAGE_POS.z + 0.87);
      const coneBot = new THREE.Mesh(spkConeGeo, coneMat);
      coneBot.position.set(STAGE_POS.x + sx, 0.48, STAGE_POS.z + 0.87);
      const trimBar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.05, 0.05), sx < 0 ? purpleGlow : blueGlow);
      trimBar.position.set(STAGE_POS.x + sx, 1.31, STAGE_POS.z + 0.85);
      this.root.add(spk, coneTop, coneBot, trimBar);
    }

    this.root.add(deck, frontNeon, poleL, poleR, topTruss, banner);

    // Spawn all 6 Manifest members on stage (hidden until concert event triggers!)
    for (const spec of MEMBERS) {
      const model = new CharacterModel(spec.look);
      const pos = new THREE.Vector3(STAGE_POS.x + spec.offsetX, 0.3, STAGE_POS.z + spec.offsetZ);
      model.root.position.copy(pos);
      model.root.rotation.y = Math.PI;
      model.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = false;
      });
      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nameTagTexture(spec.name, 'Manifest 🎤', spec.accent),
          transparent: true,
          depthTest: false,
        }),
      );
      tag.scale.set(1.5, 0.38, 1);
      tag.position.set(0, 2.02, 0);
      tag.visible = false;
      model.root.add(tag);
      this.root.add(model.root);
      this.members.push({ spec, model, tag, pos });
    }

    // Hidden by default during normal gameplay!
    this.root.visible = false;
    scene.add(this.root);

    // Unlock HTML5 audio playback cleanly after first user gesture (browser autoplay policy)
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.userUnlocked = true;
        if (this.playRequested && this.phase === 'live') {
          this.tryStartAudio(0);
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.audioEl) {
      this.audioEl.muted = muted;
    }
  }

  private ensureAudio(): HTMLAudioElement {
    if (!this.audioEl) {
      const a = new Audio('/audio/manifest.mp3');
      a.preload = 'none';
      a.loop = false;
      a.muted = this.muted;
      a.addEventListener('ended', () => {
        this.stopAudio();
        this.cb.onSongEnded?.();
      });
      this.audioEl = a;
    }
    return this.audioEl;
  }

  private tryStartAudio(elapsedSec: number): void {
    this.playRequested = true;
    if (!this.userUnlocked || this.playPending) return;
    const a = this.ensureAudio();
    a.muted = this.muted;
    if (a.paused) {
      if (elapsedSec > 1 && Number.isFinite(a.duration) && elapsedSec < a.duration - 1) {
        try {
          a.currentTime = elapsedSec;
        } catch {
          // ignore seek errors before metadata loads
        }
      }
      this.playPending = true;
      const p = a.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.playPending = false;
        }).catch(() => {
          this.playPending = false;
          // Autoplay or missing file — keep stage & visual concert running smoothly
        });
      } else {
        this.playPending = false;
      }
    }
  }

  private stopAudio(): void {
    this.playRequested = false;
    this.playPending = false;
    if (this.audioEl) {
      this.audioEl.pause();
      try {
        this.audioEl.currentTime = 0;
      } catch {
        // ignore
      }
    }
  }

  get isActive(): boolean {
    return this.phase !== 'idle';
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    nextPhase: ManifestPhase,
    elapsedSec: number,
    indoors: boolean,
  ): void {
    // Handle phase transitions:
    // - 'countdown' (30s..1s): stage & members stay hidden while banner counts down & crowd gathers in yard!
    // - 'live' (0s): special stage, speakers, emissive lights & all 6 Manifest members appear & song plays!
    if (nextPhase !== this.phase) {
      const prev = this.phase;
      this.phase = nextPhase;
      if (nextPhase === 'countdown') {
        this.stopAudio();
        this.root.visible = false;
        this.cb.onCountdownStart?.();
      } else if (nextPhase === 'live') {
        this.root.visible = true;
        this.tryStartAudio(elapsedSec);
        this.cb.onConcertStart?.();
      } else if (nextPhase === 'idle') {
        this.stopAudio();
        this.root.visible = false;
        if (prev !== 'idle') this.cb.onConcertEnd?.();
      }
    }

    if (this.phase !== 'live') {
      if (this.root.visible) this.root.visible = false;
      return;
    }

    // Distance-based & indoor spatial volume for real `/audio/manifest.mp3`
    const dCenter = Math.hypot(playerPos.x - STAGE_POS.x, playerPos.z - STAGE_POS.z);
    if (this.phase === 'live' && this.audioEl) {
      if (this.audioEl.paused && this.playRequested && this.userUnlocked) {
        this.tryStartAudio(elapsedSec);
      }
      let vol = 0;
      if (indoors) {
        vol = dCenter < 65 ? 0.18 : 0.06;
      } else if (dCenter <= 18) {
        vol = 0.85;
      } else if (dCenter < 80) {
        vol = THREE.MathUtils.lerp(0.85, 0.06, (dCenter - 18) / 62);
      }
      this.audioEl.volume = THREE.MathUtils.clamp(vol, 0, 1);
      this.audioEl.muted = this.muted;
    }

    // Keep Manifest concert stage & performers clearly visible from far away (380u)
    const maxDist = 380;
    this.root.visible = dCenter < maxDist;
    if (!this.root.visible) return;

    this.animTime += dt;
    const live = this.phase === 'live';

    // Animated flashing pink / purple / blue emissive stage lights!
    for (let i = 0; i < this.lightMats.length; i++) {
      const wave = Math.sin(this.animTime * (live ? 8.0 : 2.5) + i * 2.1);
      this.lightMats[i].emissiveIntensity = live ? 0.8 + Math.max(0, wave) * 2.2 : 0.7 + (wave + 1) * 0.4;
    }

    // Synchronized rhythmic dance choreography across all 6 Manifest members (pause anim past 65u for mobile FPS)
    const syncBeat = this.animTime * 6.8;
    const stepShift = Math.sin(syncBeat * 0.5) * 0.24;
    for (let i = 0; i < this.members.length; i++) {
      const m = this.members[i];
      const d = Math.hypot(playerPos.x - m.pos.x, playerPos.z - m.pos.z);
      m.model.root.visible = d < maxDist;
      m.tag.visible = d < 4.5 && Math.abs(playerPos.y - m.pos.y) < 1.8;
      if (!m.model.root.visible || d > 65) continue;

      m.model.root.position.x = STAGE_POS.x + m.spec.offsetX + stepShift;
      m.model.root.position.y = m.pos.y + Math.abs(Math.sin(syncBeat)) * 0.08;
      m.model.root.rotation.y = Math.PI + Math.sin(syncBeat * 0.5) * 0.28;
      m.model.update(dt, 0, { dance: 1.0 });
    }
  }

  getNearestChatNpc(
    playerPos: THREE.Vector3,
    maxDist = 3.6,
  ): { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null {
    if (this.phase !== 'live') return null;
    let best: { id: string; name: string; color: string; dist: number; getPos: () => THREE.Vector3 } | null = null;
    for (const m of this.members) {
      if (Math.abs(playerPos.y - m.pos.y) > 1.6) continue;
      const d = Math.hypot(playerPos.x - m.pos.x, playerPos.z - m.pos.z);
      if (d <= maxDist && (!best || d < best.dist)) {
        best = { id: m.spec.id, name: m.spec.name, color: m.spec.accent, dist: d, getPos: () => m.pos };
      }
    }
    return best;
  }
}
