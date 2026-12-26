import * as THREE from 'three';
import type { Level } from '../level/city';
import { rolling } from '../level/ground';
import { SLAB, type Break } from '../level/roofs';
import { within, type House } from '../level/houses';
import { distanceTo, inside, middle, turning, type Prism, type Spot, type Surface } from '../level/shapes';
import { buildHouses } from './houses';
import { buildGround, buildRails, buildStreets, buildWater } from './groundMesh';
import { TILE, grassBlades, surfaceMaterials } from './textures';
import { Triangles } from './triangles';
import { FarWoods, plantForest } from './farWoods';
import { CLOSE, Woods } from './trees';
import { PROUD, grown, stepsOut } from '../level/walls';

/** Side of the squares the city is cut into, so that what is out of view is not drawn. */
const CHUNK = 120;
/** Balconies and other small parts are only built this far from the playable area. */
const DETAILED = 70;
/** The haze has swallowed everything beyond this. */
const LOST = 480;

const WHITE = [1, 1, 1];
/** Moss has spread over the flat roofs. */
const MOSS = [0.82, 1, 0.66];
/** Walls are cut into whole windows of this width. */
const WINDOW: Partial<Record<Surface, number>> = { panel: 3, glass: 4, office: 3, slots: 3.2, dark: 4, sash: 6 };
/** End walls of flats up to this width have no windows. */
const GABLE = 15;

export function flat(out: Triangles, outline: Spot[], y: number, up: boolean, surface: Surface, tint: number[], shade: number, holes: Spot[][] = []): void {
  const [tw, th] = TILE[surface];
  const plane = (ring: Spot[]) => ring.map(([x, z]) => new THREE.Vector2(x, z)), all = [outline, ...holes].flat();
  for (const face of THREE.ShapeUtils.triangulateShape(plane(outline), holes.map(plane))) {
    const [a, b, c] = face.map((i) => all[i]);
    const clockwise = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
    for (const [x, z] of clockwise === up ? [a, c, b] : [a, b, c]) {
      out.vertex([x, y, z], [0, up ? 1 : -1, 0], x / tw, z / th, tint, shade);
    }
  }
}

/** The walls of a block. `pick` finds the triangles that a surface belongs to. */
export function sides(pick: (surface: Surface) => Triangles, b: Omit<Prism, 'open'>): void {
  const ring = turning(b.outline) > 0 ? [...b.outline].reverse() : b.outline;
  let u = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 0.01) continue;
    const surface = b.floors && l > 6 && l < GABLE ? 'gable' : b.side;
    const out = pick(surface), [tw, th] = TILE[surface], window = WINDOW[surface];
    const u1 = u + (window ? Math.max(window, Math.round(l / window) * window) : l);
    const n = [-(bz - az) / l, 0, (bx - ax) / l];
    // Walls darken towards the ground, where damp and dirt collect.
    const cuts = [b.y0, ...[b.base, b.base + 1.6].filter((y) => y > b.y0 && y < b.y1), b.y1];
    const shade = (y: number) => (y < b.base - 0.3 ? 0.45 : y < b.base + 1 ? 0.62 : 1);
    for (let k = 1; k < cuts.length; k++) {
      const y0 = cuts[k - 1], y1 = cuts[k];
      const corners: [number, number, number, number][] = [
        [ax, y0, az, u], [bx, y0, bz, u1], [bx, y1, bz, u1], [ax, y0, az, u], [bx, y1, bz, u1], [ax, y1, az, u],
      ];
      for (const [x, y, z, uu] of corners) out.vertex([x, y, z], n, uu / tw, (y - b.base) / th, b.tint, shade(y));
    }
    u = u1;
  }
}

