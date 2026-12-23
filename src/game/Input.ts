/** Keyboard + mouse input with pointer lock, touch-mode fallback, and virtual joystick/buttons. */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private mouseDX = 0;
  private mouseDY = 0;
  private virtualMoveX = 0; // -1 (left) .. +1 (right)
  private virtualMoveY = 0; // -1 (back) .. +1 (forward)

  readonly isTouchDevice: boolean;
  touchMode = false;
  locked = false;
  blocked = false;
  onLockChange: ((locked: boolean) => void) | null = null;

  constructor(private element: HTMLElement) {
    this.isTouchDevice =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;

    window.addEventListener('keydown', (e) => {
      if (this.blocked) return;
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || (ae as HTMLElement).isContentEditable)) {
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => {
      this.down.clear();
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
    });
    window.addEventListener('mousemove', (e) => {
      if (this.blocked || !this.locked || this.touchMode) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    window.addEventListener('mousedown', (e) => {
      if (this.blocked || !this.locked || this.touchMode) return;
      const code = `Mouse${e.button}`;
      if (!this.down.has(code)) this.pressed.add(code);
      this.down.add(code);
    });
    window.addEventListener('mouseup', (e) => this.down.delete(`Mouse${e.button}`));
    document.addEventListener('pointerlockchange', () => {
      if (this.touchMode) return;
      this.locked = document.pointerLockElement === this.element;
      if (!this.locked) this.down.clear();
      this.onLockChange?.(this.locked);
    });
  }

  setBlocked(blocked: boolean): void {
    this.blocked = blocked;
    if (blocked) {
      this.down.clear();
      this.pressed.clear();
      this.mouseDX = 0;
      this.mouseDY = 0;
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
    }
  }

  requestLock(onRejected?: () => void): void {
    // On touch devices or browsers without pointer lock, enter touch gameplay mode directly
    if (this.isTouchDevice || typeof this.element.requestPointerLock !== 'function') {
      this.setTouchLocked(true);
      return;
    }
    try {
      const req = this.element.requestPointerLock() as unknown;
      if (req instanceof Promise) {
        req.catch(() => {
          if (window.innerWidth <= 900) {
            this.setTouchLocked(true);
          } else {
            onRejected?.();
          }
        });
      }
    } catch {
      onRejected?.();
    }
  }

  setTouchLocked(active: boolean): void {
    this.touchMode = active;
    this.locked = active;
    if (!active) {
      this.down.clear();
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
    }
    this.onLockChange?.(this.locked);
  }

  setVirtualKey(code: string, isDown: boolean): void {
    if (isDown) {
      if (!this.down.has(code)) this.pressed.add(code);
      this.down.add(code);
    } else {
      this.down.delete(code);
    }
  }

  triggerVirtualPress(code: string): void {
    this.pressed.add(code);
  }

  setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
  }

  addVirtualLook(dx: number, dy: number): void {
    this.mouseDX += dx;
    this.mouseDY += dy;
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  axis(neg: string[], pos: string[]): number {
    let v = 0;
    if (neg.some((c) => this.down.has(c))) v -= 1;
    if (pos.some((c) => this.down.has(c))) v += 1;

    // Blend analog virtual joystick seamlessly for WASD movement & vehicle steering
    if (v === 0) {
      if (pos.includes('KeyW')) return this.virtualMoveY;
      if (pos.includes('KeyD')) return this.virtualMoveX;
      if (pos.includes('KeyA')) return -this.virtualMoveX;
    }
    return v;
  }

  consumeMouse(): { dx: number; dy: number } {
    const r = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0;
    this.mouseDY = 0;
    return r;
  }

  /** Call at the end of every frame. */
  endFrame(): void {
    this.pressed.clear();
  }
}
