import type { StationId } from '../sim/stations';
import type { SlipPlan } from '../sim/slip';
import { seeded } from '../random';
import { Ground, STREET, rolling, type Bank, type Box, type Heights } from './ground';
import { buildBridge, buildSpan, type Bridge } from './bridge';
import { buildBlockFour } from './blockFour';
import { buildBumperCars, buildColonnade, buildHall, buildHotel, buildPalace, buildShops, hangOn } from './landmarks';
import type { ActKind } from '../sim/act';
import type { Beast } from '../sim/beasts';
import type { FriendPlan } from '../sim/friends';
import type { Device, Lift } from '../sim/devices';
import type { WeaponId } from '../sim/weapons';
import type { Find, Track } from '../sim/trolley';
import type { Refill } from '../sim/loot';
import { footprint, floorOn, placeHouse, solidsOf, within, type House, type HousePlan } from './houses';
import { weather } from './roofs';
import { buildInside, type Inside, type InsidePlan } from './rooms';
import {
  block, circle, distanceTo, inside, longest, middle, nearestOn, pieces, project, square, strip, turning,
  type Deck, type Hollow, type Prism, type Slope, type Spot,
} from './shapes';

import type { AnomalyKind } from '../sim/anomalies';
import type { TaskPlan } from '../sim/tasks';
export type EntityKind =
  | 'monster' | 'anomaly' | 'medkit' | 'ammo' | 'iodine' | 'power' | 'note' | 'car' | 'lamp' | 'barrel'
  | Tree | StreetThing | YardThing | 'flagpole' | Vehicle | Wagon | 'leshy' | 'hag' | 'vodyanoy' | 'khort' | 'horn' | Beast | ArmKind;
/** Weapons that lie about, and what they shoot. */
export type ArmKind = Exclude<WeaponId, 'eagle' | 'gvozd'> | Refill;
/** What grows in the city after forty years without people. */
export type Tree = 'bare' | 'birch' | 'poplar' | 'pine' | 'bush' | 'dead' | 'snag';
/** `engine` is a fire engine, `wagon` a goods wagon that stands within reach. */
export type Vehicle = 'bus' | 'truck' | 'engine' | 'wagon' | 'transformer';
/** What stands on the railway. */
export type Wagon = 'boxcar' | 'tanker';
/** Small things that the map knows about. */
export type StreetThing = 'phone' | 'bench' | 'bin' | 'letterbox' | 'signal' | 'fallen' | 'warning';
/** What stands in the yards between the blocks of flats, and by the river. */
export type YardThing = 'swing' | 'slide' | 'rocket' | 'sandpit' | 'roundabout' | 'washing' | 'carpetbar' | 'slogan' | 'boat' | 'pram' | 'kiosk' | 'garage' | 'goal' | 'mast' | 'kvass' | 'junk' | 'luggage' | 'bike';
/** Anomalies that do something else than crush. */
export type Trap = Exclude<AnomalyKind, 'crush'>;
export interface Entity { kind: EntityKind; x: number; z: number; turn: number; size: number; /** Height of the floor it is on, in a building. */ y?: number; /** What kind of anomaly, if not a crushing one. */ trap?: Trap; /** For things to find: it is certain that they are there. */ sure?: boolean; /** The weapon in the boot of this car. */ gives?: 'gvozd' }
export interface Sign {
  lines: string[]; at: Spot; y: number; width: number; height: number; turn: number;
  board?: boolean; dark?: boolean;
  /** Tilt of old letters that are about to fall, in radians. */
  lean?: number;
  /** Colour of the letters, and whether they slope. */
  ink?: string; italic?: boolean;
  /** `y` counts from here, and not from the ground. */
  base?: number;
}
export interface RadiationZone { at: Spot; radius: number; rate: number }
/** The night of the accident, which comes back again and again. Whoever is in the light of the open reactor is burned. */
export interface NightPlan {
  /** Where the light comes from, and how high above the ground. */
  at: Spot; y: number;
  /** Seconds until the first siren, and afterwards the length of each day, siren and night. */
  first: number; day: number; siren: number; dark: number;
  /** Radiation per second in the light, and once the night no longer ends. */
  rate: number; held: number;
  /** The night is already here when the chapter begins, and goes on until the button is pressed. */
  stays?: boolean;
  /** The clock only starts at this checkpoint, with flashes of the night that last so many seconds. */
  waits?: number; flashes?: number[];
}

/** A place that somebody has something to say about. Those with a height want to be looked at for a moment, the others only passed. */
export interface Sight {
  /** Which words go with it. */
  id: string;
  at: Spot;
  /** Height above the ground of what is looked at, and how wide it is. */
  y?: number; wide?: number;
  /** From how far away it can be taken in. */
  reach: number;
  /** Only counts once the way down is known to be blocked. */
  late?: boolean;
  /** A remark in passing: left out if somebody is speaking just then. */
  aside?: boolean;
}

/**
 * How a chapter ends when its way down turns out to be blocked: a walk to a switch, which wakes the sirens of the whole
 * town, and then a run to a gate that is closing.
 */
export interface EscapePlan {
  /** The switch box of the gate, and where somebody stands who uses it. */
  box: { at: Spot; turn: number };
  /** The gate is a wide door in the front of this house: how far along the front, and how wide and high it is. */
  gate: { house: string; u: number; wide: number; high: number };
  /** Lamps along the way between the two. */
  lamps: Spot[];
  /** Places on the way that count as a checkpoint. The last one is the box. */
  camps: Spot[];
  /** Who stands along the way and does not care about the player any more. */
  onlookers: { kind: 'likho' | 'khort' | Beast; at: Spot }[];
  /** What lies there to pick up. */
  medkits: Spot[]; iodine: Spot[];
}

/** What tools/import-map.mjs writes. */
export interface MapData {
  source: string;
  buildings: { id: number; levels: number; kind: string; name?: string; p: number[][] }[];
  roads: { kind: string; width: number; p: number[][] }[];
  rails?: number[][][];
  paving: number[][][];
  details: { kind: string; levels?: number; p: number[][] }[];
  heights: Heights;
}

