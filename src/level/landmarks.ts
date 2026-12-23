/** The buildings everybody knows from photographs, put together from simple blocks. */
import type { Ground } from './ground';
import { block, grow, pieces, strip, turning, type Deck, type Prism, type Spot } from './shapes';

const PALE: Prism['tint'] = [1.55, 1.55, 1.5];
const DEEP = -2.5;

/** Metres along and out from a front wall. Seen from outside, `left` is on the left. */
function front(left: Spot, right: Spot) {
  const long = Math.hypot(right[0] - left[0], right[1] - left[1]);
  const u: Spot = [(right[0] - left[0]) / long, (right[1] - left[1]) / long];
  const at = (along: number, out: number): Spot => [left[0] + u[0] * along - u[1] * out, left[1] + u[1] * along + u[0] * out];
  const slab = (a0: number, a1: number, o0: number, o1: number): Spot[] => [at(a0, o0), at(a1, o0), at(a1, o1), at(a0, o1)];
  return { long, at, slab };
}

/**
 * Palace of Culture "Energetik": a stone podium with steps, thin tall columns at its edge,
 * and a gallery that hangs over the entrance. Its glazed body and the stage tower behind come from the map.
 */
export function buildPalace(ends: { left: Spot; right: Spot }, ground: Ground, prisms: Prism[], decks: Deck[]): void {
  const { long, slab, at } = front(ends.left, ends.right);
  const body = prisms.find((p) => p.side === 'glass' && Math.hypot(p.outline[7][0] - ends.left[0], p.outline[7][1] - ends.left[1]) < 0.5);
  const base = body?.base ?? ground.at(...at(long / 2, 4));
  if (body) body.y1 = base + 11;
  // Each step is low enough to walk up from any side.
  const rise = Math.max(0.3, (base + 0.75 - ground.range(slab(0, long, 8, 8.1)).low) / 3);
  for (let i = 0; i < 3; i++) {
    const more = (2 - i) * 0.55;
    decks.push({ outline: slab(-0.6 - more, long + 0.6 + more, 0, 7 + more), y: base + 0.75 - (2 - i) * Math.min(0.45, rise), side: 'concrete' });
  }
  for (let i = 0; i < 14; i++) {
    const a = 0.8 + ((long - 1.6) * i) / 13;
    prisms.push(block(slab(a - 0.3, a + 0.3, 5.7, 6.4), DEEP, 10.7, 'concrete', PALE, base));
  }
  prisms.push(
    block(slab(-0.8, long + 0.8, -2, 7), 10.7, 12.1, 'concrete', PALE, base),
    // The gallery and its parapet.
    block(slab(0, long, 0, 3.8), 4.4, 4.8, 'concrete', PALE, base),
    block(slab(0, long, 3.6, 3.8), 4.8, 5.7, 'concrete', [1.2, 1.2, 1.15], base),
  );
  // Broken planters on the podium.
  for (const a of [9, 21, 36, 48]) prisms.push(block(slab(a - 1.1, a + 1.1, 4.2, 5.2), 0.6, 1.3, 'concrete', [1.1, 1.1, 1.05], base));
}

/** Hotel Polissya: a white slab whose top storey is an open frame, with blank end walls. */
export function buildHotel(p: Spot[], base: number, prisms: Prism[]): void {
  const white: Prism['tint'] = [1.25, 1.25, 1.2], top = 21;
  prisms.push(block(p, DEEP, top, 'office', white, base));
  const rim = grow(p, -0.35);
  for (const [a, b] of pieces([...rim, rim[0]], 2.4)) {
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1) prisms.push(block(strip(a, [a[0] + (b[0] - a[0]) * 0.16, a[1] + (b[1] - a[1]) * 0.16], 0.4), top, top + 2.5, 'concrete', PALE, base));
  }
  prisms.push(block(grow(p, 0.25), top + 2.5, top + 2.95, 'concrete', PALE, base));
}

/** The shopping centre: the upper floor hangs out over dark shop windows. */
export function buildShops(p: Spot[], base: number, prisms: Prism[]): void {
  prisms.push(
    block(p, DEEP, 4.4, 'dark', [1, 1, 1], base),
    block(grow(p, 1.7), 4.4, 8.6, 'glass', [1.05, 1.05, 1], base),
    block(grow(p, 1.9), 8.6, 9.2, 'concrete', [1.3, 1.3, 1.25], base),
  );
}

/** The bumper cars: a bare steel frame over a raised floor. */
export function buildBumperCars(p: Spot[], base: number, prisms: Prism[], decks: Deck[]): void {
  const ring = turning(p) > 0 ? p : [...p].reverse();
  const steel: Prism['tint'] = [0.75, 0.62, 0.5];
  decks.push({ outline: grow(ring, 0.6), y: base + 0.35, side: 'concrete' });
  const inner = grow(ring, -0.3);
  const loop = pieces([...inner, inner[0]], 6);
  for (const [a, b] of loop) {
    prisms.push(block([[a[0] - 0.13, a[1] - 0.13], [a[0] + 0.13, a[1] - 0.13], [a[0] + 0.13, a[1] + 0.13], [a[0] - 0.13, a[1] + 0.13]], -1, 4.3, 'metal', steel, base));
    prisms.push(block(strip(a, b, 0.2), 4.3, 4.6, 'metal', steel, base));
  }
  // Rails to three sides. The fourth is the way in.
  loop.forEach(([a, b], i) => {
    if (i % 4 !== 1) prisms.push({ ...block(strip(a, b, 0.08), 0.35, 1.45, 'metal', [0.95, 0.75, 0.3], base), open: true });
  });
  // Beams across, from one long side to the other.
  const xs = ring.map((o) => o[0]), n = ring.length;
  const long = ring.map((a, i): [Spot, Spot] => [a, ring[(i + 1) % n]])
    .reduce((m, e) => (Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]) > Math.hypot(m[1][0] - m[0][0], m[1][1] - m[0][1]) ? e : m));
  const f = front(long[1], long[0]);
  const wide = 10.4;
  const middle = xs.reduce((s, x) => s + x, 0) / n;
  const out = Math.abs(f.at(f.long / 2, 5)[0] - middle) < Math.abs(f.at(f.long / 2, -5)[0] - middle) ? 1 : -1;
  for (let a = 3; a < f.long; a += 4.5) prisms.push(block(f.slab(a - 0.1, a + 0.1, Math.min(0, wide * out), Math.max(0, wide * out)), 4.35, 4.55, 'metal', steel, base));
}
