import type { LevelSource } from './city';
import { DOORMAT, HOUSES, KITCHEN_TABLE, TOWARDS_DOOR } from './pripyatHouses';
import { BANK, LONG, RAILINGS, RISE, ROAD_IN, walk } from './roadIn';
import { along, strip, type Spot } from './shapes';

/** The central square and the park, which the map does not outline. */
const SQUARE: Spot[] = [[4, -22], [40, -28], [70, -8], [88, 20], [82, 98], [50, 118], [-14, 142], [-36, 92], [-52, 56], [-70, 26]];
const PARK: Spot[] = [[-126, -214], [-62, -226], [-44, -168], [-57, -113], [-116, -88], [-146, -130]];

/** Where the plant stands: the middle of reactor four. */
const REACTOR: Spot = [2930, 1890];
/** The strip without trees in which the plant is seen from `at`, so many metres wide here and at its far end. */
const view = ([x, z]: Spot, near: number, end: number): Spot[] => {
  const l = Math.hypot(REACTOR[0] - x, REACTOR[1] - z), ux = (REACTOR[0] - x) / l, uz = (REACTOR[1] - z) / l;
  return ([[0, near], [420, end], [420, -end], [0, -near]] as Spot[]).map(([s, w]): Spot => [x + ux * s - uz * w / 2, z + uz * s + ux * w / 2]);
};

/** The turn of a vehicle that has left the town, and more. */
const out = (more = 0) => 0.6 + more;

/** The switch box of the factory gate stands at the foot of the last tall house. From there a footpath leads to the gate. */
const BOX: Spot = [-808, 196];
const FOOTPATH: Spot[] = [[-790.4, 196.5], [-826.5, 247.8], [-886, 332.3], [-918, 371]];
/** Places beside that path, in turns on its left and its right. */
const lampsAlong = (from: number, to: number, step: number, side: number): Spot[] =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => along(FOOTPATH, from + i * step, i % 2 ? side : -side));

/**
 * Chapter one, on the real map of Pripyat. Buildings and streets come from
 * OpenStreetMap: the centre from pripyat-map.json (made by tools/import-map.mjs), the
 * road into the town and the west with the factory from outskirts-map.json (made by
 * tools/import-outskirts.py). Everything the game adds to them is placed here.
 *
 * A place is [x, z]: metres east and metres south of the central square, so
 * north is negative z.
 */