/** What the game adds to the map; see pripyat.ts. */
export interface LevelSource {
  name: string;
  /** `y` is for a start on a roof: metres above the ground. `power` is what the battery still holds, if it is not full. */
  start: { at: Spot; yaw: number; y?: number; power?: number; crater?: boolean };
  /** A stretch of the way with nothing to find: every door on it is open. */
  passage?: boolean;
  /** A stretch of road on which that night shows through, once. */
  slip?: SlipPlan;
  /** Outdoors: the chapter ends at this place, and there is no pump station. */
  arrive?: Spot;
  /** Things to use, and platforms that go up and down. */
  devices?: Device[];
  lifts?: Lift[];
  /** Floors high above the ground, with a railing along the sides that are listed (0 is the one between the first two corners). Heights count from the ground at the first lift. */
  platforms?: { outline: Spot[]; y: number; rails: number[]; /** Stands on a building that is drawn already. */ roof?: boolean }[];
  /** Places on a long way, in the order they are passed. The compass leads from one to the next, and each is a checkpoint. */
  tour?: Spot[];
  /** Seconds after the last thing was done before the way out opens by itself. */
  settling?: number;
  /** Door frames that are walled up. */
  frames?: Spot[];
  /** Who comes, and from where, once so many posts have been switched. `up` is how high above the floor. */
  flocks?: { after: number; kind: Beast; at: Spot[]; up: number }[];
  /** Flat bridges over water, at the height of their banks. */
  slabs?: Spot[][];
  /** Masts and other round things that somebody else draws, which stop a body at any height. */
  pillars?: { at: Spot; r: number }[];
  /** Buildings that are higher than the map says, by their number. */
  tall?: Record<number, number>;
  /** Likhos that stand still and let the player pass. */
  still?: Spot[];
  /** Rails with a trolley on them. */
  track?: Track;
  /** Places beside the way that only those who walk find as they were. */
  finds?: Find[];
  /** What render/south.ts puts there. */
  south?: 'pipe' | 'duga' | 'five' | 'walk';
  perimeter: Spot[];
  /** Barbed wire in place of concrete panels, everywhere or only in this area. */
  wire?: boolean | Spot[];
  /** The parts of a level that is much longer than wide, the most important first. Each one has woods and a plan of its own. */
  regions?: Box[];
  /** Where the houses begin, for a chapter that starts outside the town. Until then the compass sleeps. */
  town?: Spot[];
  /** The stone letters at the road into the town. */
  stele?: { at: Spot; turn: number };
  /** Bars across the road, low enough to duck under. */
  barriers?: [Spot, Spot][];
  /** Things to stop and look at. */
  sights?: Sight[];
  /** Dogs that only watch, and keep their distance. */
  watchers?: Spot[];
  /** The shaft under the manhole is full of concrete, and this is the way out instead. */
  escape?: EscapePlan;
  /** Reactor four, seen on the horizon. */
  reactor: Spot;
  /** It lies under the great arch of 2016, in its true size. Without it the horizon shows the old ruin, larger than life. */
  dome?: boolean;
  /** Colour of the haze. */
  haze?: number;
  /** The plant stands here, not on the horizon. */
  plant?: boolean;
  night?: NightPlan;
  /** The chapter takes place indoors, on this plan. */
  inside?: InsidePlan;
  /** Rules of its own, from sim/act.ts. */
  act?: ActKind;
  /** Things to do one after another, in place of an artefact and a door. */
  tasks?: TaskPlan;
  /** How far the plan is turned against the real north, in radians, so that the compass still tells the truth. */
  turned?: number;
  /** In place of an artefact there is a button to press. */
  button?: boolean;
  /** Places on the way to the artefact, one for each checkpoint before it. Without them the compass points straight there. */
  way?: Spot[];
  /** How many checkpoints lie behind someone at this place. Taking the artefact is always the last one. */
  stage: (x: number, z: number) => number;
  fences: Spot[][];
  plazas: Spot[][];
  /** Which of them are laid with asphalt; `turn` is the direction of the joints. */
  asphalt?: { outline: Spot[]; turn: number }[];
  palace?: { left: Spot; right: Spot; /** The sports hall behind, starting with its glass wall. */ gym: Spot[] };
  /** The restaurant wall of the shopping centre, with its stair tower on the right. */
  shops?: [Spot, Spot];
  /** Buildings that can be walked into. */
  houses?: HousePlan[];
  /** Listening posts outdoors, after those in the buildings. */
  beacons?: { at: Spot; name: string; /** Metres above the ground, for one on a platform. */ up?: number }[];
  /** The posts can be switched on in any order, so the compass shows all of them, by number. */
  anyOrder?: boolean;
  /** Places on the way that count as a checkpoint, when there are listening posts. */
  camps?: Spot[];
  /** Water that the map does not outline, deep enough to wade in. */
  pools?: Spot[][];
  /** Rows of seats that rise from the first line to the second. */
  stands?: { front: [Spot, Spot]; back: [Spot, Spot]; rise: number }[];
  /** End walls without windows, by the name of the building, from left to right. */
  blank?: Record<string, [Spot, Spot][]>;
  sludge: Spot[][];
  radiation: RadiationZone[];
  wheel?: { at: Spot; turn: number };
  /** A manhole that the artefact opens. The chapter ends down there, and nobody gets into the pump station. */
  drain?: Spot;
  /** The chapter begins with the hero climbing out of the manhole behind the start. */
  climbs?: boolean;
  artefact: Spot;
  /** The Deadringer makes creatures louder and shows them on the compass, and their blows harder. It lies here, or was brought along. */
  ringer?: 'here' | 'carried';
  /** An Omni-Charge in a lead box, brought along from an earlier chapter: what it gives and costs per second. */
  carried?: { power: number; dose: number };
  anomalies: Spot[];
  /** Radio stations that broadcast without a transmitter. */
  stations?: { id: StationId; at: Spot }[];
  /** Electric ones, jets of fire and springboards. They need a high ceiling, or none, if they throw. */
  traps?: Partial<Record<Trap, Spot[]>>;
  /** Two corners of the wall that holds the pump station door. */
  station: { corner: Spot; along: Spot };
  /** The mouth of a railway tunnel behind the start: the middle of its face, and how wide and high the hole is. */
  portal?: { at: Spot; turn: number; wide: number; high: number };
  /** A wall of green cloud on the horizon, between these two places. */
  cloud?: [Spot, Spot];
  /** The night hag that gets up, looks, and lies down again. */
  knows?: Spot;
  /** Between these two metres east, a second pair of steps answers those of the hero. */
  echo?: [from: number, to: number];
  monsters: Spot[];
  ambush: Spot[];
  /** Wild dogs. Those that stand near each other hunt as a pack. */
  khorts?: Spot[];
  khortAmbush?: Spot[];
  /** Creatures that look like dead trees, and those that join the ambush. */
  leshies?: Spot[];
  leshyAmbush?: Spot[];
  /** Creatures that only wake in the returning night, and those that join the ambush. */
  hags?: Spot[];
  hagAmbush?: Spot[];
  /** Blind creatures in the flooded corridors, which go after any loud noise. */
  vodyanoys?: Spot[];
  /** One of the six who came in with Vera. Each of them stands in one chapter only. */
  friend?: FriendPlan;
  /** Birds, spitters, imps and the armoured giant; see sim/beasts.ts. The second list joins the ambush. */
  beasts?: Partial<Record<Beast, Spot[]>>;
  beastAmbush?: Partial<Record<Beast, Spot[]>>;
  /** Offices and workshops, where people had lockers. */
  lockers?: boolean;
  /** So many of the first power cells are certainly where the list says. */
  sure?: number;
  /** Weapons and ammunition to find, besides nails. */
  arms?: Partial<Record<ArmKind, Spot[]>>;
  /** Weapons the player brings along from earlier chapters. */
  carries?: WeaponId[];
  /** What is certainly in the boot of the first car in the list. */
  firstCar?: Entity['gives'];
  bank?: Bank;
  bridge?: Bridge;
  ridges?: Spot[][];
  /** Where the forest is dead. */
  deadwood?: Spot[];
  /** Where no trees grow at all. */
  cleared?: Spot[][];
  /** How much taller the trees are than in the first years without people. */
  growth?: number;
  /** Concrete slabs to take cover behind. */
  screens?: [Spot, Spot][];
  vehicles?: { kind: Vehicle; at: Spot; turn: number }[];
  /** The heating main: where it runs, and how high above the ground at each place. */
  pipe?: { at: Spot; y: number }[];
  medkits: Spot[];
  ammo: Spot[];
  /** Things in yards that have a place of their own; `turn` in radians. */
  yard?: { kind: YardThing; at: Spot; turn: number }[];
  iodine: Spot[];
  power: Spot[];
  cars: Spot[];
  barrels: Spot[];
  notes: { at: Spot; title: string; text: string; /** Metres above the ground at the lift, for one on a platform. */ up?: number }[];
  signs: Sign[];
  /** Places for old poplars and flagpoles on the square. */
  poplars?: Spot[];
  flagpoles?: Spot[];
}

export interface Level {
  source: LevelSource;
  houses?: House[];
  /** Listening posts to switch on, in the order of the way. */
  beacons: { x: number; z: number; y: number; name: string }[];
  radiation: (RadiationZone & { y?: number })[];
  /** What the notes say, in the order of the entities. */
  notes: { title: string; text: string }[];
  /** All letters and boards, those on the houses too. */
  signs: Sign[];
  ground: Ground;
  /** The start, with the height of the ground there. */
  start: { at: Spot; yaw: number; y: number; power?: number; floor: (x: number, z: number) => number };
  prisms: Prism[];
  slopes: Slope[];
  /** Pipes on high supports. */
  trestles: { line: Spot[]; supports: Spot[] }[];
  hollows: Hollow[];
  decks: Deck[];
  roads: { width: number; p: Spot[] }[];
  rails: Spot[][];
  paving: Spot[][];
  /** Lawns with a stone edge. */
  beds: Spot[][];
  /** Zebra crossings; `turn` is the direction of the street. */
  crossings: { x: number; z: number; turn: number; width: number }[];
  /** The coats of arms on the two tall blocks. */
  crests: { x: number; y: number; z: number; turn: number }[];
  mosaics: { x: number; y: number; z: number; turn: number }[];
  entities: Entity[];
  /** Young trees on the roofs, which only have to be drawn. */
  sprouts?: Entity[];
  /** Large things far from the player, straight from the map. */
  marks: { kind: string; at: Spot }[];
  door: Prism & { x: number; z: number; turn: number };
  exit: { x: number; z: number };
  /** Doors of a list of tasks, in its order. */
  bars?: Prism[];
  /** The gate at the end of an escape, shut. (nx, nz) points into the building. */
  gate?: Prism & { x: number; z: number; nx: number; nz: number; turn: number; wide: number; high: number; sill: number };
  /** Round objects that block the way. */
  posts: { x: number; z: number; r: number }[];
  sights: Sight[];
  bounds: { x0: number; z0: number; x1: number; z1: number };
  /** The rooms, if the level is indoors. */
  inside?: Inside;
}

/** The swing carousel of the park, on its wooden platform. */
export const CAROUSEL = { x: -105.2, z: -169 };
/** The swing boats beside it. */
export const SWINGS = { x: -105, z: -153 };
/** Where the helicopter tries to land, on the central square beside the hotel. */
export const LANDING = { x: 38, z: 20 };

