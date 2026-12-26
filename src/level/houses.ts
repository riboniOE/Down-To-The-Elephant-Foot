/**
 * Turns floor plans into buildings that can be walked into, with every floor above the one below, in the middle of the
 * city. Knows nothing about one certain building; those are in pripyatHouses.ts.
 *
 * A plan is drawn in metres. u runs along the front from left to right, seen from the street, and v runs from the
 * front into the building. Walls lie on whole metres, because path-finding looks at whole metres.
 */
import { seeded } from '../random';
import type { Sign } from './city';
import { ragged } from './roofs';
import { block, type Prism, type Spot, type Surface } from './shapes';

type Box = [u0: number, v0: number, u1: number, v1: number];
export type Lining = 'wallpaper' | 'paint' | 'blue' | 'rose' | 'tiles' | 'lino' | 'parquet' | 'plaster' | 'stone' | 'raw' | 'pool' | 'wood' | 'whitewash' | 'storks';

/** One room. Rooms may not overlap on the same floor. */
export interface HouseRoom {
  at: Box;
  wall?: Lining; floor?: Lining;
  /** Height of the ceiling above this floor, for halls that are taller than the rest. */
  high?: number;
  /** Open to the sky. */
  sky?: boolean;
  /** Daylight that finds its way in without windows, 0 to 1. */
  dim?: number;
  /** The floor lies lower or higher than the rest, by this much at the front end and at the far end. Not for stairs. */
  floorAt?: [front: number, back: number, along: 'u' | 'v'];
  /** Rooms with the same name here are one space, without walls between them. */
  group?: string;
  /** There is no floor: whoever steps in falls to the one below. */
  hole?: boolean;
  /** Which furniture that can be searched may stand here, if not that of the whole building. */
  holds?: Furnishing[];
}
export type Furnishing = 'cupboard' | 'locker' | 'drawers' | 'fridge' | 'wardrobe' | 'suitcase';
/** A hole in a wall. `at` lies on the wall, and the hole reaches `wide` / 2 to both sides. */
export interface Opening { at: Spot; wide: number; low?: number; high?: number; kind: 'door' | 'window' | 'gap' | 'rail' }
/** Stairs up to the next floor. They run in the direction `up`, from one end of `at` to the other. */
export interface Stairs { at: Box; up: 'u+' | 'u-' | 'v+' | 'v-' }

export type FurnitureKind =
  | 'bed' | 'cot' | 'desk' | 'chair' | 'seats' | 'counter' | 'shelf' | 'trolley' | 'piano' | 'rubble' | 'column' | 'tree' | 'masks' | 'board'
  | 'screen' | 'portraits' | 'curtain' | 'mural' | 'glasswork' | 'hoop' | 'towers' | 'lanes' | 'clock' | 'cabinet' | 'rack' | 'gurney' | 'gear' | 'lamp' | 'papers'
  | 'pipes' | 'table' | 'lockers' | 'floorsign' | 'exit' | 'fallen' | 'wallbars' | 'notice' | 'machine' | 'planter' | 'props' | 'hangsign' | 'mirror' | 'bath' | 'globe'
  | 'flatdoor' | 'toys' | 'doll' | 'kidlockers' | 'sinks' | 'phonebooth' | 'postboxes' | 'camera' | 'sewing' | 'dryer' | 'vanity' | 'coats' | 'wheelchair' | 'projector' | 'doormat' | RealKind;
/** Furniture that has real 3D models; see render/models.ts. */
export type RealKind = 'tv' | 'daybed' | 'armchair' | 'kitchentable' | 'kitchenchair' | 'stove'
  | 'barberchair' | 'officedesk' | 'wallunit' | 'sideboard' | 'sofa' | 'loungechair' | 'photoscreen' | 'smalltv' | 'register' | 'cardindex' | 'parcel' | 'nightstand'
  | 'smallchair' | 'openshelf' | 'globelamp' | 'kettle' | 'ball' | 'duck';
export interface Furniture { kind: FurnitureKind; at: Spot; /** Quarter turns are most common: 0 looks at the street, in radians. */ turn?: number; size?: number; up?: number; text?: string }

