/** What can be searched besides the things that a chapter lists: vehicles, the cabinets of the houses, and furniture along the walls of rooms. */
import { SIZE, type Level, type Vehicle } from '../level/city';
import { floorOn, type Furnishing, type HouseRoom } from '../level/houses';
import type { Spot } from '../level/shapes';
import { seeded } from '../random';
import type { Stash } from './loot';
import type { World } from './world';

const bare = (w: World, kind: Stash['kind'], x: number, z: number, turn: number, y = w.terrain.floorAt(x, z)): Stash => ({ kind, x, z, y, turn, wall: false, loot: null });
/** Whether somebody can stand there, at about this height. */
const free = (w: World, x: number, z: number, y: number): boolean => !w.terrain.isBlocked(x, z, y) && Math.abs(w.terrain.floorAt(x, z, y) - y) < 0.5
  && !w.level.posts.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.3);

type Side = [along: number, out: 'back' | 'right' | 'left'];
/** Where each of them opens: how far towards the front, and on which side. The first one with room before it counts. The nose points to plus z. */
const OPENS: Record<Exclude<Vehicle, 'transformer'>, Side[]> = {
  bus: [[0, 'back'], [-2.6, 'right'], [-2.6, 'left']], truck: [[0, 'back'], [-1.35, 'right'], [-1.35, 'left']],
  engine: [[0, 'back'], [-1.15, 'right'], [-1.15, 'left']], wagon: [[0, 'right'], [0, 'left']],
};

/** Something to open on every vehicle but the cars, which have a boot. */
export function vehicles(w: World): Stash[] {
  const out: Stash[] = [];
  for (const { kind, x, z, turn } of w.level.entities) {
    if (kind === 'boat') {
      // The box with the tackle stands beside it.
      const at = [Math.PI / 2, -Math.PI / 2, 0, Math.PI].map((a) => ({ a: turn + a, x: x + Math.sin(turn + a) * 1.75, z: z + Math.cos(turn + a) * 1.75 })).find((p) => free(w, p.x + Math.sin(p.a), p.z + Math.cos(p.a), w.terrain.floorAt(p.x, p.z)));
      if (at) out.push({ ...bare(w, 'boat', at.x, at.z, at.a), fixed: true });
      continue;
    }
    if (!(kind in OPENS)) continue;
    const { long, wide } = SIZE[kind as Vehicle], places = OPENS[kind as keyof typeof OPENS].map(([along, side]) => {
      const lx = side === 'back' ? 0 : (side === 'right' ? 1 : -1) * (wide / 2 + 0.05), lz = side === 'back' ? -long / 2 - 0.05 : along;
      return bare(w, kind as Vehicle & Stash['kind'], x + Math.cos(turn) * lx + Math.sin(turn) * lz, z - Math.sin(turn) * lx + Math.cos(turn) * lz, turn + (side === 'back' ? Math.PI : side === 'right' ? Math.PI / 2 : -Math.PI / 2));
    });
    const open = (s: Stash) => [-0.6, 0, 0.6].every((k) => free(w, s.x + Math.sin(s.turn) + Math.cos(s.turn) * k, s.z + Math.cos(s.turn) - Math.sin(s.turn) * k, s.y));
    out.push({ ...places.find(open) ?? places[0], fixed: true });
  }
  return out;
}

/** The cabinets and lockers of the houses. They are drawn as things to search, and not with the other furniture. */
export function builtIn(w: World): Stash[] {
  return (w.level.houses ?? []).flatMap((h) => h.plan.floors.flatMap((f, n) => (f.furniture ?? []).flatMap(({ kind, at, turn = 0 }): Stash[] => {
    if (kind !== 'cabinet' && kind !== 'lockers') return [];
    const [x, z] = h.place(...at), y = floorOn(h, n, ...at) ?? h.floors[n].y, a = h.turn + turn, side = kind === 'lockers' ? -0.5 : 0;
    return [{ ...bare(w, kind === 'lockers' ? 'locker' : 'cupboard', x + Math.cos(a) * side, z - Math.sin(a) * side, a, y), fixed: true }];
  })));
}

