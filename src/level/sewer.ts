import type { LevelSource } from './city';
import type { InsidePlan, Lamp, Prop, Room } from './rooms';
import type { Spot } from './shapes';

/**
 * The interlude between chapters one and two: the storm sewers, from the shaft under the Ferris wheel to a manhole on the avenue
 * south of the city. Places are metres east and south of that first shaft, heights count from the street.
 *
 * Nothing here is known from a map. The real way would be almost 1.5 km; the Zone has folded it to about a third.
 */
const UPPER = -6, MIDDLE = -9, LOWER = -12;
const room = (x0: number, z0: number, x1: number, z1: number, y: number, top: number, more: Partial<Room> = {}): Room =>
  ({ at: [x0, z0, x1, z1], y, top, wall: 'sewer', floor: 'silt', ceiling: 'brick', ...more });
/** A tunnel with a round roof. */
const tunnel = (x0: number, z0: number, x1: number, z1: number, y: number, top: number, more: Partial<Room> = {}) => room(x0, z0, x1, z1, y, top, { vault: 1.2, ...more });
/** Water that stays, and water that runs off once the sluice is open. */
const SHALLOW = { water: 0.2 }, FLOODED = { water: 0.3, flood: 0.65 };

const ROOMS: Room[] = [
  // The shaft under the wheel, and the drain of the park.
  room(0, 0, 6, 6, UPPER, -2.4, SHALLOW),
  tunnel(6, 2, 40, 6, UPPER, -2.6, SHALLOW),
  // Where three drains meet. The expedition camped beside it.
  room(40, -4, 52, 12, UPPER, -1, { ...SHALLOW, wall: 'brick' }),
  room(40, 12, 46, 18, -5.6, -3, { wall: 'bare', floor: 'slab' }),
  // North: the overflow chamber with the first valve.
  tunnel(44, -24, 48, -4, UPPER, -2.6, SHALLOW),
  room(36, -38, 56, -24, UPPER, -1.4, { ...SHALLOW, wall: 'brick' }),
  // South, and down to the settling tank.
  tunnel(48, 12, 52, 52, UPPER, -2.6, SHALLOW),
  room(48, 52, 52, 62, UPPER, -2.6, { stairs: { to: MIDDLE, along: 'z' }, floor: 'slab', wall: 'brick' }),
  tunnel(48, 62, 52, 72, MIDDLE, -5.4, FLOODED),
  room(32, 72, 72, 102, MIDDLE, -3.5, { ...FLOODED, wall: 'brick' }),
  // West: an air-raid shelter with the second valve.
  tunnel(16, 84, 32, 88, MIDDLE, -5.4, FLOODED),
  room(-2, 74, 16, 98, -8.5, -5.2, { flood: 0.45, wall: 'paint', floor: 'tiles', ceiling: 'ceiling' }),
  // East: the pump hall with the sluice, on a platform above the water.
  tunnel(72, 84, 96, 88, MIDDLE, -5.4, FLOODED),
  room(96, 72, 124, 100, MIDDLE, -1.5, { ...FLOODED, wall: 'hall', ceiling: 'ceiling' }),
  room(106, 74, 110, 78, MIDDLE, -1.5, { stairs: { to: -7.4, along: 'x' }, wall: 'hall', floor: 'steel', ceiling: 'ceiling' }),
  room(110, 72, 124, 80, -7.4, -1.5, { wall: 'hall', floor: 'steel', ceiling: 'ceiling' }),
  // Behind the gate: down again, and into the main collector.
  room(108, 100, 112, 106, MIDDLE, -6, { ...FLOODED, wall: 'bare' }),
  room(108, 106, 112, 116, MIDDLE, -6, { stairs: { to: LOWER, along: 'z' }, floor: 'slab', wall: 'brick' }),
  tunnel(108, 116, 112, 144, LOWER, -8.4, { water: 0.3 }),
  room(112, 128, 118, 132, LOWER, -9.6, { water: 0.3, wall: 'bare' }),
  tunnel(106, 144, 180, 150, LOWER, -7, { water: 0.3, vault: 1.4 }),
  // Where the collector has fallen in, and the way up to the avenue.
  room(180, 134, 206, 160, -11.6, -4.5, { wall: 'burnt', floor: 'slab' }),
  room(206, 144, 222, 148, -11.6, -2.6, { stairs: { to: UPPER, along: 'x' }, floor: 'slab', wall: 'brick' }),
  tunnel(222, 144, 238, 148, UPPER, -2.6, SHALLOW),
  room(238, 142, 246, 150, UPPER, -2.4, SHALLOW),
];

