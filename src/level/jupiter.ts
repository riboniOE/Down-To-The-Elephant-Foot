import type { World } from '../sim/world';
import { quietSince } from '../sim/friends';
import { did, during, since, surging, type TaskPlan } from '../sim/tasks';
import type { LevelSource } from './city';
import type { InsidePlan, Lamp, Prop, Room } from './rooms';
import type { Spot } from './shapes';

/**
 * Chapter two, inside the Jupiter factory. Places are metres from the front corner of the gatehouse in chapter one: x runs
 * along its front and z into the works. That frame is turned against the real north by `TURN`, and the compass knows it.
 *
 * What is known, from OpenStreetMap: the outlines of the gatehouse, the link behind it, the office block and the main shop floor.
 * Every room upstairs lies within them, at its real distance. The rooms themselves, and all of the basement, are our own guess.
 */
export const TURN = Math.atan2(0.6157, 0.788);

/** The basement lies under the shop floor. It is laid out beside it, because the rules only know one height for each place. */
const SHIFT: Spot = [120, 0];
const L = (x: number, z: number): Spot => [x + SHIFT[0], z + SHIFT[1]];
const LOW = -6;

type Finish = Room['wall'];
const room = (x0: number, z0: number, x1: number, z1: number, y: number, top: number, wall: Finish, floor: Finish, more: Partial<Room> = {}): Room =>
  ({ at: [x0, z0, x1, z1], y, top, wall, floor, ...more });

const UPSTAIRS: Room[] = [
  // The gatehouse, whose gate has just fallen shut, and its long wing.
  room(-30, 0, -2, 20, 0, 5, 'hall', 'slab', { ceiling: 'bare' }),
  room(-50, 8, -30, 12, 0, 3.2, 'paint', 'tiles'),
  // The link to the office block, and through it to the shop floor.
  room(-50, 12, -46, 48, 0, 3.2, 'paint', 'tiles'),
  room(-80, 48, -12, 52, 0, 3.2, 'paint', 'tiles'),
  room(-50, 52, -46, 72, 0, 3.2, 'paint', 'tiles'),
  // The canteen.
  room(-34, 52, -30, 54, 0, 2.6, 'paint', 'tiles'),
  room(-44, 54, -18, 64, 0, 3.4, 'paint', 'tiles'),
  // The workshop. Its front and its left wall are outer walls of the real building.
  room(-102, 72, -30, 104, 0, 7, 'hall', 'slab', { ceiling: 'bare' }),
  room(-30, 86, -28, 88, 0, 2.6, 'paint', 'tiles'),
  room(-28, 82, -16, 92, 0, 3, 'paint', 'tiles'),
  // The locked wing: three rooms, and the hall of the lift.
  room(-18, 58, -16, 60, 0, 2.6, 'bare', 'slab'),
  room(-16, 54, 0, 64, 0, 3, 'white', 'steel'),
  room(0, 58, 2, 60, 0, 2.6, 'white', 'steel'),
  room(2, 54, 16, 64, 0, 3, 'white', 'steel'),
  room(8, 64, 12, 72, 0, 2.6, 'white', 'steel'),
  room(0, 72, 26, 90, 0, 4.4, 'white', 'steel'),
  room(26, 80, 28, 82, 0, 2.6, 'white', 'steel'),
  room(28, 74, 40, 88, 0, 3.4, 'bare', 'slab'),
  room(32, 88, 36, 92, 0, 2.8, 'steel', 'steel'),
];
const CELLAR: Room[] = [
  room(32, 88, 36, 92, LOW, LOW + 2.8, 'steel', 'steel'),
  // The laboratory.
  room(32, 86, 36, 88, LOW, LOW + 2.8, 'paint', 'tiles'),
  room(8, 62, 40, 86, LOW, LOW + 3.4, 'paint', 'tiles'),
  // The stairs up to the yard door, from where the cloud comes in the end.
  room(22, 40, 26, 44, 0, 3, 'bare', 'slab'),
  room(22, 44, 26, 60, 0, 3, 'bare', 'slab', { stairs: { to: LOW, along: 'z' } }),
  room(22, 60, 26, 62, LOW, LOW + 3, 'bare', 'slab'),
  // Past the window to the yard, to the washroom.
  room(-20, 72, 8, 76, LOW, LOW + 3, 'paint', 'tiles'),
  room(-24, 72, -20, 76, LOW, LOW + 2.8, 'bare', 'tiles'),
  room(-44, 66, -24, 82, LOW, LOW + 3.6, 'tiles', 'tiles'),
];