/** Strands of barbed wire between thin posts. */
function wire(b: Prism, out: Triangles): void {
  const [p, q] = b.outline, high = b.y1 - b.y0, at = (e: Spot, y: number): [number, number, number] => [e[0], b.y0 + y, e[1]];
  for (let i = 1; i <= 5; i++) {
    const y = (high * i) / 5 - 0.12, sag = ((i * 7) % 3) * 0.05;
    out.quad(at(p, y), at(q, y - sag), at(q, y - sag + 0.03), at(p, y + 0.03), [0, 0, 1, 1], b.tint);
    out.quad(at(q, y - sag), at(p, y), at(p, y + 0.03), at(q, y - sag + 0.03), [0, 0, 1, 1], b.tint);
  }
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l;
  for (const s of [-1, 1]) out.box(p[0], b.y0 - 0.5, p[1], nx * s, nz * s, 0.12, high + 0.6, 0.06, 1.5, b.tint);
}

/** Two bars and a post in place of a solid block. */
function railing(b: Prism, out: Triangles): void {
  const [p, q, , s] = b.outline, x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (s[0] - p[0]) / 0.08, nz = (s[1] - p[1]) / 0.08;
  // Both faces, back to back.
  for (const [mx, mz] of [[nx, nz], [-nx, -nz]]) {
    for (const y of [b.y1 - 0.08, (b.y0 + b.y1) / 2]) out.box(x, y, z, mx, mz, l, 0.07, 0.04, 1.5, b.tint);
    out.box(p[0], b.y0 - 0.4, p[1], mx, mz, 0.09, b.y1 - b.y0 + 0.42, 0.05, 1.5, b.tint);
  }
}

