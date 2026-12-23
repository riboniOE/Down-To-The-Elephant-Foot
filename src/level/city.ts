import { seeded } from '../random';
import { block, distanceTo, inside, middle, nearestOn, square, strip, type Hollow, type Prism, type Spot } from './shapes';

export type EntityKind =
  | 'monster' | 'anomaly' | 'medkit' | 'ammo' | 'iodine' | 'power' | 'note' | 'tree' | 'car' | 'lamp' | 'barrel';
export interface Entity { kind: EntityKind; x: number; z: number; turn: number; size: number }
export interface Sign { lines: string[]; at: Spot; y: number; width: number; height: number; turn: number; board?: boolean; dark?: boolean }
export interface RadiationZone { at: Spot; radius: number; rate: number }

/** What tools/import-map.mjs writes. */
export interface MapData {
  source: string;
  buildings: { id: number; levels: number; kind: string; name?: string; p: number[][] }[];
  roads: { kind: string; width: number; p: number[][] }[];
  paving: number[][][];
}

/** What the game adds to the map; see pripyat.ts. */
export interface LevelSource {
  name: string;
  start: { at: Spot; yaw: number };
  perimeter: Spot[];
  fences: Spot[][];
  plazas: Spot[][];
  columns: { from: Spot; to: Spot; count: number; height: number };
  sludge: Spot[][];
  radiation: RadiationZone[];
  wheel: { at: Spot; turn: number };
  artefact: Spot;
  anomalies: Spot[];
  /** Two corners of the wall that holds the pump station door. */
  station: { corner: Spot; along: Spot };
  monsters: Spot[];
  ambush: Spot[];
  medkits: Spot[];
  ammo: Spot[];
  iodine: Spot[];
  power: Spot[];
  cars: Spot[];
  barrels: Spot[];
  notes: { at: Spot; title: string; text: string }[];
  signs: Sign[];
}

export interface Level {
  source: LevelSource;
  prisms: Prism[];
  hollows: Hollow[];
  roads: { width: number; p: Spot[] }[];
  paving: Spot[][];
  entities: Entity[];
  door: Prism & { x: number; z: number; turn: number };
  exit: { x: number; z: number };
  /** Round objects that block the way. */
  posts: { x: number; z: number; r: number }[];
  bounds: { x0: number; z0: number; x1: number; z1: number };
}

/** The swing carousel of the park. */
export const CAROUSEL = { x: -105.2, z: -169 };

const WHEEL = /Circular Overview|Chamomile/;
const PUBLIC = /Palace|Polissia|Cinema|Shopping|Rainbow|Café|Cafe|Administration|Post|General Customer|Store/;

/** Only the streets and buildings that touch a square around a place, for quick repeated questions. */
export function nearby(level: Level, x: number, z: number, reach: number): Pick<Level, 'roads' | 'paving' | 'prisms'> {
  const touches = (p: Spot[], extra: number) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [px, pz] of p) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); }
    const r = reach + extra;
    return x0 < x + r && x1 > x - r && z0 < z + r && z1 > z - r;
  };
  return {
    roads: level.roads.flatMap((road) => road.p.slice(1).map((b, i) => ({ width: road.width, p: [road.p[i], b] })))
      .filter((s) => touches(s.p, s.width)),
    paving: level.paving.filter((p) => touches(p, 0)),
    prisms: level.prisms.filter((b) => touches(b.outline, 0)),
  };
}

export const isHard = (level: Pick<Level, 'roads' | 'paving'>, x: number, z: number): boolean =>
  level.paving.some((p) => inside(p, x, z))
  || level.roads.some((r) => r.p.some((a, i) => {
    if (i === 0) return false;
    const [nx, nz] = nearestOn(r.p[i - 1], a, x, z);
    return Math.hypot(nx - x, nz - z) < r.width / 2 + 0.3;
  }));

function fence(line: Spot[], height: number, side: 'fence' | 'concrete', out: Prism[]): void {
  for (let i = 1; i < line.length; i++) out.push(block(strip(line[i - 1], line[i], 0.3), -0.2, height, side));
}