const RED: Lamp['color'] = [1, 0.18, 0.08], COLD: Lamp['color'] = [0.72, 0.9, 1], WARM: Lamp['color'] = [1, 0.74, 0.42], SICK: Lamp['color'] = [0.55, 1, 0.3], DAY: Lamp['color'] = [0.66, 0.78, 0.5], PALE: Lamp['color'] = [0.5, 0.62, 0.8];
/** Lamps under the ceiling. Those marked `then` need the current from the switchboard. */
const tube = (at: Spot, y: number, color = COLD, power = 1.1, range = 12, when: Lamp['when'] = 'then'): Lamp => ({ at, y, color, power, range, when, tube: true });
const light = (at: Spot, y: number, color: Lamp['color'], power: number, range: number, when: Lamp['when'] = 'both'): Lamp => ({ at, y, color, power, range, when });

export const WINDOWS: { id: string; at: Spot; turn: number; name: string }[] = [
  { id: 'shutter1', at: [-38, 72.35], turn: 0, name: 'right' }, { id: 'shutter2', at: [-78, 72.35], turn: 0, name: 'left' }, { id: 'shutter3', at: [-101.65, 90], turn: Math.PI / 2, name: 'end' },
];
/** Middle of the window beside a crank. */
export const paneOf = ({ at: [x, z], turn }: { at: Spot; turn: number }): Spot => [x + Math.cos(turn) * 2.6, z - Math.sin(turn) * 2.6];

const LAMPS: Lamp[] = [
  // One emergency lamp in each place, on a battery that should have died long ago.
  light([-11, 6], 3.6, WARM, 1.6, 15), tube([-20, 13], 4.8, COLD, 1.2, 16), light([-40, 10], 2.6, RED, 0.9, 11),
  tube([-48, 22], 3.1), light([-48, 30], 2.6, RED, 1, 13), tube([-48, 40], 3.1), light([-48, 50], 2.7, WARM, 1.1, 13), tube([-48, 62], 3.1, COLD, 1, 13),
  tube([-66, 50], 3.1), light([-78, 50], 2.7, RED, 0.9, 10), tube([-30, 50], 3.1), light([-14, 50], 2.7, RED, 0.9, 10),
  tube([-38, 59], 3.3, COLD, 1.1, 13), tube([-25, 59], 3.3, COLD, 1.1, 13), light([-20, 56], 2.4, RED, 0.7, 8),
  ...[-92, -76, -60, -42].flatMap((x) => [80, 96].map((z) => tube([x, z], 6.8, COLD, 2.3, 20))),
  light([-48, 74], 4.4, WARM, 1.2, 16), light([-60, 100], 3.4, RED, 1.1, 17), light([-90, 100], 3.2, RED, 0.9, 14),
  ...WINDOWS.flatMap((w) => { const [x, z] = paneOf(w); return [light([x + Math.sin(w.turn) * 1.4, z + Math.cos(w.turn) * 1.4], 3, SICK, 1.5, 15, 'now')]; }),
  light([-22, 87], 2.4, WARM, 1.2, 10),
  // The locked wing has hardly any light of its own.
  light([-8, 59], 2.6, PALE, 0.42, 11), light([9, 59], 2.6, PALE, 0.34, 11), light([13, 81], 3.8, PALE, 0.36, 15), light([4, 87], 1.6, RED, 0.3, 9),
  tube([34, 80], 3.3, WARM, 1.3, 14, 'both'), tube([34, 90], 2.7, COLD, 1, 7, 'both'),
  tube(L(34, 90), LOW + 2.7, COLD, 1, 7, 'both'), tube(L(34, 82), LOW + 3.3, COLD, 1.2, 14, 'both'), tube(L(16, 80), LOW + 3.3, WARM, 1.1, 14, 'both'), tube(L(31, 67), LOW + 3.3, COLD, 0.9, 13, 'both'), light(L(13, 66), LOW + 1.6, WARM, 1.1, 9),
  light(L(24, 58), LOW + 2.4, SICK, 0.8, 9), light(L(24, 42), 2.2, SICK, 1.2, 10),
  light(L(-6, 73), LOW + 2, DAY, 1.6, 10), tube(L(4, 74), LOW + 2.9, RED, 0.9, 10, 'both'), tube(L(-17, 74), LOW + 2.9, COLD, 0.8, 10, 'both'),
  tube(L(-34, 70), LOW + 3.5, COLD, 1.2, 14, 'both'), light(L(-34, 78), LOW + 0.6, SICK, 0.9, 9),
];

