import type { LevelSource } from './city';
import type { InsidePlan, Lamp, Room } from './rooms';
import type { Spot } from './shapes';

/**
 * Chapter eleven, under the roof of the dome. What is true: it is 108 metres high, 162 long and 257 wide, and two bridge
 * cranes hang below its roof. The walkways, the hole and the plates are invented. Places are metres east and south of the
 * middle of the dome, and heights count from the ground.
 */
export const SHELL = { half: 128, high: 108, long: 81 };
/** Height of the roof, which only depends on how far south one is. */
export const roofAt = (z: number): number => SHELL.high * (1 - Math.min(1, Math.abs(z / SHELL.half)) ** 2.4);

const walk = (x0: number, z0: number, x1: number, z1: number, y: number, more: Partial<Room> = {}): Room =>
  ({ at: [x0, z0, x1, z1], y, top: 130, wall: 'steel', floor: 'steel', air: true, ...more });
const ramp = (x0: number, z0: number, x1: number, z1: number, y: number, to: number): Room => walk(x0, z0, x1, z1, y, { stairs: { to, along: 'x' } });

export const ROOMS_OF_DOME: Room[] = [
  walk(-6, -114, 0, -112, 2),
  ramp(0, -114, 40, -112, 2, 16), walk(40, -114, 44, -106, 16), ramp(0, -108, 40, -106, 30, 16), walk(-4, -108, 0, -96, 30),
  ramp(0, -98, 40, -96, 30, 44), walk(40, -98, 44, -86, 44), ramp(0, -88, 40, -86, 58, 44), walk(-4, -88, 0, -76, 58),
  ramp(0, -78, 40, -76, 58, 70), walk(40, -78, 44, -66, 70), ramp(16, -68, 40, -66, 78, 70),
  walk(-16, -72, 16, -58, 78),
  // The platform below, where the last of the team stand.
  walk(-10, -54, 10, -48, 66),
];

/** Twelve plates close the hole. The one with the bolts on its inside is the last. */
export const SLOTS: Spot[] = [-70, -65.5, -61].flatMap((z) => [-7.5, -2.5, 2.5, 7.5].map((x): Spot => [x, z]));
export const LAST = 6;
export const STACK: Spot = [-14, -60], CRANE: Spot = [42.6, -72], MEN: Spot[] = [[-7, -50], [-2, -52], [3, -50], [7.4, -52]];

const GREEN: Lamp['color'] = [0.42, 1, 0.46], PALE: Lamp['color'] = [0.62, 0.78, 0.9], WARM: Lamp['color'] = [1, 0.7, 0.36];
const lamp = (at: Spot, y: number, color: Lamp['color'], power: number, range: number): Lamp => ({ at, y, color, power, range, when: 'both' });
/** `then` is the time with the hole open, and `now` the dark after it. */
const LAMPS: Lamp[] = [
  { ...lamp([0, -65], 88, GREEN, 2.6, 44), when: 'then' }, { ...lamp([0, -65], 86, PALE, 1.6, 30), when: 'then' },
  ...ROOMS_OF_DOME.filter((r) => !r.stairs).map((r) => lamp([(r.at[0] + r.at[2]) / 2, (r.at[1] + r.at[3]) / 2], r.y + 3.4, PALE, 1.1, 15)),
  ...ROOMS_OF_DOME.filter((r) => r.stairs).flatMap((r) => [0.3, 0.7].map((k) => lamp([r.at[0] + (r.at[2] - r.at[0]) * k, r.at[1] + 1], r.y + (r.stairs!.to - r.y) * k + 3.4, PALE, 1, 15))),
  lamp([42, -76], 72.6, WARM, 1.4, 10), lamp([-13, -60], 80.4, WARM, 1.2, 9),
];

export const DOME_PLAN: InsidePlan = {
  storeys: [{ shift: [0, 0], rooms: ROOMS_OF_DOME }], lamps: LAMPS, ghosts: [], links: [], deeper: [], exits: [], out: [2.5, -65.5],
  props: [],
};

export const DOME: LevelSource = {
  name: 'Closing the Sarcophagus',
  act: 'dome',
  start: { at: [-4, -113], yaw: -Math.PI / 2 },
  reactor: [0, 0], haze: 0x0b1210, inside: DOME_PLAN,
  perimeter: [], fences: [], plazas: [], sludge: [], cars: [], barrels: [],
  stage: () => 0, artefact: [0, -60], button: true, carried: { power: 6, dose: 0 },
  // Behind the start, where nothing opens.
  station: { corner: [-5.8, -114], along: [-5.8, -112] },
  anomalies: [], monsters: [], ambush: [], radiation: [], medkits: [], ammo: [], iodine: [], power: [],
  notes: [{ at: [41, -112.6], title: 'Painted on the rail', text: 'Beyond this point: 110 seconds. Work in pairs. One works, one counts.' }],
  signs: [],
};