const WHEEL = /Circular Overview|Chamomile/;
const PUBLIC = /Palace|Polissia|Cinema|Shopping|Rainbow|Café|Cafe|Post|General Customer|Store/;
const OFFICES = /Administration|Dormitory|Hostel|Vocational|Torch|Yubileyny|Internal Affairs|Clinic/;

/** On a street, a path or a square. Near the player the ground knows the answer; farther out it takes a search. */
const isHard = (level: Level, x: number, z: number): boolean => level.ground.covers(x, z)
  ? Math.min(level.ground.distance('street', x, z), level.ground.distance('hard', x, z)) < 0.3
  : level.paving.some((p) => inside(p, x, z))
  || level.roads.some((r) => r.p.some((a, i) => {
    if (i === 0) return false;
    const [nx, nz] = nearestOn(r.p[i - 1], a, x, z);
    return Math.hypot(nx - x, nz - z) < r.width / 2 + 0.3;
  }));

export function buildCity(map: MapData, source: LevelSource): Level {
  if (source.inside) return buildInside(source, source.inside);
  const prisms: Prism[] = [], decks: Deck[] = [], posts: Level['posts'] = [], crests: Level['crests'] = [], mosaics: Level['mosaics'] = [];
  const slopes: Slope[] = [], trestles: Level['trestles'] = [];
  const rnd = seeded(7);
  const { corner, along } = source.station;
  const xs = source.perimeter.map((p) => p[0]), zs = source.perimeter.map((p) => p[1]);
  const bounds = { x0: Math.min(...xs) - 4, z0: Math.min(...zs) - 4, x1: Math.max(...xs) + 4, z1: Math.max(...zs) + 4 };
  const roads = map.roads.map((r) => ({ width: r.width, p: r.p as Spot[] }));
  const paving = [...map.paving as Spot[][], ...source.plazas];
  const details = (kind: string) => map.details.filter((d) => d.kind === kind).map((d) => d.p as Spot[]);
  const beds = details('bed');
  // The station is built by hand below, because its door has to open.
  const stationAt: Spot = [corner[0] * 0.6 + along[0] * 0.4 - 2, corner[1] * 0.6 + along[1] * 0.4 + 1.4];
  const taken = new Set([...(source.houses ?? []).flatMap((h) => h.instead), ...source.stands ? map.buildings.filter((b) => b.kind === 'grandstand' || source.stands!.some((s) => distanceTo([...s.front, s.back[1], s.back[0]], ...middle(b.p as Spot[])) < 4)).map((b) => b.id) : []]);
  const buildings = map.buildings.filter((b) => !taken.has(b.id) && !WHEEL.test(b.name ?? '') && !inside(b.p as Spot[], ...stationAt));
  const long = Math.hypot(along[0] - corner[0], along[1] - corner[1]);
  const front: Spot = [(corner[0] + along[0]) / 2, (corner[1] + along[1]) / 2];
  const busy: Spot[] = [source.start.at, source.artefact, front, ...source.drain ? [source.drain] : [], ...source.anomalies, ...trapsOf(source).map(([, at]) => at), ...source.monsters,
    ...source.friend ? [source.friend.at] : [], ...source.ambush, ...source.medkits, ...source.ammo, ...source.iodine, ...source.power, ...source.cars, ...source.barrels,
    ...source.stele ? [source.stele.at, ...[-5, 5].map((d): Spot => [source.stele!.at[0] + Math.cos(source.stele!.turn) * d, source.stele!.at[1] - Math.sin(source.stele!.turn) * d])] : [],
    ...source.watchers ?? [], ...source.escape ? [source.escape.box.at, ...source.escape.medkits, ...source.escape.iodine, ...source.escape.onlookers.map((o) => o.at)] : [],
    ...source.notes.map((n) => n.at), ...source.khorts ?? [], ...source.khortAmbush ?? [], ...source.leshies ?? [], ...source.leshyAmbush ?? [], ...source.hags ?? [], ...source.hagAmbush ?? [], ...extras(source).map(([, at]) => at), ...Object.values(source.beastAmbush ?? {}).flat(), ...(source.vehicles ?? []).map((v) => v.at)];
  const rails = (map.rails ?? []) as Spot[][];
  const ring = Array.from({ length: source.south ? 0 : 8 }, (_, i): Spot => {
    const a = (i / 8) * Math.PI * 2;
    return [source.artefact[0] + Math.cos(a) * 3.2, source.artefact[1] + Math.sin(a) * 3.2];
  });

  const ground = new Ground({
    // Railway lines lie on a level bed, like a path.
    heights: map.heights, bounds, roads: [...roads, ...rails.map((p) => ({ width: 4, p }))], paving, beds,
    buildings: buildings.filter((b) => b.kind !== 'roof' && b.name !== 'Colonnade').map((b) => b.p as Spot[]),
    ditches: details('ditch'), basins: [...details('basin'), ...source.pools ?? [], ...source.south ? details('channel').slice(1) : []], channel: details('channel')[0], sludge: source.sludge,
    bowls: [...source.anomalies, ...trapsOf(source).map(([, at]) => at), ...ring],
    craters: source.start.crater ? [source.start.at] : [],
    pads: [{ at: front, r: 9 }, ...source.drain ? [{ at: source.drain, r: 4 }] : [], ...source.wheel ? [{ at: source.wheel.at, r: 8 }, { at: [CAROUSEL.x, CAROUSEL.z] as Spot, r: 8 }] : [], { at: source.start.at, r: 3 }, ...source.stele ? [{ at: source.stele.at, r: 6 }] : []],
    bank: source.bank, ridges: source.ridges, houses: source.houses?.map((h) => ({ outline: footprint(placeHouse(h, 0)), raise: h.raise ?? 0.2 })),
    // Far from the fence nobody sees the small bumps.
    edge: source.houses || source.regions || source.south ? source.perimeter : undefined, regions: source.regions,
    keep: busy,
  });
  /** The ground a building stands on: a little above the middle, so that slopes show some foundation. */
  const baseOf = (outline: Spot[]) => { const { low, high } = ground.range(outline); return low + (high - low) * 0.75; };
  const DEEP = -2.5;
  const houses = (source.houses ?? []).map((plan, i) => placeHouse(plan, ground.floors[i]));
  for (const h of houses) prisms.push(...solidsOf(h));

  for (const b of buildings) {
    const p = b.p as Spot[], name = b.name ?? '';
    const wide = p.map((o) => o[0]), deep = p.map((o) => o[1]);
    const size = Math.min(Math.max(...wide) - Math.min(...wide), Math.max(...deep) - Math.min(...deep));
    // Public buildings were faced with white stone.
    const white = PUBLIC.test(name) || OFFICES.test(name) ? 0.24 : 0;
    const grey = 0.82 + white + rnd() * 0.3, warm = (rnd() - 0.5) * 0.12;
    const tint: Prism['tint'] = [grey + warm, grey, grey - warm];
    const base = baseOf(p), [mx, mz] = middle(p);
    if (b.kind === 'shelter' || b.kind === 'block3' || b.kind === 'hall') continue;
    if (source.plant) {
      if (size < 3) continue;
      const big = Math.abs(turning(p)) > 1400, tall = b.kind === 'block' ? b.levels * 4 : b.kind === 'pump' ? 8.5 : b.levels > 1 ? b.levels * 3.6 : big ? 8 : 3.8;
      prisms.push(block(p, DEEP, tall, b.kind === 'pump' ? 'slots' : b.kind === 'block' ? 'ribs' : Math.abs(turning(p)) > 600 ? 'cast' : 'brick', tint, base));
      continue;
    }
    if (b.kind === 'busstop') { buildBusStop(p, base, prisms); continue; }
    if (name === 'Colonnade') { buildColonnade(p, base, prisms); continue; }
    if (b.kind === 'roof') {
      // Awnings of a few metres read as rubble, so they are left out.
      if (size < 8) continue;
      if (b.kind === 'roof' && Math.hypot(mx + 127, mz + 116) < 8) { buildBumperCars(p, base, prisms, decks); continue; }
      prisms.push(block(p, 4.2, 4.9, 'concrete', tint, base));
      const step = Math.max(1, Math.round(p.length / 12));
      for (let i = 0; i < p.length; i += step) {
        // Columns stand a little inside the edge of the roof.
        const d = Math.hypot(mx - p[i][0], mz - p[i][1]) || 1;
        const at: Spot = [p[i][0] + ((mx - p[i][0]) / d) * 0.7, p[i][1] + ((mz - p[i][1]) / d) * 0.7];
        prisms.push(block(square(...at, 0.55), DEEP, 4.2, 'concrete', tint, base));
      }
      continue;
    }
    if (b.kind === 'kiosk') {
      prisms.push(block(p, DEEP, 2.5, 'metal', [0.7, 0.95, 1], base), block(p, 2.5, 2.75, 'roof', tint, base));
      continue;
    }
    if (name === 'Shopping center' && source.shops) { buildShops(p, source.shops, base, prisms); continue; }
    const ends = Object.entries(source.blank ?? {}).find(([n]) => name.startsWith(n))?.[1];
    if (ends && name !== 'Polissya') {
      buildHall(p, ends, b.levels === 3 ? 14.2 : 18.4, base, prisms);
      if (name.startsWith('Post')) mosaics.push(hangOn(ends[0], base + 7.4));
      continue;
    }
    if (name === 'Polissya') { buildHotel(p, ends ?? [], base, prisms); continue; }
    const flats = b.levels >= 4 && !OFFICES.test(name) && b.kind !== 'school' && b.kind !== 'college';
    const height = source.tall?.[b.id] ?? (b.levels >= 4 ? b.levels * 3 : b.levels * 4 + 0.6);
    const side = PUBLIC.test(name) ? 'glass' : flats ? 'panel' : b.levels >= 3 || source.barriers?.some(([a]) => distanceTo(p, ...a) < 5) ? 'office' : 'brick';
    prisms.push({ ...block(p, DEEP, height, side, tint, base), floors: flats ? b.levels : undefined });
    if (name === 'White House') prisms.push(block(p, height - 2.9, height + 0.7, 'brick', [1.15, 0.62, 0.5], base + 0.01));
    if (name.includes('гербом')) {
      // The arms stand at the edge of the roof, on the long side that faces the square.
      const [a, c] = longest(p);
      let x = (a[0] + c[0]) / 2, z = (a[1] + c[1]) / 2;
      if (Math.hypot(x, z) > Math.hypot(mx, mz)) { x = 2 * mx - x; z = 2 * mz - z; }
      crests.push({ x: x + (mx - x) * 0.06, y: base + height + 4.6, z: z + (mz - z) * 0.06, turn: Math.atan2(x - mx, z - mz) });
    }
  }
  // Stair and lift houses on the roofs, and wings that are taller than the rest.
  for (const d of map.details) {
    if (d.kind !== 'part') continue;
    const [x, z] = middle(d.p as Spot[]);
    const under = [...prisms].reverse().find((b) => !b.house && b.y0 < b.base && b.side !== 'brick' && inside(b.outline, x, z));
    if (!under) continue;
    const up = under.floors ? 2.6 : (d.levels ?? 1) * (under.side === 'office' ? 3 : under.side === 'dark' ? 4 : 3.4);
    const y1 = under.floors ? under.y1 - under.base + up : up;
    if (under.base + y1 > under.y1 + 0.5 && y1 < 60) {
      prisms.push(block(d.p as Spot[], under.y1 - under.base, y1, under.floors ? 'concrete' : under.side === 'dark' ? 'gable' : under.side, under.tint, under.base));
    }
  }
  if (source.plant) buildBlockFour(ground.at(-60, 0), prisms, slopes);
  for (const p of details('tank')) {
    const [x, z] = middle(p), r = Math.hypot(p[0][0] - x, p[0][1] - z);
    prisms.push(block(circle(x, z, r, 14), DEEP, r > 10 ? 11 : r > 5 ? 8 : 4.5, 'metal', [0.95, 0.95, 0.92], ground.at(x, z)));
  }
  for (const line of details('pipe')) {
    // The mains to the pumps lie under the ground, and most of the far ones are out of sight.
    if (line.some(([x, z]) => (houses.length || source.south ? distanceTo(source.perimeter, x, z) > 60 : z > 262 || Math.hypot(x, z) > 380))) continue;
    // Pipes that ran through a building that is hollow now are left out.
    if (houses.some((h) => pieces(line, 3).some(([a]) => within(h, ...h.local(...a), 1.5)))) continue;
    const supports = pieces(line, 11).map(([a]) => a).filter(([x, z]) => ground.distance('street', x, z) > 0.5 && !prisms.some((b) => distanceTo(b.outline, x, z) < 0.6));
    trestles.push({ line, supports });
    posts.push(...supports.map(([x, z]) => ({ x, z, r: 0.3 })));
  }
  for (const [a, b] of source.screens ?? []) {
    for (const [p, q] of pieces([a, b], 3)) prisms.push(block(strip(p, q, 0.55), -1, 4 + rnd() * 0.3, 'gable', [1.25, 1.25, 1.2], ground.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)));
  }
  if (source.palace) buildPalace(source.palace, ground, prisms, decks, houses.find((h) => h.plan.name === 'Palace of Culture')?.base);
  const mall = houses.find((h) => h.plan.name === 'Supermarket');
  if (mall && source.shops) buildShops(map.buildings.find((b) => b.name === 'Shopping center')!.p as Spot[], source.shops, mall.base, prisms, true);
  const post = houses.find((h) => h.plan.name === 'Post office'), postEnds = source.blank?.Post;
  if (post && postEnds) {
    // Its rooms are on the ground floor. The two floors above them stay shut.
    buildHall(map.buildings.find((b) => b.name?.startsWith('Post'))!.p as Spot[], postEnds, 14.2, post.base, prisms, post.plan.storey);
    mosaics.push(hangOn(postEnds[0], post.base + 7.4));
  }
  for (const s of source.stands ?? []) buildStand(s, ground, prisms, decks);
  if (source.portal) {
    const { at: [x, z], turn, wide, high } = source.portal, cos = Math.cos(turn), sin = Math.sin(turn), base = ground.at(x + cos * 4, z - sin * 4);
    /** `out` metres to the front, and `side` metres across. */
    const box = (o0: number, o1: number, s0: number, s1: number): Spot[] => ([[o0, s0], [o1, s0], [o1, s1], [o0, s1]] as Spot[]).map(([o, s]) => [x + cos * o + sin * s, z - sin * o + cos * s]);
    const half = wide / 2, grey: Prism['tint'] = [1.25, 1.25, 1.2];
    for (const s of [-1, 1]) prisms.push(block(box(-9, 0, s * half, s * (half + 2.2)), -2, high + 1.4, 'gable', grey, base), block(box(-9, -0.8, s * (half + 2.2), s * (half + 12)), -2, high - 1.6, 'concrete', grey, base));
    prisms.push(block(box(-9, 0, -half, half), high, high + 1.4, 'gable', grey, base), block(box(-10, -6, -half, half), -2, high, 'concrete', [0.03, 0.03, 0.03], base));
  }
  if (source.bridge) buildBridge(source.bridge, ground, prisms, decks);
  const span = source.bridge && buildSpan(source.bridge);
  const slabs = (source.slabs ?? []).map((outline) => ({ outline, y: Math.max(...outline.map((p) => ground.at(...p))) + 0.04 }));
  for (const s of slabs) decks.push({ ...s, side: 'roof', road: true });
  /** The height that a fence stands on. */
  const standing = (x: number, z: number) => slabs.find((s) => inside(s.outline, x, z))?.y ?? ground.at(x, z);

  const inPlay = (x: number, z: number, more: number) => distanceTo(source.perimeter, x, z) <= more;
  const clearOf = (x: number, z: number, r: number) => busy.every((b) => Math.hypot(b[0] - x, b[1] - z) > r);
  /** Fences follow the ground in panels, and the frost has moved each of them a little. */
  const fence = (line: Spot[], height: number, side: 'fence' | 'gable') => {
    for (const [a, b] of pieces(line, side === 'fence' ? 3 : 4)) {
      // The bridge has its own railings.
      if (span && inside(span, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
      const base = ground.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      prisms.push(block(strip(a, b, side === 'fence' ? 0.16 : 0.28), -1, height + (rnd() - 0.5) * 0.16, side, [1, 1, 1], base));
    }
  };
  const around = [...source.perimeter, source.perimeter[0]], { wire } = source;
  if (wire) {
    for (const [a, b] of pieces(around, 3.2)) {
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      if (wire !== true && !inside(wire, x, z)) fence([a, b], 2.9, 'gable');
      else if (!span || !inside(span, x, z)) prisms.push({ ...block(strip(a, b, 0.08), 0, 2.2, 'metal', [0.6, 0.5, 0.42], standing(x, z)), open: true });
    }
  } else fence(around, 2.9, 'gable');
  for (const line of source.fences) fence(line, 2.6, 'fence');

  const palaceFront = source.palace && strip(source.palace.left, source.palace.right, 20);
  for (const line of details('wall')) {
    for (const [a, b] of pieces(line, 4)) {
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      if (!inPlay(x, z, 40) || (palaceFront && distanceTo(palaceFront, x, z) < 1) || rnd() < 0.12) continue;
      prisms.push({ ...block(strip(a, b, 0.35), -1, 0.95, 'concrete', [1, 1, 1], ground.at(x, z)), hop: true });
    }
  }
  // Railings have lost whole lengths, always a few panels at a time.
  for (const line of details('railing')) {
    let gone = 0;
    for (const [a, b] of pieces(line, 2.4)) {
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      if (gone > 0) { gone--; continue; }
      if (rnd() < 0.2) { gone = 2 + Math.floor(rnd() * 3); continue; }
      const street = ground.distance('street', x, z), path = ground.distance('hard', x, z);
      if (street < 1 || path < 0.6 || !inPlay(x, z, 25) || !clearOf(x, z, 5) || Math.hypot(x + 127, z + 116) < 17) continue;
      if (prisms.some((s) => s.y0 < s.base && Math.abs(s.outline[0][0] - x) < 130 && Math.abs(s.outline[0][1] - z) < 130 && distanceTo(s.outline, x, z) < 1)) continue;
      prisms.push({ ...block(strip(a, b, 0.08), 0, 1.15, 'metal', [0.5, 0.62, 0.6], ground.at(x, z)), open: true, hop: true });
    }
  }
  // Display stands and plinths along the avenue to the river.
  for (const p of details('stand')) {
    const [x, z] = middle(p);
    if (ground.distance('street', x, z) > 0.5) prisms.push({ ...block(square(x, z, 1.6), -1, 1.1, 'concrete', [1.1, 1.1, 1.05], ground.at(x, z)), hop: true });
  }

  // The pump station: solid, except for a stairwell behind the door.
  const u: Spot = [(along[0] - corner[0]) / long, (along[1] - corner[1]) / long];
  /** u metres along the front wall, v metres into the building. */
  const at = (du: number, dv: number): Spot => [corner[0] + u[0] * du - u[1] * dv, corner[1] + u[1] * du + u[0] * dv];
  const room = (u0: number, u1: number, v0: number, v1: number): Spot[] => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
  const c = long / 2, deep = 10.7, high = 5.2, level0 = ground.at(...front);
  if (!source.arrive) prisms.push(
    block(room(0, c - 2.1, 0, deep), -5, high, 'brick', [1, 1, 1], level0),
    block(room(c + 2.1, long, 0, deep), -5, high, 'brick', [1, 1, 1], level0),
    block(room(c - 2.1, c + 2.1, 7.4, deep), -5, high, 'concrete', [0.6, 0.6, 0.6], level0),
    block(room(c - 2.1, c + 2.1, 0, 7.4), 3.4, high, 'brick', [1, 1, 1], level0),
  );
  const hollows: Hollow[] = [];
  if (source.arrive) { /* The way simply ends. */ } else if (source.drain) prisms.push(block(room(c - 2.1, c + 2.1, 0.3, 7.4), -1, 3.4, 'metal', [0.6, 0.6, 0.6], level0));
  else for (let i = 0; i < 6; i++) hollows.push({ outline: room(c - 2.1, c + 2.1, 1.4 + i, i === 5 ? 7.4 : 2.4 + i), y: level0 - 0.5 * (i + 1) });
  const [dx, dz] = at(c, 0.5);
  const [ex, ez] = source.arrive ?? source.drain ?? at(c, 6.4);
  // The lid of a manhole is low enough to step on, so it is in nobody's way.
  const door = source.drain ? { ...block(circle(ex, ez, 1, 10), 0, 0.45, 'metal' as const, [1, 1, 1], ground.at(ex, ez)), x: ex, z: ez, turn: 0 } : {
    ...block(room(c - 2.1, c + 2.1, 0.3, 0.7), source.arrive ? -90 : 0, source.arrive ? -89 : 3.4, 'concrete' as const, [1, 1, 1], level0),
    x: dx, z: dz, turn: Math.atan2(-u[1], u[0]) + Math.PI,
  };

  posts.push(...(source.pillars ?? []).map(({ at: [x, z], r }) => ({ x, z, r })));
  // Platforms that a lift goes to.
  const [lift] = source.lifts ?? [];
  if (lift) for (const { outline, y, rails, roof } of source.platforms ?? []) {
    const base = ground.at(...lift.at), top = base + y;
    decks.push({ outline, y: top, side: roof ? 'roof' : 'plate', upper: true });
    // Counted from the ground, so that nobody down there walks round them.
    for (const i of rails) for (const [a, b] of pieces([outline[i], outline[(i + 1) % outline.length]], 2.4)) prisms.push({ ...block(strip(a, b, 0.08), y, y + 1.15, 'metal', [0.8, 0.75, 0.5], base), open: true });
  }

  // The platform of the swing ride.
  const deckY = ground.at(CAROUSEL.x, CAROUSEL.z);
  if (source.wheel) decks.push({ outline: circle(CAROUSEL.x, CAROUSEL.z, 7.2, 20), y: deckY + 0.3, side: 'planks' });

  // The gate that an escape leads to. It hangs just inside the front of the house, whose wall has a hole there.
  const way = source.escape?.gate, factory = way && houses.find((h) => h.plan.name === way.house);
  let gate: Level['gate'];
  if (way && factory) {
    const [x, z] = factory.place(way.u, 0.3), [fx, fz] = factory.place(way.u, 1.3), corner = (s: number, v: number) => factory.place(way.u + (s * way.wide) / 2, v);
    gate = { ...block([corner(-1, 0.2), corner(1, 0.2), corner(1, 0.45), corner(-1, 0.45)], 0, way.high, 'metal', [1, 1, 1], factory.base), unseen: true, x, z, nx: fx - x, nz: fz - z, turn: factory.turn, wide: way.wide, high: way.high, sill: factory.base };
  }

  const crossings: Level['crossings'] = [];
  for (const [[x, z]] of details('crossing')) {
    let best = 12, found: Level['crossings'][number] | null = null;
    for (const r of roads) {
      if (r.width < STREET) continue;
      for (let i = 1; i < r.p.length; i++) {
        const [a, b] = [r.p[i - 1], r.p[i]], [px, pz] = nearestOn(a, b, x, z), d = Math.hypot(px - x, pz - z) - r.width / 100;
        if (d < best) { best = d; found = { x: px, z: pz, turn: Math.atan2(b[0] - a[0], b[1] - a[1]), width: r.width }; }
      }
    }
    if (found) crossings.push(found);
  }

  const notes = source.notes.map(({ title, text }) => ({ title, text })), beacons: Level['beacons'] = [], radiation: Level['radiation'] = [...source.radiation];
  const level: Level = {
    source, houses, beacons, radiation, notes, ground,
    signs: [...source.signs, ...houses.flatMap((h) => (h.plan.signs ?? []).map((s): Sign => ({ ...s, at: h.place(...s.at), base: h.base, turn: h.turn + s.turn })))], prisms, slopes, trestles, hollows, decks, door, posts, roads, rails, paving, beds, crossings, crests, mosaics, bounds,
    start: { ...source.start, y: ground.at(...source.start.at), floor: (x, z) => ground.at(x, z) },
    exit: { x: ex, z: ez }, gate, sights: source.sights ?? [],
    entities: [],
    marks: map.details.filter((d) => d.kind === 'pylon').map((d) => ({ kind: d.kind, at: d.p[0] as Spot })),
  };
  placeEntities(level, rnd, ring);
  for (const h of houses) furnish(level, h);
  beacons.push(...(source.beacons ?? []).map(({ at: [x, z], name, up }) => ({ x, z, name, y: up !== undefined && lift ? ground.at(...lift.at) + up : Math.max(ground.at(x, z), ...decks.filter((d) => !d.upper && inside(d.outline, x, z)).map((d) => d.y)) })));
  placeWagons(level, rnd);
  // The playground of a kindergarten is there whether one can walk into the building or not.
  if (houses.length) placeYards(level, map.buildings.filter((b) => buildings.includes(b) || b.kind === 'kindergarten'), clearOf);
  placeStreet(level, rnd, details);
  // The loudspeaker that somebody has something to say about is the one nearest to that place.
  const horns = level.entities.filter((e) => e.kind === 'horn');
  if (horns.length) level.sights = level.sights.map((s) => {
    if (s.id !== 'horn') return s;
    const h = horns.reduce((a, b) => (Math.hypot(b.x - s.at[0], b.z - s.at[1]) < Math.hypot(a.x - s.at[0], a.z - s.at[1]) ? b : a));
    return { ...s, at: [h.x, h.z] };
  });
  placeTrees(level, rnd, details('treerow'), clearOf);
  if (source.growth) level.sprouts = weather(prisms, houses, source.perimeter);
  // Trunks outside the fence are only looked at.
  level.posts = posts.filter((p) => p.x > bounds.x0 - 2 && p.x < bounds.x1 + 2 && p.z > bounds.z0 - 2 && p.z < bounds.z1 + 2);
  return level;
}

/** Puts creatures, supplies and notes onto the floors of a building. */
function furnish(level: Level, h: House): void {
  for (const { kind, floor, at, title = '', text = '' } of h.plan.things ?? []) {
    const [x, z] = h.place(...at), y = floorOn(h, floor, ...at) ?? h.floors[floor].y;
    if (kind === 'beacon') { level.beacons.push({ x, z, y, name: title }); continue; }
    if (kind === 'note') level.notes.push({ title, text });
    level.entities.push({ kind: kind as EntityKind, x, z, y, turn: h.turn + at[0], size: 1 });
  }
  for (const { floor, at, radius, rate } of h.plan.rays ?? []) level.radiation.push({ at: h.place(...at), radius, rate, y: h.floors[floor].y });
}

/** Rows of seats on concrete steps, low enough to climb. */
function buildStand({ front, back, rise }: NonNullable<LevelSource['stands']>[number], ground: Ground, prisms: Prism[], decks: Deck[]): void {
  const STEPS = Math.ceil(rise / 0.45), mix = (a: Spot, b: Spot, k: number): Spot => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const base = Math.max(...[...front, ...back].map((p) => ground.at(...p)));
  for (let i = 0; i < STEPS; i++) {
    const k = i / STEPS, outline: Spot[] = [mix(front[0], back[0], k), mix(front[1], back[1], k), back[1], back[0]], y = base + (rise * (i + 1)) / STEPS;
    decks.push({ outline, y, side: 'concrete' });
    // Benches, with gaps to walk up through.
    const a = mix(front[0], back[0], k + 0.55 / STEPS), b = mix(front[1], back[1], k + 0.55 / STEPS);
    if (i % 2) for (const [p, q] of pieces([a, b], 9)) prisms.push({ ...block(strip(mix(p, q, 0.12), mix(p, q, 0.88), 0.35), 0, 0.42, 'planks', [0.8, 0.95, 1.1], y) });
  }
  for (const [p, q] of [...pieces([back[0], back[1]], 3), ...[0, 1].flatMap((i) => pieces([front[i], back[i]], 4))]) prisms.push(block(strip(p, q, 0.3), -1, rise + 1.2, 'concrete', [1.1, 1.1, 1.05], base));
}


/** A concrete shelter that is open towards the street. */
function buildBusStop(p: Spot[], base: number, prisms: Prism[]): void {
  prisms.push(block(p, 2.7, 3, 'concrete', [1.1, 1.1, 1.05], base));
  const [a, b] = longest(p);
  const [mx, mz] = middle(p), k = 0.12;
  const pull = ([x, z]: Spot): Spot => [x + (mx - x) * k, z + (mz - z) * k];
  prisms.push(block(strip(pull(a), pull(b), 0.25), -1, 2.7, 'concrete', [0.8, 1, 1.05], base));
}

const POST: Partial<Record<EntityKind, number>> = {
  bare: 0.35, dead: 0.26, snag: 0.26, birch: 0.22, poplar: 0.45, pine: 0.3, lamp: 0.2, barrel: 0.45, phone: 0.6, bin: 0.35, letterbox: 0.3, signal: 0.2, warning: 0.12, flagpole: 0.12,
  swing: 0.9, slide: 0.8, rocket: 0.9, roundabout: 1.1, washing: 0.15, carpetbar: 0.5, slogan: 0.4, boat: 1.3, pram: 0.4, kiosk: 1.6, garage: 1.9, mast: 0.45, kvass: 1.1, junk: 0.9, luggage: 0.4,
};

function add(level: Level, kind: EntityKind, [x, z]: Spot, size: number, turn: number): void {
  level.entities.push({ kind, x, z, turn, size });
  const r = POST[kind];
  if (r) level.posts.push({ x, z, r: r * size });
}

/** The anomalies that are listed by kind. */
export function trapsOf({ traps }: LevelSource): [Trap, Spot][] {
  return Object.entries(traps ?? {}).flatMap(([kind, list]) => list.map((at): [Trap, Spot] => [kind as Trap, at]));
}

/** The creatures and weapons that are listed by kind. */
export function extras({ beasts, arms }: LevelSource): [Beast | ArmKind, Spot][] {
  return Object.entries({ ...beasts, ...arms }).flatMap(([kind, list]) => list.map((at): [Beast | ArmKind, Spot] => [kind as Beast | ArmKind, at]));
}

function placeEntities(level: Level, rnd: () => number, ring: Spot[]): void {
  const { source, posts } = level;
  const put = (kind: EntityKind, list: Spot[]) => { for (const p of list) add(level, kind, p, 1, rnd() * 6.28); };
  put('monster', source.monsters);
  put('anomaly', source.anomalies);
  for (const [trap, [x, z]] of trapsOf(source)) level.entities.push({ kind: 'anomaly', trap, x, z, turn: rnd() * 6.28, size: 1 });
  put('anomaly', ring);
  put('medkit', source.medkits);
  put('ammo', source.ammo);
  put('iodine', source.iodine);
  source.power.forEach(([x, z], i) => level.entities.push({ kind: 'power', x, z, turn: rnd() * 6.28, size: 1, sure: i < (source.sure ?? 0) }));
  for (const { at: [x, z], up } of source.notes) level.entities.push({ kind: 'note', x, z, turn: rnd() * 6.28, size: 1, ...up !== undefined && { y: level.ground.at(...source.lifts![0].at) + up } });
  put('barrel', source.barrels);
  // The first car keeps its boot towards whoever comes up the road, whatever else changes on the map.
  source.cars.forEach((at, i) => { const turn = rnd() * 6.28; park(level, 'car', at, i === 0 && source.firstCar ? 4.98 : turn); });
  if (source.firstCar) level.entities.find((e) => e.kind === 'car')!.gives = source.firstCar;
  put('flagpole', source.flagpoles ?? []);
  put('leshy', source.leshies ?? []);
  put('hag', source.hags ?? []);
  put('khort', source.khorts ?? []);
  for (const kind of ['medkit', 'iodine'] as const) for (const [x, z] of source.escape?.[kind === 'medkit' ? 'medkits' : 'iodine'] ?? []) level.entities.push({ kind, x, z, turn: rnd() * 6.28, size: 1, sure: true });
  if (source.escape) { const [x, z] = source.escape.box.at; posts.push({ x, z, r: 0.45 }); }
  if (source.stele) { const { at: [x, z], turn } = source.stele; level.prisms.push({ ...block(strip([x - Math.cos(turn) * 4.6, z + Math.sin(turn) * 4.6], [x + Math.cos(turn) * 4.6, z - Math.sin(turn) * 4.6], 2.2), -0.5, 1.9, 'concrete', [1, 1, 1], level.ground.at(x, z)), unseen: true }); }
  for (const [kind, at] of extras(source)) add(level, kind, at, 1, 0);
  for (const { kind, at, turn } of source.vehicles ?? []) park(level, kind, at, turn);
  for (const [a, b] of (source.pipe ?? []).slice(1).map((p, i) => [source.pipe![i], p])) {
    if (Math.min(a.y, b.y) > 2) continue;
    for (const [p, q] of pieces([a.at, b.at], 6)) {
      const base = level.ground.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      level.prisms.push({ ...block(strip(p, q, 2.6), -0.5, 2.1, 'metal', [1, 1, 1], base), unseen: true });
    }
  }

  // The feet of the big wheel, and the carousel's centre.
  if (!source.wheel) return;
  const { at, turn } = source.wheel;
  for (const lx of [-6, 6]) for (const lz of [-2.5, 2.5]) {
    posts.push({ x: at[0] + Math.cos(turn) * lx + Math.sin(turn) * lz, z: at[1] - Math.sin(turn) * lx + Math.cos(turn) * lz, r: 0.5 });
  }
  posts.push({ ...CAROUSEL, r: 0.9 }, { ...SWINGS, r: 2 });
}

/** Playgrounds, washing lines and carpet bars on the yard side of the flats. */
function placeYards(level: Level, buildings: MapData['buildings'], clearOf: (x: number, z: number, r: number) => boolean): void {
  // With numbers of its own, so that nothing else in the city moves.
  const rnd = seeded(77), { ground, source } = level;
  const put = (kind: YardThing, at: Spot, turn: number, room: number) => {
    if (distanceTo(source.perimeter, ...at) > 12 || !clearOf(...at, 4) || crowded(level, at, room)) return false;
    if (Math.min(ground.distance('street', ...at), ground.distance('hard', ...at)) < room * 0.6) return false;
    add(level, kind, at, 1, turn);
    return true;
  };
  for (const { kind, at, turn } of source.yard ?? []) add(level, kind, at, 1, turn);
  const SETS: YardThing[][] = [['rocket', 'swing', 'sandpit', 'washing'], ['slide', 'roundabout', 'carpetbar', 'pram'], ['swing', 'sandpit', 'carpetbar', 'washing'], ['roundabout', 'slide', 'rocket', 'washing']];
  buildings.forEach((b, n) => {
    const nursery = b.kind.startsWith('kinder') || /kinder/i.test(b.name ?? '');
    if (!nursery && (b.levels < 5 || OFFICES.test(b.name ?? '') || PUBLIC.test(b.name ?? ''))) return;
    const p = b.p as Spot[], [mx, mz] = middle(p);
    if (distanceTo(source.perimeter, mx, mz) > 60) return;
    const [a, c] = longest(p), l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, dx = (c[0] - a[0]) / l, dz = (c[1] - a[1]) / l;
    // Entrances look south, and so do the yards.
    const side = -dz * 0.55 + dx * 0.83 > 0 ? 1 : -1, things = SETS[n % SETS.length], many = nursery ? 14 : Math.min(9, Math.round(l / 9));
    for (let i = 0, tries = 0; i < many && tries < many * 6; tries++) {
      const along = (rnd() - 0.5) * (l + (nursery ? 50 : 6)), out = (nursery ? rnd() < 0.5 ? -1 : 1 : side) * (10 + rnd() * 17);
      if (put(things[i % things.length], [mx + dx * along - dz * out, mz + dz * along + dx * out], Math.atan2(dx, dz) + (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.2, 1.8)) i++;
    }
    // The clean-up crews threw everything out of the windows.
    if (!nursery) for (let i = 0; i < Math.min(5, l / 16); i++) {
      const along = (rnd() - 0.5) * (l - 8), out = side * (Math.abs((mx - a[0]) * dz - (mz - a[1]) * dx) + 2.4 + rnd() * 2);
      put(rnd() < 0.72 ? 'junk' : 'bike', [mx + dx * along - dz * out, mz + dz * along + dx * out], rnd() * 6.28, 1.1);
    }
  });
}

/** Something wide and heavy that nobody can walk through. It stops shots as well. */
function park(level: Level, kind: Vehicle | 'car', [x, z]: Spot, turn: number): void {
  add(level, kind, [x, z], 1, turn);
  const { long, wide, high } = SIZE[kind], sin = Math.sin(turn), cos = Math.cos(turn);
  const base = Math.max(level.ground.at(x, z), ...level.decks.filter((d) => inside(d.outline, x, z)).map((d) => d.y));
  const solid = (from: number, to: number, w: number, top: number) => level.prisms.push({
    ...block(strip([x + sin * from, z + cos * from], [x + sin * to, z + cos * to], w), -0.5, top, 'metal', [1, 1, 1], base), unseen: true, hop: kind === 'car',
  });
  solid(-long / 2, long / 2, wide, kind === 'car' ? CAR.bonnet : high);
  // Too high for one jump from the ground, but not from the bonnet.
  if (kind === 'car') solid(CAR.cabin[0], CAR.cabin[isEstate(x, z) ? 2 : 1], CAR.cabinWide, high);
}

/**
 * Cars are a quarter larger than the real ones. At their true size they look like toys from inside the armour, and one jump clears them.
 * The rest is in metres. The nose points to minus, and the cabin ends further back in an estate than in a saloon.
 */
export const CAR = { scale: 1.25, bonnet: 1.1, cabin: [-0.8, 1.45, 2.35], cabinWide: 1.7 } as const;
/** Three cars in ten are estates. It depends on the place only, so that what is drawn fits what is solid. */
export const isEstate = (x: number, z: number): boolean => Math.abs(Math.round(x * 7 + z * 13)) % 10 < 3;

/** Length, width and height of what stands on the road, in metres. All but the car have the sizes of the real ones. */
export const SIZE: Record<Vehicle | 'car', { long: number; wide: number; high: number }> = { car: { long: 5.12, wide: 2.02, high: 1.73 }, bus: { long: 9.2, wide: 2.5, high: 2.95 }, truck: { long: 7, wide: 2.5, high: 2.6 },
  engine: { long: 7.6, wide: 2.5, high: 2.95 }, wagon: { long: 13.9, wide: 3.2, high: 4.7 }, transformer: { long: 7, wide: 4, high: 4.4 },
};

/** Too long for a circle around its middle: what stands about is counted from the fence. */
const spread = (level: Level): boolean => !!(level.houses?.length || level.source.regions);

/** Goods wagons in short rows, wherever they were when the line was closed. */
function placeWagons(level: Level, rnd: () => number): void {
  const LONG = 14.8, rows: { x: number; z: number; dx: number; dz: number }[] = [];
  for (const line of level.rails) {
    let left = 0;
    for (const [a, b] of pieces(line, LONG)) {
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (left === 0 && rnd() < 0.2) left = 2 + Math.floor(rnd() * 5);
      if (left === 0 || l < LONG * 0.8) continue;
      left--;
      const taken = rows.some((r) => Math.abs((r.x - x) * r.dz - (r.z - z) * r.dx) < 3.6 && Math.hypot(r.x - x, r.z - z) < LONG);
      if ((spread(level) ? distanceTo(level.source.perimeter, x, z) > 200 : Math.hypot(x, z) > 430) || taken || distanceTo(level.source.perimeter, x, z) < 9) continue;
      rows.push({ x, z, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l });
      add(level, rnd() < 0.35 ? 'tanker' : 'boxcar', [x, z], 1, Math.atan2(b[0] - a[0], b[1] - a[1]));
    }
  }
}

/** Lamps along the main streets, and the phones, benches and lights that the map knows about. */
function placeStreet(level: Level, rnd: () => number, details: (kind: string) => Spot[][]): void {
  const { town, escape } = level.source;
  let count = 0;
  for (const road of level.roads) {
    if (road.width < (town ? 7 : 8)) continue;
    let walked = 12;
    for (let i = 1; i < road.p.length; i++) {
      const [ax, az] = road.p[i - 1], [bx, bz] = road.p[i];
      const l = Math.hypot(bx - ax, bz - az);
      if (l < 0.1) continue;
      const nx = -(bz - az) / l, nz = (bx - ax) / l;
      for (; walked < l; walked += 34) {
        const p: Spot = [ax + ((bx - ax) * walked) / l + nx * (road.width / 2 + 1.1), az + ((bz - az) * walked) / l + nz * (road.width / 2 + 1.1)];
        if ((spread(level) ? distanceTo(level.source.perimeter, ...p) > 130 : Math.hypot(...p) > 420) || crowded(level, p, 1) || level.ground.distance('street', ...p) < 0.4) continue;
        if (town && !inside(town, ...p)) continue;
        const turn = Math.atan2(nz, -nx);
        // Every seventh lamp has come down.
        if (rnd() < 0.14) add(level, 'fallen', p, 1, turn + (rnd() - 0.5));
        else {
          add(level, 'lamp', p, 1, turn);
          // The loudspeakers that once spoke to the whole town at the same time.
          if (town && count++ % 3 === 1) add(level, 'horn', p, 1, turn);
        }
      }
      walked -= l;
    }
  }
  escape?.lamps.forEach((p, i) => {
    if (crowded(level, p, 0.6)) return;
    const [x, z] = escape.lamps[Math.min(i + 2, escape.lamps.length - 1 - (i % 2))], turn = Math.atan2(-(z - p[1]), x - p[0]);
    add(level, 'lamp', p, 1, turn + (i % 2 ? -1.2 : 1.2));
    if (i % 3 === 1) add(level, 'horn', p, 1, turn);
  });
  for (const kind of ['phone', 'bench', 'bin', 'letterbox', 'signal'] as const) {
    for (const [p] of details(kind)) if (!crowded(level, p, 0.3)) add(level, kind, p, 1, rnd() * 6.28);
  }
  // A burial mound gets a sign at its foot, turned to the square.
  for (const [a, b] of level.source.ridges ?? []) {
    for (const [p, q] of [[a, b], [b, a]]) {
      const l = Math.hypot(p[0] - q[0], p[1] - q[1]), at: Spot = [p[0] + ((p[0] - q[0]) / l) * 4.6, p[1] + ((p[1] - q[1]) / l) * 4.6];
      if (!crowded(level, at, 0.5)) add(level, 'warning', at, 1, Math.atan2(p[0] - q[0], p[1] - q[1]));
    }
  }
  for (const m of level.ground.mounds) {
    const d = Math.hypot(m.x, m.z) || 1, p: Spot = [m.x - (m.x / d) * m.r * 0.8, m.z - (m.z / d) * m.r * 0.8];
    if (!crowded(level, p, 0.5)) add(level, 'warning', p, 1, Math.atan2(-m.x, -m.z));
  }
  // Benches around the lawns of the square.
  for (const bed of level.beds) {
    const [mx, mz] = middle(bed), [a, b] = longest(bed);
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, d = Math.hypot(x - mx, z - mz) || 1;
    const p: Spot = [x + ((x - mx) / d) * 1.3, z + ((z - mz) / d) * 1.3];
    if (!crowded(level, p, 0.6)) add(level, 'bench', p, 1, Math.atan2(x - mx, z - mz));
  }
}

/** Decades of young forest, the old avenue poplars, and pines that came up through the paving. */
function placeTrees(level: Level, rnd: () => number, rows: Spot[][], clearOf: (x: number, z: number, r: number) => boolean): void {
  const { ground, source: { growth = 1, regions } } = level;
  // The helicopter circles low over the square.
  const flown = ([x, z]: Spot) => !!level.source.wheel && Math.hypot(x - LANDING.x, z - LANDING.z) < 40;
  const wide = spread(level), areas = (regions ?? [level.bounds]).map((b): Box => ({ x0: b.x0 - 170, z0: b.z0 - 170, x1: b.x1 + 170, z1: b.z1 + 170 }));
  const large = (b: Box) => (b.x1 - b.x0) * (b.z1 - b.z0);
  // As many trees to the square metre in every part. The parts overlap, and there the first one decides.
  const shares = areas.map((b) => Math.round(((level.houses?.length ? 11500 : 6900) * large(b)) / large(areas[0]))), ALL = wide ? shares.reduce((a, b) => a + b) : 5200;
  let part = 0, used = 0;
  const within = (b: Box, x: number, z: number) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
  const dead = level.source.deadwood, { cleared } = level.source;
  for (const row of rows) {
    for (const [a] of pieces(row, 7.5)) {
      const p: Spot = [a[0] + (rnd() - 0.5) * 1.2, a[1] + (rnd() - 0.5) * 1.2];
      if ((wide ? distanceTo(level.source.perimeter, ...p) > 190 : Math.hypot(...p) > 460) || rnd() < 0.16 || !clearOf(...p, 6) || flown(p) || crowded(level, p, 1.2)) continue;
      if (ground.distance('street', ...p) < 0.7) continue;
      add(level, 'poplar', p, (0.8 + rnd() * 0.45) * growth, rnd() * 6.28);
    }
  }
  for (const p of level.source.poplars ?? []) if (clearOf(...p, 3) && !crowded(level, p, 1)) add(level, 'poplar', p, (0.75 + rnd() * 0.35) * growth, rnd() * 6.28);
  const xs = dead?.map((p) => p[0]) ?? [], zs = dead?.map((p) => p[1]) ?? [];
  const x0 = Math.min(...xs), z0 = Math.min(...zs), broad = Math.max(...xs) - x0, deep = Math.max(...zs) - z0;
  for (let i = 0; i < (dead ? 7600 : ALL); i++) {
    // The dead forest is thicker than the rest, so it gets trees of its own.
    if (wide && i < ALL && used++ >= shares[part]) { part++; used = 1; }
    const { x0: ax, z0: az, x1: bx, z1: bz } = areas[part];
    const p: Spot = i < ALL ? (wide ? [ax + rnd() * (bx - ax), az + rnd() * (bz - az)] : [(rnd() - 0.5) * 900, (rnd() - 0.5) * 900]) : [x0 + rnd() * broad, z0 + rnd() * deep], [x, z] = p;
    const pick = rnd(), size = rnd();
    if (wide && areas.slice(0, part).some((b) => within(b, x, z))) continue;
    if ((wide ? distanceTo(level.source.perimeter, x, z) > 170 : Math.hypot(x, z) > 440) || !clearOf(x, z, 7) || cleared?.some((c) => inside(c, x, z))) continue;
    const bed = level.beds.some((b) => inside(b, x, z));
    if (bed || isHard(level, x, z)) {
      const plaza = ground.distance('street', x, z) > 2 && level.source.plazas.some((s) => inside(s, x, z));
      if ((bed || (plaza && pick < 0.3)) && !crowded(level, p, 2)) add(level, flown(p) || size < 0.5 ? 'pine' : 'birch', p, (0.35 + size * 0.45) * growth, pick * 60);
      continue;
    }
    if (crowded(level, p, 2)) continue;
    if (dead && inside(dead, x, z)) {
      if (pick < 0.06 && size < 0.5) add(level, 'birch', p, 0.3 + size, pick * 60);
      else add(level, pick < 0.62 ? 'dead' : 'snag', p, 0.75 + size * 0.6, pick * 60);
      continue;
    }
    if (i >= ALL || distanceTo(level.source.perimeter, x, z) > 0 && level.rails.some((r) => project(r, x, z).far < 4)) continue;
    // Each kind has its own groves.
    const grove = rolling(x, z, 60) + (pick - 0.5) * 1.1;
    const kind: Tree = grove > 0.3 ? 'pine' : grove > -0.2 ? 'birch' : grove > -0.42 ? 'bush' : 'bare';
    // Poplars seeded themselves all over the city.
    if (level.source.wheel && kind !== 'pine' && (pick * 10) % 1 < 0.42) { add(level, 'poplar', p, (0.5 + size * 0.55) * growth, pick * 60); continue; }
    add(level, kind, p, (kind === 'bare' ? 0.7 + size * 0.7 : 0.6 + size * 0.7) * (kind === 'bush' ? 1 : growth), pick * 60);
  }
  // Nobody trims the shrubs along the walls any more.
  for (const b of regions ?? [level.bounds]) for (let i = 0; i < (level.houses?.length ? 2600 : 900); i++) {
    const x = b.x0 + rnd() * (b.x1 - b.x0), z = b.z0 + rnd() * (b.z1 - b.z0);
    const wall = ground.distance('wall', x, z), size = rnd();
    if (wall < 0.8 || wall > 4 || Math.min(ground.distance('street', x, z), ground.distance('hard', x, z)) < 0.7) continue;
    if (clearOf(x, z, 6) && !crowded(level, [x, z], 0.6)) add(level, 'bush', [x, z], 0.5 + size * 0.6, rnd() * 6.28);
  }
}

/** What takes up room, sorted into large squares. Blocks are only ever added, so the rest is caught up on when asked. */
interface Crowd { blocks: Map<number, Prism[]>; posts: Map<number, Level['posts']>; seen: number; stood: number }
const crowds = new WeakMap<Level, Crowd>();
const SQUARE = 24, keyOf = (x: number, z: number) => Math.floor(x / SQUARE) * 8192 + Math.floor(z / SQUARE);

function crowded(level: Level, [x, z]: Spot, room: number): boolean {
  let c = crowds.get(level);
  if (!c) crowds.set(level, (c = { blocks: new Map(), posts: new Map(), seen: 0, stood: 0 }));
  const sort = <T>(into: Map<number, T[]>, item: T, x0: number, z0: number, x1: number, z1: number) => {
    // Nothing asks for more room than this.
    for (let i = Math.floor((x0 - 3) / SQUARE); i <= Math.floor((x1 + 3) / SQUARE); i++) for (let k = Math.floor((z0 - 3) / SQUARE); k <= Math.floor((z1 + 3) / SQUARE); k++) {
      const key = i * 8192 + k, list = into.get(key);
      if (list) list.push(item); else into.set(key, [item]);
    }
  };
  for (; c.seen < level.prisms.length; c.seen++) {
    const b = level.prisms[c.seen], xs = b.outline.map((p) => p[0]), zs = b.outline.map((p) => p[1]);
    if (!b.house) sort(c.blocks, b, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }
  for (; c.stood < level.posts.length; c.stood++) { const p = level.posts[c.stood]; sort(c.posts, p, p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r); }
  const key = keyOf(x, z);
  return !!c.blocks.get(key)?.some((b) => distanceTo(b.outline, x, z) < room)
    || !!c.posts.get(key)?.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + room)
    || !!level.houses?.some((h) => Math.hypot(h.middle[0] - x, h.middle[1] - z) < h.reach + room && within(h, ...h.local(x, z), room))
    || level.source.sludge.some((s) => distanceTo(s, x, z) < room)
    || level.decks.some((d) => distanceTo(d.outline, x, z) < room)
    || level.ground.basins.some((b) => distanceTo(b.outline, x, z) < room);
}
