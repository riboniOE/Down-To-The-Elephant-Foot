import type { LevelSource } from './city';
import type { Spot } from './shapes';

/**
 * From the roof of Reactor Five to the gate of Block Four, on the real roads. Buildings, roads, rails and water come from
 * OpenStreetMap (walk-map.json, made by tools/import-land.py). The walk is about 1.7 km long.
 *
 * A place is [x, z]: metres east and south of a point 770 m east and 430 m south of reactor four.
 */
/** Where the bridge crosses the channel. */
const BRIDGE: Spot[] = [[1.4, -77], [12.6, -77], [12.6, -1], [1.4, -1]];
const ROOF = 34.6;
/** The unfinished cooling tower that carries the painting, from the map. It is 1.4 km away from the roof. */
export const TOWER: Spot = [797, 1548];

export const WALK: LevelSource = {
  name: 'The Walk to Block Four',
  south: 'walk',
  passage: true,
  start: { at: [556, 481], yaw: 1.05, y: 35.2 },
  reactor: [-770, -430],
  dome: true,
  haze: 0x6a5c40,
  wire: true,
  perimeter: [
    [566, 520], [480, 520], [478, 250], [494, 176], [494, 142], [400, 40], [320, 26], [120, 26], [30, 25], [-8, 22], [-4, 2], [1.8, -4], [1.8, -74], [-14, -84], [-14, -122], [118, -122], [129, -140], [129, -500], [126, -543.4], [-48, -543.4], [-56, -528], [-112, -520], [-146, -520],
    [-146, -548], [-60, -553.6], [160, -553.6], [160, -300], [160, -140], [150, -108], [122, -92], [30, -90], [12.2, -74], [12.2, -4], [24, 0], [300, -1], [440, -6], [474, 10], [532, 110], [534, 240], [546, 264], [566, 300],
  ],
  regions: [{ x0: 465, z0: 100, x1: 570, z1: 525 }, { x0: -20, z0: -130, x1: 480, z1: 140 }, { x0: -150, z0: -560, x1: 165, z1: -130 }],
  fences: [], plazas: [], sludge: [],
  slabs: [BRIDGE],
  tall: { 154: 34, 157: 34 },
  tour: [[505, 250], [440, 14], [240, 9], [16, 13], [60, -105], [145, -260], [143, -546]],
  lifts: [{ id: 'hoist', at: [530, 481], stops: [0, ROOF], ready: true, power: '', up: 'Ride up', down: 'Ride down' }],
  platforms: [{ outline: [[527, 470], [566, 470], [566, 492], [527, 492]], y: ROOF, rails: [0, 1, 2, 3], roof: true }],
  stage: () => 2,
  arrive: [-134, -533],
  devices: [],
  radiation: [{ at: [143, -420], radius: 40, rate: 1.6 }],
  artefact: [-134, -533],
  carried: { power: 1.6, dose: 0.08 }, ringer: 'carried',
  anomalies: [[90, 14], [30, -549]],
  traps: { shock: [[138, -450]], flame: [[140, -200]], spring: [[150, -330]] },
  stations: [{ id: 'rivers', at: [104, -110] }],
  station: { corner: [-138, -526], along: [-124, -526] },
  monsters: [[60, -112], [148, -300], [140, -400], [90, -549], [-90, -534]],
  /** Taras, on guard outside Reactor Five. */
  friend: { kind: 'taras', at: [508, 212], yaw: Math.PI, reach: 24 },
  ambush: [],
  khorts: [[146, -230], [150, -236], [142, -238], [20, -550], [14, -546]],
  carries: ['gvozd', 'kuvalda', 'groza'],
  beasts: { nav: [[150, -350], [144, -356], [152, -360]], anchutka: [[60, -549], [66, -546], [72, -551]] },
  arms: { scrap: [[380, 14]], charge: [[134, -480]] },
  medkits: [[490, 300], [20, -100], [134, -380]],
  ammo: [[520, 440], [300, 14], [100, -100], [152, -500]],
  iodine: [[40, 16], [134, -260]],
  power: [[505, 200], [152, -180]],
  cars: [[340, 12], [146, -160]],
  vehicles: [{ kind: 'truck', at: [180, 6], turn: 1.5 }, { kind: 'bus', at: [140, -350], turn: 0.1 }, { kind: 'truck', at: [486, 420], turn: 0.3 }],
  barrels: [[500, 330], [-70, -536], [420, 8]],
  notes: [],
  signs: [{ lines: ['ЧАЕС', '← БЛОКИ 1–4'], at: [24, 21], y: 2, width: 3.4, height: 1.6, turn: Math.PI / 2, board: true }],
};
