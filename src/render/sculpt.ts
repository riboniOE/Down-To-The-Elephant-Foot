import * as THREE from 'three';
import { seeded } from '../random';
import type { RGB } from './textures';

export type P3 = [number, number, number];

interface Part {
  bone: number;
  a: P3; b: P3; ra: number; rb: number;
  color: RGB;
  /** How softly it melts into its neighbours, in metres. */
  soft: number;
  /** Stretches the part along each axis. */
  scale: P3;
  /** Takes away instead of adding: mouths and eye sockets. */
  cut: boolean;
  /** 0 is dry fur or cloth, 1 is wet flesh. */
  wet: number;
  /** A flat-sided block around `a` in place of a lump: half its size along each axis, and how far it leans, in radians. */
  block?: { half: P3; lean: number };
}

/** What a hair, a rag or a weed looks like. */
export interface Blade { long: number; wide: number; dir: P3; color: RGB }

type Look = Partial<Pick<Part, 'soft' | 'scale' | 'cut' | 'wet' | 'block'>>;

interface Piece { parts: Part[]; cell: number; bump?: (x: number, y: number, z: number) => number; paint?: Paint }
/** Changes the colour of a place on the skin. Works on the numbers it is given. */
type Paint = (p: P3, n: P3, color: RGB) => void;

