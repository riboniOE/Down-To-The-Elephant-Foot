import type { World } from './world';

type Place = { x: number; z: number; y?: number };

const COMPASS = {
  /** Nearer than this, the next place on the way is looked for. */
  reached: 4,
  /** How many squares farther along the way a new place must be to be worth a turn. */
  better: 6,
  /** The same when the old place is nearly reached. */
  nearly: 2,
  /** For how long a place may be out of sight before it is given up. Passing a tree takes less. */
  patience: 1,
  /** In how many seconds the dot covers most of the way to a new direction. */
  ease: 0.45,
  /** So close to a place, a step to the side would turn the dot right round. It rests instead. */
  rest: 1.2,
  /** How far from straight behind the dot may change from one end of the strip to the other, in radians. */
  behind: 0.35,
};

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The dot in the compass. `World.guide` names the farthest place on the way that is in sight, and that changes with
 * almost every step. The dot keeps to one place until it is reached, lost, or clearly surpassed, and turns gently to the next.
 */
export class Compass {
  private world: World | null = null;
  private at: Place = { x: 0, z: 0 };
  private goal = '';
  private hidden = 0;
  private bearing = 0;
  private from: Place = { x: 0, z: 0 };
  private side = 1;

  /** Returns the bearing of the way: 0 is north, and it grows to the right. */
  update(w: World, dt: number): number {
    // In the open town everything is in sight sooner or later, and corners on the way there would only make the dot swing.
    const { goal } = w, guide: Place = w.level.source.anyOrder && w.awake && !w.sealed ? goal : w.guide, key = `${goal.x},${goal.z}`;
    // After a checkpoint, a lift or a sleep there is nothing to turn gently from.
    const fresh = w !== this.world || w.distance(this.from) > 5;
    this.world = w;
    this.from = { x: w.x, z: w.z };
    if (fresh || key !== this.goal || this.outdated(w, guide, dt)) { this.at = { ...guide }; this.hidden = 0; }
    this.goal = key;
    const to = Math.atan2(this.at.x - w.x, -(this.at.z - w.z));
    if (fresh) this.bearing = to;
    else if (w.distance(this.at) > COMPASS.rest) this.bearing = wrap(this.bearing + wrap(to - this.bearing) * (1 - Math.exp(-dt / COMPASS.ease)));
    return this.bearing;
  }

  /**
   * How far the dot is from the middle, in radians, for somebody who looks along `yaw`. Behind the player it is as near
   * to the left end as to the right, so it stays on the side where it was until it has clearly changed over.
   */
  offset(yaw: number): number {
    const d = wrap(this.bearing + yaw);
    if (Math.abs(d) < Math.PI - COMPASS.behind) this.side = Math.sign(d);
    return Math.sign(d) === this.side ? d : d + this.side * Math.PI * 2;
  }

  private outdated(w: World, guide: Place, dt: number): boolean {
    const { at } = this;
    if (guide.x === at.x && guide.z === at.z) { this.hidden = 0; return false; }
    const far = w.distance(at);
    if (far < COMPASS.rest) return true;
    const { goal } = w, left = (p: Place) => p.x === goal.x && p.z === goal.z ? 0 : w.wayLeft(p);
    // Close to a wall the player stands on no square of the way, and then nothing can be said about it.
    const here = left(w), old = left(at), next = left(guide);
    if (old < 0 || (here >= 0 && old >= here) || (next >= 0 && next < old - (far < COMPASS.reached ? COMPASS.nearly : COMPASS.better))) return true;
    this.hidden = w.terrain.clear(w.x, w.z, at.x, at.z, w.y) ? 0 : this.hidden + dt;
    return this.hidden > COMPASS.patience;
  }
}

const POSTS = {
  /** What is farther from the middle than this, in radians, is listed at the end of the strip. */
  ahead: 0.85,
  /** How far it has to come back before it leaves the list again. */
  back: 0.8,
  /** The least room between two numbers, in pixels. */
  gap: 17,
  /** In how many seconds a number slides past another one whose direction it crosses. */
  slide: 0.15,
  /** From how near it matters that a post is on another floor, in metres. */
  near: 60,
};

/** A numbered post in the compass. `x` is in pixels from the middle; whatever has a `side` stands in the list at that end instead. */
export interface Mark { n: number; x: number; side: -1 | 0 | 1; floor: '' | '▴' | '▾' }

/** The posts that are still off, each straight in its own direction. None of them ever stands for another one. */
export class Posts {
  private readonly sides = new Map<number, -1 | 0 | 1>();
  /** How far each number stands from its true direction, in pixels. */
  private readonly shifts = new Map<number, number>();

  /** `scale` is how many pixels one radian takes. */
  update(w: World, yaw: number, scale: number, dt: number): Mark[] {
    const marks = w.choices.map(({ n, x, z, y }): Mark & { off: number } => {
      const off = wrap(Math.atan2(x - w.x, -(z - w.z)) + yaw), was = this.sides.get(n) ?? 0, far = Math.abs(off);
      // Straight behind the player it stays at the end where it was.
      const side = far < (was ? POSTS.back : POSTS.ahead) ? 0 : was && far > Math.PI - COMPASS.behind ? was : off < 0 ? -1 : 1;
      this.sides.set(n, side);
      const up = y - w.y, floor = w.distance({ x, z }) > POSTS.near || Math.abs(up) < 2.2 ? '' : up > 0 ? '▴' : '▾';
      return { n, x: off * scale, side, floor, off };
    });
    // Two in nearly the same direction move apart, each by half, so that both can be read.
    const row = marks.filter((m) => !m.side).sort((a, b) => a.x - b.x || a.n - b.n);
    for (let round = 0; round < 12; round++) for (let i = 1; i < row.length; i++) {
      const close = POSTS.gap - (row[i].x - row[i - 1].x);
      if (close > 0.01) { row[i - 1].x -= close / 2; row[i].x += close / 2; }
    }
    // Only the room between them is made gently. A turn of the head moves all of them at once.
    return marks.map(({ n, x, side, floor, off }) => {
      const wanted = x - off * scale, shift = this.shifts.get(n);
      if (side) { this.shifts.delete(n); return { n, x, side, floor }; }
      const now = shift === undefined ? wanted : shift + (wanted - shift) * (1 - Math.exp(-dt / POSTS.slide));
      this.shifts.set(n, now);
      return { n, x: off * scale + now, side, floor };
    });
  }
}