export interface HouseFloor {
  rooms: HouseRoom[];
  openings: Opening[];
  stairs?: Stairs[];
  furniture?: Furniture[];
}
/** What lies in a building: like the lists in pripyat.ts, but with a floor, counted from the lowest one as 0. */
export interface Thing<K extends string = string> { kind: K; floor: number; at: Spot; /** For notes and listening posts. */ title?: string; text?: string }

export interface HousePlan {
  name: string;
  /** The front corner on the left, seen from the street, and any place on the same front further right. */
  corner: Spot; along: Spot;
  /** Buildings on the map that this one takes the place of. */
  instead: number[];
  /** Height of one storey, and the height of its ceiling. */
  storey: number; ceiling: number;
  /** How far the ground floor lies above the land. */
  raise?: number;
  /** The first floor in the list is this many storeys above the street; -1 is a cellar. */
  lowest?: number;
  floors: HouseFloor[];
  skin: Surface; tint: Prism['tint'];
  /** Parts without rooms. `low` lifts them off the ground. */
  mass?: { at: Box; high: number; low?: number; skin?: Surface; tint?: Prism['tint']; /** Storeys of flats, with balconies. */ floors?: number }[];
  /** Holes in the roof, over a room without another one above it. Daylight falls in, and nobody can climb up there. */
  breaks?: { floor: number; at: Spot; r: number }[];
  /** Height of the wall that runs around the roof. */
  parapet?: number;
  things?: Thing[];
  /** Letters on the walls and roofs: `at` as everywhere here, `y` above the ground floor, `turn` 0 faces the street. */
  signs?: Omit<Sign, 'base'>[];
  /** Radiation that is only felt on one floor. */
  rays?: { floor: number; at: Spot; radius: number; rate: number }[];
}

export interface Ramp { at: Box; y0: number; y1: number; along: 'u' | 'v'; /** Runs towards smaller numbers. */ back: boolean }
export interface PlacedFloor {
  /** Height of the floor, as the city counts. */
  y: number;
  rooms: HouseRoom[];
  /** Stairs that begin here, and holes that stairs from below have made in this floor. */
  ramps: Ramp[]; holes: Box[];
}
/** A piece of wall between two rooms, or between a room and the street. */
export interface WallPiece {
  a: Spot; b: Spot; thick: number; y0: number; y1: number;
  /** The rooms on its left and right, looking from a to b; null is the street. */
  left: HouseRoom | null; right: HouseRoom | null; floor: number;
}
export interface Pane { a: Spot; b: Spot; y0: number; y1: number; floor: number; room: HouseRoom; outside: boolean }

export interface House {
  plan: HousePlan;
  base: number;
  place(u: number, v: number): Spot;
  local(x: number, z: number): Spot;
  /** The turn that makes a thing face the street. */
  turn: number;
  /** Everything that is not street, on the ground. */
  outline: Box[];
  middle: Spot; reach: number;
  floors: PlacedFloor[];
  walls: WallPiece[];
  panes: Pane[];
  /** Ceilings and roofs between a lower and an upper face. */
  slabs: { at: Box; y0: number; y1: number; floor: number; room: HouseRoom; roof: boolean; /** The torn edge of a hole in it, anywhere inside. */ hole?: Spot[] }[];
  rails: { a: Spot; b: Spot; y0: number; y1: number }[];
}

const has = ([u0, v0, u1, v1]: Box, u: number, v: number, more = 0) => u > u0 - more && u < u1 + more && v > v0 - more && v < v1 + more;
const sorted = (list: number[]) => [...new Set(list)].sort((a, b) => a - b);

/** Cuts holes out of a rectangle, and returns the rectangles that are left. */
export function without(whole: Box, holes: Box[]): Box[] {
  const cuts = holes.filter((h) => h[0] < whole[2] && h[2] > whole[0] && h[1] < whole[3] && h[3] > whole[1]);
  if (!cuts.length) return [whole];
  const clip = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
  const vs = sorted([whole[1], whole[3], ...cuts.flatMap((h) => [clip(h[1], whole[1], whole[3]), clip(h[3], whole[1], whole[3])])]), out: Box[] = [];
  for (let k = 1; k < vs.length; k++) {
    const v = (vs[k - 1] + vs[k]) / 2, row = cuts.filter((h) => v > h[1] && v < h[3]).sort((a, b) => a[0] - b[0]);
    let from = whole[0];
    for (const h of row) { if (h[0] > from) out.push([from, vs[k - 1], h[0], vs[k]]); from = Math.max(from, h[2]); }
    if (from < whole[2]) out.push([from, vs[k - 1], whole[2], vs[k]]);
  }
  return out;
}

