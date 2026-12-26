import type { LevelSource } from './city';
import { inDome } from './blockFour';
import { inside, type Spot } from './shapes';

/**
 * The yards around Block Four of the power plant. Buildings, railway lines, pipes, tanks and the
 * cooling channel come from OpenStreetMap (plant-map.json, made by tools/import-land.py). The steel dome
 * of 2016 is drawn by render/plant.ts, because its walls come and go with the night.
 *
 * A place is [x, z]: metres east and south of reactor four.
 */
/** Around the shelter, the corner of the yard where the way turns south. */
const WEST: Spot[] = [[-150, -108], [-64, -108], [-36, -70], [-36, 150], [-150, 150]];

export const PLANT: LevelSource = {
  name: 'Block Four',
  start: { at: [630, -102], yaw: Math.PI / 2 },
  reactor: [10, 0],
  plant: true,
  haze: 0x57432c,
  wire: true,
  perimeter: [
    [-110, -226], [156, -228], [157, -121], [640, -121], [640, -86], [172, -86], [172, -60], [163, -10], [163, 70], [214, 126], [214, 338], [140, 338], [138, 320], [34, 320], [32, 338], [-96, 338], [-110, 306],
  ],
  regions: [{ x0: -160, z0: -240, x1: 225, z1: 350 }, { x0: 225, z0: -135, x1: 652, z1: -70 }],
  fences: [],
  /** Concrete slabs were laid over the poisoned earth. */
  plazas: [
    [[-112, -128], [92, -128], [92, -63], [-37, -63], [-37, 131], [-112, 131]],
    [[-112, 131], [213, 131], [213, 172], [-112, 172]],
    [[92, 262], [204, 262], [204, 318], [92, 318]],
  ],
  asphalt: [{ outline: [[-112, 131], [213, 131], [213, 172], [-112, 172]], turn: 0 }],
  /** Nothing tall grows on the poisoned side. */
  cleared: [[[-150, -228], [175, -228], [175, -124], [645, -124], [645, -84], [175, -84], [175, 70], [214, 126], [214, 338], [-150, 338]]],
  sludge: [],
  stage: (x, z) => (z > 140 ? 4 : inDome(x, z, -1) ? (inside(WEST, x, z) ? 3 : 2) : x < 120 && z < 0 ? 1 : 0),
  /** To the yard in the north, from where the hole can be seen; through the wall; round the shelter; out in the south. */
  way: [[76, -168], [28, -102], [-92, -96], [-88, 152]],
  knows: [-46, 96],
  radiation: [
    { at: [10, -70], radius: 34, rate: 3.2 },
    { at: [-44, 10], radius: 30, rate: 3.6 },
    { at: [-92, -20], radius: 14, rate: 5 },
    { at: [30, 138], radius: 24, rate: 2.6 },
    { at: [165, 300], radius: 14, rate: 2 },
  ],
  artefact: [165, 300],
  carried: { power: 1.6, dose: 0.12 }, ringer: 'carried',
  /** One minute of the night of the accident. The light comes from the open reactor. */
  night: { at: [10, 0], y: 112, first: 22, waits: 1, flashes: [1, 3], day: 38, siren: 8, dark: 10, rate: 5, held: 2.4 },
  anomalies: [
    [560, -98], [338, -96], [84, -126], [-58, -88], [-70, -30], [-62, 66], [-99, 84], [58, 192], [84, 262],
  ],
  traps: { shock: [[-20, -94], [4, 176], [-40, 214]], flame: [[214, -110], [-98, 22]], spring: [[452, -108], [118, 222]] },
  stations: [{ id: 'time', at: [285, -104] }],
  // Its front faces south, away from the turbine hall that it leans on.
  station: { corner: [104, 141.8], along: [88, 141.8] },
  monsters: [[508, -100], [402, -104], [268, -98], [96, -150], [30, -114], [-84, -106], [-101, -44], [-101, 112], [20, 158], [186, 206], [112, 280], [196, 268]],
  khorts: [[362, -112], [368, -108], [364, -102], [-44, -140], [-48, -146], [-40, -148], [-76, 40], [-80, 46], [60, 226], [54, 230], [58, 234]],
  khortAmbush: [[140, 226], [146, 230]],
  hags: [[8, -108], [-100, -76], [-64, 4], [-92, 60], [-60, 128], [40, 168], [100, 226], [120, 300], [192, 312]],
  ambush: [[126, 268], [200, 290]],
  hagAmbush: [[70, 176], [150, 180]],
  /** Nina comes with the night that does not end. */
  friend: { kind: 'nina', at: [118, 172], yaw: Math.PI, after: (w) => w.artefact.taken },
  carries: ['gvozd', 'kuvalda', 'groza', 'samovar'],
  beasts: {
    nav: [[70, -150], [74, -147], [66, -142], [-20, 180], [-26, 186], [-14, 188]],
    kikimora: [[-92, -114], [-99, 70], [90, 200], [146, 235]],
    anchutka: [[-60, -76], [-56, -72], [-64, -70], [10, 210], [14, 214], [6, 216], [170, 260], [174, 264]],
    volot: [[-76, 110], [130, 236]],
  },
  beastAmbush: { nav: [[140, 270], [144, 275], [150, 268]], volot: [[96, 216]] },
  arms: { scrap: [[60, -150], [-90, -60], [-96, 120], [60, 200], [150, 262]], charge: [[-30, -140], [-76, 20], [20, 180], [110, 240]], jars: [[-90, 90], [124, 214]] },
  medkits: [[306, -90], [44, -148], [-100, -98], [-74, 96], [122, 178], [-20, 266], [180, 278]],
  ammo: [[590, -92], [430, -92], [236, -92], [104, -186], [12, -140], [-70, -116], [-101, 6], [-84, 142], [36, 184], [94, 214], [206, 250], [140, 316]],
  iodine: [[142, 306], [60, -124], [-68, -62], [-102, 140], [72, 204], [196, 226]],
  power: [[-28, -132], [-66, 84], [168, 226]],
  cars: [[540, -114], [-98, -127.5], [-20, 200], [206, 188]],
  /** What there is to hide behind, besides the walls. */
  vehicles: [
    { kind: 'wagon', at: [598, -106.5], turn: Math.PI / 2 }, { kind: 'wagon', at: [583, -106.5], turn: Math.PI / 2 }, { kind: 'truck', at: [472, -94], turn: 1.5 }, { kind: 'wagon', at: [318, -107], turn: Math.PI / 2 }, { kind: 'bus', at: [244, -95], turn: 1.6 }, { kind: 'truck', at: [186, -112], turn: 1.2 },
    { kind: 'wagon', at: [92, -142], turn: 0.2 },
    { kind: 'wagon', at: [92, -176], turn: 1.2 },
    { kind: 'wagon', at: [36, -166], turn: 1.45 },
    { kind: 'truck', at: [6, -128], turn: 1.4 },
    { kind: 'engine', at: [-52, -112], turn: 1.1 },
    { kind: 'engine', at: [-72, -104], turn: 0.7 },
    { kind: 'truck', at: [-99, -62], turn: 0.1 },
    { kind: 'wagon', at: [-99, 34], turn: 0.04 },
    { kind: 'engine', at: [-98, 100], turn: -0.2 },
    { kind: 'engine', at: [-54, 160], turn: 1.5 },
    { kind: 'transformer', at: [-22, 139], turn: 1.57 },
    { kind: 'transformer', at: [8, 139], turn: 1.57 },
    { kind: 'transformer', at: [44, 139], turn: 1.57 },
    { kind: 'transformer', at: [66, 139], turn: 1.57 },
    { kind: 'transformer', at: [128, 139], turn: 1.57 },
    { kind: 'transformer', at: [158, 139], turn: 1.57 },
    { kind: 'truck', at: [76, 242], turn: 0.2 },
    { kind: 'bus', at: [116, 246], turn: 1.4 },
    { kind: 'truck', at: [150, 276], turn: 1.6 },
  ],
  /** Slabs that the clean-up crews put up to work behind. */
  screens: [
    [[108, -176], [118, -172]], [[52, -198], [62, -196]], [[8, -186], [18, -186]], [[-36, -196], [-26, -196]], [[70, -140], [82, -138]], [[-34, -156], [-24, -156]], [[-14, -118], [-4, -118]], [[-86, -84], [-78, -92]], [[-99, -20], [-99, -10]], [[-88, 4], [-88, 14]],
    [[-100, 62], [-100, 72]], [[-90, 118], [-90, 128]], [[-104, 190], [-96, 194]], [[-20, 210], [-10, 210]], [[30, 212], [40, 212]], [[20, 252], [30, 252]], [[56, 270], [66, 270]], [[104, 304], [114, 304]], [[80, 226], [90, 226]], [[136, 290], [146, 288]], [[180, 284], [190, 284]],
  ],
  barrels: [[112, -196], [-64, -118], [-44, 154], [110, 152], [148, 312]],
  notes: [
    {
      at: [-52, -78],
      title: 'Tag on a control box',
      text: 'Crane two parked. Spare plates for the roof: 12, stored on the upper walkway. Nobody will ever need them.',
    },
    {
      at: [22, -134],
      title: 'Slate of a clean-up worker',
      text: 'North wall. We work in shifts of two minutes: run out, lift one shovel, run back. '
        + 'I counted. My whole part in it lasted a hundred and ten seconds.',
    },
    {
      at: [-60, -108],
      title: 'Card in the cab of a fire engine',
      text: 'We parked where we always park. The roof was burning in five places. '
        + 'Nobody asked what kind of smoke it was. There was a ladder, so we went up.',
    },
    {
      at: [122, 262],
      title: 'Log of the pump house',
      text: '01:23, water pressure normal. 01:23, water pressure normal. 01:23, water pressure normal. '
        + 'The rest of the book is the same line, in the same careful hand.',
    },
  ],
  signs: [
    { lines: ['СТІЙ', 'РАДІАЦІЯ'], at: [-22, -130], y: 2, width: 3, height: 1.5, turn: 0.2, board: true },
    { lines: ['БЛОК 4'], at: [-100, 150], y: 2, width: 3, height: 1.1, turn: -2.4, board: true },
    { lines: ['МАШИННА ЗАЛА'], at: [96, 142.1], y: 4.4, width: 7, height: 0.8, turn: 0, dark: true, ink: '#d8cba4' },
  ],
};
