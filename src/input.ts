import type { Controls } from './sim/world';

/** Keyboard and mouse. Works without mouse capture too: drag, or use the arrow keys. */
export class Input {
  yaw = 0;
  pitch = 0;
  sensitivity = 1;
  enabled = false;
  private readonly keys = new Set<string>();
  private readonly pressed = new Set<string>();
  private firing = false;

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

  private look(dx: number, dy: number): void {
    this.yaw -= dx * this.sensitivity;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * this.sensitivity));
  }

  read(dt: number): Controls {
    const down = (...codes: string[]) => codes.some((c) => this.keys.has(c));
    const hit = (...codes: string[]) => codes.some((c) => this.pressed.has(c));
    const axis = (minus: boolean, plus: boolean) => Number(plus) - Number(minus);
    this.look(axis(down('ArrowLeft'), down('ArrowRight')) * 2.4 * dt, axis(down('PageUp'), down('PageDown')) * 1.5 * dt);
    const c: Controls = {
      forward: axis(down('KeyS', 'ArrowDown'), down('KeyW', 'ArrowUp')),
      strafe: axis(down('KeyA'), down('KeyD')),
      sprint: down('ShiftLeft', 'ShiftRight'),
      yaw: this.yaw,
      pitch: this.pitch,
      fire: this.firing || down('Space'),
      bolt: hit('Bolt', 'KeyQ'),
      reload: hit('KeyR'),
      use: hit('KeyE'),
    };
    this.pressed.clear();
    return c;
  }
}
