import * as THREE from 'three';
import type { Level } from '../level/city';
import { STAIR, floorOf, type Face, type Ghost, type Inside, type Lamp, type PlacedRoom, type Prop } from '../level/rooms';
import type { Prism, Spot } from '../level/shapes';
import { seeded } from '../random';
import type { CityView } from './cityMesh';
import { insideTexture, type InsideSurface } from './insideTextures';
import { drawWorks } from './works';
import { drawBuilders } from './five';
import { MAT, box, freeze, glow, rod, v, type Scenery } from './scenery';
import { grain, signTexture } from './textures';

type P3 = [number, number, number];
/** Shared by everything that is lit by lamps: 1 in the night of the accident, 0 forty years later, and the flicker of old tubes. */
const mood = { dark: { value: 1 }, flick: { value: 1 } };

/**
 * There are far more lamps in here than a phone could work out for every picture. So their light is worked out once, while
 * the level loads, and stored in the corners of the walls: one colour for each of the two times.
 */
function baked(base: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  const m = base.clone();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { bakeDark: mood.dark, bakeFlick: mood.flick });
    s.vertexShader = `attribute vec3 lit; attribute vec3 litThen; varying vec3 vLit; uniform float bakeDark; uniform float bakeFlick;\n${s.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vLit = mix(lit, litThen, bakeDark) * bakeFlick;');
    s.fragmentShader = `varying vec3 vLit;\n${s.fragmentShader}`
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vLit * diffuseColor.rgb;');
  };
  m.customProgramCacheKey = () => 'baked';
  return m;
}

interface Box { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
const boxOf = (p: Prism): Box => {
  const xs = p.outline.map((o) => o[0]), zs = p.outline.map((o) => o[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), y0: p.y0, y1: p.y1 };
};

/** Whether a straight line from a to b goes through a box. */
function crosses(b: Box, ax: number, ay: number, az: number, dx: number, dy: number, dz: number): boolean {
  let t0 = 0, t1 = 1;
  for (const [o, d, lo, hi] of [[ax, dx, b.x0, b.x1], [ay, dy, b.y0, b.y1], [az, dz, b.z0, b.z1]]) {
    if (Math.abs(d) < 1e-9) { if (o <= lo || o >= hi) return false; continue; }
    const p = (lo - o) / d, q = (hi - o) / d;
    t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    if (t0 >= t1) return false;
  }
  return true;
}

/** Stores the light of all lamps in the corners of a shape. */
class Baker {
  private readonly lamps: { lamp: Lamp; near: Box[] }[];
  constructor(level: Level, lamps: Lamp[]) {
    const boxes = level.prisms.filter((p) => !p.open).map(boxOf);
    this.lamps = lamps.map((lamp) => ({ lamp, near: boxes.filter((b) => {
      const dx = Math.max(b.x0 - lamp.at[0], 0, lamp.at[0] - b.x1), dy = Math.max(b.y0 - lamp.y, 0, lamp.y - b.y1), dz = Math.max(b.z0 - lamp.at[1], 0, lamp.at[1] - b.z1);
      return Math.hypot(dx, dy, dz) < lamp.range;
    }) }));
  }
  apply(g: THREE.BufferGeometry): void {
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    const now = new Float32Array(p.count * 3), then = new Float32Array(p.count * 3);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    for (const { lamp, near } of this.lamps) {
      const { at: [lx, lz], y: ly, range, power, color, when } = lamp;
      if (lx < min.x - range || lx > max.x + range || lz < min.z - range || lz > max.z + range || ly < min.y - range || ly > max.y + range) continue;
      // Corners at the same place get the same answer.
      const known = new Map<string, boolean>();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + n.getX(i) * 0.06, y = p.getY(i) + n.getY(i) * 0.06, z = p.getZ(i) + n.getZ(i) * 0.06;
        const dx = lx - x, dy = ly - y, dz = lz - z, d = Math.hypot(dx, dy, dz);
        if (d > range) continue;
        const facing = (dx * n.getX(i) + dy * n.getY(i) + dz * n.getZ(i)) / (d || 1), falloff = 1 - d / range;
        const strength = power * falloff * falloff * (0.18 + 0.82 * Math.max(0, facing));
        if (strength < 0.004) continue;
        const key = `${Math.round(x * 5)},${Math.round(y * 5)},${Math.round(z * 5)}`;
        let hidden = known.get(key);
        if (hidden === undefined) {
          // Whatever a thing is made of does not shade itself.
          hidden = near.some((b) => !(x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1) && crosses(b, x, y, z, dx * 0.98, dy * 0.98, dz * 0.98));
          known.set(key, hidden);
        }
        const s = hidden ? strength * 0.06 : strength;
        for (let c = 0; c < 3; c++) {
          if (when !== 'now') then[i * 3 + c] += color[c] * s;
          if (when !== 'then') now[i * 3 + c] += color[c] * s;
        }
      }
    }
    g.setAttribute('lit', new THREE.BufferAttribute(now, 3));
    g.setAttribute('litThen', new THREE.BufferAttribute(then, 3));
  }
}

/** Collects the quads of one surface, cut into pieces small enough to hold light and shadow. */
class Sheet {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly uv: number[] = [];
  /** `o` is a corner, `u` and `w` the two sides from there; `n` the way it faces. */
  add(o: P3, u: P3, w: P3, n: P3, cut: number, uv: (p: P3) => [number, number]): void {
    const lu = Math.hypot(...u), lw = Math.hypot(...w), nu = Math.max(1, Math.round(lu / cut)), nw = Math.max(1, Math.round(lw / cut));
    const at = (i: number, k: number): P3 => [0, 1, 2].map((c) => o[c] + (u[c] * i) / nu + (w[c] * k) / nw) as P3;
    // Turned so that the front is where n points.
    const front = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] > 0;
    for (let i = 0; i < nu; i++) for (let k = 0; k < nw; k++) {
      const [a, b, c, d] = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
      for (const p of front ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) { this.position.push(...p); this.normal.push(...n); this.uv.push(...uv(p)); }
    }
  }
  /** Any four corners in one plane, not cut. */
  quad(a: P3, b: P3, c: P3, d: P3, n: P3, uv: (p: P3) => [number, number]): void {
    const u = [0, 1, 2].map((i) => b[i] - a[i]), w = [0, 1, 2].map((i) => d[i] - a[i]);
    const front = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] > 0;
    for (const p of front ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) { this.position.push(...p); this.normal.push(...n); this.uv.push(...uv(p)); }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}

function buildRooms(inside: Inside, sheet: (storey: number, s: InsideSurface) => Sheet): void {
  const { rooms, faces, roomAt, plan } = inside, { shaft } = plan;
  const cutOf = (r: PlacedRoom) => r.cut ?? (r.top - r.y > 12 ? 2.5 : 1);
  const wall = (f: Face) => {
    const { a, b, n, room } = f, [tw, th] = insideTexture(room.wall).metres, floor = Math.min(room.y, room.stairs?.to ?? room.y);
    // Slime grows only as high as the water stood. Above that the same brick is clean.
    // A bridge over a pit is not a wall.
    const under = room.open && f.y1 < room.top && f.y1 > room.y + 9 && n[0] ? f.y1 - 0.9 : f.y0;
    const line = room.wall === 'sewer' ? Math.min(f.y1, floor + th) : f.y1;
    for (const [wall, y0, y1] of [[room.wall, under, line], ['brick', Math.max(f.y0, line), f.y1]] as const) {
      if (y1 - y0 > 0.001) sheet(room.storey, wall).add([a[0], y0, a[1]], [b[0] - a[0], 0, b[1] - a[1]], [0, y1 - y0, 0], [n[0], 0, n[1]], cutOf(room),
      ([x, y, z]) => [(n[0] ? -z * n[0] : x * n[1]) / tw, (y - floor) / th]);
    }
  };
  // Long ways are drawn piece by piece, see longWay.ts.
  for (const f of faces) if (!f.room.long) wall(f);
  const holes = plan.lamps.filter((l) => l.when === 'now' && (l.y > 22 || l.range === 1) && !l.tube);
  for (const r of rooms) {
    if (r.long) continue;
    const [x0, z0, x1, z1] = r.at, [fw, fh] = insideTexture(r.floor).metres, [cw, ch] = insideTexture(r.ceiling ?? 'ceiling').metres;
    const flat = ([x, , z]: P3): [number, number] => [x / fw, z / fh], over = ([x, , z]: P3): [number, number] => [x / cw, z / ch];
    if (r.vault) buildVault(r, roomAt, sheet(r.storey, r.ceiling ?? 'brick'));
    if (r.stairs) {
      const { to, along } = r.stairs, n = Math.round(Math.abs(to - r.y) / STAIR), out = sheet(r.storey, r.floor), up = to > r.y;
      for (let i = 0; i < n; i++) {
        const k0 = i / n, k1 = (i + 1) / n, y = r.y + (to - r.y) * (up ? k1 : k0) - (up ? STAIR / 2 : STAIR / 2);
        const [ax, az, bx, bz] = along === 'x' ? [x0 + (x1 - x0) * k0, z0, x0 + (x1 - x0) * k1, z1] : [x0, z0 + (z1 - z0) * k0, x1, z0 + (z1 - z0) * k1];
        out.add([ax, y, az], [bx - ax, 0, 0], [0, 0, bz - az], [0, 1, 0], 2, flat);
        const edge = up ? k0 : k1, ex = x0 + (x1 - x0) * edge, ez = z0 + (z1 - z0) * edge, face = up ? -1 : 1;
        if (along === 'x') out.add([ex, y - STAIR, z0], [0, STAIR, 0], [0, 0, z1 - z0], [face, 0, 0], 2, ([, py, z]) => [z / fw, py / fh]);
        else out.add([x0, y - STAIR, ez], [0, STAIR, 0], [x1 - x0, 0, 0], [0, 0, face], 2, ([x, py]) => [x / fw, py / fh]);
      }
    }
    for (let z = z0; z < z1; z += 2) for (let x = x0; x < x1; x += 2) {
      if (roomAt(x + 1, z + 1) !== r) continue;
      const big = r.top - r.y > 12, skylight = holes.find((l) => l.range === 1 && l.at[0] > x0 && l.at[0] < x1 && l.at[1] > z0 && l.at[1] < z1);
      // The floor ends where the shaft begins, and at the hole that the melt has made.
      const pit = plan.links.some((l) => l.kind === 'drop' && Math.hypot(x + 1 - l.at[0], z + 1 - l.at[1]) < l.r + 1.5 && Math.abs(l.from - r.y) < 0.1);
      const cut = pit ? 0.5 : big ? 2 : r.cut ?? 1;
      if (!r.stairs) for (let dz = 0; dz < 2; dz += cut) for (let dx = 0; dx < 2; dx += cut) {
        if (pit && inside.isPit(x + dx + cut / 2, z + dz + cut / 2) && plan.links.some((l) => Math.hypot(x + dx + cut / 2 - l.at[0], z + dz + cut / 2 - l.at[1]) < l.r)) continue;
        sheet(r.storey, r.floor).add([x + dx, r.y, z + dz], [cut, 0, 0], [0, 0, cut], [0, 1, 0], cut, flat);
      }
      const torn = r.open && shaft ? Math.hypot(x + 1 - 10, z + 1) < shaft.r + 0.4 : big ? holes.some((l) => Math.hypot(x + 1 - l.at[0], (z + 1 - l.at[1]) * 0.8) < 6 + ((x * 7 + z * 13) % 5)) : !!skylight && Math.hypot(x + 1 - skylight.at[0], z + 1 - skylight.at[1]) < 2.4;
      if (torn || r.vault || r.air) continue;
      const roof = sheet(r.storey, r.ceiling ?? 'ceiling'), well = plan.wells?.find((w) => Math.hypot(Math.max(x - w.at[0], 0, w.at[0] - x - 2), Math.max(z - w.at[1], 0, w.at[1] - z - 2)) < w.r);
      if (well) { for (let dz = 0; dz < 2; dz += 0.25) for (let dx = 0; dx < 2; dx += 0.25) if (Math.hypot(x + dx + 0.125 - well.at[0], z + dz + 0.125 - well.at[1]) > well.r) roof.add([x + dx, r.top, z + dz], [0.25, 0, 0], [0, 0, 0.25], [0, -1, 0], 1, over); }
      else roof.add([x, r.top, z], [2, 0, 0], [0, 0, 2], [0, -1, 0], big ? 2 : 1, over);
    }
  }
}

/** The round roof of a tunnel, and the pieces of wall above it where the tunnel ends in a larger room. */
function buildVault(r: PlacedRoom, roomAt: Inside['roomAt'], out: Sheet): void {
  const [x0, z0, x1, z1] = r.at, alongX = x1 - x0 > z1 - z0, long = alongX ? x1 - x0 : z1 - z0, half = (alongX ? z1 - z0 : x1 - x0) / 2, rise = r.vault!, spring = r.top - rise, N = 12;
  const [tw, th] = insideTexture(r.ceiling === 'ceiling' || !r.ceiling ? 'brick' : r.ceiling).metres, mid = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2, from = alongX ? x0 : z0;
  /** `s` metres along the tunnel, `a` metres across it. */
  const at = (s: number, a: number, y: number): P3 => (alongX ? [from + s, y, mid + a] : [mid + a, y, from + s]);
  let arc = 0;
  for (let i = 0; i < N; i++) {
    const [a, b] = [i, i + 1].map((k) => { const t = (k / N) * Math.PI; return [-Math.cos(t) * half, spring + Math.sin(t) * rise]; }), l = Math.hypot(b[0] - a[0], b[1] - a[1]), before = arc;
    const across = (b[1] - a[1]) / l, down = -(b[0] - a[0]) / l, n: P3 = alongX ? [0, down, across] : [across, down, 0];
    arc += l;
    const step = at(0, b[0], b[1]).map((c, k) => c - at(0, a[0], a[1])[k]) as P3;
    out.add(at(0, a[0], a[1]), alongX ? [long, 0, 0] : [0, 0, long], step, n, r.cut ?? 1, (p) => {
      const s = alongX ? p[0] : p[2], c = (alongX ? p[2] : p[0]) - mid;
      return [s / tw, (before + ((c - a[0]) / (b[0] - a[0] || 1)) * l) / th];
    });
    for (const [s, side] of [[0, -1], [long, 1]]) {
      const [px, , pz] = at(s + side, 0, 0);
      if (!roomAt(px, pz) || roomAt(px, pz)!.stairs) continue;
      const e = s + side * 0.012, face: P3 = alongX ? [side, 0, 0] : [0, 0, side];
      out.quad(at(e, a[0], a[1]), at(e, b[0], b[1]), at(e, b[0], r.top), at(e, a[0], r.top), face, ([x, y, z]) => [(alongX ? z : x) / tw, y / th]);
    }
  }
}

const noise = (x: number, y: number, z: number) => Math.sin(x * 1.7 + Math.sin(y * 2.3) * 1.2) * Math.sin(z * 1.9 + Math.sin(x * 1.3)) + 0.5 * Math.sin(x * 4.1 + y * 3.3) * Math.sin(z * 4.7 + y * 2.1);

/** Something that ran, slowed down and set: heaps, tongues and the Foot itself. */
function melt(kind: 'heap' | 'tongue', size: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 6), p = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    let r = 1 + noise(x * 1.6 + seed, y * 1.6, z * 1.6 - seed) * 0.16;
    if (kind === 'heap') y = Math.max(-0.1, y) * (0.75 + 0.25 * Math.sin(seed));
    else {
      r += Math.sin(x * 11 + Math.sin(z * 4) * 1.4) * 0.06;
      x *= 2.1; z *= 0.72 + 0.2 * Math.sin(x * 2 + seed); y = Math.max(-0.05, y) * 0.3;
    }
    x *= r * size; z *= r * size; y *= (kind === 'tongue' ? 1 : r) * size;
    p.setXYZ(i, x, y, z);
    uv.setXY(i, (a / 6.283) * 4 * size, (y + Math.hypot(x, z) * 0.6) / 1.5);
  }
  g.computeVertexNormals();
  return g;
}

/** The Foot: a leg that came down through the ceiling, folded over itself, and spread into toes on the floor. */
function foot(high: number): THREE.BufferGeometry {
  const AROUND = 72, UP = 44, shape = [[0, 2.2], [0.06, 2.3], [0.16, 2.2], [0.28, 2.0], [0.4, 1.55], [0.5, 0.95], [0.62, 0.62], [0.85, 0.55], [1, 0.95]];
  const g = new THREE.CylinderGeometry(1, 1, high, AROUND, UP, true), p = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / high + 0.5, a = uv.getX(i) * Math.PI * 2, k = Math.max(1, shape.findIndex((s) => s[0] >= t - 1e-6));
    const [t0, r0] = shape[k - 1], [t1, r1] = shape[k], s = (t - t0) / (t1 - t0);
    let r = r0 + (r1 - r0) * s * s * (3 - 2 * s);
    const low = Math.max(0, 1 - t / 0.3), y = t * high;
    r += low * (Math.abs(Math.sin(a * 2.5 + 0.4)) - 0.45) * 0.62;
    // Rings of skin that slid down over each other, never quite level.
    const fold = y * 7.5 + Math.sin(a * 2) * 0.9 + Math.sin(a * 5 + 1) * 0.45 + Math.sin(a * 3 + y * 2) * 0.6;
    r += (((fold / 6.283) % 1 + 1) % 1) * -0.16 + 0.08 + Math.sin(a * 2 + y * 1.4) * 0.12 + Math.sin(a * 19 + Math.sin(y * 5) * 1.5) * 0.02;
    p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
    // The grain runs around the body, like wrinkled skin and not like a trunk.
    uv.setXY(i, y / 1.1, uv.getX(i) * 7);
  }
  // Mirrored, because the angle runs the other way than in the cylinder it was made from.
  g.setIndex([...g.index!.array].reverse());
  g.computeVertexNormals();
  return g;
}

/** A person made of light, such as one of the night shift. The right arm is apart, so that it can point. */
export function person(g: THREE.Group, arm: THREE.Group, m: THREE.Material, cap = true): void {
  rod(g, m, v(-0.12, 0, 0), v(-0.1, 0.85, 0), 0.08, 0.1, 7);
  rod(g, m, v(0.12, 0, 0), v(0.1, 0.85, 0), 0.08, 0.1, 7);
  rod(g, m, v(0, 0.8, 0), v(0, 1.45, 0), 0.19, 0.23, 9);
  rod(g, m, v(0, 1.45, 0), v(0, 1.55, 0), 0.22, 0.07, 9);
  // Hands on the work in front of them.
  rod(g, m, v(-0.24, 1.45, 0), v(-0.3, 1.12, -0.12), 0.07, 0.06, 6);
  rod(g, m, v(-0.3, 1.12, -0.12), v(-0.2, 1.1, -0.46), 0.06, 0.045, 6);
  rod(arm, m, v(0, 0, 0), v(0, 0, -0.34), 0.07, 0.06, 6);
  rod(arm, m, v(0, 0, -0.34), v(0, 0, -0.72), 0.06, 0.04, 6);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), m);
  head.position.y = 1.68;
  g.add(head);
  if (cap) rod(g, m, v(0, 1.74, 0), v(0, 1.86, 0), 0.13, 0.12, 9);
}

export interface Kit { surface(s: InsideSurface): THREE.MeshLambertMaterial; rnd(): number; ceiling: number; floor: number }

function drawProp(prop: Prop, g: THREE.Group, kit: Kit): void {
  const { size = 1 } = prop, { rnd } = kit;
  const mesh = (geometry: THREE.BufferGeometry, m: THREE.Material, y = 0) => { const o = new THREE.Mesh(geometry, m); o.position.y = y; g.add(o); return o; };
  if (drawWorks(prop, g, kit) || drawBuilders(prop, g, kit)) return;
  switch (prop.kind) {
    case 'turbine': {
      const low = kit.surface('hall'), skin = MAT.blue;
      box(g, low, [34, 2.2, 7], [0, 1.1, 0]);
      for (let x = -15; x <= 15; x += 5) box(g, low, [1, 2.2, 7.6], [x, 1.1, 0]);
      // From the high pressure end, through four wide low pressure casings, to the generator.
      const shell = (x0: number, x1: number, r: number, m: THREE.Material = skin) => { rod(g, m, v(x0, 3, 0), v(x1, 3, 0), r, r, 14); for (const x of [x0, x1]) { const cap = mesh(new THREE.CircleGeometry(r, 14), m); cap.position.set(x, 3, 0); cap.rotation.y = x === x0 ? -Math.PI / 2 : Math.PI / 2; } };
      shell(-16.4, -11.4, 1.7);
      for (let i = 0; i < 4; i++) { shell(-10.4 + i * 4.6, -6.6 + i * 4.6, 2.5); shell(-6.6 + i * 4.6, -5.8 + i * 4.6, 1.1, MAT.rust); for (const s of [-1, 1]) rod(g, MAT.steel, v(-8.5 + i * 4.6, 5.2, s * 1.2), v(-8.5 + i * 4.6, 6.2, s * 1.2), 0.5, 0.5, 8); }
      for (const s of [-1, 1]) rod(g, MAT.steel, v(-14, 6.2, s * 1.2), v(6.4, 6.2, s * 1.2), 0.5, 0.5, 9);
      shell(8.6, 16, 1.9, MAT.olive);
      for (let x = 9.4; x < 16; x += 1.2) rod(g, MAT.dark, v(x, 3, 0), v(x + 0.2, 3, 0), 1.98, 1.98, 14);
      box(g, MAT.rust, [6, 0.25, 4], [-2, 5.7, 2.6], [0.6, 0.3, 0.2]);
      for (const z of [-3.4, 3.4]) { rod(g, MAT.yellow, v(-17, 3.2, z), v(17, 3.2, z), 0.04, 0.04, 4); for (let x = -17; x <= 17; x += 3.4) rod(g, MAT.yellow, v(x, 2.2, z), v(x, 3.2, z), 0.035, 0.035, 4); }
      break;
    }
    case 'rubble':
      for (let i = 0; i < 26; i++) {
        const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 1.75 * size, s = (0.3 + rnd() * 0.75) * size;
        box(g, i % 4 === 0 ? MAT.rust : i % 5 === 0 ? MAT.dark : kit.surface('burnt'), [s * 1.5, s * 0.6, s], [Math.cos(a) * r, (1.7 * size - r) * rnd() * 0.75, Math.sin(a) * r], [rnd() * 2, rnd() * 3, rnd() * 2]);
      }
      for (let i = 0; i < 5; i++) { const a = rnd() * 6.28; rod(g, MAT.rust, v(Math.cos(a) * 0.6, 0.3, Math.sin(a) * 0.6), v(Math.cos(a) * 1.4 * size, 1.2 + rnd() * size, Math.sin(a) * 1.4 * size), 0.025, 0.025, 4); }
      break;
    case 'slab': {
      box(g, kit.surface('burnt'), [3.4, 3.1 * size + 0.3, 0.7], [0, 1.45 * size, 0], [0.16, 0, 0.03]);
      box(g, kit.surface('burnt'), [2.4, 1.1, 1.1], [0.3, 0.4, 0.35], [0.4, 0.2, 0.1]);
      for (let i = 0; i < 7; i++) rod(g, MAT.rust, v(-1.4 + i * 0.45, 3 * size, 0.2), v(-1.5 + i * 0.5 + rnd() * 0.3, 3.4 * size + rnd() * 0.5, 0.3 + rnd() * 0.5), 0.025, 0.02, 4);
      break;
    }
    case 'pillar': box(g, kit.surface('hall'), [1.1, 30, 1.1], [0, 15, 0]); break;
    case 'cabinet': {
      box(g, MAT.steel, [2.2, 2.2, 0.86], [0, 1.1, 0]);
      for (const s of [-1, 1]) for (const x of [-0.55, 0.55]) { const f = mesh(new THREE.PlaneGeometry(1.06, 2.14), kit.surface('cabinet'), 1.1); f.position.x = x; f.position.z = s * 0.44; f.rotation.y = s < 0 ? Math.PI : 0; }
      break;
    }
    case 'desk':
      box(g, MAT.steel, [2, 0.07, 1], [0, 0.86, 0]);
      for (const x of [-0.8, 0.8]) box(g, MAT.dark, [0.4, 0.82, 0.9], [x, 0.41, 0]);
      box(g, MAT.white, [0.4, 0.03, 0.3], [-0.2, 0.91, 0.1], [0, 0.3, 0]);
      box(g, MAT.dark, [0.3, 0.12, 0.22], [0.5, 0.95, -0.1], [0, 0.4, 0]);
      break;
    case 'panel': {
      const i = size, face = mesh(new THREE.PlaneGeometry(2.36, 3.8, 1, 4), kit.surface(i <= 2 ? 'casing' : 'instruments'), 1.9);
      face.position.z = 0.26;
      box(g, kit.surface('casing'), [2.36, 0.7, 0.5], [0, 4.1, 0.16], [0.2, 0, 0]);
      box(g, MAT.dark, [2.36, 3.8, 0.4], [0, 1.9, 0]);
      if (i === 1) { const disc = mesh(new THREE.CircleGeometry(1.75, 28), kit.surface('mimic'), 2.1); disc.position.z = 0.5; }
      break;
    }
    case 'console': {
      box(g, kit.surface('casing'), [2.14, 0.8, 0.8], [0, 0.4, -0.1]);
      const top = mesh(new THREE.PlaneGeometry(2.14, 1.15), kit.surface('desk'), 0.96);
      top.position.z = 0.02; top.rotation.x = -Math.PI / 2 + 0.28;
      box(g, kit.surface('casing'), [2.14, 0.5, 0.1], [0, 1.2, -0.52], [-0.15, 0, 0]);
      box(g, kit.surface('casing'), [2.14, 0.12, 0.08], [0, 0.78, 0.57]);
      break;
    }
    case 'button':
      rod(g, MAT.steel, v(0, 0.86, 0), v(0, 1.0, 0.03), 0.16, 0.15, 12);
      rod(g, glow(0xff2a14, 2.2), v(0, 1.0, 0.03), v(0, 1.07, 0.045), 0.11, 0.1, 12);
      { const cap = mesh(new THREE.CircleGeometry(0.1, 12), glow(0xff3a1c, 2.2), 1.072); cap.rotation.x = -Math.PI / 2 + 0.2; cap.position.z = 0.046; }
      rod(g, MAT.steel, v(-0.16, 1.0, -0.14), v(0.16, 1.0, -0.14), 0.012, 0.012, 4);
      box(g, MAT.white, [0.3, 0.02, 0.32], [0, 1.16, -0.18], [1.2, 0, 0]);
      break;
    case 'lid': {
      // Two metres of steel, sand and serpentine, with the stumps of the fuel channels still in it.
      const lid = new THREE.Group(), R = 8.4;
      rod(lid, MAT.rust, v(0, 0, -1.5), v(0, 0, 1.5), R, R, 34);
      for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.RingGeometry(0.01, R, 34, 7), kit.surface('steel')); f.position.z = s * 1.5; f.rotation.y = s < 0 ? Math.PI : 0; lid.add(f); }
      for (let x = -7; x <= 7; x += 1.4) for (let y = -7; y <= 7; y += 1.4) {
        if (Math.hypot(x, y) > 7.4) continue;
        const l = 0.5 + rnd() * 1.6, bend = rnd() * 0.7;
        rod(lid, rnd() < 0.5 ? MAT.rust : MAT.steel, v(x, y, 1.4), v(x + bend * 0.3, y - bend, 1.5 + l), 0.13, 0.11, 5);
        if (rnd() < 0.7) rod(lid, MAT.dark, v(x, y, -1.4), v(x + bend * 0.4, y - 0.5 - bend, -1.6 - l * 0.8), 0.1, 0.06, 5);
      }
      lid.position.y = 34 - kit.floor;
      // Its top leans north, over the gap in the railing.
      lid.rotation.x = -0.26;
      g.add(lid);
      break;
    }
    case 'crane':
      // The machine that changed the fuel, thrown against the west wall.
      { const m = new THREE.Group(); box(m, MAT.olive, [4, 7, 3], [0, 4, 0]); box(m, MAT.rust, [4.4, 0.6, 3.4], [0, 7.6, 0]); rod(m, MAT.steel, v(0, 7.5, 0), v(0, 15, 0), 0.9, 0.7, 10); box(m, MAT.dark, [2, 1.6, 0.2], [0, 5, 1.55]); for (const x of [-1.7, 1.7]) rod(m, MAT.steel, v(x, 0, 1.6), v(x, 8, 1.6), 0.16, 0.16, 6); m.rotation.z = 0.13; g.add(m); }
      break;
    case 'plate': {
      const m = new THREE.Group();
      rod(m, MAT.dark, v(0, 0, 0), v(0, 1.5, 0), 5.3, 5.3, 26);
      const top = new THREE.Mesh(new THREE.RingGeometry(0.01, 5.3, 26, 4), kit.surface('steel')); top.rotation.x = -Math.PI / 2; top.position.y = 1.5; m.add(top);
      for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 4.8; rod(m, i % 2 ? MAT.rust : MAT.dark, v(Math.cos(a) * r, 1.4, Math.sin(a) * r), v(Math.cos(a) * r + rnd() * 0.5, 1.7 + rnd() * 1.8, Math.sin(a) * r + rnd() * 0.5), 0.1, 0.09, 5); }
      m.rotation.set(0.1, 0, -0.09);
      m.position.y = 0.1;
      g.add(m);
      break;
    }
    case 'pipes':
      for (const [y, z, r] of [[0.75, 0, 0.5], [1.75, 0.1, 0.38]]) {
        rod(g, rnd() < 0.5 ? MAT.rust : MAT.steel, v(-3, y, z), v(3, y, z), r, r, 11);
        for (const x of [-2.9, -1, 1, 2.9]) rod(g, MAT.dark, v(x - 0.07, y, z), v(x + 0.07, y, z), r + 0.12, r + 0.12, 11);
      }
      for (const x of [-2, 2]) box(g, MAT.concrete, [0.35, 1.4, 1.2], [x, 0.4, 0]);
      for (const x of [-1.9, 0, 1.9]) rod(g, MAT.rust, v(x, 1.8, 0.1), v(x, kit.ceiling, 0.1), 0.2, 0.2, 8);
      break;
    case 'valve': {
      rod(g, MAT.rust, v(0, -0.1, 0), v(0, 1.25, 0), 0.3, 0.2, 8);
      const wheel = mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 16), MAT.red, 1.4);
      wheel.rotation.x = -Math.PI / 2 + 0.3;
      rod(g, MAT.red, v(-0.4, 1.4, 0), v(0.4, 1.4, 0), 0.03, 0.03, 4);
      break;
    }
    case 'lava': mesh(melt('heap', size * 1.15, prop.at[0]), kit.surface('lava')); break;
    case 'stream': mesh(melt('tongue', size, prop.at[0] + prop.at[1]), kit.surface('lava'), 0.02); break;
    case 'foot': {
      mesh(foot(kit.ceiling), kit.surface('bark'));
      // Thinner strands came through the other cable holes.
      for (const [x, z, r] of [[-1.7, 1.1, 0.26], [0.9, -1.9, 0.2]]) { rod(g, kit.surface('bark'), v(x, 1.5, z), v(x + 0.1, 2.6, z), r * 1.5, r * 0.7, 9); rod(g, kit.surface('bark'), v(x + 0.1, 2.6, z), v(x, kit.ceiling, z), r * 0.7, r * 1.3, 9); }
      for (const [x, z, s] of [[2.5, 0.8, 0.8], [1.2, -2.6, 0.7], [2.4, -1.3, 0.55]]) { const o = mesh(melt('tongue', s, x), kit.surface('bark')); o.position.set(x, 0.02, z); o.rotation.y = -Math.atan2(z, x); }
      break;
    }
    case 'ladder':
      for (const z of [-0.35, 0.35]) box(g, MAT.steel, [0.07, 29, 0.07], [0, 14.5 - (kit.floor > 20 ? 25.5 : 0), z]);
      for (let y = 0.3; y < 29; y += 0.42) rod(g, MAT.rust, v(0, y - (kit.floor > 20 ? 25.5 : 0), -0.35), v(0, y - (kit.floor > 20 ? 25.5 : 0), 0.35), 0.025, 0.025, 5);
      break;
    case 'truss': {
      // Part of the roof, hanging by what is left of its joints.
      const m = new THREE.Group(), L = 15;
      for (const [y, z] of [[0, -0.6], [0, 0.6], [1.3, 0]]) rod(m, MAT.rust, v(-L / 2, y, z), v(L / 2, y, z), 0.12, 0.12, 4);
      for (let x = -L / 2; x < L / 2 - 1; x += 1.5) { rod(m, MAT.rust, v(x, 0, -0.6), v(x + 0.75, 1.3, 0), 0.06, 0.06, 4); rod(m, MAT.rust, v(x + 0.75, 1.3, 0), v(x + 1.5, 0, 0.6), 0.06, 0.06, 4); }
      m.rotation.z = 0.62; m.position.y = 7.4;
      g.add(m);
      rod(g, MAT.dark, v(5.6, 11.8, 0), v(5, kit.ceiling, 0), 0.05, 0.05, 4);
      break;
    }
    case 'cables': {
      const low = kit.ceiling < 5, n = low ? 7 : 12;
      for (let i = 0; i < n; i++) {
        const x = (rnd() - 0.5) * (low ? 2.6 : 7), z = (rnd() - 0.5) * (low ? 1.5 : 7), top = kit.ceiling, long = low ? 0.3 + rnd() * 1.1 : 5 + rnd() * (top * 0.6);
        let p = v(x, top, z);
        for (let k = 1; k <= 3; k++) { const q = v(x + (rnd() - 0.5) * 0.3 * k, top - (long * k) / 3, z + (rnd() - 0.5) * 0.3 * k); rod(g, i % 3 ? MAT.dark : MAT.rust, p, q, 0.03, 0.03, 4); p = q; }
      }
      break;
    }
    case 'fire': break;
    case 'column': {
      const high = kit.ceiling;
      box(g, kit.surface('brick'), [1, high, 1], [0, high / 2, 0]);
      box(g, kit.surface('bare'), [1.36, 0.5, 1.36], [0, 0.25, 0]);
      box(g, kit.surface('bare'), [1.5, 0.35, 1.5], [0, high - 0.18, 0]);
      box(g, kit.surface('bare'), [1.24, 0.3, 1.24], [0, high - 0.48, 0]);
      break;
    }
    case 'pump': {
      // An upright motor on its housing, with the pipe it pushed the water into.
      rod(g, kit.surface('bare'), v(0, 0, 0), v(0, 1.1, 0), 1.3, 1.25, 20);
      const lidOf = (y: number, r: number, m: THREE.Material) => { const c = mesh(new THREE.CircleGeometry(r, 20), m, y); c.rotation.x = -Math.PI / 2; };
      lidOf(1.1, 1.25, kit.surface('bare'));
      rod(g, MAT.steel, v(0, 1.1, 0), v(0, 1.5, 0), 0.95, 0.7, 20);
      rod(g, MAT.blue, v(0, 1.5, 0), v(0, 3.1, 0), 0.62, 0.62, 20);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; box(g, MAT.blue, [0.12, 1.4, 0.05], [Math.cos(a) * 0.66, 2.3, -Math.sin(a) * 0.66], [0, a, 0]); }
      rod(g, MAT.dark, v(0, 3.1, 0), v(0, 3.35, 0), 0.66, 0.4, 20);
      lidOf(3.35, 0.4, MAT.dark);
      rod(g, MAT.rust, v(0, 1.25, 0), v(0, 1.25, -1.7), 0.34, 0.34, 14);
      rod(g, MAT.rust, v(0, 1.25, -1.7), v(0, kit.ceiling, -1.7), 0.34, 0.34, 14);
      for (const y of [1.9, 4.2]) rod(g, MAT.dark, v(0, y, -1.7), v(0, y + 0.14, -1.7), 0.46, 0.46, 14);
      break;
    }
    case 'spout': {
      // A smaller drain ends here. What still comes out of it is drawn with the water.
      const r = 0.3 * size, ring = mesh(new THREE.TorusGeometry(r, 0.07 * size, 7, 20), kit.surface('bare')), dark = mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: 0x020302 }));
      ring.position.z = 0.02; dark.position.z = 0.015;
      const stain = mesh(new THREE.PlaneGeometry(r * 2, prop.up ?? 1), kit.surface('silt'), -(prop.up ?? 1) / 2);
      stain.position.z = 0.01;
      break;
    }
    case 'roots':
      // The poplars of the park have found the water.
      for (let i = 0; i < 15; i++) {
        const x = (rnd() - 0.5) * 2.2, z = (rnd() - 0.5) * 1.6, long = 0.5 + rnd() * 1.5, thick = 0.012 + rnd() * 0.03;
        let a = v(x, kit.ceiling + 0.05, z);
        const lean = rnd() * 6.28, far = 0.2 + rnd() * 0.3; for (let k = 1; k <= 9; k++) { const s = k / 9, b = v(x + Math.cos(lean + s * 2.2) * far * s + (rnd() - 0.5) * 0.05, kit.ceiling - long * s, z + Math.sin(lean + s * 2.2) * far * s + (rnd() - 0.5) * 0.05); rod(g, MAT.bark, a, b, thick * (1.12 - s * 0.95), thick * (1.01 - s * 0.95), 5); a = b; }
      }
      break;
    case 'rungs': {
      // `size` is how far the ladder goes on above the ceiling. The last rung at the bottom is missing.
      const high = kit.ceiling + size;
      for (const x of [-0.28, 0.28]) box(g, MAT.steel, [0.05, high - 0.7, 0.05], [x, 0.7 + (high - 0.7) / 2, 0]);
      for (let y = 0.8; y < high; y += 0.38) rod(g, MAT.rust, v(-0.28, y, 0), v(0.28, y, 0), 0.02, 0.02, 6);
      break;
    }
    case 'sluice': {
      // A stand with two hand wheels, dials, and the spindle that goes down to the gate.
      box(g, MAT.steel, [2.6, 0.16, 0.7], [0, 0.08, 0]);
      for (const x of [-0.72, 0.72]) {
        rod(g, MAT.olive, v(x, 0.1, 0), v(x, 1.2, 0), 0.26, 0.17, 14);
        const wheel = mesh(new THREE.TorusGeometry(0.56, 0.05, 9, 30), MAT.red, 1.3);
        wheel.position.set(x, 1.36, 0.3); wheel.rotation.x = 0.16;
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI, c = Math.cos(a) * 0.54, q = Math.sin(a) * 0.54; rod(g, MAT.red, v(x - c, 1.36 - q, 0.3 + q * 0.16), v(x + c, 1.36 + q, 0.3 - q * 0.16), 0.028, 0.028, 6); }
        rod(g, MAT.steel, v(x, 1.36, -0.1), v(x, 1.36, 0.36), 0.09, 0.09, 10);
      }
      box(g, MAT.steel, [0.72, 1.7, 0.4], [0, 0.95, -0.1]);
      for (const [x, y] of [[-0.17, 1.55], [0.17, 1.55], [-0.17, 1.2], [0.17, 1.2]]) { const dial = mesh(new THREE.CircleGeometry(0.13, 18), MAT.white, y); dial.position.x = x; dial.position.z = 0.11; box(g, MAT.dark, [0.015, 0.11, 0.01], [x, y + 0.03, 0.12], [0, 0, x * 5 + y]); }
      const lamp = mesh(new THREE.SphereGeometry(0.06, 10, 8), glow(0xff3a20, 1.6), 1.88); lamp.position.z = 0.06;
      rod(g, MAT.steel, v(0, 1.8, -0.15), v(0, kit.ceiling, -0.15), 0.1, 0.1, 10);
      break;
    }
    case 'raft': {
      const ring = new THREE.Group();
      for (const z of [-0.62, 0.62]) rod(ring, MAT.olive, v(-1.1, 0.35, z), v(1.1, 0.35, z), 0.24, 0.24, 14);
      for (const x of [-1.12, 1.12]) { rod(ring, MAT.olive, v(x, 0.35, -0.62), v(x, 0.35, 0.62), 0.24, 0.24, 14); for (const z of [-0.62, 0.62]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), MAT.olive); c.position.set(x, 0.35, z); ring.add(c); } }
      box(ring, MAT.dark, [2.2, 0.06, 1.2], [0, 0.22, 0]);
      rod(ring, MAT.yellow, v(-0.8, 0.62, 0.7), v(0.9, 0.62, 0.5), 0.02, 0.02, 6);
      box(ring, MAT.yellow, [0.4, 0.03, 0.16], [1, 0.62, 0.48], [0, 0.1, 0]);
      g.add(ring);
      break;
    }
    case 'bunk':
      for (const x of [-0.95, 0.95]) for (const z of [-0.4, 0.4]) box(g, MAT.steel, [0.05, 1.8, 0.05], [x, 0.9, z]);
      for (const y of [0.45, 1.3]) { box(g, MAT.steel, [1.95, 0.05, 0.85], [0, y, 0]); if (rnd() < 0.75) box(g, rnd() < 0.5 ? MAT.olive : MAT.white, [1.85, 0.12, 0.8], [0, y + 0.08, 0], [0, 0, (rnd() - 0.5) * 0.04]); if (rnd() < 0.6) box(g, MAT.white, [0.35, 0.1, 0.55], [0.7, y + 0.18, 0], [0, rnd() * 0.5, 0]); }
      break;
    case 'crates':
      box(g, MAT.olive, [0.85, 0.5, 0.6], [-0.3, 0.25, 0]);
      box(g, MAT.olive, [0.7, 0.42, 0.55], [-0.24, 0.71, 0.02], [0, 0.2, 0]);
      box(g, MAT.yellow, [0.5, 0.36, 0.4], [0.5, 0.18, 0.06], [0, -0.3, 0]);
      for (const [x, y] of [[-0.3, 0.5], [-0.24, 0.92]]) box(g, MAT.steel, [0.09, 0.03, 0.62], [x, y, 0]);
      break;
    case 'bedroll':
      box(g, MAT.blue, [1.9, 0.1, 0.7], [0, 0.05, 0]);
      rod(g, MAT.olive, v(-0.85, 0.16, -0.32), v(-0.85, 0.16, 0.32), 0.13, 0.13, 12);
      box(g, MAT.olive, [1.1, 0.05, 0.74], [0.35, 0.12, 0.02], [0, 0.12, 0]);
      break;
    case 'tied':
      rod(g, MAT.olive, v(-0.36, 0.17, 0), v(0.36, 0.17, 0), 0.17, 0.17, 14);
      for (const x of [-0.2, 0.2]) rod(g, MAT.white, v(x - 0.02, 0.17, 0), v(x + 0.02, 0.17, 0), 0.178, 0.178, 14);
      break;
    case 'lantern': {
      rod(g, MAT.dark, v(0, 0, 0), v(0, 0.08, 0), 0.09, 0.09, 12);
      rod(g, glow(0xffc070, 1.5), v(0, 0.08, 0), v(0, 0.24, 0), 0.06, 0.06, 12);
      rod(g, MAT.dark, v(0, 0.24, 0), v(0, 0.32, 0), 0.09, 0.04, 12);
      break;
    }
  }
}

/** The people of the night shift, seen only while the night is there. */
export function ghostly(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { power: { value: 0 }, time: { value: 0 } },
    vertexShader: `varying vec3 n; varying vec3 e; varying vec3 w; void main() { w = (modelMatrix * vec4(position, 1.0)).xyz;
      vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 n; varying vec3 e; varying vec3 w; uniform float power; uniform float time;
      void main() { float rim = 0.2 + 0.8 * pow(1.0 - abs(dot(n, e)), 1.6); float wave = 0.82 + 0.18 * sin(w.y * 22.0 - time * 3.0);
      gl_FragColor = vec4(vec3(1.0, 0.93, 0.76) * rim * wave * power * 0.75, 1.0); }`,
  });
}

/** One figure of light that somebody else moves. */
export function figure(): { root: THREE.Group; power(k: number, time: number): void } {
  const body = new THREE.Group(), arm = new THREE.Group(), material = ghostly(), root = new THREE.Group();
  person(body, arm, material);
  arm.position.set(0.24, 1.45, 0);
  arm.rotation.x = -0.85;
  body.add(arm);
  root.add(freeze(body));
  return { root, power(k, time) { material.uniforms.power.value = k; material.uniforms.time.value = time % 1000; } };
}

/** Builds everything indoors that does not change when the chapter starts over. */
export function buildInsideView(level: Level): CityView {
  const inside = level.inside!, { plan } = inside, root = new THREE.Group(), baker = new Baker(level, plan.lamps), rnd = seeded(44);
  const floors = plan.storeys.map(() => { const g = new THREE.Group(); root.add(g); return g; });
  const materials = new Map<InsideSurface, THREE.MeshLambertMaterial>(), skins = new Map<THREE.Material, THREE.MeshLambertMaterial>();
  const surface = (s: InsideSurface) => {
    let m = materials.get(s);
    if (!m) materials.set(s, (m = baked(new THREE.MeshLambertMaterial({ map: insideTexture(s).map }))));
    return m;
  };
  /** Paint that other chapters use too, made ready for stored light. */
  const skin = (m: THREE.Material) => {
    if (!(m instanceof THREE.MeshLambertMaterial) || [...materials.values()].includes(m)) return m;
    let s = skins.get(m);
    if (!s) skins.set(m, (s = baked(m)));
    return s;
  };
  const put = (storey: number, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    if (material instanceof THREE.MeshLambertMaterial) baker.apply(geometry);
    const m = new THREE.Mesh(geometry, material);
    floors[storey].add(m);
    return m;
  };

  const sheets = new Map<string, Sheet>();
  buildRooms(inside, (storey, s) => {
    const key = `${storey}/${s}`;
    let sheet = sheets.get(key);
    if (!sheet) sheets.set(key, (sheet = new Sheet()));
    return sheet;
  });
  for (const [key, sheet] of sheets) { const [storey, s] = key.split('/'); put(Number(storey), sheet.geometry(), surface(s as InsideSurface)); }

  const still = plan.storeys.map(() => new THREE.Group());
  for (const prop of plan.props) {
    // What hangs on a wall belongs to the room in front of it.
    const [px, pz] = prop.kind === 'spout' ? [prop.at[0] + Math.sin(prop.turn ?? 0) * 0.3, prop.at[1] + Math.cos(prop.turn ?? 0) * 0.3] : prop.at;
    const room = inside.roomAt(px, pz)!, floor = floorOf(room, px, pz), g = new THREE.Group();
    // The lid hangs in the shaft, where there is no floor.
    const y = prop.kind === 'lid' ? 35.5 : floor;
    g.position.set(prop.at[0], y + (prop.up ?? 0), prop.at[1]);
    g.rotation.y = prop.turn ?? 0;
    drawProp(prop, g, { surface, rnd, ceiling: room.top - y - (prop.up ?? 0), floor: y });
    still[room.storey].add(g);
  }

  // The shaft of the reactor, from the hall down to the room below, seen from both ends.
  let blaze: { bed: THREE.Mesh; fire: THREE.Mesh } | null = null;
  const { shaft } = plan, above = shaft ? inside.roomAt(shaft.at[0], shaft.at[1])!.storey : 0;
  if (shaft) {
    const under = plan.storeys.findIndex((s) => s.rooms.some((r) => r.open));
    const tube = (storey: number, x: number, z: number, y0: number, y1: number) => {
      const g = new THREE.CylinderGeometry(shaft.r + 0.1, shaft.r + 0.1, y1 - y0, 40, 10, true).toNonIndexed(), uv = g.getAttribute('uv'), n = g.getAttribute('normal'), p = g.getAttribute('position');
      for (let i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) * 13, (uv.getY(i) * (y1 - y0)) / 4); n.setXYZ(i, -n.getX(i), 0, -n.getZ(i)); }
      // Seen from within, so the triangles are turned round.
      for (let i = 0; i < p.count; i += 3) for (const a of [p, uv, n]) for (let c = 0; c < a.itemSize; c++) { const t = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, t); }
      g.translate(x, (y0 + y1) / 2, z);
      put(storey, g, surface('burnt'));
    };
    tube(above, shaft.at[0], shaft.at[1], 9, 35.5);
    tube(under, shaft.at[0] - plan.storeys[above].shift[0], shaft.at[1], 15, 35.5);
    // Embers at the bottom, and the light that burns there on the night itself.
    const bed = new THREE.Mesh(new THREE.CircleGeometry(shaft.r, 30), glow(0xff6a24, 0.25)), fire = new THREE.Mesh(new THREE.CylinderGeometry(shaft.r * 0.94, shaft.r * 0.7, 44, 30, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { power: { value: 0 }, time: { value: 0 } },
      vertexShader: 'varying vec2 at; varying vec3 n; varying vec3 e; void main() { at = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: `varying vec2 at; varying vec3 n; varying vec3 e; uniform float power; uniform float time;
        void main() { float wave = 0.75 + 0.25 * sin(at.y * 46.0 - time * 7.0 + sin(at.x * 31.0) * 2.0);
        gl_FragColor = vec4(mix(vec3(1.0, 0.45, 0.12), vec3(0.55, 0.8, 1.0), at.y) * wave * power * pow(abs(dot(n, e)), 1.5) * (1.0 - at.y) * 0.8, 1.0); }`,
    }));
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(shaft.at[0], 11, shaft.at[1]);
    fire.position.set(shaft.at[0], 34, shaft.at[1]);
    floors[above].add(bed, fire);
    blaze = { bed, fire };
  }
  // The walls of the hole that the melt made, and what glows at its rim.
  for (const l of plan.links) if (l.kind === 'drop' && l.r < 3) {
    const s = inside.roomAt(...l.at)!.storey, g = new THREE.Mesh(new THREE.CylinderGeometry(l.r + 0.35, l.r, 2.4, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x1c0d06, side: THREE.BackSide }));
    g.position.set(l.at[0], l.from - 1.15, l.at[1]);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(l.r + 0.25, 0.28, 6, 16), surface('lava'));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(l.at[0], l.from, l.at[1]);
    still[s].add(rim);
    const deep = new THREE.Mesh(new THREE.CircleGeometry(l.r, 14), glow(0x1c3a1c, 0.7));
    deep.rotation.x = -Math.PI / 2;
    deep.position.set(l.at[0], l.from - 2.3, l.at[1]);
    floors[s].add(g, deep);
  }

  // Lamps under the ceiling. Which of them burn depends on the time.
  const tubes = { then: glow(0xffe2ac, 1.6), now: glow(0xffffff, 0), both: glow(0xffffff, 1) };
  for (const l of plan.lamps) {
    if (!l.tube) continue;
    const room = inside.roomAt(...l.at)!, y = Math.min(l.y, room.top - 0.06), [x0, z0, x1, z1] = room.at, lengthwise = x1 - x0 > z1 - z0;
    box(still[room.storey], MAT.steel, lengthwise ? [1.5, 0.08, 0.34] : [0.34, 0.08, 1.5], [l.at[0], y, l.at[1]]);
    const strong = Math.max(...l.color), color = new THREE.Color(...l.color).multiplyScalar(1.5 / strong);
    const m = new THREE.Mesh(new THREE.BoxGeometry(...(lengthwise ? [1.3, 0.07, 0.2] : [0.2, 0.07, 1.3])), l.when === 'then' ? tubes.then : new THREE.MeshBasicMaterial({ color }));
    m.position.set(l.at[0], y - 0.07, l.at[1]);
    m.userData.when = l.when;
    floors[room.storey].add(m);
    if (l.far) {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([l.at[0], y - 0.2, l.at[1]], 3));
      floors[room.storey].add(new THREE.Points(g, new THREE.PointsMaterial({ map: grain(), color, size: 7, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false })));
    }
  }
  // Railings around stairs and the shaft.
  for (const p of level.prisms) {
    if (!p.open || p.unseen) continue;
    const [a, b] = p.outline, s = inside.roomAt(a[0], a[1])?.storey ?? above, g = still[s];
    for (const y of [0.55, 1.1]) rod(g, MAT.yellow, v(a[0], p.y0 + y, a[1]), v(b[0], p.y0 + y, b[1]), 0.035, 0.035, 5);
    rod(g, MAT.yellow, v(a[0], p.y0 - 0.1, a[1]), v(a[0], p.y0 + 1.1, a[1]), 0.035, 0.035, 5);
  }
  still.forEach((g, i) => { for (const m of freeze(g).children as THREE.Mesh[]) put(i, m.geometry, skin(m.material as THREE.Material)); });

  // What shows through the holes in the roof.
  const skies = plan.storeys.flatMap((_, i) => inside.rooms.filter((r) => r.storey === i && (r.top - r.y > 24 || plan.lamps.some((l) => l.when === 'now' && l.range === 1 && l.at[0] > r.at[0] && l.at[0] < r.at[2] && l.at[1] > r.at[1] && l.at[1] < r.at[3])) && !r.stairs && !r.air && r.at[2] - r.at[0] > 13)).map((r) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r.at[2] - r.at[0], r.at[3] - r.at[1]), new THREE.MeshBasicMaterial({ fog: false }));
    m.rotation.x = Math.PI / 2;
    m.position.set((r.at[0] + r.at[2]) / 2, r.top + 3, (r.at[1] + r.at[3]) / 2);
    floors[r.storey].add(m);
    return m.material;
  });

  const water = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 w; varying float far; void main() { w = (modelMatrix * vec4(position, 1.0)).xyz; vec4 m = viewMatrix * vec4(w, 1.0); far = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 w; varying float far; uniform float time;
      void main() { vec3 e = normalize(cameraPosition - w);
      vec2 r = vec2(sin(w.x * 3.1 + time * 1.3) + sin(w.z * 5.3 - time * 1.7 + w.x), cos(w.z * 3.7 + time * 1.1) + sin(w.x * 6.1 + time * 2.1)) * 0.05;
      float skim = pow(1.0 - max(dot(e, normalize(vec3(r.x, 1.0, r.y))), 0.0), 3.0);
      float glint = pow(max(0.0, sin(w.x * 2.3 + r.x * 40.0 + time) * sin(w.z * 2.9 + r.y * 40.0)), 12.0);
      vec3 c = vec3(0.0012, 0.0024, 0.0017) + vec3(0.012, 0.02, 0.013) * skim + vec3(0.05, 0.07, 0.04) * glint * exp(-far * 0.12);
      gl_FragColor = vec4(c, 0.6 + 0.3 * skim); }`,
  });
  // Daylight that falls down the shafts, and water that falls out of the drains.
  for (const w of plan.wells ?? []) {
    const s = inside.roomAt(...w.at)!.storey, { top, y: base } = inside.roomAt(...w.at)!, day = w.shut ? 0 : 1, [x, z] = w.at;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(w.r, w.r, w.up, 22, 4, true), new THREE.MeshBasicMaterial({ map: insideTexture('brick').map, vertexColors: true, side: THREE.BackSide })), p = tube.geometry.getAttribute('position'), shade = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) shade.fill(0.05 + day * 0.75 * Math.max(0, p.getY(i) / w.up + 0.5) ** 1.6, i * 3, i * 3 + 3);
    tube.geometry.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    tube.position.set(x, top + w.up / 2, z);
    const sky = new THREE.Mesh(new THREE.CircleGeometry(w.r, 22), day ? glow(0xd8b888, 1.1) : MAT.rust);
    sky.rotation.x = Math.PI / 2;
    sky.position.set(x, top + w.up - 0.02, z);
    const collar = new THREE.Mesh(new THREE.RingGeometry(w.r - 0.01, w.r + 0.34, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: insideTexture('bare').map, color: day ? 0x9a8a70 : 0x4a4238 }));
    collar.position.set(x, top - 0.015, z);
    floors[s].add(tube, sky, collar);
    if (w.bars) for (let i = -3; i <= 3; i++) { const l = w.r * Math.sqrt(1 - (i / 4) ** 2); rod(floors[s], MAT.dark, v(x + (i / 4) * w.r, top + w.up - 0.3, z - l), v(x + (i / 4) * w.r, top + w.up - 0.3, z + l), 0.035); }
    if (!day) continue;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(w.r * 0.92, w.r * 1.5, top - base, 26, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 at; varying vec3 n; varying vec3 e; void main() { at = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 at; varying vec3 n; varying vec3 e; void main() { gl_FragColor = vec4(vec3(0.5, 0.42, 0.3) * pow(abs(dot(n, e)), 3.0) * (0.02 + 0.2 * at.y) * smoothstep(0.0, 0.3, at.y), 1.0); }',
    }));
    beam.position.set(x, (top + base) / 2, z);
    beam.renderOrder = 2;
    floors[s].add(beam);
  }
  const falls = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 at; varying float far; void main() { at = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); far = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec2 at; varying float far; uniform float time;
      void main() { float s = sin(at.x * 34.0 + sin(at.y * 5.0 + time * 9.0)) * sin(at.x * 57.0 + at.y * 7.0 + time * 13.0) * 0.5 + 0.5;
      float edge = smoothstep(0.0, 0.25, at.x) * smoothstep(1.0, 0.75, at.x);
      gl_FragColor = vec4(vec3(0.05, 0.065, 0.055) * (0.6 + s) * exp(-far * 0.05), edge * (0.22 + 0.4 * s)); }`,
  });
  for (const o of plan.props) if (o.kind === 'spout') {
    const up = o.up ?? 1, r = 0.26 * (o.size ?? 1), out = 0.32 * (o.size ?? 1), n = 8, sheet = new THREE.PlaneGeometry(r * 1.5, 1, 1, n), p = sheet.getAttribute('position');
    // Thrown out a little, and then it only falls.
    for (let i = 0; i < p.count; i++) { const k = 0.5 - p.getY(i); p.setY(i, -r * 0.6 - k * k * (up - r * 0.6)); p.setZ(i, 0.04 + k * out); p.setX(i, p.getX(i) * (1 - k * 0.3)); }
    const room = inside.roomAt(o.at[0] + Math.sin(o.turn ?? 0) * 0.3, o.at[1] + Math.cos(o.turn ?? 0) * 0.3)!, m = new THREE.Mesh(sheet, falls);
    m.position.set(o.at[0], room.y + up, o.at[1]);
    m.rotation.y = o.turn ?? 0;
    m.renderOrder = 2;
    floors[room.storey].add(m);
  }

  const levels: { mesh: THREE.Mesh; room: PlacedRoom }[] = [];
  const drain = (k: number) => { for (const { mesh, room } of levels) { const deep = (room.water ?? 0) + (room.flood ?? 0) * (1 - k); mesh.position.y = room.y + deep; mesh.visible = deep > 0.03; } };
  for (const r of inside.rooms) if (r.water || r.flood) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r.at[2] - r.at[0], r.at[3] - r.at[1]), water);
    m.rotation.x = -Math.PI / 2;
    m.position.set((r.at[0] + r.at[2]) / 2, 0, (r.at[1] + r.at[3]) / 2);
    levels.push({ mesh: m, room: r });
    m.renderOrder = 1;
    floors[r.storey].add(m);
  }

  drain(0);

  const timed = floors.flatMap((g) => g.children.filter((m) => m.userData.when));
  let dark = 1;
  return {
    root,
    update(x, z, time) {
      const here = inside.roomAt(x, z)?.storey;
      if (here !== undefined) floors.forEach((g, i) => { g.visible = i === here; });
      // Old tubes drop out for a moment now and then.
      const dip = Math.sin(time * 1.7) * Math.sin(time * 2.9) * Math.sin(time * 0.61) > 0.55 && Math.sin(time * 61) > 0 ? 0.45 : 1;
      mood.flick.value = dip;
      tubes.then.color.setRGB(1.6, 1.35, 0.95).multiplyScalar(0.03 + dark * dip);
      for (const m of timed) if (m.userData.when === 'now') m.visible = dark < 0.5;
      for (const s of skies) if (level.source.south) s.color.setRGB(0.5, 0.49, 0.44); else s.color.setRGB(0.1 + dark * 0.05, 0.105 - dark * 0.072, 0.105 - dark * 0.098);
      water.uniforms.time.value = time % 1000;
      falls.uniforms.time.value = time % 1000;
      if (!blaze) return;
      const flame = blaze.fire.material as THREE.ShaderMaterial;
      flame.uniforms.power.value = dark;
      flame.uniforms.time.value = time % 1000;
      blaze.fire.visible = dark > 0.03;
      (blaze.bed.material as THREE.MeshBasicMaterial).color.setRGB(1, 0.38, 0.12).multiplyScalar(0.25 + dark * 2.4);
    },
    drain,
    uncover() { /* Nothing stands over the reactor in here. */ },
    night(k) { dark = k; mood.dark.value = k; },
  };
}

/** What is made anew each time the chapter starts: papers, signs, flames, the light of the Foot, and dust. */
export function buildInsideScenery(level: Level, scene: THREE.Scene, floor: (x: number, z: number) => number): Scenery {
  const { plan } = level.inside!, rnd = seeded(13), still = new THREE.Group();
  for (const { at: [x, z] } of level.source.notes) {
    const g = new THREE.Group(), paper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.55), glow(0xe8dcb0, 0.8));
    rod(g, MAT.steel, v(0, 0, 0), v(0, 1.1, 0), 0.06);
    paper.position.y = 1.15;
    paper.rotation.set(0.35, 0.5, 0);
    g.add(paper);
    g.position.set(x, floor(x, z), z);
    still.add(g);
  }
  scene.add(freeze(still));
  for (const s of level.source.signs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.width, s.height), new THREE.MeshBasicMaterial({ map: signTexture(s.lines, s.ink ?? '#e8dcb0', null), transparent: true, opacity: 0.6 }));
    m.position.set(s.at[0], floor(s.at[0] + Math.sin(s.turn), s.at[1] + Math.cos(s.turn)) + s.y, s.at[1]);
    m.rotation.y = s.turn;
    scene.add(m);
  }
  // Lit signs show every way out.
  for (const { at: [x, z], y, turn, arrow, post, dark } of plan.exits) {
    const g = new THREE.Group(), map = signTexture(dark ? ['017/2', arrow] : [`ВЫХОД ${arrow}`, 'EXIT'], '#eafff0', '#0c6a3c', 256, 128);
    for (const back of post ? [0, Math.PI] : [0]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.62), new THREE.MeshBasicMaterial({ map, fog: false }));
      m.rotation.y = back;
      m.position.set(0, y, back ? -0.03 : 0.03);
      g.add(m);
    }
    if (dark) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      m.position.set(0, 1.1, 0.03);
      g.add(m);
    }
    if (post) rod(g, MAT.steel, v(0, 0, 0), v(0, y + 0.3, 0), 0.05);
    g.position.set(x, floor(x + Math.sin(turn) * 0.5, z + Math.cos(turn) * 0.5), z);
    g.rotation.y = turn;
    scene.add(g);
  }
  const flames: THREE.Mesh[] = [];
  for (const p of plan.props) if (p.kind === 'fire') for (let i = 0; i < 12; i++) {
    const f = new THREE.Mesh(new THREE.TetrahedronGeometry(0.7), glow(i % 2 ? 0xff6a1c : 0xffb84a, 1.8));
    f.position.set(p.at[0] + (rnd() - 0.5) * 3, 0, p.at[1] + (rnd() - 0.5) * 3);
    f.userData.base = floor(...p.at);
    scene.add(f);
    flames.push(f);
  }
  const heart = new THREE.PointLight(0xff7a30, 0, 15);
  if (plan.finale) {
    const [fx, fz] = plan.finale.give;
    heart.position.set(fx, floor(fx, fz) + 2.2, fz);
    scene.add(heart);
  }

  const COUNT = 300, SPAN = 16, seeds = new Float32Array(COUNT * 3).map(() => rnd() * SPAN);
  const geometry = new THREE.BufferGeometry(), dust = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3);
  geometry.setAttribute('position', dust);
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0x8a8474, map: grain(), size: 0.039, transparent: true, depthWrite: false, opacity: 0.55 }));
  points.frustumCulled = false;
  scene.add(points);
  let flash = 0, last = 0;
  const wrap = (n: number) => ((n % SPAN) + SPAN) % SPAN - SPAN / 2;
  return {
    dark: 1,
    flash() { flash = 1; },
    update(time, camera) {
      flash = Math.max(0, flash - (time - last) * 0.5);
      last = time;
      heart.intensity = 16 + 7 * Math.sin(time * 1.9) + flash * 60;
      flames.forEach((f, i) => {
        const k = (time * 0.9 + i * 0.21) % 1;
        f.visible = this.dark > 0.5;
        f.position.y = f.userData.base + 0.4 + k * 2.6;
        f.scale.setScalar(1.15 - k);
        f.rotation.set(time * 3 + i, time * 2, 0);
      });
      for (let i = 0; i < COUNT; i++) {
        dust.setXYZ(i, camera.x + wrap(seeds[i * 3] + time * 0.12 - camera.x), camera.y + wrap(seeds[i * 3 + 1] - time * 0.1 - camera.y) * 0.5, camera.z + wrap(seeds[i * 3 + 2] + Math.sin(time * 0.3 + i) * 0.3 - camera.z));
      }
      dust.needsUpdate = true;
    },
  };
}

/** The figures of the night shift. They turn to the player, and point the way while they speak of it. */
export class Shift {
  private readonly all: { root: THREE.Group; arm: THREE.Group; material: ReturnType<typeof ghostly>; to: Spot | null; until: number }[];

  constructor(private readonly ghosts: Ghost[], scene: THREE.Scene, private readonly floor: (x: number, z: number) => number) {
    this.all = ghosts.map(({ at: [x, z], turn }) => {
      const root = new THREE.Group(), body = new THREE.Group(), arm = new THREE.Group(), limb = new THREE.Group(), material = ghostly();
      person(body, limb, material);
      arm.add(freeze(limb));
      arm.position.set(0.24, 1.45, 0);
      root.add(freeze(body), arm);
      root.position.set(x, floor(x, z), z);
      root.rotation.y = turn;
      scene.add(root);
      return { root, arm, material, to: null, until: 0 };
    });
  }

  /** Lifts the arm towards a place, for as long as the words take. */
  point(index: number, to: Spot, until: number): void { Object.assign(this.all[index], { to, until }); }

  update(time: number, dt: number, player: { x: number; z: number }, dark: number, away: (p: { x: number; z: number }) => boolean): void {
    const ease = Math.min(1, dt * 4), near = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * ease;
    this.all.forEach((g, i) => {
      const { root, arm, material } = g, { at: [x, z], turn } = this.ghosts[i], d = Math.hypot(player.x - x, player.z - z);
      root.visible = d < 90 && !away({ x, z });
      if (!root.visible) return;
      const pointing = g.to && time < g.until, bearing = (px: number, pz: number) => Math.atan2(-(px - x), -(pz - z));
      root.rotation.y = near(root.rotation.y, d < 7 ? bearing(player.x, player.z) : turn);
      root.position.y = this.floor(x, z) + 0.03 * Math.sin(time * 1.6 + i);
      // Bent over the work, or stretched out towards the way.
      arm.rotation.order = 'YXZ';
      arm.rotation.x = near(arm.rotation.x, pointing ? 0.05 : -0.85);
      arm.rotation.y = near(arm.rotation.y, pointing ? bearing(g.to![0], g.to![1]) - root.rotation.y : 0);
      // By day they are fainter, but they never leave.
      material.uniforms.power.value = 0.5 + dark * 0.5 + (time < g.until ? 0.25 : 0);
      material.uniforms.time.value = time % 1000;
    });
  }
}

/** Places on the way, with the height of the floor where there is more than one. */
type Path = [x: number, z: number, y?: number][];

/** One of the night shift walks ahead of the player. Small lights run along the way too, for a player who asked or got lost. */
export class Guide {
  private readonly walker = new THREE.Group();
  private readonly body = ghostly();
  private shown = 0;
  private readonly beads: THREE.InstancedMesh;
  private readonly material = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private path: Path = [];
  private stale = 0;

  constructor(scene: THREE.Scene, private readonly floor: (x: number, z: number, y?: number) => number) {
    this.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), this.material, 24);
    this.beads.frustumCulled = false;
    const figure = new THREE.Group(), arm = new THREE.Group();
    person(figure, arm, this.body);
    arm.position.set(0.24, 1.45, 0);
    // The arm stays stretched out ahead.
    figure.add(arm);
    this.walker.add(freeze(figure));
    scene.add(this.walker);
    scene.add(this.beads);
  }

  /** `leads` keeps the figure in sight, `on` the lights. */
  update(time: number, dt: number, leads: boolean, on: boolean, way: () => Path): void {
    const { material, beads } = this;
    this.stale -= dt;
    if ((leads || on || this.shown > 0.02) && this.stale <= 0) { this.stale = 0.2; this.path = way(); }
    this.walk(time, dt, leads);
    material.opacity += ((on ? 0.95 : 0) - material.opacity) * Math.min(1, dt * 3);
    beads.visible = material.opacity > 0.02;
    if (!beads.visible) return;
    const place = new THREE.Matrix4(), { path } = this;
    for (let i = 0; i < beads.count; i++) {
      const at = along(path, 1.2 + i * 1.3 + ((time * 2.6) % 1.3));
      if (!at) { beads.setMatrixAt(i, place.makeScale(0, 0, 0)); continue; }
      const [x, z, y] = at;
      beads.setMatrixAt(i, place.makeTranslation(x, this.floor(x, z, y) + 0.75 + Math.sin(time * 2 + i) * 0.1, z));
    }
    beads.instanceMatrix.needsUpdate = true;
  }

  private walk(time: number, dt: number, leads: boolean): void {
    const { walker, path, body } = this, end = path[path.length - 1], to = along(path, 7) ?? end;
    if (to) {
      const { position: p, rotation: r } = walker, dx = to[0] - p.x, dz = to[1] - p.z, d = Math.hypot(dx, dz);
      // Too far to walk there unseen: it goes out, and lights up again ahead.
      if (d > 14) { this.shown = Math.max(0, this.shown - dt * 4); if (this.shown === 0) p.set(to[0], 0, to[1]); }
      else {
        const step = Math.min(d, 10 * dt), ahead = along(path, 10) ?? end;
        if (d > 0.05) { p.x += (dx / d) * step; p.z += (dz / d) * step; }
        const face = d > 0.4 ? Math.atan2(-dx, -dz) : Math.hypot(ahead[0] - p.x, ahead[1] - p.z) > 0.5 ? Math.atan2(-(ahead[0] - p.x), -(ahead[1] - p.z)) : r.y;
        r.y += Math.atan2(Math.sin(face - r.y), Math.cos(face - r.y)) * Math.min(1, dt * 5);
        this.shown = Math.max(0, Math.min(1, this.shown + (leads ? dt : -dt) * 1.6));
      }
      p.y = this.floor(p.x, p.z) + 0.05 + Math.abs(Math.sin(time * 6)) * Math.min(1, d) * 0.06;
    }
    walker.visible = this.shown > 0.02;
    body.uniforms.power.value = this.shown * 0.9;
    body.uniforms.time.value = time % 1000;
  }
}

/** The place `left` metres along a path, or null if the path is shorter. */
function along(path: Path, left: number): Path[number] | null {
  for (let k = 1; k < path.length; k++) {
    const [a, b] = [path[k - 1], path[k]], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= long) {
      const k = left / (long || 1);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] === undefined || b[2] === undefined ? undefined : a[2] + (b[2] - a[2]) * k];
    }
    left -= long;
  }
  return null;
}
