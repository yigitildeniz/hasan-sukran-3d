import { ref, get, set } from 'firebase/database';
import { rtdb } from '../services/firebase';

export interface QuestSaveState {
  activeMissionIndex: number;
  activeStep: number;
  completedCount: number;
  score: number;
  highScore: number;
  detentions: number;
  eylulGreeted: boolean;
  bagItemUsed: boolean;
  memorialVisited: boolean;
  memorialFlowersPlaced: number;
  collectedPages: boolean[];
}

export interface PlayerSaveData {
  version: 2;
  money: number;
  inventory: Record<string, number>;
  stationeryOwned: string[];
  quests: QuestSaveState;
  updatedAt: number;
}

const LOCAL_SAVE_KEY = 'hasan_sukran_save_v2';
const LEGACY_PROGRESS_KEY = 'atakent_okul_hikayesi_progress_v1';
const CLIENT_UID_KEY = 'hasan_sukran_player_uid_v1';
const LEGACY_UID_KEY = 'atakent_client_id';
const LOCKED_NAME_KEY = 'hasan_sukran_locked_name_v1';
const RTDB_DEBOUNCE_MS = 650;

function createDefaultSave(): PlayerSaveData {
  return {
    version: 2,
    money: 150,
    inventory: {},
    stationeryOwned: [],
    quests: {
      activeMissionIndex: 0,
      activeStep: 0,
      completedCount: 0,
      score: 0,
      highScore: 0,
      detentions: 0,
      eylulGreeted: false,
      bagItemUsed: false,
      memorialVisited: false,
      memorialFlowersPlaced: 0,
      collectedPages: [false, false, false],
    },
    updatedAt: 0,
  };
}

function sanitizeInventory(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0;
    if (k && n > 0) out[k] = Math.min(999, n);
  }
  return out;
}

function sanitizeSave(raw: unknown): PlayerSaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<PlayerSaveData>;
  if (obj.version !== 2) return null;

  const def = createDefaultSave();
  const q = (obj.quests ?? {}) as Partial<QuestSaveState>;
  const pages = Array.isArray(q.collectedPages)
    ? [!!q.collectedPages[0], !!q.collectedPages[1], !!q.collectedPages[2]]
    : [false, false, false];

  return {
    version: 2,
    money: typeof obj.money === 'number' && Number.isFinite(obj.money) ? Math.max(0, Math.floor(obj.money)) : def.money,
    inventory: sanitizeInventory(obj.inventory),
    stationeryOwned: Array.isArray(obj.stationeryOwned)
      ? obj.stationeryOwned.filter((x): x is string => typeof x === 'string')
      : [],
    quests: {
      activeMissionIndex:
        typeof q.activeMissionIndex === 'number' && Number.isFinite(q.activeMissionIndex)
          ? Math.max(0, Math.floor(q.activeMissionIndex))
          : 0,
      activeStep:
        typeof q.activeStep === 'number' && Number.isFinite(q.activeStep)
          ? Math.max(0, Math.floor(q.activeStep))
          : 0,
      completedCount:
        typeof q.completedCount === 'number' && Number.isFinite(q.completedCount)
          ? Math.max(0, Math.floor(q.completedCount))
          : 0,
      score: typeof q.score === 'number' && Number.isFinite(q.score) ? Math.max(0, Math.floor(q.score)) : 0,
      highScore:
        typeof q.highScore === 'number' && Number.isFinite(q.highScore) ? Math.max(0, Math.floor(q.highScore)) : 0,
      detentions:
        typeof q.detentions === 'number' && Number.isFinite(q.detentions) ? Math.max(0, Math.floor(q.detentions)) : 0,
      eylulGreeted: !!q.eylulGreeted,
      bagItemUsed: !!q.bagItemUsed,
      memorialVisited: !!q.memorialVisited,
      memorialFlowersPlaced:
        typeof q.memorialFlowersPlaced === 'number' && Number.isFinite(q.memorialFlowersPlaced)
          ? Math.max(0, Math.min(24, Math.floor(q.memorialFlowersPlaced)))
          : 0,
      collectedPages: pages,
    },
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0,
  };
}

/**
 * Centralized Save & State Persistence Manager:
 * - Single source of truth for money, bag inventory, stationery, and quests/missions.
 * - Hydrates synchronously from `localStorage` on frame 0 so default values never flash or overwrite.
 * - Hydrates asynchronously from Firebase Realtime Database (`playerSaves/<uid>`) and reconciles safely
 *   by `updatedAt` without race-condition zero-overwrites.
 * - Persists every mutation immediately to `localStorage` and via a 650ms debounce to Firebase RTDB.
 */
export class SaveManager {
  private state: PlayerSaveData;
  private uid: string;
  private cloudReady = false;
  private mutatedSinceBoot = false;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingCloudWrite = false;
  private listeners = new Set<(data: PlayerSaveData) => void>();

