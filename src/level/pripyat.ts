import type { LevelSource } from './city';
import { HOUSES } from './pripyatHouses';
import type { Spot } from './shapes';

/** The central square and the park, which the map does not outline. */
const SQUARE: Spot[] = [[4, -22], [40, -28], [70, -8], [88, 20], [82, 98], [50, 118], [-14, 142], [-36, 92], [-52, 56], [-70, 26]];
const PARK: Spot[] = [[-126, -214], [-62, -226], [-44, -168], [-57, -113], [-116, -88], [-146, -130]];

/**
 * Chapter one, on the real centre of Pripyat. Buildings and streets come from
 * OpenStreetMap (pripyat-map.json, made by tools/import-map.mjs). Everything the
 * game adds to them is placed here.
 *
 * A place is [x, z]: metres east and metres south of the central square, so
 * north is negative z.
 */
export const PRIPYAT: LevelSource = {
  name: 'Chapter I: The Dead City',
  start: { at: [176, 288], yaw: 0.6 },
  /** Going round this fence is the edge of the playable area. */
  perimeter: [
    [125, 335], [225, 340], [236, 308], [262, 312], [290, 335], [330, 347], [405, 374], [520, 326], [612, 300], [645, 200], [665, 130], [672, -75],
    // The river is behind this corner.
    [670, -215], [540, -225], [480, -190], [390, -190], [280, -200], [225, -170], [180, -110], [60, -130],
    // Round the park and the stadium.
    [40, -310], [5, -340], [5, -430], [5, -515], [-215, -515], [-260, -430], [-345, -345], [-365, -278], [-408, -245], [-412, -150],
    // The pool and the school.
    [-470, -130], [-590, -80], [-590, 20], [-500, 50], [-440, 65], [-364, 45], [-364, -70], [-325, -72], [-262, -50],
    [-235, 30], [-190, 55], [-150, 128], [-125, 165], [-95, 215], [-70, 245], [-5, 245], [70, 252],
  ],
  reactor: [2930, 1890],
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
  beacons: [{ at: [-146, -485], name: 'Stadium' }],
  camps: [[30, 60], [446, 212], [400, -24], [240, -102], [-236, 22], [-216, -162], [-147, -360]],
  /** The river port, below the café. */
  pools: [[[600, -208], [652, -212], [668, -150], [664, -118], [615, -122], [592, -150], [590, -190]]],
  stands: [{ front: [[-209, -470], [-84, -477]], back: [[-210, -487], [-84, -493]], rise: 4.5 }],
  wheel: { at: [-85.7, -199.2], turn: 0.55 },
  artefact: [-78, -184],
  /** Between the legs of the wheel, on the side of the artefact. */
  drain: [-83.9, -196.3],
  /** Loose anomalies. A ring of eight always surrounds the artefact. */
  anomalies: [[-58, -111.3], [-86, -135], [-66, -158], [24, -28], [47, -23]],
  station: { corner: [46.5, 189.8], along: [55.3, 202.6] },
  monsters: [
    [303, 246], [444, 208], [536, 176], [588, 96],
    [540, -4], [432, -24], [344, -92], [548, -196], [250, -112], [168, -96],
    [96, 150], [66, 18], [-22, 168], [38, -62], [128, -88], [-28, -112], [-46, -196], [-118, -92],
    [-186, 20], [-244, -20], [-366, -30], [-448, 20], [-360, -100], [-318, -166], [-222, -156], [-196, -236], [-150, -322], [-120, -440], [-88, -300],
  ],
  khorts: [
    [404, 236], [410, 230], [400, 228], [22, 62], [12, 78], [16, 70], [-104, -142], [-98, -150], [-108, -152],
    [-228, 6], [-236, 2], [-232, 12], [-160, -380], [-152, -388], [-146, -378], [-156, -372],
  ],
  khortAmbush: [[-112, -132], [-106, -128]],
  /** Where more creatures arrive once the artefact is taken. */
  ambush: [[-60, -130], [-118, -160], [-58, -198]],
  beasts: {
    anchutka: [[98, 121], [96, 124], [94, 120], [-29, -132.5], [-26, -136], [-34, -138], [566, 60], [570, 64], [564, 66]],
    nav: [[470, -20], [476, -26], [466, -30], [-8, 60], [-3, 66], [-12, 67], [-130, -400], [-140, -410], [-124, -412], [-136, -396]],
    kikimora: [[-64, 40], [104, -68]],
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
  power: [[-20, 40], [-98, -122], [446, 218], [-500, 8], [-148, -350]],
  cars: [
    [182, 268], [140, 232], [128, 226], [82, 128], [58, 98], [34, 140], [-14, 172], [84, 44], [104, 4], [124, -22], [92, 78], [66, 146],
    [270, 262], [330, 238], [420, 224], [470, 214], [557, 172], [604, 60], [568, -30], [446, -16], [356, -84], [230, -96], [300, -108],
    [-160, 22], [-262, -30], [-348, -80], [-332, -112], [-420, 14], [-500, 18], [-288, -168], [-190, -226],
  ],
  /** Buses that never drove the last people out, and what came to the hospital on the first night. */
  vehicles: [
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
      at: [172, 280],
      title: 'Expedition tag, wired to a post',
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
    { lines: ['ПРИПЯТЬ', '1970'], at: [158, 266], y: 2, width: 5, height: 1.9, turn: 0.72, board: true },
    { lines: ['ДВОРЕЦ КУЛЬТУРЫ'], at: [-28.7, 2.2], y: 12.95, width: 20, height: 1.5, turn: 0.603, dark: true, ink: '#d6d2c4' },
    // The real letters are a slanted script, in which a small T looks like an m.
    { lines: ['энергеmик'], at: [-9.2, -11.3], y: 13.8, width: 19, height: 3.4, turn: 0.603, dark: true, ink: '#a34a26', italic: true },
    { lines: ['ГОТЕЛЬ ПОЛІССЯ'], at: [89.2, -47.6], y: 25.4, width: 26, height: 3, turn: -0.97, dark: true },
    { lines: ['РЕСТОРАН'], at: [-58.7, 66.7], y: 10.6, width: 11.5, height: 2.3, turn: 2.165, dark: true },
    { lines: ['ХАЙ БУДЕ АТОМ РОБІТНИКОМ,', 'А НЕ СОЛДАТОМ'], at: [-174, 158], y: 31, width: 76, height: 8, turn: 2.15, dark: true },
    { lines: ['КИДАЙ БОЛТ', 'THROW A BOLT'], at: [-64.1, -107.1], y: 1.6, width: 2.9, height: 1.4, turn: 0.57 },
  ],
};