/** Smooth noise between 0 and 1. */
export function noise3(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z);
  const h = (i: number, j: number, k: number) => {
    let n = Math.imul(X + i, 374761393) ^ Math.imul(Y + j, 668265263) ^ Math.imul(Z + k, 1103515245);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const m = (a: number, b: number, t: number) => a + (b - a) * t;
  return m(m(m(h(0, 0, 0), h(1, 0, 0), u), m(h(0, 1, 0), h(1, 1, 0), u), v), m(m(h(0, 0, 1), h(1, 0, 1), u), m(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

/** Distance from a place to the skin of one part. Negative inside. */
function toPart(q: Part, x: number, y: number, z: number): number {
  if (q.block) {
    const { half, lean } = q.block, c = Math.cos(lean), s = Math.sin(lean), px = x - q.a[0], py = y - q.a[1];
    const dx = Math.abs(px * c + py * s) - half[0], dy = Math.abs(py * c - px * s) - half[1], dz = Math.abs(z - q.a[2]) - half[2];
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dy, dz));
  }
  const [sx, sy, sz] = q.scale, ax = (x - q.a[0]) / sx, ay = (y - q.a[1]) / sy, az = (z - q.a[2]) / sz;
  const bx = (q.b[0] - q.a[0]) / sx, by = (q.b[1] - q.a[1]) / sy, bz = (q.b[2] - q.a[2]) / sz, l = bx * bx + by * by + bz * bz;
  const t = l ? Math.max(0, Math.min(1, (ax * bx + ay * by + az * bz) / l)) : 0;
  return (Math.hypot(ax - bx * t, ay - by * t, az - bz * t) - q.ra - (q.rb - q.ra) * t) * Math.min(sx, sy, sz);
}

function join(d: number, e: number, q: Part): number {
  if (q.cut) return -join(-d, e, { ...q, cut: false });
  const h = Math.max(0, q.soft - Math.abs(d - e));
  return Math.min(d, e) - (q.soft ? (h * h) / (4 * q.soft) : 0);
}

/**
 * Models a creature like clay: soft lumps along a skeleton melt into one skin, which bends with the bones.
 * Hair, teeth and claws are added on top. The result is a single mesh, so a creature is quick to draw.
 */
export class Sculpt {
  private readonly names: string[] = [];
  private readonly bones: { parent: number; at: P3 }[] = [];
  private readonly pieces: Piece[] = [];
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  /** Which way the hair lies, and how wet the skin is. */
  private readonly coat: number[] = [];
  private readonly skinIndex: number[] = [];
  private readonly skinWeight: number[] = [];
  private readonly index: number[] = [];
  private readonly random: () => number;

  /** A rough model has about a quarter of the triangles, for creatures that are far away. `coarse` is how many times larger its cells are. */
  constructor(seed: number, private readonly rough = false, private readonly coarse = rough ? 1.55 : 1) { this.random = seeded(seed); }

  bone(name: string, parent: string | null, at: P3): this {
    this.bones.push({ parent: parent === null ? -1 : this.id(parent), at });
    this.names.push(name);
    return this;
  }

  private id(name: string): number {
    const i = this.names.indexOf(name);
    if (i < 0) throw new Error(`No bone called ${name}`);
    return i;
  }

  /** Begins a new skin. Small cells show more detail and cost more triangles. */
  piece(cell: number, more: Pick<Piece, 'bump' | 'paint'> = {}): this {
    this.pieces.push({ parts: [], cell: cell * this.coarse, ...more });
    return this;
  }

  /** A lump from `a` to `b`, `ra` thick at one end and `rb` at the other. */
  limb(bone: string, a: P3, b: P3, ra: number, rb: number, color: RGB, look: Look = {}): this {
    this.pieces[this.pieces.length - 1].parts.push({ bone: this.id(bone), a, b, ra, rb, color, soft: 0.06, scale: [1, 1, 1], cut: false, wet: 0, ...look });
    return this;
  }

  /** Turns the lumps of the last piece into skin. */
  skin(): this {
    const { parts, cell } = this.pieces[this.pieces.length - 1];
    const lo: P3 = [1e9, 1e9, 1e9], hi: P3 = [-1e9, -1e9, -1e9];
    const reach = (q: Part, i: number) => Math.max(q.ra, q.rb) * q.scale[i];
    for (const q of parts) if (!q.cut) for (let i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i], Math.min(q.a[i], q.b[i]) - reach(q, i) - cell * 3);
      hi[i] = Math.max(hi[i], Math.max(q.a[i], q.b[i]) + reach(q, i) + cell * 3);
    }
    const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1);
    const field = new Float32Array(nx * ny * nz).fill(1), at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
    // Each part only matters near itself, so only that corner of the block is worked on.
    for (const q of parts) {
      const from = [0, 1, 2].map((i) => Math.max(0, Math.floor((Math.min(q.a[i], q.b[i]) - reach(q, i) - q.soft - cell * 2 - lo[i]) / cell)));
      const to = [nx, ny, nz].map((n, i) => Math.min(n - 1, Math.ceil((Math.max(q.a[i], q.b[i]) + reach(q, i) + q.soft + cell * 2 - lo[i]) / cell)));
      for (let k = from[2]; k <= to[2]; k++) for (let j = from[1]; j <= to[1]; j++) for (let i = from[0]; i <= to[0]; i++) {
        const c = at(i, j, k);
        field[c] = join(field[c], toPart(q, lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell), q);
      }
    }

    // One corner of the skin in every cell that the surface passes through.
    const corner = new Int32Array(nx * ny * nz).fill(-1);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let n = 0, x = 0, y = 0, z = 0;
      for (let e = 0; e < 12; e++) {
        const axis = e >> 2, u = e & 1, v = (e >> 1) & 1;
        const p = axis === 0 ? [i, j + u, k + v] : axis === 1 ? [i + u, j, k + v] : [i + u, j + v, k];
        const a = field[at(p[0], p[1], p[2])], b = field[at(p[0] + +(axis === 0), p[1] + +(axis === 1), p[2] + +(axis === 2))];
        if (a < 0 === b < 0) continue;
        const t = a / (a - b);
        x += p[0] + (axis === 0 ? t : 0); y += p[1] + (axis === 1 ? t : 0); z += p[2] + (axis === 2 ? t : 0);
        n++;
      }
      if (!n) continue;
      corner[at(i, j, k)] = this.position.length / 3;
      this.vertex([lo[0] + (x / n) * cell, lo[1] + (y / n) * cell, lo[2] + (z / n) * cell], this.pieces[this.pieces.length - 1]);
    }
    const quad = (a: number, b: number, c: number, d: number) => { this.triangle(a, b, c); this.triangle(a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const inside = field[at(i, j, k)] < 0;
      if (inside !== field[at(i + 1, j, k)] < 0) quad(corner[at(i, j, k)], corner[at(i, j - 1, k)], corner[at(i, j - 1, k - 1)], corner[at(i, j, k - 1)]);
      if (inside !== field[at(i, j + 1, k)] < 0) quad(corner[at(i, j, k)], corner[at(i - 1, j, k)], corner[at(i - 1, j, k - 1)], corner[at(i, j, k - 1)]);
      if (inside !== field[at(i, j, k + 1)] < 0) quad(corner[at(i, j, k)], corner[at(i - 1, j, k)], corner[at(i - 1, j - 1, k)], corner[at(i, j - 1, k)]);
    }
    return this;
  }

  private vertex(p: P3, { parts: all, cell, bump, paint }: Piece): void {
    const parts = all.filter((q) => toPart(q, ...p) < 0.2);
    const depth = (x: number, y: number, z: number) => {
      let d = 1;
      for (const q of parts) d = join(d, toPart(q, x, y, z), q);
      return d + (bump?.(x, y, z) ?? 0);
    };
    const n: P3 = [0, 0, 0], e = Math.min(0.006, cell * 0.4);
    for (let pass = 0; pass < 3; pass++) {
      const d = depth(...p);
      n[0] = depth(p[0] + e, p[1], p[2]) - depth(p[0] - e, p[1], p[2]);
      n[1] = depth(p[0], p[1] + e, p[2]) - depth(p[0], p[1] - e, p[2]);
      n[2] = depth(p[0], p[1], p[2] + e) - depth(p[0], p[1], p[2] - e);
      const l = Math.hypot(...n) || 1;
      for (let i = 0; i < 3; i++) { n[i] /= l; if (pass < 2) p[i] -= n[i] * Math.max(-cell, Math.min(cell, d)) * 0.8; }
    }
    // Colour and bones come from whatever is nearest.
    const color: RGB = [0, 0, 0], flow: P3 = [0, 0, 0], pull = new Map<number, number>();
    let sum = 0, wet = 0;
    const near = parts.map((q) => Math.abs(toPart(q, ...p))), least = Math.min(...near);
    parts.forEach((q, i) => {
      const far = near[i] - least;
      if (far > 0.25) return;
      const w = Math.exp(-far * 55);
      sum += w; wet += w * q.wet;
      const along = q.a.map((a, j) => q.b[j] - a), long = Math.hypot(...along) || 1;
      for (let j = 0; j < 3; j++) { color[j] += w * q.color[j]; flow[j] += (w * along[j]) / long; }
      if (!q.cut) pull.set(q.bone, (pull.get(q.bone) ?? 0) + Math.exp(-far * 32));
    });
    for (let j = 0; j < 3; j++) { color[j] /= sum; flow[j] /= sum; }
    paint?.(p, n, color);
    // Folds lie in their own shade.
    const open = Math.max(0, Math.min(1, depth(p[0] + n[0] * 0.07, p[1] + n[1] * 0.07, p[2] + n[2] * 0.07) / 0.07));
    this.push(p, n, color, 0.35 + 0.65 * open, [...flow, wet / sum], [...pull].sort((a, b) => b[1] - a[1]).slice(0, 4));
  }

  private push(p: P3, n: P3, color: RGB, shade: number, coat: number[], bones: [number, number][]): number {
    const sum = bones.reduce((s, [, w]) => s + w, 0), c = new THREE.Color().setRGB(color[0] / 255, color[1] / 255, color[2] / 255, THREE.SRGBColorSpace);
    this.position.push(...p);
    this.normal.push(...n);
    this.color.push(c.r * shade, c.g * shade, c.b * shade);
    this.coat.push(...coat);
    for (let i = 0; i < 4; i++) { this.skinIndex.push(bones[i]?.[0] ?? 0); this.skinWeight.push(bones[i] ? bones[i][1] / sum : 0); }
    return this.position.length / 3 - 1;
  }

  /** Adds a triangle that faces the way its corners do. */
  private triangle(a: number, b: number, c: number): void {
    const { position: p, normal: n } = this, d = (i: number, j: number, k: number) => p[i * 3 + k] - p[j * 3 + k];
    const [ux, uy, uz, vx, vy, vz] = [d(b, a, 0), d(b, a, 1), d(b, a, 2), d(c, a, 0), d(c, a, 1), d(c, a, 2)];
    const s = (k: number) => n[a * 3 + k] + n[b * 3 + k] + n[c * 3 + k];
    const out = (uy * vz - uz * vy) * s(0) + (uz * vx - ux * vz) * s(1) + (ux * vy - uy * vx) * s(2);
    if (out >= 0) this.index.push(a, b, c); else this.index.push(a, c, b);
  }

  /** A pointed thing: a tooth, a claw, a thorn or a twig. Bends through `mid` if there is one. */
  spike(bone: string, a: P3, b: P3, r: number, color: RGB, { sides = 5, wet = 0.6, mid, tip = 0 }: { sides?: number; wet?: number; mid?: P3; tip?: number } = {}): this {
    if (this.rough) sides = 3;
    const id = this.id(bone), path = mid ? [a, mid, b] : [a, b], rings: number[][] = [];
    path.forEach((p, i) => {
      const next = path[Math.min(path.length - 1, i + 1)], last = path[Math.max(0, i - 1)];
      const dir = new THREE.Vector3(next[0] - last[0], next[1] - last[1], next[2] - last[2]).normalize();
      const u = new THREE.Vector3(Math.abs(dir.x) > 0.8 ? 0 : 1, Math.abs(dir.x) > 0.8 ? 1 : 0, 0).cross(dir).normalize(), w = dir.clone().cross(u);
      const k = i / (path.length - 1), size = r * (1 - k) + tip * k + (mid && i === 1 ? r * 0.2 : 0);
      rings.push(Array.from({ length: sides }, (_, s) => {
        const angle = (s / sides) * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(w, Math.sin(angle));
        const at = n.clone().multiplyScalar(size);
        return this.push([p[0] + at.x, p[1] + at.y, p[2] + at.z], [n.x, n.y, n.z], color, 0.55 + 0.45 * k, [dir.x, dir.y, dir.z, wet], [[id, 1]]);
      }));
    });
    for (let i = 1; i < rings.length; i++) for (let s = 0; s < sides; s++) {
      const [a0, a1, b0, b1] = [rings[i - 1][s], rings[i - 1][(s + 1) % sides], rings[i][s], rings[i][(s + 1) % sides]];
      this.triangle(a0, a1, b1);
      this.triangle(a0, b1, b0);
    }
    return this;
  }

  /** Grows hair, rags or weed on the skin made so far. `where` says what grows at a place, or null. */
  grow(count: number, where: (p: P3, n: P3, random: () => number) => Blade | null): this {
    if (this.rough) count = Math.ceil(count / 3);
    const { position, normal, random } = this, thick = this.rough ? 1.8 : 1, skin = this.position.length / 3;
    for (let done = 0, tries = 0; done < count && tries < count * 40; tries++) {
      const i = Math.floor(random() * skin), p = position.slice(i * 3, i * 3 + 3) as P3, n = normal.slice(i * 3, i * 3 + 3) as P3;
      const blade = where(p, n, random);
      if (!blade) continue;
      done++;
      const dir = new THREE.Vector3(...blade.dir).normalize(), side = new THREE.Vector3(...n).cross(dir);
      if (side.lengthSq() < 1e-4) continue;
      // Turned a little on its own axis, so that some of it shows from every side.
      side.normalize().applyAxisAngle(dir, (random() - 0.5) * 1.6).multiplyScalar((blade.wide * thick) / 2);
      const bones = [0, 1, 2, 3].map((j): [number, number] => [this.skinIndex[i * 4 + j], this.skinWeight[i * 4 + j]]);
      const end = dir.multiplyScalar(blade.long), root = [p[0] - n[0] * 0.012, p[1] - n[1] * 0.012, p[2] - n[2] * 0.012];
      const add = (k: number, s: number, shade: number) => this.push([root[0] + end.x * k + side.x * s, root[1] + end.y * k + side.y * s, root[2] + end.z * k + side.z * s], n, blade.color, shade, [0, 0, 0, 0], bones);
      const [a, b, c, d, e] = [add(0, -1, 0.6), add(0, 1, 0.6), add(0.55, 0.75, 0.9), add(0.55, -0.75, 0.9), add(1, (random() - 0.5) * 0.8, 1.15)];
      this.index.push(a, b, c, a, c, d, d, c, e);
    }
    return this;
  }

  done(): Model {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('coat', new THREE.Float32BufferAttribute(this.coat, 4));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinWeight, 4));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    return { geometry: g, names: this.names, bones: this.bones };
  }
}

