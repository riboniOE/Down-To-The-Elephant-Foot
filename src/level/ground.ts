import { seeded } from '../random';
import { distanceTo, inside, nearestOn, project, rimTo, type Spot } from './shapes';

/** Land heights on a square grid, in metres above the central square. */
export interface Heights { from: number; step: number; side: number; v: number[] }

/** An earth bank that carries a road up to a bridge and down again. */
export interface Bank {
  line: Spot[];
  /** Height above the land at places along the line, both in metres. */
  rise: [s: number, height: number][];
  /** Between these two places the road is on the bridge and the land stays low. */
  gap: [from: number, to: number];
  /** Half the width of the level top. */
  half: number;
}

/** Everything that shapes the ground. */
export interface GroundPlan {
  heights: Heights;
  bounds: { x0: number; z0: number; x1: number; z1: number };
  /** Streets and paths, with their width. */
  roads: { width: number; p: Spot[] }[];
  /** Paved areas, and the lawns with a stone edge that lie inside them. */
  paving: Spot[][];
  beds: Spot[][];
  buildings: Spot[][];
  ditches: Spot[][];
  basins: Spot[][];
  /** Wide water between banks. */
  channel?: Spot[];
  sludge: Spot[][];
  /** Places that have to be level, because something wide stands there. */
  pads: { at: Spot; r: number }[];
  /** Shallow bowls pressed into the ground by anomalies. */
  bowls: Spot[];
  bank?: Bank;
  /** Long mounds over filled trenches. */
  ridges?: Spot[][];
  /** Buildings with rooms inside: the shapes they stand on, and how far their floor lies above the land. */
  houses?: { outline: Spot[][]; raise: number }[];
  /** The fence. Far outside it the ground has no small bumps. */
  edge?: Spot[];
  /** Places that heaps and potholes must leave alone. */
  keep: Spot[];
}

export interface Water { x: number; z: number; r: number; y: number }
export interface Pond { outline: Spot[]; y: number }

