/** The buildings everybody knows from photographs, put together from simple blocks. */
import type { Ground } from './ground';
import { along, block, grow, inside, middle, pieces, square, strip, turning, type Deck, type Prism, type Spot } from './shapes';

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

const WHITE: Prism['tint'] = [1.4, 1.4, 1.34];
const RUST: Prism['tint'] = [0.95, 0.55, 0.36];

/** A railing along a line. */
function rail(line: Spot[], y0: number, y1: number, tint: Prism['tint'], base: number, prisms: Prism[]): void {
  for (const [a, b] of pieces(line, 2.4)) prisms.push({ ...block(strip(a, b, 0.08), y0, y1, 'metal', tint, base), open: true });
}

/**
 * Palace of Culture "Energetik", after photographs: a dark ground floor behind a stone terrace, a balcony that
 * hangs over it, and above that a deep open hall behind thin concrete fins, under a tall blank strip of wall.
 * The stage tower behind comes from the map. At the back is the sports hall, with one long wall of glass.
 */
export function buildPalace(ends: { left: Spot; right: Spot; gym: Spot[] }, ground: Ground, prisms: Prism[], decks: Deck[], floor?: number): void {
  const { long, slab, at } = front(ends.left, ends.right);
  const same = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5;
  const bodies = prisms.filter((p) => p.outline.some((o) => same(o, ends.left)) && p.outline.some((o) => same(o, ends.right)));
  /** With rooms inside, only what stands and hangs in front of them is built here. */
  const open = floor !== undefined;
  const base = open ? floor - 0.75 : bodies[0]?.base ?? ground.at(...at(long / 2, 4));
  const HALL = open ? 3.8 : 5, ENTRY = open ? 3.8 : 3, FLOOR = 0.75, BALCONY = 4.2, HEAD = 10.2, TOP = 13;
  // The stage tower is a blank white block that stands well above the roof.
  for (const p of prisms) {
    if (p.side !== 'glass' || p.y1 < base + 13.5 || !bodies.some((b) => inside(b.outline, ...middle(p.outline)))) continue;
    p.y1 += 4;
    p.side = 'ribs';
    p.tint = WHITE;
  }
  for (const b of bodies) {
    const whole = b.outline, tall = b.y1 - b.y0 > 9;
    // The map knows the edge of the roof. The walls stand further back.
    const back = -(tall ? HALL : ENTRY);
    b.outline = whole.map((o) => (same(o, ends.left) ? at(0, back) : same(o, ends.right) ? at(long, back) : o));
    b.side = 'ribs';
    b.tint = WHITE;
    if (!tall) continue;
    b.y1 = base + HEAD;
    prisms.push(block(whole, HEAD, TOP, 'ribs', WHITE, base));
    // The wall at the back of the hall, with a gallery halfway up.
    prisms.push(
      block(slab(0.5, long - 0.5, -HALL, -HALL + 0.12), 5, 7.2, 'glass', [0.75, 0.75, 0.72], base),
      block(slab(0.5, long - 0.5, -HALL, -HALL + 0.12), 8.1, HEAD, 'dark', [1, 1, 1], base),
      block(slab(0, long, -HALL, -2.6), 7.4, 7.7, 'concrete', WHITE, base),
      block(slab(0, long, -2.75, -2.6), 7.7, 8.5, 'concrete', WHITE, base),
    );
  }
  if (!open) prisms.push(block(slab(0.5, long - 0.5, -ENTRY, -ENTRY + 0.12), 0.4, BALCONY, 'dark', [0.9, 0.9, 0.9], base));

  const hall = front(ends.gym[0], ends.gym[1]);
  if (!open) prisms.push(
    block(ends.gym, DEEP, 9.4, 'ribs', WHITE, base),
    block(hall.slab(1.5, hall.long - 1.5, -0.1, 0.12), 3.6, 8, 'glass', [0.9, 0.9, 0.88], base),
  );
  if (!open) for (let a = 1.5; a < hall.long - 1; a += 2.75) prisms.push(block(hall.slab(a - 0.12, a + 0.12, 0, 0.7), 3.4, 8.2, 'concrete', PALE, base));

  // The fins run from the balcony up over the edge of the roof strip.
  const FINS = 17;
  for (let i = 0; i < FINS; i++) {
    const a = 0.3 + ((long - 0.6) * i) / (FINS - 1);
    prisms.push(block(slab(a - 0.12, a + 0.12, -0.35, 0.95), BALCONY, 11.3, 'concrete', PALE, base));
  }
  // Round the corner towards the hotel there are a few more, and narrow windows.
  const side = front(ends.right, [ends.right[0] - at(0, 9)[0] + at(0, 0)[0], ends.right[1] - at(0, 9)[1] + at(0, 0)[1]]);
  for (const a of [4.8, 14, 17, 20, 23, 26]) prisms.push(block(side.slab(a - 0.12, a + 0.12, 0, 0.8), BALCONY, 11.3, 'concrete', PALE, base));
  if (!open) prisms.push(
    block(side.slab(14, 26, -0.1, 0.08), 5.6, 7.2, 'dark', [1, 1, 1], base),
    block(side.slab(14, 26, -0.1, 0.08), 8, 9.8, 'dark', [1, 1, 1], base),
  );
  if (!open) for (const y of [5.8, 7.2, 8.6]) prisms.push(block(side.slab(10.6, 11.5, -0.1, 0.06), y, y + 0.9, 'dark', [1, 1, 1], base));

  // The balcony goes round the corner. Its edge hangs lower than its floor.
  prisms.push(
    block(slab(-0.5, long + 2.6, -HALL, 3.6), BALCONY + 0.35, BALCONY + 0.75, 'concrete', WHITE, base),
    block(slab(-0.5, long + 2.8, 3.6, 3.9), BALCONY, BALCONY + 1.1, 'ribs', WHITE, base),
    block(slab(-0.7, -0.5, 0, 3.9), BALCONY, BALCONY + 1.1, 'ribs', WHITE, base),
    block(slab(long + 2.6, long + 2.8, -13, 3.6), BALCONY, BALCONY + 1.1, 'ribs', WHITE, base),
    block(slab(long, long + 2.6, -13, -HALL), BALCONY + 0.35, BALCONY + 0.75, 'concrete', WHITE, base),
  );
  rail([at(-0.4, 3.75), at(long + 2.7, 3.75), at(long + 2.7, -13)], BALCONY + 1.1, BALCONY + 1.8, RUST, base, prisms);
  for (let i = 0; i < 9; i++) {
    const a = 1.2 + ((long - 2.4) * i) / 8;
    prisms.push(block(slab(a - 0.3, a + 0.3, 0.9, 1.5), DEEP, BALCONY + 0.4, 'concrete', [1.15, 1.15, 1.1], base));
  }
  // Bars along the edge of the roof.
  const steel: Prism['tint'] = [0.42, 0.36, 0.32];
  rail([at(0.2, -0.5), at(long - 0.3, -0.5), at(long - 0.3, -22)], TOP, TOP + 0.8, steel, base, prisms);

  if (open) decks.push({ outline: slab(0, long, -HALL, 3.6), y: base + BALCONY + 0.75, side: 'concrete', upper: true });

  // The terrace: stone walls with a rail on top, a flight of steps in the middle, and steps at both ends.
  const STAIRS: [number, number] = [21, 36], EDGE = 7;
  const drop = FLOOR + base - ground.range(slab(0, long, EDGE + 1, EDGE + 1.1)).low;
  const steps = Math.max(3, Math.ceil(drop / 0.4)), rise = drop / steps;
  for (let i = 0; i < steps; i++) {
    const more = (steps - 1 - i) * 0.5, y = base + FLOOR - (steps - 1 - i) * rise;
    decks.push(
      { outline: slab(-0.6 - more, long + 0.6 + more, -ENTRY, EDGE), y, side: 'concrete' },
      { outline: slab(...STAIRS, EDGE, EDGE + 0.1 + more), y, side: 'concrete' },
    );
  }
  const stone: Prism['tint'] = [0.95, 0.82, 0.66];
  for (const [a0, a1] of [[-0.6, STAIRS[0]], [STAIRS[1], long + 0.6]]) {
    prisms.push(block(slab(a0, a1, EDGE - 0.1, EDGE + 0.35), DEEP, FLOOR + 0.05, 'brick', stone, base));
    rail([at(a0, EDGE + 0.1), at(a1, EDGE + 0.1)], FLOOR + 0.05, FLOOR + 1, [1.1, 0.85, 0.62], base, prisms);
  }
  const cheek = 0.1 + (steps - 1) * 0.5;
  for (const a of STAIRS) prisms.push(block(slab(a - 0.25, a + 0.25, EDGE, EDGE + cheek), DEEP, FLOOR + 0.1, 'concrete', PALE, base));
}

