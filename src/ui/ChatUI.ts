import type { ChatMessageEvent } from '../systems/Multiplayer';
import { getChatBanRemainingSec, moderateChatMessage } from '../systems/ChatModeration';

export interface ChatUIOptions {
  initialName: string;
  onSend: (text: string) => void;
  onToggleOpen: (open: boolean) => void;
  onBanned?: (banSec: number) => void;
}

/**
 * Clean, collapsible multiplayer chat UI designed for both Desktop and Mobile (Portrait & Landscape):
 * - Collapsed by default into a compact floating pill (`🟢 X · 💬 Sohbet`) with unread badge.
 * - Expands into a neat translucent drawer that adapts to mobile `visualViewport` when the keyboard opens.
 * - Player name is permanently locked (one-time entry at start).
 */
export class ChatUI {
  private root: HTMLElement;
  private countEl: HTMLElement;
  private unreadEl: HTMLElement;
  private toggleBtnEl: HTMLButtonElement;
  private drawerEl: HTMLElement;
  private feedEl: HTMLElement;
  private formEl: HTMLFormElement;
  private inputEl: HTMLInputElement;
  private sendBtnEl: HTMLButtonElement;
  private nameBadgeEl: HTMLElement;

  open = false;
  private unreadCount = 0;
  private banTickTimer = 0;

  constructor(container: HTMLElement, private opts: ChatUIOptions) {
    this.root = document.createElement('div');
    this.root.className = 'mp-chat-wrap';
    this.root.innerHTML = `
      <div class="mp-header-row">
        <button type="button" class="hud-panel mp-toggle-btn" title="Sohbeti Aç / Kapat (T / Enter)">
          <span class="mp-dot"></span>
          <span class="mp-count">1</span>
          <span class="mp-toggle-icon">💬</span>
          <span class="mp-toggle-label">Sohbet</span>
          <span class="mp-unread" hidden>0</span>
        </button>
      </div>
      <div class="hud-panel mp-drawer" hidden>
        <div class="mp-drawer-top">
          <span class="mp-name-locked">👤 ${escapeHtml(opts.initialName)}</span>
          <button type="button" class="mp-close-btn" title="Kapat">✕</button>
        </div>
        <div class="mp-feed"></div>
        <form class="mp-form">
          <input type="text" class="mp-input" maxlength="96" placeholder="Mesaj yaz..." autocomplete="off" />
          <button type="submit" class="mp-send-btn">Gönder</button>
        </form>
      </div>
    `;
    container.appendChild(this.root);

    this.countEl = this.root.querySelector('.mp-count')!;
    this.unreadEl = this.root.querySelector('.mp-unread')!;
    this.toggleBtnEl = this.root.querySelector('.mp-toggle-btn')!;
    this.drawerEl = this.root.querySelector('.mp-drawer')!;
    this.feedEl = this.root.querySelector('.mp-feed')!;
    this.formEl = this.root.querySelector('.mp-form')!;
    this.inputEl = this.root.querySelector('.mp-input')!;
    this.sendBtnEl = this.root.querySelector('.mp-send-btn')!;
    this.nameBadgeEl = this.root.querySelector('.mp-name-locked')!;

    this.toggleBtnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.setOpen(!this.open);
    });

    this.root.querySelector('.mp-close-btn')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.setOpen(false);
    });

    this.formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const raw = this.inputEl.value.trim();
      if (!raw) {
        this.setOpen(false);
        return;
      }
      const mod = moderateChatMessage(raw);
      if (!mod.allowed) {
        this.inputEl.value = '';
        this.addSystemWarning(
          mod.newlyBanned
            ? `🚫 Küfür tespit edildi! ${mod.banSec} saniye geçici sohbet banı aldın.`
            : `⏳ Geçici sohbet banın sürüyor: ${mod.banSec} sn kaldı.`,
        );
        this.refreshBanUI();
        this.opts.onBanned?.(mod.banSec);
        return;
      }
      this.opts.onSend(raw);
      this.inputEl.value = '';
      this.setOpen(false);
    });

    this.banTickTimer = window.setInterval(() => {
      if (this.open) this.refreshBanUI();
    }, 1000);

    this.inputEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        this.inputEl.value = '';
        this.setOpen(false);
      }
    });

    // Global capture-phase Escape closes ONLY the chat (never opens the Pause screen!)
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.open) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          this.inputEl.value = '';
          this.setOpen(false);
        }
      },
      true,
    );

    // Keep mobile chat drawer neatly positioned above the soft keyboard when open
    if (typeof window !== 'undefined' && window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => {
        if (!this.open || !window.visualViewport) return;
        const kbHeight = Math.max(0, window.innerHeight - window.visualViewport.height);
        this.root.style.setProperty('--kb-offset', `${kbHeight}px`);
      });
    }
  }

  setOpen(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    this.drawerEl.hidden = !open;
    this.root.classList.toggle('open', open);
    // Notify Game first so Pointer Lock exits BEFORE focusing the input!
    this.opts.onToggleOpen(open);
    if (open) {
      this.unreadCount = 0;
      this.unreadEl.hidden = true;
      this.refreshBanUI();
      // Focus synchronously AND after pointerlockchange settles
      this.inputEl.focus();
      requestAnimationFrame(() => {
        if (this.open) this.inputEl.focus();
      });
      setTimeout(() => {
        if (this.open) this.inputEl.focus();
      }, 45);
    } else {
      this.root.style.setProperty('--kb-offset', '0px');
      this.inputEl.blur();
    }
  }

  private refreshBanUI(): void {
    const rem = getChatBanRemainingSec();
    if (rem > 0) {
      this.inputEl.disabled = true;
      this.sendBtnEl.disabled = true;
      this.inputEl.placeholder = `🚫 Sohbet banı: ${rem} sn kaldı...`;
    } else {
      this.inputEl.disabled = false;
      this.sendBtnEl.disabled = false;
      this.inputEl.placeholder = 'Mesaj yaz...';
    }
  }

  private addSystemWarning(text: string): void {
    const row = document.createElement('div');
    row.className = 'mp-msg';
    row.innerHTML = `<span class="mp-msg-name" style="color:#ff4757">Sistem:</span> <span class="mp-msg-text" style="color:#fecaca">${escapeHtml(text)}</span>`;
    this.feedEl.appendChild(row);
    while (this.feedEl.children.length > 18) {
      this.feedEl.removeChild(this.feedEl.firstChild!);
    }
    this.feedEl.scrollTop = this.feedEl.scrollHeight;
  }

  dispose(): void {
    if (this.banTickTimer) clearInterval(this.banTickTimer);
  }

  setOnlineCount(count: number): void {
    this.countEl.textContent = String(Math.max(1, count));
  }

  setPlayerName(name: string): void {
    this.opts.initialName = name;
    this.nameBadgeEl.textContent = `👤 ${name}`;
  }

  addMessage(msg: ChatMessageEvent): void {
    const row = document.createElement('div');
    row.className = 'mp-msg';
    row.innerHTML = `<span class="mp-msg-name" style="color:${escapeHtml(msg.color)}">${escapeHtml(msg.name)}:</span> <span class="mp-msg-text">${escapeHtml(msg.text)}</span>`;
    this.feedEl.appendChild(row);
    while (this.feedEl.children.length > 18) {
      this.feedEl.removeChild(this.feedEl.firstChild!);
    }
    this.feedEl.scrollTop = this.feedEl.scrollHeight;

    if (!this.open && !msg.isSelf) {
      this.unreadCount = Math.min(9, this.unreadCount + 1);
      this.unreadEl.textContent = String(this.unreadCount);
      this.unreadEl.hidden = false;
    }
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
}
