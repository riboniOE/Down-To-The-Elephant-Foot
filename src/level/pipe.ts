import type { LevelSource } from './city';
import type { InsidePlan, Prop, Room } from './rooms';
import type { Spot } from './shapes';

/**
 * The way from the Red Forest to the radar, underground. The two really lie 9.7 km apart, almost exactly north and south
 * of each other, and so does this level: z is metres from the valve house. The pipe itself is invented.
 *
 * It changes between a heating main and a concrete duct beside it. Five hatches look out of the ground, and the land up
 * there is drawn by render/southward.ts.
 */
export const LONG = 9700;
/** Metres from the start to each hatch. */
export const HATCHES = [4, 2350, 4700, 7050, 9400];
/** Where the main and the duct change places, all ten or so of them. */
const JOINTS = Array.from({ length: 9 }, (_, i) => 966 + i * 970);
/** Two places for those who walk: two broken suits of armour, and where somebody who is not from here has had a meal. */
export const ARMOUR = 3420, PICNIC = 7300;
const FLOOR = -5, UP = -1.2;
/** Where each hatch lies on the plan. */
const LOOK = 40;

const rooms: Room[] = [];
/** Which of the two lines somebody walks in at this distance. */
const sideAt = (z: number): 0 | 6 => (JOINTS.filter((j) => j < z).length % 2 ? 6 : 0);
{
  // Long pieces between everything that interrupts them.
  const stops = [...JOINTS.map((z) => ({ z, half: 4, joint: true })), ...[...HATCHES, ARMOUR, PICNIC].map((z) => ({ z, half: 4, joint: false }))].sort((a, b) => a.z - b.z);
  let from = 0;
  const stretch = (to: number) => {
    if (to <= from) return;
    const x = sideAt((from + to) / 2);
    rooms.push({ at: [x, from, x + 4, to], y: FLOOR, top: FLOOR + 3.2, wall: 'bare', floor: 'bare', long: x ? 'duct' : 'pipe' });
  };
  for (const { z, half, joint } of stops) {
    stretch(z - half);
    const x = sideAt(z);
    rooms.push(joint ? { at: [0, z - half, 10, z + half], y: FLOOR, top: FLOOR + 4, wall: 'brick', floor: 'bare', ceiling: 'bare' }
      : { at: [x, z - half, x + 4, z + half], y: FLOOR, top: FLOOR + 4, wall: 'brick', floor: 'bare', ceiling: 'bare' });
    from = z + half;
  }
  stretch(LONG);
  rooms.push({ at: [10, ARMOUR - 4, 20, ARMOUR + 4], y: FLOOR, top: FLOOR + 4, wall: 'brick', floor: 'bare', ceiling: 'bare' });
  // The roof has come down here long ago, and daylight falls in.
  rooms.push({ at: [10, PICNIC - 6, 24, PICNIC + 6], y: FLOOR, top: FLOOR + 6, wall: 'bare', floor: 'silt', ceiling: 'bare' });
  rooms.push({ at: [0, LONG, 10, LONG + 12], y: FLOOR, top: FLOOR + 5, wall: 'brick', floor: 'bare', ceiling: 'bare' });
}
const near = (z: number, across = 2): Spot => [sideAt(z) + across, z];

const plan: InsidePlan = {
  ghosts: [],
  storeys: [
    { shift: [0, 0], rooms },
    { shift: [LOOK, 0], rooms: HATCHES.map((z): Room => ({ at: [0, z - 2, 4, z + 2], y: UP, top: 30, wall: 'bare', floor: 'bare', long: 'hatch', open: true })) },
  ],
  links: HATCHES.flatMap((z) => {
    const foot: Spot = [sideAt(z) + 3.2, z], head: Spot = [LOOK + 2, z];
    return [
      { kind: 'climb' as const, at: foot, r: 1.5, to: head, from: FLOOR, down: UP },
      { kind: 'climb' as const, at: head, r: 1.7, to: [sideAt(z) + 1.6, z] as Spot, from: UP, down: FLOOR },
    ];
  }),
  lamps: [
    ...HATCHES.map((z) => ({ at: [sideAt(z) + 1.4, z] as Spot, y: FLOOR + 3.6, color: [1, 0.78, 0.5] as [number, number, number], power: 1.5, range: 9, when: 'both' as const, tube: true })),
    ...JOINTS.map((z) => ({ at: [5, z] as Spot, y: FLOOR + 3.8, color: [0.8, 0.9, 1] as [number, number, number], power: 1.4, range: 11, when: 'both' as const, tube: true })),
    { at: [15, ARMOUR], y: FLOOR + 3.7, color: [1, 0.8, 0.55], power: 1.3, range: 9, when: 'both', tube: true },
    { at: [17, PICNIC], y: FLOOR + 5.7, color: [0.9, 0.96, 1], power: 0.01, range: 1, when: 'now' }, { at: [17, PICNIC], y: FLOOR + 5, color: [0.9, 0.96, 1], power: 2.4, range: 15, when: 'both' },
    { at: [5, LONG + 6], y: FLOOR + 4.6, color: [1, 0.8, 0.55], power: 2, range: 14, when: 'both', tube: true },
  ],
  props: [
    ...HATCHES.map((z): Prop => ({ kind: 'rungs', at: [sideAt(z) + 3.85, z], turn: -Math.PI / 2, size: 0.6 })),
    ...JOINTS.map((z, i): Prop => ({ kind: i % 3 === 1 ? 'crates' : 'valve', at: [i % 2 ? 1.2 : 8.8, z + 2.6], turn: i })),
    { kind: 'rungs', at: [5, LONG + 11.7], turn: Math.PI, size: 2 }, { kind: 'bedroll', at: near(4700 + 2.6, 0.9), turn: Math.PI / 2 }, { kind: 'lantern', at: near(4700 + 1.2, 0.6) },
    { kind: 'crates', at: [8.6, LONG + 8], turn: 0.3 }, { kind: 'pipes', at: [1, LONG + 6], turn: Math.PI / 2 },
  ],
  wells: [{ at: [5, LONG + 11], r: 0.9, up: 5 }],
  deeper: [],
  exits: [{ at: [5, LONG + 9], y: 3.1, turn: Math.PI, arrow: '↑', post: true }],
  out: [5, LONG + 10.6],
};

