import {
  ref,
  onValue,
  set,
  update,
  type DatabaseReference,
  type Unsubscribe,
} from 'firebase/database';
import { rtdb } from '../services/firebase';
import type { WeatherKind } from './WeatherSystem';

/**
 * 1 real-time day cycle = 20 real minutes (1,200,000 ms) = 1440 in-game minutes.
 * Therefore 1 real second = 1.2 in-game minutes.
 */
export const REAL_MS_PER_GAME_DAY = 20 * 60 * 1000; // 1,200,000 ms
export const GAME_MIN_PER_REAL_SEC = 1440 / (20 * 60); // 1.2

// Periodic Enes Batur Easter Egg cadence (every 6 real minutes, lasts 45 seconds)
const ENES_CYCLE_MS = 6 * 60 * 1000;
const ENES_DURATION_MS = 45 * 1000;

// Manifest Concert Event defaults (30s countdown + 150s live show, also scheduled every 14 real min)
const MANIFEST_COUNTDOWN_MS = 30 * 1000;
const MANIFEST_DEFAULT_DURATION_MS = 150 * 1000;
const MANIFEST_CYCLE_MS = 14 * 60 * 1000;

export interface SyncedAuthorityPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: string;
}

export interface WorldStateData {
  /** Shared reference epoch so all clients compute the exact same clock. */
  epochStartMs: number;
  /** Additional minute offset (e.g. if host skips to next bell or evening). */
  timeOffsetMin: number;
  /** Current global weather state. */
  weather: WeatherKind;
  /** Manual/host-triggered Enes Batur event end timestamp (server ms). */
  enesManualEndMs: number;
  /** Manual/host-triggered Manifest Concert countdown start timestamp (server ms). */
  manifestStartMs?: number;
  /** Manual/host-triggered Manifest Concert live end timestamp (server ms). */
  manifestEndMs?: number;
  /** Active host client ID (publishes principal & world events). */
  hostId: string;
  hostLastSeenMs: number;
  /** Principal Mehmet Sait Bildirici synced pose. */
  principal?: SyncedAuthorityPose;
}

export interface SharedClockSnapshot {
  serverNowMs: number;
  dayIndex: number; // 0..4 (Pazartesi..Cuma)
  minutesOfDay: number; // 0..1440
  dayPhase: 'Sabah' | 'Öğle' | 'İkindi' | 'Akşam' | 'Gece';
  eveningBusActive: boolean; // 16:00..20:00
  enesEventActive: boolean;
  enesSecondsLeft: number;
  manifestPhase: 'idle' | 'countdown' | 'live';
  manifestCountdownSec: number;
  manifestElapsedSec: number;
  manifestRemainingSec: number;
}

const WORLD_STATE_PATH = 'rooms/main/worldState';
const HOST_TIMEOUT_MS = 12_000;

// Fixed deterministic UTC epoch (2026-01-01T00:00:00Z) shifted so 08:30 AM is aligned cleanly
const DEFAULT_EPOCH_MS = Date.UTC(2026, 0, 1, 0, 0, 0);

/**
 * Single source of truth for the shared multiplayer world via Firebase Realtime Database:
 * - Uses `.info/serverTimeOffset` + shared `worldState` node so EVERY player sees the
 *   exact same in-game time (1 full 24h day = 20 real minutes), school lessons/recesses,
 *   daylight/night sky, evening school bus, weather, principal position, and Enes Batur event.
 */
export class WorldStateSync {
  readonly selfId: string;
  private readonly stateRef: DatabaseReference | null = null;
  private readonly unsubs: Unsubscribe[] = [];

  private serverTimeOffset = 0;
  private state: WorldStateData = {
    epochStartMs: DEFAULT_EPOCH_MS,
    timeOffsetMin: 0,
    weather: 'sunny',
    enesManualEndMs: 0,
    hostId: '',
    hostLastSeenMs: 0,
  };

  private hostPublishAccum = 0;
  private lastWeatherCallback: ((w: WeatherKind) => void) | null = null;

