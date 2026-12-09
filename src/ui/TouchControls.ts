import type { Input } from '../game/Input';

export interface TouchHUDState {
  active: boolean;
  inVehicle: boolean;
  hasInteract: boolean;
  hasVehicle: boolean;
  hasConsume: boolean;
}

/**
 * Clean, translucent virtual touch controls for mobile & narrow portrait screens.
 * Hidden on desktop (pointer: fine & wide screen) so desktop UX is untouched.
 * - Left: analog thumb joystick + Sprint / Crouch mini-toggles
 * - Open right screen area: drag-to-look camera rotation
 * - Bottom-right: E (Interact), F (Vehicle), Space (Jump/Brake), V (Camera), Q (Noodle)
 */
export class TouchControls {
  private root: HTMLElement;
  private lookPad: HTMLElement;
  private joyBase: HTMLElement;
  private joyKnob: HTMLElement;
  private btnE: HTMLButtonElement;
  private btnF: HTMLButtonElement;
  private btnJump: HTMLButtonElement;
  private btnCam: HTMLButtonElement;
  private btnHorn: HTMLButtonElement;
  private btnNoodle: HTMLButtonElement;
  private btnSprint: HTMLButtonElement;
  private btnCrouch: HTMLButtonElement;

  private joyTouchId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private lookTouchId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;
  private sprintToggled = false;

  constructor(
    container: HTMLElement,
    private input: Input,
    onPauseClick: () => void,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'touch-controls';
    this.root.innerHTML = `
      <div class="touch-look-pad"></div>

      <button type="button" class="hud-panel touch-pause-btn" title="Duraklat">⏸</button>

      <div class="touch-left">
        <div class="touch-mini-row">
          <button type="button" class="touch-mini" data-act="sprint">Koş</button>
          <button type="button" class="touch-mini" data-act="crouch">Eğil</button>
        </div>
        <div class="joy-base">
          <div class="joy-knob"></div>
        </div>
      </div>

      <div class="touch-right">
        <button type="button" class="touch-btn secondary hidden" data-act="noodle">Q<span>Noodle</span></button>
        <button type="button" class="touch-btn secondary hidden" data-act="horn">📯<span>Korna</span></button>
        <button type="button" class="touch-btn secondary hidden" data-act="cam">V<span>Kamera</span></button>
        <button type="button" class="touch-btn vehicle hidden" data-act="vehicle">F<span>Araç</span></button>
        <button type="button" class="touch-btn interact" data-act="interact">E<span>Etkileş</span></button>
        <button type="button" class="touch-btn jump" data-act="jump">⤒<span>Zıpla</span></button>
      </div>
    `;

    container.appendChild(this.root);

    this.lookPad = this.root.querySelector('.touch-look-pad')!;
    this.joyBase = this.root.querySelector('.joy-base')!;
    this.joyKnob = this.root.querySelector('.joy-knob')!;
    this.btnE = this.root.querySelector('[data-act="interact"]')!;
    this.btnF = this.root.querySelector('[data-act="vehicle"]')!;
    this.btnJump = this.root.querySelector('[data-act="jump"]')!;
    this.btnCam = this.root.querySelector('[data-act="cam"]')!;
    this.btnHorn = this.root.querySelector('[data-act="horn"]')!;
    this.btnNoodle = this.root.querySelector('[data-act="noodle"]')!;
    this.btnSprint = this.root.querySelector('[data-act="sprint"]')!;
    this.btnCrouch = this.root.querySelector('[data-act="crouch"]')!;

    this.root.querySelector('.touch-pause-btn')!.addEventListener('click', (e) => {
      e.stopPropagation();
      onPauseClick();
    });

    this.bindJoystick();
    this.bindLookPad();
    this.bindButtons();
  }

