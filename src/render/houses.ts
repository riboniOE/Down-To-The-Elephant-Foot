/** Draws the buildings that can be walked into. Rooms are built floor by floor when somebody comes near. */
import * as THREE from 'three';
import { REACH_ROUND, floorOn, rampAt, roomOn, storeyOf, within, without, type Furniture, type House, type HouseRoom, type Lining, type RealKind } from '../level/houses';
import { middle, turning, type Spot, type Surface } from '../level/shapes';
import { workshop, type Made } from './furniture';
import { daylit, linings, shards } from './linings';
import { model, roomly, type Name } from './library';
import { isReal, many, realModels, type Real } from './models';
import { TILE } from './textures';

type P3 = [number, number, number];
type Box = [number, number, number, number];
/** Rooms are drawn within this distance of a building, and prepared a little earlier. */
const NEAR = 78, READY = 118;
/** The haze has swallowed a building at this distance. */
const LOST = 540;
/** Lit surfaces are cut into pieces of this size, because their light is kept at the corners. */
const PATCH = 2.4;

/** Triangles with the daylight at every corner. */
class Lit {
  readonly position: number[] = []; readonly normal: number[] = []; readonly uv: number[] = []; readonly lit: number[] = []; readonly color: number[] = [];

  /** Four corners in any order round the edge; `n` says which way it faces. */
  quad(p: P3[], n: P3, uv: [number, number][], lit: number[], tint = 1): void {
    const [a, b, , d] = p, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    const front = (uy * wz - uz * wy) * n[0] + (uz * wx - ux * wz) * n[1] + (ux * wy - uy * wx) * n[2] > 0;
    // Cut along the diagonal whose ends are more alike, or the light shows a zigzag.
    const odd = Math.abs(lit[0] - lit[2]) > Math.abs(lit[1] - lit[3]);
    for (const i of odd ? (front ? [0, 1, 3, 1, 2, 3] : [0, 3, 1, 1, 3, 2]) : (front ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2])) {
      this.position.push(...p[i]); this.normal.push(...n); this.uv.push(...uv[i]); this.lit.push(lit[i]); this.color.push(tint, tint, tint);
    }
  }

  /** Three corners in any order; `n` says which way they face. */
  tri(p: P3[], n: P3, uv: [number, number][], lit: number[], tint = 1): void {
    const [a, b, c] = p, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const front = (uy * wz - uz * wy) * n[0] + (uz * wx - ux * wz) * n[1] + (ux * wy - uy * wx) * n[2] > 0;
    for (const i of front ? [0, 1, 2] : [0, 2, 1]) {
      this.position.push(...p[i]); this.normal.push(...n); this.uv.push(...uv[i]); this.lit.push(lit[i]); this.color.push(tint, tint, tint);
    }
  }

  /** Adds a finished shape, all of it in the same light. */
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, lit: number): void {
    const whole = g.index ? g.toNonIndexed() : g.clone();
    whole.applyMatrix4(m);
    const [p, n, t] = ['position', 'normal', 'uv'].map((k) => whole.getAttribute(k).array);
    for (const v of p) this.position.push(v);
    for (const v of n) this.normal.push(v);
    for (const v of t) this.uv.push(v);
    for (let i = 0; i < p.length / 3; i++) this.lit.push(lit);
    whole.dispose();
    g.dispose();
  }

  mesh(material: THREE.Material, coloured = false): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('lit', new THREE.Float32BufferAttribute(this.lit, 1));
    if (coloured) g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = m.castShadow = !(material instanceof THREE.MeshBasicMaterial);
    return m;
  }
}

/** A hole that lets daylight into a room. (nu, nv) points into the room. */
interface Source { u: number; y: number; v: number; nu: number; nv: number; /** Up and down: -1 for a hole in the roof. */ ny?: number; area: number; power: number }

/** Works out how much of the sky each room sees. */
class Daylight {
  private readonly sources = new Map<HouseRoom, Source[]>();

  constructor(private readonly h: House) {
    const { plan, floors } = h, bright = new Map<HouseRoom, number>(), links: { from: HouseRoom; to: HouseRoom; s: Source }[] = [];
    const size = (r: HouseRoom) => (r.at[2] - r.at[0]) * (r.at[3] - r.at[1]);
    const give = (r: HouseRoom, s: Source) => {
      for (const o of r.group ? plan.floors.flatMap((f) => f.rooms.filter((q) => q.group === r.group)) : [r]) this.sources.set(o, [...this.sources.get(o) ?? [], s]);
    };
    plan.floors.forEach((f, n) => {
      const find = (u: number, v: number) => roomOn(h, n, u, v) ?? this.hall(n, u, v);
      for (const o of f.openings) {
        const [u, v] = o.at, low = o.kind === 'window' ? o.low ?? 0.95 : 0, high = Math.min(o.high ?? 2.6, 9);
        for (const [du, dv] of [[1, 0], [0, 1]]) {
          const a = find(u - du * 0.4, v - dv * 0.4), b = find(u + du * 0.4, v + dv * 0.4);
          if (a === b) continue;
          const base: Source = { u, v, y: floors[n].y + (low + high) / 2, nu: du, nv: dv, area: o.wide * (high - low), power: 1 };
          for (const [to, from, k] of [[b, a, 1], [a, b, -1]] as const) {
            if (!to || to.sky) continue;
            const s = { ...base, nu: du * k, nv: dv * k };
            if (!from || from.sky) { give(to, s); bright.set(to, (bright.get(to) ?? 0) + (s.area * 2.6) / size(to)); } else links.push({ from, to, s });
          }
          break;
        }
      }
    });
    for (const { hole, room, y0, at: [u0, v0, u1, v1] } of h.slabs) if (hole) {
      const [u, v] = middle(hole), area = Math.abs(turning(hole)) / 2;
      give(room, { u, v, y: y0, nu: 0, nv: 0, ny: -1, area, power: 1.6 });
      bright.set(room, (bright.get(room) ?? 0) + (area * 2.6) / ((u1 - u0) * (v1 - v0)));
    }
    // Light that has already crossed one room is weaker in the next.
    for (const { from, to, s } of links) {
      const power = Math.min(0.75, bright.get(from) ?? 0) * 0.7;
      if (power > (bright.get(to) ?? 0) * 0.8) give(to, { ...s, power });
    }
  }