  constructor(selfId: string, onRemoteWeather?: (w: WeatherKind) => void) {
    this.selfId = selfId;
    this.lastWeatherCallback = onRemoteWeather ?? null;

    if (!rtdb) return;

    // 1. Track Firebase server clock offset so every client's clock agrees to the millisecond
    const offsetRef = ref(rtdb, '.info/serverTimeOffset');
    this.unsubs.push(
      onValue(offsetRef, (snap) => {
        const val = snap.val();
        if (typeof val === 'number' && Number.isFinite(val)) {
          this.serverTimeOffset = val;
        }
      }),
    );

    // 2. Subscribe to shared `rooms/main/worldState`
    this.stateRef = ref(rtdb, WORLD_STATE_PATH);
    this.unsubs.push(
      onValue(this.stateRef, (snap) => {
        const val = snap.val() as Partial<WorldStateData> | null;
        if (!val) {
          // Initialize shared worldState once if empty
          const now = this.serverNow();
          const initial: WorldStateData = {
            epochStartMs: DEFAULT_EPOCH_MS,
            timeOffsetMin: 0,
            weather: 'sunny',
            enesManualEndMs: 0,
            hostId: this.selfId,
            hostLastSeenMs: now,
          };
          this.state = initial;
          set(this.stateRef!, initial).catch(() => {});
          return;
        }

        const prevWeather = this.state.weather;
        this.state = {
          epochStartMs: typeof val.epochStartMs === 'number' ? val.epochStartMs : DEFAULT_EPOCH_MS,
          timeOffsetMin: typeof val.timeOffsetMin === 'number' ? val.timeOffsetMin : 0,
          weather: val.weather === 'cloudy' || val.weather === 'rainy' ? val.weather : 'sunny',
          enesManualEndMs: typeof val.enesManualEndMs === 'number' ? val.enesManualEndMs : 0,
          manifestStartMs: typeof val.manifestStartMs === 'number' ? val.manifestStartMs : 0,
          manifestEndMs: typeof val.manifestEndMs === 'number' ? val.manifestEndMs : 0,
          hostId: typeof val.hostId === 'string' ? val.hostId : '',
          hostLastSeenMs: typeof val.hostLastSeenMs === 'number' ? val.hostLastSeenMs : 0,
          principal: val.principal,
        };

        if (this.state.weather !== prevWeather) {
          this.lastWeatherCallback?.(this.state.weather);
        }
      }),
    );
  }

  serverNow(): number {
    return Date.now() + this.serverTimeOffset;
  }

  get isHost(): boolean {
    if (!this.stateRef) return true;
    const now = this.serverNow();
    return !this.state.hostId || this.state.hostId === this.selfId || now - this.state.hostLastSeenMs > HOST_TIMEOUT_MS;
  }

  getSyncedPrincipal(): SyncedAuthorityPose | null {
    if (this.isHost) return null;
    return this.state.principal ?? null;
  }

  /** Compute deterministic shared clock (1 day = 20 real minutes) + evening bus + Enes Batur event. */
  getClock(): SharedClockSnapshot {
    const now = this.serverNow();
    const elapsedMs = Math.max(0, now - this.state.epochStartMs);
    const totalGameMinutes = (elapsedMs / REAL_MS_PER_GAME_DAY) * 1440 + this.state.timeOffsetMin;
    const dayIndex = Math.floor(totalGameMinutes / 1440) % 5;
    const minutesOfDay = ((totalGameMinutes % 1440) + 1440) % 1440;

    let dayPhase: SharedClockSnapshot['dayPhase'] = 'Öğle';
    if (minutesOfDay >= 360 && minutesOfDay < 630) dayPhase = 'Sabah';
    else if (minutesOfDay >= 630 && minutesOfDay < 930) dayPhase = 'Öğle';
    else if (minutesOfDay >= 930 && minutesOfDay < 1110) dayPhase = 'İkindi';
    else if (minutesOfDay >= 1110 && minutesOfDay < 1230) dayPhase = 'Akşam';
    else dayPhase = 'Gece';

    // Evening school bus arrives between 16:00 (960) and 20:00 (1200)
    const eveningBusActive = minutesOfDay >= 16 * 60 && minutesOfDay < 20 * 60;

    // Periodic deterministic Enes Batur schoolyard event (every 6 real minutes, lasts 45s) OR manual trigger
    const cyclePos = elapsedMs % ENES_CYCLE_MS;
    const periodicActive = cyclePos < ENES_DURATION_MS && elapsedMs > 30_000;
    const manualActive = this.state.enesManualEndMs > now;
    const enesEventActive = periodicActive || manualActive;
    const periodicLeft = periodicActive ? Math.ceil((ENES_DURATION_MS - cyclePos) / 1000) : 0;
    const manualLeft = manualActive ? Math.ceil((this.state.enesManualEndMs - now) / 1000) : 0;

    // Manifest Concert Event (manual global trigger OR periodic every 14 real min after first 4 min)
    let manifestPhase: 'idle' | 'countdown' | 'live' = 'idle';
    let manifestCountdownSec = 0;
    let manifestElapsedSec = 0;
    let manifestRemainingSec = 0;

    const mStart = this.state.manifestStartMs ?? 0;
    const mEnd = this.state.manifestEndMs ?? 0;
    if (mStart > 0 && mEnd > now && now >= mStart) {
      const liveStart = Math.min(mEnd, mStart + MANIFEST_COUNTDOWN_MS);
      if (now < liveStart) {
        manifestPhase = 'countdown';
        manifestCountdownSec = Math.max(1, Math.ceil((liveStart - now) / 1000));
      } else {
        manifestPhase = 'live';
        manifestElapsedSec = Math.max(0, (now - liveStart) / 1000);
        manifestRemainingSec = Math.max(0, Math.ceil((mEnd - now) / 1000));
      }
    } else if (elapsedMs > 4 * 60 * 1000) {
      const mCycle = elapsedMs % MANIFEST_CYCLE_MS;
      const totalEventMs = MANIFEST_COUNTDOWN_MS + MANIFEST_DEFAULT_DURATION_MS;
      if (mCycle < MANIFEST_COUNTDOWN_MS) {
        manifestPhase = 'countdown';
        manifestCountdownSec = Math.max(1, Math.ceil((MANIFEST_COUNTDOWN_MS - mCycle) / 1000));
      } else if (mCycle < totalEventMs) {
        manifestPhase = 'live';
        manifestElapsedSec = (mCycle - MANIFEST_COUNTDOWN_MS) / 1000;
        manifestRemainingSec = Math.max(0, Math.ceil((totalEventMs - mCycle) / 1000));
      }
    }

    return {
      serverNowMs: now,
      dayIndex,
      minutesOfDay,
      dayPhase,
      eveningBusActive,
      enesEventActive,
      enesSecondsLeft: Math.max(periodicLeft, manualLeft),
      manifestPhase,
      manifestCountdownSec,
      manifestElapsedSec,
      manifestRemainingSec,
    };
  }

