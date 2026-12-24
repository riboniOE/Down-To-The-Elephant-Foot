import type { LevelSource } from './city';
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
    [125, 335], [225, 312], [228, 265], [160, 180], [180, 100], [215, -20], [180, -95], [60, -130], [20, -225],
    [-60, -240], [-135, -215], [-165, -130], [-155, -70], [-135, -10], [-150, 60], [-140, 110], [-125, 165],
    [-95, 215], [-70, 245], [-5, 245], [70, 252],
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
  wheel: { at: [-85.7, -199.2], turn: 0.55 },
  artefact: [-78, -184],
  /** Loose anomalies. A ring of eight always surrounds the artefact. */
  anomalies: [[-58, -111.3], [-86, -135], [-66, -158], [24, -28], [47, -23]],
  station: { corner: [46.5, 189.8], along: [55.3, 202.6] },
  monsters: [
    [96, 150], [66, 18], [-22, 168], [38, -62], [128, -88], [-28, -112], [-46, -196], [-118, -92],
  ],
  khorts: [[22, 62], [12, 78], [16, 70], [-104, -142], [-98, -150], [-108, -152]],
  khortAmbush: [[30, 96], [36, 100]],
  /** Where more creatures arrive once the artefact is taken. */
  ambush: [[-44, -128], [-116, -160], [18, -56]],
  beasts: {
    anchutka: [[98, 121], [96, 124], [94, 120], [-29, -132.5], [-26, -136], [-34, -138]],
    nav: [[-8, 60], [-3, 66], [-12, 67]],
    kikimora: [[-64, 40], [104, -68]],
  },
  beastAmbush: { volot: [[-2, 96]] },
  arms: { kuvalda: [[144, 246]], scrap: [[104, 160], [44, 40], [-34, -118], [-72, -140], [10, -44]], groza: [[-80, -176]], charge: [[-52, -122], [40, -52], [28, 74]] },
  medkits: [[-128, -110], [70, 118], [-20, -60]],
  ammo: [[150, 246], [30, 120], [36, -44], [-50, -136], [-112, -205], [-60, -150], [50, 178]],
  iodine: [[84, 172], [-52, -170], [30, 186]],
  power: [[-20, 40], [-98, -122]],
  cars: [
    [182, 268], [140, 232], [128, 226], [82, 128], [58, 98], [34, 140], [-14, 172], [84, 44], [104, 4], [124, -22],
    [92, 78], [66, 146],
  ],
  barrels: [[44, 86], [-44, -122], [76, 160]],
  notes: [
    {
      at: [172, 280],
      title: 'Expedition tag, wired to a post',
      text: 'Pump station by the square is locked and dead. No grid, no generator. We need a source that does not run out. '
        + 'If you read this, do not stand in the green water, and do not trust a clear radio.',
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