const p = (kind: Prop['kind'], at: Spot, turn = 0, size = 1, up = 0): Prop => ({ kind, at, turn, size, up });
const EAST = -Math.PI / 2, WEST = Math.PI / 2, BACK = Math.PI;
/** The long belts, and the rail above them from which the recorders hung. */
export const BELTS: Spot[] = [[-88, 88], [-70, 88], [-88, 96], [-70, 96]];
const PROPS: Prop[] = [
  p('bigdoor', [-11, 0.3]), p('cabinet', [-28.6, 4], WEST), p('desk', [-5, 17]), p('crates', [-26, 17.5], 0.3), p('crates', [-23.6, 18], 1.2), p('rubble', [-4.4, 11], 0, 0.8), p('column', [-22, 10]), p('column', [-10, 10]), p('cables', [-16, 15]),
  p('cabinet', [-49, 26], WEST), p('crates', [-46.9, 36], WEST), p('cables', [-48, 44]), p('rubble', [-71, 51.2], 0, 0.6), p('waitbench', [-24, 48.5]), p('waitbench', [-60, 48.5]),
  // The canteen, set for a lunch that nobody ate.
  ...[-40, -34, -27].flatMap((x) => [57, 61.6].map((z) => p('table', [x, z]))), p('counter', [-31, 63.3], BACK), p('shelf', [-43.4, 60], WEST), p('slogan', [-31, 54.06], 0),
  // The workshop.
  ...BELTS.map((at) => p('belt', at)), ...BELTS.map((at) => p('overhead', at)),
  ...[-54, -46, -38].flatMap((x) => [82, 90, 98].map((z) => p('bench', [x, z]))), p('bench', [-92, 79]), p('bench', [-70, 79]), p('bench', [-62, 102.6]),
  ...[-96, -79, -61].flatMap((x) => [84, 92].map((z) => p('column', [x, z]))), p('shelf', [-36, 103.4], BACK), p('shelf', [-40, 103.4], BACK), p('cabinet', [-101.2, 80], WEST), p('rubble', [-99.5, 101.5], 0, 0.9), p('cables', [-50, 94]), p('cables', [-84, 92]),
  // The foreman's office.
  p('desk', [-22, 89.6]), p('cabinet', [-26, 91.2], BACK), p('shelf', [-17, 85], EAST),
  // The locked wing.
  p('cabinet', [-12, 54.8]), p('cabinet', [-8, 54.8]), p('instruments', [-6, 62.8], BACK), p('instruments', [-11, 62.8], BACK),
  p('robot', [6, 56.5], 0.6), p('robot', [12, 56.2], 2), p('instruments', [5, 62.8], BACK),
  p('robot', [5, 76], 0.4), p('robot', [5, 84], 2.2), p('robot', [21, 76], 3.4), p('robot', [21, 86], 1), p('bench', [13, 76]), p('bench', [13, 86]), p('console', [24.6, 84], EAST),
  p('crates', [38.6, 76], 0.4), p('crates', [30, 86.6], 0.1), p('cables', [36, 78]),
  // The laboratory, where the expedition slept between the instruments.
  p('instruments', L(34, 76)), p('instruments', L(29, 76)), p('instruments', L(14, 70)), p('instruments', L(19, 70)), p('instruments', L(33, 68)), p('cabinet', L(39.3, 82), EAST), p('cabinet', L(39.3, 72), EAST), p('shelf', L(20, 85.3), BACK), p('shelf', L(9, 80), WEST),
  p('bedroll', L(25, 80), 0.2), p('bedroll', L(24.5, 83), -0.1), p('bedroll', L(16.5, 65), 1.4), p('bedroll', L(12, 66.4), 1.7), p('bedroll', L(28.5, 70.6), 0.4), p('lantern', L(14.2, 67)), p('lantern', L(23, 81.6)), p('crates', L(10.4, 64), 0.2), p('desk', L(28, 84.6)),
  p('yard', L(-6, 72.06)), p('waitbench', L(-14, 75.4), BACK),
  // The washroom, and the drain in its floor.
  p('showers', L(-34, 68)), p('basins', L(-29, 81.6), BACK), p('basins', L(-40, 81.6), BACK), p('grating', L(-34, 75)), p('waitbench', L(-43.4, 73), WEST), p('cables', L(-27, 70)),
];