export const PRIPYAT: LevelSource = {
  name: 'The Dead City',
  // The fall from the helicopter leaves the battery in the red. It ends on the road south of the junction, so far from
  // the sign that Vera and the suit have finished before anybody who walks gets to the card there.
  start: { at: [1402.9, 2136], yaw: 0.08, power: 8, crater: true },
  /** Going round this fence is the edge of the playable area. */
  perimeter: [
    // Down Lenin Avenue, and out through the checkpoint.
    [120, 320], [190, 425], [255, 520], [320, 615], [385, 700], [430, 722], [452, 738], [478, 768],
    walk(1480, -16), walk(1300, -24), walk(1150, -34), walk(RAILINGS[1] + 20, -16), walk(RAILINGS[1], -5.9), walk(RAILINGS[0], -5.9), walk(RAILINGS[0] - 20, -16),
    walk(700, -30), walk(560, -40), walk(430, -26), walk(330, -30), walk(200, -36), walk(90, -26),
    // Round the junction with the sign.
    [1362, 2090], [1380, 2108], [1382, 2168], [1391, 2177], [1414, 2177], [1424, 2168], [1426, 2108], [1440, 2085], [1440, 2050], [1422, 2004], [1398, 1990],
    walk(130, 26), walk(260, 34), walk(430, 28), walk(560, 36), walk(720, 26), walk(RAILINGS[0] - 20, 16), walk(RAILINGS[0], 5.9), walk(RAILINGS[1], 5.9), walk(RAILINGS[1] + 20, 16),
    walk(1180, 38), walk(1320, 24), walk(1480, 16),
    [505, 738], [512, 700], [480, 610], [420, 520], [362, 430], [338, 385], [405, 374], [520, 326], [612, 300], [645, 200], [665, 130], [672, -75],
    // The river is behind this corner.
    [670, -215], [540, -225], [480, -190], [390, -190], [280, -200], [225, -170], [180, -110], [60, -130],
    // Round the park and the stadium.
    [40, -310], [5, -340], [5, -430], [5, -515], [-215, -515], [-260, -430], [-345, -345], [-365, -278], [-408, -245], [-412, -150],
    // The pool and the school.
    [-470, -130], [-590, -80],
    // West along the last street, to the factory and back.
    [-640, -50], [-700, -10], [-800, 52], [-870, 100], [-905, 130], [-960, 160], [-1030, 215], [-1040, 262], [-1010, 300], [-1007, 339], [-926, 402], [-884, 371], [-862, 384],
    [-800, 345], [-765, 280], [-748, 225], [-745, 205], [-700, 130], [-655, 90], [-605, 50],
    [-590, 20], [-500, 50], [-440, 65], [-364, 45], [-364, -70], [-325, -72], [-262, -50],
    [-235, 30], [-190, 55], [-150, 128], [-125, 165], [-95, 215], [-70, 245], [-5, 245], [70, 252],
  ],
  /** Outside the town the fence is only wire, and the forest can be seen through it. */
  wire: [[420, 726], [440, 712], [540, 712], [1500, 1700], [1500, 2200], [1300, 2200]],
  regions: [
    { x0: -600, z0: -520, x1: 680, z1: 400 }, { x0: -1045, z0: -130, x1: -580, z1: 405 },
    { x0: 100, z0: 380, x1: 560, z1: 800 }, { x0: 460, z0: 760, x1: 940, z1: 1400 }, { x0: 880, z0: 1300, x1: 1450, z1: 2180 },
  ],
  town: [[-1100, -600], [720, -600], [720, 656], [-1100, 656]],
  growth: 1.3,
  bank: BANK,
  bridge: { bank: BANK, railings: RAILINGS },
  stele: { at: [1389, 2017], turn: -0.26 },
  barriers: [[[471.6, 723.6], [485.6, 714.8]]],
  // The way to the factory, and the view of the plant from the sign and from the bridge.
  cleared: [strip([-812, 212], [-920, 374], 26), view(walk(8), 16, 40), view(walk(RISE + 168), 110, 150)],
  reactor: REACTOR,
  dome: true,
  stage: (_, z) => (z < 115 ? 1 : 0),
  /** Fences inside the area. The gap between the two is the way into the park. */
  fences: [
    [[-158, -75], [-110, -78], [-60, -110]],
    [[-56, -112.6], [-30, -130], [-35, -236]],
  ],
  /** Squares the map does not outline. Weeds have broken through them. */
  plazas: [
    SQUARE, PARK,
  ],
  asphalt: [{ outline: SQUARE, turn: 0.603 }, { outline: PARK, turn: 0.55 }],
  /** The two ends of the front of the Palace of Culture, on the side of the square. */
  palace: {
    left: [-42.8, 11.8], right: [3.8, -20.3],
    gym: [[-36.2, -78.1], [-72.7, -53.1], [-61.4, -36.7], [-41.1, -50.7], [-25, -61.7]],
  },
  shops: [[-53.1, 78.4], [-67.4, 57.3]],
  blank: {
    Post: [[[-141.7, 115.7], [-130.9, 108.5]]],
    'City Administration': [[[126.9, -63.2], [134.7, -51.8]], [[174.5, -79.1], [166.7, -90.4]]],
    Polissya: [[[103.4, -26.5], [114.5, -34.1]], [[85.6, -76.1], [74.5, -68.6]]],
  },
  sludge: [
    [[88, 196], [101, 187], [113, 189], [131, 183], [143, 196], [139, 208], [121, 211], [112, 219], [95, 212]],
    [[-112, -186], [-103, -190], [-98, -183], [-104, -177], [-113, -179]],
  ],
  radiation: [
    { at: [116, 200], radius: 34, rate: 7 },
    { at: [-85, -190], radius: 46, rate: 3 },
    { at: [46, 199], radius: 9, rate: 6 },
  ],
  houses: HOUSES,
  // The card at the town sign asks for it.
  devices: [{ id: 'boots', at: DOORMAT, prompt: 'Wipe your boots', reach: 1.5, sheds: 10, gift: { at: KITCHEN_TABLE, up: 0.8, turn: TOWARDS_DOOR, holds: ['shield', 'medkit'] } }],
  beacons: [{ at: [-146, -485], name: 'Stadium' }], anyOrder: true,
  camps: [walk(330), walk(RISE - 20), walk(1210), walk(1600), [330, 500],
    [30, 60], [446, 212], [400, -24], [240, -102], [-236, 22], [-216, -162], [-147, -360]],
  /** The river port, below the café. */
  pools: [[[600, -208], [652, -212], [668, -150], [664, -118], [615, -122], [592, -150], [590, -190]]],
  stands: [{ front: [[-209, -470], [-84, -477]], back: [[-210, -487], [-84, -493]], rise: 4.5 }],
  wheel: { at: [-85.7, -199.2], turn: 0.55 },
  artefact: [-78, -184],
  /** Between the legs of the wheel, on the side of the artefact. */
  drain: [-83.9, -196.3],
  escape: {
    box: { at: BOX, turn: 2.29 },
    gate: { house: 'Jupiter factory', u: 8, wide: 6, high: 4.6 },
    lamps: lampsAlong(6, 214, 15, 4.4),
    camps: [[-500, -100], [-700, 22], BOX],
    onlookers: [
      ...([[-588, -36], [-596, -14], [-622, -22], [-640, 10], [-668, 4], [-682, 34], [-710, 26]] as Spot[]).map((at) => ({ kind: 'likho' as const, at })),
      { kind: 'khort', at: [-768, 92] }, { kind: 'khort', at: [-764, 98] }, { kind: 'khort', at: [-774, 100] }, { kind: 'kikimora', at: [-862, 128] }, { kind: 'volot', at: [-838, 116] },
      { kind: 'khort', at: [-858, 262] }, { kind: 'khort', at: [-866, 270] }, { kind: 'likho', at: [-846, 316] },
    ],
    medkits: [[-520, -74], [-742, 74]], iodine: [[-560, -66], [-790, 104], [-812, 201]],
  },
  slip: { line: ROAD_IN, from: RAILINGS[0], to: RAILINGS[1] },
  sights: [
    // On the way in. These need nobody to stop.
    { id: 'sign', at: walk(20), reach: 16, aside: true },
    // Early enough to be heard to the end before the first railing.
    { id: 'bridge', at: walk(RISE + 45), reach: 14, aside: true },
    { id: 'checkpoint', at: walk(LONG - 34), reach: 16 },
    { id: 'avenue', at: [400, 640], reach: 50 },
    { id: 'silence', at: [318, 500], reach: 45 },
    { id: 'houses', at: [262, 420], reach: 34 },
    // Worth stopping for.
    { id: 'hospital', at: [616, -8], y: 9, wide: 26, reach: 75 },
    { id: 'cafe', at: [590, -150], y: 4, wide: 14, reach: 46 },
    { id: 'music', at: [268, -119], y: 4, wide: 14, reach: 34 },
    { id: 'square', at: [14, 46], y: 2, wide: 60, reach: 24 },
    { id: 'supermarket', at: [-59, 72], y: 6, wide: 14, reach: 42 },
    { id: 'slogan', at: [-174, 158], y: 30, wide: 26, reach: 150 },
    { id: 'horn', at: [240, 390], y: 6, wide: 2.4, reach: 17 },
    { id: 'cars', at: [-127, -116], y: 1.4, wide: 8, reach: 26 },
    { id: 'wheel', at: [-85.7, -199.2], y: 7, wide: 9, reach: 34 },
    // On the way out, once the shaft has turned out to be blocked.
    { id: 'school', at: [-585, -50], reach: 24, late: true },
    { id: 'seven', at: [-690, 26], reach: 26, late: true },
    { id: 'gate', at: [-775, 100], reach: 26, late: true },
    { id: 'box', at: BOX, reach: 14, late: true },
  ],
  /** Khorts in the trees beside the road. They come no nearer than this. */
  watchers: [walk(190, 46), walk(196, 50), walk(480, -44), walk(620, 52), walk(626, 56), walk(633, 51), walk(1180, 52), walk(1330, -44), walk(1337, -48)],
  /** Loose anomalies. A ring of eight always surrounds the artefact. */
  anomalies: [[-58, -111.3], [-66, -158]],
  // The road shows only one, behind the bridge and before a power cell. The other kinds are for the town to find.
  traps: { shock: [walk(1400, 0.6), [24, -28]], flame: [[-86, -135]], spring: [[52, 14]] },
  /** One on the avenue into the town, one on the way to the pool and the school, and one on the pitch. */
  stations: [{ id: 'morning', at: [290, 360] }, { id: 'numbers', at: [-300, -60] }, { id: 'exercise', at: [-146, -430] }],
  station: { corner: [46.5, 189.8], along: [55.3, 202.6] },
  monsters: [
    [303, 246], [444, 208], [536, 176], [588, 96],
    [540, -4], [432, -24], [344, -92], [548, -196], [250, -112], [168, -96],
    [96, 150], [66, 18], [-22, 168], [38, -62], [128, -88], [-28, -112], [-46, -196], [-118, -92],
    [-186, 20], [-244, -20], [-366, -30], [-448, 20], [-360, -100], [-318, -166], [-150, -322], [-120, -440], [-88, -300],
  ],
  khorts: [
    [404, 236], [410, 230], [400, 228], [22, 62], [12, 78], [16, 70], [-104, -142], [-98, -150], [-108, -152],
    [-228, 6], [-236, 2], [-232, 12], [-160, -380], [-152, -388], [-146, -378], [-156, -372],
    [467, 241], [471, 243], [465, 245], [355, -118], [359, -116], [353, -114], [-129, -30], [-125, -28], [-131, -26], [-133, -30],
  ],
  /** Among the birches of the parks and yards, where one dead tree more is not noticed. */
  leshies: [[-188, -151], [-281, -206], [-2, -281], [-268, -128], [-17, -309], [-182, -365], [-345, -251], [508, 234], [456, 295], [318, 212]],
  khortAmbush: [[-112, -132], [-106, -128]],
  /** Where more creatures arrive once the artefact is taken. */
  ambush: [[-60, -130], [-118, -160], [-58, -198]],
  beasts: {
    nav: [[470, -20], [476, -26], [466, -30], [-8, 60], [-3, 66], [-12, 67], [-130, -400], [-140, -410], [-124, -412], [-136, -396]],
    kikimora: [[-64, 40], [104, -68], [503, -90], [261, 138], [113, 22]],
  },
  beastAmbush: { volot: [[-92, -122]] },
  arms: {
    kuvalda: [[206, 286]], scrap: [[256, 266], [392, 232], [585, 60], [478, -14], [322, -92], [104, 160], [44, 40], [12, 30], [-34, -118], [-72, -140], [10, -44], [-250, -36], [-372, -40], [-262, -166], [-146, -330]],
    charge: [[28, 74], [40, -52], [24, 20], [-52, -122], [-318, -78], [-200, -200], [-100, -360]],
    samovar: [[-120, -468]], jars: [[-172, -466], [36, 66]],
  },
  medkits: [[-128, -110], [70, 118], [-20, -60], [530, 172], [440, -34], [-236, 14], [-330, -130], [-196, -462], [16, 44]],
  ammo: [
    [150, 246], [214, 280], [350, 248], [490, 198], [583, 32], [520, -24], [394, -60], [276, -116], [146, -50],
    [30, 120], [36, -44], [-50, -136], [-112, -205], [-60, -150], [50, 178], [-136, 8], [-272, -66], [-410, 4], [-340, -86], [-214, -166], [-154, -300], [-106, -462], [18, 58],
  ],
  iodine: [[84, 172], [-52, -170], [30, 186], [-90, -330]],
  // Along the road they lie where people walk, and so that whoever runs from one to the next hardly has to stop.
  sure: 8,
  power: [walk(130), walk(300, 0.8), walk(560, -0.8), walk(780, 0.6), walk(RISE + 226), walk(1240, -0.6), walk(1440, 0.6), walk(LONG - 14, 5), [300, 452], [-20, 40], [-98, -122], [446, 218], [-500, 8], [-148, -350]],
  firstCar: 'gvozd',
  // The first one stands far enough behind the sign that the suit can name it in between.
  cars: [
    walk(120, 6), walk(410, -6), walk(690, 5), walk(1262, -5), walk(1452, 5.6), [452, 690], [424, 636], [372, 575], [335, 505], [300, 470], [262, 398], [246, 372], [214, 338],
    [182, 268], [140, 232], [128, 226], [82, 128], [58, 98], [34, 140], [-14, 172], [84, 44], [104, 4], [124, -22], [92, 78], [66, 146],
    [266.4, 256.8], [330, 238], [417.8, 220.8], [470, 214], [557, 172], [604, 60], [568, -30], [446, -16], [356, -84], [230, -96], [300, -108],
    [-160, 22], [-262, -30], [-348, -80], [-332, -112], [-420, 14], [-500, 18], [-288, -168], [-195, -221],
  ],
  /** Buses that never drove the last people out, and what came to the hospital on the first night. */
  vehicles: [
    // Left beside the road when their own dust had become too hot.
    { kind: 'bus', at: walk(236, 8), turn: out(0.1) }, { kind: 'truck', at: walk(520, -9), turn: out(-0.2) }, { kind: 'bus', at: walk(1356, 7.5), turn: out(-0.15) }, { kind: 'truck', at: [386, 610], turn: out(0.3) },
    { kind: 'bus', at: [352, 540], turn: out(0.05) },
    { kind: 'bus', at: [128, 60], turn: 2.18 }, { kind: 'bus', at: [139, 52.4], turn: 2.2 }, { kind: 'bus', at: [150.4, 44.6], turn: 2.12 },
    { kind: 'engine', at: [594, 0], turn: 0.3 }, { kind: 'truck', at: [600, -36], turn: 2.9 }, { kind: 'truck', at: [-300, -150], turn: 1.0 },
  ],
  yard: [
    { kind: 'slogan', at: [234, 296], turn: 2.4 }, { kind: 'slogan', at: [560, 150], turn: -1.5 }, { kind: 'slogan', at: [350, -76], turn: 0.9 }, { kind: 'slogan', at: [40, 30], turn: 2.2 }, { kind: 'slogan', at: [-330, -86], turn: 2.6 }, { kind: 'slogan', at: [-214, -458], turn: 0.4 },
    { kind: 'kiosk', at: [576, 20], turn: 1.4 }, { kind: 'kiosk', at: [338, -100], turn: 0.6 }, { kind: 'kiosk', at: [-140, -10], turn: 0.6 }, { kind: 'kiosk', at: [-250, -440], turn: 1.2 },
    { kind: 'boat', at: [598, -166], turn: 0.6 }, { kind: 'boat', at: [606, -190], turn: 2.1 }, { kind: 'boat', at: [612, -130], turn: 1.2 }, { kind: 'boat', at: [586, -172], turn: 2.6 },
    // The pitch, which was to be opened on the first of May.
    { kind: 'goal', at: [-198, -428], turn: Math.PI / 2 }, { kind: 'goal', at: [-94, -432], turn: -Math.PI / 2 },
    { kind: 'mast', at: [-215, -462], turn: 0.7 }, { kind: 'mast', at: [-76, -468], turn: -0.7 }, { kind: 'mast', at: [-213, -392], turn: 2.4 }, { kind: 'mast', at: [-78, -394], turn: -2.4 },
    { kind: 'kvass', at: [22, 96], turn: 0.9 }, { kind: 'kvass', at: [352, -104], turn: -0.6 }, { kind: 'kvass', at: [-120, 130], turn: 2.2 },
    // What people put down when the buses came.
    { kind: 'luggage', at: [124, 55], turn: 0.4 }, { kind: 'luggage', at: [134, 47], turn: 1.9 }, { kind: 'luggage', at: [145, 39.4], turn: 2.8 }, { kind: 'luggage', at: [157, 39], turn: 4 },
    { kind: 'garage', at: [-346, 30], turn: 0.5 }, { kind: 'garage', at: [-343, 25], turn: 0.5 }, { kind: 'garage', at: [630, 210], turn: 1.5 }, { kind: 'garage', at: [630, 214], turn: 1.5 }, { kind: 'garage', at: [630, 218], turn: 1.5 },
  ],
  barrels: [[44, 86], [-44, -122], [76, 160]],
  notes: [
    {
      at: walk(LONG - 8, -4.4),
      title: 'Expedition tag, wired to the barrier',
      text: 'The pump station by the square has fallen in. The other way down is the storm drain under the big wheel, and its lid is locked by a motor. No grid, no generator. We need a source that does not run out. '
        + 'If you read this, do not stand in the green water, and do not trust a clear radio.',
    },
    {
      at: [208, 283],
      title: 'Second page of the tag',
      text: 'We put seven listening posts around the town, one in each big house, and one at the stadium. While they sleep, the ring at the wheel stays folded. '
        + 'Wake all seven and it opens. Take the order you like. There is a scatter gun beside this page.',
    },
    {
      at: [1387.8, 2021.5],
      title: 'Card under the flowers at the sign',
      text: 'We come back every year on the last Sunday of April. Flat 38 still has our wallpaper. If you go in, please wipe your boots.',
    },
    {
      at: [-805, 184],
      title: 'Third page of the tag',
      text: 'We tried the switch box with a small battery. The lamps in the street came on for one second, and somewhere a loudspeaker breathed in. '
        + 'We stopped. Do not give this town current.',
    },
    {
      at: [-50, -104],
      title: 'School notebook',
      text: 'Papa says the ring by the big wheel is asleep, not empty. Throw something first. '
        + 'If the air folds, count to five and run through while it is resting. '
        + 'The warm stone in the middle keeps our torch lit without a battery.',
    },
  ],
  /** Poplars that were planted in rows of small gardens, and stand taller than the palace now. */
  poplars: [
    [-31, 18], [-27, 22], [-34, 24], [-22, 17], [-18, 26], [-6, 18], [-2, 13], [3, 17], [2, 8], [14, -6], [18, -9], [12, -12],
    [-44, 30], [-48, 36], [-42, 40], [-36, 34], [-52, 28], [60, 10], [66, 6], [63, 15], [-28, 74], [-32, 80], [-26, 83], [-30, 66],
    // Behind the big wheel.
    [-60, -216], [-54, -209], [-49, -200], [-70, -229], [-79, -226], [-90, -224], [-102, -222], [-113, -219], [-46, -190], [-41, -180], [-131, -206], [-137, -190],
  ],
  flagpoles: [[-14, 32], [-11.5, 30.3], [-9, 28.6], [-6.5, 26.9], [-4, 25.2]],
  signs: [
    { lines: ['КПП «ПРИП’ЯТЬ»', 'ПРЕД’ЯВІТЬ ПЕРЕПУСТКУ'], at: walk(LONG - 22, 7), y: 2, width: 3.4, height: 1.4, turn: 0.6, board: true },
    { lines: ['ВИХІД', 'EXIT'], at: [-822, 206], y: 1.9, width: 2.2, height: 1.2, turn: 2.29, board: true },
    { lines: ['ЗАВОД «ЮПІТЕР»'], at: [-951, 347], y: 9.6, width: 26, height: 2.4, turn: 2.478, dark: true },
    { lines: ['ДВОРЕЦ КУЛЬТУРЫ'], at: [-28.7, 2.2], y: 12.95, width: 20, height: 1.5, turn: 0.603, dark: true, ink: '#d6d2c4' },
    // The real letters are a slanted script, in which a small T looks like an m.
    { lines: ['энергеmик'], at: [-9.2, -11.3], y: 13.8, width: 19, height: 3.4, turn: 0.603, dark: true, ink: '#a34a26', italic: true },
    { lines: ['ГОТЕЛЬ ПОЛІССЯ'], at: [89.2, -47.6], y: 25.4, width: 26, height: 3, turn: -0.97, dark: true },
    { lines: ['РЕСТОРАН'], at: [-58.7, 66.7], y: 10.6, width: 11.5, height: 2.3, turn: 2.165, dark: true },
    { lines: ['ХАЙ БУДЕ АТОМ РОБІТНИКОМ,', 'А НЕ СОЛДАТОМ'], at: [-174, 158], y: 31, width: 76, height: 8, turn: 2.15, dark: true },
    { lines: ['КИДАЙ БОЛТ', 'THROW A BOLT'], at: [-64.1, -107.1], y: 1.6, width: 2.9, height: 1.4, turn: 0.57 },
  ],
};
