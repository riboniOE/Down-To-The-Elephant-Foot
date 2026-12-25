import type { LevelSource } from './city';
import type { InsidePlan, Lamp, Prop, Room } from './rooms';
import type { Spot } from './shapes';

/**
 * The cable tunnel from the radar and Reactor Five, where it comes out. The tunnel is invented, but the two places really
 * lie 9.3 km apart, and so do its ends here. The rooms are the plan of Block Four without what belongs in them.
 *
 * A place is [x, z] in metres. The tunnel comes from the south, z = 9300, and the building lies around z = 0.
 */
export const TUNNEL = 9300;
/** Where creatures stand along the walls and let Sapper pass. */
const HALFWAY = 4650;
/** The shaft of the reactor: its bottom, and how high up the way out of it is. */
export const SHAFT = { x0: -8, x1: 24, z0: -92, z1: -64, y: 32, top: 56 };
/** How far the upper floor is moved on the plan. */
export const UPPER = 200;
const T = -4;
/** Where somebody has made a fire, in a room beside the tunnel. */
export const FIRE = 3000;

const bare = { wall: 'bare', floor: 'slab', ceiling: 'bare' } as const;
const ground: Room[] = [
  ...[[40, FIRE - 4], [FIRE + 4, TUNNEL]].map(([a, b]): Room => ({ at: [0, a, 4, b], y: T, top: T + 3.2, wall: 'bare', floor: 'bare', long: 'tunnel' })),
  { at: [0, FIRE - 4, 4, FIRE + 4], y: T, top: T + 3.6, ...{ wall: 'bare', floor: 'slab', ceiling: 'bare' } }, { at: [-12, FIRE - 4, 0, FIRE + 4], y: T, top: T + 4, wall: 'brick', floor: 'slab', ceiling: 'bare' },
  { at: [-4, TUNNEL, 8, TUNNEL + 10], y: T, top: T + 4, wall: 'bare', floor: 'bare', ceiling: 'bare' },
  { at: [0, 28, 4, 40], y: 0, top: 6, stairs: { to: T, along: 'z' }, ...bare },
  // The turbine hall, or the place for it.
  { at: [-44, -32, 44, 28], y: 0, top: 26, wall: 'hall', floor: 'slab', ceiling: 'bare' },
  // Up to the switch room of the cranes.
  { at: [-36, -36, -16, -32], y: 7, top: 12, stairs: { to: 0, along: 'x' }, ...bare },
  { at: [-16, -36, -11, -32], y: 0, top: 6, ...bare },
  { at: [-52, -44, -36, -32], y: 7, top: 11, ...bare },
  // The corridor, the control room, the washroom and the place where the outer doors should be.
  { at: [44, -48, 48, 28], y: 0, top: 4, ...bare },
  { at: [48, -30, 52, -26], y: 0, top: 3, ...bare }, { at: [52, -38, 76, -18], y: 0, top: 5, ...bare },
  { at: [48, 6, 52, 10], y: 0, top: 3, ...bare }, { at: [52, 2, 78, 12], y: 0, top: 4, wall: 'tiles', floor: 'tiles', ceiling: 'bare' },
  // Into the shaft from below.
  { at: [4, -44, 44, -40], y: 0, top: 4, ...bare }, { at: [4, -64, 8, -44], y: 0, top: 4, ...bare },
  { at: [SHAFT.x0, SHAFT.z0, SHAFT.x1, SHAFT.z1], y: 0, top: SHAFT.top, wall: 'bare', floor: 'bare', ceiling: 'bare' },
  { at: [6, SHAFT.z0 - 4, 10, SHAFT.z0], y: 0, top: 6, ...bare },
];
const { x0, x1, z0, z1, y: HIGH, top: TOP } = SHAFT;
const upper: Room[] = [
  { at: [x0, z0, 6, z1], y: 0, top: TOP, open: true, wall: 'bare', floor: 'bare', ceiling: 'bare' }, { at: [10, z0, x1, z1], y: 0, top: TOP, open: true, wall: 'bare', floor: 'bare', ceiling: 'bare' },
  // The slab, set down as a bridge.
  { at: [6, z0, 10, z1], y: HIGH, top: TOP, wall: 'bare', floor: 'bare', ceiling: 'bare' },
  { at: [x0, z0 - 10, x1, z0], y: HIGH, top: TOP, ...bare }, { at: [x0, z1, x1, z1 + 12], y: HIGH, top: TOP, ...bare },
];

