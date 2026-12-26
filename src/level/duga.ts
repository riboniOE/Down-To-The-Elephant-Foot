import { after } from '../sim/devices';
import type { LevelSource } from './city';
import type { Furniture, FurnitureKind, HousePlan, Opening, Thing } from './houses';
import type { Spot } from './shapes';

/**
 * Chernobyl-2 and its antenna, on the real plan. Buildings and roads come from OpenStreetMap (duga-map.json, made by
 * tools/import-land.py), and so do the places of the masts below. What is inside the houses is our own guess.
 *
 * A place is [x, z]: metres east and south of a point 940 m east and 11,200 m south of the square of Pripyat.
 */
/** The masts of the large antenna, 150 metres high, and of the small one, 90 metres. */
export const MASTS: Spot[] = [
  [-457, 161], [-418, 138], [-396, 121], [-371, 102], [-347, 84], [-323, 66], [-301, 49], [-277, 30], [-252, 12], [-228, -7], [-203, -26], [-179, -44], [-155, -62], [-133, -79], [-109, -97], [-83, -117], [-55, -144],
];
export const SMALL: Spot[] = [
  [-484, 180], [-503, 200], [-521, 213], [-539, 227], [-557, 240], [-575, 254], [-593, 268], [-611, 281], [-629, 295], [-646, 308], [-665, 322], [-688, 335],
];
/** Along the wall of steel, and out in front of it. */
export const ALONG: Spot = [0.797, -0.604], OUT: Spot = [0.604, 0.797];
const FOOT = MASTS[5];
/** A place beside the mast with the lift: metres along the antenna and in front of it. */
export const beside = (s: number, n: number): Spot => [FOOT[0] + ALONG[0] * s + OUT[0] * n, FOOT[1] + ALONG[1] * s + OUT[1] * n];
const LIFT = beside(0, 7.4), HIGH = [30, 70, 120];
const platform = (from: number, to: number, y: number) => ({ outline: [beside(from, 9.6), beside(to, 9.6), beside(to, 2.6), beside(from, 2.6)], y, rails: [0, 1, 2, 3] });

const door = (u: number, v: number, wide = 2, high = 2.4): Opening => ({ at: [u, v], wide, high, kind: 'door' });
const windows = (on: 'u' | 'v', at: number, list: number[], wide = 2, low = 0.9, high = 2.5): Opening[] => list.map((c) => ({ at: on === 'v' ? [c, at] : [at, c], wide, low, high, kind: 'window' }));
const put = (kind: FurnitureKind, u: number, v: number, turn = 0, size?: number, more: Partial<Furniture> = {}): Furniture => ({ kind, at: [u, v], turn, size, ...more });
const thing = (kind: string, u: number, v: number, title?: string, text?: string): Thing => ({ kind, floor: 0, at: [u, v], title, text });
const every = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step + 1.001) }, (_, i) => from + i * step);

const SCHOOL: HousePlan = {
  name: 'Garrison school', corner: [454.9, -154.3], along: [502.8, -191.8], instead: [63], storey: 3.6, ceiling: 3.2, skin: 'concrete', tint: [1.25, 1.22, 1.14], raise: 0.25, parapet: 0.6,
  mass: [{ at: [0, 0, 60, 14], low: 3.6, high: 11, skin: 'office', tint: [1.2, 1.18, 1.1] }, { at: [38, 14, 61, 41], high: 11, skin: 'office', tint: [1.2, 1.18, 1.1] }],
  signs: [{ lines: ['ШКОЛА'], at: [-0.4, 12], y: 3.1, width: 4, height: 0.7, turn: -Math.PI / 2, dark: true }],
  floors: [{
    rooms: [
      { at: [0, 10, 60, 14], wall: 'blue', floor: 'lino' }, { at: [0, 0, 20, 10], wall: 'paint', floor: 'parquet' }, { at: [20, 0, 40, 10], wall: 'plaster', floor: 'parquet' }, { at: [40, 0, 60, 10], wall: 'rose', floor: 'parquet' },
    ],
    openings: [door(0, 12, 3, 2.6), door(16, 10), door(24, 10), door(44, 10), ...windows('v', 0, every(3, 57, 6), 3.4), ...windows('v', 14, [8, 16, 26, 34], 2)],
    furniture: [
      ...[24, 28, 32, 36].flatMap((u) => [2.4, 5, 7.6].flatMap((v) => [put('desk', u, v, Math.PI / 2), put('chair', u + 1, v, Math.PI / 2)])), put('board', 20.3, 5, -Math.PI / 2, 1, { up: 1 }), put('globe', 22, 1.4),
      ...[6, 10, 14].flatMap((u) => [2.6, 6].map((v) => put('desk', u, v, 0.1 * u))), put('board', 0.3, 5, -Math.PI / 2, 1, { up: 1 }), put('shelf', 58, 9.4), put('seats', 50, 4, Math.PI / 2), put('piano', 56, 3, 0.4), put('portraits', 30, 10.3, Math.PI, 1, { up: 1.6 }),
      put('papers', 8, 12), put('papers', 30, 12), put('lockers', 50, 13.5), put('rubble', 57, 12, 0, 0.8),
    ],
  }],
  things: [
    // They sit where the children sat.
    ...[[25, 2.4], [29, 5], [33, 2.4], [29, 7.6], [33, 7.6], [37, 5]].map(([u, v]) => thing('anchutka', u, v)),
    thing('medkit', 58, 1.6), thing('ammo', 2, 8.6), thing('scrap', 56, 8), thing('monster', 50, 7),
  ],
};