/** Balconies, entrances, a parapet and vents: what turns a box into a block of flats. */
function flatsDetails(b: Prism, pick: (surface: Surface) => Triangles, fallen: number, houses: House[] = []): void {
  /** A shop under the flats reaches out from below them. Nothing of theirs may hang in its rooms. */
  const indoors = (x: number, z: number, y: number) => houses.some((h) => y < h.base + h.floors.length * h.plan.storey && within(h, ...h.local(x, z), 0.3));
  const ring = turning(b.outline) > 0 ? [...b.outline].reverse() : b.outline;
  const odd = (n: number) => Math.abs(Math.sin(n * 91.7 + b.outline[0][0]) * 43758.5) % 1;
  const wall = pick('concrete'), metal = pick('metal'), dark = pick('dark');
  const floors = b.floors!, pale = b.tint.map((c) => c * 1.25);
  let seed = 1;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length], l = Math.hypot(bx - ax, bz - az);
    if (l < 1) return;
    const dx = (bx - ax) / l, dz = (bz - az) / l, nx = -dz, nz = dx;
    // Parapet along the roof. Where the roof fell in close by, a piece of it went too.
    let from = -0.15;
    const gaps = (b.breaks ?? []).map(({ at: [x, z], r }) => ({ s: (x - ax) * dx + (z - az) * dz, away: -((x - ax) * nx + (z - az) * nz), r })).filter((g) => g.away > 0 && g.away < g.r + 3.5 && g.s > g.r && g.s < l - g.r).sort((p, q) => p.s - q.s);
    for (const [s0, s1] of [...gaps.map((g) => [g.s - g.r * 0.8, g.s + g.r * 0.7]), [l + 0.15, 0]]) {
      const c = (from + s0) / 2;
      if (s0 > from) wall.box(ax + dx * c - nx * 0.15, b.y1 - 0.1, az + dz * c - nz * 0.15, nx, nz, s0 - from, 0.6, 0.3, 3, pale);
      from = Math.max(from, s1);
    }
    if (l < GABLE) return;
    const bays = Math.round(l / 3), bay = l / bays;
    // Entrances are on one side only, as in the real courtyards.
    const yard = nx * 0.55 + nz * 0.83 > 0;
    for (let k = 0; k < bays; k++) {
      const x = ax + dx * bay * (k + 0.5), z = az + dz * bay * (k + 0.5);
      if (yard && k % 6 === 3) {
        // Above rooms that can be walked into, the ground floor has a real entrance.
        if (b.y0 > b.base + 1 || indoors(x + nx, z + nz, b.base)) continue;
        dark.box(x, b.base - 0.6, z, nx, nz, 1.9, 3, 0.06, 4, [0.8, 0.8, 0.8]);
        wall.box(x, b.base + 2.45, z, nx, nz, 3, 0.18, 1.7, 3, pale, true);
        wall.box(x + dx * 1.3, b.base - 1.2, z + dz * 1.3, nx, nz, 0.2, 3.7, 1.5, 3, pale);
        wall.box(x, b.base - 1.2, z, nx, nz, 2.4, 1.25, 1.5, 3, pale);
      } else if (k % 6 === 1 || k % 6 === 4) {
        for (let f = 1; f < floors; f++) {
          const pickOne = odd(seed++), y = b.base + f * 3 - 0.12;
          if (indoors(x + nx * 0.5, z + nz * 0.5, y)) continue;
          if (pickOne < fallen) {
            // A balcony that has come down lies at the foot of the wall.
            if (pickOne < fallen * 0.4 && !indoors(x + nx * 1.5, z + nz * 1.5, b.base)) wall.box(x + nx * (1.2 + pickOne * 9), b.base - 0.2, z + nz * (1.2 + pickOne * 9), nx + pickOne * 4, nz - pickOne * 3, bay * 0.8, 0.45, 0.9, 3, pale, true);
            continue;
          }
          const paint = pickOne < 0.3 ? [0.62, 0.86, 0.84] : pickOne < 0.45 ? [1.05, 0.82, 0.5] : pickOne < 0.55 ? [0.9, 0.5, 0.42] : pale;
          wall.box(x, y, z, nx, nz, bay * 0.94, 0.16, 0.95, 3, pale, true);
          (pickOne < 0.55 ? metal : wall).box(x + nx * 0.88, y + 0.16, z + nz * 0.88, nx, nz, bay * 0.94, 0.95, 0.07, 3, paint);
          for (const s of [-1, 1]) wall.box(x + dx * s * bay * 0.45, y, z + dz * s * bay * 0.45, nx, nz, 0.09, pickOne > 0.86 ? 2.7 : 1.1, 0.92, 3, pale);
          // Some people had glazed their balcony.
          if (pickOne > 0.86) dark.box(x, y + 1.05, z, nx, nz, bay * 0.86, 1.65, 0.86, 4, [1.3, 1.3, 1.3]);
        }
      }
    }
  });
  // Vents and aerials along the middle of the roof.
  const [p, q] = ring.map((a, i) => [a, ring[(i + 1) % ring.length]])
    .reduce((m, e) => (Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]) > Math.hypot(m[1][0] - m[0][0], m[1][1] - m[0][1]) ? e : m));
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l;
  for (let along = 5, i = 0; along < l; along += 8 + odd(i) * 5, i++) {
    const x = p[0] + nz * along - nx * 5, z = p[1] - nx * along - nz * 5;
    if (!inside(b.outline, x, z) || b.breaks?.some((o) => Math.hypot(o.at[0] - x, o.at[1] - z) < o.r * 1.5 + 0.8)) continue;
    if (i % 3) wall.box(x, b.y1, z, nx, nz, 1.1, 1.2, 0.8, 3, pale);
    else metal.box(x, b.y1, z, nx, nz, 0.07, 3 + odd(i) * 2, 0.07, 1.5, [0.5, 0.45, 0.4]);
  }
}

/** Paint and wallpaper of the rooms under the roofs. */
const PAPERS = [[0.72, 0.9, 0.74], [0.66, 0.84, 0.95], [1, 0.86, 0.6], [0.98, 0.76, 0.7]];

/** Around a hole the tar has come off the concrete. The line where it still holds. */
const bared = ({ at: [x, z], ring }: Break): Spot[] => ring.map(([px, pz], i) => { const d = Math.hypot(px - x, pz - z) || 1, k = 1 + (0.04 + ((i * 7) % 5) * 0.2) / d; return [x + (px - x) * k, z + (pz - z) * k]; });

