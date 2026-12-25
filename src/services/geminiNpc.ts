import { DEFAULT_FALLBACK_REPLY, type NpcProfile } from '../data/npcProfiles.js';

const GEMINI_API_KEY = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) || '';
const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const COOLDOWN_MS = 2000;

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

export interface GeminiReplyResult {
  text: string;
  fromFallback: boolean;
  cooldownWaitMs?: number;
}

let lastRequestAt = 0;
let inFlight = false;

/** Returns remaining cooldown milliseconds (0 if ready to send). */
export function getGeminiCooldownMs(): number {
  const elapsed = Date.now() - lastRequestAt;
  return elapsed >= COOLDOWN_MS ? 0 : COOLDOWN_MS - elapsed;
}

export function isGeminiBusy(): boolean {
  return inFlight;
}

/** Immediately stops any active browser Web Speech API TTS utterance. */
export function stopNpcSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speechSynthesis errors on restricted browsers
  }
}

/**
 * Speaks an NPC reply aloud in Turkish (`tr-TR`) using the free built-in Web Speech API
 * with per-character pitch & rate settings from `npcProfiles.js`.
 */
export function speakNpcReply(text: string, profile: NpcProfile): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const cleaned = text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = 'tr-TR';
    utter.pitch = profile.voice?.pitch ?? 1.0;
    utter.rate = profile.voice?.rate ?? 1.02;

    const voices = synth.getVoices();
    const trVoice =
      voices.find((v) => v.lang.toLowerCase() === 'tr-tr') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
    if (trVoice) {
      utter.voice = trVoice;
    }

    synth.speak(utter);
  } catch {
    // fail silently if TTS is unavailable
  }
}

/**
 * Quota-friendly Gemini 2.5 Flash caller:
 * - Only runs when explicitly triggered by the player sending a chat message.
 * - Enforces a 2-second cooldown and single in-flight request guard.
 * - Limits output to 1-2 short sentences (maxOutputTokens: 96).
 * - Never throws or freezes the game; falls back gracefully on any API/network error.
 */
function buildScheduleFallback(userMsg: string, liveScheduleContext: string, fallback: string): string {
  if (!liveScheduleContext) return fallback;
  const q = userMsg.toLocaleLowerCase('tr-TR');
  if (/(ders|hoca|öğretmen|teneffüs|öğle|program|saat|sonraki|beden|rehber|sınıf)/.test(q)) {
    return liveScheduleContext.replace(/^Resmî Ders Programı Bilgisi[^:]*:\s*/, '');
  }
  return fallback;
}

export async function askGeminiAsNpc(
  profile: NpcProfile,
  userMessage: string,
  recentHistory: ChatTurn[] = [],
  liveScheduleContext = '',
): Promise<GeminiReplyResult> {
  const cleanMsg = userMessage.trim().slice(0, 220);
  if (!cleanMsg) {
    return { text: profile.greeting, fromFallback: true };
  }
  if (!GEMINI_API_KEY) {
    return {
      text: buildScheduleFallback(cleanMsg, liveScheduleContext, profile.greeting || DEFAULT_FALLBACK_REPLY),
      fromFallback: true,
    };
  }

  const waitMs = getGeminiCooldownMs();
  if (inFlight || waitMs > 0) {
    return {
      text: 'Bir saniye nefes alayım, azıcık yavaş yaz! 😊',
      fromFallback: true,
      cooldownWaitMs: Math.max(waitMs, 500),
    };
  }

  inFlight = true;
  lastRequestAt = Date.now();

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    // Keep only the last 4 turns to stay ultra quota-friendly
    const trimmedHistory = recentHistory.slice(-4).map((t) => ({
      role: t.role,
      parts: [{ text: t.text }],
    }));

    const scheduleDirective = liveScheduleContext
      ? ` ${liveScheduleContext} Oyuncu ders, öğretmen, sınıf öğretmeni, teneffüs veya sonraki ders hakkında sorarsa bu resmî bilgiyi doğru kullan.`
      : '';

    const body = {
      systemInstruction: {
        parts: [
          {
            text: `${profile.personality}${scheduleDirective} Kurallar: Her zaman Türkçe konuş, cevabın kesinlikle 1 veya 2 kısa cümleyi geçmesin, doğal ve eğlenceli ol.`,
          },
        ],
      },
      contents: [
        ...trimmedHistory,
        {
          role: 'user',
          parts: [{ text: cleanMsg }],
        },
      ],
      generationConfig: {
        maxOutputTokens: 96,
        temperature: 0.85,
      },
    };

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 9000);

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);

    if (!res.ok) {
      return {
        text: buildScheduleFallback(cleanMsg, liveScheduleContext, DEFAULT_FALLBACK_REPLY),
        fromFallback: true,
      };
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join(' ')
      .trim();

    if (!reply) {
      return { text: DEFAULT_FALLBACK_REPLY, fromFallback: true };
    }

    return { text: reply, fromFallback: false };
  } catch {
    return {
      text: DEFAULT_FALLBACK_REPLY,
      fromFallback: true,
    };
  } finally {
    inFlight = false;
  }
}