export const PIPE: LevelSource = {
  name: 'Ten Kilometres of Pipe',
  south: 'pipe',
  passage: true,
  inside: plan,
  start: { at: near(6, 1.4), yaw: Math.PI },
  reactor: [1650, 290],
  tour: [...JOINTS.map((z): Spot => [5, z]), ...HATCHES.slice(1).map((z) => near(z))].sort((a, b) => a[1] - b[1]),
  stage: () => 2,
  track: {
    line: [[2, 11], ...JOINTS.flatMap((z): Spot[] => { const x = sideAt(z - 1) + 2; return [[x, z - 3.4], [10 - x, z + 3.4]]; }), [8, LONG + 3]],
    slow: JOINTS.map((z) => ({ z, r: 5, v: 9 })),
    raids: [
      { z: 1700, from: [['khort', -15, 0.6], ['khort', -17, -0.6], ['khort', 20, 0]] },
      { z: 3600, from: [['likho', 17, -0.7], ['likho', 21, 0.7], ['kikimora', 27, 0]] },
      { z: 5650, from: [['anchutka', 18, 0.8], ['anchutka', 20, -0.8], ['anchutka', 23, 0], ['anchutka', -18, 0.5], ['anchutka', -20, -0.5]] },
      { z: 8420, from: [['khort', 18, 0.7], ['khort', 20, -0.7], ['khort', -16, 0.7], ['khort', -18, -0.7], ['likho', 26, 0]] },
    ],
  },
  finds: [
    { id: 'armour', at: [14.5, ARMOUR], gives: ['shield', [14.6, ARMOUR - 1.2]] },
    { id: 'picnic', at: [17, PICNIC], gives: ['skatert', [17.2, PICNIC + 0.4]] },
  ],
  perimeter: [], fences: [], plazas: [], sludge: [],
  radiation: [{ at: near(3300), radius: 40, rate: 2.2 }, { at: near(6200), radius: 34, rate: 2.6 }],
  artefact: [5, LONG + 11],
  carried: { power: 1.4, dose: 0.06 }, ringer: 'carried',
  anomalies: [near(1500, 1), near(5300, 1)],
  traps: { shock: [near(3600, 3)], flame: [near(8300, 3)] },
  station: { corner: [7, LONG + 11.4], along: [9, LONG + 11.4] },
  monsters: [near(1300), near(3080), near(5450), near(6600), near(8000), near(8060)],
  ambush: [],
  khorts: [near(2700, 1), near(2706, 3), near(2712, 2), near(5900, 1), near(5906, 3)],
  carries: ['gvozd', 'kuvalda', 'groza'],
  beasts: { kikimora: [near(3900), near(7500)], anchutka: [near(4300, 1), near(4306, 3), near(4312, 2), near(8700, 1), near(8706, 3), near(8712, 2)] },
  arms: { scrap: [[8, 966 + 1], [2, 4846], [8, 6786]], charge: [[2, 2906], [2, 6786]], samovar: [near(7050 - 2.6, 1)], jars: [near(7050 + 2.6, 1)] },
  medkits: [near(2352.6, 0.9), [2, 3876 - 2], near(6100), near(7053, 2), [2, LONG + 3]],
  ammo: [near(800), [8, 1936 + 2], near(3500), near(4702.6, 3), [8, 5816], near(7700), [2, 8726], [8, LONG + 3]],
  iodine: [near(3340), near(6240), near(9402)],
  power: [near(1900), near(4500), near(6900), near(8900)],
  cars: [], barrels: [],
  notes: [
    { at: near(4702, 0.7), title: 'Pencil on the wall', text: 'Welder’s log. Joint 392 of 808. If you can read this, you are not half way. Turn round and it is just as far, so do not turn round.' },
  ],
  sights: HATCHES.map((z, i) => ({ id: `hatch${i + 1}`, at: [LOOK + 2, z], reach: 1.9 })),
  signs: [
    { lines: ['9700 М'], at: [3.9, 8.6], y: 1.7, width: 1.5, height: 0.6, turn: -Math.PI / 2, dark: true },
    ...JOINTS.map((z) => ({ lines: [`${LONG - z} М`], at: [5, z + 3.95] as Spot, y: 2.2, width: 1.8, height: 0.7, turn: Math.PI, dark: true })),
  ],
};