/** Height of the floor in a room, above the storey. */
const sunk = (r: HouseRoom, u: number, v: number): number => {
  if (!r.floorAt) return 0;
  const [front, back, along] = r.floorAt, [u0, v0, u1, v1] = r.at, k = along === 'u' ? (u - u0) / (u1 - u0) : (v - v0) / (v1 - v0);
  return front + (back - front) * Math.max(0, Math.min(1, k));
};
export const rampAt = (r: Ramp, u: number, v: number): number => {
  const [u0, v0, u1, v1] = r.at, k = Math.max(0, Math.min(1, r.along === 'u' ? (u - u0) / (u1 - u0) : (v - v0) / (v1 - v0)));
  return r.y0 + (r.y1 - r.y0) * (r.back ? 1 - k : k);
};
/** Height of one floor at a place, or null where there is none. */
export function floorOn(h: House, n: number, u: number, v: number): number | null {
  const f = h.floors[n];
  for (const r of f.ramps) if (has(r.at, u, v, 1e-3)) return rampAt(r, u, v);
  if (f.holes.some((b) => has(b, u, v, -1e-3))) return null;
  let y: number | null = null;
  for (const r of f.rooms) if (!r.hole && has(r.at, u, v, 1e-3)) y = Math.max(y ?? -Infinity, f.y + sunk(r, u, v));
  return y;
}
export const roomOn = (h: House, n: number, u: number, v: number): HouseRoom | null => h.floors[n].rooms.find((r) => has(r.at, u, v, 1e-3)) ?? null;
/** The number of the floor that somebody at this height stands on. At a known place it also knows sunken floors and stairs. */
export function storeyOf(h: House, y: number, u?: number, v?: number): number {
  let n = 0, best = -1;
  h.floors.forEach((f, i) => {
    if (f.y <= y + 1.2) n = i;
    if (u === undefined || v === undefined) return;
    const at = floorOn(h, i, u, v);
    if (at !== null && at <= y + 1.2) best = i;
  });
  return best < 0 ? n : best;
}
export const within = (h: House, u: number, v: number, more = 0): boolean => h.outline.some((b) => has(b, u, v, more));

const OUTER = 0.36, INNER = 0.24;
/** How far walls along the front reach round a corner. */
export const REACH_ROUND = OUTER / 2 - 0.01;

/** Works out where a building stands. `base` is the height of its ground floor. */
export function placeHouse(plan: HousePlan, base: number): House {
  const { corner, along } = plan, long = Math.hypot(along[0] - corner[0], along[1] - corner[1]);
  const du = (along[0] - corner[0]) / long, dz = (along[1] - corner[1]) / long, lowest = plan.lowest ?? 0;
  const place = (u: number, v: number): Spot => [corner[0] + du * u + dz * v, corner[1] + dz * u - du * v];
  const local = (x: number, z: number): Spot => {
    const ox = x - corner[0], oz = z - corner[1];
    return [ox * du + oz * dz, ox * dz - oz * du];
  };
  const floors: PlacedFloor[] = plan.floors.map((f, i) => ({ y: base + (i + lowest) * plan.storey, rooms: f.rooms, ramps: [], holes: [] }));
  plan.floors.forEach((f, i) => {
    for (const s of f.stairs ?? []) {
      const y = floors[i].y;
      floors[i].ramps.push({ at: s.at, y0: y, y1: y + plan.storey, along: s.up[0] as 'u' | 'v', back: s.up[1] === '-' });
      floors[i + 1]?.holes.push(s.at);
    }
  });
  const ground = -lowest, outline = [...plan.floors.slice(ground).flatMap((f) => f.rooms.map((r) => r.at)), ...(plan.mass ?? []).filter((m) => !m.low).map((m) => m.at)];
  const corners = outline.flatMap(([u0, v0, u1, v1]) => [place(u0, v0), place(u1, v0), place(u1, v1), place(u0, v1)]);
  const xs = corners.map((c) => c[0]), zs = corners.map((c) => c[1]);
  const centre: Spot = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const h: House = {
    plan, base, place, local, turn: Math.atan2(-dz, du), outline, middle: centre,
    reach: Math.max(...corners.map((c) => Math.hypot(c[0] - centre[0], c[1] - centre[1]))), floors, walls: [], panes: [], slabs: [], rails: [],
  };
  plan.floors.forEach((_, i) => { buildWalls(h, i); buildSlabs(h, i); });
  for (const b of plan.breaks ?? []) {
    const slab = h.slabs.find((s) => s.roof && s.floor === b.floor && has(s.at, ...b.at, -b.r));
    if (slab) slab.hole = ragged(b.at, b.r, seeded(Math.round(b.at[0] * 31 + b.at[1])));
  }
  return h;
}

