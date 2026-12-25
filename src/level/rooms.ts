/** Turns a plan of rooms on several floors into walls, ceilings, stairs and shafts. Knows nothing about one certain building. */
import { extras, trapsOf, type Level, type LevelSource } from './city';
import { Ground } from './ground';
import { WORKS_ROUND, WORKS_SOLID, type WorksKind } from './works';
import { gateWall } from '../sim/tasks';
import { block, circle, strip, type Prism, type Spot } from './shapes';

export type Finish = 'gold' | 'paint' | 'bare' | 'hall' | 'burnt' | 'marble' | 'slab' | 'tiles' | 'steel' | 'sewer' | 'brick' | 'silt' | 'white' | 'gravel' | 'coach' | 'carpet';

/** A rectangle on the plan. Every side lies on an even number of metres. Rooms that touch are open to each other. */
export interface Room {
  at: [x0: number, z0: number, x1: number, z1: number];
  /** Heights of floor and ceiling, as the plant counts them. */
  y: number; top: number;
  /** Stairs: the height at the far end, and the direction they run in. */
  stairs?: { to: number; along: 'x' | 'z' };
  wall: Finish; floor: Finish;
  /** What the ceiling is made of, if not of panels. */
  ceiling?: Finish | 'ceiling';
  /** The roof is round, like that of a tunnel, and rises by this much from the walls to the middle. Doors in the long walls stay below it. */
  vault?: number;
  /** Depth of the water, in metres, and how much more there is until the way on has been opened. */
  water?: number; flood?: number;
  /** Metres between the places where light is stored, for rooms so long that a finer grid would be a waste. */
  cut?: number;
  /** The ceiling has a hole in it and is drawn by hand. */
  open?: boolean;
  /** Kilometres of the same. Only the piece around the player is drawn, by render/longWay.ts. A `hatch` is a hole in the ground to look out of. */
  long?: 'pipe' | 'duct' | 'tunnel' | 'hatch';
  /** Not a room at all but a place in the open, with railings in place of walls and nothing above. */
  air?: boolean;
}

/**
 * One floor of the building. Floors that lie above each other in the real place are laid side by side here, because the
 * rules only know one height for each place. `shift` is how far a floor was moved.
 */
export interface Storey { shift: Spot; rooms: Room[] }

/** A way from one floor to another: a ladder to climb, a hole to fall through, or a lift whose cabins look the same on both floors. */
export interface Link { kind: 'climb' | 'drop' | 'lift' | 'hoist'; at: Spot; r: number; to: Spot; from: number; down: number }

export interface Lamp {
  at: Spot; y: number; color: [number, number, number]; power: number; range: number;
  /** Shines in the night of the accident, forty years later, or in both. */
  when: 'then' | 'now' | 'both';
  /** `tube` is a lamp under the ceiling; other lights have nothing to look at. */
  tube?: boolean;
  /** Seen through any haze, from one end of a tunnel to the other. */
  far?: boolean;
}

/** What the builders of Reactor Five left; see render/five.ts. */
export type BuilderKind = 'bricked' | 'birch' | 'basins' | 'holes' | 'spare' | 'plinth' | 'lever' | 'crane5' | 'scaffold' | 'trolley';
export type PropKind = WorksKind | BuilderKind
  | 'turbine' | 'rubble' | 'slab' | 'pillar' | 'cabinet' | 'desk' | 'panel' | 'console' | 'lid' | 'crane' | 'plate' | 'pipes' | 'valve'
  | 'lava' | 'foot' | 'ladder' | 'truss' | 'cables' | 'button' | 'fire' | 'stream'
  | 'column' | 'pump' | 'spout' | 'roots' | 'rungs' | 'sluice' | 'raft' | 'bunk' | 'crates' | 'bedroll' | 'tied' | 'lantern';
export interface Prop { kind: PropKind; at: Spot; turn?: number; size?: number; /** Height above the floor. */ up?: number }

/** One of the night shift, a figure of light. Speaks to whoever comes near, and shows the way to whoever asks. */
export interface Ghost {
  at: Spot;
  turn: number;
  /** Said once, when the player first comes near. */
  hail: string;
  /** Said every time the player asks, while the ghost points at `to`. */
  hint: string;
  to: Spot;
  /** The same once the button has been pressed, for those who stand near it. */
  after?: { hint: string; to: Spot };
}