/** What stands in the rooms of a building, by its name. */
const HOMES: Record<string, Furnishing[]> = {
  Hospital: ['drawers', 'cupboard', 'fridge'], 'Café Pripyat': ['fridge', 'cupboard'], Prometheus: ['cupboard', 'drawers'], 'Music school': ['cupboard', 'drawers', 'wardrobe'],
  'Hotel Polissya': ['wardrobe', 'suitcase', 'drawers'], 'Palace of Culture': ['wardrobe', 'cupboard', 'drawers'], 'Azure pool': ['locker', 'suitcase', 'drawers'], 'School No. 3': ['cupboard', 'drawers'],
  Supermarket: ['fridge', 'cupboard'], 'Block of flats': ['wardrobe', 'drawers'],
  Kindergarten: ['cupboard', 'drawers', 'wardrobe'], 'Post office': ['drawers', 'cupboard', 'locker'], 'Rainbow shop': ['wardrobe', 'drawers', 'cupboard'], 'Services house': ['cupboard', 'drawers', 'wardrobe'], 'Dormitory No. 16': ['wardrobe', 'suitcase', 'drawers'],
  'Garrison school': ['cupboard', 'drawers'], 'Garrison kindergarten': ['wardrobe', 'drawers'], 'Computer hall': ['locker', 'drawers'],
};
/** The same for chapters that take place in one large building. Sewers and pipes have no furniture. */
const WORKS: Record<string, Furnishing[]> = { 'Jupiter Factory': ['locker', 'drawers', 'cupboard'], 'Yaniv Station': ['suitcase', 'drawers', 'cupboard'], 'The Foot': ['locker', 'drawers'], 'Reactor Five': ['locker', 'suitcase'] };
/** Half the width of each, and how far its middle stands from the wall. */
const HALF: Record<Furnishing, number> = { cupboard: 0.52, locker: 0.47, drawers: 0.45, fridge: 0.36, wardrobe: 0.62, suitcase: 0.36 }, DEEP = 0.3;
/** One piece for so many square metres, but at least one in a room and at most two. */
const EACH = 90;

interface Place { kind: Furnishing; x: number; z: number; y: number; turn: number }
/** The rooms never change, so each level is measured only once. */
const known = new WeakMap<Level, Place[]>();

/** Furniture along the walls of the buildings, wherever a piece of wall is free. */
export function furniture(w: World): Stash[] {
  let places = known.get(w.level);
  if (!places) known.set(w.level, (places = measure(w)));
  return places.map(({ kind, x, z, y, turn }) => ({ ...bare(w, kind, x, z, turn, y), wall: true }));
}