const KINDERGARTEN: HousePlan = {
  name: 'Garrison kindergarten', corner: [393.4, -241.4], along: [426.2, -266.1], instead: [59], storey: 3.4, ceiling: 3, skin: 'concrete', tint: [1.3, 1.26, 1.1], raise: 0.25, parapet: 0.6,
  mass: [{ at: [0, 0, 41, 12], low: 3.4, high: 6.8, skin: 'office', tint: [1.25, 1.2, 1.05] }],
  signs: [{ lines: ['ДИТЯЧИЙ САДОК'], at: [17, -0.4], y: 3, width: 6, height: 0.6, turn: 0, dark: true }],
  floors: [{
    rooms: [{ at: [14, 0, 20, 12], wall: 'plaster', floor: 'lino' }, { at: [20, 0, 41, 12], wall: 'blue', floor: 'parquet' }, { at: [0, 0, 14, 12], wall: 'rose', floor: 'parquet' }],
    openings: [door(17, 0, 3, 2.5), door(20, 6, 2), door(14, 6, 2), ...windows('v', 0, [3, 8, 24, 29, 34, 38], 2.6), ...windows('v', 12, [4, 10, 24, 29, 34, 38], 2.6)],
    furniture: [
      // Twenty beds, and on every fifth a heap of what lay on them.
      ...[23.5, 27.3, 31.1, 34.9, 38.7].flatMap((u) => [1.7, 4, 8, 10.3].map((v) => put('cot', u, v, Math.PI / 2))), put('masks', 37, 6, 0.4), put('masks', 30, 6, 2),
      put('table', 5, 6), put('chair', 6.4, 6.4, 1), put('chair', 3.6, 5, 2.4), put('shelf', 7, 11.4), put('props', 11, 9), put('globe', 12.4, 1.6), put('lockers', 15, 11.4), put('papers', 17, 6),
    ],
  }],
  things: [thing('iodine', 2, 10), thing('ammo', 40, 6), thing('khort', 5, 9), thing('khort', 9, 3)],
};

