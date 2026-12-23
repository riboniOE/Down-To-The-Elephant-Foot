/** A spot on the ground: metres east and metres south of the central square. */
export type Spot = [x: number, z: number];

export type Surface =
  | 'panel' | 'glass' | 'brick' | 'concrete' | 'fence' | 'asphalt' | 'grass' | 'paving' | 'sludge' | 'roof';

/** A solid block: an outline on the ground, stretched from y0 up to y1. */
export interface Prism {
  outline: Spot[];
  y0: number;
  y1: number;
  side: Surface;
  /** Colour multiplier for the walls. */
  tint: [number, number, number];
}

/** Ground that is not at street level. */
export interface Hollow { outline: Spot[]; y: number }

export const block = (
  outline: Spot[], y0: number, y1: number, side: Surface, tint: Prism['tint'] = [1, 1, 1],
): Prism => ({ outline, y0, y1, side, tint });

export function inside(outline: Spot[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd;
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
  if (inside(outline, x, z)) return 0;
  let best = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const [px, pz] = nearestOn(outline[i], outline[(i + 1) % outline.length], x, z);
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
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
