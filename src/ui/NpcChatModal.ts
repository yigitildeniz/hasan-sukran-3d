import type * as THREE from 'three';
import { pickNpcGreeting, type NpcProfile, type NpcTimePhase } from '../data/npcProfiles.js';
import {
  askGeminiAsNpc,
  getGeminiCooldownMs,
  isGeminiBusy,
  speakNpcReply,
  stopNpcSpeech,
  type ChatTurn,
} from '../services/geminiNpc';

const TTS_PREF_KEY = 'hasan_sukran_npc_tts_v1';

export interface ActiveNpcChatTarget {
  profile: NpcProfile;
  getPosition: () => THREE.Vector3;
  getLiveContext?: () => string;
  getLiveGreeting?: () => string | null;
  actionLabel?: string;
  onAction?: () => void;
}

export interface NpcChatModalCallbacks {
  onToggleOpen: (open: boolean) => void;
  onReplyReceived?: () => void;
}

/**
 * Quota-friendly Gemini 2.5 Flash NPC conversation panel:
 * - Opens immediately with the NPC's local `greeting` (zero API calls on open).
 * - Sends a Gemini request ONLY when the player submits a message.
 * - Shows a smooth "..." typing animation while waiting and enforces a 2-second cooldown.
 * - Auto-closes cleanly if the player walks away from the NPC.
 */
export class NpcChatModal {
  private overlay: HTMLElement;
  private card: HTMLElement;
  private nameEl: HTMLElement;
  private dotEl: HTMLElement;
  private ttsBtn: HTMLButtonElement;
  private actionBtn: HTMLButtonElement;
  private messagesEl: HTMLElement;
  private formEl: HTMLFormElement;
  private inputEl: HTMLInputElement;
  private sendBtn: HTMLButtonElement;
  private statusEl: HTMLElement;

  open = false;
  activeTarget: ActiveNpcChatTarget | null = null;
  private ttsEnabled = true;

  private history = new Map<string, ChatTurn[]>();
  private requestToken = 0;

