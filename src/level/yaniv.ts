import type { World } from '../sim/world';
import { did, during, type TaskPlan } from '../sim/tasks';
import type { LevelSource } from './city';
import type { InsidePlan, Lamp, Prop, Room } from './rooms';
import type { Spot } from './shapes';

/**
 * Chapter four, Yaniv, the station of Pripyat. Places are metres east and south of the west end of its platform, on the main line.
 *
 * What is known, from OpenStreetMap: the lines run almost exactly east and west here, about five metres apart, with the station
 * on their south side, and the railway bridge is 900 metres to the east. The covered cutting, the crash and the trains are invented:
 * the real station lies under the open sky.
 */
const EAST = -Math.PI / 2, WEST = Math.PI / 2, BACK = Math.PI;
type Finish = Room['wall'];
const room = (x0: number, z0: number, x1: number, z1: number, y: number, top: number, wall: Finish, floor: Finish, more: Partial<Room> = {}): Room =>
  ({ at: [x0, z0, x1, z1], y, top, wall, floor, ceiling: 'bare', ...more });

/** Height of the floor in the carriages, and the west end of each. */
const DECK = 1.2, LONG = 24;
export const COACHES = [-108, -82, -56, -30];
/** The windows on the side of the aisle, from west to east. Forty-eight, as the suit counts them. */
export const PANES: { x: number; y: number; z: number }[] = COACHES.flatMap((c) => Array.from({ length: 12 }, (_, i) => ({ x: c + 1 + i * 2, y: DECK + 1.42, z: 2 })));
/** In this one nobody walks along. */
export const EMPTY = 40;

const ROOMS: Room[] = [
  // Where the two trains met, and the hatch between the rails.
  room(-190, -4, -172, 4, 0, 7, 'burnt', 'gravel'),
  room(-172, -6, -152, 6, 0, 7, 'bare', 'gravel'),
  room(-152, -4, -112, 4, 0, 6.4, 'bare', 'gravel', { vault: 1.6 }),
  // The long train. Its carriages fill the cutting, so the way leads through them.
  room(-112, -2, -108, 2, 0, 4.4, 'bare', 'steel', { stairs: { to: DECK, along: 'x' } }),
  ...COACHES.map((x) => room(x, -2, x + LONG, 2, DECK, DECK + 2.4, 'coach', 'carpet', { ceiling: 'white' })),
  ...COACHES.slice(1).map((x) => room(x - 2, 0, x, 2, DECK, DECK + 2.2, 'steel', 'steel', { ceiling: 'steel' })),
  room(-6, -2, -2, 2, DECK, 4.4, 'bare', 'steel', { stairs: { to: 0, along: 'x' } }),
  // The station: three tracks, and a platform under a broken roof.
  room(-2, -14, 86, 4, 0, 10, 'hall', 'gravel'),
  room(2, 4, 66, 14, 0.5, 10, 'hall', 'slab'),
  room(16, 14, 18, 16, 0.5, 3, 'paint', 'tiles'),
  room(12, 16, 26, 24, 0.5, 3.7, 'paint', 'tiles', { ceiling: 'ceiling' }),
  // Up to the signal room, which looks out over the tracks.
  room(36, 14, 40, 20, 0.5, 4, 'paint', 'tiles', { ceiling: 'ceiling' }),
  room(40, 16, 52, 20, 0.5, 7.4, 'paint', 'steel', { stairs: { to: 4.5, along: 'x' }, ceiling: 'ceiling' }),
  room(52, 14, 66, 22, 4.5, 7.4, 'paint', 'tiles', { ceiling: 'ceiling' }),
  // The single line on, the points behind it, the siding, and the way out.
  room(86, -2, 136, 2, 0, 5.4, 'bare', 'gravel', { vault: 1.2 }),
  room(136, -12, 160, 4, 0, 7, 'bare', 'gravel'),
  room(160, -12, 232, -8, 0, 5.4, 'bare', 'gravel', { vault: 1.2 }),
  room(160, -2, 204, 2, 0, 5.4, 'bare', 'gravel', { vault: 1.2 }),
  room(204, -4, 216, 4, 0, 6.4, 'bare', 'gravel', { vault: 1.6 }),
];