/** The hall of the computers. It is 88 metres long on the map, with a wing. */
const HALL: HousePlan = {
  name: 'Computer hall', corner: [-372.75, 264.04], along: [-372.75 - 0.5965 * 80, 264.04 - 0.8026 * 80], instead: [4], storey: 6.4, ceiling: 5.6, skin: 'slots', tint: [1.15, 1.14, 1.1], raise: 0.3, parapet: 0.9,
  mass: [{ at: [-27, 3, -8, 52], high: 7, skin: 'office', tint: [1.1, 1.1, 1.05] }],
  signs: [{ lines: ['ОБ’ЄКТ 5Н32'], at: [44, -0.4], y: 5, width: 8, height: 0.9, turn: 0, dark: true }],
  floors: [{
    rooms: [
      { at: [36, 0, 52, 10], wall: 'stone', floor: 'stone' }, { at: [52, 0, 88, 10], wall: 'plaster', floor: 'lino', dim: 0.12 }, { at: [0, 0, 36, 10], wall: 'paint', floor: 'lino' },
      { at: [0, 10, 88, 50], wall: 'raw', floor: 'raw', dim: 0.1 },
    ],
    openings: [door(44, 0, 4, 3), door(52, 5, 3), door(36, 5, 3), door(44, 10, 4, 3.2), door(70, 10, 3), door(44, 50, 4, 3), ...windows('v', 0, [4, 10, 16, 22, 28], 2.8)],
    furniture: [
      ...every(5, 83, 5.2).filter((u) => Math.abs(u - 44) > 5).flatMap((u) => [14, 18.6, 27.6, 32.2].filter((v) => (u * 7 + v * 3) % 5 > 0.6).map((v) => put('rack', u, v, (u + v) % 4 > 3.5 ? 0.3 : 0))),
      ...[18, 32, 56, 70].flatMap((u) => [23, 37].map((v) => put('column', u, v))), put('pipes', 10, 48.6), put('pipes', 78, 48.6), put('rubble', 82, 42), put('rubble', 6, 38, 0, 0.9), put('fallen', 24, 41, 0.5), put('fallen', 64, 40, 2),
      put('machine', 28, 45, Math.PI), put('machine', 60, 45, Math.PI), put('lamp', 48, 47), put('papers', 40, 38), put('papers', 52, 30),
      put('desk', 10, 6), put('desk', 18, 6), put('desk', 26, 6), put('chair', 11, 7.4), put('cabinet', 33, 9.2), put('papers', 14, 4), put('counter', 40, 7), put('planter', 50, 2), put('table', 80, 5),
    ],
  }],
  things: [
    thing('volot', 44, 34), thing('monster', 14, 30), thing('monster', 78, 24), thing('kikimora', 74, 5), thing('charge', 84, 4), thing('medkit', 38, 2), thing('ammo', 30, 3), thing('power', 4, 8), thing('ammo', 60, 12),
    thing('note', 18, 4.6, 'The night log', '26 April, 01:24. We send ten beats. Eleven come back.'),
  ],
};
/** A place in the hall, or behind it. */
const hall = (u: number, v: number): Spot => [HALL.corner[0] - 0.5965 * u - 0.8026 * v, HALL.corner[1] - 0.8026 * u + 0.5965 * v];
/** The single cabinet that is still warm, for whoever draws it. */
export const WARM = { at: hall(40, 47.6), turn: Math.atan2(-0.8026, 0.5965) };
/** The gate with the bear, across the street, and the wall with the caps. */
export const GATE = { at: [262, 33] as Spot, turn: Math.atan2(0.604, 0.797) };
export const CAPS: [Spot, Spot] = [[417, -96], [428, -104]];

const cages = (list: Spot[]) => list.map((at) => ({ at, r: 1.1 }));

