import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAnalytics } from 'firebase/analytics';
import { getDatabase, type Database } from 'firebase/database';
import { getFirestore, doc, setDoc, getDoc, type Firestore } from 'firebase/firestore';

export interface PlayerProgress {
  completedMissions: number;
  highScore: number;
  detentions: number;
  updatedAt: string;
}

const LOCAL_KEY = 'atakent_okul_hikayesi_progress_v1';

// Hasan Şükran Saruhan Ortaokulu Firebase configuration
export const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) || 'AIzaSyDZuDc7Q7I51kJ5aRnJ2sY1JJH5M0kvNdE',
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) || 'hasan-sukran.firebaseapp.com',
  databaseURL:
    (import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined) ||
    'https://hasan-sukran-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) || 'hasan-sukran',
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) || 'hasan-sukran.firebasestorage.app',
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) || '97574131724',
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) || '1:97574131724:web:24dc433ff064e0deaab629',
  measurementId: (import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined) || 'G-H8MLE18FHG',
};

let sharedApp: FirebaseApp | null = null;
let sharedRtdb: Database | null = null;
let sharedFirestore: Firestore | null = null;

try {
  sharedApp = initializeApp(firebaseConfig);
  sharedRtdb = getDatabase(sharedApp);
  sharedFirestore = getFirestore(sharedApp);
  if (typeof window !== 'undefined') {
    try {
      getAnalytics(sharedApp);
    } catch {
      // Analytics may be blocked by browser privacy extensions
    }
  }
  console.info('[firebase] Connected to project:', firebaseConfig.projectId);
} catch (err) {
  console.warn('[firebase] Init failed, running offline fallback', err);
}

export const firebaseApp = sharedApp;
export const rtdb = sharedRtdb;

/**
 * Optional Firebase (Firestore) persistence with automatic localStorage fallback.
 */
class ProgressService {
  private db: Firestore | null = sharedFirestore;
  readonly cloudEnabled: boolean = !!sharedFirestore;

  private getClientId(): string {
    const k = 'atakent_client_id';
    let id = localStorage.getItem(k);
    if (!id) {
      id = `student_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(k, id);
    }
    return id;
  }

  async load(): Promise<PlayerProgress> {
    const fallback: PlayerProgress = {
      completedMissions: 0,
      highScore: 0,
      detentions: 0,
      updatedAt: new Date().toISOString(),
    };
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) Object.assign(fallback, JSON.parse(raw));
    } catch {
      // ignore malformed storage
    }

    if (this.db) {
      try {
        const snap = await getDoc(doc(this.db, 'players', this.getClientId()));
        if (snap.exists()) {
          const data = snap.data() as Partial<PlayerProgress>;
          return {
            completedMissions: Math.max(fallback.completedMissions, data.completedMissions ?? 0),
            highScore: Math.max(fallback.highScore, data.highScore ?? 0),
            detentions: Math.max(fallback.detentions, data.detentions ?? 0),
            updatedAt: data.updatedAt ?? fallback.updatedAt,
          };
        }
      } catch (err) {
        console.warn('[firebase] load failed, using local data', err);
      }
    }
    return fallback;
  }

  async save(progress: PlayerProgress): Promise<void> {
    const current = await this.load();
    const merged: PlayerProgress = {
      completedMissions: Math.max(current.completedMissions, progress.completedMissions),
      highScore: Math.max(current.highScore, progress.highScore),
      detentions: Math.max(current.detentions, progress.detentions),
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(merged));
    } catch {
      // ignore quota errors
    }

    if (this.db) {
      try {
        await setDoc(doc(this.db, 'players', this.getClientId()), merged, { merge: true });
      } catch (err) {
        console.warn('[firebase] save failed', err);
      }
    }
  }
}

export const progressService = new ProgressService();