const RED: Lamp['color'] = [1, 0.18, 0.08], GREEN: Lamp['color'] = [0.5, 1, 0.5], COLD: Lamp['color'] = [0.72, 0.9, 1], WARM: Lamp['color'] = [1, 0.74, 0.42], DAY: Lamp['color'] = [0.86, 0.76, 0.58], SICK: Lamp['color'] = [0.55, 1, 0.3];
const tube = (at: Spot, y: number, color = COLD, power = 1.1, range = 11): Lamp => ({ at, y, color, power, range, when: 'both', tube: true });
const light = (at: Spot, y: number, color: Lamp['color'], power: number, range: number): Lamp => ({ at, y, color, power, range, when: 'both' });

/** Shafts to the street, where daylight falls in. */
const WELLS: NonNullable<InsidePlan['wells']> = [
  { at: [3, 1.3], r: 1, up: 6 }, { at: [46, 4], r: 1, up: 3, bars: true }, { at: [42, -32], r: 0.8, up: 3, bars: true }, { at: [52, 87], r: 1.2, up: 4, bars: true }, { at: [38, 78], r: 0.8, up: 4, bars: true },
  { at: [188, 141], r: 1.7, up: 5 }, { at: [244.8, 146], r: 1, up: 5, shut: true },
];

const EXITS: InsidePlan['exits'] = [
  { at: [50, 11.94], y: 4, turn: Math.PI, arrow: '↑' }, { at: [71.94, 86], y: 4.2, turn: -Math.PI / 2, arrow: '↑' }, { at: [110, 99.94], y: 3.5, turn: Math.PI, arrow: '↓' },
  { at: [204.6, 142.6], y: 1.9, turn: -Math.PI / 2, arrow: '→', post: true }, { at: [245.94, 148.7], y: 2.4, turn: -Math.PI / 2, arrow: '↑' },
];
const heightAt = (x: number, z: number) => ROOMS.filter(({ at: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 && z < z1).at(-1)!.y;

const LAMPS: Lamp[] = [
  ...WELLS.filter((w) => !w.shut).flatMap(({ at: [x, z], r }) => { const top = ROOMS.find(({ at: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 && z < z1)!.top; return [light([x, z], top - 0.1, DAY, 1.4 + r, 12 + r * 3)]; }),
  tube([14, 4], -2.7, COLD, 0.8), tube([31, 4], -2.7, RED, 0.9), tube([41, 9], -1.2, WARM, 0.9), light([43, 15], -4, WARM, 1.5, 9),
  tube([46, -10], -2.7, RED, 0.8), tube([46, -20], -2.7, RED, 0.6), tube([51, -33], -1.6, GREEN, 1.1, 14),
  tube([50, 18], -2.7, COLD, 0.8), tube([50, 35], -2.7, GREEN, 0.9), tube([50, 49], -2.7, COLD, 0.8), tube([50, 60], -2.8, RED, 0.9, 12), tube([50, 68], -5.5, COLD, 0.7),
  tube([66, 78], -3.7, GREEN, 1.1, 16), tube([38, 97], -3.7, SICK, 1, 15), tube([66, 96], -3.7, COLD, 0.9, 15),
  tube([26, 86], -5.5, RED, 0.8), tube([12, 80], -5.3, WARM, 1.1, 12), tube([3, 92], -5.3, WARM, 0.9, 12), tube([2, 82], -5.3, COLD, 0.6, 9),
  tube([78, 86], -5.5, COLD, 0.7), tube([91, 86], -5.5, RED, 0.9),
  tube([102, 80], -1.7, COLD, 1.6, 20), tube([118, 92], -1.7, COLD, 1.5, 20), tube([100, 96], -1.7, GREEN, 1, 16), light([117, 75], -4, WARM, 1.8, 12), tube([110, 103], -6.1, RED, 1, 9),
  tube([110, 113], -6.2, RED, 0.8, 12), tube([110, 122], -8.5, GREEN, 0.8), tube([110, 139], -8.5, RED, 0.8), light([116, 130], -10.4, WARM, 0.9, 7),
  tube([116, 147], -7.1, COLD, 0.9, 13), tube([134, 147], -7.1, SICK, 1, 14), tube([153, 147], -7.1, RED, 1, 14), tube([171, 147], -7.1, SICK, 1, 14),
  light([200, 155], -7, SICK, 1.1, 14), light([184, 156], -9.4, RED, 0.9, 11), tube([214, 146], -2.8, RED, 1, 14), tube([230, 146], -2.7, COLD, 0.9), light([244, 146], -2.6, DAY, 0.8, 8),
  ...EXITS.map(({ at: [x, z], y, turn }): Lamp => { const px = x + Math.sin(turn) * 0.7, pz = z + Math.cos(turn) * 0.7; return light([px, pz], heightAt(px, pz) + y, [0.25, 1, 0.55], 0.8, 6); }),
];

const p = (kind: Prop['kind'], at: Spot, turn = 0, size = 1, up = 0): Prop => ({ kind, at, turn, size, up });
const EAST = -Math.PI / 2;
const PROPS: Prop[] = [
  p('rungs', [3, 0.42], 0, 6), p('rungs', [245.7, 146], Math.PI / 2, 5),
  p('roots', [16, 4]), p('roots', [24, 4], 1), p('roots', [36, 4], 2), p('roots', [47, -14]), p('roots', [50, 26], 1), p('roots', [50, 43], 2), p('roots', [44, 0], 3), p('roots', [233, 146]),
  // Smaller drains that end in the walls; `turn` is where they pour to.
  p('spout', [20, 2.05], 0, 1, 1), p('spout', [33, 5.95], Math.PI, 1, 1), p('spout', [51.95, 30], EAST, 1, 1), p('spout', [48.05, 46], -EAST, 1, 1), p('spout', [40.05, -1], -EAST, 1.4, 1.8), p('spout', [55.95, -30], EAST, 1.6, 1.9),
  p('spout', [32.05, 94], -EAST, 1.8, 2.4), p('spout', [60, 72.05], 0, 1.8, 2.6), p('spout', [84, 84.05], 0, 1, 1), p('spout', [123.95, 90], EAST, 2, 3), p('spout', [124, 144.05], 0, 1.5, 1.7), p('spout', [144, 149.95], Math.PI, 1.5, 1.7), p('spout', [166, 144.05], 0, 1.5, 1.7),
  // The camp of the expedition.
  p('crates', [41.2, 16.6], 0.2), p('bedroll', [43.6, 17.1], 1.57), p('lantern', [42.6, 15.4]), p('desk', [44.9, 13.4], 1.57),
  p('rubble', [54, -36], 0, 0.8), p('rubble', [37.6, -25.6], 1, 0.7), ...[[41, -28], [51, -28], [41, -35], [51, -35]].map(([x, z]) => p('column', [x, z])), p('cables', [46, -36]),
  // The settling tank: rows of columns that stand in black water.
  ...[38, 45, 59, 66].flatMap((x) => [77, 84, 91, 98].map((z) => p('column', [x, z]))), p('raft', [55, 94], 0.7), p('rubble', [70, 74], 0, 0.8), p('rubble', [34, 100], 2, 0.9), p('cables', [52, 76]), p('cables', [62, 88]),
  // The shelter: bunks for people who were never told to come down here.
  ...[77, 80].flatMap((z) => [p('bunk', [1, z]), p('bunk', [5, z])]), ...[92, 95].flatMap((z) => [p('bunk', [9, z]), p('bunk', [13, z])]), p('cabinet', [12, 75]), p('cabinet', [8.6, 75]), p('desk', [3.4, 96.4]), p('cables', [8, 86]),
  // The pump hall.
  p('pump', [101, 93]), p('pump', [106, 93]), p('pump', [118, 88]), p('pump', [118, 95]), p('pipes', [100, 75.4]), p('pipes', [119, 98.8]), p('cabinet', [122.4, 78.6], EAST), p('cabinet', [122.4, 73.6], EAST), p('sluice', [117, 73.2]), p('cables', [112, 90]),
  p('crates', [116.6, 131], 0.4),
  ...[126, 167].map((x) => p('pipes', [x, 149.2])), p('rubble', [106.9, 149.2], 1, 0.7), p('cables', [140, 147]), p('raft', [156, 145.4], 0.2),
  // The cave-in.
  p('rubble', [188, 139], 0, 1.4), p('rubble', [203, 157], 1, 1.3), p('rubble', [183, 158], 2, 1.1), p('slab', [186, 153], 0.5), p('slab', [199, 140], 1.9), p('slab', [193, 157], 2.6), p('column', [194, 146]), p('truss', [195, 152], 0.6), p('cables', [200, 148]), p('roots', [186, 140]), p('roots', [190, 142], 2),
];

const SLUICE: Spot = [117, 74.6], OUT: Spot = [244.6, 146];

export const SEWER_PLAN: InsidePlan = {
  storeys: [{ shift: [0, 0], rooms: ROOMS }], lamps: LAMPS, props: PROPS, ghosts: [], exits: EXITS, links: [], wells: WELLS,
  deeper: [[110, 114], [120, 147], [190, 147], [214, 146]],
  out: OUT,
};

export const SEWER: LevelSource = {
  name: 'Interlude: Under the Wheel',
  start: { at: [3, 1.3], yaw: EAST - 0.45 },
  reactor: [2930, 1890],
  haze: 0x07090a,
  inside: SEWER_PLAN,
  perimeter: [], fences: [], plazas: [], sludge: [], cars: [], barrels: [],
  /** Checkpoints behind the gate. Those before it come with the valves and the camps. */
  stage: (x, z) => (x >= 206 ? 94 : x >= 180 ? 93 : z >= 144 ? 92 : z > 106 ? 91 : 0),
  beacons: [{ at: [46, -36], name: 'North valve, in the overflow chamber' }, { at: [0, 86], name: 'West valve, in the shelter' }],
  camps: [[46, 6], [50, 70], [104, 86]],
  /** The great sluice. It has no pressure until both valves are open. */
  artefact: SLUICE,
  button: true,
  carried: { power: 1.4, dose: 0.08 },
  station: { corner: [108, 101], along: [112, 101] },
  anomalies: [[26, 4], [84, 86], [110, 134], [134, 145.6], [150, 148.4]],
  monsters: [[50, 58], [12, 84], [2, 94], [100, 98], [174, 147]],
  khorts: [[4, 86], [8, 82], [7, 90]],
  ambush: [[98, 86], [76, 86]],
  vodyanoys: [[41, 81], [62, 94], [63, 75], [110, 124], [142, 147], [164, 147]],
  beasts: {
    anchutka: [[43, -30], [49, -31], [47, -27], [50, 36], [49, 39], [51, 41], [118, 147], [122, 146]],
    kikimora: [[38, -36], [121, 84], [203, 137]],
    volot: [[201, 152]],
  },
  beastAmbush: { anchutka: [[98, 83], [99, 90]] },
  carries: ['kuvalda', 'groza'],
  arms: { scrap: [[42, 7], [54, -26], [14, 96], [123, 83], [117, 129], [182, 137]], charge: [[45, 16.4], [70, 86], [0, 76], [168, 146], [192, 136]], jars: [[36.8, 88]] },
  medkits: [[44.6, 17.2], [14.6, 94], [122.6, 82], [114, 131], [181.4, 150]],
  ammo: [[10, 3.4], [51, 0], [38.8, -31], [50, 48], [34, 76], [7, 96.6], [98, 74], [114, 129], [130, 148], [182, 143], [224, 146]],
  iodine: [[68, 100], [172, 145.4], [205, 150]],
  power: [[41, 13], [122.6, 96], [146, 145.4]],
  radiation: [{ at: [66, 98], radius: 9, rate: 3 }, { at: [156, 147], radius: 15, rate: 1.7 }, { at: [186, 156], radius: 9, rate: 3 }],
  notes: [
    { at: [42.6, 13.6], title: 'Expedition log, day three', text: 'Came down under the wheel. The sluice in the pump hall holds the water back, and the way south lies behind it. It will not turn without pressure. '
      + 'Two valves: one north of this camp, one in the shelter west of the settling tank. We opened neither. Something in the tank listens.' },
    { at: [34.4, 86], title: 'Scratched into the brick', text: 'IT IS BLIND. Walk. Do not run, do not shoot. Throw something, and go the other way.' },
    { at: [6.4, 95.4], title: 'Shelter register', text: 'Places for 300 people. Water for three days. Checked every spring and always in order. On 26 April the keys were asked for at noon. '
      + 'At one o’clock a voice on the telephone said they would not be needed.' },
    { at: [121, 77], title: 'Pump operator’s book, 27 April', text: 'Everybody has gone to the buses. I shut the sluice, so that nothing from the plant comes up into the town. '
      + 'The water behind it is warm. It hums.' },
    { at: [240, 148.6], title: 'Chalk beside the last ladder', text: 'By my map we walked a kilometre and a half. By my watch it was ten minutes. I will not go back down to find out which of them is wrong.' },
  ],
  signs: [
    { lines: ['СХОВИЩЕ', '300 МІСЦЬ'], at: [32.06, 86], y: 4.3, width: 3, height: 1.1, turn: Math.PI / 2, ink: '#c23a2a' },
    { lines: ['НАСОСНА'], at: [71.94, 90.6], y: 2.2, width: 2.6, height: 0.6, turn: -Math.PI / 2, ink: '#e8dcb0' },
    { lines: ['ЗАСУВКА'], at: [117, 72.06], y: 3.2, width: 3, height: 0.7, turn: 0, ink: '#e8dcb0' },
    { lines: ['ПРОСПЕКТ ↑'], at: [245.94, 144], y: 2.5, width: 1.8, height: 0.45, turn: -Math.PI / 2, ink: '#e8dcb0' },
  ],
};