export interface InsidePlan {
  ghosts: Ghost[];
  storeys: Storey[];
  links: Link[];
  lamps: Lamp[];
  props: Prop[];
  /** Shafts up to the street: how wide, and how far up. `bars` close it, and `shut` keeps the daylight out. */
  wells?: { at: Spot; r: number; up: number; bars?: boolean; shut?: boolean }[];
  /** The round shaft of the reactor: a railing runs around it, with a gap at `gap` radians. */
  shaft?: { at: Spot; r: number; gap: number; open: number };
  /** Where to go once the button is pressed and the door is open, one place for each checkpoint. */
  deeper: Spot[];
  /** Lit signs over the ways out. `post` stands on the floor and is read from both sides, `dark` has a black doorway under it. */
  exits: { at: Spot; y: number; turn: number; arrow: string; post?: boolean; dark?: boolean }[];
  /** A ladder that leads out of the chapter. */
  out?: Spot;
  /** It is a hole in the floor instead, or a way that leads on at the same height. */
  leads?: 'down' | 'on';
  /** The two ways the story can end. */
  finale?: { give: Spot };
}

/** Length, width and height of what blocks the way. Things that are left out block nothing. */
const SOLID: Partial<Record<PropKind, [long: number, wide: number, high: number]>> = {
  turbine: [34, 7, 6.4], slab: [3.4, 1.5, 3.1], pillar: [1.1, 1.1, 30], cabinet: [2.2, 0.9, 2.2], desk: [2, 1, 0.9], panel: [2.25, 0.5, 3.8],
  console: [2.05, 1.1, 1.15], lid: [16.4, 3, 0], crane: [5, 4, 9], pipes: [6, 1.4, 2.3],
  plinth: [9, 5, 1.6], basins: [12, 0.7, 1.3], spare: [2.05, 1.1, 1.15], lever: [1.4, 0.8, 1.3], scaffold: [4, 1.6, 6], trolley: [2.4, 1.5, 1.1],
  column: [1.2, 1.2, 8], bunk: [2, 0.9, 1.8], crates: [1.5, 0.8, 1.1], sluice: [2.6, 0.7, 2.4], raft: [2.6, 1.5, 0.8], ...WORKS_SOLID,
};
/** The same for round things: only how wide they are. */
const ROUND: Partial<Record<PropKind, number>> = { rubble: 1.5, valve: 0.5, plate: 5.4, lava: 0.8, foot: 2.1, pump: 1.35, birch: 0.2, ...WORKS_ROUND };

export interface PlacedRoom extends Room { storey: number }
/** One side of a room, seen from inside it. */
export interface Face { a: Spot; b: Spot; n: Spot; y0: number; y1: number; room: PlacedRoom }

export interface Inside {
  plan: InsidePlan;
  rooms: PlacedRoom[];
  faces: Face[];
  roomAt(x: number, z: number): PlacedRoom | null;
  /** Holes that nothing but the player goes into. */
  isPit(x: number, z: number): boolean;
}

const CELL = 2, THICK = 0.5;
export const STAIR = 0.2;

export const floorOf = (room: Room, x: number, z: number): number => {
  if (!room.stairs) return room.y;
  const { to, along } = room.stairs, [x0, z0, x1, z1] = room.at;
  const k = along === 'x' ? (x - x0) / (x1 - x0) : (z - z0) / (z1 - z0);
  return room.y + (to - room.y) * Math.max(0, Math.min(1, k));
};

/** Level floors in place of land. */
class Floors extends Ground {
  constructor(bounds: Level['bounds'], private readonly find: Inside['roomAt'], private readonly links: Link[], top: number) {
    super({
      heights: { from: 0, step: 1, side: 2, v: [top, top, top, top] }, bounds: { x0: 0, z0: 0, x1: 1, z1: 1 },
      roads: [], paving: [], beds: [], buildings: [], ditches: [], basins: [], sludge: [], bowls: [], pads: [], keep: [[0, 0]],
    });
    this.box4 = bounds;
  }
  private readonly box4: Level['bounds'];
  override at(x: number, z: number): number {
    // The parent asks while it is being made, before there are any rooms.
    if (!this.find) return 0;
    for (const l of this.links) if (l.kind === 'drop' && Math.hypot(x - l.at[0], z - l.at[1]) < l.r) return l.down;
    const room = this.find(x, z);
    return room ? floorOf(room, x, z) : -30;
  }
  override covers(x: number, z: number): boolean { const b = this.box4; return x > b.x0 && z > b.z0 && x < b.x1 && z < b.z1; }
  override normal(): { x: number; y: number; z: number } { return { x: 0, y: 1, z: 0 }; }
}

