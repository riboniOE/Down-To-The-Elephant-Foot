import type { Bank, Ground } from './ground';
import { along, block, pieces, strip, type Deck, type Prism, type Spot } from './shapes';

/** The road bridge over the railway. It stands where its bank has a gap. */
export interface Bridge {
  bank: Bank;
  /** Where the railings begin and end, in metres along the bank. */
  railings: [from: number, to: number];
}

/** From the middle of the road to the railings, and to the edge of the bridge. */
const RAIL = 5.9, EDGE = 6.7;

/** The part of the road that has railings in place of a fence. */
export const buildSpan = ({ bank, railings: [from, to] }: Bridge): Spot[] => strip(along(bank.line, from), along(bank.line, to), EDGE * 2);

export function buildBridge({ bank, railings }: Bridge, ground: Ground, prisms: Prism[], decks: Deck[]): void {
  const at = (s: number, side = 0) => along(bank.line, s, side);
  // The deck reaches a little onto the bank, so that there is no step.
  const from = bank.gap[0] - 1.6, to = bank.gap[1] + 1.6, y0 = ground.at(...at(from)), y1 = ground.at(...at(to));
  const top = (s: number) => y0 + ((y1 - y0) * (s - from)) / (to - from) + 0.03;
  const slab = (a: number, b: number, l: number, r: number): Spot[] => [at(a, l), at(b, l), at(b, r), at(a, r)];
  const N = 16, step = (to - from) / N;
  for (let i = 0; i < N; i++) {
    const s = from + step * i;
    decks.push({ outline: slab(s, s + step, EDGE, -EDGE), y: top(s + step / 2), side: 'roof', road: true });
  }
  /** Concrete under the road. Its `base` is its own top, so that path-finding knows it can be walked over. */
  const under = (outline: Spot[], y: number) => prisms.push(block(outline, -11, 0, 'concrete', [1.9, 1.9, 1.8], y));
  for (const [end, s] of [[bank.gap[0], -1], [bank.gap[1], 1]] as const) {
    under(slab(end - 0.7, end + 0.7, EDGE, -EDGE), top(end) - 0.4);
    // Wing walls that come down with the slope of the bank.
    for (let i = 0; i < 6; i++) for (const side of [-1, 1]) {
      const near = EDGE + i * 3.2, y = ground.at(...at(end + s * 3, side * (near + 1.6)));
      under(slab(end - 0.7, end + 0.7, side * near, side * (near + 3.2)), y + 0.3);
    }
  }
  for (const s of [bank.gap[0] + 22, bank.gap[1] - 20]) {
    for (const side of [-4.6, 0, 4.6]) under(slab(s - 0.6, s + 0.6, side + 0.6, side - 0.6), top(s) - 1.5);
  }
  for (const side of [-RAIL, RAIL]) {
    for (const [a, b] of pieces([at(railings[0], side), at(railings[1], side)], 2.4)) {
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, s = railings[0] + Math.hypot(x - at(railings[0], side)[0], z - at(railings[0], side)[1]);
      const base = s > from && s < to ? top(s) : ground.at(x, z);
      prisms.push({ ...block(strip(a, b, 0.08), 0, 1.25, 'metal', [0.75, 0.8, 0.78], base), open: true });
    }
  }
}