  /** The hall from a floor below that reaches up here. */
  private hall(n: number, u: number, v: number): HouseRoom | null {
    const { plan } = this.h;
    for (let i = 0; i < n; i++) for (const r of plan.floors[i].rooms) if ((r.high ?? 0) > plan.storey * (n - i) + 0.5 && u > r.at[0] && u < r.at[2] && v > r.at[1] && v < r.at[3]) return r;
    return null;
  }

  at(room: HouseRoom, u: number, y: number, v: number, nu: number, ny: number, nv: number): number {
    if (room.sky) return 1;
    let sum = room.dim ?? 0.3;
    for (const s of this.sources.get(room) ?? []) {
      const du = s.u - u, dy = s.y - y, dv = s.v - v, d2 = du * du + dy * dy + dv * dv, d = Math.sqrt(d2) || 1;
      const out = Math.max(0, -(du * s.nu + dy * (s.ny ?? 0) + dv * s.nv) / d), here = Math.max(0, (du * nu + dy * ny + dv * nv) / d);
      sum += (s.power * s.area * (0.18 + out * 0.82) * (0.3 + here * 0.7)) / (d2 + 3) * 1.7;
    }
    return Math.min(1.15, sum);
  }
}

const cut = (from: number, to: number, step: number): number[] => { const n = Math.max(1, Math.ceil((to - from) / step - 0.01)); return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n); };

/** The triangles of a rectangle with a hole in it. Its sides are cut where its neighbours are, so that the light meets. */
function pierced([u0, v0, u1, v1]: Box, hole: Spot[], step = Infinity): Spot[][] {
  const us = step < Infinity ? cut(u0, u1, step) : [u0, u1], vs = step < Infinity ? cut(v0, v1, step) : [v0, v1];
  const edge: Spot[] = [...us.slice(0, -1).map((u): Spot => [u, v0]), ...vs.slice(0, -1).map((v): Spot => [u1, v]), ...us.slice(1).reverse().map((u): Spot => [u, v1]), ...vs.slice(1).reverse().map((v): Spot => [u0, v])];
  const all = [...edge, ...hole], plane = (ring: Spot[]) => ring.map(([u, v]) => new THREE.Vector2(u, v));
  return THREE.ShapeUtils.triangulateShape(plane(edge), [plane(hole)]).map((f) => f.map((i) => all[i]));
}

/** Which model from the library stands for which furniture. */
const OF: Partial<Record<Furniture['kind'], Name>> = { bed: 'bed', cot: 'cot', gurney: 'gurney', piano: 'piano', seats: 'seats', shelf: 'shelf', masks: 'mask', globe: 'globe', desk: 'schooldesk', chair: 'schoolchair', wheelchair: 'wheelchair', projector: 'projector' };
const FURNITURE = [...new Set(Object.values(OF))];
/** These have never followed their `size`. */
const ONE_SIZE: Furniture['kind'][] = ['cot', 'gurney', 'piano', 'globe'];

export interface HousesView {
  root: THREE.Group;
  update(x: number, y: number, z: number, reach?: number): void;
}

export function buildHouses(houses: House[], surfaces: Record<Surface, THREE.MeshLambertMaterial>): HousesView {
  const root = new THREE.Group(), lined = linings(), shop = workshop(), real = realModels(houses);
  const broken = daylit(new THREE.MeshLambertMaterial({ map: shards(), color: 0x6a7470, alphaTest: 0.5, side: THREE.DoubleSide }));
  const blind = new THREE.MeshLambertMaterial({ color: 0x171b1c, vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }), wood = shop.materials.pale;
  // One invisible scrap of every material, so that all of them are ready before the game begins.
  const scrap = new THREE.Group();
  for (const m of [...Object.values(lined).map((l) => l.material), ...Object.values(shop.materials), ...Object.values(real).flat().map((p) => p.material), ...FURNITURE.flatMap((name) => (model(name) ?? []).map((p) => roomly(p.material))), broken]) {
    const t = new Lit();
    t.quad([[0, 0, 0], [0.01, 0, 0], [0.01, 0.01, 0], [0, 0.01, 0]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1, 1]);
    scrap.add(t.mesh(m));
  }
  scrap.visible = false;
  root.add(scrap);

  const views = houses.map((h) => {
    const shell = drawShell(h, surfaces, wood), dark = drawBlinds(h, blind), rooms = new THREE.Group(), light = new Daylight(h);
    root.add(shell, dark, rooms);
    return { h, shell, dark, rooms, light, floors: [] as THREE.Group[] };
  });
  return {
    root,
    update(x, y, z, reach = 1) {
      // One floor at a time, so that nobody notices. The nearest building comes first.
      const away = (h: House) => Math.hypot(h.middle[0] - x, h.middle[1] - z) - h.reach;
      const next = views.filter((w) => w.floors.length < w.h.floors.length && away(w.h) < READY).sort((a, b) => away(a.h) - away(b.h))[0];
      for (const w of views) {
        const { h } = w, d = away(h);
        w.shell.visible = d < LOST * reach;
        if (w === next) {
          const g = drawFloor(h, w.floors.length, w.light, lined, broken, shop, real);
          w.floors.push(g);
          w.rooms.add(g);
        }
        const near = d < NEAR && w.floors.length === h.floors.length;
        w.rooms.visible = near;
        w.dark.visible = !near && d < LOST * reach;
        if (!near) continue;
        // From inside, only the floors that can be seen through the stairwell are drawn.
        const [u, v] = h.local(x, z), home = within(h, u, v) ? storeyOf(h, y - 1.5, u, v) : -1, lowest = -(h.plan.lowest ?? 0);
        w.floors.forEach((g, n) => { g.visible = home < 0 ? n >= lowest : Math.abs(n - home) < 2 || linked(h, home, n) || (h.plan.floors[n].rooms.some((r) => (r.high ?? 0) > h.plan.storey * 1.5) && n < home); });
      }
    },
  };
}