/** The torn edge of a hole in a roof, and what is left of the room below. */
function fallenIn(b: Prism, hole: Break, pick: (surface: Surface) => Triangles): void {
  type P3 = [number, number, number];
  const { at: [x, z], r, ring, room, depth } = hole;
  const odd = (n: number) => Math.abs(Math.sin(n * 57.3 + x * 3.1 + z) * 9173.7) % 1;
  const stone = pick('concrete'), metal = pick('metal'), low = b.y1 - depth, under = b.y1 - SLAB;
  /** A wall from p to q that faces the middle of the hole. */
  const inward = ([px, pz]: Spot, [qx, qz]: Spot, y0: number, y1: number, tint: number[], shade: number) => {
    const turned = (qx - px) * (z - pz) - (qz - pz) * (x - px) > 0, [s, e] = turned ? [[qx, qz], [px, pz]] : [[px, pz], [qx, qz]];
    stone.quad([s[0], y0, s[1]], [e[0], y0, e[1]], [e[0], y1, e[1]], [s[0], y1, s[1]], [0, 0, Math.hypot(qx - px, qz - pz) / 3, (y1 - y0) / 3], tint, shade);
  };
  ring.forEach((p, i) => inward(p, ring[(i + 1) % ring.length], under, b.y1, [1.1, 1.08, 1], 0.85));
  flat(stone, bared(hole), b.y1, true, 'concrete', [1.05, 1.02, 0.92], 0.6, [ring]);
  const paper = PAPERS[Math.floor(odd(1) * PAPERS.length)];
  room.forEach((p, i) => inward(p, room[(i + 1) % 4], low, under, paper, 0.45));
  flat(stone, room, low, true, 'concrete', [0.8, 0.74, 0.62], 0.5);
  // A piece of the roof hangs from its edge and rests on the floor. Both of its faces can be seen.
  const k = Math.floor(odd(2) * ring.length), [p, q] = [ring[k], ring[(k + 1) % ring.length]], l = Math.hypot(x - p[0], z - p[1]) || 1, ix = ((x - p[0]) / l) * r * 0.9, iz = ((z - p[1]) / l) * r * 0.9;
  const slab: P3[] = [[p[0], under, p[1]], [q[0], under, q[1]], [q[0] + ix, low + 0.15, q[1] + iz], [p[0] + ix, low + 0.15, p[1] + iz]], uv: [number, number, number, number] = [0, 0, 0.6, 1];
  stone.quad(slab[0], slab[1], slab[2], slab[3], uv, [0.95, 0.95, 0.9], 0.8);
  stone.quad(slab[1], slab[0], slab[3], slab[2], uv, [0.95, 0.95, 0.9], 0.8);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + odd(3) * 6, d = r * 0.75 * Math.sqrt(odd(i + 4)), t = odd(i + 11) * 6;
    stone.box(x + Math.cos(a) * d, low, z + Math.sin(a) * d, Math.cos(t), Math.sin(t), 0.5 + odd(i + 17) * 1.1, 0.15 + odd(i + 23) * 0.45, 0.4 + odd(i + 29) * 0.7, 3, [0.8, 0.78, 0.7]);
  }
  // Bars that held the concrete together.
  for (let i = 0; i < ring.length; i += 2) {
    const [px, pz] = ring[i], d = Math.hypot(x - px, z - pz) || 1;
    metal.box(px, under + 0.12, pz, (x - px) / d, (z - pz) / d, 0.05, 0.05, 0.4 + odd(i + 31) * 0.7, 1.5, [0.7, 0.45, 0.32]);
  }
}

export interface CityView {
  root: THREE.Group;
  /** Chooses what to draw around a place. In thinner haze things are seen `reach` times as far away as usual. */
  update(x: number, z: number, time: number, y?: number, reach?: number, seen?: { phone: boolean; air: number }): void;
  /** Takes the pictures of the trees that stand in for them far away. */
  prepare?(renderer: THREE.WebGLRenderer): void;
  /** Hides the shelter over reactor four on the night of the accident. Its shadow stays. */
  uncover(open: boolean): void;
  /** Turns lamps on or off: 1 is the night of the accident. Only needed indoors. `left` is what remains of all light after a short circuit. */
  night?(dark: number, left?: number): void;
  /** Lets the water run off: 0 is flooded, 1 is as low as it goes. Only in the sewers. */
  drain?(k: number): void;
}

