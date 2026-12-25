import type { LevelSource } from './city';
import type { Ghost, InsidePlan, Lamp, Prop, Room } from './rooms';
import type { Spot } from './shapes';

/**
 * Chapter ten, if the stones are kept: one long run out of a power plant that comes down, with every room in another year.
 * It begins in room 217/2, just as "The Foot" has it. Everything behind the crack in the wall is on no plan, also not on ours.
 */
const room = (x0: number, z0: number, x1: number, z1: number, y: number, top: number, wall: Room['wall'], floor: Room['floor'], more: Partial<Room> = {}): Room => ({ at: [x0, z0, x1, z1], y, top, wall, floor, ...more });

const ROOMS: Room[] = [
  room(16, 4, 30, 14, 6.4, 10, 'burnt', 'slab'),
  // The crack, and the corridor with the green lamps.
  room(30, 6, 90, 10, 6.4, 9, 'bare', 'slab'), room(86, 10, 90, 50, 6.4, 9, 'bare', 'slab'),
  room(70, 50, 106, 80, 6, 11, 'bare', 'slab', { water: 0.3 }),
  room(30, 70, 70, 74, 6, 8.8, 'bare', 'slab', { water: 0.3 }),
  room(14, 70, 30, 74, 9, 12, 'bare', 'slab', { stairs: { to: 6, along: 'x' } }),
  room(-14, 58, 14, 86, 9, 15, 'burnt', 'slab'),
  room(-4, 30, 0, 58, 9, 12, 'burnt', 'slab'), room(-4, 22, 0, 30, 10, 13.2, 'paint', 'slab', { stairs: { to: 9, along: 'z' } }),
  // The golden corridor, in 1986 and then in a year without a number.
  room(-196, 18, 0, 22, 10, 13.4, 'gold', 'tiles'), room(-200, 18, -196, 90, 10, 13.6, 'sewer', 'silt'),
  room(-200, 90, -196, 106, 10, 16, 'bare', 'steel', { stairs: { to: 0, along: 'z' } }),
  room(-280, 106, -180, 156, 0, 26, 'hall', 'slab'),
  room(-272, 156, -268, 164, 0, 4, 'bare', 'slab'),
  room(-302, 164, -238, 262, 0, 60, 'bare', 'slab', { air: true }),
];

/** The way out, from the Foot to the end of the yard. */
export const ROUTE: Spot[] = [[25, 8], [32, 8], [88, 8], [88, 54], [76, 72], [32, 72], [13, 72], [4, 62], [-2, 58], [-2, 26], [-2, 20], [-198, 20], [-198, 108], [-230, 115], [-258, 128], [-270, 150], [-270, 166], [-270, 257]];
/** Metres from the start to each of these places. */
export const MARKS: number[] = ROUTE.reduce<number[]>((all, [x, z], i) => [...all, i ? all[i - 1] + Math.hypot(x - ROUTE[i - 1][0], z - ROUTE[i - 1][1]) : 0], []);
/** The place so many metres along the way, and the direction there. */
export function along(s: number): { x: number; z: number; dx: number; dz: number } {
  let i = MARKS.findIndex((m) => m > s);
  if (i < 0) i = MARKS.length - 1;
  i = Math.max(1, i);
  const [ax, az] = ROUTE[i - 1], [bx, bz] = ROUTE[i], long = MARKS[i] - MARKS[i - 1], k = Math.max(0, Math.min(1, (s - MARKS[i - 1]) / long));
  return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, dx: (bx - ax) / long, dz: (bz - az) / long };
}
/** Which year it is, by metres along the way. */
export const YEARS = { past: MARKS[10] - 3, future: MARKS[11] - 3, today: MARKS[12] - 8 };

