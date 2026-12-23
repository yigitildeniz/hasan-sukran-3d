import * as THREE from 'three';
import {
  ref,
  set,
  remove,
  onDisconnect,
  onChildAdded,
  onChildChanged,
  onChildRemoved,
  onValue,
  type DatabaseReference,
  type Unsubscribe,
} from 'firebase/database';
import { rtdb } from '../services/firebase';
import { CharacterModel, type CharacterLook } from '../entities/Character';
import { nameTagTexture, roundRect } from '../world/textures';

const NAME_STORAGE_KEY = 'hasan_sukran_mp_name_v1';
const PLAYERS_PATH = 'rooms/main/players';
const STALE_MS = 40_000;
const SYNC_INTERVAL = 0.085; // ~12 Hz position sync
const HEARTBEAT_INTERVAL = 8.0;

const PLAYER_COLORS = [
  '#38bdf8',
  '#34d399',
  '#f472b6',
  '#fbbf24',
  '#a78bfa',
  '#fb923c',
  '#22d3ee',
  '#f87171',
];

export interface RemotePlayerPayload {
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  crouch: boolean;
  color: string;
  chat?: string;
  chatAt?: number;
  ts: number;
}

export interface ChatMessageEvent {
  senderId: string;
  name: string;
  color: string;
  text: string;
  at: number;
  isSelf?: boolean;
}

interface RemotePlayerEntry {
  id: string;
  name: string;
  color: string;
  model: CharacterModel;
  tag: THREE.Sprite;
  chatBubble: THREE.Sprite;
  pos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  speed: number;
  crouch: boolean;
  lastChatAt: number;
  chatTimer: number;
  lastSeenMs: number;
}

export interface MultiplayerCallbacks {
  onChatMessage?: (msg: ChatMessageEvent) => void;
  onOnlineCountChange?: (count: number) => void;
}

function makeRemoteLook(color: string): CharacterLook {
  return {
    skin: '#e7bd9c',
    hair: '#241c17',
    hairStyle: 'short',
    top: color,
    topStyle: 'hoodie',
    accent: '#ffffff',
    bottom: '#253041',
    shoes: '#f3f4f6',
    scale: 0.94,
  };
}

