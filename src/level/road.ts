import type { LevelSource } from './city';
import { along, project, type Spot } from './shapes';

/**
 * The Red Forest, on the real railway from Yaniv station and the real road from Pripyat to the power plant. Roads, railway
 * lines and buildings come from OpenStreetMap (road-map.json and rails-map.json, made by tools/import-land.py).
 *
 * A place is [x, z]: metres east and south of the middle of this chapter, which lies
 * 1060 m east and 1360 m south of the square of chapter one.
 */
/** Tsentralnyi Avenue, from the town over the railway bridge to the crossroads. */
const AVENUE: Spot[] = [[-427.8, -403.6], [-310.7, -233.2], [-223.3, -101.8], [-177.7, -34.1], [70, 308.6]];
/** Metres along the avenue to where the bank begins to rise. */
const RISE = 236;
/** A place on the avenue; `side` is metres to the left for someone walking to the plant. */
const road = (s: number, side = 0): Spot => along(AVENUE, s, side);
/** The turn of a vehicle that drives towards the plant, and more. */
const drive = (more = 0) => 0.6 + more;

const bank: NonNullable<LevelSource['bank']> = {
  line: AVENUE,
  rise: [[RISE, 0], [RISE + 120, 7], [RISE + 214, 7], [RISE + 335, 0]],
  gap: [RISE + 129, RISE + 205],
  half: 8.5,
};
const railings: [number, number] = [RISE + 116, RISE + 218];

/** The turn of a wagon on the rails. */
const TRACK = Math.atan2(1, -0.08);
/** Above the bank, or still at its foot: how far along the avenue the climb has to have come. */
const onRoad = (x: number, z: number) => { const { s, far } = project(AVENUE, x, z); return far < 9 && s > 280; };