/** Side of the ground squares near the player, in metres. */
export const CELL = 1;
/** The ground is cut into tiles of this many squares, so the grid is a whole number of them. */
export const TILE_CELLS = 48;
/** Streets wider than this have kerbs, lamps and potholes; narrower ones are footpaths. */
export const STREET = 4.5;
const FAR = 99;
/** How deep the water of a channel lies below its banks, how far down the bed is, and how wide the banks are. */
const WATERLINE = 2.6, BED = 4, BANK = 9;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** 0 below a, 1 above b, and a soft curve in between. */
export const smooth = (a: number, b: number, n: number): number => { const k = clamp((n - a) / (b - a)); return k * k * (3 - 2 * k); };
/** A smooth line through b and c, with a and d on either side. */
const curve = (a: number, b: number, c: number, d: number, t: number) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function hash(x: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Rolling random hills between -1 and 1, one every `size` metres or so. */
export function rolling(x: number, z: number, size: number): number {
  x /= size; z /= size;
  const i = Math.floor(x), k = Math.floor(z), fx = smooth(0, 1, x - i), fz = smooth(0, 1, z - k);
  return mix(mix(hash(i, k), hash(i + 1, k), fx), mix(hash(i, k + 1), hash(i + 1, k + 1), fx), fz) * 2 - 1;
}

/** The shape of the ground: the simulation walks on it and the graphics draw it, from the same numbers. */
export class Ground {
  readonly x0: number;
  readonly z0: number;
  readonly cols: number;
  readonly rows: number;
  /** Height of every grid corner, row by row. */
  readonly heights: Float32Array;
  /** Metres to the nearest street, paved place and wall at every grid corner; below zero inside them. */
  readonly street: Float32Array;
  readonly hard: Float32Array;
  readonly wall: Float32Array;
  readonly puddles: Water[] = [];
  readonly basins: Pond[] = [];
  readonly ponds: Pond[] = [];
  /** Heaps of rubble under moss. */
  readonly heaps: { x: number; z: number; r: number }[] = [];
  /** Large mounds where clean-up crews buried what was too hot to move. */
  readonly mounds: { x: number; z: number; r: number }[] = [];
  /** Height of the ground floor of each of the houses. */
  readonly floors: number[] = [];
  /** Whether a place is under the floor of a house, where no ground is drawn. */
  under(x: number, z: number): boolean {
    for (const { outline, x0, z0, x1, z1 } of this.covered) if (x > x0 && x < x1 && z > z0 && z < z1 && outline.some((o) => inside(o, x, z))) return true;
    return false;
  }
  private readonly covered: { outline: Spot[][]; x0: number; z0: number; x1: number; z1: number }[];
  /** No ground is higher than this. */
  readonly top: number;
  /** The box around the channel and its banks. */
  private readonly wet: [number, number, number, number] | null = null;

  constructor(private readonly plan: GroundPlan) {
    const size = TILE_CELLS * CELL, margin = 30, b = plan.bounds;
    this.covered = (plan.houses ?? []).map(({ outline }) => {
      const xs = outline.flatMap((o) => o.map((p) => p[0])), zs = outline.flatMap((o) => o.map((p) => p[1]));
      return { outline, x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
    });
    this.x0 = Math.floor((b.x0 - margin) / size) * size;
    this.z0 = Math.floor((b.z0 - margin) / size) * size;
    this.cols = (Math.ceil((b.x1 + margin) / size) * size - this.x0) / CELL;
    this.rows = (Math.ceil((b.z1 + margin) / size) * size - this.z0) / CELL;
    const n = (this.cols + 1) * (this.rows + 1);
    if (plan.channel) {
      const xs = plan.channel.map((p) => p[0]), zs = plan.channel.map((p) => p[1]);
      const banks = plan.channel.map(([x, z]) => this.land(x, z)).sort((p, q) => p - q);
      this.basins.push({ outline: plan.channel, y: banks[Math.floor(banks.length / 4)] - WATERLINE });
      this.wet = [Math.min(...xs) - BANK, Math.min(...zs) - BANK, Math.max(...xs) + BANK, Math.max(...zs) + BANK];
    }
    this.heights = new Float32Array(n);
    this.street = new Float32Array(n).fill(FAR);
    this.hard = new Float32Array(n).fill(FAR);
    this.wall = new Float32Array(n).fill(FAR);

    for (const r of plan.roads) {
      for (let i = 1; i < r.p.length; i++) this.nearLine(r.width > STREET ? this.street : this.hard, r.p[i - 1], r.p[i], r.width / 2);
    }
    for (const p of plan.paving) this.nearArea(this.hard, p, 5);
    const bed = new Float32Array(n).fill(FAR);
    for (const p of plan.beds) this.nearArea(bed, p, 3);
    for (let i = 0; i < n; i++) if (bed[i] < 3) this.hard[i] = Math.max(this.hard[i], -bed[i]);
    for (const p of [...plan.buildings, ...(plan.houses ?? []).flatMap((h) => h.outline)]) this.nearArea(this.wall, p, 8);
    const ditch = new Float32Array(n).fill(FAR);
    for (const d of plan.ditches) for (let i = 1; i < d.length; i++) this.nearLine(ditch, d[i - 1], d[i], 0);

    const bumpy = this.detail();
    this.each((i, x, z) => {
      const fine = bumpy(x, z);
      const street = this.street[i], hard = Math.min(this.hard[i], street);
      const soft = smooth(0.2, 4.5, hard), open = smooth(0.5, 6, this.wall[i]);
      let y = this.land(x, z);
      // Streets are higher in the middle, so that rain runs off, and lie a kerb lower than the rest.
      y += street < 0 ? Math.min(0.09, -street * 0.03) : 0.15 * smooth(0, 0.9, street);
      if (bed[i] < 0) y += 0.2;
      if (fine > 0) y += fine * soft * open * (rolling(x, z + 500, 38) * 0.55 + rolling(x, z, 15) * 0.7 + rolling(x + 300, z, 6) * 0.2 + rolling(x, z + 300, 2.3) * 0.07);
      // Roots and frost have lifted the slabs.
      if (fine > 0) y += fine * (1 - soft) * open * ((rolling(x, z + 900, 24) * 0.16 + rolling(x, z + 900, 7) * 0.1) + (street > 0 ? rolling(x + 900, z, 2.6) * 0.05 : 0));
      y -= 1.15 * (1 - smooth(0.4, 3.2, ditch[i])) * smooth(0, 3, hard) * open;
      this.heights[i] = y + this.raised(x, z);
    });
    const ridge = new Float32Array(n).fill(FAR);
    for (const [a, b] of plan.ridges ?? []) this.nearLine(ridge, a, b, 0);
    this.each((i, x, z) => { if (ridge[i] < 5) this.heights[i] += (2.1 + rolling(x, z, 5) * 0.25) * (1 - smooth(0.6, 5, ridge[i])); });

    for (const h of plan.houses ?? []) this.level(h);
    this.scatter();
    for (const [x, z] of plan.bowls) this.press(x, z, 3, 0.32, 0.5);
    for (const { at: [x, z], r } of plan.pads) {
      let sum = 0, count = 0;
      this.around(x, z, r, (i) => { sum += this.heights[i]; count++; });
      const level = sum / count;
      this.around(x, z, r + 4, (i, d) => { this.heights[i] = mix(level, this.heights[i], smooth(r, r + 4, d)); });
    }
    for (const outline of plan.basins) {
      const y = this.lowest(outline) - 0.28;
      this.basins.push({ outline, y });
      this.within(outline, 0, (i) => { this.heights[i] = y - 0.45; });
    }
    for (const outline of plan.sludge) {
      const y = this.lowest(outline) - 0.05;
      this.ponds.push({ outline, y });
      const rim = new Float32Array(n).fill(FAR);
      this.nearArea(rim, outline, 4);
      this.within(outline, 4, (i) => {
        const d = rim[i];
        if (d < 0) this.heights[i] = y - Math.min(0.5, 0.05 - d * 0.18);
        else if (d < 4) this.heights[i] = mix(y + 0.1, this.heights[i], smooth(0, 4, d));
      });
    }
    // Towards the rim everything fades into the plain land outside.
    let top = -Infinity;
    this.each((i, x, z) => {
      const edge = Math.min(x - this.x0, z - this.z0, this.x0 + this.cols * CELL - x, this.z0 + this.rows * CELL - z);
      if (edge < 14) this.heights[i] = mix(this.land(x, z), this.heights[i], smooth(0, 14, edge));
      top = Math.max(top, this.heights[i]);
    });
    this.top = Math.max(top, ...plan.heights.v) + 0.3;
  }

  /** How much of the small bumps there is at a place: all of them inside the fence, none far outside it. */
  private detail(): (x: number, z: number) => number {
    const { edge } = this.plan, SIDE = 16, known = new Map<number, number>();
    if (!edge) return () => 1;
    return (x, z) => {
      const i = Math.floor(x / SIDE), k = Math.floor(z / SIDE), key = i * 8192 + k;
      let far = known.get(key);
      if (far === undefined) known.set(key, (far = distanceTo(edge, (i + 0.5) * SIDE, (k + 0.5) * SIDE)));
      return far < 13 ? 1 : far > 57 ? 0 : 1 - smooth(25, 45, distanceTo(edge, x, z));
    };
  }

  /** Evens out the land under a house, and lets it rise or fall to its door. */
  private level({ outline, raise }: { outline: Spot[][]; raise: number }): void {
    const all = outline.map((o) => this.range(o)), low = Math.min(...all.map((r) => r.low)), high = Math.max(...all.map((r) => r.high));
    const y = low + (high - low) * 0.75 + raise, REACH = 7, points = outline.flat(), xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
    this.floors.push(y);
    this.box(Math.min(...xs) - REACH, Math.min(...zs) - REACH, Math.max(...xs) + REACH, Math.max(...zs) + REACH, (i, x, z) => {
      const d = Math.min(...outline.map((o) => distanceTo(o, x, z)));
      if (d < REACH) this.heights[i] = mix(y - 0.2, this.heights[i], smooth(1, REACH, Math.max(0, d)));
    });
  }

  /** How much the road bank adds to the land. */
  private raised(x: number, z: number): number {
    const { bank } = this.plan;
    if (!bank) return 0;
    const { s, far } = project(bank.line, x, z), { rise, gap, half } = bank;
    if (far > 40 || (s > gap[0] && s < gap[1])) return 0;
    let i = 0;
    while (i < rise.length && rise[i][0] < s) i++;
    if (i === 0 || i === rise.length) return 0;
    const [a, b] = [rise[i - 1], rise[i]], high = mix(a[1], b[1], smooth(a[0], b[0], s));
    return high * (1 - smooth(half, half + high * 2.6 + 0.01, far));
  }

  /** The bare land from the height measurements, a smooth curve through their grid. */
  land(x: number, z: number): number {
    const y = this.measured(x, z), w = this.wet;
    if (!w || x < w[0] || z < w[1] || x > w[2] || z > w[3]) return y;
    return mix(this.basins[0].y + WATERLINE - BED, y, smooth(0, BANK, distanceTo(this.plan.channel!, x, z)));
  }

  private measured(x: number, z: number): number {
    const { from, step, side, v } = this.plan.heights;
    const at = (n: number) => Math.max(0, Math.min(side - 1.001, (n - from) / step));
    const gx = at(x), gz = at(z), i = Math.floor(gx), k = Math.floor(gz);
    let rows0 = 0, rows1 = 0, rows2 = 0, rows3 = 0;
    for (let n = 0; n < 4; n++) {
      const r = Math.max(0, Math.min(side - 1, k - 1 + n)) * side;
      const y = curve(v[r + Math.max(0, i - 1)], v[r + i], v[r + Math.min(side - 1, i + 1)], v[r + Math.min(side - 1, i + 2)], gx - i);
      if (n === 0) rows0 = y; else if (n === 1) rows1 = y; else if (n === 2) rows2 = y; else rows3 = y;
    }
    return curve(rows0, rows1, rows2, rows3, gz - k);
  }

  /** Height of the ground. Uses the same triangles as the picture, so nothing floats or sinks. */
  at(x: number, z: number): number {
    return this.sample(this.heights, x, z) ?? this.land(x, z);
  }

  /** Whether a place is on the detailed grid. */
  covers(x: number, z: number): boolean {
    return x >= this.x0 && z >= this.z0 && x < this.x0 + this.cols * CELL && z < this.z0 + this.rows * CELL;
  }

  /** Reads one of the distance maps; far away from everything outside the grid. */
  distance(map: 'street' | 'hard' | 'wall', x: number, z: number): number {
    return this.sample(this[map], x, z) ?? FAR;
  }

  private sample(map: Float32Array, x: number, z: number): number | null {
    const gx = (x - this.x0) / CELL, gz = (z - this.z0) / CELL, i = Math.floor(gx), k = Math.floor(gz);
    if (i < 0 || k < 0 || i >= this.cols || k >= this.rows) return null;
    const a = k * (this.cols + 1) + i, fx = gx - i, fz = gz - k;
    const right = map[a + 1], below = map[a + this.cols + 1];
    if (fx + fz < 1) return map[a] + fx * (right - map[a]) + fz * (below - map[a]);
    const far = map[a + this.cols + 2];
    return far + (1 - fx) * (below - far) + (1 - fz) * (right - far);
  }

  /** The direction that points straight out of the ground. */
  normal(x: number, z: number, reach = 0.5): { x: number; y: number; z: number } {
    const nx = this.at(x - reach, z) - this.at(x + reach, z), nz = this.at(x, z - reach) - this.at(x, z + reach);
    const l = Math.hypot(nx, 2 * reach, nz);
    return { x: nx / l, y: (2 * reach) / l, z: nz / l };
  }

  /** Lowest and highest ground along an outline. */
  range(outline: Spot[]): { low: number; high: number } {
    let low = Infinity, high = -Infinity;
    outline.forEach(([ax, az], i) => {
      const [bx, bz] = outline[(i + 1) % outline.length], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3));
      for (let k = 0; k < n; k++) {
        const y = this.at(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
        low = Math.min(low, y); high = Math.max(high, y);
      }
    });
    return { low, high };
  }
  private lowest(outline: Spot[]): number { return this.range(outline).low; }

  private each(f: (i: number, x: number, z: number) => void): void {
    for (let k = 0, i = 0; k <= this.rows; k++) for (let c = 0; c <= this.cols; c++, i++) f(i, this.x0 + c * CELL, this.z0 + k * CELL);
  }

  private box(x0: number, z0: number, x1: number, z1: number, f: (i: number, x: number, z: number) => void): void {
    const c0 = Math.max(0, Math.ceil((x0 - this.x0) / CELL)), c1 = Math.min(this.cols, Math.floor((x1 - this.x0) / CELL));
    const r0 = Math.max(0, Math.ceil((z0 - this.z0) / CELL)), r1 = Math.min(this.rows, Math.floor((z1 - this.z0) / CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) f(r * (this.cols + 1) + c, this.x0 + c * CELL, this.z0 + r * CELL);
  }

  private around(x: number, z: number, r: number, f: (i: number, d: number) => void): void {
    this.box(x - r, z - r, x + r, z + r, (i, px, pz) => { const d = Math.hypot(px - x, pz - z); if (d <= r) f(i, d); });
  }

  private within(outline: Spot[], more: number, f: (i: number) => void): void {
    const xs = outline.map((p) => p[0]), zs = outline.map((p) => p[1]);
    this.box(Math.min(...xs) - more, Math.min(...zs) - more, Math.max(...xs) + more, Math.max(...zs) + more, (i, x, z) => {
      if (more > 0 || inside(outline, x, z)) f(i);
    });
  }

  private nearLine(map: Float32Array, a: Spot, b: Spot, half: number): void {
    const r = half + 6;
    this.box(Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, (i, x, z) => {
      const [px, pz] = nearestOn(a, b, x, z), d = Math.hypot(px - x, pz - z) - half;
      if (d < map[i]) map[i] = d;
    });
  }

  private nearArea(map: Float32Array, outline: Spot[], reach: number): void {
    const xs = outline.map((p) => p[0]), zs = outline.map((p) => p[1]);
    this.box(Math.min(...xs) - reach, Math.min(...zs) - reach, Math.max(...xs) + reach, Math.max(...zs) + reach, (i, x, z) => {
      let d = rimTo(outline, x, z);
      if (inside(outline, x, z)) d = -d;
      if (d < map[i]) map[i] = d;
    });
  }

  /** Lowers (or with a negative depth raises) a round patch. `flat` is how much of it is level, 0 to 1. */
  private press(x: number, z: number, r: number, depth: number, flat = 0): void {
    this.around(x, z, r, (i, d) => { this.heights[i] -= depth * (1 - smooth(flat, 1, d / r)); });
  }

  /** Potholes in the streets, some of them full of rain, and overgrown heaps beside them. */
  private scatter(): void {
    const rnd = seeded(31), { bounds: b, keep, basins, sludge } = this.plan;
    const clear = (x: number, z: number, r: number) =>
      keep.every((p) => Math.hypot(p[0] - x, p[1] - z) > r + 3)
      && [...basins, ...sludge].every((p) => distanceTo(p, x, z) > r + 2)
      && !(this.plan.ridges ?? []).some((l) => project(l, x, z).far < r + 6)
      && this.raised(x, z) < 0.3;
    for (let i = 0; i < 1500 && this.mounds.length < 16; i++) {
      const x = mix(b.x0, b.x1, rnd()), z = mix(b.z0, b.z1, rnd()), r = 6.5 + rnd() * 4;
      const ways = Math.min(this.distance('street', x, z), this.distance('hard', x, z));
      // The distance maps only reach a few metres, so the rim is checked as well.
      const rim = [0, 1, 2, 3, 4, 5].every((k) => Math.min(this.distance('hard', x + Math.cos(k) * r * 0.7, z + Math.sin(k) * r * 0.7),
        this.distance('street', x + Math.cos(k) * r * 0.7, z + Math.sin(k) * r * 0.7), this.distance('wall', x + Math.cos(k) * r * 0.7, z + Math.sin(k) * r * 0.7)) > 1);
      if (ways < 4 || !rim || !clear(x, z, r - 1) || this.mounds.some((m) => Math.hypot(m.x - x, m.z - z) < 26)) continue;
      this.press(x, z, r, -(r * 0.24));
      this.mounds.push({ x, z, r });
    }
    const holes: Water[] = [];
    for (let i = 0; i < 2600; i++) {
      const x = mix(b.x0 - 10, b.x1 + 10, rnd()), z = mix(b.z0 - 10, b.z1 + 10, rnd()), size = rnd(), wet = rnd();
      const street = this.distance('street', x, z), hard = this.distance('hard', x, z), wall = this.distance('wall', x, z);
      if (street < -0.8 || (hard < -2 && size < 0.35)) {
        const r = 1.3 + size * 1.9;
        if (holes.length > 120 || wall < r + 1 || !clear(x, z, r) || holes.some((h) => Math.hypot(h.x - x, h.z - z) < 9)) continue;
        const depth = 0.13 + size * 0.2;
        this.press(x, z, r, depth);
        const hole = { x, z, r: r * 0.95, y: this.at(x, z) + depth * 0.62 };
        holes.push(hole);
        if (wet < 0.6) this.puddles.push(hole);
      } else if (Math.min(street, hard) > 3.5 && wall > 5 && this.heaps.length < 110) {
        const r = 2.6 + size * 3.6;
        if (!clear(x, z, r) || this.mounds.some((m) => Math.hypot(m.x - x, m.z - z) < m.r + r) || this.heaps.some((h) => Math.hypot(h.x - x, h.z - z) < 12)) continue;
        this.press(x, z, r, -(0.5 + size * 1.1));
        this.heaps.push({ x, z, r });
      }
    }
  }
}