export interface Model { geometry: THREE.BufferGeometry; names: string[]; bones: { parent: number; at: P3 }[] }

/** Smooth noise for shaders. */
export const NOISE = `float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float soft3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

/** Hair, pores and bark are drawn by the graphics card, so they stay fine from close by and cost no memory. */
function living(tint: number, grain: number, depth: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: tint, vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: grain };
    s.uniforms.depth = { value: depth };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 coat; varying vec3 vRest; varying vec4 vCoat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vCoat = coat;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRest; varying vec4 vCoat; uniform float grain, depth;
${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 q = (vRest - vCoat.xyz * dot(vRest, vCoat.xyz) * 0.82 * (1.0 - vCoat.w)) * grain;
// Too fine to see from far away, where it would only flicker.
float fine = 1.0 - smoothstep(0.35, 1.1, length(fwidth(q)));
float hair = (soft3(q) * 0.65 + soft3(q * 2.3 + 5.0) * 0.35 - 0.5) * fine;
diffuseColor.rgb *= 1.0 + hair * 1.1;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, 0.38, clamp(vCoat.w + hair * 0.3, 0.0, 1.0));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
// A hair is lit like the skin it grows on, whichever side of it shows.
if (dot(vCoat, vCoat) < 0.0001) normal *= faceDirection;
{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1), high = hair * depth;
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2)); }`);
  };
  m.customProgramCacheKey = () => 'living';
  return m;
}

