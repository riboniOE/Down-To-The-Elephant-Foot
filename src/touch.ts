import type { Input } from './input';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** How far the thumb travels from where it landed to full walking speed, in pixels. */
const REACH = 52;

/**
 * Thumb controls. The left side of the screen is a stick that appears where the
 * thumb lands, the rest turns the view, and buttons do everything else.
 */
export class Touch {
  /** Whether the last thing that touched the page was a finger. */
  active = matchMedia('(hover: none) and (pointer: coarse)').matches;
  onChange: () => void = () => {};
  private stickId = -1;
  private origin = { x: 0, y: 0 };
  /** Fingers that turn the view, and where each was last seen. */
  private readonly looking = new Map<number, { x: number; y: number }>();
  private readonly knob = $('stick');

  constructor(private readonly input: Input) {
    this.set(this.active);
    addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'pen') this.set(e.pointerType === 'touch');
    }, true);

    const pad = $('touch');
    pad.addEventListener('pointerdown', (e) => {
      // Keeps the browser from also reporting a mouse click, which would fire.
      e.preventDefault();
      if (!input.enabled) return;
      const button = (e.target as HTMLElement).closest('button');
      if (button?.dataset.key) input.press(button.dataset.key);
      if (button?.id === 'fire') { input.trigger = true; button.dataset.finger = String(e.pointerId); }
      if (button && button.id !== 'fire') return;
      if (!button && e.clientX < innerWidth * 0.42 && this.stickId < 0) {
        this.stickId = e.pointerId;
        this.origin = { x: e.clientX, y: e.clientY };
        this.knob.style.left = `${e.clientX}px`;
        this.knob.style.top = `${e.clientY}px`;
        this.knob.classList.add('held');
      } else this.looking.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    // What to say, and what to take, is chosen with a finger, or with the mouse where it is not captured.
    for (const id of ['talk', 'loot']) $(id).addEventListener('pointerdown', (e) => {
      const key = (e.target as HTMLElement).closest('button')?.dataset.key;
      e.preventDefault();
      if (key && input.enabled) input.press(key);
    });
    // On the window, because a finger may slide off what it started on.
    addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickId) this.steer(e.clientX - this.origin.x, e.clientY - this.origin.y);
      const last = this.looking.get(e.pointerId);
      if (!last || !input.enabled) return;
      // A thumb has less room than a mouse, so it turns further.
      input.look((e.clientX - last.x) * 0.0062, (e.clientY - last.y) * 0.005);
      last.x = e.clientX;
      last.y = e.clientY;
    });
    const lift = (e: PointerEvent) => {
      if (e.pointerId === this.stickId) this.centre();
      this.looking.delete(e.pointerId);
      const fire = $('fire');
      if (fire.dataset.finger === String(e.pointerId)) { input.trigger = false; delete fire.dataset.finger; }
    };
    addEventListener('pointerup', lift);
    addEventListener('pointercancel', lift);
    for (const type of ['contextmenu', 'touchmove', 'gesturestart']) {
      pad.addEventListener(type, (e) => e.preventDefault(), { passive: false });
    }
  }

  /** Lets go of everything, for when the game stops listening. */
  release(): void {
    this.centre();
    this.looking.clear();
    this.input.trigger = false;
    delete $('fire').dataset.finger;
  }

  private set(active: boolean): void {
    const changed = active !== this.active;
    this.active = active;
    document.body.classList.toggle('touch', active);
    if (changed) this.onChange();
  }

  private steer(dx: number, dy: number): void {
    const d = Math.hypot(dx, dy), k = d > REACH ? REACH / d : 1;
    const { stick } = this.input;
    const small = d < 8;
    stick.x = small ? 0 : (dx * k) / REACH;
    stick.y = small ? 0 : (-dy * k) / REACH;
    // Pushing well past the rim, mostly forward, is a sprint.
    stick.sprint = d > REACH * 1.45 && -dy > Math.abs(dx);
    this.knob.classList.toggle('sprint', stick.sprint);
    (this.knob.firstElementChild as HTMLElement).style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  }

  private centre(): void {
    this.stickId = -1;
    this.steer(0, 0);
    this.knob.classList.remove('held');
    this.knob.style.left = this.knob.style.top = '';
  }
}