/** Whether stairs lead all the way from one floor to another. Beside such a stairwell one can look past several floors. */
function linked(h: House, a: number, b: number): boolean {
  for (let n = Math.min(a, b); n < Math.max(a, b); n++) if (!h.floors[n].ramps.length) return false;
  return true;
}

/** Everything that is seen from the street: walls, roofs and window frames. */
function drawShell(h: House, surfaces: Record<Surface, THREE.MeshLambertMaterial>, wood: THREE.Material): THREE.Group {
  const { plan, place, base } = h, g = new THREE.Group(), skins = new Map<Surface, Lit>(), frames = new Lit();
  const skin = (s: Surface) => { let t = skins.get(s); if (!t) skins.set(s, (t = new Lit())); return t; };
  const at = (u: number, v: number, y: number): P3 => { const [x, z] = place(u, v); return [x, y, z]; };
  const way = (du: number, dv: number): P3 => { const a = place(0, 0), b = place(du, dv); return [b[0] - a[0], 0, b[1] - a[1]]; };
  const tone = plan.tint[0];
  for (const { a, b, thick, y0, y1, left, right } of h.walls) {
    const flip = a[0] === b[0], line = flip ? a[0] : a[1], from = flip ? a[1] : a[0], to = flip ? b[1] : b[0];
    const spot = (c: number, off: number): Spot => (flip ? [line + off, c] : [c, line + off]);
    for (const side of [-1, 1]) {
      const room = (side < 0) === flip ? right : left, off = (side * thick) / 2;
      if (room && !room.sky) continue;
      const surface: Surface = room ? 'concrete' : plan.skin, [tw, th] = TILE[surface], t = skin(surface), n = way(flip ? side : 0, flip ? 0 : side);
      const cuts = [y0, ...[base + 1.2].filter((y) => y > y0 && y < y1), y1];
      for (let i = 1; i < cuts.length; i++) {
        const [p, q] = [cuts[i - 1], cuts[i]], shade = (y: number) => (y < base + 0.6 && !room ? 0.6 : 1);
        const corners = [[from, p], [to, p], [to, q], [from, q]];
        t.quad(corners.map(([c, y]) => at(...spot(c, off), y)), n, corners.map(([c, y]) => [c / tw, (y - base) / th]), [1, 1, 1, 1], tone * (shade(p) + shade(q)) / 2);
      }
    }
    // The top of walls that end under the sky, and the insides of the holes in the outer walls.
    const c = skin('concrete'), h2 = thick / 2, up = !left || !right || left.sky || right.sky;
    if (!up) continue;
    c.quad([at(...spot(from, -h2), y1), at(...spot(to, -h2), y1), at(...spot(to, h2), y1), at(...spot(from, h2), y1)], [0, 1, 0], [[from / 3, 0], [to / 3, 0], [to / 3, 0.1], [from / 3, 0.1]], [1, 1, 1, 1], tone * 0.8);
    c.quad([at(...spot(from, -h2), y0), at(...spot(to, -h2), y0), at(...spot(to, h2), y0), at(...spot(from, h2), y0)], [0, -1, 0], [[from / 3, 0], [to / 3, 0], [to / 3, 0.1], [from / 3, 0.1]], [1, 1, 1, 1], tone * 0.5);
    for (const [e, k] of [[from, -1], [to, 1]]) c.quad([at(...spot(e, -h2), y0), at(...spot(e, h2), y0), at(...spot(e, h2), y1), at(...spot(e, -h2), y1)], way(flip ? 0 : k, flip ? k : 0), [[0, y0 / 3], [0.1, y0 / 3], [0.1, y1 / 3], [0, y1 / 3]], [1, 1, 1, 1], tone * 0.75);
  }
  for (const { at: [u0, v0, u1, v1], y0, y1, roof, hole } of h.slabs) if (roof) {
    if (hole) {
      const t = skin('concrete'), [mu, mv] = middle(hole);
      for (const f of pierced([u0, v0, u1, v1], hole)) skin('roof').tri(f.map(([u, v]) => at(u, v, y1)), [0, 1, 0], f.map(([u, v]) => [u / 3, v / 3]), [1, 1, 1], 0.9);
      // The torn edge, and the bars that held it together.
      hole.forEach(([pu, pv], i) => {
        const [qu, qv] = hole[(i + 1) % hole.length], l = Math.hypot(qu - pu, qv - pv), s = (qv - pv) * (mu - pu) - (qu - pu) * (mv - pv) > 0 ? 1 : -1;
        t.quad([at(pu, pv, y0), at(qu, qv, y0), at(qu, qv, y1), at(pu, pv, y1)], way(((qv - pv) / l) * s, (-(qu - pu) / l) * s), [[0, 0], [l / 3, 0], [l / 3, 0.12], [0, 0.12]], [1, 1, 1, 1], 0.95);
        const d = Math.hypot(mu - pu, mv - pv), k = (0.45 + ((i * 7) % 5) * 0.14) / d, [eu, ev] = [pu + (mu - pu) * k, pv + (mv - pv) * k], y = (y0 + y1) / 2, w = 0.025;
        const nu = (-(mv - pv) / d) * w, nv = ((mu - pu) / d) * w;
        for (const f of [1, -1]) skin('metal').quad([at(pu - nu, pv - nv, y), at(eu - nu, ev - nv, y - 0.08), at(eu + nu, ev + nv, y - 0.08), at(pu + nu, pv + nv, y)], [0, f, 0], [[0, 0], [0.4, 0], [0.4, 0.05], [0, 0.05]], [1, 1, 1, 1], 0.45);
      });
      continue;
    }
    skin('roof').quad([at(u0, v0, y1), at(u1, v0, y1), at(u1, v1, y1), at(u0, v1, y1)], [0, 1, 0], [[u0 / 3, v0 / 3], [u1 / 3, v0 / 3], [u1 / 3, v1 / 3], [u0 / 3, v1 / 3]], [1, 1, 1, 1], 0.9);
  }
  // A roof that can be climbed is a room under the sky. It is seen from afar like any other roof, so it cannot wait for the rooms.
  for (const { y, rooms, holes } of h.floors) for (const r of rooms) if (r.sky) for (const [u0, v0, u1, v1] of without(r.at, holes))
    skin('roof').quad([at(u0, v0, y + 0.004), at(u1, v0, y + 0.004), at(u1, v1, y + 0.004), at(u0, v1, y + 0.004)], [0, 1, 0], [[u0 / 3, v0 / 3], [u1 / 3, v0 / 3], [u1 / 3, v1 / 3], [u0 / 3, v1 / 3]], [1, 1, 1, 1], 0.9);
  // Wooden frames, seen from both sides.
  for (const { a, b, y0, y1, outside } of h.panes) if (outside) {
    const flip = a[0] === b[0], line = flip ? a[0] : a[1], from = flip ? a[1] : a[0], to = flip ? b[1] : b[0], n = way(flip ? 1 : 0, flip ? 0 : 1), W = 0.07;
    const bar = (c0: number, c1: number, p: number, q: number) => {
      const four = [[c0, p], [c1, p], [c1, q], [c0, q]].map(([c, y]) => at(...((flip ? [line, c] : [c, line]) as Spot), y));
      for (const s of [1, -1]) frames.quad(four, [n[0] * s, 0, n[2] * s], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]], [0.9, 0.9, 0.9, 0.9]);
    };
    bar(from, to, y0, y0 + W); bar(from, to, y1 - W, y1); bar(from, from + W, y0, y1); bar(to - W, to, y0, y1);
    const n2 = Math.max(1, Math.round((to - from) / 1.4));
    for (let i = 1; i < n2; i++) { const c = from + ((to - from) * i) / n2; bar(c - W / 2, c + W / 2, y0, y1); }
    if (y1 - y0 > 1.4) for (let y = y1 - 0.6; y > y0 + 0.6; y -= 1.9) bar(from, to, y - W / 2, y + W / 2);
  }
  for (const [s, t] of skins) g.add(t.mesh(surfaces[s], true));
  if (frames.position.length) g.add(frames.mesh(wood));
  return g;
}