const RED: Lamp['color'] = [1, 0.18, 0.08], GREEN: Lamp['color'] = [0.4, 1, 0.5], COLD: Lamp['color'] = [0.72, 0.9, 1], WARM: Lamp['color'] = [1, 0.74, 0.42], GREY: Lamp['color'] = [0.62, 0.68, 0.74];
const tube = (at: Spot, y: number, color = COLD, power = 1.1, range = 12, when: Lamp['when'] = 'both'): Lamp => ({ at, y, color, power, range, when, tube: true });
const light = (at: Spot, y: number, color: Lamp['color'], power: number, range: number, when: Lamp['when'] = 'both'): Lamp => ({ at, y, color, power, range, when });

/** Holes in the roof of the station. */
const WELLS: NonNullable<InsidePlan['wells']> = [{ at: [13, -5], r: 2.3, up: 1.6 }, { at: [34, 8], r: 2.5, up: 1.6 }, { at: [71, -6], r: 2.3, up: 1.6 }];

const LAMPS: Lamp[] = [
  // The headlamp that nobody has switched off.
  light([-172.5, 1.2], 2.6, WARM, 2.2, 22), light([-184, -3], 3, RED, 1.2, 12), tube([-160, 4], 6.8, RED, 0.9, 15),
  tube([-146, 0], 6.2, COLD, 0.8, 13), tube([-130, 0], 6.2, RED, 0.9, 14), light([-114, 3], 3, WARM, 1, 10),
  ...COACHES.flatMap((x, i) => [4, 12, 20].map((d) => tube([x + d, 1], DECK + 2.36, i === 1 && d > 4 ? RED : WARM, i === 1 ? 0.55 : 0.95, 9))),
  ...WELLS.map(({ at }) => light(at, 9.8, GREY, 2.6, 23)),
  light([2, -10], 4, RED, 0.9, 14), light([48, 12], 3.6, RED, 1, 13),
  ...[8, 24, 42, 60].map((x) => tube([x, 9], 9.9, COLD, 1.6, 19, 'then')), ...[4, 30, 56, 78].map((x) => tube([x, -8], 9.9, COLD, 1.5, 20, 'then')),
  tube([19, 20], 3.6, WARM, 1, 11), light([38, 17], 3.2, GREEN, 0.8, 9), light([46, 18], 6.6, WARM, 0.8, 10), light([60, 18], 6.8, WARM, 0.8, 9, 'now'), tube([59, 18], 7.3, COLD, 1.4, 13, 'then'),
  light([80, 3], 3.2, WARM, 1.2, 14),
  tube([98, 0], 5.2, COLD, 0.8, 13, 'then'), tube([118, 0], 5.2, RED, 0.9, 14), tube([148, -4], 6.8, COLD, 1.2, 18), light([157, 2], 3, GREEN, 1, 11), light([164, -10], 3.4, RED, 1, 13),
  tube([172, 0], 5.2, COLD, 0.7, 12), light([192, 0], 3.4, GREY, 0.9, 14), light([210, 0], 3.6, GREY, 2.6, 24),
];

const p = (kind: Prop['kind'], at: Spot, turn = 0, size = 1, up = 0): Prop => ({ kind, at, turn, size, up });
const PROPS: Prop[] = [
  p('wreck', [-181, 0]), p('rubble', [-170.4, -4.4], 0, 0.8), p('rubble', [-170.6, 4.6], 1, 0.7), p('cables', [-168, -2]), p('ring', [-162.6, 0]), p('crates', [-155, 5], 0.2), p('bedroll', [-157.6, 5.2], 0.1), p('lantern', [-159.2, 4.8]),
  // Rails: `size` is their length.
  p('rails', [-142, 0], 0, 60), p('rails', [42, 0], 0, 88), p('rails', [42, -6], 0, 88), p('rails', [42, -11.6], 0, 88), p('rails', [111, 0], 0, 50), p('rails', [170, 0], 0, 68), p('rails', [210, 0], 0, 12), p('rails', [196, -10], 0, 72),
  p('coachend', [-108.05, 0], EAST), p('coachend', [-5.95, 0], WEST),
  ...COACHES.flatMap((c) => Array.from({ length: 5 }, (_, i) => p('berths', [c + 4 + i * 4, -1], 0, c + i))),
  // The platform.
  p('edge', [34, 4.3], 0, 64), ...[10, 26, 42, 58].map((x) => p('column', [x, 12.6])), p('waitbench', [15, 11]), p('waitbench', [30, 11]), p('waitbench', [46, 11]), p('clock', [22, 6.6]),
  p('speaker', [6, 5.4]), p('speaker', [34, 5.4]), p('speaker', [62, 5.4]), p('rubble', [35, 9.6], 0, 0.8), p('rubble', [13, -3], 0, 0.7), p('rubble', [75, -9.4], 1, 0.8), p('slab', [30.4, 7.6], 0.6, 0.6), p('truss', [34, -2.6], 0.3), p('cables', [50, 8]), p('cables', [20, -9]),
  p('coach', [28, -6]), p('coach', [54, -6]), p('coach', [22, -11.6]), p('coach', [48, -11.6]),
  // The stationmaster's office, and the signal room.
  p('desk', [20, 22]), p('cabinet', [13.2, 21], WEST), p('waitbench', [23, 17]), p('shelf', [25.4, 21], EAST),
  p('frame', [56, 21], BACK), p('desk', [63, 21]), p('cabinet', [65.2, 17.6], EAST), p('cables', [56, 17]),
  p('crates', [139, -11], 0.3), p('column', [148, -2.6]), p('rubble', [157, 2.8], 0, 0.7), p('cables', [144, 0]), p('pipes', [147, 3.2]),
  p('roots', [198, 0]), p('roots', [190, 0], 1), p('mouth', [215.9, 0], EAST),
];

