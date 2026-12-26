import { domeWalls } from '../level/blockFour';
import type { Level } from '../level/city';
import { floorOn, storeyOf, within, type House } from '../level/houses';
import { distanceTo, inside, nearestOn, type Deck, type Prism, type Spot } from '../level/shapes';

/** The squares of one floor of a building, one metre wide and turned with it. */
interface Floor { house: House; storey: number; first: number; cols: number; rows: number; u0: number; v0: number; y: Float32Array }

export interface RayHit { t: number; x: number; y: number; z: number; nx: number; ny: number; nz: number }
interface Box { x0: number; z0: number; x1: number; z1: number }
type Solid = Prism & Box;

/** Size of the squares used for path-finding. */
const STEP = 2;
/** Size of the squares that posts are sorted into. */
const GROUP = 8;
/** Size of the squares that walls are sorted into. */
const BLOCK = 16;
/** Feet climb onto anything up to this height. */
export const RISE = 0.7;
/** Somebody in the air gets a foot onto anything that is at most this much higher. */
const LEDGE = 0.4;
/** Room that the hero needs above the feet in the middle of a jump. */
export const HEAD = 1.95;
/** Outdoors nothing that stands this high above the ground is ever passed over, not even in a jump down a slope. */
const FENCE = 1.5;
/** Off the ground: how high the feet are, the most that the ceiling allows, the last floor stood on, and the floor below. */
export interface Aloft { y: number; most: number; last: number; below: number }
/** Something low that somebody stands on, and the way down from it if there is no firm footing. */
export interface Perch { y: number; off: Spot | null }
/** How far the squares of a building reach out into the street. */
const PORCH = 3;
/** So close to a building its own squares count, and not those of the street. */
const DOORSTEP = 2.02;
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function boxed<T extends { outline: Spot[] }>(p: T): T & Box {
  const xs = p.outline.map((o) => o[0]), zs = p.outline.map((o) => o[1]);
  return { ...p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

/** Walking, seeing and path-finding in a city. No graphics in here. */
const measured = new WeakMap<Level, Terrain>();

export class Terrain {
  private readonly solids: Solid[];
  /** Which walls stand in each large square. */
  private readonly blocks = new Map<number, Solid[]>();
  private readonly decks: (Deck & Box)[];
  private readonly hollows: Level['hollows'];
  private readonly door: Solid;
  /** The gate at the end of an escape. */
  private readonly gate: Solid | null;
  /** The doors of a list of tasks. */
  private readonly bars: Solid[];
  private readonly cols: number;
  private readonly rows: number;
  /** How many squares there are outdoors. Those of the buildings follow after them. */
  private readonly outdoors: number;
  private readonly floors: Floor[] = [];
  private readonly houses: House[];
  /** 1 where a body does not fit, 2 in the doorway, 4 in the gateway, and from 8 on in the doors of a list of tasks. */
  private readonly walls: Uint8Array;
  /** The same for the borders to the next square east and south: a fence is thin enough to fit between two centres. */
  private readonly east: Uint8Array;
  private readonly south: Uint8Array;
  /** Where stairs and front doors join one set of squares to another. */
  private readonly links = new Map<number, number[]>();
  private readonly queue: Int32Array;
  /** Trunks, cars and lamps by the square they are near, because a forest has thousands of them. */
  private readonly posts = new Map<number, Level['posts']>();
  doorShut = true;
  gateShut = true;
  /** The steel dome over reactor four, which is not there on the night of the accident. */
  domeShut = false;
  private readonly dome: Solid[];
  /** Low walls that were not there before, and will not stay. */
  thrown: Solid[] = [];
  /** Which doors of a list of tasks are shut. */
  barred: boolean[] = [];

  /** The land of a level, measured only the first time. Each game gets a door of its own. */
  static of(level: Level): Terrain {
    let whole = measured.get(level);
    if (!whole) measured.set(level, (whole = new Terrain(level)));
    const own: Terrain = Object.create(whole);
    own.doorShut = true;
    own.gateShut = true;
    own.domeShut = whole.dome.length > 0;
    own.barred = whole.bars.map(() => true);
    own.thrown = [];
    return own;
  }

  private constructor(readonly level: Level) {
    const b = level.bounds;
    this.door = boxed(level.door);
    this.gate = level.gate ? boxed(level.gate) : null;
    this.dome = level.source.plant ? domeWalls(level.ground.at(-60, 0)).map(boxed) : [];
    this.bars = (level.bars ?? []).map(boxed);
    this.decks = level.decks.map(boxed);
    this.hollows = level.hollows;
    this.houses = level.houses ?? [];
    this.solids = level.prisms.map(boxed).filter((s) => s.x1 > b.x0 && s.x0 < b.x1 && s.z1 > b.z0 && s.z0 < b.z1);
    for (const s of this.solids) {
      for (let i = Math.floor(s.x0 / BLOCK); i <= Math.floor(s.x1 / BLOCK); i++) for (let k = Math.floor(s.z0 / BLOCK); k <= Math.floor(s.z1 / BLOCK); k++) {
        const key = i * 4096 + k, list = this.blocks.get(key);
        if (list) list.push(s); else this.blocks.set(key, [s]);
      }
    }
    this.cols = Math.ceil((b.x1 - b.x0) / STEP);
    this.rows = Math.ceil((b.z1 - b.z0) / STEP);
    this.outdoors = this.cols * this.rows;
    let count = this.outdoors;
    for (const house of this.houses) house.floors.forEach((f, storey) => {
      const us = f.rooms.flatMap((r) => [r.at[0], r.at[2]]), vs = f.rooms.flatMap((r) => [r.at[1], r.at[3]]);
      const u0 = Math.floor(Math.min(...us)) - PORCH, v0 = Math.floor(Math.min(...vs)) - PORCH;
      const cols = Math.ceil(Math.max(...us)) + PORCH - u0 + 1, rows = Math.ceil(Math.max(...vs)) + PORCH - v0 + 1;
      this.floors.push({ house, storey, first: count, cols, rows, u0, v0, y: new Float32Array(cols * rows) });
      count += cols * rows;
    });
    this.walls = new Uint8Array(count);
    this.east = new Uint8Array(count);
    this.south = new Uint8Array(count);
    this.queue = new Int32Array(count);
    const mark = (x0: number, z0: number, x1: number, z1: number, value: number, tight: (x: number, z: number) => boolean) => {
      const at = (n: number, from: number, size: number) => Math.max(0, Math.min(size - 1, Math.floor((n - from) / STEP)));
      for (let row = at(z0 - 2, b.z0, this.rows); row <= at(z1 + 1, b.z0, this.rows); row++) {
        for (let col = at(x0 - 2, b.x0, this.cols); col <= at(x1 + 1, b.x0, this.cols); col++) {
          const cell = row * this.cols + col, x = b.x0 + (col + 0.5) * STEP, z = b.z0 + (row + 0.5) * STEP;
          if (!this.walls[cell] && tight(x, z)) this.walls[cell] = value;
          if (!this.east[cell] && tight(x + STEP / 2, z)) this.east[cell] = value;
          if (!this.south[cell] && tight(x, z + STEP / 2)) this.south[cell] = value;
        }
      }
    };
    const wall = (s: Solid, value: number) => {
      if (s.y0 < s.base + 2 && s.y1 > s.base + 0.6) mark(s.x0, s.z0, s.x1, s.z1, value, (x, z) => distanceTo(s.outline, x, z) < 0.7);
    };
    for (const s of this.solids) if (!s.house) wall(s, 1);
    for (const h of this.houses) {
      const r = h.reach;
      mark(h.middle[0] - r, h.middle[1] - r, h.middle[0] + r, h.middle[1] + r, 1, (x, z) => within(h, ...h.local(x, z), 0.88));
      // The squares at the foot of the walls belong to the building.
      for (let x = h.middle[0] - r - 2; x < h.middle[0] + r + 2 + STEP; x += STEP) for (let z = h.middle[1] - r - 2; z < h.middle[1] + r + 2 + STEP; z += STEP) {
        const cell = this.outside(x, z);
        if (cell >= 0 && !this.walls[cell] && within(h, ...h.local(...this.centre(cell)), DOORSTEP)) this.walls[cell] = 1;
      }
    }
    for (const p of level.posts) mark(p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r, 1, (x, z) => Math.hypot(p.x - x, p.z - z) < p.r + 0.6);
    if (!level.source.tasks) wall(this.door, 2);
    this.bars.forEach((b, i) => wall(b, 8 + i));
    for (const p of level.posts) {
      const reach = p.r + 5, at = (n: number) => Math.floor(n / GROUP);
      for (let i = at(p.x - reach); i <= at(p.x + reach); i++) for (let k = at(p.z - reach); k <= at(p.z + reach); k++) {
        const key = i * 4096 + k, list = this.posts.get(key);
        if (list) list.push(p); else this.posts.set(key, [p]);
      }
    }
    for (const f of this.floors) this.survey(f);
  }

  /** Finds out where a body fits on one floor of a building, and where it can leave. */
  private survey(f: Floor): void {
    const { house: h, storey, first, cols, rows, u0, v0 } = f, ground = storey === -(h.plan.lowest ?? 0);
    const [cx, cz] = h.middle, near = [...new Set(this.around(cx - h.reach - 4, cz - h.reach - 4, cx + h.reach + 4, cz + h.reach + 4))];
    /** Solids that are in the way of somebody who stands at height y. */
    const local = near.map((s) => { const p = s.outline.map(([x, z]) => h.local(x, z)); return { y0: s.y0, y1: s.y1, p, ...bounds(p) }; });
    const tight = (u: number, v: number, y: number) => local.some((s) => s.y0 < y + 2 && s.y1 > y + 0.62
      && u > s.u0 - 0.7 && u < s.u1 + 0.7 && v > s.v0 - 0.7 && v < s.v1 + 0.7 && distanceTo(s.p, u, v) < 0.7);
    // The gate hangs in one of the walls. Its squares are only closed while it is down.
    const gate = this.gate && h.plan.name === this.level.source.escape?.gate.house ? this.gate.outline.map(([x, z]) => h.local(x, z)) : null;
    const barred = (u: number, v: number) => !!gate && distanceTo(gate, u, v) < 0.7;
    f.y.fill(NaN);
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
      const u = u0 + c, v = v0 + r;
      let y = floorOn(h, storey, u, v);
      if (y === null && ground && !within(h, u, v)) y = this.floorAt(...h.place(u, v));
      if (y === null) { this.walls[first + i] = 1; continue; }
      f.y[i] = y;
      if (tight(u, v, y) || (ground && !within(h, u, v) && this.postsNear(...h.place(u, v)).some((p) => { const [x, z] = h.place(u, v); return Math.hypot(p.x - x, p.z - z) < p.r + 0.6; }))) this.walls[first + i] = 1;
      else if (barred(u, v)) this.walls[first + i] = 4;
    }
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
      const y = f.y[i], u = u0 + c, v = v0 + r;
      for (const [map, next, du, dv] of [[this.east, i + 1, 0.5, 0], [this.south, i + cols, 0, 0.5]] as const) {
        const other = f.y[next], off = du ? c === cols - 1 : r === rows - 1;
        if (off || Number.isNaN(y) || Number.isNaN(other) || Math.abs(other - y) > 0.95 || tight(u + du, v + dv, (y + other) / 2)) map[first + i] = 1;
        else if (barred(u + du, v + dv)) map[first + i] = 4;
      }
      if (this.walls[first + i] === 1) continue;
      // Out of the front door.
      if (ground && !within(h, u, v, 0.9) && within(h, u, v, DOORSTEP)) {
        const [x, z] = h.place(u, v);
        for (const dx of [-STEP, 0, STEP]) for (const dz of [-STEP, 0, STEP]) {
          const cell = this.outside(x + dx, z + dz);
          if (cell < 0 || this.walls[cell]) continue;
          const [p, q] = h.local(...this.centre(cell)), l = Math.hypot(p - u, q - v);
          if (l < 2.7 && [0.33, 0.67].every((k) => !tight(u + (p - u) * k, v + (q - v) * k, y))) this.join(first + i, cell);
        }
      }
      // Up the last step of the stairs.
      const above = this.floors[this.floors.indexOf(f) + 1];
      if (above?.house !== h || above.storey !== storey + 1) continue;
      const top = above.house.floors[above.storey].y;
      if (y > top - 0.6) this.ends.push([first + i, above, u, v]);
    }
    const mine = this.ends.filter(([, to]) => to === f);
    for (const [cell, , u, v] of mine) for (const [du, dv] of [[0, 0], ...NEIGHBOURS]) {
      const to = this.on(f, u + du, v + dv);
      if (to >= 0 && !this.walls[to]) this.join(cell, to);
    }
    this.ends = this.ends.filter(([, to]) => to !== f);
  }
  /** Squares at the top of stairs, until the floor above has been surveyed. */
  private ends: [cell: number, to: Floor, u: number, v: number][] = [];

  private join(a: number, b: number): void {
    for (const [p, q] of [[a, b], [b, a]]) this.links.set(p, [...this.links.get(p) ?? [], q]);
  }

  /** The walls that may stand in a rectangle. Some may be named twice. */
  private *around(x0: number, z0: number, x1: number, z1: number): Generator<Solid> {
    for (let i = Math.floor(x0 / BLOCK); i <= Math.floor(x1 / BLOCK); i++) for (let k = Math.floor(z0 / BLOCK); k <= Math.floor(z1 / BLOCK); k++) {
      yield* this.blocks.get(i * 4096 + k) ?? [];
    }
  }

  /** Every post within a few metres of a place, and some more. */
  private postsNear(x: number, z: number): Level['posts'] {
    return this.posts.get(Math.floor(x / GROUP) * 4096 + Math.floor(z / GROUP)) ?? [];
  }

  private floorOf(cell: number): Floor { let n = this.floors.length - 1; while (cell < this.floors[n].first) n--; return this.floors[n]; }

  private centre(cell: number): Spot {
    if (cell >= this.outdoors) {
      const f = this.floorOf(cell), i = cell - f.first;
      return f.house.place(f.u0 + (i % f.cols), f.v0 + Math.floor(i / f.cols));
    }
    const { x0, z0 } = this.level.bounds;
    return [x0 + ((cell % this.cols) + 0.5) * STEP, z0 + (Math.floor(cell / this.cols) + 0.5) * STEP];
  }

  private heightOf(cell: number): number | undefined {
    if (cell < this.outdoors) return undefined;
    const f = this.floorOf(cell);
    return f.y[cell - f.first];
  }

  private outside(x: number, z: number): number {
    const col = Math.floor((x - this.level.bounds.x0) / STEP), row = Math.floor((z - this.level.bounds.z0) / STEP);
    return col < 0 || row < 0 || col >= this.cols || row >= this.rows ? -1 : row * this.cols + col;
  }

  private on(f: Floor, u: number, v: number): number {
    const c = Math.round(u) - f.u0, r = Math.round(v) - f.v0;
    return c < 0 || r < 0 || c >= f.cols || r >= f.rows ? -1 : f.first + r * f.cols + c;
  }

  /** The building at a place, if it can be walked into. */
  houseAt(x: number, z: number, more = 0): House | null {
    for (const h of this.houses) if (Math.abs(h.middle[0] - x) < h.reach + 1 + more && Math.abs(h.middle[1] - z) < h.reach + 1 + more && within(h, ...h.local(x, z), more)) return h;
    return null;
  }

  /** The squares of the floor that somebody at height y is on, or null outdoors. */
  private floorNear(x: number, z: number, y?: number): Floor | null {
    if (!this.houses.length) return null;
    const h = this.houseAt(x, z, 0.5);
    if (!h) return null;
    const storey = y === undefined ? -(h.plan.lowest ?? 0) : storeyOf(h, y, ...h.local(x, z));
    return this.floors.find((f) => f.house === h && f.storey === storey) ?? null;
  }

  /**
   * Number of the path-finding square at a place, or -1 outside the level. In a building `y` tells the floors apart;
   * without it, it is the one at street level.
   */
  cellAt(x: number, z: number, y?: number): number {
    const f = this.floorNear(x, z, y);
    if (!f) {
      // The square outdoors may be closed because its middle is on the doorstep. Whoever stands on its edge still belongs to the house.
      const out = this.outside(x, z), h = this.houses.length ? this.houseAt(x, z, this.free(out) ? DOORSTEP : DOORSTEP + 0.45) : null, porch = h && this.floors.find((o) => o.house === h && o.storey === -(h.plan.lowest ?? 0));
      const near = porch ? this.on(porch, ...h.local(x, z)) : -1;
      return near >= 0 && this.free(near) ? near : out;
    }
    const [u, v] = f.house.local(x, z), cell = this.on(f, u, v);
    // Half way up the stairs the squares still belong to the floor below.
    if (y !== undefined && f.storey > 0 && (cell < 0 || Number.isNaN(f.y[cell - f.first]))) {
      const below = this.floors[this.floors.indexOf(f) - 1], other = this.on(below, u, v);
      if (other >= 0 && !Number.isNaN(below.y[other - below.first])) return other;
    }
    return cell;
  }

  private free(cell: number): boolean {
    return cell >= 0 && (this.walls[cell] === 0 || (this.walls[cell] === 2 && !this.doorShut) || (this.walls[cell] === 4 && !this.gateShut) || this.lets(this.walls[cell]));
  }

  private lets(mark: number): boolean { return mark >= 8 && !this.barred[mark - 8]; }
  /** Changes whenever a door opens or shuts, so that ways are worked out again. */
  get doors(): string { return `${this.doorShut}/${this.gateShut}/${this.barred.join()}`; }

  /** Whether a body fits through the border between two squares that share a side, or that stairs or a door join. */
  private open(a: number, b: number): boolean {
    if (a >= this.outdoors || b >= this.outdoors) {
      if (this.links.get(a)?.includes(b)) return true;
      if (a < this.outdoors || b < this.outdoors) return false;
      const f = this.floorOf(a), low = Math.min(a, b);
      if (this.floorOf(b) !== f) return false;
      const step = Math.abs(a - b);
      const border = step === 1 && (low - f.first) % f.cols !== f.cols - 1 ? this.east[low] : step === f.cols ? this.south[low] : 1;
      return border === 0 || (border === 4 && !this.gateShut);
    }
    const low = Math.min(a, b);
    const border = Math.abs(a - b) === 1 ? this.east[low] : this.south[low];
    return border === 0 || (border === 2 && !this.doorShut) || this.lets(border);
  }

  private *shut(): Generator<Solid> {
    if (this.doorShut && !this.level.source.tasks) yield this.door;
    if (this.gateShut && this.gate) yield this.gate;
    if (this.domeShut) yield* this.dome;
    for (let i = 0; i < this.bars.length; i++) if (this.barred[i]) yield this.bars[i];
    yield* this.thrown;
  }

  /** Puts up a low wall `long` metres long, across the direction `turn`. Somebody may jump over it. */
  throwUp(x: number, z: number, y: number, turn: number, long: number, high: number, thick = 0.5): Solid {
    const ax = Math.cos(turn) * long / 2, az = -Math.sin(turn) * long / 2, nx = -Math.sin(turn) * thick / 2, nz = -Math.cos(turn) * thick / 2;
    const outline: Spot[] = [[x + ax + nx, z + az + nz], [x - ax + nx, z - az + nz], [x - ax - nx, z - az - nz], [x + ax - nx, z + az - nz]];
    const wall = boxed({ outline, y0: y - 0.3, y1: y + high, base: y, side: 'brick' as Prism['side'], tint: [1, 1, 1] as Prism['tint'], hop: true });
    this.thrown.push(wall);
    return wall;
  }

  /** The squares that can be walked to from this one in a single step. */
  private readonly found: number[] = [];
  private steps(cell: number): number[] {
    const { found } = this;
    found.length = 0;
    const f = cell >= this.outdoors ? this.floorOf(cell) : null, cols = f ? f.cols : this.cols, i = f ? cell - f.first : cell, size = f ? cols * f.rows : this.outdoors, col = i % cols;
    for (const [dc, dr] of NEIGHBOURS) {
      if (col + dc < 0 || col + dc >= cols) continue;
      const n = i + dc + dr * cols, next = n + (f ? f.first : 0);
      if (n >= 0 && n < size && this.free(next) && this.open(cell, next)) found.push(next);
    }
    const more = this.links.get(cell);
    if (more) found.push(...more);
    return found;
  }

  /**
   * Height of whatever a foot would stand on: stairs, a platform or the ground. Where floors lie above each other, `from`
   * is the height that somebody comes from; without it, the floor at street level counts.
   */
  floorAt(x: number, z: number, from?: number): number {
    if (this.inStairwell(x, z)) for (const h of this.hollows) if (inside(h.outline, x, z)) return h.y;
    const house = this.houses.length ? this.houseAt(x, z) : null;
    if (house) {
      const [u, v] = house.local(x, z), reach = (from ?? house.base) + RISE;
      let best = -Infinity, lowest = Infinity;
      for (let n = 0; n < house.floors.length; n++) {
        const y = floorOn(house, n, u, v);
        if (y === null) continue;
        lowest = Math.min(lowest, y);
        if (y <= reach) best = Math.max(best, y);
      }
      if (best > -Infinity) return best;
      if (lowest < Infinity) return lowest;
    }
    let y = this.level.ground.at(x, z);
    for (const d of this.decks) if (d.y > y && !(d.upper && (from === undefined || d.y > from + RISE)) && x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && inside(d.outline, x, z)) y = d.y;
    return y;
  }

  /** On the stairs that lead down from the pump station. */
  inStairwell(x: number, z: number): boolean {
    return Math.hypot(x - this.level.exit.x, z - this.level.exit.z) < 9 && this.hollows.some((h) => inside(h.outline, x, z));
  }

  /** Whether a point on the ground, or at another height, is inside something solid. */
  isBlocked(x: number, z: number, y?: number): boolean {
    const hits = (s: Solid) => (y === undefined ? s.y0 < s.base + 1 && s.y1 > s.base + 0.6 : s.y0 < y + 1 && s.y1 > y + 0.62) && inside(s.outline, x, z);
    for (const s of this.around(x, z, x, z)) if (hits(s)) return true;
    for (const s of this.shut()) if (hits(s)) return true;
    return false;
  }

  /** The lowest thing overhead of somebody whose floor is at height `feet`. */
  ceilingAt(x: number, z: number, r: number, feet: number): number {
    let y = Infinity;
    for (const s of this.around(x - r, z - r, x + r, z + r)) if (s.y0 >= feet + 2.2 && s.y0 < y && distanceTo(s.outline, x, z) < r - 0.05) y = s.y0;
    return y;
  }

  /** The highest low thing under a round body in the air, or under one that stands on such a thing already. */
  perchAt(x: number, z: number, r: number, { y, most }: Aloft): Perch | null {
    let best: Solid | null = null;
    for (const s of [...this.around(x - r, z - r, x + r, z + r), ...this.thrown]) {
      if (s.hop && s.y1 <= y + LEDGE && s.y1 <= most && (!best || s.y1 > best.y1) && distanceTo(s.outline, x, z) < r - 0.02) best = s;
    }
    if (!best) return null;
    const within = inside(best.outline, x, z);
    if (within && !best.open) return { y: best.y1, off: null };
    // Nobody balances on an edge or on a rail.
    let far = Infinity, off: Spot = [1, 0];
    best.outline.forEach((a, i) => {
      const [px, pz] = nearestOn(a, best!.outline[(i + 1) % best!.outline.length], x, z), d = Math.hypot(x - px, z - pz);
      if (d < far && d > 1e-6) { far = d; off = within ? [(px - x) / d, (pz - z) / d] : [(x - px) / d, (z - pz) / d]; }
    });
    return { y: best.y1, off };
  }

  /**
   * Moves a round body and slides it along anything it touches. `feet` is the height of its floor. In a jump `aloft` lets it
   * pass over what is marked as low; everything else stops it as if it still walked, so that no jump leads over a fence.
   */
  move(x: number, z: number, dx: number, dz: number, r: number, feet: number, aloft?: Aloft): { x: number; z: number } {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.4)));
    const reach = r + 3;
    const near: Solid[] = [];
    const take = (s: Solid) => {
      if (aloft && s.hop && s.y1 <= aloft.y + LEDGE && s.y1 <= aloft.most) return;
      // Seen from below it is a barrier, even if the jump began higher up. The edge of the floor that was left is none.
      const barrier = !!aloft && s.y0 < feet + 2.2 && (s.house || this.level.inside ? s.y1 > aloft.below + 0.62 && s.y1 > aloft.last + 0.1 : s.y1 > aloft.below + FENCE);
      const lintel = !!aloft && s.y0 >= feet + 2.2 && s.y0 < aloft.y + HEAD - 0.01 && s.y1 > aloft.y;
      if ((barrier || lintel || (s.y0 < feet + 2.2 && s.y1 > feet + 0.62)) && x > s.x0 - reach && x < s.x1 + reach && z > s.z0 - reach && z < s.z1 + reach && !near.includes(s)) near.push(s);
    };
    for (const s of this.around(x - reach, z - reach, x + reach, z + reach)) take(s);
    for (const s of this.shut()) take(s);
    const posts = this.postsNear(x, z).filter((p) => Math.abs(p.x - x) < reach + p.r && Math.abs(p.z - z) < reach + p.r);
    for (let i = 0; i < steps; i++) {
      x += dx / steps;
      z += dz / steps;
      for (const p of posts) {
        const ox = x - p.x, oz = z - p.z, d = Math.hypot(ox, oz);
        if (d < p.r + r && d > 1e-6) {
          x = p.x + (ox / d) * (p.r + r);
          z = p.z + (oz / d) * (p.r + r);
        }
      }
      // Several passes settle inside corners.
      for (let pass = 0; pass < 3; pass++) for (const s of near) {
        let best = Infinity, bx = 0, bz = 0;
        for (let k = 0; k < s.outline.length; k++) {
          const [px, pz] = nearestOn(s.outline[k], s.outline[(k + 1) % s.outline.length], x, z);
          const d = Math.hypot(x - px, z - pz);
          if (d < best) { best = d; bx = px; bz = pz; }
        }
        const within = inside(s.outline, x, z);
        if ((!within && best >= r) || best < 1e-6) continue;
        // From inside, the way out is through the nearest wall.
        const k = within ? -r / best : r / best;
        x = bx + (x - bx) * k;
        z = bz + (z - bz) * k;
      }
    }
    return { x, z };
  }

  /** First surface hit by a ray. The direction must be normalised. */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): RayHit | null {
    let t = max, nx = 0, ny = 0, nz = 0, found = false;
    const take = (at: number, x: number, y: number, z: number) => {
      if (at < 0 || at > t) return;
      t = at; nx = x; ny = y; nz = z; found = true;
    };
    const ex = ox + dx * max, ez = oz + dz * max;
    const lx = Math.min(ox, ex), hx = Math.max(ox, ex), lz = Math.min(oz, ez), hz = Math.max(oz, ez);
    const test = (s: Solid) => {
      if (s.open || s.x1 < lx || s.x0 > hx || s.z1 < lz || s.z0 > hz) return;
      for (let i = 0; i < s.outline.length; i++) {
        const [ax, az] = s.outline[i], [bx, bz] = s.outline[(i + 1) % s.outline.length];
        const wx = bx - ax, wz = bz - az;
        const cross = dx * wz - dz * wx;
        if (Math.abs(cross) < 1e-9) continue;
        const at = ((ax - ox) * wz - (az - oz) * wx) / cross;
        const k = ((ax - ox) * dz - (az - oz) * dx) / cross;
        const y = oy + dy * at;
        if (k < 0 || k > 1 || y < s.y0 || y > s.y1) continue;
        const l = Math.hypot(wx, wz), facing = cross > 0 ? -1 : 1;
        take(at, (wz / l) * facing, 0, (-wx / l) * facing);
      }
      const face = dy < 0 ? s.y1 : s.y0;
      if (dy !== 0) {
        const at = (face - oy) / dy;
        if (at >= 0 && at < t && inside(s.outline, ox + dx * at, oz + dz * at)) take(at, 0, -Math.sign(dy), 0);
      }
    };
    // From square to square along the ray, until something has been hit before the next one begins.
    const flat = Math.hypot(dx, dz), pace = flat < 1e-6 ? Infinity : (BLOCK * 0.5) / flat;
    let ci = NaN, ck = NaN;
    for (let s = 0; s <= max && s <= t + pace; s += pace) {
      const x = ox + dx * s, z = oz + dz * s, i = Math.floor(x / BLOCK), k = Math.floor(z / BLOCK);
      // Half a square at a time can only miss a corner, so the neighbours that lie between are looked at as well.
      const seen: number[] = [i * 4096 + k];
      if (!Number.isNaN(ci) && ci !== i && ck !== k) seen.push(ci * 4096 + k, i * 4096 + ck);
      if (!(ci === i && ck === k)) for (const key of seen) for (const b of this.blocks.get(key) ?? []) test(b);
      ci = i; ck = k;
    }
    // The last stretch may end in one more square.
    if (flat > 1e-6) for (const b of this.around(ex, ez, ex, ez)) test(b);
    for (const s of this.shut()) test(s);
    const ground = this.hitGround(ox, oy, oz, dx, dy, dz, t);
    if (ground !== null) {
      const x = ox + dx * ground, z = oz + dz * ground;
      const n = this.houseAt(x, z) || this.floorAt(x, z, oy + dy * ground) > this.level.ground.at(x, z) + 0.01 ? { x: 0, y: 1, z: 0 } : this.level.ground.normal(x, z);
      take(ground, n.x, n.y, n.z);
    }
    return found ? { t, x: ox + dx * t, y: oy + dy * t, z: oz + dz * t, nx, ny, nz } : null;
  }

  /** Walks along a ray until it is below the floor, then closes in on the exact place. */
  private hitGround(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number | null {
    const top = this.level.ground.top + (this.houses.length ? 5 : 0);
    let from = 0;
    if (oy > top) {
      if (dy >= 0) return null;
      from = (top - oy) / dy;
    }
    // Inside a building the floors above the lowest are solid slabs, which the ray has met already.
    const above = (t: number) => { const y = oy + dy * t; return y - this.floorAt(ox + dx * t, oz + dz * t, y - RISE + 0.3); };
    if (from > max) return null;
    if (above(from) < 0) return dy < 0 ? from : null;
    for (let a = from; a < max;) {
      const b = Math.min(max, a + 0.6);
      if (above(b) < 0) {
        let low = a, high = b;
        for (let i = 0; i < 9; i++) { const m = (low + high) / 2; if (above(m) < 0) high = m; else low = m; }
        return low;
      }
      if (dy > 0 && oy + dy * b > top) return null;
      a = b;
    }
    return null;
  }

  canSee(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.hypot(dx, dy, dz);
    return d < 1e-3 || this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05) === null;
  }

  /** The nearest square where a body fits, for things that hug a wall. */
  private freeCellNear(x: number, z: number, y?: number): number {
    let best = -1, far = Infinity;
    const f = this.floorNear(x, z, y), step = f ? 1 : STEP, reach = f ? 3 : 2, [u, v] = f ? f.house.local(x, z) : [0, 0];
    for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) {
      const cell = f ? this.on(f, u + a, v + b) : this.outside(x + a * step, z + b * step);
      if (!this.free(cell)) continue;
      const [cx, cz] = this.centre(cell), cy = this.heightOf(cell);
      // Better a little farther away than on the other side of a wall.
      const wall = f && !this.canSee(x, (y ?? f.house.base) + 1.4, z, cx, (cy ?? y ?? 0) + 1.4, cz) ? 6 : 0, d = Math.hypot(cx - x, cz - z) + wall;
      if (d < far) { far = d; best = cell; }
    }
    return best;
  }

  /** Walking distance in squares from everywhere to the target; -1 where there is no way. */
  distancesTo(x: number, z: number, avoid: { x: number; z: number; y?: number }[] = [], limit = 30000, y?: number, into?: Int16Array): Int16Array {
    // A long level has millions of squares, so whoever asks often lends the same list again.
    const dist = (into?.length === this.walls.length ? into : new Int16Array(this.walls.length)).fill(-1);
    const start = this.freeCellNear(x, z, y);
    if (start < 0) return dist;
    const shut = new Set<number>();
    for (const a of avoid) {
      const f = this.floorNear(a.x, a.z, a.y);
      if (f) {
        const [u, v] = f.house.local(a.x, a.z);
        for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (Math.hypot(p, q) < 2.1) shut.add(this.on(f, u + p, v + q));
        continue;
      }
      for (let dz = -STEP; dz <= STEP; dz += STEP) for (let dx = -STEP; dx <= STEP; dx += STEP) {
        const cell = this.outside(a.x + dx, a.z + dz);
        if (cell < 0) continue;
        const [cx, cz] = this.centre(cell);
        if (Math.hypot(cx - a.x, cz - a.z) < 2) shut.add(cell);
      }
    }
    const { queue } = this;
    let head = 0, tail = 0;
    dist[start] = 0;
    queue[tail++] = start;
    while (head < tail) {
      const here = queue[head++];
      if (dist[here] >= limit) break;
      for (const next of this.steps(here)) {
        if (dist[next] !== -1 || shut.has(next)) continue;
        dist[next] = dist[here] + 1;
        queue[tail++] = next;
      }
    }
    return dist;
  }

  /** Whether a body, not only its middle, can walk a straight line. `ay` tells which floor it starts on. */
  clear(ax: number, az: number, bx: number, bz: number, ay?: number): boolean {
    const l = Math.hypot(bx - ax, bz - az) || 1, n = Math.ceil(l / 0.5);
    // Thin trunks can stand between the middles of two squares.
    for (let i = 1; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      if (this.postsNear(x, z).some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.6)) return false;
    }
    for (const side of [0, -0.45, 0.45]) {
      const ox = (-(bz - az) / l) * side, oz = ((bx - ax) / l) * side;
      let last = -1, y = ay;
      for (let i = 0; i <= n; i++) {
        const x = ax + ox + ((bx - ax) * i) / n, z = az + oz + ((bz - az) * i) / n;
        if (y !== undefined && this.houses.length) y = this.floorAt(x, z, y);
        const cell = this.cellAt(x, z, y);
        if (!this.free(cell)) return false;
        if (last >= 0 && cell !== last && !this.joined(last, cell)) return false;
        last = cell;
      }
    }
    return true;
  }

  /** As `open`, but also for squares that only share a corner: then both ways round must be open. */
  private joined(a: number, b: number): boolean {
    if (a >= this.outdoors || b >= this.outdoors) {
      if (this.open(a, b)) return true;
      if (a < this.outdoors || b < this.outdoors) return false;
      const f = this.floorOf(a);
      if (this.floorOf(b) !== f) return false;
      const row = Math.floor((b - f.first) / f.cols) - Math.floor((a - f.first) / f.cols), col = b - a - row * f.cols;
      return Math.abs(row) === 1 && Math.abs(col) === 1 && [a + col, a + row * f.cols].every((via) => this.free(via) && this.open(a, via) && this.open(via, b));
    }
    const row = Math.floor(b / this.cols) - Math.floor(a / this.cols), col = b - a - row * this.cols;
    if (row === 0 || col === 0) return this.open(a, b);
    return [a + col, a + row * this.cols].every((via) => this.free(via) && this.open(a, via) && this.open(via, b));
  }

  /** The farthest place on the way to the target of `dist` that can be walked to in a straight line. */
  nextStep(x: number, z: number, dist: Int16Array, y?: number): { x: number; z: number; y?: number } | null {
    let cell = this.cellAt(x, z, y);
    if (!this.free(cell) || dist[cell] < 0) cell = this.freeCellNear(x, z, y);
    if (cell < 0 || dist[cell] < 0) return null;
    let [bx, bz] = this.centre(cell), by = this.heightOf(cell);
    for (let i = 0; i < 6 && dist[cell] > 0; i++) {
      const next = this.steps(cell).find((n) => dist[n] === dist[cell] - 1);
      if (next === undefined) break;
      cell = next;
      const [cx, cz] = this.centre(cell);
      if (i > 0 && !this.clear(x, z, cx, cz, y)) break;
      bx = cx; bz = cz; by = this.heightOf(cell);
    }
    return { x: bx, z: bz, y: by ?? (this.houses.length ? this.floorAt(bx, bz) : y) };
  }
}

function bounds(p: Spot[]): { u0: number; u1: number; v0: number; v1: number } {
  const us = p.map((o) => o[0]), vs = p.map((o) => o[1]);
  return { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
}