export const DUGA: LevelSource = {
  name: 'The Duga Radar',
  south: 'duga',
  start: { at: [204, 78], yaw: -Math.atan2(0.797, 0.604) },
  climbs: true,
  reactor: [2930 - 940, 1890 - 11200],
  dome: true,
  haze: 0x57503a,
  wire: true,
  button: true,
  perimeter: [
    [165, 85], [198, 122], [262, 66], [470, -88], [520, -172], [522, -205], [492, -240], [442, -292], [392, -292], [346, -262], [322, -266], [246, -210], [205, -226], [62, -262], [38, -216], [-16, -190], [-62, -178], [-82, -152], [-300, 12], [-492, 148],
    [-512, 215], [-488, 296], [-432, 334], [-384, 334], [-352, 296], [-322, 244], [-326, 212], [-255, 152], [-240, 112], [-180, 78], [-98, 8], [-32, -36], [54, -40], [78, 42], [142, 34], [160, -24], [206, -60], [208, -112], [240, -144], [284, -148], [354, -198], [364, -204], [412, -136], [428, -112], [262, 10], [236, 36],
  ],
  regions: [{ x0: 200, z0: -300, x1: 530, z1: 130 }, { x0: -520, z0: -200, x1: -60, z1: 340 }, { x0: -60, z0: -270, x1: 200, z1: 60 }],
  fences: [], plazas: [], sludge: [],
  tall: { 53: 9, 31: 11, 5: 9 },
  tour: [[266, 30], [438, -100], [376, -208], [262, -178], [116, -124], [-28, -124], [-82, -100], beside(0, 13)],
  lifts: [{ id: 'current', at: LIFT, stops: [0, ...HIGH], power: 'Put the Omni-Charge to the lift', up: 'Ride up', down: 'Ride down' }],
  platforms: [platform(-3, 22, HIGH[0]), platform(-24, 3, HIGH[1]), platform(-3, 22, HIGH[2])],
  pillars: [...cages(MASTS), ...cages(SMALL)],
  beacons: [{ at: beside(18, 5), name: 'Lower feed line', up: HIGH[0] }, { at: beside(-20, 5), name: 'Middle feed line', up: HIGH[1] }, { at: beside(18, 5), name: 'Upper feed line', up: HIGH[2] }],
  flocks: [{ after: 1, kind: 'nav', at: [beside(12, 26), beside(-8, 30), beside(24, 22), beside(4, 36)], up: 38 }],
  stage: () => 0,
  houses: [SCHOOL, KINDERGARTEN, HALL],
  radiation: [{ at: [-150, -20], radius: 40, rate: 2.2 }, { at: [60, -190], radius: 26, rate: 2 }],
  settling: 26,
  artefact: hall(40, 46.4),
  carried: { power: 1.6, dose: 0.08 }, ringer: 'carried',
  anomalies: [[330, -28], [292, -196], [-4, -138], [-196, 8]],
  traps: { shock: [[86, -160], [-384, 156]], flame: [[-120, -60]], spring: [[408, -170], [-276, 76]] },
  stations: [{ id: 'listener', at: [145, -120] }],
  station: { corner: hall(52, 57), along: hall(36, 57) },
  monsters: [[352, -44], [420, -190], [300, -190], [170, -176], [88, -148], [-10, -100], [-140, -40], [-196, 2]],
  /** Marko taps on the door of the cable tunnel, which stays shut as long as he does. */
  friend: { kind: 'marko', at: hall(44, 55.4), yaw: WARM.turn + Math.PI, after: (w) => w.artefact.taken, reach: 10.5, busy: (w) => !after(w, 'artefact', 50) },
  ambush: [],
  khorts: [[228, -190], [234, -184], [224, -180], [-262, 40], [-268, 46], [-260, 50], [456, -118], [462, -124]],
  carries: ['gvozd', 'kuvalda', 'groza'],
  beasts: { kikimora: [[140, -170], [-90, -60], [-400, 175]], anchutka: [[40, -196], [46, -190], [50, -198]] },
  arms: { scrap: [[110, -100], [-70, -80]], charge: [[-190, 20], [-420, 190]], samovar: [[104, 34]], jars: [beside(6, 14)] },
  medkits: [[246, 40], [250, -176], [-20, -110], beside(-6, 14)],
  ammo: [[320, -20], [368, -224], [180, -170], [60, -150], [-104, -70], [-260, 60], beside(-10, 12), [-440, 180]],
  iodine: [[90, -170], [-160, -10]],
  power: [[430, -118], [-40, -128], beside(10, 14)],
  cars: [[300, -8], [396, -176]],
  vehicles: [{ kind: 'truck', at: [386, -66], turn: 0.65 }, { kind: 'bus', at: [330, -262], turn: -0.9 }, { kind: 'truck', at: [30, -178], turn: 2.4 }],
  barrels: [[100, -112], [-60, -100]],
  notes: [
    { at: [257, 27], title: 'Card on the gate', text: 'To the parents: the camp is full this year, and every year. Do not ask again.' },
    { at: [120, -72], title: 'Officers’ mess, the menu', text: 'The whole world complains about our noise. If they only knew that we complain about it as well.' },
    { at: beside(-10, 5), up: HIGH[1], title: 'Scratched into the paint', text: 'On a clear night we picked up a signal between the beats. It was not from America. It was from the north, close by, and very polite.' },
  ],
  sights: [{ id: 'kindergarten', at: [411.4, -262.1], reach: 9 }, { id: 'caps', at: [422, -100], reach: 9 }],
  signs: [{ lines: ['ПІОНЕРСЬКИЙ ТАБІР'], at: [270, 20], y: 2, width: 4.4, height: 0.9, turn: -Math.PI / 2 - 0.65, board: true }],
};