const OUT: Spot = [211, 0];

export const YANIV_PLAN: InsidePlan = {
  storeys: [{ shift: [0, 0], rooms: ROOMS }], lamps: LAMPS, props: PROPS, ghosts: [], links: [], wells: WELLS, deeper: [], out: OUT, leads: 'on',
  exits: [{ at: [38, 14.06], y: 2.9, turn: 0, arrow: '↑' }, { at: [159.94, 0], y: 4.6, turn: EAST, arrow: '→' }],
};

/** The train that stands in the way: the engine at its west end, and four wagons in the single line. */
export const ENGINE = { from: 74, to: 86 }, WAGONS = [92.4, 104.8, 117.2, 129.6];
const HOLD = 46, TRAVEL = 92;
/** How far the train has moved, in metres. */
export function trainAt(w: World): number {
  if (did(w, 'free')) return TRAVEL;
  if (!during(w, 'free')) return 0;
  const k = Math.max(0, Math.min(1, (w.tasks!.clock - 1.5) / (HOLD - 1.5)));
  return TRAVEL * k ** 1.5;
}
/** Where the track leads at this distance east: over the points, onto the siding. */
export function trackAt(x: number): number {
  const k = Math.max(0, Math.min(1, (x - 137) / 22));
  return -10 * k * k * (3 - 2 * k);
}

const TASKS: TaskPlan = {
  steps: [
    { id: 'tracks', goal: 'Follow the tracks', reach: { at: [-114, 0], r: 3.5 } },
    { id: 'carriages', goal: 'Go through the carriages to the platform', reach: { at: [3, 3], r: 5 } },
    {
      id: 'signal', goal: 'Bring current to the signal room', switches: ['signal'],
      calls: [{ after: 13, kind: 'nav', at: [[13, -5], [34, 8]], up: 6 }, { after: 16, kind: 'nav', at: [[71, -6]], up: 6 }],
    },
    { id: 'points', goal: 'Set the points', switches: ['points1', 'points2'], calls: [{ after: 14, kind: 'likho', at: [[80, -10]] }] },
    { id: 'engine', goal: 'Start the shunting engine and move the train out of the way', switches: ['engine'], calls: [{ after: 16, kind: 'likho', at: [[41, -8.8], [36, -3.2]] }] },
    {
      id: 'free', goal: 'Hold out until the track is free', wait: HOLD,
      calls: [
        { after: 4, kind: 'khort', at: [[-1, -3.4], [-1, 3]] }, { after: 11, kind: 'anchutka', at: [[41, -3], [41, -8.8], [15, -3]] }, { after: 19, kind: 'likho', at: [[1, -9]] },
        { after: 25, kind: 'khort', at: [[-1, 0], [0, -9]] }, { after: 32, kind: 'anchutka', at: [[60, 7], [68, -9]] },
      ],
    },
    { id: 'leave', goal: 'Leave through the open tunnel mouth' },
  ],
  switches: [
    { id: 'signal', at: [59, 21.2], turn: BACK, look: 'levers', prompt: 'Put the Omni-Charge to the board', toast: 'The signal room has current' },
    { id: 'points1', at: [71, -3], turn: 0, look: 'points', prompt: 'Turn the points by hand', toast: 'Points set' },
    { id: 'points2', at: [6, -3], turn: 0, look: 'points', prompt: 'Turn the points by hand', toast: 'Points set' },
    { id: 'engine', at: [77, 2.4], turn: 0, look: 'engine', prompt: 'Start the engine with the Omni-Charge', toast: 'The engine runs' },
  ],
  gates: [
    { id: 'engine', corner: [ENGINE.from, 0], along: [ENGINE.to, 0], thick: 3, high: 3.6, look: 'none', open: (w) => trainAt(w) > 12 },
    // The wagons leave the single line one after another.
    ...[0, 1, 2, 3].map((i): TaskPlan['gates'][number] => ({ id: `train${i}`, corner: [86.2 + i * 12.45, 0], along: [86.2 + (i + 1) * 12.45, 0], thick: 3.9, high: 4, look: 'none', open: (w) => ENGINE.from + trainAt(w) > (i === 3 ? 160 : 86.2 + (i + 1) * 12.45 + 1) })),
  ],
  lit: (w) => did(w, 'signal'),
};