export const ROAD: LevelSource = {
  name: 'The Red Forest',
  start: { at: [-1097, 3], yaw: -Math.PI / 2 },
  portal: { at: [-1105, 3.5], turn: 0, wide: 15, high: 6 },
  /** The cloud that followed the hero out of the houses stands over the city and does not cross the railway. */
  cloud: [[-1900, -620], [500, -760]],
  regions: [{ x0: -440, z0: -330, x1: 300, z1: 340 }, { x0: -1112, z0: -110, x1: -440, z1: 44 }],
  /** Along the rails, to the foot of the bank, up to the road, and across. */
  way: [[-655, -30], [-262, -86], road(318, -1), [-140, 20]],
  reactor: [2930 - 1060, 1890 - 1360],
  dome: true,
  haze: 0x5c3f28,
  wire: true,
  perimeter: [
    road(100, 26), road(210, 40), road(300, 28), road(railings[0] - 8, 13), road(railings[0], 5.9), road(railings[1], 5.9), road(railings[1] + 8, 14),
    [-110, -38], [0, -34], [120, -40], [225, -38], [285, 30], [290, 120], [286, 215], [275, 264], [240, 272], [205, 272], [110, 276], road(840, 14),
    road(840, -14), road(railings[1] + 14, -14), road(railings[1], -5.9), road(railings[0], -5.9),
    // Down the end of the bank, and along both sides of the railway to the tunnel mouth.
    road(362, -6.4), road(362, -27), [-215, -62], [-223, -40], [-300, -25], [-420, -27], [-540, -8], [-640, 12], [-780, 30], [-900, 36], [-1106, 34],
    [-1106, -30], [-900, -46], [-640, -74], [-440, -104], [-345, -150], road(210, -36), road(100, -26),
  ],
  fences: [],
  plazas: [],
  sludge: [],
  bank,
  bridge: { bank, railings },
  /** Trenches where the dead trees were buried. */
  ridges: [
    [[-60, 20], [-18, 36]], [[-40, 62], [6, 80]], [[20, 10], [62, 28]], [[40, 60], [86, 78]], [[10, 112], [56, 130]], [[82, 112], [124, 130]],
    [[96, 10], [136, 0]], [[215, 56], [225, 100]], [[152, 132], [198, 144]], [[60, 166], [104, 182]], [[140, 188], [182, 202]], [[22, 200], [52, 216]],
  ],
  deadwood: [[-150, -24], [-60, -30], [120, -36], [222, -32], [280, 34], [284, 215], [262, 258], [70, 262], [52, 250]],
  stage: (x, z) => (Math.hypot(x - 270, z - 160) < 440 && z > -20 ? 4 : onRoad(x, z) ? 3 : x > -300 && z > -150 ? 2 : x > -665 ? 1 : 0),
  radiation: [
    { at: road(RISE + 167), radius: 46, rate: 3.5 },
    { at: [110, 90], radius: 120, rate: 1.4 },
    { at: [63, 69], radius: 20, rate: 7 },
    { at: [-17, 71], radius: 18, rate: 6 },
    { at: [165, 70], radius: 14, rate: 3 },
  ],
  artefact: [165, 70],
  ringer: 'here',
  carried: { power: 1.4, dose: 0.12 },
  anomalies: [
    [-985, -12], [-742, -30], [-480, -40],
    road(RISE + 167, 3.8), road(RISE + 167, 0), road(RISE + 167, -3.8), [-30, 108], [132, 38],
  ],
  traps: { shock: [[-372, -60], [100, 88]], flame: [[-596, -44], [62, 146]], spring: [[-884, 4], [214, 148]] },
  stations: [{ id: 'requests', at: [-690, -34] }],
  station: { corner: [215.3, 244], along: [230.7, 244] },
  monsters: [
    [-818, -34], [-520, -58], [-330, -46],
    road(176, 8), road(286, 5), road(railings[1] + 74, -5), [-70, 88], [112, 62], [192, 96], [198, 216], [246, 176],
  ],
  /** Oksana stands among the birches on the way to the valve house. */
  friend: { kind: 'oksana', at: [197, 160], yaw: 0.4, after: (w) => w.artefact.taken },
  ambush: [[118, 22], [256, 84]],
  khorts: [[-706, -8], [-700, -12], [-704, -18], road(222, -7), road(228, -9), road(railings[1] + 26, 6), road(railings[1] + 30, 9), [6, 46], [12, 50], [2, 52], [148, 164], [154, 160], [150, 156]],
  khortAmbush: [[108, 104], [112, 108], [104, 108]],
  leshies: [[-24, 12], [48, 96], [134, 92], [188, 36], [102, 206], [172, 168],
    [-622, -1], [-343, -80], [13, 22], [-20, 167], [76, 225], [59, 189], [187, 141], [229, 88], [279, 106], [264, 183]],
  leshyAmbush: [[204, 122], [236, 212]],
  carries: ['gvozd', 'kuvalda', 'groza'],
  beasts: {
    nav: [[-940, -20], [-934, -24], [-930, -16], road(262, 4), road(268, -3), road(274, 5), [80, 60], [86, 66], [76, 70], [84, 74]],
    kikimora: [[-40, 98], [120, 126], [216, 176], [182, 96]],
    anchutka: [[-430, -66], [-426, -70], road(306, -4), road(310, 2), road(314, -2), [60, 110], [64, 114], [58, 116], [192, 200], [196, 204]],
    volot: [[222, 206]],
  },
  beastAmbush: { anchutka: [[190, 84], [194, 88], [188, 92]], nav: [[130, 92], [136, 96]] },
  arms: { scrap: [[-866, -30], road(204, 7), [-6, 70], [104, 70], [170, 190]], charge: [road(300, -6), [40, 88], [150, 140]], samovar: [[176, 84]], jars: [[212, 190]] },
  medkits: [[-618, -20], [-300, -92], road(196, 9), road(railings[1] + 30, -7), [30, 48], [206, 122]],
  ammo: [[-1020, -18], [-776, 8], [-566, -56], [-400, -36], road(132, 7), road(244, 8), road(railings[1] + 12, 4), [-62, 58], [72, 44], [142, 112], [228, 196], [92, 152]],
  iodine: [[-690, -52], [-282, -52], road(318, 7), [2, 92], [178, 112], [152, 218]],
  power: [[-900, 14], [-450, -84], road(262, -8), [110, 84]],
  cars: [road(150, 7), road(232, 3.2), road(312, 6.2), road(railings[1] + 40, 2.6), road(740, 3)],
  vehicles: [
    { kind: 'wagon', at: [-1012, 9.2], turn: TRACK }, { kind: 'wagon', at: [-997, 8], turn: TRACK },
    { kind: 'wagon', at: [-838, -21], turn: TRACK }, { kind: 'wagon', at: [-823, -22.2], turn: TRACK }, { kind: 'wagon', at: [-808, -23.4], turn: TRACK },
    { kind: 'wagon', at: [-664, -8.6], turn: TRACK - 0.05 }, { kind: 'wagon', at: [-544, -34], turn: TRACK + 0.1 }, { kind: 'wagon', at: [-430, -43.7], turn: TRACK },
    { kind: 'bus', at: road(142, -2.4), turn: drive() },
    { kind: 'bus', at: road(168, 2), turn: drive(0.35) },
    { kind: 'truck', at: road(190, -2.6), turn: drive(0.05) },
    { kind: 'bus', at: road(214, -1.6), turn: drive(-0.9) },
    { kind: 'bus', at: road(254, 2.2), turn: drive(0.12) },
    { kind: 'truck', at: road(284, -2.6), turn: drive(-0.2) },
    { kind: 'bus', at: road(RISE + 190, -2.8), turn: drive(-0.12) },
    { kind: 'truck', at: road(railings[1] + 60, -2), turn: drive(0.5) },
    { kind: 'truck', at: road(690, 2.4), turn: drive(0.1) },
  ],
  barrels: [road(240, -6.5), road(railings[1] + 20, -7), [205, 226]],
  pipe: [
    { at: [232, 251], y: 1 }, { at: [330, 254], y: 1 }, { at: [342, 254.4], y: 1 }, { at: [342.5, 254.4], y: 6.5 }, { at: [384, 256], y: 6.5 },
    { at: [384.5, 256], y: 1 }, { at: [600, 262], y: 1 },
  ],
  notes: [
    {
      at: [-1093, 9],
      title: 'Chalk at the tunnel mouth',
      text: 'Sewer fallen in from here to the plant. Go over ground: the rails, the railway bridge, then the forest.',
    },
    {
      at: road(182, 5),
      title: 'Driver’s sheet, bus 14',
      text: 'All seats taken. They were told three days, so they brought almost nothing. '
        + 'A girl asked who would feed the cat. I said I would drive back for it.',
    },
    {
      at: road(railings[1] + 22, 6.5),
      title: 'Forester’s logbook',
      text: 'We buried the red pines in trenches and I counted every trunk. This morning there is one more standing than I left. '
        + 'It does not move while I look at it. I am writing this without looking down.',
    },
    {
      at: [206, 238],
      title: 'Forester’s list, last page',
      text: 'A column of trunks, all crossed out. The last entry has a height of 1.90 metres and today’s date.',
    },
  ],
  signs: [
    { lines: ['ЧАЕС', '2 КМ'], at: road(railings[0] - 16, -8.5), y: 2.2, width: 3.4, height: 1.8, turn: Math.PI + 0.6, board: true },
    { lines: ['РАДІАЦІЯ', 'В’ЇЗД ЗАБОРОНЕНО'], at: road(railings[1] + 34, 9), y: 1.9, width: 3.2, height: 1.4, turn: Math.PI + 0.75, board: true },
  ],
};