export function buildCity(map: MapData, source: LevelSource): Level {
  const prisms: Prism[] = [];
  const posts: Level['posts'] = [];
  const rnd = seeded(7);
  const { corner, along } = source.station;

  for (const b of map.buildings) {
    if (WHEEL.test(b.name ?? '')) continue;
    const p = b.p as Spot[];
    // The station is built by hand below, because its door has to open.
    if (inside(p, corner[0] * 0.6 + along[0] * 0.4 - 2, corner[1] * 0.6 + along[1] * 0.4 + 1.4)) continue;
    const xs = p.map((o) => o[0]), zs = p.map((o) => o[1]);
    // Kiosks and awnings of a few metres read as rubble, so they are left out.
    if (b.kind === 'roof' && Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) < 8) continue;
    const grey = 0.82 + rnd() * 0.3, warm = (rnd() - 0.5) * 0.12;
    const tint: Prism['tint'] = [grey + warm, grey, grey - warm];
    if (b.kind === 'roof' || b.name === 'Colonnade') {
      prisms.push(block(p, 4.2, 4.9, 'concrete', tint));
      const [mx, mz] = middle(p);
      const step = Math.max(1, Math.round(p.length / 12));
      for (let i = 0; i < p.length; i += step) {
        // Columns stand a little inside the edge of the roof.
        const d = Math.hypot(mx - p[i][0], mz - p[i][1]) || 1;
        prisms.push(block(square(p[i][0] + ((mx - p[i][0]) / d) * 0.7, p[i][1] + ((mz - p[i][1]) / d) * 0.7, 0.55), 0, 4.2, 'concrete', tint));
      }
      continue;
    }
    const open = PUBLIC.test(b.name ?? '');
    const flats = b.levels >= 4 && !/Administration/.test(b.name ?? '');
    const height = flats ? b.levels * 3 : b.levels * 4 + 0.6;
    prisms.push(block(p, -0.2, height, open ? 'glass' : flats || b.kind === 'hotel' ? 'panel' : 'brick', tint));
  }

  const { from, to, count, height } = source.columns;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    prisms.push(block(square(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, 0.9), 0, height, 'concrete', [1.7, 1.7, 1.65]));
  }
  prisms.push(block(strip(from, to, 4.6), height, height + 1.1, 'concrete', [1.6, 1.6, 1.55]));

  fence([...source.perimeter, source.perimeter[0]], 2.9, 'concrete', prisms);
  for (const line of source.fences) fence(line, 2.6, 'fence', prisms);

  // The pump station: solid, except for a stairwell behind the door.
  const long = Math.hypot(along[0] - corner[0], along[1] - corner[1]);
  const u: Spot = [(along[0] - corner[0]) / long, (along[1] - corner[1]) / long];
  /** u metres along the front wall, v metres into the building. */
  const at = (du: number, dv: number): Spot => [corner[0] + u[0] * du - u[1] * dv, corner[1] + u[1] * du + u[0] * dv];
  const room = (u0: number, u1: number, v0: number, v1: number): Spot[] => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
  const c = long / 2, deep = 10.7, high = 5.2;
  prisms.push(
    block(room(0, c - 2.1, 0, deep), -5, high, 'brick'),
    block(room(c + 2.1, long, 0, deep), -5, high, 'brick'),
    block(room(c - 2.1, c + 2.1, 7.4, deep), -5, high, 'concrete', [0.6, 0.6, 0.6]),
    block(room(c - 2.1, c + 2.1, 0, 7.4), 3.4, high, 'brick'),
  );
  const hollows: Hollow[] = [];
  for (let i = 0; i < 6; i++) hollows.push({ outline: room(c - 2.1, c + 2.1, 1.4 + i, i === 5 ? 7.4 : 2.4 + i), y: -0.5 * (i + 1) });
  const [dx, dz] = at(c, 0.5);
  const [ex, ez] = at(c, 6.4);
  const door = { ...block(room(c - 2.1, c + 2.1, 0.3, 0.7), 0, 3.4, 'concrete' as const), x: dx, z: dz, turn: Math.atan2(-u[1], u[0]) + Math.PI };

  const xs = source.perimeter.map((p) => p[0]), zs = source.perimeter.map((p) => p[1]);
  const level: Level = {
    source, prisms, hollows, door, posts,
    exit: { x: ex, z: ez },
    roads: map.roads.map((r) => ({ width: r.width, p: r.p as Spot[] })),
    paving: map.paving as Spot[][],
    entities: [],
    bounds: { x0: Math.min(...xs) - 4, z0: Math.min(...zs) - 4, x1: Math.max(...xs) + 4, z1: Math.max(...zs) + 4 },
  };
  placeEntities(level, rnd);
  return level;
}