function buildWalls(h: House, n: number): void {
  const { plan } = h, f = plan.floors[n], y = h.floors[n].y, top = y + plan.storey;
  // A hall that is taller than one storey also takes its place on the floors above.
  const halls = plan.floors.slice(0, n).flatMap((g, i) => g.rooms.filter((r) => (r.high ?? 0) > plan.storey * (n - i) + 0.5));
  const all = [...f.rooms, ...halls];
  const us = sorted(all.flatMap((r) => [r.at[0], r.at[2]])), vs = sorted(all.flatMap((r) => [r.at[1], r.at[3]]));
  const find = (u: number, v: number) => all.find((r) => has(r.at, u, v)) ?? null;
  const highOf = (r: HouseRoom | null) => (r ? (halls.includes(r) ? h.floors[plan.floors.findIndex((g) => g.rooms.includes(r))].y + r.high! : y + (r.high ?? plan.ceiling)) : -Infinity);

  const line = (at: number, cuts: number[], flip: boolean) => {
    const spot = (c: number): Spot => (flip ? [at, c] : [c, at]);
    let open: { from: number; to: number; left: HouseRoom | null; right: HouseRoom | null } | null = null;
    const end = () => { if (open) wall(spot(open.from), spot(open.to), open.left, open.right); open = null; };
    for (let i = 1; i < cuts.length; i++) {
      const c = (cuts[i - 1] + cuts[i]) / 2;
      // Seen along the line, `left` is on the side of smaller v for walls along u, and of larger u for walls along v.
      const one = flip ? find(at + 0.01, c) : find(c, at - 0.01), two = flip ? find(at - 0.01, c) : find(c, at + 0.01);
      if (one === two || (halls.includes(one!) && !two) || (halls.includes(two!) && !one) || (halls.includes(one!) && halls.includes(two!))) { end(); continue; }
      if (open && open.left === one && open.right === two) open.to = cuts[i];
      else { end(); open = { from: cuts[i - 1], to: cuts[i], left: one, right: two }; }
    }
    end();
  };
  const wall = (a: Spot, b: Spot, left: HouseRoom | null, right: HouseRoom | null) => {
    const flip = a[0] === b[0], axis = flip ? 1 : 0, at = a[1 - axis], from = a[axis], to = b[axis], outer = !left || !right;
    const sky = [left, right].filter((r) => r).every((r) => r!.sky);
    // On a roof only the parapet is left of a wall.
    // Beside a hall there may be another room on the next floor, which brings a wall of its own.
    const low1 = [left, right].find((r) => r && !r.high && !halls.includes(r)), upper = plan.floors[n + 1]?.rooms ?? [], mid = (from + to) / 2;
    const shared = !outer && low1 && [-0.01, 0.01].some((d) => upper.some((r) => (flip ? has(r.at, at + d, mid) && has(low1.at, at + d, mid) : has(r.at, mid, at + d) && has(low1.at, mid, at + d))));
    const high = sky ? y + (plan.parapet ?? 1) : outer ? ((left ?? right)!.high ? Math.max(highOf(left), highOf(right)) + 0.6 : top) : shared ? top : Math.max(highOf(left), highOf(right));
    if (left && right && left.group && left.group === right.group) {
      // One space. Only where the floor drops there is an edge, such as the side of a pool.
      const down = Math.min(0, ...[left, right].flatMap((r) => (r.floorAt ? r.floorAt.slice(0, 2) as number[] : [])));
      if (down < -0.01 && !(left.floorAt && right.floorAt)) h.walls.push({ a, b, thick: INNER, y0: y + down - 0.3, y1: y, left, right, floor: n });
      return;
    }
    const thick = outer ? OUTER : INNER, low = n === 0 || (n === -(plan.lowest ?? 0) && outer) ? y - (plan.lowest && n === 0 ? 0.3 : 1.2) : y - 0.02;
    // Sunken floors need their walls to reach down.
    const deep = Math.min(0, ...[left, right].flatMap((r) => (r?.floorAt ? r.floorAt.slice(0, 2) as number[] : [])));
    const holes = f.openings.filter((o) => Math.abs(o.at[1 - axis] - at) < 0.01 && o.at[axis] > from - 0.01 && o.at[axis] < to + 0.01)
      .map((o) => ({ ...o, from: Math.max(from, o.at[axis] - o.wide / 2), to: Math.min(to, o.at[axis] + o.wide / 2) })).sort((p, q) => p.from - q.from);
    const spot = (c: number): Spot => (flip ? [at, c] : [c, at]);
    const add = (c0: number, c1: number, y0: number, y1: number) => {
      if (c1 - c0 < 0.01 || y1 - y0 < 0.02) return;
      // Walls along u reach round the corners, almost to the far face of the walls they meet.
      const more = flip ? 0 : REACH_ROUND;
      h.walls.push({ a: spot(c0 === from ? c0 - more : c0), b: spot(c1 === to ? c1 + more : c1), thick, y0, y1, left, right, floor: n });
    };
    let done = from;
    for (const o of holes) {
      add(done, o.from, low + deep, high);
      const lintel = Math.min(high, y + (o.high ?? (o.kind === 'door' ? 2.5 : o.kind === 'window' ? 2.5 : 99)));
      const sill = o.kind === 'window' ? o.low ?? 0.95 : 0;
      add(o.from, o.to, low + deep, y + sill);
      add(o.from, o.to, lintel, high);
      if (o.kind === 'window') h.panes.push({ a: spot(o.from), b: spot(o.to), y0: y + sill, y1: lintel, floor: n, room: (left ?? right)!, outside: outer });
      if (o.kind === 'rail') h.rails.push({ a: spot(o.from), b: spot(o.to), y0: y, y1: y + 1.1 });
      done = Math.max(done, o.to);
    }
    add(done, to, low + deep, high);
  };
  for (const v of vs) line(v, us, false);
  for (const u of us) line(u, vs, true);
}

