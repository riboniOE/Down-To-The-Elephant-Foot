import type { Break } from './roofs';

/** A spot on the ground: metres east and metres south of the central square. */
export type Spot = [x: number, z: number];

export type Surface =
  | 'panel' | 'office' | 'slots' | 'ribs' | 'gable' | 'glass' | 'dark' | 'brick' | 'concrete' | 'fence' | 'metal' | 'planks' | 'sludge' | 'roof' | 'plate' | 'sash' | 'cast';

/** A solid block: an outline on the ground, stretched from y0 up to y1. */
export interface Prism {
  outline: Spot[];
  y0: number;
  y1: number;
  side: Surface;
  /** Colour multiplier for the walls. */
  tint: [number, number, number];
  /** Height of the ground it stands on. y0 and y1 count from the square, as everything else does. */
  base: number;
  /** Bars and rails: they stop a body, but not a look or a shot. */
  open?: boolean;
  /** Low enough to jump over or onto. Whatever is not marked stops a jump too, however low it is. */
  hop?: boolean;
  /** Stops bodies and shots, but is drawn by something else, such as the model of a bus. */
  unseen?: boolean;
  /** Storeys of flats, which get balconies, entrances and things on the roof. */
  floors?: number;
  /** Where the roof has fallen in. */
  breaks?: Break[];
  /** Openings in its top, below a hole in a block that lies on it. */
  opened?: Spot[][];
  /** Part of a building with rooms, which has its own squares for path-finding. */
  house?: boolean;
  /** Part of the shelter over reactor four, which is not there on the night of the accident. */
  shelter?: boolean;
}

/** A leaning sheet, such as a roof: four corners, anticlockwise when seen from outside. Nobody can walk up there, so it stops nothing. */
export interface Slope { p: [number, number, number][]; side: Surface; tint: [number, number, number]; shelter?: boolean }

/** Ground that is not at street level. */
export interface Hollow { outline: Spot[]; y: number }
/** A low platform to step onto. */
export interface Deck { outline: Spot[]; y: number; side: Surface; /** Part of a street, with kerbs and road paint. */ road?: boolean; /** A balcony: it only carries those who come from the same height. */ upper?: boolean }

/** y0 and y1 are metres above `base` here. */
export const block = (
  outline: Spot[], y0: number, y1: number, side: Surface, tint: Prism['tint'] = [1, 1, 1], base = 0,
): Prism => ({ outline, y0: base + y0, y1: base + y1, side, tint, base });

export function inside(outline: Spot[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    // Asked millions of times while the city is built, so most edges have to be ruled out quickly.
    const a = outline[i], b = outline[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
}

/** Nearest point to (x, z) on a line from a to b. */
export function nearestOn(a: Spot, b: Spot, x: number, z: number): Spot {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l = dx * dx + dz * dz;
  const t = l === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l));
  return [a[0] + dx * t, a[1] + dz * t];
}

/** Distance to the edge of an outline, 0 anywhere inside it. */
export function distanceTo(outline: Spot[], x: number, z: number): number {
  return inside(outline, x, z) ? 0 : rimTo(outline, x, z);
}

/** Metres to the edge of an outline, from inside or outside. Asked very often, so it makes no garbage. */
export function rimTo(outline: Spot[], x: number, z: number): number {
  let best = Infinity, [ax, az] = outline[outline.length - 1];
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i], dx = p[0] - ax, dz = p[1] - az, l = dx * dx + dz * dz;
    const k = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0, px = ax + dx * k - x, pz = az + dz * k - z, d = px * px + pz * pz;
    if (d < best) best = d;
    ax = p[0]; az = p[1];
  }
  return Math.sqrt(best);
}

export function middle(outline: Spot[]): Spot {
  let x = 0, z = 0;
  for (const p of outline) { x += p[0]; z += p[1]; }
  return [x / outline.length, z / outline.length];
}

/** The outline of a straight strip, such as a wall or a road. */
export function strip(a: Spot, b: Spot, width: number): Spot[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = (-(b[1] - a[1]) / l) * (width / 2), nz = ((b[0] - a[0]) / l) * (width / 2);
  return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
}

export const square = (x: number, z: number, size: number): Spot[] => {
  const h = size / 2;
  return [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]];
};

/** The longest side of an outline. */
export function longest(p: Spot[]): [Spot, Spot] {
  return p.map((a, i): [Spot, Spot] => [a, p[(i + 1) % p.length]])
    .reduce((m, e) => (Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]) > Math.hypot(m[1][0] - m[0][0], m[1][1] - m[0][1]) ? e : m));
}

/** Twice the area of an outline; the sign tells which way round it runs. */
export function turning(outline: Spot[]): number {
  let area = 0;
  outline.forEach(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    area += ax * bz - bx * az;
  });
  return area;
}

/** The same outline with every wall moved outwards, or inwards for a negative distance. */
export function grow(outline: Spot[], by: number): Spot[] {
  const side = turning(outline) > 0 ? 1 : -1;
  const out = (a: Spot, b: Spot): Spot => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [((b[1] - a[1]) / l) * side, (-(b[0] - a[0]) / l) * side];
  };
  return outline.map((p, i) => {
    const m = out(outline[(i + outline.length - 1) % outline.length], p), n = out(p, outline[(i + 1) % outline.length]);
    // Very sharp corners would shoot far out, so they are held back.
    const k = by / Math.max(0.35, 1 + m[0] * n[0] + m[1] * n[1]);
    return [p[0] + (m[0] + n[0]) * k, p[1] + (m[1] + n[1]) * k];
  });
}

/** Cuts a line into pieces of about `size` metres. */
export function pieces(line: Spot[], size: number): [Spot, Spot][] {
  const out: [Spot, Spot][] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / size));
    const at = (k: number): Spot => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
    for (let k = 0; k < n; k++) out.push([at(k), at(k + 1)]);
  }
  return out;
}

/** A place `s` metres along a line and `side` metres to the left of it. */
export function along(line: Spot[], s: number, side = 0): Spot {
  for (let i = 1; ; i++) {
    const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s > l && i < line.length - 1) { s -= l; continue; }
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    return [a[0] + dx * s + dz * side, a[1] + dz * s - dx * side];
  }
}

/** How far along a line the nearest point to (x, z) lies, and how far away it is. */
export function project(line: Spot[], x: number, z: number): { s: number; far: number } {
  let walked = 0, best = { s: 0, far: Infinity };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], [px, pz] = nearestOn(a, b, x, z), far = Math.hypot(x - px, z - pz);
    if (far < best.far) best = { s: walked + Math.hypot(px - a[0], pz - a[1]), far };
    walked += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return best;
}

export const circle = (x: number, z: number, r: number, corners = 16): Spot[] =>
  Array.from({ length: corners }, (_, i) => [x + Math.cos((i / corners) * Math.PI * 2) * r, z + Math.sin((i / corners) * Math.PI * 2) * r]);