function chatBubbleTexture(sender: string, text: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 176;
  const ctx = c.getContext('2d')!;

  // Speech bubble body
  ctx.fillStyle = 'rgba(13, 18, 28, 0.92)';
  roundRect(ctx, 10, 8, 620, 142, 24);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Small speech tail pointing down
  ctx.beginPath();
  ctx.moveTo(302, 150);
  ctx.lineTo(320, 170);
  ctx.lineTo(338, 150);
  ctx.closePath();
  ctx.fillStyle = 'rgba(13, 18, 28, 0.92)';
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.font = 'bold 26px Segoe UI, Arial, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(sender, 28, 20);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '28px Segoe UI, Arial, sans-serif';
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > 580 && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  lines.slice(0, 2).forEach((l, i) => ctx.fillText(l, 28, 56 + i * 38));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Real-time multiplayer sync over Firebase Realtime Database:
 * - Syncs player position (x, y, z), facing yaw, movement state, name, and chat bubbles.
 * - Renders remote players with floating 3D name tags and auto-expiring 3D chat bubbles.
 * - Automatically removes disconnected players via Firebase `onDisconnect().remove()`.
 */
export class MultiplayerSystem {
  readonly selfId: string;
  readonly selfColor: string;
  readonly connectedRefAvailable: boolean;

  private readonly root = new THREE.Group();
  private readonly remotes = new Map<string, RemotePlayerEntry>();
  private readonly unsubs: Unsubscribe[] = [];
  private readonly myRef: DatabaseReference | null = null;
  private readonly callbacks: MultiplayerCallbacks;

  private playerName: string;
  private lastChat = '';
  private lastChatAt = 0;

  private syncAccum = 0;
  private heartbeatAccum = 0;
  private lastSentX = NaN;
  private lastSentY = NaN;
  private lastSentZ = NaN;
  private lastSentYaw = NaN;
  private lastSentCrouch = false;
  private lastSentSpeed = 0;
  private dirty = true;
  private isOnline = false;

  constructor(scene: THREE.Scene, callbacks: MultiplayerCallbacks = {}) {
    this.callbacks = callbacks;
    scene.add(this.root);

    this.selfId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    this.selfColor = PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)];
    this.playerName = this.loadInitialName();
    this.connectedRefAvailable = !!rtdb;

    if (!rtdb) {
      this.emitOnlineCount();
      return;
    }

    const playersRef = ref(rtdb, PLAYERS_PATH);
    this.myRef = ref(rtdb, `${PLAYERS_PATH}/${this.selfId}`);

    // Register onDisconnect cleanup whenever Firebase connects/reconnects
    const connRef = ref(rtdb, '.info/connected');
    this.unsubs.push(
      onValue(connRef, (snap) => {
        const connected = !!snap.val();
        this.isOnline = connected;
        if (connected && this.myRef) {
          onDisconnect(this.myRef).remove().catch(() => {});
          this.dirty = true;
        }
        this.emitOnlineCount();
      }),
    );

    // Subscribe to remote players
    this.unsubs.push(
      onChildAdded(playersRef, (snap) => {
        if (!snap.key || snap.key === this.selfId) return;
        const val = snap.val() as Partial<RemotePlayerPayload> | null;
        if (val) this.upsertRemote(snap.key, val);
      }),
    );

    this.unsubs.push(
      onChildChanged(playersRef, (snap) => {
        if (!snap.key || snap.key === this.selfId) return;
        const val = snap.val() as Partial<RemotePlayerPayload> | null;
        if (val) this.upsertRemote(snap.key, val);
      }),
    );

    this.unsubs.push(
      onChildRemoved(playersRef, (snap) => {
        if (!snap.key || snap.key === this.selfId) return;
        this.removeRemote(snap.key);
      }),
    );

    window.addEventListener('beforeunload', this.handleUnload);
  }

  private handleUnload = (): void => {
    if (this.myRef) {
      remove(this.myRef).catch(() => {});
    }
  };

  private loadInitialName(): string {
    try {
      const saved = localStorage.getItem(NAME_STORAGE_KEY)?.trim();
      if (saved && saved.length >= 2) return saved.slice(0, 18);
    } catch {
      // ignore storage errors
    }
    const num = 100 + Math.floor(Math.random() * 900);
    return `Öğrenci-${num}`;
  }

  getPlayerName(): string {
    return this.playerName;
  }

  setPlayerName(raw: string): string {
    const clean = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
    if (!clean) return this.playerName;
    this.playerName = clean;
    try {
      localStorage.setItem(NAME_STORAGE_KEY, clean);
    } catch {
      // ignore
    }
    this.dirty = true;
    return this.playerName;
  }

  getOnlineCount(): number {
    return this.remotes.size + (this.isOnline || this.connectedRefAvailable ? 1 : 0);
  }

  sendChat(rawText: string): boolean {
    const text = rawText.trim().slice(0, 96);
    if (!text) return false;
    this.lastChat = text;
    this.lastChatAt = Date.now();
    this.dirty = true;
    this.callbacks.onChatMessage?.({
      senderId: this.selfId,
      name: this.playerName,
      color: this.selfColor,
      text,
      at: this.lastChatAt,
      isSelf: true,
    });
    return true;
  }

  private emitOnlineCount(): void {
    this.callbacks.onOnlineCountChange?.(this.getOnlineCount());
  }

  private upsertRemote(id: string, raw: Partial<RemotePlayerPayload>): void {
    const now = Date.now();
    const ts = typeof raw.ts === 'number' ? raw.ts : now;
    if (now - ts > STALE_MS) {
      this.removeRemote(id);
      return;
    }

    const name = (typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Öğrenci').slice(0, 18);
    const color = typeof raw.color === 'string' && raw.color.startsWith('#') ? raw.color : PLAYER_COLORS[0];
    const x = typeof raw.x === 'number' && Number.isFinite(raw.x) ? raw.x : 0;
    const y = typeof raw.y === 'number' && Number.isFinite(raw.y) ? raw.y : 0;
    const z = typeof raw.z === 'number' && Number.isFinite(raw.z) ? raw.z : 0;
    const yaw = typeof raw.yaw === 'number' && Number.isFinite(raw.yaw) ? raw.yaw : 0;
    const speed = typeof raw.speed === 'number' && Number.isFinite(raw.speed) ? raw.speed : 0;
    const crouch = !!raw.crouch;

    let entry = this.remotes.get(id);
    if (!entry) {
      const model = new CharacterModel(makeRemoteLook(color));
      model.root.position.set(x, y, z);
      model.root.rotation.y = yaw;
      model.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = false;
      });
      this.root.add(model.root);

      const tag = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nameTagTexture(name, 'Çevrimiçi', color),
          transparent: true,
          depthTest: false,
        }),
      );
      tag.scale.set(1.62, 0.44, 1);
      tag.position.set(0, 2.02, 0);
      tag.renderOrder = 14;
      model.root.add(tag);

      const chatBubble = new THREE.Sprite(
        new THREE.SpriteMaterial({ transparent: true, depthTest: false }),
      );
      chatBubble.scale.set(2.85, 0.78, 1);
      chatBubble.position.set(0, 2.66, 0);
      chatBubble.visible = false;
      chatBubble.renderOrder = 22;
      model.root.add(chatBubble);

      entry = {
        id,
        name,
        color,
        model,
        tag,
        chatBubble,
        pos: new THREE.Vector3(x, y, z),
        targetPos: new THREE.Vector3(x, y, z),
        yaw,
        targetYaw: yaw,
        speed,
        crouch,
        lastChatAt: typeof raw.chatAt === 'number' ? raw.chatAt : 0,
        chatTimer: 0,
        lastSeenMs: now,
      };
      this.remotes.set(id, entry);
      this.emitOnlineCount();

      // If player joined with a very fresh chat message (< 6s old), show bubble
      if (raw.chat && raw.chatAt && now - raw.chatAt < 6000) {
        this.applyRemoteChat(entry, raw.chat, raw.chatAt);
      }
    } else {
      if (entry.name !== name) {
        entry.name = name;
        const mat = entry.tag.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.map = nameTagTexture(name, 'Çevrimiçi', entry.color);
        mat.needsUpdate = true;
      }
      entry.targetPos.set(x, y, z);
      entry.targetYaw = yaw;
      entry.speed = speed;
      entry.crouch = crouch;
      entry.lastSeenMs = now;

      if (raw.chat && typeof raw.chatAt === 'number' && raw.chatAt > entry.lastChatAt) {
        this.applyRemoteChat(entry, raw.chat, raw.chatAt);
      }
    }
  }

  private applyRemoteChat(entry: RemotePlayerEntry, text: string, chatAt: number): void {
    const clean = text.trim().slice(0, 96);
    if (!clean) return;
    entry.lastChatAt = chatAt;
    entry.chatTimer = 7.0;
    const mat = entry.chatBubble.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = chatBubbleTexture(entry.name, clean, entry.color);
    mat.needsUpdate = true;
    entry.chatBubble.visible = true;

    this.callbacks.onChatMessage?.({
      senderId: entry.id,
      name: entry.name,
      color: entry.color,
      text: clean,
      at: chatAt,
      isSelf: false,
    });
  }

  private removeRemote(id: string): void {
    const entry = this.remotes.get(id);
    if (!entry) return;
    this.root.remove(entry.model.root);
    const tagMat = entry.tag.material as THREE.SpriteMaterial;
    tagMat.map?.dispose();
    tagMat.dispose();
    const chatMat = entry.chatBubble.material as THREE.SpriteMaterial;
    chatMat.map?.dispose();
    chatMat.dispose();
    this.remotes.delete(id);
    this.emitOnlineCount();
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    playerVel: THREE.Vector3,
    crouching: boolean,
  ): void {
    // 1. Throttled write of local player state to Firebase RTDB
    if (this.myRef) {
      this.syncAccum += dt;
      this.heartbeatAccum += dt;
      const spd = Math.hypot(playerVel.x, playerVel.z);
      const moved =
        Number.isNaN(this.lastSentX) ||
        Math.abs(playerPos.x - this.lastSentX) > 0.04 ||
        Math.abs(playerPos.y - this.lastSentY) > 0.04 ||
        Math.abs(playerPos.z - this.lastSentZ) > 0.04 ||
        Math.abs(playerYaw - this.lastSentYaw) > 0.035 ||
        crouching !== this.lastSentCrouch ||
        Math.abs(spd - this.lastSentSpeed) > 0.4;

      if (this.dirty || (moved && this.syncAccum >= SYNC_INTERVAL) || this.heartbeatAccum >= HEARTBEAT_INTERVAL) {
        this.syncAccum = 0;
        this.heartbeatAccum = 0;
        this.dirty = false;
        this.lastSentX = playerPos.x;
        this.lastSentY = playerPos.y;
        this.lastSentZ = playerPos.z;
        this.lastSentYaw = playerYaw;
        this.lastSentCrouch = crouching;
        this.lastSentSpeed = spd;

        const payload: RemotePlayerPayload = {
          name: this.playerName,
          x: Math.round(playerPos.x * 100) / 100,
          y: Math.round(playerPos.y * 100) / 100,
          z: Math.round(playerPos.z * 100) / 100,
          yaw: Math.round(playerYaw * 1000) / 1000,
          speed: Math.round(spd * 10) / 10,
          crouch: crouching,
          color: this.selfColor,
          ts: Date.now(),
        };
        if (this.lastChat) {
          payload.chat = this.lastChat;
          payload.chatAt = this.lastChatAt;
        }
        set(this.myRef, payload).catch(() => {});
      }
    }

    // 2. Smoothly interpolate & animate all remote players
    const now = Date.now();
    const posLerp = Math.min(1, dt * 12);
    const yawLerp = Math.min(1, dt * 14);
    for (const [id, r] of this.remotes) {
      if (now - r.lastSeenMs > STALE_MS) {
        this.removeRemote(id);
        continue;
      }

      // Snap if teleported far away, otherwise smooth lerp
      if (r.pos.distanceToSquared(r.targetPos) > 100) {
        r.pos.copy(r.targetPos);
      } else {
        r.pos.lerp(r.targetPos, posLerp);
      }
      r.yaw = lerpAngle(r.yaw, r.targetYaw, yawLerp);

      r.model.root.position.copy(r.pos);
      r.model.root.rotation.y = r.yaw;

      const dist = Math.hypot(playerPos.x - r.pos.x, playerPos.z - r.pos.z);
      r.model.root.visible = dist < 140;
      r.tag.visible = dist < 85;

      if (r.model.root.visible) {
        r.model.update(dt, r.speed, { crouch: r.crouch });
      }

      if (r.chatTimer > 0) {
        r.chatTimer -= dt;
        if (r.chatTimer <= 0) {
          r.chatBubble.visible = false;
        }
      }
    }
  }

  /** Returns live active remote player positions from the already-synced Firebase map (zero extra RTDB reads). */
  getRemotePlayers(): { id: string; name: string; color: string; pos: THREE.Vector3 }[] {
    const list: { id: string; name: string; color: string; pos: THREE.Vector3 }[] = [];
    for (const r of this.remotes.values()) {
      list.push({ id: r.id, name: r.name, color: r.color, pos: r.pos });
    }
    return list;
  }

  dispose(): void {
    window.removeEventListener('beforeunload', this.handleUnload);
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    if (this.myRef) {
      remove(this.myRef).catch(() => {});
    }
    for (const id of [...this.remotes.keys()]) {
      this.removeRemote(id);
    }
  }
}
