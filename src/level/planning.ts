/** Short words for drawing the floor plans of buildings. A place is [u, v]; see houses.ts. */
import type { Furniture, FurnitureKind, Opening, Stairs, Thing } from './houses';
import type { Spot } from './shapes';

/** Windows (or other holes) in a row on one wall: `on` is the line v = at or u = at. */
export const row = (on: 'u' | 'v', at: number, from: number, to: number, step: number, wide: number, low = 0.95, high = 2.6, kind: Opening['kind'] = 'window'): Opening[] => {
  const out: Opening[] = [];
  for (let c = from; c <= to + 0.01; c += step) out.push({ at: on === 'v' ? [c, at] : [at, c], wide, low, high, kind });
  return out;
};
export const door = (u: number, v: number, wide = 2, high = 2.4): Opening => ({ at: [u, v], wide, high, kind: 'door' });
export const gap = (u: number, v: number, wide: number, high?: number): Opening => ({ at: [u, v], wide, high, kind: 'gap' });
export const put = (kind: FurnitureKind, u: number, v: number, turn = 0, size?: number, more: Partial<Furniture> = {}): Furniture => ({ kind, at: [u, v], turn, size, ...more });
/** The same thing many times over, on a grid. A few are missing or have been moved. */
export const grid = (kind: FurnitureKind, us: number[], vs: number[], turn = 0, size?: number): Furniture[] =>
  us.flatMap((u, i) => vs.flatMap((v, k) => {
    const n = Math.abs(Math.sin(u * 12.9 + v * 78.2 + i * 3 + k)) * 9137 % 1;
    return n < 0.12 ? [] : [put(kind, u, v, turn + (n > 0.75 ? (n - 0.87) * 1.6 : 0), size)];
  }));
export const thing = (kind: string, floor: number, u: number, v: number, title?: string, text?: string): Thing => ({ kind, floor, at: [u, v], title, text });
/** Two flights beside each other, with a landing at both ends. The first goes up along v. */
export const flight = (u0: number, v0: number, wide: number, long: number, even: boolean): Stairs =>
  (even ? { at: [u0, v0, u0 + wide, v0 + long], up: 'v+' } : { at: [u0 + wide, v0, u0 + 2 * wide, v0 + long], up: 'v-' });
export const frame = (corner: Spot, [ux, uz]: Spot) => ({ corner, along: [corner[0] + ux * 40, corner[1] + uz * 40] as Spot });