  constructor() {
    this.uid = this.resolveUid();
    this.state = this.loadLocalSync();

    if (typeof window !== 'undefined') {
      const flushNow = () => this.flushCloud();
      window.addEventListener('pagehide', flushNow);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.flushCloud();
      });
    }
  }

  private resolveUid(): string {
    try {
      let id = localStorage.getItem(CLIENT_UID_KEY) || localStorage.getItem(LEGACY_UID_KEY);
      if (!id) {
        const lockedName = localStorage.getItem(LOCKED_NAME_KEY)?.trim();
        const slug = lockedName
          ? lockedName
              .toLocaleLowerCase('tr-TR')
              .replace(/[^a-z0-9ğüşıöç]/g, '_')
              .slice(0, 16)
          : 'player';
        id = `${slug}_${Math.random().toString(36).slice(2, 10)}`;
      }
      localStorage.setItem(CLIENT_UID_KEY, id);
      return id;
    } catch {
      return `guest_${Math.random().toString(36).slice(2, 10)}`;
    }
  }

  private loadLocalSync(): PlayerSaveData {
    try {
      const raw = localStorage.getItem(LOCAL_SAVE_KEY);
      if (raw) {
        const parsed = sanitizeSave(JSON.parse(raw));
        if (parsed) return parsed;
      }
      // Migrate legacy v1 highScore / detentions cleanly without losing defaults
      const legacyRaw = localStorage.getItem(LEGACY_PROGRESS_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as { highScore?: number; detentions?: number };
        const migrated = createDefaultSave();
        migrated.quests.highScore = Math.max(0, Number(legacy.highScore) || 0);
        migrated.quests.detentions = Math.max(0, Number(legacy.detentions) || 0);
        return migrated;
      }
    } catch {
      // ignore storage parse errors
    }
    return createDefaultSave();
  }

  private writeLocalSync(): void {
    try {
      localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore storage quota errors
    }
  }

  get snapshot(): PlayerSaveData {
    return this.state;
  }

  onChange(fn: (data: PlayerSaveData) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this.state);
  }

  /**
   * Loads player state from Firebase Realtime Database (`playerSaves/<uid>`),
   * falling back safely to `localStorage` if offline or slow, and preventing any
   * default-value race condition from overwriting saved cloud data.
   */
  async initFromCloud(): Promise<PlayerSaveData> {
    if (!rtdb) {
      this.cloudReady = true;
      this.emit();
      return this.state;
    }

    try {
      const saveRef = ref(rtdb, `playerSaves/${this.uid}`);
      const snap = await Promise.race([
        get(saveRef),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
      ]);

      if (snap && snap.exists()) {
        const remote = sanitizeSave(snap.val());
        if (remote) {
          if (!this.mutatedSinceBoot && remote.updatedAt >= this.state.updatedAt) {
            this.state = remote;
            this.writeLocalSync();
          } else if (remote.updatedAt > this.state.updatedAt) {
            // Merge conservatively so neither progress nor items are lost
            this.state = {
              ...remote,
              quests: {
                ...remote.quests,
                highScore: Math.max(this.state.quests.highScore, remote.quests.highScore),
                detentions: Math.max(this.state.quests.detentions, remote.quests.detentions),
              },
            };
            this.writeLocalSync();
          } else if (this.state.updatedAt > remote.updatedAt) {
            this.pendingCloudWrite = true;
          }
        }
      } else if (this.state.updatedAt > 0) {
        // Local has existing progress that isn't in RTDB yet -> push once cloudReady is set
        this.pendingCloudWrite = true;
      }
    } catch (err) {
      console.warn('[SaveManager] Firebase RTDB load fallback to localStorage:', err);
    }

    this.cloudReady = true;
    if (this.pendingCloudWrite) {
      this.scheduleCloudWrite();
    }
    this.emit();
    return this.state;
  }

  /** Mutate save state atomically, writing immediately to localStorage and debounced to Firebase RTDB. */
  update(mutator: (draft: PlayerSaveData) => void): void {
    mutator(this.state);
    this.state.quests.highScore = Math.max(this.state.quests.highScore, this.state.quests.score);
    this.state.updatedAt = Date.now();
    this.mutatedSinceBoot = true;
    this.writeLocalSync();
    if (this.cloudReady) {
      this.scheduleCloudWrite();
    } else {
      this.pendingCloudWrite = true;
    }
    this.emit();
  }

  private scheduleCloudWrite(): void {
    this.pendingCloudWrite = true;
    if (this.debounceTimer !== null) return;
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      this.flushCloud();
    }, RTDB_DEBOUNCE_MS);
  }

  flushCloud(): void {
    if (!this.pendingCloudWrite || !this.cloudReady || !rtdb) return;
    if (this.state.updatedAt <= 0) return;
    this.pendingCloudWrite = false;
    const payload: PlayerSaveData = JSON.parse(JSON.stringify(this.state));
    set(ref(rtdb, `playerSaves/${this.uid}`), payload).catch((err) => {
      console.warn('[SaveManager] Firebase RTDB save failed (kept in localStorage):', err);
    });
  }
}