const DRAIN = L(-34, 75);
const EXITS: InsidePlan['exits'] = [
  { at: [-46.06, 10], y: 2.7, turn: EAST, arrow: '→' }, { at: L(8.06, 74), y: 2.7, turn: WEST, arrow: '←' }, { at: L(-24.06, 77), y: 2.7, turn: EAST, arrow: '↓' },
];

export const JUPITER_PLAN: InsidePlan = {
  storeys: [{ shift: [0, 0], rooms: UPSTAIRS }, { shift: SHIFT, rooms: CELLAR }], lamps: LAMPS, props: PROPS, ghosts: [], exits: EXITS,
  links: [{ kind: 'lift', at: [34, 90], r: 1.6, to: L(34, 90), from: 0, down: LOW }],
  deeper: [], out: DRAIN, leads: 'down',
};

/** The way of the cloud: down the stairs, through the laboratory, past the window and into the washroom. */
export const CLOUD: Spot[] = [L(24, 42), L(24, 66), L(8, 74), L(-24, 74), L(-44, 74)];
const legs = CLOUD.slice(1).map((b, i) => Math.hypot(b[0] - CLOUD[i][0], b[1] - CLOUD[i][1]));
/** How fast it comes, in metres per second, after a moment on the stairs. A walk is more than twice as fast. */
const PACE = 2, PAUSE = 6;
/** The shutters only give way once Pavel has found his rest, so that nothing else is on its way during that. */
export const broken = (w: World): boolean => during(w, 'drain') && w.tasks!.clock > 0;
/** How far the cloud has come along its way, or -1 before the shutters break. */
export const cloudAt = (w: World): number => (broken(w) ? Math.max(0, w.tasks!.clock - PAUSE) * PACE + 0.01 : -1);
/** How far along that way a place lies. */
export function alongCloud(x: number, z: number): number {
  let best = Infinity, far = 0, sum = 0;
  CLOUD.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = CLOUD[i], dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (legs[i] ** 2))), d = Math.hypot(ax + dx * k - x, az + dz * k - z);
    if (d < best) { best = d; far = sum + legs[i] * k; }
    sum += legs[i];
  });
  return far;
}

/** The three rooms where the lamp goes out. */
const unlit = (w: World) => during(w, 'lift') && !did(w, 'crossed') && w.x > -15 && w.x < 28 && w.level.inside?.roomAt(w.x, w.z)?.storey === 0;

/** The two levers at the ends of the long corridor, tried before there is any real current. */
const EARLY = { prompt: 'Pull the lever', toast: 'The lamps come on' };