function buildSlabs(h: House, n: number): void {
  const { plan } = h, { rooms, ramps, holes, y } = h.floors[n], above = h.floors[n + 1];
  for (const r of rooms) {
    if (r.sky) continue;
    const up = y + (r.high ?? plan.ceiling), storeys = Math.round((r.high ?? 0) / plan.storey - 0.3), next = r.high && storeys > 0 ? h.floors[n + 1 + storeys] : above;
    // The hole that stairs or a missing floor above have made.
    const gone = [...ramps.map((s) => s.at), ...(next?.rooms ?? []).filter((o) => o.hole).map((o) => o.at)];
    const covered = (b: Box) => !!next?.rooms.some((o) => has(o.at, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2));
    for (const piece of without(r.at, gone)) {
      const cuts = next ? next.rooms.map((o) => o.at) : [];
      // Where a room lies above, the slab is as thick as the space between; elsewhere it is a roof.
      const parts = [...without(piece, cuts).map((at) => ({ at, roof: true })), ...without(piece, without(piece, cuts)).map((at) => ({ at, roof: false }))];
      for (const { at, roof } of parts) h.slabs.push({ at, y0: up, y1: roof || !covered(at) || !next ? up + 0.35 : next.y, floor: n, room: r, roof });
    }
  }
  // Railings around the holes in this floor, except where the stairs arrive and where a wall stands.
  const below = h.floors[n - 1];
  holes.forEach((b, i) => {
    const s = below.ramps[i], [u0, v0, u1, v1] = b, sides: [Spot, Spot, string][] = [[[u0, v0], [u1, v0], 'v0'], [[u0, v1], [u1, v1], 'v1'], [[u0, v0], [u0, v1], 'u0'], [[u1, v0], [u1, v1], 'u1']];
    const arrives = `${s.along}${s.back ? 0 : 1}`;
    for (const [p, q, side] of sides) {
      const mu = (p[0] + q[0]) / 2, mv = (p[1] + q[1]) / 2;
      if (side === arrives || h.walls.some((w) => w.floor === n && Math.abs(w.a[0] - w.b[0]) < 0.01 === (p[0] === q[0]) && distance(w.a, w.b, mu, mv) < 0.05)) continue;
      // The next flight up starts beside this one, and has a railing of its own.
      h.rails.push({ a: p, b: q, y0: y, y1: y + 1.1 });
    }
  });
}