  constructor(container: HTMLElement, private cb: NpcChatModalCallbacks) {
    this.overlay = document.createElement('div');
    this.overlay.className = 'npc-chat-overlay';
    this.overlay.innerHTML = `
      <div class="hud-panel npc-chat-card">
        <div class="npc-chat-header">
          <div class="npc-chat-title-wrap">
            <span class="npc-chat-dot"></span>
            <div>
              <div class="npc-chat-kicker">YAPAY ZEKA SOHBET • GEMINI</div>
              <div class="npc-chat-name">Karakter</div>
            </div>
          </div>
          <div class="npc-chat-head-actions">
            <button type="button" class="npc-chat-tts-btn" title="Seslendirmeyi Aç / Kapat">🔊</button>
            <button type="button" class="npc-chat-action-btn" hidden></button>
            <button type="button" class="npc-chat-close-btn" title="Kapat (ESC)">✕</button>
          </div>
        </div>
        <div class="npc-chat-messages"></div>
        <div class="npc-chat-status"></div>
        <form class="npc-chat-form">
          <input
            type="text"
            class="npc-chat-input"
            maxlength="180"
            autocomplete="off"
            placeholder="Bir şey yaz ve gönder..."
          />
          <button type="submit" class="npc-chat-send-btn">Gönder</button>
        </form>
      </div>
    `;
    container.appendChild(this.overlay);

    this.card = this.overlay.querySelector('.npc-chat-card')!;
    this.nameEl = this.overlay.querySelector('.npc-chat-name')!;
    this.dotEl = this.overlay.querySelector('.npc-chat-dot')!;
    this.ttsBtn = this.overlay.querySelector('.npc-chat-tts-btn')!;
    this.actionBtn = this.overlay.querySelector('.npc-chat-action-btn')!;
    this.messagesEl = this.overlay.querySelector('.npc-chat-messages')!;
    this.formEl = this.overlay.querySelector('.npc-chat-form')!;
    this.inputEl = this.overlay.querySelector('.npc-chat-input')!;
    this.sendBtn = this.overlay.querySelector('.npc-chat-send-btn')!;
    this.statusEl = this.overlay.querySelector('.npc-chat-status')!;

    try {
      const savedTts = localStorage.getItem(TTS_PREF_KEY);
      if (savedTts === '0') this.ttsEnabled = false;
    } catch {
      // ignore storage errors
    }
    this.syncTtsButton();

    this.ttsBtn.addEventListener('click', () => {
      this.ttsEnabled = !this.ttsEnabled;
      try {
        localStorage.setItem(TTS_PREF_KEY, this.ttsEnabled ? '1' : '0');
      } catch {
        // ignore
      }
      if (!this.ttsEnabled) stopNpcSpeech();
      this.syncTtsButton();
    });

    this.overlay.querySelector('.npc-chat-close-btn')!.addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    this.actionBtn.addEventListener('click', () => {
      const fn = this.activeTarget?.onAction;
      if (!fn) return;
      this.close();
      fn();
    });

    this.formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      e.stopPropagation();
      void this.handleSubmit();
    });

    this.inputEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (this.open && e.code === 'Escape') {
        e.preventDefault();
        this.close();
      }
    });
  }

  private syncTtsButton(): void {
    this.ttsBtn.textContent = this.ttsEnabled ? '🔊' : '🔇';
    this.ttsBtn.classList.toggle('muted', !this.ttsEnabled);
    this.ttsBtn.title = this.ttsEnabled ? 'Seslendirme Açık (Kapatmak için tıkla)' : 'Seslendirme Kapalı (Açmak için tıkla)';
  }

  openFor(target: ActiveNpcChatTarget, phase: NpcTimePhase = 'recess'): void {
    stopNpcSpeech();
    this.activeTarget = target;
    const { profile } = target;
    this.nameEl.textContent = profile.name;
    this.dotEl.style.background = profile.color;
    this.dotEl.style.boxShadow = `0 0 10px ${profile.color}`;
    this.card.style.setProperty('--npc-accent', profile.color);

    if (target.actionLabel && target.onAction) {
      this.actionBtn.textContent = target.actionLabel;
      this.actionBtn.hidden = false;
    } else {
      this.actionBtn.hidden = true;
    }

    // Rotate through fresh personality & live schedule lines whenever opening (0 API calls on open!)
    const liveGreeting = target.getLiveGreeting?.();
    const freshGreeting = liveGreeting || pickNpcGreeting(profile, phase);
    let turns = this.history.get(profile.id);
    if (!turns || turns.length <= 1) {
      turns = [{ role: 'model', text: freshGreeting }];
      this.history.set(profile.id, turns);
    }
    this.renderMessages(turns, profile);
    this.statusEl.textContent = '';

    if (!this.open) {
      this.open = true;
      this.overlay.classList.add('open');
      this.cb.onToggleOpen(true);
    }
    setTimeout(() => this.inputEl.focus(), 30);
  }

  close(): void {
    if (!this.open) return;
    stopNpcSpeech();
    this.open = false;
    this.activeTarget = null;
    this.requestToken += 1; // discard any late in-flight UI update
    this.overlay.classList.remove('open');
    this.inputEl.blur();
    this.cb.onToggleOpen(false);
  }

  private renderMessages(turns: ChatTurn[], profile: NpcProfile, typing = false): void {
    this.messagesEl.innerHTML = '';
    for (const t of turns) {
      const row = document.createElement('div');
      row.className = `npc-msg ${t.role === 'user' ? 'user' : 'bot'}`;
      if (t.role === 'model') {
        row.style.borderColor = `${profile.color}88`;
      }
      row.innerHTML =
        t.role === 'user'
          ? `<div class="npc-msg-sender">Sen</div><div class="npc-msg-body">${escapeHtml(t.text)}</div>`
          : `<div class="npc-msg-sender" style="color:${escapeHtml(profile.color)}">${escapeHtml(profile.name)}</div><div class="npc-msg-body">${escapeHtml(t.text)}</div>`;
      this.messagesEl.appendChild(row);
    }
    if (typing) {
      const tip = document.createElement('div');
      tip.className = 'npc-msg bot typing';
      tip.style.borderColor = `${profile.color}88`;
      tip.innerHTML = `<div class="npc-msg-sender" style="color:${escapeHtml(profile.color)}">${escapeHtml(profile.name)}</div><div class="npc-typing-dots"><span></span><span></span><span></span></div>`;
      this.messagesEl.appendChild(tip);
    }
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
  }

  private async handleSubmit(): Promise<void> {
    if (!this.open || !this.activeTarget) return;
    const text = this.inputEl.value.trim();
    if (!text) return;

    const waitMs = getGeminiCooldownMs();
    if (isGeminiBusy() || waitMs > 0) {
      const sec = Math.max(1, Math.ceil(waitMs / 1000));
      this.statusEl.textContent = `⏳ Lütfen ${sec} sn bekle...`;
      return;
    }

    const { profile } = this.activeTarget;
    stopNpcSpeech();
    const turns = this.history.get(profile.id) ?? [];
    const priorHistory = turns.slice(-4);

    turns.push({ role: 'user', text });
    this.history.set(profile.id, turns);
    this.inputEl.value = '';
    this.statusEl.textContent = '';
    this.sendBtn.disabled = true;

    const token = ++this.requestToken;
    this.renderMessages(turns, profile, true);

    const liveCtx = this.activeTarget.getLiveContext?.() ?? '';
    const res = await askGeminiAsNpc(profile, text, priorHistory, liveCtx);
    this.sendBtn.disabled = false;

    // If modal closed or switched to another NPC while waiting, ignore UI update safely
    if (!this.open || token !== this.requestToken || !this.activeTarget) return;

    turns.push({ role: 'model', text: res.text });
    while (turns.length > 20) turns.shift();
    this.history.set(profile.id, turns);
    this.renderMessages(turns, profile, false);
    if (this.ttsEnabled) {
      speakNpcReply(res.text, profile);
    }
    this.cb.onReplyReceived?.();
    this.inputEl.focus();
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
}