const GREEN: Lamp['color'] = [0.3, 1, 0.42], EMBER: Lamp['color'] = [1, 0.36, 0.08], RED: Lamp['color'] = [1, 0.16, 0.08], WARM: Lamp['color'] = [1, 0.86, 0.6], DUST: Lamp['color'] = [0.6, 0.74, 0.8], MOSS: Lamp['color'] = [0.6, 0.95, 0.6], COLD: Lamp['color'] = [0.8, 0.95, 1];
const light = (at: Spot, y: number, color: Lamp['color'], power: number, range: number, when: Lamp['when'] = 'both'): Lamp => ({ at, y, color, power, range, when });
const tube = (at: Spot, y: number, color: Lamp['color'], power: number, range: number, when: Lamp['when'] = 'both'): Lamp => ({ at, y, color, power, range, when, tube: true });
const every = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const LAMPS: Lamp[] = [
  light([20.6, 9], 7.6, EMBER, 1.3, 12), light([26, 6], 9, EMBER, 0.6, 10),
  ...every(34, 86, 8).map((x) => tube([x, 8], 8.9, GREEN, 1.3, 9)), ...every(14, 46, 8).map((z) => tube([88, z], 8.9, GREEN, 1.3, 9)),
  ...[[78, 58], [98, 58], [78, 74], [98, 74]].map(([x, z]) => tube([x, z], 10.9, GREEN, 1.4, 15)), ...every(36, 66, 10).map((x) => tube([x, 72], 8.7, RED, 1, 10)), tube([20, 72], 11.9, GREEN, 1.1, 10),
  light([0, 72], 14, EMBER, 2, 18), light([-9, 80], 11, EMBER, 1.2, 12), light([9, 64], 11, EMBER, 1.2, 12), ...every(34, 54, 10).map((z) => tube([-2, z], 11.9, GREEN, 1, 9)), tube([-2, 26], 13, GREEN, 1, 9),
  ...every(-188, -4, 8).map((x) => tube([x, 20], 13.3, WARM, 1.35, 10, 'then')), ...every(-188, -4, 24).map((x) => tube([x, 20], 13.3, RED, 0.8, 11, 'now')),
  ...every(26, 86, 12).map((z) => light([-198, z], 13.2, MOSS, 1.5, 12, 'now')), ...every(26, 86, 12).map((z) => light([-198, z], 13.2, WARM, 1, 10, 'then')),
  light([-198, 98], 14, DUST, 1.4, 16),
  ...[[-200, 120], [-230, 142], [-262, 118], [-262, 146]].map(([x, z]) => light([x, z], 25, DUST, 3.4, 52, 'now')), light([-230, 130], 20, WARM, 2, 50, 'then'), light([-270, 150], 6, GREEN, 1.4, 14), tube([-270, 160], 3.9, GREEN, 1.3, 9),
  light([-270, 190], 40, COLD, 2.4, 90, 'now'), light([-270, 240], 40, COLD, 2.4, 90, 'now'),
];
const p = (kind: Prop['kind'], at: Spot, turn = 0, size = 1): Prop => ({ kind, at, turn, size });
const PROPS: Prop[] = [
  p('foot', [18.6, 11.4]), p('lava', [24.6, 13], 0, 0.6), p('lava', [17, 5.4], 1, 0.7), p('cables', [24, 8]),
  ...every(40, 80, 13).map((x) => p('cables', [x, 8])), p('cables', [88, 30]),
  p('pipes', [100, 53]), p('pipes', [98, 66]), p('pipes', [77, 78.4]), p('valve', [92, 60]), p('pump', [100, 74]),
  p('lava', [-11, 63], 0, 1.3), p('lava', [10, 82], 1, 1.1), p('rubble', [-10, 82], 1, 1), p('rubble', [11, 60], 2, 0.6), p('cables', [0, 68]),
  ...every(-180, -20, 32).map((x) => p('cables', [x, 20])), ...every(34, 82, 16).map((z) => p('roots', [-198, z])),
  p('turbine', [-212, 142], 0.02), p('turbine', [-244, 112], -0.02),
  ...[[-190, 116], [-226, 128], [-262, 138], [-276, 118], [-252, 150], [-184, 150]].map(([x, z], i) => p('rubble', [x, z], i, 0.9 + (i % 3) * 0.4)),
  p('slab', [-236, 126], 0.6), p('slab', [-274, 134], 1.2), p('truss', [-228, 122], 0.7), p('truss', [-256, 140], 2), p('fire', [-206, 130]), p('fire', [-272, 126]),
  p('crates', [-284, 180], 0.4), p('crates', [-256, 200], 1.1), p('rubble', [-290, 214], 1, 1.4), p('rubble', [-250, 236], 2, 1.2), p('slab', [-260, 186], 0.4), p('slab', [-282, 230], 1),
];
const g = (at: Spot, turn: number, hail: string, hint: string): Ghost => ({ at, turn, to: [at[0] - 20, 20], hail, hint });
const WHAT = 'What is happening?', PRESSED = 'We pressed it. We pressed it!';
/** Only the first one finds words. */
const GHOSTS: Ghost[] = [g([-24, 19], -1.6, WHAT, PRESSED), ...every(-170, -44, 21).map((x, i) => g([x, i % 2 ? 21.2 : 18.8], i, WHAT, PRESSED)), g([-150, 19], 2, WHAT, PRESSED)];

export const END_PLAN: InsidePlan = { storeys: [{ shift: [0, 0], rooms: ROOMS }], lamps: LAMPS, props: PROPS, ghosts: GHOSTS, links: [], deeper: [], exits: [], out: [-270, 257] };

export const END: LevelSource = {
  name: 'The End of the World',
  act: 'end',
  start: { at: [23.4, 8.6], yaw: Math.PI / 2 - 0.5 },
  reactor: [0, 72], haze: 0x0b0c0d, inside: END_PLAN,
  perimeter: [], fences: [], plazas: [], sludge: [], cars: [], barrels: [],
  stage: () => 0, artefact: [24, 6], button: true, carried: { power: 6, dose: 0 }, ringer: 'carried',
  station: { corner: [30, 6], along: [30, 10] },
  anomalies: [], monsters: [], ambush: [], radiation: [], medkits: [], ammo: [], iodine: [], power: [], notes: [],
  signs: [
    { lines: ['217/2'], at: [26, 4.06], y: 2.4, width: 2, height: 0.7, turn: 0, dark: true, ink: '#c23a2a' },
    { lines: ['305/2'], at: [0, 85.94], y: 2.6, width: 2, height: 0.7, turn: Math.PI, dark: true, ink: '#c23a2a' },
    { lines: ['01:23:40'], at: [-60, 18.06], y: 2.3, width: 2.4, height: 0.7, turn: 0, dark: true, ink: '#ffd070' },
    { lines: ['01:23:58'], at: [-140, 18.06], y: 2.3, width: 2.4, height: 0.7, turn: 0, dark: true, ink: '#ff7050' },
  ],
};