export const YANIV: LevelSource = {
  name: 'Yaniv Station',
  lockers: true,
  start: { at: [-166, 0], yaw: WEST },
  climbs: true,
  reactor: [2930, 1890],
  haze: 0x080a0c,
  inside: YANIV_PLAN,
  tasks: TASKS,
  perimeter: [], fences: [], plazas: [], sludge: [], cars: [], barrels: [],
  stage: () => 0,
  camps: [[-57, 1]],
  artefact: OUT,
  button: true,
  carried: { power: 1.4, dose: 0.06 },
  station: { corner: [-181, -4], along: [-177, -4] },
  anomalies: [[30, -2.9], [182, 1]],
  traps: { shock: [[150, -8]], spring: [[-138, 1.4]] },
  monsters: [[20, 18.6], [62, 16.4]],
  ambush: [],
  khorts: [[-76, -1], [-72, -1], [-64, -1]],
  beasts: { kikimora: [[-14, 1], [152, -10]] },
  carries: ['gvozd', 'kuvalda', 'groza'],
  arms: { scrap: [[-156, -4.6], [-28, -1], [24.6, 23], [68, 2.6]], charge: [[-60, -1], [64.6, 15], [140, 3]], jars: [[84.6, -12.6]] },
  medkits: [[-154, 4.4], [-54, -1], [25, 17], [53.4, 19.4], [83, 3], [142, -10.6]],
  ammo: [[-150, -3], [-98, -1], [-84.6, 1], [-16, -1], [3.4, 13], [48, 12.8], [54, 15], [72, 3], [138, 3]],
  iodine: [[-122, 3], [12.8, 23]],
  power: [[-159, -5], [65, 13]],
  radiation: [{ at: [-172, 0], radius: 9, rate: 1.4 }, { at: [52, -9], radius: 9, rate: 2 }],
  notes: [
    { at: [-94, -0.9], title: 'A compartment', text: 'Seat 14. Back on Sunday. Please water the tomatoes, the key is where it always is.' },
    { at: [18.4, 21.2], title: 'The stationmaster’s desk', text: '27 April, 14:00. Closed by telephone. I asked for how long. They said I would be told.' },
    { at: [61.4, 20.8], title: 'The signal room', text: 'If the bell rings and there is no train, do not go down to look. Kovalenko went down to look.' },
    { at: [32, 11.6], title: 'On a bench, on the back of a ticket', text: 'The voice called my name twice and got it right. The third time it used my mother’s voice. Expedition, day seven' },
  ],
  signs: [
    { lines: ['ЯНІВ'], at: [18, 13.94], y: 4.6, width: 5, height: 1.3, turn: BACK, ink: '#e8e4d0' },
    { lines: ['ЯНОВ'], at: [30, -13.94], y: 4.8, width: 5, height: 1.3, turn: 0, ink: '#e8e4d0' },
    { lines: ['НАЧАЛЬНИК СТАНЦІЇ'], at: [17, 13.94], y: 2.8, width: 2.4, height: 0.36, turn: BACK, ink: '#e8dcb0' },
    { lines: ['КОЛІЯ 1'], at: [46, 13.94], y: 3.4, width: 2, height: 0.5, turn: BACK, ink: '#e8dcb0' },
    { lines: ['МОСКВА – ХМЕЛЬНИЦКИЙ'], at: [-96, -1.94], y: 2.05, width: 2.4, height: 0.22, turn: 0, ink: '#e8dcb0' },
  ],
};
