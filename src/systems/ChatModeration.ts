const BAN_STORAGE_KEY = 'hasan_sukran_chat_ban_v1';

interface BanState {
  untilMs: number;
  offenses: number;
}

// Progressive temporary ban durations (seconds): 1st = 30s, 2nd = 120s (2 min), 3rd+ = 300s (5 min)
const BAN_DURATIONS_SEC = [30, 120, 300] as const;

// Normalized Turkish profanity roots & exact tokens (checked safely to avoid normal-word false positives)
const EXACT_BAD_WORDS = new Set([
  'amk',
  'aq',
  'amq',
  'mk',
  'sg',
  'oc',
  'pic',
  'piç',
  'sik',
  'amc',
  'got',
  'göt',
  'yarrak',
  'yarak',
  'orospu',
  'oruspu',
  'kahpe',
  'surtuk',
  'pezevenk',
  'gavat',
  'ibne',
  'puşt',
  'pust',
  'siktir',
  'sikerim',
  'sikeyim',
  'sikem',
  'siker',
  'sikti',
  'siktim',
  'siktin',
  'amcik',
  'amina',
  'amini',
  'amına',
  'anani',
  'ananı',
  'bacini',
  'bacını',
  'gotunu',
  'götünü',
  'gotveren',
  'malak',
  'bok',
  'sktr',
  'skm',
  'oç',
  'fuck',
  'shit',
  'bitch',
  'asshole',
]);

const SUBSTRING_BAD_ROOTS = [
  'siktir',
  'sikerim',
  'sikeyim',
  'orospu',
  'oruspu',
  'amcik',
  'yarrak',
  'pezevenk',
  'gotveren',
  'amkoy',
  'aminakoy',
  'ananisik',
  'bacisik',
];

function normalizeForMod(raw: string): string {
  return raw
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
}

function collapseRepeats(s: string): string {
  return s.replace(/(.)\1{2,}/g, '$1');
}

export function containsProfanity(raw: string): boolean {
  const norm = normalizeForMod(raw);
  const words = norm
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const w of words) {
    const c = collapseRepeats(w);
    if (EXACT_BAD_WORDS.has(w) || EXACT_BAD_WORDS.has(c)) return true;
    for (const root of SUBSTRING_BAD_ROOTS) {
      if (w.includes(root) || c.includes(root)) return true;
    }
  }

  // Catch spaced-out evasions like "a m k", "s i k t i r", "o . c"
  const squashed = collapseRepeats(norm.replace(/[^a-z]/g, ''));
  for (const root of SUBSTRING_BAD_ROOTS) {
    if (squashed.includes(root)) return true;
  }
  if (/^(amk|aq|amq|sg|oc|pic|siktir|orospu)$/.test(squashed)) {
    return true;
  }
  return false;
}

function readBanState(): BanState {
  try {
    const raw = localStorage.getItem(BAN_STORAGE_KEY);
    if (!raw) return { untilMs: 0, offenses: 0 };
    const parsed = JSON.parse(raw) as Partial<BanState>;
    return {
      untilMs: typeof parsed.untilMs === 'number' ? parsed.untilMs : 0,
      offenses: typeof parsed.offenses === 'number' ? parsed.offenses : 0,
    };
  } catch {
    return { untilMs: 0, offenses: 0 };
  }
}

function writeBanState(state: BanState): void {
  try {
    localStorage.setItem(BAN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function getChatBanRemainingSec(): number {
  const st = readBanState();
  const rem = Math.ceil((st.untilMs - Date.now()) / 1000);
  return rem > 0 ? rem : 0;
}

export function moderateChatMessage(raw: string): { allowed: true } | { allowed: false; banSec: number; newlyBanned: boolean } {
  const existing = getChatBanRemainingSec();
  if (existing > 0) {
    return { allowed: false, banSec: existing, newlyBanned: false };
  }
  if (containsProfanity(raw)) {
    const prev = readBanState();
    const nextOffenses = prev.offenses + 1;
    const durSec = BAN_DURATIONS_SEC[Math.min(nextOffenses - 1, BAN_DURATIONS_SEC.length - 1)];
    writeBanState({ untilMs: Date.now() + durSec * 1000, offenses: nextOffenses });
    return { allowed: false, banSec: durSec, newlyBanned: true };
  }
  return { allowed: true };
}