const TASKS: TaskPlan = {
  steps: [
    { id: 'shutters', goal: 'Close the shutters in the workshop', switches: WINDOWS.map((w) => w.id), calls: [{ after: 34, kind: 'anchutka', at: [[-98, 76], [-96, 78]] }] },
    { id: 'current', goal: 'Give current to the switchboard, in the foreman’s office', switches: ['current'] },
    {
      id: 'wing', goal: 'Open the locked wing, behind the canteen. Switches', switches: ['breaker1', 'breaker2'],
      calls: [{ after: 9, kind: 'kikimora', at: [[-66, 92], [-59, 94]], up: 2.4 }, { after: 12, kind: 'kikimora', at: [[-84, 94]], up: 2.4 }],
    },
    { id: 'lift', goal: 'Take the goods lift to the laboratory', switches: ['lift'] },
    { id: 'lab', goal: 'Find a way out of the laboratory', reach: { at: L(5, 74), r: 3 } },
    { id: 'drain', goal: 'Find the way into the sewers', calls: [{ after: 5, kind: 'anchutka', at: [L(-31, 75), L(-37, 76), L(-33, 72.6)] }, { after: 11, kind: 'anchutka', at: [L(-36, 78), L(-32, 78)] }] },
  ],
  switches: [
    ...WINDOWS.map((w): TaskPlan['switches'][number] => ({ id: w.id, at: w.at, turn: w.turn, look: 'crank', prompt: 'Turn the crank', toast: 'Shutter closed' })),
    { id: 'current', at: [-22, 82.9], turn: 0, look: 'board', prompt: 'Put the Omni-Charge to the switchboard', toast: 'The hall has current' },
    { id: 'breaker1', at: [-79.1, 50], turn: WEST, look: 'breaker', prompt: 'Turn the switch', toast: 'Lock of the wing: one switch turned', early: EARLY },
    { id: 'breaker2', at: [-12.9, 50], turn: EAST, look: 'breaker', prompt: 'Turn the switch', toast: 'Lock of the wing: one switch turned', early: EARLY },
    { id: 'lift', at: [34, 91.2], turn: BACK, look: 'lift', prompt: 'Go down to the laboratory', ride: 0 },
    { id: 'tape1', at: L(18.9, 84.6), turn: BACK, look: 'tape', prompt: 'Play the first tape', from: 'lab' },
    { id: 'tape2', at: L(21.6, 84.6), turn: BACK, look: 'tape', prompt: 'Play the second tape', from: 'lab' },
    { id: 'tape3', at: L(24.3, 84.6), turn: BACK, look: 'tape', prompt: 'Play the third tape', from: 'lab' },
  ],
  gates: [
    { id: 'wing', corner: [-17, 58], along: [-17, 60], high: 2.6, look: 'steel', open: (w) => did(w, 'wing') },
    { id: 'above', corner: [32, 88.2], along: [36, 88.2], thick: 0.2, high: 2.8, look: 'lift', open: (w) => !did(w, 'lift') },
    { id: 'below', corner: L(32, 87.8), along: L(36, 87.8), thick: 0.2, high: 2.8, look: 'lift', open: (w) => did(w, 'lift') && !w.ride },
    { id: 'stairs', corner: L(22, 60), along: L(26, 60), high: 3, look: 'steel', open: broken },
  ],
  // Vera needs a moment, too.
  holds: (w) => during(w, 'drain') && !quietSince(w, 4),
  hiders: [[-99.6, 97.6]],
  dose(w) {
    if (w.level.inside!.roomAt(w.x, w.z)?.storey !== 0) return w.ride ? 0 : Math.max(0, Math.min(1, (cloudAt(w) - alongCloud(w.x, w.z)) / 4 + 0.4)) * 13;
    // Every open window lets the cloud in.
    return WINDOWS.reduce((sum, o) => { const [x, z] = paneOf(o); return did(w, o.id) ? sum : sum + 0.18 * +(w.z > 70) + 3 * Math.max(0, 1 - Math.hypot(w.x - x, w.z - z) / 13); }, 0);
  },
  lampFails: unlit,
  sight: (w) => (unlit(w) && !w.lamp ? 1 : 0),
  lit: (w) => surging(w) || since(w, 'current') > 0.8,
};

