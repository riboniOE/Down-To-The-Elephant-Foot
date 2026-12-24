/** The plant itself, put together from simple blocks and slopes: outlines from the map, heights and shapes from its known look before the steel arch. */
import { block, type Prism, type Slope, type Spot } from './shapes';

const DEEP = -4;
const room = (x0: number, z0: number, x1: number, z1: number): Spot[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** The turbine hall serves all four reactors, so it is more than seven hundred metres long. The west end stood under the arch, and is not on the map. */
const HALL = { x0: -37, z0: 64.3, x1: 682, z1: 131 };
/** Outer walls of the shelter over reactor four. */
export const SHELTER = { x0: -37, z0: -63, x1: 57, z1: 64.3 };
/** The striped stack between blocks three and four. */
export const STACK = { x: 68, z: 8, y0: 58, y1: 148, r: 4.6 };

/** Ground that the steel dome of 2016 covers: 165 metres long, 257 wide and 108 high. Its walls stand only by day. */
export const DOME = { x0: -108, z0: -122, x1: 57.6, z1: 135.5, high: 108 };
/** Half the width of the dome at a height, as a part of the whole: steep at the foot and round at the crown. */
export const arch = (k: number): [number, number] => { const a = Math.PI * k; return [-Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8, Math.sin(a) ** 0.72]; };
export const inDome = (x: number, z: number, more = 0): boolean => x > DOME.x0 - more && x < DOME.x1 + more && z > DOME.z0 - more && z < DOME.z1 + more;
/** The walls of the dome near the ground. In the east it closes against block three and the turbine hall. */
export function domeWalls(base: number): Prism[] {
  const { x0, z0, x1, z1 } = DOME, T = 1;
  return [room(x0 - T, z0 - T, x1 + T, z0 + T), room(x0 - T, z1 - T, x1 + T, z1 + T), room(x0 - T, z0, x0 + T, z1), room(x1 - T, z0, x1 + T, SHELTER.z0), room(x1 - T, HALL.z1, x1 + T, z1)]
    .map((p) => block(p, DEEP, 40, 'plate', [1, 1, 1], base));
}

export function buildBlockFour(base: number, prisms: Prism[], slopes: Slope[]): void {
  const add = (outline: Spot[], y0: number, y1: number, side: Prism['side'], tint: Prism['tint'], shelter = false) =>
    prisms.push({ ...block(outline, y0, y1, side, tint, base), shelter });

  // The turbine hall: a blank foot, two strips of tall windows and a blank top.
  const hall = room(HALL.x0, HALL.z0, HALL.x1, HALL.z1);
  add(hall, DEEP, 8, 'cast', [1.1, 1.1, 1.05]);
  add(hall, 8, 16, 'sash', [1.15, 1.15, 1.1]);
  add(hall, 16, 19, 'ribs', [1.1, 1.1, 1.05]);
  add(hall, 19, 27, 'sash', [1.15, 1.15, 1.1]);
  add(hall, 27, 31, 'ribs', [1.15, 1.15, 1.1]);
  // Pillars between the bays on the side of the transformers.
  for (let x = HALL.x0 + 12; x < 330; x += 12) add(room(x - 0.5, HALL.z1, x + 0.5, HALL.z1 + 0.8), DEEP, 30, 'concrete', [1.3, 1.3, 1.25]);

  // Block three, which went on working next door until the year 2000.
  add(room(57, -28, 159, 64.3), DEEP, 24, 'cast', [1.3, 1.3, 1.25]);
  add(room(57, -62.6, 94, -28), DEEP, 24, 'cast', [1.25, 1.25, 1.2]);
  add(room(80, -24, 135, 52), 24, 44, 'ribs', [1.35, 1.35, 1.3]);
  add(room(84, -16, 122, 36), 44, 66, 'ribs', [1.2, 1.2, 1.15]);
  add(room(83.6, -16.4, 122.4, 36.4), 54, 57, 'dark', [1.2, 1.2, 1.2]);
  // The part between the two reactors, which carries the stack.
  add(room(57, -26, 80, 52), 24, 58, 'cast', [1.05, 1.05, 1]);
  // Rooms for steam pipes and air, along the whole length between the reactors and the hall.
  add(room(57, 52, 159, 64.3), 24, 38, 'office', [1.1, 1.1, 1.05]);

  // The shelter that was thrown over the ruin in half a year. In the north, concrete was poured in steps, each behind the last.
  const RUST: Prism['tint'] = [0.98, 0.93, 0.87], GREY: Prism['tint'] = [1.02, 1, 0.97], POURED: Prism['tint'] = [1.06, 1.02, 0.96];
  add(room(-37, -63, 57, -53), DEEP, 12, 'cast', POURED, true);
  add(room(-35, -53, 57, -43), DEEP, 24, 'cast', POURED, true);
  add(room(-33, -43, 57, -32), DEEP, 36, 'cast', POURED, true);
  add(room(-31, -32, 57, 30), DEEP, 54, 'plate', RUST, true);
  add(room(-31, 30, 57, 64.3), DEEP, 45, 'plate', GREY, true);
  // The west wall with its row of buttresses.
  add(room(-37, -32, -31, 64.3), DEEP, 47, 'plate', GREY, true);
  for (let i = 0; i < 12; i++) {
    const z = -30 + i * 8.2;
    add(room(-39.6, z - 0.7, -37, z + 0.7), DEEP, 45, 'plate', [0.8, 0.76, 0.7], true);
  }
  for (const y of [15, 30]) add(room(-39, -31, -37, 63.6), y, y + 1.2, 'plate', [0.75, 0.7, 0.66], true);
  // Buttresses on the poured steps.
  for (let x = -28; x < 54; x += 10) add(room(x - 0.6, -64.6, x + 0.6, -63), DEEP, 11, 'concrete', [1.2, 1.15, 1.05], true);

  const slope = (p: [number, number, number][], side: Slope['side'], tint: Slope['tint']) =>
    slopes.push({ p: p.map(([x, y, z]) => [x, base + y, z]) as Slope['p'], side, tint, shelter: true });
  // A leaning roof over the reactor, with its ridge from west to east, and gables at both ends.
  const [w, e, n, s, m] = [-32, 58, -33, 31, 3], low = 54, high = 63;
  slope([[e, low, n], [w, low, n], [w, high, m], [e, high, m]], 'plate', [1.2, 1.08, 0.95]);
  slope([[w, low, s], [e, low, s], [e, high, m], [w, high, m]], 'plate', [1.25, 1.12, 0.98]);
  slope([[w, low, n], [w, low, s], [w, high, m], [w, high, m]], 'plate', GREY);
  slope([[e, low, s], [e, low, n], [e, high, m], [e, high, m]], 'plate', GREY);
  // Steel shields that lean from the shelter onto the roof of the turbine hall.
  slope([[-37, 31.4, 82], [57, 31.4, 82], [57, 45, 64.3], [-37, 45, 64.3]], 'plate', [1.1, 0.98, 0.86]);
}
