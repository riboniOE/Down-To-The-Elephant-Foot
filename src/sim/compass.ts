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
    const guide: Place = w.guide, { goal } = w, key = `${goal.x},${goal.z}`;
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