const skins = new Map<string, THREE.MeshStandardMaterial>();
/** `grain` is how many hairs or pores there are to a metre, `depth` how far they stand out. */
export function skinOf(tint = 0xffffff, grain = 70, depth = 0.012): THREE.MeshStandardMaterial {
  const key = `${tint}/${grain}/${depth}`;
  if (!skins.has(key)) skins.set(key, living(tint, grain, depth));
  return skins.get(key)!;
}

/** A model with bones of its own, ready to move. */
export class Rig {
  readonly mesh: THREE.SkinnedMesh;
  private readonly bones: THREE.Bone[];
  private readonly rest: THREE.Vector3[];

  constructor(private readonly model: Model, private readonly rough: Model, material: THREE.Material) {
    this.mesh = new THREE.SkinnedMesh(model.geometry, material);
    this.bones = model.bones.map(({ parent, at }, i) => {
      const b = new THREE.Bone(), from = parent < 0 ? [0, 0, 0] : model.bones[parent].at;
      b.name = model.names[i];
      b.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      return b;
    });
    this.rest = this.bones.map((b) => b.position.clone());
    this.bones.forEach((b, i) => { (model.bones[i].parent < 0 ? this.mesh : this.bones[model.bones[i].parent]).add(b); });
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    // Wide enough for every pose, so that nobody vanishes at the edge of the picture.
    this.mesh.boundingSphere = model.geometry.boundingSphere!.clone();
    this.mesh.boundingSphere.radius *= 1.5;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  /** Uses the rough shape while the creature is far away. */
  far(far: boolean): void {
    this.mesh.geometry = (far ? this.rough : this.model).geometry;
    this.mesh.castShadow = !far;
  }

  bone(name: string): THREE.Bone { return this.bones[this.model.names.indexOf(name)]; }

  /** Turns a bone away from the pose it was modelled in. */
  turn(name: string, x: number, y = 0, z = 0): void { this.bone(name).rotation.set(x, y, z); }

  /** Moves a bone away from where it was modelled. */
  shift(name: string, x: number, y: number, z: number): void {
    const i = this.model.names.indexOf(name);
    this.bones[i].position.copy(this.rest[i]).add(new THREE.Vector3(x, y, z));
  }

  /** Hangs something on a bone, at a place given in the coordinates of the whole model. */
  hang(name: string, thing: THREE.Object3D, at: P3): void {
    const from = this.model.bones[this.model.names.indexOf(name)].at;
    thing.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    this.bone(name).add(thing);
  }
}