function distance(a: Spot, b: Spot, u: number, v: number): number {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = Math.max(0, Math.min(1, ((u - a[0]) * (b[0] - a[0]) + (v - a[1]) * (b[1] - a[1])) / (l * l)));
  return Math.hypot(u - a[0] - (b[0] - a[0]) * k, v - a[1] - (b[1] - a[1]) * k);
}

/** Length, width and height of furniture that blocks the way. What is left out blocks nothing. */
export const SOLID: Partial<Record<FurnitureKind, [long: number, wide: number, high: number]>> = {
  bed: [0.95, 2, 0.75], cot: [0.7, 1.2, 0.9], desk: [1.3, 0.6, 0.8], counter: [3, 0.8, 1.1], shelf: [2.4, 0.6, 2], trolley: [0.6, 1, 1], piano: [1.5, 1.9, 1.3],
  column: [0.5, 0.5, 9], cabinet: [1.1, 0.5, 1.9], rack: [3.4, 1, 2.2], gurney: [0.75, 2, 0.95], table: [1.4, 0.8, 0.8], lockers: [2, 0.5, 1.9], towers: [1.6, 2.6, 5], tree: [0.4, 0.4, 5],
  machine: [0.9, 0.8, 1.8], fallen: [3.4, 1.4, 1.5], bath: [0.8, 1.8, 0.7], planter: [1.6, 0.6, 0.6], seats: [4, 0.6, 0.85],
  wheelchair: [0.7, 0.9, 0.95],
  daybed: [1.97, 0.85, 0.5], armchair: [0.8, 0.9, 0.9], kitchentable: [1.13, 0.7, 0.8], stove: [0.5, 0.65, 0.86],
  barberchair: [0.76, 1.2, 1.2], officedesk: [1.7, 0.81, 0.7], wallunit: [1.14, 0.5, 1.88], sideboard: [1.1, 0.57, 1.09], sofa: [2.16, 0.7, 0.8], loungechair: [0.85, 0.9, 0.9],
  photoscreen: [1.3, 0.3, 2.1], cardindex: [1.46, 0.86, 0.93], nightstand: [0.5, 0.5, 0.62], openshelf: [1, 0.26, 2.08],
  kidlockers: [2.4, 0.35, 1.35], sinks: [2.4, 0.45, 0.75], phonebooth: [1, 1, 2.25], camera: [0.6, 0.7, 1.5], sewing: [1.1, 0.55, 1.05], dryer: [0.65, 0.8, 1.5], vanity: [1.2, 0.4, 1], coats: [1.8, 0.5, 1.6],
};
/** Things that also come smaller, for children. */
const SMALLER: FurnitureKind[] = ['kitchentable', 'bed'];