export const JUPITER: LevelSource = {
  name: 'Jupiter Factory',
  lockers: true,
  start: { at: [-11, 5], yaw: BACK - 0.5 },
  reactor: [2930, 1890],
  haze: 0x090b08,
  turned: TURN,
  inside: JUPITER_PLAN,
  tasks: TASKS,
  perimeter: [], fences: [], plazas: [], sludge: [], cars: [], barrels: [],
  stage: () => 0,
  camps: [[-48, 60], [-12, 59], [34, 78], L(20, 74), L(-22, 74)],
  artefact: DRAIN,
  button: true,
  carried: { power: 1.4, dose: 0.06 },
  station: { corner: [-13, 0], along: [-9, 0] },
  anomalies: [[-48, 34]],
  traps: { shock: [[-66, 76.5], L(2, 73.4)], flame: [[-84, 100.5]] },
  monsters: [[-82, 84], [-56, 94], [13, 81], L(12, 82)],
  ambush: [],
  khorts: [[-70, 84], [-66, 86], [-72, 80], [9, 79], [16, 84]],
  /** Pavel, with his face to the wall, where the corridor ends at the washroom. */
  friend: { kind: 'pavel', at: L(-16.5, 73.2), yaw: 0, after: (w) => during(w, 'lab') },
  beasts: { kikimora: [[-25, 62], [20, 81]], anchutka: [L(37, 65), L(35, 71)] },
  carries: ['gvozd', 'kuvalda', 'groza'],
  arms: { scrap: [[-6, 14], [-36, 101], [38, 84], L(38, 78)], charge: [[-42, 62.6], [23, 73.4], L(10, 84)], jars: [[-100, 86], L(38, 63.6)] },
  medkits: [[-20, 18], [-43, 55.4], [-52, 102], [-18, 90.6], [24.6, 89], L(38, 85), L(-26, 67.4)],
  ammo: [[-27, 9], [-68, 50], [-32, 76], [-74, 102], [-100, 94], [-14.6, 56], [39, 87], L(10, 70), L(-10, 74.6)],
  iodine: [[-47, 70], [-56, 74], [-98, 82], [-20, 91], L(37, 67), L(-19, 73)],
  power: [[-3.4, 3], [-90, 102], [14.8, 62.8], L(9.6, 76.4)],
  radiation: [],
  notes: [
    { at: [-50, 84.4], title: 'On a workbench', text: 'Plan for April: 4,000 recorders. Finished: 3,112. Remark: the rest on Monday.' },
    { at: [-24.6, 89.6], title: 'Foreman’s office', text: 'If the inspector asks what is behind the canteen, it is a second canteen.' },
    { at: L(31, 78), title: 'Laboratory, a list', text: 'Boots, one pair: clean. Coat: clean. Coat: clean. Man: see next page. There is no next page.' },
    { at: L(27.2, 81.4), title: 'Beside a bedroll', text: 'We drew lots after all, the ones who stayed. The winner gets the bed by the door.' },
  ],
  signs: [
    { lines: ['ЦЕХ № 2'], at: [-48, 71.94], y: 2.9, width: 2.2, height: 0.42, turn: BACK, ink: '#e8dcb0' },
    { lines: ['ЇДАЛЬНЯ'], at: [-32, 51.94], y: 2.85, width: 1.8, height: 0.42, turn: BACK, ink: '#e8dcb0' },
    { lines: ['МАЙСТЕР'], at: [-30.06, 87], y: 3, width: 1.8, height: 0.42, turn: EAST, ink: '#e8dcb0' },
    { lines: ['НЕ РОЗМОВЛЯТИ', 'НЕ ФОТОГРАФУВАТИ', 'НЕ ПИТАТИ'], at: [-8, 63.94], y: 1.9, width: 3, height: 1, turn: BACK, ink: '#b8402c' },
    { lines: ['ЛАБОРАТОРІЯ ↓'], at: [34, 73.94 + 0.12], y: 2.4, width: 2.6, height: 0.5, turn: 0, ink: '#e8dcb0' },
    { lines: ['ДУШОВА'], at: L(-19.94, 74), y: 2.45, width: 1.5, height: 0.35, turn: WEST, ink: '#e8dcb0' },
  ],
};