/** The curved walk between the palace and the hotel: beams and ribs with nothing on top. */
export function buildColonnade(p: Spot[], base: number, prisms: Prism[]): void {
  // One long side from the palace to the hotel, and the other one back.
  const north = p.slice(1, 11), south = [p[0], ...p.slice(16).reverse()];
  const length = (line: Spot[]) => line.slice(1).reduce((s, e, i) => s + Math.hypot(e[0] - line[i][0], e[1] - line[i][1]), 0);
  const RIBS = 25, ln = length(north), ls = length(south);
  const rows = Array.from({ length: RIBS + 1 }, (_, i): [Spot, Spot] => [along(north, (ln * i) / RIBS), along(south, (ls * i) / RIBS)]);
  const part = ([a, b]: [Spot, Spot], t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  rows.forEach((row, i) => {
    prisms.push(block(strip(...row, 0.3), 3.75, 4.1, 'concrete', WHITE, base));
    if (i % 3 === 1) for (const t of [0.08, 0.92]) prisms.push(block(square(...part(row, t), 0.5), DEEP, 3.75, 'concrete', WHITE, base));
    if (i === 0) return;
    for (const [t, y0, y1, wide] of [[0, 3.6, 4.35, 0.4], [0.5, 3.75, 4.05, 0.3], [1, 3.6, 4.35, 0.4]]) {
      prisms.push(block(strip(part(rows[i - 1], t), part(row, t), wide), y0, y1, 'concrete', PALE, base));
    }
  });
}

/** Hotel Polissya: a white slab whose top storey is an open frame, with blank end walls. */
export function buildHotel(p: Spot[], ends: [Spot, Spot][], base: number, prisms: Prism[]): void {
  const white: Prism['tint'] = [1.25, 1.25, 1.2], top = 21;
  prisms.push(block(p, DEEP, top, 'office', white, base));
  for (const end of ends) blankEnd(end, top, base, prisms);
  // Ribbed concrete above the last row of windows.
  prisms.push(block(grow(p, 0.12), top - 3.2, top, 'ribs', WHITE, base));
  const rim = grow(p, -0.35);
  for (const [a, b] of pieces([...rim, rim[0]], 4.6)) {
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1) prisms.push(block(strip(a, [a[0] + (b[0] - a[0]) * 0.12, a[1] + (b[1] - a[1]) * 0.12], 0.4), top, top + 2.5, 'concrete', PALE, base));
  }
  prisms.push(block(grow(p, 0.25), top + 2.5, top + 2.95, 'concrete', PALE, base));
}

