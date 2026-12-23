import type { Level } from '../level/city';
import { distanceTo, inside, nearestOn, type Deck, type Prism, type Spot } from '../level/shapes';

export interface RayHit { t: number; x: number; y: number; z: number; nx: number; ny: number; nz: number }
interface Box { x0: number; z0: number; x1: number; z1: number }
type Solid = Prism & Box;

/** Size of the squares used for path-finding. */
const STEP = 2;
/** Size of the squares that posts are sorted into. */
const GROUP = 8;
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function boxed<T extends { outline: Spot[] }>(p: T): T & Box {
  const xs = p.outline.map((o) => o[0]), zs = p.outline.map((o) => o[1]);
  return { ...p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

/** Walking, seeing and path-finding in a city. No graphics in here. */
export class Terrain {
  private readonly solids: Solid[];
  private readonly decks: (Deck & Box)[];
  private readonly hollows: Level['hollows'];
  private readonly door: Solid;
  private readonly cols: number;
  private readonly rows: number;
  /** 1 where a body does not fit, 2 in the doorway. */
  private readonly walls: Uint8Array;
  /** The same for the borders to the next square east and south: a fence is thin enough to fit between two centres. */
  private readonly east: Uint8Array;
  private readonly south: Uint8Array;
  private readonly queue: Int32Array;
  /** Trunks, cars and lamps by the square they are near, because a forest has thousands of them. */
  private readonly posts = new Map<number, Level['posts']>();
  doorShut = true;

  constructor(readonly level: Level) {
    const b = level.bounds;
    this.door = boxed(level.door);
    this.decks = level.decks.map(boxed);
    this.hollows = level.hollows;
    this.solids = level.prisms.map(boxed).filter((s) => s.x1 > b.x0 && s.x0 < b.x1 && s.z1 > b.z0 && s.z0 < b.z1);
    this.cols = Math.ceil((b.x1 - b.x0) / STEP);
    this.rows = Math.ceil((b.z1 - b.z0) / STEP);
    this.walls = new Uint8Array(this.cols * this.rows);
    this.east = new Uint8Array(this.walls.length);
    this.south = new Uint8Array(this.walls.length);
    this.queue = new Int32Array(this.walls.length);
    const mark = (x0: number, z0: number, x1: number, z1: number, value: number, tight: (x: number, z: number) => boolean) => {
      const at = (n: number, from: number, size: number) => Math.max(0, Math.min(size - 1, Math.floor((n - from) / STEP)));
      for (let row = at(z0 - 2, b.z0, this.rows); row <= at(z1 + 1, b.z0, this.rows); row++) {
        for (let col = at(x0 - 2, b.x0, this.cols); col <= at(x1 + 1, b.x0, this.cols); col++) {
          const cell = row * this.cols + col;
          const [x, z] = this.centre(cell);
          if (!this.walls[cell] && tight(x, z)) this.walls[cell] = value;
          if (!this.east[cell] && tight(x + STEP / 2, z)) this.east[cell] = value;
          if (!this.south[cell] && tight(x, z + STEP / 2)) this.south[cell] = value;
        }
      }
    };
    const wall = (s: Solid, value: number) => {
      if (s.y0 < s.base + 2 && s.y1 > s.base + 0.6) mark(s.x0, s.z0, s.x1, s.z1, value, (x, z) => distanceTo(s.outline, x, z) < 0.7);
    };
    for (const s of this.solids) wall(s, 1);
    for (const p of level.posts) mark(p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r, 1, (x, z) => Math.hypot(p.x - x, p.z - z) < p.r + 0.6);
    wall(this.door, 2);
    for (const p of level.posts) {
      const reach = p.r + 5, at = (n: number) => Math.floor(n / GROUP);
      for (let i = at(p.x - reach); i <= at(p.x + reach); i++) for (let k = at(p.z - reach); k <= at(p.z + reach); k++) {
        const key = i * 4096 + k, list = this.posts.get(key);
        if (list) list.push(p); else this.posts.set(key, [p]);
      }
    }
  }

  /** Every post within a few metres of a place, and some more. */
  private postsNear(x: number, z: number): Level['posts'] {
    return this.posts.get(Math.floor(x / GROUP) * 4096 + Math.floor(z / GROUP)) ?? [];
  }

  private centre(cell: number): Spot {
    const { x0, z0 } = this.level.bounds;
    return [x0 + ((cell % this.cols) + 0.5) * STEP, z0 + (Math.floor(cell / this.cols) + 0.5) * STEP];
  }

  /** Number of the path-finding square at a place, or -1 outside the level. */
  cellAt(x: number, z: number): number {
    const col = Math.floor((x - this.level.bounds.x0) / STEP), row = Math.floor((z - this.level.bounds.z0) / STEP);
    return col < 0 || row < 0 || col >= this.cols || row >= this.rows ? -1 : row * this.cols + col;
  }

  private free(cell: number): boolean {
    return cell >= 0 && (this.walls[cell] === 0 || (this.walls[cell] === 2 && !this.doorShut));
  }

  /** Whether a body fits through the border between two squares that share a side. */
  private open(a: number, b: number): boolean {
    const low = Math.min(a, b);
    const border = Math.abs(a - b) === 1 ? this.east[low] : this.south[low];
    return border === 0 || (border === 2 && !this.doorShut);
  }

  /** Height of whatever a foot would stand on: stairs, a platform or the ground. */
  floorAt(x: number, z: number): number {
    if (this.inStairwell(x, z)) for (const h of this.hollows) if (inside(h.outline, x, z)) return h.y;
    let y = this.level.ground.at(x, z);
    for (const d of this.decks) if (d.y > y && x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && inside(d.outline, x, z)) y = d.y;
    return y;
  }

  /** On the stairs that lead down from the pump station. */
  inStairwell(x: number, z: number): boolean {
    return Math.hypot(x - this.level.exit.x, z - this.level.exit.z) < 9 && this.hollows.some((h) => inside(h.outline, x, z));
  }

  private *bodies(): Generator<Solid> {
    yield* this.solids;
    if (this.doorShut) yield this.door;
  }

  /** Whether a point on the ground is inside something solid. */
  isBlocked(x: number, z: number): boolean {
    for (const s of this.bodies()) if (s.y0 < s.base + 1 && s.y1 > s.base + 0.6 && inside(s.outline, x, z)) return true;
    return false;
  }

  /** Moves a round body and slides it along anything it touches. */
  move(x: number, z: number, dx: number, dz: number, r: number, feet: number): { x: number; z: number } {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.4)));
    const reach = r + 3;
    const near: Solid[] = [];
    for (const s of this.bodies()) {
      if (s.y0 < feet + 2.2 && s.y1 > feet + 0.6 && x > s.x0 - reach && x < s.x1 + reach && z > s.z0 - reach && z < s.z1 + reach) near.push(s);
    }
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
    for (const s of this.bodies()) {
      if (s.open || s.x1 < lx || s.x0 > hx || s.z1 < lz || s.z0 > hz) continue;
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
    }
    const ground = this.hitGround(ox, oy, oz, dx, dy, dz, t);
    if (ground !== null) {
      const x = ox + dx * ground, z = oz + dz * ground;
      const n = this.floorAt(x, z) > this.level.ground.at(x, z) + 0.01 ? { x: 0, y: 1, z: 0 } : this.level.ground.normal(x, z);
      take(ground, n.x, n.y, n.z);
    }
    return found ? { t, x: ox + dx * t, y: oy + dy * t, z: oz + dz * t, nx, ny, nz } : null;
  }

  /** Walks along a ray until it is below the floor, then closes in on the exact place. */
  private hitGround(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number | null {
    const { top } = this.level.ground;
    let from = 0;
    if (oy > top) {
      if (dy >= 0) return null;
      from = (top - oy) / dy;
    }
    const above = (t: number) => oy + dy * t - this.floorAt(ox + dx * t, oz + dz * t);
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
  private freeCellNear(x: number, z: number): number {
    let best = -1, far = Infinity;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const cell = this.cellAt(x + dx * STEP, z + dz * STEP);
      if (!this.free(cell)) continue;
      const [cx, cz] = this.centre(cell);
      const d = Math.hypot(cx - x, cz - z);
      if (d < far) { far = d; best = cell; }
    }
    return best;
  }

  /** Walking distance in squares from everywhere to the target; -1 where there is no way. */
  distancesTo(x: number, z: number, avoid: { x: number; z: number }[] = [], limit = 30000): Int16Array {
    const dist = new Int16Array(this.walls.length).fill(-1);
    const start = this.freeCellNear(x, z);
    if (start < 0) return dist;
    const shut = new Set<number>();
    for (const a of avoid) {
      for (let dz = -STEP; dz <= STEP; dz += STEP) for (let dx = -STEP; dx <= STEP; dx += STEP) {
        const cell = this.cellAt(a.x + dx, a.z + dz);
        if (cell < 0) continue;
        const [cx, cz] = this.centre(cell);
        if (Math.hypot(cx - a.x, cz - a.z) < 2) shut.add(cell);
      }
    }
    const { queue, cols } = this;
    let head = 0, tail = 0;
    dist[start] = 0;
    queue[tail++] = start;
    while (head < tail) {
      const here = queue[head++];
      if (dist[here] >= limit) break;
      const col = here % cols;
      for (const [dc, dr] of NEIGHBOURS) {
        if (col + dc < 0 || col + dc >= cols) continue;
        const next = here + dc + dr * cols;
        if (next >= dist.length || dist[next] !== -1 || !this.free(next) || !this.open(here, next) || shut.has(next)) continue;
        dist[next] = dist[here] + 1;
        queue[tail++] = next;
      }
    }
    return dist;
  }

  /** Whether a body, not only its middle, can walk a straight line. */
  private clear(ax: number, az: number, bx: number, bz: number): boolean {
    const l = Math.hypot(bx - ax, bz - az) || 1, n = Math.ceil(l / 0.5);
    // Thin trunks can stand between the middles of two squares.
    for (let i = 1; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      if (this.postsNear(x, z).some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.6)) return false;
    }
    for (const side of [0, -0.5, 0.5]) {
      const ox = (-(bz - az) / l) * side, oz = ((bx - ax) / l) * side;
      let last = -1;
      for (let i = 0; i <= n; i++) {
        const cell = this.cellAt(ax + ox + ((bx - ax) * i) / n, az + oz + ((bz - az) * i) / n);
        if (!this.free(cell)) return false;
        if (last >= 0 && cell !== last && !this.joined(last, cell)) return false;
        last = cell;
      }
    }
    return true;
  }

  /** As `open`, but also for squares that only share a corner: then both ways round must be open. */
  private joined(a: number, b: number): boolean {
    const row = Math.floor(b / this.cols) - Math.floor(a / this.cols), col = b - a - row * this.cols;
    if (row === 0 || col === 0) return this.open(a, b);
    return [a + col, a + row * this.cols].every((via) => this.free(via) && this.open(a, via) && this.open(via, b));
  }

  /** The farthest place on the way to the target of `dist` that can be walked to in a straight line. */
  nextStep(x: number, z: number, dist: Int16Array): { x: number; z: number } | null {
    let cell = this.cellAt(x, z);
    if (!this.free(cell) || dist[cell] < 0) cell = this.freeCellNear(x, z);
    if (cell < 0 || dist[cell] < 0) return null;
    let [bx, bz] = this.centre(cell);
    for (let i = 0; i < 6 && dist[cell] > 0; i++) {
      const next = NEIGHBOURS.map(([dc, dr]) => cell + dc + dr * this.cols).find((n) => dist[n] === dist[cell] - 1 && this.open(cell, n));
      if (next === undefined) break;
      cell = next;
      const [cx, cz] = this.centre(cell);
      if (i > 0 && !this.clear(x, z, cx, cz)) break;
      bx = cx; bz = cz;
    }
    return { x: bx, z: bz };
  }
}
