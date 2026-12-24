import type { Controls } from './sim/world';

/** Keyboard, mouse and, through touch.ts, thumbs. Works without mouse capture too: drag, or use the arrow keys. */
export class Input {
  yaw = 0;
  pitch = 0;
  sensitivity = 1;
  enabled = false;
  private readonly keys = new Set<string>();
  private readonly pressed = new Set<string>();
  private firing = false;
  /** Set by the touch controls. */
  readonly stick = { x: 0, y: 0, sprint: false };
  trigger = false;
  private wheel = 0;

  constructor(private readonly target: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (!this.enabled || e.metaKey) return;
      if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault();
      // Space may still be held from skipping the opening.
      if (e.repeat && e.code === 'Space') return;
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      // macOS sends no key-up for keys released while Command is held.
      if (e.key === 'Meta') this.keys.clear();
    });
    addEventListener('blur', () => this.clear());
    target.addEventListener('contextmenu', (e) => e.preventDefault());
    target.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0) this.firing = true;
      if (e.button === 2) this.pressed.add('Bolt');
    });
    target.addEventListener('wheel', (e) => {
      // One turn of the wheel sends many events, and a trackpad even more.
      if (!this.enabled || e.timeStamp - this.wheel < 260 || Math.abs(e.deltaY) < 4) return;
      this.wheel = e.timeStamp;
      this.pressed.add('Swap');
    }, { passive: true });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.firing = false; });
    addEventListener('mousemove', (e) => {
      if (!this.enabled || (!this.captured && !e.buttons)) return;
      // Some browsers report a huge jump right after capture.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.look(e.movementX * 0.0022, e.movementY * 0.0022);
    });
  }

  get captured(): boolean { return document.pointerLockElement === this.target; }

  async capture(): Promise<void> {
    try { await this.target.requestPointerLock(); } catch { /* Play on with drag and arrow keys. */ }
  }

  clear(): void { this.keys.clear(); this.pressed.clear(); this.firing = false; }

  /** A button on the screen, standing in for a key. */
  press(code: string): void { this.pressed.add(code); }

  look(dx: number, dy: number): void {
    this.yaw -= dx * this.sensitivity;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * this.sensitivity));
  }

  read(dt: number): Controls {
    const down = (...codes: string[]) => codes.some((c) => this.keys.has(c));
    const hit = (...codes: string[]) => codes.some((c) => this.pressed.has(c));
    const axis = (minus: boolean, plus: boolean) => Number(plus) - Number(minus);
    this.look(axis(down('ArrowLeft'), down('ArrowRight')) * 2.4 * dt, axis(down('PageUp'), down('PageDown')) * 1.5 * dt);
    const c: Controls = {
      forward: axis(down('KeyS', 'ArrowDown'), down('KeyW', 'ArrowUp')) + this.stick.y,
      strafe: axis(down('KeyA'), down('KeyD')) + this.stick.x,
      sprint: down('ShiftLeft', 'ShiftRight') || this.stick.sprint,
      jump: hit('KeyV'),
      yaw: this.yaw,
      pitch: this.pitch,
      fire: this.firing || this.trigger || down('Space'),
      bolt: hit('Bolt', 'KeyQ'),
      reload: hit('KeyR'),
      use: hit('KeyE'),
      swap: hit('Swap', 'KeyF'),
      pick: [1, 2, 3, 4].find((n) => hit(`Digit${n}`)) ?? 0,
    };
    this.pressed.clear();
    return c;
  }
}