  /** Shift shared world time by delta minutes (used by Mod Menu skip-to-bell / skip-to-evening). */
  shiftMinutes(deltaMin: number): void {
    this.state.timeOffsetMin += deltaMin;
    if (this.stateRef) {
      update(this.stateRef, {
        timeOffsetMin: Math.round(this.state.timeOffsetMin * 10) / 10,
      }).catch(() => {});
    }
  }

  /** Jump shared world clock to a specific minute of day (0..1440). */
  jumpToMinuteOfDay(targetMin: number): void {
    const current = this.getClock().minutesOfDay;
    let diff = targetMin - current;
    if (diff < 0) diff += 1440;
    this.shiftMinutes(diff);
  }

  setWeather(weather: WeatherKind): void {
    this.state.weather = weather;
    if (this.stateRef) {
      update(this.stateRef, { weather }).catch(() => {});
    }
  }

  /** Trigger the global Enes Batur schoolyard gathering event for all players right now! */
  triggerEnesEvent(durationSec = 45): void {
    const endMs = this.serverNow() + durationSec * 1000;
    this.state.enesManualEndMs = endMs;
    if (this.stateRef) {
      update(this.stateRef, { enesManualEndMs: endMs }).catch(() => {});
    }
  }

  /** Trigger the global Manifest Concert (30s countdown + live concert) for ALL players via Firebase! */
  triggerManifestConcert(countdownSec = 30, durationSec = 150): void {
    const now = this.serverNow();
    // Adjust startMs so (startMs + 30s) equals (now + countdownSec)
    const startMs = now - (30 - countdownSec) * 1000;
    const endMs = now + (countdownSec + durationSec) * 1000;
    this.state.manifestStartMs = startMs;
    this.state.manifestEndMs = endMs;
    if (this.stateRef) {
      update(this.stateRef, { manifestStartMs: startMs, manifestEndMs: endMs }).catch(() => {});
    }
  }

  /** Ends an active manual Manifest Concert cleanly across all clients. */
  stopManifestConcert(): void {
    this.state.manifestStartMs = 0;
    this.state.manifestEndMs = 0;
    if (this.stateRef) {
      update(this.stateRef, { manifestStartMs: 0, manifestEndMs: 0 }).catch(() => {});
    }
  }

  /** Host publishes Principal pose & heartbeat at ~6 Hz so everyone sees the same Principal. */
  updateHost(dt: number, principalPose: SyncedAuthorityPose): void {
    if (!this.stateRef) return;
    this.hostPublishAccum += dt;
    if (this.hostPublishAccum < 0.18) return;
    this.hostPublishAccum = 0;

    if (this.isHost) {
      const now = this.serverNow();
      this.state.hostId = this.selfId;
      this.state.hostLastSeenMs = now;
      update(this.stateRef, {
        hostId: this.selfId,
        hostLastSeenMs: now,
        principal: {
          x: Math.round(principalPose.x * 100) / 100,
          y: Math.round(principalPose.y * 100) / 100,
          z: Math.round(principalPose.z * 100) / 100,
          yaw: Math.round(principalPose.yaw * 100) / 100,
          state: principalPose.state,
        },
      }).catch(() => {});
    }
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
  }
}