function measure(w: World): Place[] {
  const { level, terrain: t } = w, { inside } = level, rnd = seeded(4186), out: Place[] = [];
  const keep: { x: number; z: number; y?: number; r: number }[] = [...w.stashes, ...w.notes, ...w.beacons, w.artefact, level.door, level.exit].map((p) => ({ x: p.x, z: p.z, y: (p as { y?: number }).y, r: 1.7 }));
  if (inside) {
    const { plan } = inside, near = (list: { at: Spot }[], r: number) => { for (const { at: [x, z] } of list) keep.push({ x, z, r }); };
    near(plan.props, 1.7); near(plan.exits, 2.2); near(plan.links, 2.6); near(plan.links.map((l) => ({ at: l.to })), 2.2); near(plan.ghosts, 1.6); near(plan.wells ?? [], 2);
    near(level.source.tasks?.switches ?? [], 2); near(level.source.devices ?? [], 2);
  }
  /** One piece against one side of a room, or null where there is no room for it. */
  const against = (kind: Furnishing, [ax, az]: Spot, [bx, bz]: Spot, [mx, mz]: Spot, y: number): Place | null => {
    const long = Math.hypot(bx - ax, bz - az), half = HALF[kind];
    if (long < half * 2 + 1.4) return null;
    const dx = (bx - ax) / long, dz = (bz - az) / long, k = half + 0.4 + rnd() * (long - half * 2 - 0.8), px = ax + dx * k, pz = az + dz * k;
    // Out of the wall and into the room.
    const s = (mx - px) * -dz + (mz - pz) * dx > 0 ? 1 : -1, nx = -dz * s, nz = dx * s, FROM = 1.15;
    let wall = 0;
    for (const e of [-half - 0.3, 0, half + 0.3]) for (const high of [0.25, 1, 1.75]) {
      const hit = t.raycast(px + dx * e + nx * FROM, y + high, pz + dz * e + nz * FROM, -nx, 0, -nz, FROM + 0.4);
      if (!hit || hit.t < FROM - 0.35 || (wall && Math.abs(hit.t - wall) > 0.05)) return null;
      wall ||= hit.t;
    }
    const d = FROM - wall + DEEP, x = px + nx * d, z = pz + nz * d;
    if (keep.some((p) => Math.hypot(p.x - x, p.z - z) < p.r && Math.abs((p.y ?? y) - y) < 2) || level.posts.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + half + 0.2)) return null;
    if (t.isBlocked(x, z, y) || ![0.8, 1.3].every((o) => free(w, x + nx * o, z + nz * o, y))) return null;
    if (inside && inside.roomAt(x, z) === null) return null;
    return { kind, x, z, y: t.floorAt(x, z, y), turn: Math.atan2(nx, nz) };
  };
  const fill = (kinds: Furnishing[], corners: Spot[], area: number, y: number) => {
    const many = Math.min(2, Math.ceil(area / EACH)), mid: Spot = [(corners[0][0] + corners[2][0]) / 2, (corners[0][1] + corners[2][1]) / 2];
    for (let i = 0, tries = 0; i < many && tries < 14; tries++) {
      const side = Math.floor(rnd() * 4), at = against(kinds[Math.floor(rnd() * kinds.length)], corners[side], corners[(side + 1) % 4], mid, y);
      if (!at) continue;
      out.push(at);
      keep.push({ ...at, r: 2.2 });
      i++;
    }
  };
  for (const h of level.houses ?? []) h.floors.forEach((f) => {
    for (const r of f.rooms as HouseRoom[]) {
      const [u0, v0, u1, v1] = r.at, kinds = r.holds ?? HOMES[h.plan.name];
      if (kinds?.length && !r.sky && !r.hole && !r.floorAt) fill(kinds, [h.place(u0, v0), h.place(u1, v0), h.place(u1, v1), h.place(u0, v1)], (u1 - u0) * (v1 - v0), f.y);
    }
  });
  const kinds = level.source.act ? undefined : WORKS[w.level.source.name];
  if (kinds && inside) for (const r of inside.rooms) {
    const [x0, z0, x1, z1] = r.at;
    // The great halls have many small rooms, and half of them are enough.
    if (rnd() < 0.5 && !r.stairs && !r.water && !r.long && !r.air) fill(kinds, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], (x1 - x0) * (z1 - z0), r.y);
  }
  return reached(w, out);
}

/** Leaves out what stands in a room that nobody can get into. */
function reached(w: World, places: Place[]): Place[] {
  const { terrain: t, level } = w, shut = t.doorShut, bars = t.barred.slice();
  t.doorShut = false;
  // Where nothing has to be done first, only what is open from the start counts.
  if (level.source.tasks || level.houses?.length) t.barred.fill(false);
  const ways = [level.source.start.at, ...(level.source.south === 'five' ? [] : level.inside?.plan.links ?? []).map((l) => l.to)].map(([x, z]) => t.distancesTo(x, z, [], 60000));
  const out = places.filter((p) => ways.some((dist) => t.nextStep(p.x, p.z, dist, level.inside ? undefined : p.y)));
  t.doorShut = shut;
  bars.forEach((b, i) => { t.barred[i] = b; });
  return out;
}