const day = (x: number, z: number, y: number, power: number, range: number): Lamp => ({ at: [x, z], y, color: [0.86, 0.95, 1], power, range, when: 'both' });
const cold = (x: number, z: number, y: number, range = 11): Lamp => ({ at: [x, z], y, color: [1, 0.86, 0.62], power: 1, range, when: 'both', tube: true });
const lamps: Lamp[] = [
  // Daylight comes in through the unfinished roof.
  ...[[-26, 8], [0, -10], [26, 8]].map(([x, z]): Lamp => ({ ...day(x, z, 24, 0.01, 1), when: 'now' })), { ...day(8, -78, 54, 0.01, 1), when: 'now' }, { ...day(8 + UPPER, -78, 54, 0.01, 1), when: 'now' },
  day(-26, 8, 24.5, 1.9, 62), day(0, -10, 24.5, 2.1, 62), day(26, 8, 24.5, 1.9, 62),
  day(8, -78, 54, 4.2, 88), day(8, -78, 24, 0.8, 34), day(8 + UPPER, -78, 54, 3.4, 40), day(8 + UPPER, -98, 44, 1.6, 22), day(8 + UPPER, -58, 44, 1.8, 22),
  cold(46, 18, 3.9), cold(46, -8, 3.9), cold(46, -40, 3.9), cold(64, -28, 4.9, 16), cold(60, 7, 3.9), cold(72, 7, 3.9), cold(24, -42, 3.9), cold(6, -54, 3.9), cold(-44, -38, 10.9, 14), cold(2, 34, 5.9),
  cold(2, TUNNEL + 5, T + 3.9), { at: [-6, FIRE], y: T + 1.1, color: [1, 0.55, 0.22], power: 1.3, range: 9, when: 'both' },
];

const COLUMNS: Spot[] = [-34, -17, 17, 34].flatMap((x) => [-22, 18].map((z): Spot => [x, z]));
const props: Prop[] = [
  ...COLUMNS.map((at): Prop => ({ kind: 'pillar', at })),
  // The foundations for the pumps and the turbine. Nothing was ever put on them.
  { kind: 'plinth', at: [-24, -4] }, { kind: 'plinth', at: [-8, -4] }, { kind: 'plinth', at: [12, -4] }, { kind: 'plinth', at: [28, -4] }, { kind: 'plinth', at: [-20, 12] }, { kind: 'plinth', at: [22, 12] },
  ...([[-41, 25], [-39.4, 23], [-41.6, 21], [40.6, 25], [41.6, 22.6], [38.6, 25.4], [-41, -29], [39.8, -29.4], [9, -1], [-22, 13.4]] as Spot[]).map((at, i): Prop => ({ kind: 'birch', at, size: 0.8 + (i % 4) * 0.22, turn: i, up: i === 8 || i === 9 ? 0 : 0 })),
  { kind: 'scaffold', at: [-41.6, 2], turn: Math.PI / 2 }, { kind: 'scaffold', at: [30, 26.4] }, { kind: 'rubble', at: [36, 8], size: 0.8 }, { kind: 'rubble', at: [-12, 24], size: 0.7 },
  { kind: 'trolley', at: [6.4, 22], turn: 0.4 }, { kind: 'crates', at: [-30, 25], turn: 0.2 }, { kind: 'bunk', at: [-26, 26.6] },
  // Every way out is walled up: at the end of the corridor, and in the hall.
  { kind: 'bricked', at: [46, 27.9], turn: Math.PI }, { kind: 'bricked', at: [46, -47.9] }, { kind: 'bricked', at: [-20, 27.9], turn: Math.PI }, { kind: 'bricked', at: [-43.9, 14], turn: Math.PI / 2 },
  // The control room.
  ...[-6, -3, 0, 3, 6].map((d): Prop => ({ kind: 'spare', at: [64 + d, -30], turn: 0 })), { kind: 'holes', at: [64, -37.8] }, { kind: 'holes', at: [75.8, -28], turn: -Math.PI / 2, size: 0.8 },
  { kind: 'basins', at: [65, 2.5] }, { kind: 'pipes', at: [73, 11.2] },
  { kind: 'cabinet', at: [-50, -34.6], turn: Math.PI / 2 }, { kind: 'cabinet', at: [-46, -43.4] },
  { kind: 'lever', at: [17, -67], turn: Math.PI },
  { kind: 'rungs', at: [8, z0 - 3.8], size: 14 }, { kind: 'rungs', at: [8 + UPPER, z1 + 11.6], turn: Math.PI, size: 0.5 },
  { kind: 'cables', at: [2, TUNNEL + 4] }, { kind: 'crates', at: [-2, TUNNEL + 8], turn: 0.4 },
];

const plan: InsidePlan = {
  ghosts: [],
  storeys: [{ shift: [0, 0], rooms: ground }, { shift: [UPPER, 0], rooms: upper }],
  links: [
    { kind: 'climb', at: [8, z0 - 2.4], r: 1.6, to: [8 + UPPER, z0 - 5], from: 0, down: HIGH },
    { kind: 'climb', at: [8 + UPPER, z0 - 8.6], r: 1.6, to: [8, z0 - 1.2], from: HIGH, down: 0 },
  ],
  lamps, props,
  deeper: [],
  exits: [{ at: [8 + UPPER, z1 + 9.6], y: 34.6 - HIGH, turn: Math.PI, arrow: '↑', post: true }],
  out: [8 + UPPER, z1 + 10.6],
};
/** What the builders of the cranes called the big one. Its lever, and the slab that it lifts. */
export const LEVER: Spot = [17, -68.4];