/** Everything that stops a body, a look or a shot. */
export function solidsOf(h: House): Prism[] {
  const { plan, place } = h, out: Prism[] = [];
  const box = ([u0, v0, u1, v1]: Box): Spot[] => [place(u0, v0), place(u1, v0), place(u1, v1), place(u0, v1)];
  const solid = (outline: Spot[], y0: number, y1: number, open = false, hop = false) => out.push({ ...block(outline, 0, 0, 'concrete'), y0, y1, base: h.base, open, hop, unseen: true, house: true });
  for (const { a, b, thick: t, y0, y1 } of h.walls) solid(box(a[0] === b[0] ? [a[0] - t / 2, a[1], a[0] + t / 2, b[1]] : [a[0], a[1] - t / 2, b[0], a[1] + t / 2]), y0, y1);
  // Glass that is gone still leaves a frame that nobody climbs through.
  for (const { a, b, y0, y1, floor } of h.panes) if (y0 < h.floors[floor].y + 0.75) solid(box(a[0] === b[0] ? [a[0] - 0.06, a[1], a[0] + 0.06, b[1]] : [a[0], a[1] - 0.06, b[0], a[1] + 0.06]), y0, y1, true);
  for (const { a, b, y0, y1 } of h.rails) solid(box(a[0] === b[0] ? [a[0] - 0.04, a[1], a[0] + 0.04, b[1]] : [a[0], a[1] - 0.04, b[0], a[1] + 0.04]), y0, y1, true);
  for (const s of h.slabs) solid(box(s.at), s.y0, s.y1);
  for (const m of plan.mass ?? []) out.push({ ...block(box(m.at), m.low ?? -2.5, m.high, m.skin ?? plan.skin, m.tint ?? plan.tint, h.base), house: true, floors: m.floors });
  for (const f of h.floors) for (const r of f.ramps) {
    // The space under stairs is closed, and a railing runs up on both sides.
    const [u0, v0, u1, v1] = r.at, N = 10;
    for (let i = 0; i < N; i++) {
      const k0 = i / N, k1 = (i + 1) / N; const part: Box = r.along === 'u' ? [u0 + (u1 - u0) * k0, v0, u0 + (u1 - u0) * k1, v1] : [u0, v0 + (v1 - v0) * k0, u1, v0 + (v1 - v0) * k1];
      const y = Math.min(rampAt(r, part[0], part[1]), rampAt(r, part[2], part[3]));
      if (y - 0.06 > r.y0) solid(box(part), r.y0, y - 0.06);
      for (const side of [0, 1]) {
        const edge: Box = r.along === 'u' ? [part[0], (side ? v1 : v0) - 0.04, part[2], (side ? v1 : v0) + 0.04] : [(side ? u1 : u0) - 0.04, part[1], (side ? u1 : u0) + 0.04, part[3]];
        solid(box(edge), y, y + 1.15, true);
      }
    }
  }
  plan.floors.forEach((f, n) => {
    for (const { kind, at, turn = 0, size = 1, up = 0 } of f.furniture ?? []) {
      const y = (floorOn(h, n, ...at) ?? h.floors[n].y) + up, dims = SOLID[kind];
      if (kind === 'rubble') { const r = 0.95 * size; solid(Array.from({ length: 7 }, (_, i) => place(at[0] + Math.cos(i * 0.9) * r, at[1] + Math.sin(i * 0.9) * r)), y - 0.2, y + 0.95 * size, false, size < 1.4); continue; }
      if (!dims) continue;
      const [long, wide, high] = dims, c = Math.cos(turn), s = Math.sin(turn), hl = (long * (kind === 'counter' || kind === 'shelf' || kind === 'seats' || kind === 'column' || SMALLER.includes(kind) ? size : 1)) / 2, hw = (wide * (kind === 'column' || SMALLER.includes(kind) ? size : 1)) / 2;
      solid([[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([p, q]) => place(at[0] + p * c - q * s, at[1] + p * s + q * c)), y, y + (kind === 'column' ? Math.min(high, (roomOn(h, n, ...at)?.high ?? plan.ceiling)) : high), false, high < 1.4);
    }
  });
  return out;
}

/** The outline on the ground as separate shapes, for the land around it. */
export const footprint = (h: House, more = 0): Spot[][] => h.outline.map(([u0, v0, u1, v1]) => [h.place(u0 - more, v0 - more), h.place(u1 + more, v0 - more), h.place(u1 + more, v1 + more), h.place(u0 - more, v1 + more)]);

