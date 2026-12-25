import { turning, type Prism, type Spot } from './shapes';

/** How far a wall is moved out in front of another one in the same place. */
export const PROUD = 0.04;

/**
 * Parts of a building often share a wall with the whole of it, and two walls in one plane flicker.
 * Says how many steps each block has to be drawn further out. The later block is the finer one, so it goes in front.
 */
export function stepsOut(blocks: Prism[]): Map<Prism, number> {
  const CELL = 40, steps = new Map<Prism, number>(), cells = new Map<string, { b: Prism; box: number[] }[]>();
  for (const b of blocks) {
    const xs = b.outline.map((p) => p[0]), zs = b.outline.map((p) => p[1]), box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    const met = new Set<Prism>();
    let step = 0;
    for (let i = Math.floor(box[0] / CELL); i <= Math.floor(box[2] / CELL); i++) for (let k = Math.floor(box[1] / CELL); k <= Math.floor(box[3] / CELL); k++) {
      const key = `${i}/${k}`, cell = cells.get(key) ?? [];
      for (const o of cell) {
        if (met.has(o.b) || o.box[0] > box[2] || o.box[2] < box[0] || o.box[1] > box[3] || o.box[3] < box[1]) continue;
        met.add(o.b);
        if (shareWall(o.b, b)) step = Math.max(step, (steps.get(o.b) ?? 0) + 1);
      }
      cell.push({ b, box });
      cells.set(key, cell);
    }
    if (step) steps.set(b, step);
  }
  return steps;
}

/** Whether walls of two blocks lie in the same plane, look the same way and overlap. */
function shareWall(a: Prism, b: Prism): boolean {
  if (Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) < 0.05) return false;
  const alike = turning(a.outline) * turning(b.outline) > 0;
  return a.outline.some((p, i) => {
    const q = a.outline[(i + 1) % a.outline.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 0.05) return false;
    const dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l;
    return b.outline.some((r, k) => {
      const s = b.outline[(k + 1) % b.outline.length];
      const off = (c: Spot) => Math.abs((c[1] - p[1]) * dx - (c[0] - p[0]) * dz), along = (c: Spot) => (c[0] - p[0]) * dx + (c[1] - p[1]) * dz;
      if (off(r) > PROUD / 2 || off(s) > PROUD / 2) return false;
      const from = along(r), to = along(s);
      return to > from === alike && Math.min(l, Math.max(from, to)) - Math.max(0, Math.min(from, to)) > 0.05;
    });
  });
}

/** An outline whose walls all lie `by` metres further out. */
export function grown(outline: Spot[], by: number): Spot[] {
  const way = turning(outline) > 0 ? 1 : -1, n = outline.length;
  // Corners that are there twice have no direction.
  const ring = outline.filter((p, i) => Math.hypot(p[0] - outline[(i + 1) % n][0], p[1] - outline[(i + 1) % n][1]) > 0.01);
  const out = ring.map((p, i): Spot => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [((q[1] - p[1]) / l) * way, (-(q[0] - p[0]) / l) * way]; });
  return ring.map(([x, z], i) => {
    const a = out[(i + ring.length - 1) % ring.length], b = out[i], k = by / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]);
    return [x + (a[0] + b[0]) * k, z + (a[1] + b[1]) * k];
  });
}