export function buildInside(source: LevelSource, plan: InsidePlan): Level {
  const rooms: PlacedRoom[] = plan.storeys.flatMap(({ shift: [sx, sz], rooms: list }, storey) =>
    list.map((r) => ({ ...r, storey, at: [r.at[0] + sx, r.at[1] + sz, r.at[2] + sx, r.at[3] + sz] as Room['at'] })));
  const bounds = {
    x0: Math.min(...rooms.map((r) => r.at[0])) - 4, z0: Math.min(...rooms.map((r) => r.at[1])) - 4,
    x1: Math.max(...rooms.map((r) => r.at[2])) + 4, z1: Math.max(...rooms.map((r) => r.at[3])) + 4,
  };
  const cols = (bounds.x1 - bounds.x0) / CELL, rows = (bounds.z1 - bounds.z0) / CELL;
  const cells: (PlacedRoom | null)[] = new Array(cols * rows).fill(null);
  // Later rooms are cut out of earlier ones, such as stairs that stand in a hall.
  for (const r of rooms) for (let z = r.at[1]; z < r.at[3]; z += CELL) for (let x = r.at[0]; x < r.at[2]; x += CELL) {
    cells[((z - bounds.z0) / CELL) * cols + (x - bounds.x0) / CELL] = r;
  }
  const roomAt = (x: number, z: number) => {
    const c = Math.floor((x - bounds.x0) / CELL), r = Math.floor((z - bounds.z0) / CELL);
    return c < 0 || r < 0 || c >= cols || r >= rows ? null : cells[r * cols + c];
  };

  const prisms: Prism[] = [], faces: Face[] = [];
  const solid = (outline: Spot[], y0: number, y1: number, base: number, open = false, hop = false) =>
    prisms.push({ ...block(outline, y0 - base, y1 - base, 'concrete', [1, 1, 1], base), open, hop, unseen: !open });
  /** Joins sides that continue each other, so that a long wall is one block. */
  const add = (f: Face) => {
    const last = faces.find((o) => o.room === f.room && o.y0 === f.y0 && o.y1 === f.y1 && o.n[0] === f.n[0] && o.n[1] === f.n[1] && o.b[0] === f.a[0] && o.b[1] === f.a[1]);
    if (last && !f.room.stairs) last.b = f.b; else faces.push(f);
  };
  const rail = (a: Spot, b: Spot, y: number) => solid(strip(a, b, 0.08), y, y + 1.15, y, true);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as Spot[]) {
    // Walks along the wall, so that neighbours can be joined.
    for (let i = 0; i < cols * rows; i++) {
      const c = nx ? Math.floor(i / rows) : i % cols, r = nx ? i % rows : Math.floor(i / cols), room = cells[r * cols + c];
      if (!room) continue;
      const mx = bounds.x0 + (c + 0.5) * CELL, mz = bounds.z0 + (r + 0.5) * CELL, ex = mx - nx, ez = mz - nz;
      const next = roomAt(mx - nx * CELL, mz - nz * CELL);
      if (next === room) continue;
      const a: Spot = nx ? [ex, mz - 1] : [mx - 1, ez], b: Spot = nx ? [ex, mz + 1] : [mx + 1, ez], n: Spot = [nx, nz];
      const y = floorOf(room, ex, ez), low = Math.min(floorOf(room, ...a), floorOf(room, ...b));
      if (!next && !room.air) { add({ a, b, n, y0: low, y1: room.top, room }); continue; }
      if (!next) {
        const c0: Spot = [a[0] + nx * 0.1, a[1] + nz * 0.1], c1: Spot = [b[0] + nx * 0.1, b[1] + nz * 0.1];
        rail(c0, c1, y);
        // Nobody jumps over it either.
        prisms.push({ ...block(strip([a[0] - nx * 0.3, a[1] - nz * 0.3], [b[0] - nx * 0.3, b[1] - nz * 0.3], 0.8), 0, 7, 'concrete', [1, 1, 1], y), open: true, unseen: true });
        continue;
      }
      const other = floorOf(next, ex, ez);
      if (other > y + 0.05) add({ a, b, n, y0: low, y1: Math.min(room.top, Math.max(floorOf(next, ...a), floorOf(next, ...b))), room });
      if (other < y - 0.7) rail([a[0] + nx * 0.1, a[1] + nz * 0.1], [b[0] + nx * 0.1, b[1] + nz * 0.1], y);
      if (next.top < room.top - 0.05 && !room.air) add({ a, b, n, y0: next.top, y1: room.top, room });
    }
  }
  for (const { a, b, n, y0, y1, room } of faces) {
    // The side of a stair takes no room away from whoever walks on it.
    const thick = roomAt(a[0] / 2 + b[0] / 2 - n[0], a[1] / 2 + b[1] / 2 - n[1]) ? 0.2 : THICK;
    const back = (p: Spot): Spot => [p[0] - n[0] * thick, p[1] - n[1] * thick];
    solid([a, b, back(b), back(a)], y0, y1, floorOf(room, a[0] + n[0], a[1] + n[1]));
  }
  for (const r of rooms) {
    const [x0, z0, x1, z1] = r.at;
    if (!r.open && !r.air) solid([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], r.top, r.top + 0.5, r.y);
  }

  const posts: Level['posts'] = [];
  for (const { kind, at, turn = 0, size = 1 } of plan.props) {
    const box = SOLID[kind], round = ROUND[kind], floor = floorOf(roomAt(...at) ?? rooms[0], ...at);
    if (round) {
      posts.push({ x: at[0], z: at[1], r: round * size });
      // A post stops bodies only, and these stop a shot as well.
      if (kind !== 'valve') solid(circle(...at, round * size * 0.8, 8), floor - 0.5, floor + (kind === 'plate' ? 1.8 : kind === 'foot' ? 2 : kind === 'pump' ? 3 : size), floor);
    }
    if (!box) continue;
    const [long, wide, high] = box, dx = Math.cos(turn) * long * 0.5, dz = -Math.sin(turn) * long * 0.5;
    // The lid of the reactor stands in the shaft, half above the floor.
    if (kind === 'lid') solid(strip([at[0] - dx, at[1] - dz], [at[0] + dx, at[1] + dz], wide), 25, 43, 35.5);
    else solid(strip([at[0] - dx, at[1] - dz], [at[0] + dx, at[1] + dz], wide), floor, floor + (kind === 'slab' ? high * size : high), floor, false, high < 1.4);
  }
  const { shaft } = plan, STEPS = 28;
  if (shaft) for (let i = 0; i < STEPS; i++) {
    const p = (k: number): Spot => [shaft.at[0] + Math.cos((k / STEPS) * Math.PI * 2) * (shaft.r + 0.35), shaft.at[1] + Math.sin((k / STEPS) * Math.PI * 2) * (shaft.r + 0.35)];
    const off = ((i + 0.5) / STEPS) * Math.PI * 2 - shaft.gap;
    if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > shaft.open) rail(p(i), p(i + 1), 35.5);
  }

  const ground = new Floors(bounds, roomAt, plan.links, Math.max(...rooms.map((r) => Math.max(r.y, r.stairs?.to ?? 0))));
  const { corner, along } = source.station, x = (corner[0] + along[0]) / 2, z = (corner[1] + along[1]) / 2, base = ground.at(x, z);
  const [ex, ez] = plan.finale?.give ?? plan.out!;
  const level: Level = {
    source, ground, sights: source.sights ?? [], signs: source.signs, beacons: (source.beacons ?? []).map(({ at: [bx, bz], name }) => ({ x: bx, z: bz, y: ground.at(bx, bz), name })), radiation: source.radiation, notes: source.notes.map(({ title, text }) => ({ title, text })), prisms, posts, bounds,
    slopes: [], trestles: [], hollows: [], decks: [], roads: [], rails: [], paving: [], beds: [], crossings: [], crests: [], mosaics: [], entities: [], marks: [],
    door: { ...block(strip(corner, along, 0.4), 0, 2.8, 'concrete', [1, 1, 1], base), x, z, turn: Math.atan2(-(along[1] - corner[1]), along[0] - corner[0]) },
    exit: { x: ex, z: ez },
    start: { ...source.start, y: ground.at(...source.start.at), floor: (px, pz) => ground.at(px, pz) },
    inside: {
      plan, rooms, faces, roomAt,
      isPit: (px, pz) => plan.links.some((l) => l.kind === 'drop' && Math.hypot(px - l.at[0], pz - l.at[1]) < l.r + 0.3),
    },
  };
  if (source.tasks) level.bars = source.tasks.gates.map((g) => {
    const wall = gateWall(g, ground.at((g.corner[0] + g.along[0]) / 2, (g.corner[1] + g.along[1]) / 2));
    return { ...block(wall.outline, 0, g.high, 'metal', [1, 1, 1], wall.base), unseen: true };
  });
  const put = (kind: Level['entities'][number]['kind'], list: Spot[] = []) => { for (const p of list) level.entities.push({ kind, x: p[0], z: p[1], turn: 0, size: 1 }); };
  put('monster', source.monsters);
  put('anomaly', source.anomalies);
  for (const [trap, [tx, tz]] of trapsOf(source)) level.entities.push({ kind: 'anomaly', trap, x: tx, z: tz, turn: 0, size: 1 });
  put('medkit', source.medkits);
  put('ammo', source.ammo);
  put('iodine', source.iodine);
  put('power', source.power);
  put('note', source.notes.map((n) => n.at));
  put('hag', source.hags);
  put('khort', source.khorts);
  put('vodyanoy', source.vodyanoys);
  for (const [kind, at] of extras(source)) put(kind, [at]);
  return level;
}