const POST: Partial<Record<EntityKind, number>> = { tree: 0.35, car: 1.35, lamp: 0.2, barrel: 0.45 };

function placeEntities(level: Level, rnd: () => number): void {
  const { source, posts } = level;
  const add = (kind: EntityKind, [x, z]: Spot, size = 1, turn = rnd() * 6.28) => {
    level.entities.push({ kind, x, z, turn, size });
    const r = POST[kind];
    if (r) posts.push({ x, z, r: r * size });
  };
  for (const p of source.monsters) add('monster', p);
  for (const p of source.anomalies) add('anomaly', p);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add('anomaly', [source.artefact[0] + Math.cos(a) * 3.2, source.artefact[1] + Math.sin(a) * 3.2]);
  }
  for (const p of source.medkits) add('medkit', p);
  for (const p of source.ammo) add('ammo', p);
  for (const p of source.iodine) add('iodine', p);
  for (const p of source.power) add('power', p);
  for (const n of source.notes) add('note', n.at);
  for (const p of source.barrels) add('barrel', p);
  for (const p of source.cars) add('car', p);

  // The feet of the big wheel, and the carousel's centre.
  const { at, turn } = source.wheel;
  for (const lx of [-6, 6]) for (const lz of [-2.5, 2.5]) {
    posts.push({ x: at[0] + Math.cos(turn) * lx + Math.sin(turn) * lz, z: at[1] - Math.sin(turn) * lx + Math.cos(turn) * lz, r: 0.4 });
  }
  posts.push({ ...CAROUSEL, r: 0.9 });

  // Street lamps along the main streets.
  for (const road of level.roads) {
    if (road.width < 8) continue;
    let walked = 12;
    for (let i = 1; i < road.p.length; i++) {
      const [ax, az] = road.p[i - 1], [bx, bz] = road.p[i];
      const l = Math.hypot(bx - ax, bz - az);
      if (l < 0.1) continue;
      const nx = -(bz - az) / l, nz = (bx - ax) / l;
      for (; walked < l; walked += 34) {
        const p: Spot = [ax + ((bx - ax) * walked) / l + nx * (road.width / 2 + 1), az + ((bz - az) * walked) / l + nz * (road.width / 2 + 1)];
        if (Math.hypot(...p) < 420 && !crowded(level, p, 1)) add('lamp', p, 1, Math.atan2(nz, -nx));
      }
      walked -= l;
    }
  }
  // Ten years of young forest, except where something else needs the room.
  const busy = [source.start.at, source.artefact, [level.door.x, level.door.z] as Spot, ...source.anomalies, ...source.monsters,
    ...source.ambush, ...source.medkits, ...source.ammo, ...source.iodine, ...source.power, ...source.cars, ...source.notes.map((n) => n.at)];
  for (let i = 0; i < 2600; i++) {
    const p: Spot = [(rnd() - 0.5) * 900, (rnd() - 0.5) * 900];
    const free = busy.every((b) => Math.hypot(b[0] - p[0], b[1] - p[1]) > 7);
    if (free && Math.hypot(...p) < 440 && !isHard(level, ...p) && !crowded(level, p, 2)) add('tree', p, 0.7 + rnd() * 0.9);
  }
}

function crowded(level: Level, [x, z]: Spot, room: number): boolean {
  return level.prisms.some((b) => {
    const [bx, bz] = b.outline[0];
    return Math.abs(bx - x) < 130 && Math.abs(bz - z) < 130 && distanceTo(b.outline, x, z) < room;
  }) || level.source.sludge.some((s) => distanceTo(s, x, z) < room)
    || level.posts.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + room);
}