/** Black windows, for as long as the rooms behind them are not drawn. They fill the same plane as the frames, so their material sets them back a little. */
function drawBlinds(h: House, material: THREE.Material): THREE.Group {
  const t = new Lit(), g = new THREE.Group();
  h.panes.forEach(({ a, b, y0, y1, outside }, i) => {
    if (!outside) return;
    const corner = (p: Spot, y: number): P3 => { const [x, z] = h.place(...p); return [x, y, z]; };
    const four = [corner(a, y0), corner(b, y0), corner(b, y1), corner(a, y1)], d = [four[1][0] - four[0][0], four[1][2] - four[0][2]], l = Math.hypot(d[0], d[1]) || 1, k = 0.7 + ((i * 37) % 11) * 0.09;
    for (const s of [1, -1]) t.quad(four, [(-d[1] / l) * s, 0, (d[0] / l) * s], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1, 1], k);
  });
  // From above, the holes in the roof are as dark as the windows.
  for (const { hole, y0 } of h.slabs) if (hole) {
    const us = hole.map((p) => p[0]), vs = hole.map((p) => p[1]), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    t.quad(([[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as Spot[]).map((p) => { const [x, z] = h.place(...p); return [x, y0, z]; }), [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [1, 1, 1, 1], 1);
  }
  if (t.position.length) g.add(t.mesh(material, true));
  return g;
}

function drawFloor(h: House, n: number, light: Daylight, lined: ReturnType<typeof linings>, broken: THREE.Material, shop: ReturnType<typeof workshop>, real: Real): THREE.Group {
  const { plan, place } = h, floor = h.floors[n], { y } = floor, out = new Map<THREE.Material, Lit>();
  const into = (m: THREE.Material) => { let t = out.get(m); if (!t) out.set(m, (t = new Lit())); return t; };
  const at = (u: number, v: number, py: number): P3 => { const [x, z] = place(u, v); return [x, py, z]; };
  const zero = place(0, 0), way = (du: number, dv: number): P3 => { const b = place(du, dv); return [b[0] - zero[0], 0, b[1] - zero[1]]; };
  /** A flat piece in (u, v), cut up small for the light. */
  const level = (room: HouseRoom, [u0, v0, u1, v1]: Box, lining: Lining, up: boolean, height: (u: number, v: number) => number) => {
    const { material, metres: [mw, mh] } = lined[lining], t = into(material), us = cut(u0, u1, PATCH), vs = cut(v0, v1, PATCH), s = up ? 1 : -1;
    const lit = us.map((u) => vs.map((v) => light.at(room, Math.max(u0 + 0.2, Math.min(u1 - 0.2, u)), height(u, v), Math.max(v0 + 0.2, Math.min(v1 - 0.2, v)), 0, s, 0)));
    for (let i = 1; i < us.length; i++) for (let k = 1; k < vs.length; k++) {
      const four = [[i - 1, k - 1], [i, k - 1], [i, k], [i - 1, k]];
      t.quad(four.map(([a, b]) => at(us[a], vs[b], height(us[a], vs[b]))), [0, s, 0], four.map(([a, b]) => [us[a] / mw, vs[b] / mh]), four.map(([a, b]) => lit[a][b]));
    }
  };
  /** An upright piece. */
  const upright = (room: HouseRoom, a: Spot, b: Spot, y0: number, y1: number, nu: number, nv: number, lining: Lining, foot: number) => {
    const { material, metres: [mw, mh] } = lined[lining], t = into(material), l = Math.hypot(b[0] - a[0], b[1] - a[1]), cs = cut(0, l, PATCH), ys = cut(y0, y1, 1.8), dir = way(nu, nv);
    const spot = (c: number): Spot => [a[0] + ((b[0] - a[0]) * c) / l, a[1] + ((b[1] - a[1]) * c) / l], from = a[0] !== b[0] ? a[0] : a[1];
    const lit = cs.map((c) => { const [u, v] = spot(c); return ys.map((py) => light.at(room, u + nu * 0.05, py, v + nv * 0.05, nu, 0, nv)); });
    for (let i = 1; i < cs.length; i++) for (let k = 1; k < ys.length; k++) {
      const four = [[i - 1, k - 1], [i, k - 1], [i, k], [i - 1, k]];
      t.quad(four.map(([p, q]) => at(...spot(cs[p]), ys[q])), dir, four.map(([p, q]) => [(from + cs[p]) / mw, Math.min((ys[q] - foot) / mh, 40)]), four.map(([p, q]) => lit[p][q]));
    }
  };

  for (const { a, b, thick, y0, y1, left, right, floor: on } of h.walls) {
    if (on !== n) continue;
    const flip = a[0] === b[0], dir = flip ? b[1] - a[1] : b[0] - a[0], h2 = thick / 2;
    for (const side of [-1, 1]) {
      const room = (side < 0) === flip ? right : left;
      if (!room || room.sky || dir <= 0) continue;
      // Walls along the front reach round the corners. Where a thin wall ends at one, the lining must not come out on its other side.
      const tucked = (u: number, s: number) => (!flip && h.walls.some((w) => w.floor === n && w.a[0] === w.b[0] && w.thick < thick && Math.abs(u - s * REACH_ROUND - w.a[0]) < 0.001 && w.a[1] < a[1] + 0.01 && w.b[1] > a[1] - 0.01) ? u - s * (REACH_ROUND - 0.1) : u);
      const off = side * h2, [p, q]: Spot[] = flip ? [[a[0] + off, a[1]], [b[0] + off, b[1]]] : [[tucked(a[0], -1), a[1] + off], [tucked(b[0], 1), b[1] + off]];
      upright(room, p, q, y0, y1, flip ? side : 0, flip ? 0 : side, room.wall ?? 'whitewash', y);
    }
    const inner = left && !left.sky ? left : right && !right.sky ? right : null;
    if (!inner) continue;
    // The narrow faces around doors and windows.
    const { material } = lined[left && right ? inner.wall ?? 'whitewash' : 'plaster'], t = into(material), k = light.at(inner, a[0] + (flip ? -h2 * 2 : dir / 2), (y0 + y1) / 2, a[1] + (flip ? dir / 2 : -h2 * 2), 0, 1, 0);
    const spot = (c: number, o: number): Spot => (flip ? [a[0] + o, a[1] + c] : [a[0] + c, a[1] + o]), lit = [k, k, k, k];
    if (left && right) {
      for (const [e, s] of [[0, -1], [dir, 1]]) t.quad([at(...spot(e, -h2), y0), at(...spot(e, h2), y0), at(...spot(e, h2), y1), at(...spot(e, -h2), y1)], way(flip ? 0 : s, flip ? s : 0), [[0, 0], [0.08, 0], [0.08, 0.8], [0, 0.8]], lit);
      if (y0 > y + 0.5) t.quad([at(...spot(0, -h2), y0), at(...spot(dir, -h2), y0), at(...spot(dir, h2), y0), at(...spot(0, h2), y0)], [0, -1, 0], [[0, 0.7], [dir / 3, 0.7], [dir / 3, 0.78], [0, 0.78]], lit);
      if (y1 < y + 2.2) t.quad([at(...spot(0, -h2), y1), at(...spot(dir, -h2), y1), at(...spot(dir, h2), y1), at(...spot(0, h2), y1)], [0, 1, 0], [[0, 0.7], [dir / 3, 0.7], [dir / 3, 0.78], [0, 0.78]], lit);
    }
  }
  for (const r of floor.rooms) {
    if (r.hole || r.sky) continue;
    const height = (u: number, v: number) => {
      if (!r.floorAt) return y + 0.004;
      const [front, back, along] = r.floorAt, k = along === 'u' ? (u - r.at[0]) / (r.at[2] - r.at[0]) : (v - r.at[1]) / (r.at[3] - r.at[1]);
      return y + front + (back - front) * k;
    };
    for (const piece of without(r.at, floor.holes)) level(r, piece, r.floor ?? 'lino', true, height);
  }
  for (const s of h.slabs) if (s.floor === n) {
    const lining = s.room.wall === 'raw' ? 'raw' : s.room.wall === 'wood' ? 'wood' : 'whitewash';
    if (!s.hole) { level(s.room, s.at, lining, false, () => s.y0); continue; }
    // Only the middle of the ceiling is torn. The strips around it are like any other.
    const us = s.hole.map((p) => p[0]), vs = s.hole.map((p) => p[1]), [a0, b0, a1, b1] = s.at;
    const torn: Box = [Math.max(a0, Math.min(...us) - 1), Math.max(b0, Math.min(...vs) - 1), Math.min(a1, Math.max(...us) + 1), Math.min(b1, Math.max(...vs) + 1)];
    for (const strip of without(s.at, [torn])) level(s.room, strip, lining, false, () => s.y0);
    const { material, metres: [mw, mh] } = lined[lining];
    for (const f of pierced(torn, s.hole, PATCH)) into(material).tri(f.map(([u, v]) => at(u, v, s.y0)), [0, -1, 0], f.map(([u, v]) => [u / mw, v / mh]), f.map(([u, v]) => light.at(s.room, u, s.y0, v, 0, -1, 0)));
    debris(s.room, s.hole);
  }
  /** What fell in: flat pieces on the floor below the hole, low enough to step over. */
  function debris(r: HouseRoom, hole: Spot[]): void {
    const [mu, mv] = middle(hole), t = into(lined.raw.material);
    hole.forEach(([hu, hv], i) => {
      const odd = (k: number) => Math.abs(Math.sin(i * 12.9 + k * 78.2 + mu) * 9137) % 1, k = 0.15 + odd(1) * 0.75, u = mu + (hu - mu) * k, v = mv + (hv - mv) * k;
      const g = new THREE.BoxGeometry(0.3 + odd(2) * 0.9, 0.07 + odd(3) * 0.12, 0.25 + odd(4) * 0.6), [x, z] = place(u, v);
      t.add(g, new THREE.Matrix4().compose(new THREE.Vector3(x, y + 0.08, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((odd(5) - 0.5) * 0.25, odd(6) * 6, (odd(7) - 0.5) * 0.25)), new THREE.Vector3(1, 1, 1)), Math.min(1.1, light.at(r, u, y + 0.2, v, 0, 1, 0)));
    });
  }

  const steel = lined.raw.material, stone = lined.stone, room = (u: number, v: number) => roomOn(h, n, u, v) ?? floor.rooms[0];
  for (const r of floor.ramps) {
    const [u0, v0, u1, v1] = r.at, N = Math.round((r.y1 - r.y0) / 0.17), mu = (u0 + u1) / 2, mv = (v0 + v1) / 2, inside = room(mu, mv), t = into(stone.material);
    // The edge of the slab around the hole above.
    const top = h.floors[n + 1]?.y, under = y + (inside.high ?? plan.ceiling);
    if (top !== undefined) for (const [p, q, nu, nv] of [[[u0, v0], [u1, v0], 0, 1], [[u0, v1], [u1, v1], 0, -1], [[u0, v0], [u0, v1], 1, 0], [[u1, v0], [u1, v1], -1, 0]] as [Spot, Spot, number, number][]) upright(inside, p, q, under, top, nu, nv, 'plaster', y);
    const run = (r.along === 'u' ? u1 - u0 : v1 - v0) / 4;
    for (let i = 0; i < N; i++) {
      const e = (k: number) => (r.back ? 1 - k : k), k0 = e(i / N), k1 = e((i + 1) / N), y0 = r.y0 + ((r.y1 - r.y0) * i) / N, y1 = r.y0 + ((r.y1 - r.y0) * (i + 1)) / N;
      const spot = (k: number, s: number): Spot => (r.along === 'u' ? [u0 + (u1 - u0) * k, s ? v1 : v0] : [s ? u1 : u0, v0 + (v1 - v0) * k]);
      const [cu, cv] = spot((k0 + k1) / 2, 0.5), k = Math.max(0.12, light.at(inside, r.along === 'u' ? cu : mu, y1 + 0.3, r.along === 'u' ? mv : cv, 0, 1, 0)), lit = [k, k, k, k], w = (r.along === 'u' ? v1 - v0 : u1 - u0) / 4, s = r.back ? 1 : -1;
      t.quad([at(...spot(k0, 0), y1), at(...spot(k1, 0), y1), at(...spot(k1, 1), y1), at(...spot(k0, 1), y1)], [0, 1, 0], [[0, 0], [0.08, 0], [0.08, w], [0, w]], lit);
      t.quad([at(...spot(k0, 0), y0), at(...spot(k0, 1), y0), at(...spot(k0, 1), y1), at(...spot(k0, 0), y1)], way(r.along === 'u' ? s : 0, r.along === 'u' ? 0 : s), [[0, 0], [w, 0], [w, 0.045], [0, 0.045]], lit.map((q) => q * 0.8));
      for (const side of [0, 1]) t.quad([at(...spot(k0, side), r.y0), at(...spot(k1, side), r.y0), at(...spot(k1, side), y1), at(...spot(k0, side), y1)], way(r.along === 'u' ? 0 : side ? 1 : -1, r.along === 'u' ? (side ? 1 : -1) : 0), [[k0 * run, 0], [k1 * run, 0], [k1 * run, (y1 - r.y0) / 4], [k0 * run, (y1 - r.y0) / 4]], lit.map((q) => q * 0.85));
    }
    // The upright back under the last step, seen by whoever walks round the stairs. It stops where the slab begins.
    const [bu, bv] = r.along === 'u' ? [r.back ? -1 : 1, 0] : [0, r.back ? -1 : 1], end = r.back ? 0 : 1;
    const [p, q]: Spot[] = r.along === 'u' ? [[end ? u1 : u0, v0], [end ? u1 : u0, v1]] : [[u0, end ? v1 : v0], [u1, end ? v1 : v0]];
    upright(inside, p, q, r.y0, Math.min(r.y1, under), bu, bv, 'stone', y);
    for (const side of [0, 1]) {
      const line = (k: number): Spot => (r.along === 'u' ? [u0 + (u1 - u0) * k, side ? v1 : v0] : [side ? u1 : u0, v0 + (v1 - v0) * k]);
      rail(line(0), line(1), (k) => rampAt(r, ...line(k)), inside);
    }
  }
  for (const { a, b, y0 } of h.rails) if (Math.abs(y0 - y) < 0.05) rail(a, b, () => y0, room((a[0] + b[0]) / 2, (a[1] + b[1]) / 2));

  /** Two bars and posts, all of them flat boxes. */
  function rail(a: Spot, b: Spot, low: (k: number) => number, inside: HouseRoom): void {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), N = Math.max(1, Math.round(l / 1.2)), t = into(steel), nu = (b[1] - a[1]) / l, nv = -(b[0] - a[0]) / l;
    const spot = (k: number, o: number): Spot => [a[0] + (b[0] - a[0]) * k + nu * o, a[1] + (b[1] - a[1]) * k + nv * o];
    for (let i = 0; i < N; i++) {
      const k0 = i / N, k1 = (i + 1) / N, [mu, mv] = spot((k0 + k1) / 2, 0), k = Math.max(0.15, light.at(inside, mu, low(k0) + 1, mv, 0, 1, 0)), lit = [k, k, k, k];
      for (const [p, q] of [[1, 1.07], [0.5, 0.54]]) {
        for (const s of [1, -1]) t.quad([at(...spot(k0, s * 0.03), low(k0) + p), at(...spot(k1, s * 0.03), low(k1) + p), at(...spot(k1, s * 0.03), low(k1) + q), at(...spot(k0, s * 0.03), low(k0) + q)], way(nu * s, nv * s), [[0, 0], [0.4, 0], [0.4, 0.02], [0, 0.02]], lit);
        t.quad([at(...spot(k0, -0.03), low(k0) + q), at(...spot(k1, -0.03), low(k1) + q), at(...spot(k1, 0.03), low(k1) + q), at(...spot(k0, 0.03), low(k0) + q)], [0, 1, 0], [[0, 0], [0.4, 0], [0.4, 0.02], [0, 0.02]], lit);
      }
      for (const e of i === N - 1 ? [k0, k1] : [k0]) for (const s of [1, -1]) {
        const d = 0.025 / l;
        t.quad([at(...spot(e - d, s * 0.025), low(e)), at(...spot(e + d, s * 0.025), low(e)), at(...spot(e + d, s * 0.025), low(e) + 1), at(...spot(e - d, s * 0.025), low(e) + 1)], way(nu * s, nv * s), [[0, 0], [0.02, 0], [0.02, 0.4], [0, 0.4]], lit);
      }
    }
  }

  h.panes.forEach((p, i) => {
    if (p.floor !== n) return;
    const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), N = Math.max(1, Math.round(l / 1.4)), t = into(broken);
    const flip = p.a[0] === p.b[0];
    for (let k = 0; k < N; k++) {
      const q = (i * 7 + k * 3 + n) % 5;
      if (q === 4) continue;
      const u = (q % 2) * 0.5, v = Math.floor(q / 2) * 0.5, spot = (e: number): Spot => [p.a[0] + ((p.b[0] - p.a[0]) * e) / N, p.a[1] + ((p.b[1] - p.a[1]) * e) / N];
      t.quad([at(...spot(k), p.y0), at(...spot(k + 1), p.y0), at(...spot(k + 1), p.y1), at(...spot(k), p.y1)], way(flip ? 1 : 0, flip ? 0 : 1), [[u, v], [u + 0.5, v], [u + 0.5, v + 0.5], [u, v + 0.5]], [0.8, 0.8, 0.8, 0.8]);
    }
  });

  const library = new Map<Name, { at: THREE.Matrix4; lit: number }[]>();
  const m = new THREE.Matrix4(), places = new Map<keyof Real, { at: THREE.Matrix4; lit: number }[]>();
  const stands = (kind: keyof Real, at: THREE.Matrix4, lit: number) => { let list = places.get(kind); if (!list) places.set(kind, (list = [])); list.push({ at, lit }); };
  (plan.floors[n].furniture ?? []).forEach((f, i) => {
    // Cabinets can be opened, and render/stash.ts draws them.
    if (f.kind === 'cabinet') return;
    if (f.kind === 'desk' && isReal(plan.name, n, f.at[0])) { pair(f, i); return; }
    const foot = (floorOn(h, n, ...f.at) ?? y) + (f.up ?? 0) + 0.01, [x, z] = place(...f.at), where = room(...f.at), hung = (f.up ?? 0) > 0, s = Math.sin(f.turn ?? 0), c = Math.cos(f.turn ?? 0);
    // A thing on the wall gets the light of the place before it.
    const k = light.at(where, f.at[0] + (hung ? s * 0.4 : 0), foot + 0.8, f.at[1] - (hung ? c * 0.4 : 0), 0, 0.8, 0) * 1.05;
    m.makeRotationY(h.turn + (f.turn ?? 0)).setPosition(x, foot, z);
    if (furnish(f, i, m, Math.max(0.05, k))) return;
    if (f.kind in real) { stands(f.kind as RealKind, m.clone().scale(new THREE.Vector3().setScalar(f.size ?? 1)), Math.max(0.05, k)); return; }
    const g = shop.build(f as Made, i);
    if (f.kind === 'column') g.scale.y = ((where.high ?? plan.ceiling) - 0.02) / (f.up ?? 3.8);
    g.updateMatrixWorld(true);
    g.traverse((o) => { if (o instanceof THREE.Mesh) into(o.material as THREE.Material).add(o.geometry, o.matrixWorld.premultiply(m), Math.max(0.05, k)); });
  });
  const g = new THREE.Group();
  for (const [material, t] of out) if (t.position.length) g.add(t.mesh(material));
  for (const [kind, list] of places) g.add(...many(real[kind], list));
  for (const [name, list] of library) g.add(...many(model(name)!.map((p) => ({ geometry: p.geometry, material: roomly(p.material) })), list));
  return g;

  /** Furniture from the library of real models, where there is one of its kind. */
  function furnish(f: Furniture, i: number, foot: THREE.Matrix4, lit: number): boolean {
    const odd = (k: number) => Math.abs(Math.sin(i * 12.9 + k * 78.2) * 9137) % 1, size = f.size ?? 1;
    const one = (name: Name, x = 0, z = 0, turn = 0, wide = 1, all = 1, tip = 0, y = 0) => {
      const at = new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeRotationX(tip)).scale(new THREE.Vector3(wide * all, all, all)).setPosition(x, y, z).premultiply(foot);
      let list = library.get(name);
      if (!list) library.set(name, (list = []));
      list.push({ at, lit });
    };
    const name = OF[f.kind];
    if (!name || !model(name)) return false;
    switch (f.kind) {
      case 'desk':
        if (!model('schoolchair')) return false;
        for (const side of [-1, 1]) {
          const k = side + 2;
          one('schooldesk', side * 0.37, 0, (odd(k) - 0.5) * 0.12);
          if (odd(k + 4) < 0.14) one('schoolchair', side * 0.37, 0.95, odd(k + 8) * 6, 1, 1, -Math.PI / 2, 0.23);
          else one('schoolchair', side * 0.37 + (odd(k + 12) - 0.5) * 0.1, 0.62 + odd(k + 16) * 0.2, Math.PI + (odd(k + 20) - 0.5) * 0.9);
        }
        return true;
      case 'chair': if (i % 4) one(name); else one(name, 0, 0, 0, 1, 1, -Math.PI / 2, 0.23); return true;
      case 'seats': { const long = 4 * size, n = Math.max(1, Math.round(long / 2)); for (let k = 0; k < n; k++) one(name, (k + 0.5) * (long / n) - long / 2, 0, 0, long / n / 2); return true; }
      case 'shelf': { const long = 2.4 * size, n = Math.max(1, Math.round(long / 1.2)); for (let k = 0; k < n; k++) one(name, (k + 0.5) * (long / n) - long / 2, 0, 0, long / n / 1.2); return true; }
      case 'masks': for (let k = 0; k < 26 * size; k++) { const a = k * 2.4 + i, r = 1.8 * size * Math.sqrt(odd(k * 1.7)); one(name, Math.cos(a) * r, Math.sin(a) * r, a * 3, 1, 1, (odd(k + 5) - 0.5) * 0.5, odd(k + 9) * 0.07); } return true;
      case 'bed':
        one(name, 0, 0, 0, 1, size);
        // Most still have a mattress.
        if (i % 3) into(shop.materials.cloth).add(new THREE.BoxGeometry(0.8 * size, 0.13, 1.76 * size), new THREE.Matrix4().makeRotationY(0.03).setPosition(0, 0.52 * size, 0).premultiply(foot), lit);
        return true;
      default: one(name, 0, 0, 0, 1, ONE_SIZE.includes(f.kind) ? 1 : size); return true;
    }
  }

  /** Two real desks where the game has one for two pupils, with their chairs as they were left. */
  function pair(f: Furniture, i: number): void {
    const turn = f.turn ?? 0, foot = y + 0.01, odd = (k: number) => Math.abs(Math.sin(i * 12.9 + k * 78.2) * 9137) % 1;
    const stand = (kind: 'desk' | 'chair', along: number, back: number, spin: number, tip = 0) => {
      // The same turn as for all other furniture: +z of the thing is where the pupil sits.
      const [x, z] = place(...f.at), a = h.turn + turn, [px, pz] = [x + along * Math.cos(a) + back * Math.sin(a), z - along * Math.sin(a) + back * Math.cos(a)], [u, v] = h.local(px, pz);
      const at = new THREE.Matrix4().makeRotationY(a + spin).multiply(new THREE.Matrix4().makeRotationX(tip)).setPosition(px, foot + (tip ? 0.23 : 0), pz);
      stands(kind, at, Math.max(0.05, light.at(room(u, v), u, foot + 0.6, v, 0, 0.8, 0) * 1.05));
    };
    for (const side of [-1, 1]) {
      const k = side + 2;
      stand('desk', side * 0.37, 0, (odd(k) - 0.5) * 0.12);
      if (odd(k + 4) < 0.14) stand('chair', side * 0.37, 0.95, odd(k + 8) * 6, -Math.PI / 2);
      else stand('chair', side * 0.37 + (odd(k + 12) - 0.5) * 0.1, 0.55 + odd(k + 16) * 0.2, (odd(k + 20) - 0.5) * 0.9);
    }
  }
}