/** Turns outlines on the map into walls, roofs, streets and ground. */
export function buildCityMesh(level: Level): CityView {
  const materials = surfaceMaterials();
  const root = new THREE.Group();
  const chunks = new Map<string, Triangles>();
  const chunk = (kind: string, [x, z]: Spot): Triangles => {
    const key = `${kind}/${Math.floor(x / CHUNK)}/${Math.floor(z / CHUNK)}`;
    let t = chunks.get(key);
    if (!t) chunks.set(key, (t = new Triangles()));
    return t;
  };
  const { bounds: box, source } = level;
  const steps = stepsOut(level.prisms.filter((b) => !b.unseen && !b.open));
  for (const whole of level.prisms) {
    const step = steps.get(whole), b = step ? { ...whole, outline: grown(whole.outline, step * PROUD) } : whole;
    const at = middle(b.outline), pick = (surface: Surface) => chunk(b.shelter ? `${surface}+` : surface, at);
    if (b.unseen) continue;
    if (b.open && b.y1 - b.y0 > 2) { wire(b, chunk('metal', at)); continue; }
    if (b.open) { railing(b, chunk('metal', at)); continue; }
    sides(pick, b);
    flat(pick(b.side === 'metal' ? 'metal' : 'roof'), b.outline, b.y1, true, b.side === 'metal' ? 'metal' : 'roof',
      // Tar stays dark, however white the walls are.
      b.side === 'metal' ? b.tint : b.tint.map((c, i) => Math.min(c, 0.9) * (source.growth ? MOSS[i] : 1)), 1, [...(b.breaks ?? []).map(bared), ...b.opened ?? []]);
    for (const o of b.breaks ?? []) fallenIn(b, o, pick);
    if (b.y0 > b.base + 1) flat(pick('concrete'), b.outline, b.y0, false, 'concrete', b.tint, 0.6);
    const near = source.regions ? distanceTo(source.perimeter, ...at) < DETAILED : at[0] > box.x0 - DETAILED && at[0] < box.x1 + DETAILED && at[1] > box.z0 - DETAILED && at[1] < box.z1 + DETAILED;
    if (b.floors && near) flatsDetails(b, pick, source.growth ? 0.15 : 0.05, level.houses);
  }
  for (const { p, side, tint, shelter } of level.slopes) {
    const [a, b, c, d] = p, [tw, th] = TILE[side], far = (m: number[], n: number[]) => Math.hypot(m[0] - n[0], m[1] - n[1], m[2] - n[2]);
    chunk(shelter ? `${side}+` : side, [a[0], a[2]]).quad(a, b, c, d, [0, 0, far(a, b) / tw, Math.max(far(a, d), far(b, c)) / th], tint);
  }
  for (const d of level.decks) {
    if (d.upper) continue;
    const at = middle(d.outline), base = d.y - 0.3;
    sides((surface) => chunk(surface, at), { outline: d.outline, y0: d.y - 2, y1: d.y, side: 'concrete', tint: [1.4, 1.4, 1.35], base });
    flat(chunk(d.side, at), d.outline, d.y, true, d.side, [1.25, 1.25, 1.2], 1);
  }
  for (const h of level.hollows) {
    const at = middle(h.outline);
    sides((surface) => chunk(surface, at), { outline: h.outline, y0: h.y - 5, y1: h.y, side: 'concrete', tint: [1, 1, 1], base: h.y + 9 });
    flat(chunk('concrete', at), h.outline, h.y, true, 'concrete', WHITE, 0.6);
  }
  for (const s of level.ground.ponds) flat(chunk('sludge', middle(s.outline)), s.outline, s.y, true, 'sludge', WHITE, 1);
  buildStreets(level, (at) => chunk('kerb', at), (at) => chunk('paint', at));
  buildRails(level, (at) => chunk('kerb', at), (at) => chunk('metal', at));

  // Road paint lies on the ground, so it is pulled a little towards the viewer.
  const paint = materials.concrete.clone();
  paint.polygonOffset = true;
  paint.polygonOffsetFactor = paint.polygonOffsetUnits = -2;
  const shelter: THREE.Mesh[] = [], squares: { x: number; z: number; radius: number; m: THREE.Mesh }[] = [];
  for (const [key, t] of chunks) {
    if (t.empty) continue;
    const name = key.split('/')[0], kind = name.replace('+', '');
    const m = t.mesh(kind === 'paint' ? paint : kind === 'kerb' ? materials.concrete : materials[kind as Surface]);
    m.castShadow = kind !== 'paint' && kind !== 'kerb' && kind !== 'sludge';
    root.add(m);
    if (name.endsWith('+')) { shelter.push(m); continue; }
    m.geometry.computeBoundingSphere();
    const { center, radius } = m.geometry.boundingSphere!;
    squares.push({ x: center.x, z: center.z, radius, m });
  }
  // Draws nothing, but still throws a shadow.
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), solid = shelter.map((m) => m.material);

  const ground = buildGround(level), water = buildWater(level), forest = level.source.dome ? plantForest(level) : null, woods = new Woods(level, forest?.near), houses = level.houses?.length ? buildHouses(level.houses, materials) : null;
  if (houses) root.add(houses.root);
  root.add(ground.root, water.mesh, woods.root, rubble(level));
  let pictures: FarWoods | null = null;
  return {
    root,
    prepare(renderer) {
      if (pictures) return;
      root.add((pictures = new FarWoods(renderer, woods, forest?.far ?? [])).root);
      woods.pictured = true;
    },
    update(x, z, time, y = 0, reach = 1, { phone, air } = { phone: false, air: 0 }) {
      for (const s of squares) s.m.visible = Math.hypot(s.x - x, s.z - z) < LOST * reach + s.radius;
      houses?.update(x, y, z, reach);
      ground.update(x, z, y, reach);
      const close = phone ? CLOSE.phone : CLOSE.desk;
      woods.update(x, z, reach, close);
      // At this distance the haze (see HAZE in game.ts) lets through a hundredth of what lies behind it.
      pictures?.update(x, z, 490 * reach, close, air, phone ? 0.55 : 1);
      water.update(time % 1000);
    },
    uncover(open) { shelter.forEach((m, i) => { m.material = open ? ghost : solid[i]; }); },
  };
}