/** The shopping centre: a white upper floor with a row of square windows hangs out over dark shop fronts. */
export function buildShops(p: Spot[], stairs: [Spot, Spot], base: number, prisms: Prism[], open = false): void {
  if (!open) prisms.push(
    block(p, DEEP, 4.2, 'dark', [1, 1, 1], base),
    block(grow(p, 1.7), 4.2, 8.4, 'slots', [1.3, 1.3, 1.24], base),
    block(grow(p, 1.75), 8.4, 9.3, 'concrete', WHITE, base),
  );
  const edge = grow(p, 1.3);
  for (const [[x, z]] of pieces([...edge, edge[0]], 6.4)) prisms.push(block(square(x, z, 0.45), DEEP, 4.2, 'concrete', WHITE, base));
  // The blank stair tower beside the restaurant.
  const { slab, long } = front(...stairs);
  prisms.push(block(slab(long - 5.4, long, -5, 2.1), DEEP, 10.2, 'ribs', [1.42, 1.3, 1.02], base));
}

/** Covers a wall, and with it its windows, in blank concrete. `end` runs from left to right, seen from outside. */
function blankEnd(end: [Spot, Spot], high: number, base: number, prisms: Prism[]): void {
  const { slab, long } = front(...end);
  prisms.push(block(slab(-0.1, long + 0.1, -0.1, 0.2), DEEP, high, 'ribs', WHITE, base));
}

/** The post office and the city hall: white, with thin fins between the windows and blank walls at the ends. `from` is where the walls begin, if there are rooms below. */
export function buildHall(p: Spot[], ends: [Spot, Spot][], high: number, base: number, prisms: Prism[], from = DEEP): void {
  prisms.push(
    block(p, from, high - 1.6, 'slots', [1.25, 1.25, 1.2], base),
    block(grow(p, 0.35), high - 1.6, high, 'ribs', WHITE, base),
  );
  const ring = turning(p) > 0 ? [...p].reverse() : p;
  ring.forEach((a, i) => {
    const wall = front(a, ring[(i + 1) % ring.length]);
    if (wall.long < 20) return;
    const n = Math.round(wall.long / 3.2);
    for (let k = 0; k <= n; k++) prisms.push(block(wall.slab((wall.long * k) / n - 0.1, (wall.long * k) / n + 0.1, 0, 0.4), 4.2, high - 1.6, 'concrete', PALE, base));
  });
  for (const end of ends) blankEnd(end, high - 1.6, base, prisms);
}

/** Where a round picture hangs in the middle of an end wall. */
export function hangOn(end: [Spot, Spot], y: number): { x: number; y: number; z: number; turn: number } {
  const { at, long } = front(...end), [x, z] = at(long / 2, 0.3), [ox, oz] = at(long / 2, 1.3);
  return { x, y, z, turn: Math.atan2(ox - x, oz - z) };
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
    if (i % 4 !== 1) prisms.push({ ...block(strip(a, b, 0.08), 0.35, 1.45, 'metal', [0.95, 0.75, 0.3], base), open: true, hop: true });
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