const across = (z: number, side: number): Spot => [side ? 3.3 : 0.7, z];

export const FIVE: LevelSource = {
  name: 'Reactor Five',
  south: 'five',
  // No dose: the counter has to fall silent here when it is put down.
  carried: { power: 1.4, dose: 0 }, ringer: 'carried',
  haze: 0x34332d,
  inside: plan,
  start: { at: [2, TUNNEL + 4], yaw: 0 },
  reactor: [-1400, -900],
  button: true,
  tour: [...[8300, 7300, 6300, 5300, HALFWAY - 90, 3500, 2400, 1300, 300].map((z): Spot => [2, z]), [2, 20], [46, 22], [64, -29], [64, 8]],
  beacons: [{ at: [-48, -38], name: 'Crane one' }],
  devices: [
    { id: 'stop', at: [64, -31.4], prompt: 'Press the red button', reach: 2.7 },
    { id: 'counter', at: [58, 7], prompt: 'Put the counter down on the floor', reach: 3.2 },
    { id: 'guitar', at: [-8.6, FIRE + 1.6], prompt: 'Sit down and play the guitar', needs: 'campfire', rests: true, reach: 2 },
  ],
  track: {
    line: [[2, TUNNEL - 3], [2, 46]],
    slow: [{ z: HALFWAY - 5, r: 75, v: 6 }],
    raids: [
      { z: 7900, from: [['likho', 17, 0.7], ['likho', 20, -0.7], ['likho', -16, 0]] },
      { z: 6050, from: [['khort', -15, 0.7], ['khort', -17, -0.7], ['khort', 19, 0.7], ['khort', 21, -0.7]] },
      { z: 1900, from: [['kikimora', 24, 0.7], ['kikimora', 27, -0.7], ['anchutka', -17, 0], ['anchutka', -19, 0.7], ['anchutka', -20, -0.7]] },
    ],
  },
  finds: [{ id: 'campfire', at: [-6, FIRE] }],
  frames: [[46, 27.9], [46, -47.9], [-20, 27.9], [-43.9, 14]],
  still: Array.from({ length: 11 }, (_, i) => across(HALFWAY + 30 - i * 6, i % 2)),
  stage: () => 0,
  perimeter: [], fences: [], plazas: [], sludge: [], radiation: [],
  artefact: LEVER,
  anomalies: [],
  station: { corner: [6, z0 + 0.1], along: [10, z0 + 0.1] },
  monsters: [], ambush: [], khorts: [],
  carries: ['gvozd', 'kuvalda', 'groza'],
  medkits: [[-2, TUNNEL + 3], [74, -20], [2.8, 6000]],
  ammo: [[6, TUNNEL + 8], [74, 10], [-38, -40]],
  iodine: [[76, 4]],
  power: [[1.2, 7000], [2.8, 3300], [-30, 20]],
  cars: [], barrels: [],
  notes: [
    { at: [-4.2, FIRE - 2.4], title: 'Written on the back of a map, by the fire', text: 'People who sat here. One had been through all of hell with a shotgun. He said it was mostly corridors. One came out of a shelter with a number on its door, and wanted to pay for soup with bottle caps. One threw a bolt before every step, even here. One had a single wish left, and was afraid that he would get it. All of them left in the same direction.' },
    { at: [-26, 24.6], title: 'On the wall of the builders’ hut', text: 'Start of Reactor Five: 7 November 1986. Days to go: 195. Nobody has changed the number since.' },
    { at: [-42.6, -41], title: 'Shift book, 26 April', text: '286 came to work. Smoke over Block Four, they said it was a small fire. We worked until noon.' },
    { at: [44.8, 25.6], title: 'Beside the bricked door', text: 'We closed the doors ourselves. Out there it is loud. In here you can hear if you are still a person. Expedition, day eight' },
    { at: [70, 4.2], title: 'At the washbasins', text: 'I washed for an hour. The counter does not care about soap.' },
  ],
  signs: [
    { lines: ['ДО ПУСКУ', '195', 'ДНІВ'], at: [-30, 27.8], y: 3, width: 3, height: 2.2, turn: Math.PI, dark: true, ink: '#c8402c' },
    ...[9000, 7000, 5000, 3000, 1000].map((z) => ({ lines: [`${z} М`], at: [3.95, z] as Spot, y: 1.7, width: 1.6, height: 0.6, turn: -Math.PI / 2, dark: true })),
  ],
};