/** Broken concrete that sticks out of the overgrown heaps. */
function rubble(level: Level): THREE.InstancedMesh {
  const { heaps } = level.ground, EACH = 6;
  const material = surfaceMaterials().concrete;
  material.vertexColors = false;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, heaps.length * EACH);
  const o = new THREE.Object3D();
  heaps.forEach((h, n) => {
    for (let i = 0; i < EACH; i++) {
      const k = Math.abs(Math.sin(n * 17.3 + i * 5.7) * 9871.3) % 1, a = i * 2.2 + n, r = h.r * (0.15 + k * 0.55);
      const x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r;
      o.position.set(x, level.ground.at(x, z) + 0.05, z);
      o.rotation.set(k * 1.1 - 0.4, a * 3, k * 2);
      o.scale.set(0.4 + k * 1.3, 0.16 + k * 0.12, 0.35 + ((k * 7) % 1) * 0.6);
      o.updateMatrix();
      mesh.setMatrixAt(n * EACH + i, o.matrix);
    }
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Tall dry grass that grows wherever the viewer is, and nowhere else. */
export class Grass {
  private static readonly SPACING = 1.15;
  private static readonly REACH = 46;
  readonly mesh: THREE.InstancedMesh;
  private at: Spot = [1e9, 1e9];
  /** What grows on each square metre or so, worked out once. */
  private readonly known = new Map<number, boolean>();
  /** Boxes and bodies, which would be hard to see under it. */
  bare: { x: number; z: number; r?: number }[] = [];
  private readonly dry = new THREE.Color(0xb0a884);
  private readonly green = new THREE.Color(0x86b070);

  constructor(private readonly level: Level) {
    const blade = new THREE.PlaneGeometry(1.5, 1).translate(0, 0.45, 0);
    // Pointing the normals up lights the grass like the ground it grows from.
    const n = blade.getAttribute('normal');
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    // Both faces are real, because a double-sided material would turn the back's normals down.
    const faces = [...blade.index!.array];
    blade.setIndex([...faces, ...faces.reverse()]);
    const material = new THREE.MeshLambertMaterial({ map: grassBlades(), alphaTest: 0.5, color: 0xffffff });
    const side = Math.ceil((Grass.REACH * 2) / Grass.SPACING) + 1;
    this.mesh = new THREE.InstancedMesh(blade, material, side * side);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  private grows(i: number, k: number): boolean {
    const key = (i + 4096) * 8192 + (k + 4096);
    let yes = this.known.get(key);
    if (yes === undefined) {
      const x = i * Grass.SPACING, z = k * Grass.SPACING;
      const { ground, source, decks } = this.level;
      const hard = ground.distance('hard', x, z), street = ground.distance('street', x, z);
      const weed = Math.abs(Math.sin(i * 57.3 + k * 113.9) * 9173.7) % 1;
      // Weeds stand in every crack of the paving, and even in the streets.
      yes = (street > 0.45 ? hard > 0.35 || weed < 0.12 : weed < 0.025)
        && ground.distance('wall', x, z) > 0.2 && !ground.dug(x, z)
        // Its blades would come through the walls of rooms that can be walked into.
        && !(ground.distance('wall', x, z) < 2 && this.level.houses?.some((h) => within(h, ...h.local(x, z), 1.1)))
        && !ground.basins.some((s) => inside(s.outline, x, z))
        && !source.sludge.some((s) => distanceTo(s, x, z) < 0.4)
        && !this.level.hollows.some((h) => distanceTo(h.outline, x, z) < 1.8)
        && !decks.some((d) => inside(d.outline, x, z))
        && !this.bare.some((b) => Math.hypot(b.x - x, b.z - z) < (b.r ?? 1.5));
      this.known.set(key, yes);
    }
    return yes;
  }

  update(x: number, z: number): void {
    if (Math.hypot(x - this.at[0], z - this.at[1]) < 5) return;
    this.at = [x, z];
    const { SPACING, REACH } = Grass;
    const o = new THREE.Object3D(), tone = new THREE.Color();
    let count = 0;
    for (let i = Math.ceil((x - REACH) / SPACING); i * SPACING < x + REACH; i++) {
      for (let k = Math.ceil((z - REACH) / SPACING); k * SPACING < z + REACH; k++) {
        const h = Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1, h2 = (h * 97.3) % 1, h3 = (h * 541.7) % 1;
        const d = Math.hypot(i * SPACING - x, k * SPACING - z);
        if (d > REACH || !this.grows(i, k)) continue;
        const px = (i + h - 0.5) * SPACING, pz = (k + h2 - 0.5) * SPACING;
        const patch = rolling(px, pz, 13);
        o.position.set(px, this.level.ground.at(px, pz) - 0.05, pz);
        o.rotation.y = h3 * Math.PI;
        // Shrinking towards the rim hides where the grass stops.
        o.scale.setScalar((0.55 + h2 * 0.7 + patch * 0.3) * Math.min(1, (REACH - d) / 12 + 0.15));
        o.updateMatrix();
        this.mesh.setColorAt(count, tone.lerpColors(this.dry, this.green, Math.min(1, Math.max(0, 0.45 + patch * 0.7 + (h3 - 0.5) * 0.5))));
        this.mesh.setMatrixAt(count++, o.matrix);
      }
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