  private bindJoystick(): void {
    const maxR = 54;
    const updateStick = (clientX: number, clientY: number) => {
      const dx = clientX - this.joyCenterX;
      const dy = clientY - this.joyCenterY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const nx = dist > 0.001 ? (dx / dist) * clamped : 0;
      const ny = dist > 0.001 ? (dy / dist) * clamped : 0;
      this.joyKnob.style.transform = `translate(${nx}px, ${ny}px)`;
      this.input.setVirtualMove(nx / maxR, -ny / maxR);
    };

    this.joyBase.addEventListener(
      'touchstart',
      (e) => {
        if (this.joyTouchId !== null) return;
        e.preventDefault();
        const t = e.changedTouches[0];
        this.joyTouchId = t.identifier;
        const rect = this.joyBase.getBoundingClientRect();
        this.joyCenterX = rect.left + rect.width / 2;
        this.joyCenterY = rect.top + rect.height / 2;
        updateStick(t.clientX, t.clientY);
      },
      { passive: false },
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (this.joyTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.joyTouchId) {
            updateStick(t.clientX, t.clientY);
            break;
          }
        }
      },
      { passive: true },
    );

    const endStick = (e: TouchEvent) => {
      if (this.joyTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.joyKnob.style.transform = 'translate(0px, 0px)';
          this.input.setVirtualMove(0, 0);
          break;
        }
      }
    };
    window.addEventListener('touchend', endStick, { passive: true });
    window.addEventListener('touchcancel', endStick, { passive: true });
  }

  private bindLookPad(): void {
    this.lookPad.addEventListener(
      'touchstart',
      (e) => {
        if (this.lookTouchId !== null) return;
        const t = e.changedTouches[0];
        this.lookTouchId = t.identifier;
        this.lastLookX = t.clientX;
        this.lastLookY = t.clientY;
      },
      { passive: true },
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (this.lookTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.lookTouchId) {
            const dx = (t.clientX - this.lastLookX) * 1.45;
            const dy = (t.clientY - this.lastLookY) * 1.35;
            this.lastLookX = t.clientX;
            this.lastLookY = t.clientY;
            this.input.addVirtualLook(dx, dy);
            break;
          }
        }
      },
      { passive: true },
    );

    const endLook = (e: TouchEvent) => {
      if (this.lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.lookTouchId) {
          this.lookTouchId = null;
          break;
        }
      }
    };
    window.addEventListener('touchend', endLook, { passive: true });
    window.addEventListener('touchcancel', endLook, { passive: true });
  }

  private bindButtons(): void {
    const tap = (el: HTMLElement, code: string) => {
      const fire = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        this.input.triggerVirtualPress(code);
      };
      el.addEventListener('touchstart', fire, { passive: false });
      el.addEventListener('click', fire);
    };

    const hold = (el: HTMLElement, code: string) => {
      const down = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        this.input.setVirtualKey(code, true);
        el.classList.add('active');
      };
      const up = () => {
        this.input.setVirtualKey(code, false);
        el.classList.remove('active');
      };
      el.addEventListener('touchstart', down, { passive: false });
      el.addEventListener('touchend', up, { passive: true });
      el.addEventListener('touchcancel', up, { passive: true });
      el.addEventListener('mousedown', down);
      el.addEventListener('mouseup', up);
      el.addEventListener('mouseleave', up);
    };

    tap(this.btnE, 'KeyE');
    tap(this.btnF, 'KeyF');
    tap(this.btnCam, 'KeyV');
    tap(this.btnHorn, 'KeyH');
    tap(this.btnNoodle, 'KeyQ');
    tap(this.btnCrouch, 'KeyC');
    hold(this.btnJump, 'Space');

    const toggleSprint = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      this.sprintToggled = !this.sprintToggled;
      this.btnSprint.classList.toggle('active', this.sprintToggled);
      this.input.setVirtualKey('ShiftLeft', this.sprintToggled);
    };
    this.btnSprint.addEventListener('touchstart', toggleSprint, { passive: false });
    this.btnSprint.addEventListener('click', toggleSprint);
  }

  update(state: TouchHUDState): void {
    const show = state.active && (this.input.isTouchDevice || window.innerWidth <= 820);
    this.root.classList.toggle('visible', show);
    if (!show) return;

    this.btnE.classList.toggle('highlight', state.hasInteract);
    this.btnF.classList.toggle('hidden', !state.hasVehicle && !state.inVehicle);
    this.btnF.classList.toggle('highlight', state.hasVehicle || state.inVehicle);
    this.btnCam.classList.toggle('hidden', !state.inVehicle);
    this.btnHorn.classList.toggle('hidden', !state.inVehicle);
    this.btnNoodle.classList.toggle('hidden', !state.hasConsume);
    this.btnJump.innerHTML = state.inVehicle ? '■<span>Fren</span>' : '⤒<span>Zıpla</span>';
  }
}
