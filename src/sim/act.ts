/**
 * The last chapters have rules of their own: the player no longer shoots, and what happens follows a script. An act holds
 * those rules. It knows nothing about graphics, and World asks it wherever the usual rules do not fit.
 */
import type { Line } from '../story';
import type { Controls, Monster, World } from './world';

export type ActKind = 'defence' | 'dome' | 'end';
export type Point = { x: number; y: number; z: number };

/** A moment in which the player only watches. All colours lie over the picture, from 0 to 1. */
export interface Film { time: number; white: number; gold: number; black: number; /** Words in the middle of the picture. */ text: string; big: string }
/** What the buttons for weapons do here. `ready` goes from 0 to 1, and `on` while it works. */
export interface Power { key: 'fire' | 'bolt' | 'reload'; /** The letter on the keyboard, if it is not the usual one. */ letter?: string; name: string; ready: number; on: boolean }

export abstract class Act {
  /** How many checkpoints lie behind the player. */
  stage = 0;
  film: Film | null = null;
  /** What the use button would do, or nothing. */
  prompt = '';
  powers: Power[] = [];
  /** 1 in the night of the accident, 0 today. */
  dark = 0;
  /** Seconds since the act, or its last checkpoint, began. */
  clock = 0;
  private held = false;

  constructor(protected readonly w: World) {}

  /** Sets everything up as it is at a checkpoint. */
  begin(stage: number): void {
    this.stage = stage;
    this.clock = 0;
    this.film = null;
    this.w.monsters = [];
  }
  abstract update(dt: number, c: Controls): void;
  abstract get goal(): { x: number; z: number; y?: number };
  /** Whether Sapper is no longer a person in armour. Nothing of the armour steps or speaks then, and the Voice says what there is to say. */
  readonly changed: boolean = false;
  use(): void { /* Nothing to use. */ }
  mind(m: Monster, _distance: number, _dt: number): void { m.moving = false; }
  /** Metres per second, if the usual speeds do not count here. */
  pace(_c: Controls): number | null { return null; }
  /** Shown at the top of the picture. */
  get sign(): { time: string; text: string; hot: boolean } | null { return null; }

  protected say(...lines: Line[]): void { this.w.events.push({ type: 'say', lines }); }
  protected cue(name: string, at?: Point): void { this.w.events.push({ type: 'cue', name, at }); }
  /** True once each time the fire button goes down. */
  protected struck(c: Controls): boolean { const now = c.fire && !this.held; this.held = c.fire; return now; }

  /** Brings a creature in. None of them hunts the player any more. */
  protected bring(kind: Monster['kind'], x: number, z: number, y?: number): Monster {
    const m = this.w.spawn(x, z, kind, y);
    m.mood = 'calm';
    return m;
  }

  /** One step towards a place. False if something is in the way. */
  protected walk(m: Monster, to: { x: number; z: number }, speed: number, dt: number): boolean {
    let dx = to.x - m.x, dz = to.z - m.z;
    const l = Math.hypot(dx, dz);
    if (l < 0.05) return true;
    dx /= l; dz /= l;
    for (const o of this.w.monsters) {
      const ox = m.x - o.x, oz = m.z - o.z, od = Math.hypot(ox, oz);
      if (o !== m && od < 1.3 && od > 0.01) { dx += (ox / od) * 0.6; dz += (oz / od) * 0.6; }
    }
    const step = Math.min(l, speed * dt), next = this.w.terrain.move(m.x, m.z, dx * step, dz * step, 0.5, m.y), moved = Math.hypot(next.x - m.x, next.z - m.z);
    if (!this.w.level.inside!.isPit(next.x, next.z)) { m.x = next.x; m.z = next.z; }
    m.y += (this.w.terrain.floorAt(m.x, m.z, m.y) - m.y) * Math.min(1, dt * 12);
    this.face(m, m.x + dx, m.z + dz, dt * 8);
    m.moving = true;
    return moved > step * 0.3;
  }

  protected face(m: Monster, x: number, z: number, most: number): void {
    const d = Math.atan2(-(x - m.x), -(z - m.z)) - m.yaw, turn = Math.atan2(Math.sin(d), Math.cos(d));
    m.yaw += Math.max(-most, Math.min(most, turn));
  }

  private readonly fields = new Map<string, Int16Array>();
  /** The next place on the way to somewhere that does not move. */
  protected towards(m: { x: number; z: number; y: number }, to: { x: number; z: number; y?: number }): { x: number; z: number } | null {
    const key = `${to.x},${to.z}`;
    let field = this.fields.get(key);
    if (!field) this.fields.set(key, (field = this.w.terrain.distancesTo(to.x, to.z, [], 30000, to.y)));
    return this.w.terrain.nextStep(m.x, m.z, field, m.y);
  }
}

/** Goes evenly from 0 to 1 while `t` goes from `a` to `b`. */
export const rise = (t: number, a: number, b: number): number => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
