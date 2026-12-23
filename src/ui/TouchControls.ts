import type { Input } from '../game/Input';

export interface TouchHUDState {
  active: boolean;
  inVehicle: boolean;
  isCar?: boolean;
  driftMode?: boolean;
  hasInteract: boolean;
  hasVehicle: boolean;
  hasConsume: boolean;
  crouching?: boolean;
  sprinting?: boolean;
}

/**
 * Ergonomic virtual touch controls for both Portrait and Landscape mobile screens.
 * Uses Pointer Events exclusively to eliminate mobile touchstart+click double-firing bugs
 * (fixing Sprint and Crouch toggles reliably).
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
  private btnDrift: HTMLButtonElement;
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
          <button type="button" class="touch-mini" data-act="sprint" title="Koş" aria-label="Koş">🏃</button>
          <button type="button" class="touch-mini" data-act="crouch" title="Eğil" aria-label="Eğil">⬇</button>
        </div>
        <div class="joy-base">
          <div class="joy-knob"></div>
        </div>
      </div>

      <div class="touch-right">
        <button type="button" class="touch-btn secondary hidden" data-act="noodle" title="Noodle" aria-label="Noodle">🍜</button>
        <button type="button" class="touch-btn drift hidden" data-act="drift" title="Drift Modu" aria-label="Drift Modu">DRIFT</button>
        <button type="button" class="touch-btn secondary hidden" data-act="horn" title="Korna" aria-label="Korna">📯</button>
        <button type="button" class="touch-btn secondary hidden" data-act="cam" title="Kamera" aria-label="Kamera">🎥</button>
        <button type="button" class="touch-btn vehicle hidden" data-act="vehicle" title="Araç" aria-label="Araç">🚗</button>
        <button type="button" class="touch-btn interact" data-act="interact" title="Etkileşim" aria-label="Etkileşim">E</button>
        <button type="button" class="touch-btn jump" data-act="jump" title="Zıpla" aria-label="Zıpla">↑</button>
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
    this.btnDrift = this.root.querySelector('[data-act="drift"]')!;
    this.btnNoodle = this.root.querySelector('[data-act="noodle"]')!;
    this.btnSprint = this.root.querySelector('[data-act="sprint"]')!;
    this.btnCrouch = this.root.querySelector('[data-act="crouch"]')!;

    this.root.querySelector('.touch-pause-btn')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onPauseClick();
    });

    this.bindJoystick();
    this.bindLookPad();
    this.bindButtons();
  }

  private bindJoystick(): void {
    const getMaxR = () => Math.max(42, Math.min(60, this.joyBase.clientWidth * 0.42));
    const updateStick = (clientX: number, clientY: number) => {
      const maxR = getMaxR();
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
    // Pointerdown ONLY — prevents touchstart + click double-toggle bug on mobile!
    const tap = (el: HTMLElement, code: string) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.input.triggerVirtualPress(code);
      });
    };

    const hold = (el: HTMLElement, code: string) => {
      const down = (e: PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        this.input.setVirtualKey(code, true);
        el.classList.add('active');
      };
      const up = () => {
        this.input.setVirtualKey(code, false);
        el.classList.remove('active');
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    };

    tap(this.btnE, 'KeyE');
    tap(this.btnF, 'KeyF');
    tap(this.btnCam, 'KeyV');
    tap(this.btnHorn, 'KeyH');
    tap(this.btnDrift, 'KeyG');
    tap(this.btnNoodle, 'KeyQ');
    hold(this.btnJump, 'Space');

    // Crouch toggle: turns off sprint automatically when crouching
    this.btnCrouch.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.sprintToggled) {
        this.sprintToggled = false;
        this.input.setVirtualKey('ShiftLeft', false);
        this.btnSprint.classList.remove('active');
      }
      this.input.triggerVirtualPress('KeyC');
    });

    // Sprint toggle: cleanly holds ShiftLeft until tapped again
    this.btnSprint.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.sprintToggled = !this.sprintToggled;
      this.btnSprint.classList.toggle('active', this.sprintToggled);
      this.input.setVirtualKey('ShiftLeft', this.sprintToggled);
    });
  }

  update(state: TouchHUDState): void {
    const show = state.active && (this.input.isTouchDevice || window.innerWidth <= 900);
    this.root.classList.toggle('visible', show);
    if (!show) return;

    if (state.inVehicle && this.sprintToggled) {
      this.sprintToggled = false;
      this.input.setVirtualKey('ShiftLeft', false);
    }

    this.btnSprint.classList.toggle('active', this.sprintToggled || !!state.sprinting);
    this.btnCrouch.classList.toggle('active', !!state.crouching);
    this.btnE.classList.toggle('highlight', state.hasInteract);
    this.btnF.classList.toggle('hidden', !state.hasVehicle && !state.inVehicle);
    this.btnF.classList.toggle('highlight', state.hasVehicle || state.inVehicle);
    this.btnCam.classList.toggle('hidden', !state.inVehicle);
    this.btnHorn.classList.toggle('hidden', !state.inVehicle);
    this.btnDrift.classList.toggle('hidden', !state.inVehicle || !state.isCar);
    this.btnDrift.classList.toggle('active', !!state.driftMode);
    this.btnNoodle.classList.toggle('hidden', !state.hasConsume);
    this.btnJump.textContent = state.inVehicle ? '■' : '↑';
  }
}
