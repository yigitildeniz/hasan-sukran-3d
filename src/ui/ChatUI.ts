import type { ChatMessageEvent } from '../systems/Multiplayer';

export interface ChatUIOptions {
  initialName: string;
  onSend: (text: string) => void;
  onRename: (name: string) => string;
  onToggleOpen: (open: boolean) => void;
}

/**
 * Compact multiplayer online badge + mini chat feed + quick input bar.
 * Opens via [Enter] or clicking the 💬 button; supports `/isim YeniAd` or clicking the name pill.
 */
export class ChatUI {
  private root: HTMLElement;
  private countEl: HTMLElement;
  private nameBtnEl: HTMLButtonElement;
  private toggleBtnEl: HTMLButtonElement;
  private feedEl: HTMLElement;
  private formEl: HTMLFormElement;
  private inputEl: HTMLInputElement;
  private renameWrapEl: HTMLElement;
  private renameInputEl: HTMLInputElement;

  open = false;

  constructor(container: HTMLElement, private opts: ChatUIOptions) {
    this.root = document.createElement('div');
    this.root.className = 'mp-chat-wrap';
    this.root.innerHTML = `
      <div class="mp-header-row">
        <span class="hud-panel mp-online-pill" title="Çevrimiçi oyuncular">
          <span class="mp-dot"></span>
          <span class="mp-count">Çevrimiçi: 1</span>
        </span>
        <button type="button" class="hud-panel mp-name-btn" title="Oyuncu adını değiştir">👤 ${escapeHtml(opts.initialName)}</button>
        <button type="button" class="hud-panel mp-toggle-btn" title="Sohbet aç (Enter)">💬 Sohbet</button>
      </div>
      <div class="mp-rename-row" hidden>
        <input type="text" class="mp-rename-input" maxlength="18" placeholder="Adın (ör. Yiğit)..." />
        <button type="button" class="mp-send-btn mp-rename-save">Kaydet</button>
      </div>
      <div class="mp-feed"></div>
      <form class="mp-form" hidden>
        <input type="text" class="mp-input" maxlength="96" placeholder="Mesaj yaz... (Enter gönder, Esc kapat)" />
        <button type="submit" class="mp-send-btn">Gönder</button>
      </form>
    `;
    container.appendChild(this.root);

    this.countEl = this.root.querySelector('.mp-count')!;
    this.nameBtnEl = this.root.querySelector('.mp-name-btn')!;
    this.toggleBtnEl = this.root.querySelector('.mp-toggle-btn')!;
    this.feedEl = this.root.querySelector('.mp-feed')!;
    this.formEl = this.root.querySelector('.mp-form')!;
    this.inputEl = this.root.querySelector('.mp-input')!;
    this.renameWrapEl = this.root.querySelector('.mp-rename-row')!;
    this.renameInputEl = this.root.querySelector('.mp-rename-input')!;
    const renameSaveBtn = this.root.querySelector<HTMLButtonElement>('.mp-rename-save')!;

    this.toggleBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setOpen(!this.open);
    });

    this.nameBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = this.renameWrapEl.hidden;
      this.renameWrapEl.hidden = !willOpen;
      if (willOpen) {
        this.setOpen(true, false);
        this.renameInputEl.value = this.opts.initialName;
        this.renameInputEl.focus();
        this.renameInputEl.select();
      } else {
        this.setOpen(false);
      }
    });

    const saveName = () => {
      const next = this.opts.onRename(this.renameInputEl.value);
      this.opts.initialName = next;
      this.nameBtnEl.textContent = `👤 ${next}`;
      this.renameWrapEl.hidden = true;
      this.setOpen(false);
    };

    renameSaveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      saveName();
    });
    this.renameInputEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        saveName();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.renameWrapEl.hidden = true;
        this.setOpen(false);
      }
    });

    this.formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const raw = this.inputEl.value.trim();
      if (raw) {
        if (raw.toLowerCase().startsWith('/isim ')) {
          const next = this.opts.onRename(raw.slice(6));
          this.opts.initialName = next;
          this.nameBtnEl.textContent = `👤 ${next}`;
        } else {
          this.opts.onSend(raw);
        }
      }
      this.inputEl.value = '';
      this.setOpen(false);
    });

    this.inputEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        this.inputEl.value = '';
        this.setOpen(false);
      }
    });
  }

  setOpen(open: boolean, focusChat = true): void {
    if (this.open === open && (!open || !focusChat)) return;
    this.open = open;
    this.formEl.hidden = !open;
    if (!open) {
      this.renameWrapEl.hidden = true;
      this.inputEl.blur();
      this.renameInputEl.blur();
    } else if (focusChat) {
      this.renameWrapEl.hidden = true;
      setTimeout(() => this.inputEl.focus(), 10);
    }
    this.opts.onToggleOpen(open);
  }

  setOnlineCount(count: number): void {
    this.countEl.textContent = `Çevrimiçi: ${Math.max(1, count)}`;
  }

  setPlayerName(name: string): void {
    this.opts.initialName = name;
    this.nameBtnEl.textContent = `👤 ${name}`;
  }

  addMessage(msg: ChatMessageEvent): void {
    const row = document.createElement('div');
    row.className = 'mp-msg';
    row.innerHTML = `<span class="mp-msg-name" style="color:${escapeHtml(msg.color)}">${escapeHtml(msg.name)}:</span> <span class="mp-msg-text">${escapeHtml(msg.text)}</span>`;
    this.feedEl.appendChild(row);
    while (this.feedEl.children.length > 5) {
      this.feedEl.removeChild(this.feedEl.firstChild!);
    }
    this.feedEl.scrollTop = this.feedEl.scrollHeight;
    setTimeout(() => {
      row.classList.add('faded');
    }, 9000);
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
}
