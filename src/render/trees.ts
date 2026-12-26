import * as THREE from 'three';
import type { Level, Tree } from '../level/city';
import { seeded } from '../random';
import { twigs, within, type Field } from './twigs';

/** Trees are drawn in squares of this size, so that those behind the viewer cost nothing. */
const GROVE = 72;
/** Squares whose middle is closer than this many metres have real trees. All others show pictures of the same trees (see farWoods.ts). */
export const CLOSE = { desk: 190, phone: 125 };
/** Where there are no such pictures, the haze has swallowed a tree at this distance. */
const LOST = 390;

const KINDS: Tree[] = ['bare', 'birch', 'poplar', 'pine', 'bush', 'dead', 'snag'];
type Paint = [number, number, number];
export interface Plant { kind: Tree; x: number; z: number; /** Height of its foot, if that is not the ground. */ y?: number; turn: number; size: number }

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), UP = v(0, 1, 0);

/** The triangles of one tree: trunk, branches, and cards with a painted twig on each. */
class Shape {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly color: number[] = [];

  /** `heart` is the middle of the crown and `reach` its size. Light falls on the crown as on one soft body, darker inside. */
  constructor(private readonly heart: THREE.Vector3, private readonly reach: THREE.Vector3) {}

  private corner(p: THREE.Vector3, n: THREE.Vector3, [u, w]: [number, number], [r, g, b]: Paint, shade: number): void {
    this.position.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z); this.uv.push(u, w); this.color.push(r * shade, g * shade, b * shade);
  }

  /** A tapering stick. */
  rod(field: Field, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, sides: number, paint: Paint, end = paint): void {
    const d = b.clone().sub(a).normalize(), s = (Math.abs(d.y) > 0.9 ? v(1, 0, 0) : UP).clone().cross(d).normalize(), t = d.clone().cross(s);
    const ring = (at: THREE.Vector3, r: number, i: number) => { const k = (i / sides) * Math.PI * 2, n = s.clone().multiplyScalar(Math.cos(k)).addScaledVector(t, Math.sin(k)); return { p: at.clone().addScaledVector(n, r), n }; };
    for (let i = 0; i < sides; i++) {
      const [p, q, m, o] = [ring(a, r0, i), ring(a, r0, i + 1), ring(b, r1, i + 1), ring(b, r1, i)], u0 = i / sides, u1 = (i + 1) / sides;
      for (const [c, u, w, tint] of [[p, u0, 0, paint], [q, u1, 0, paint], [m, u1, 1, end], [p, u0, 0, paint], [m, u1, 1, end], [o, u0, 1, end]] as const) this.corner(c.p, c.n, within(field, u, w), tint, 1);
    }
  }

  /** A twig that grows from `from` in the direction `way`, `long` metres long, and turned by `roll` around itself. */
  card(field: Field, from: THREE.Vector3, way: THREE.Vector3, long: number, wide: number, roll: number, paint: Paint, sag = 0): void {
    const d = way.clone().normalize(), flat = d.clone().cross(UP);
    if (flat.lengthSq() < 0.01) flat.set(1, 0, 0);
    const side = flat.normalize().applyAxisAngle(d, roll).multiplyScalar(wide / 2), tip = from.clone().addScaledVector(d, long);
    tip.y -= sag;
    const at = [from.clone().sub(side), from.clone().add(side), tip.clone().add(side), tip.clone().sub(side)], spot: [number, number][] = [[0, 0], [0, 1], [1, 1], [1, 0]];
    const lit = at.map((p) => {
      const out = p.clone().sub(this.heart).divide(this.reach), far = Math.min(1, out.length());
      return { n: out.setLength(far).multiplyScalar(0.9).add(v(0, 0.45, 0)).normalize(), shade: (0.42 + 0.58 * far * far) * (0.86 + 0.14 * Math.min(1, Math.max(-1, (p.y - this.heart.y) / this.reach.y))) };
    });
    for (const i of [0, 1, 2, 0, 2, 3]) this.corner(at[i], lit[i].n, within(field, ...spot[i]), paint, lit[i].shade);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    return g;
  }
}

const BARK: Paint = [0.3, 0.25, 0.2], WHITE: Paint = [0.72, 0.7, 0.64], TWIG: Paint = [0.34, 0.27, 0.21];
const around = (a: number, up: number) => v(Math.cos(a), up, Math.sin(a));
type Dice = () => number;

function birch(rnd: Dice, paint: Paint): THREE.BufferGeometry {
  const s = new Shape(v(0, 6.6, 0), v(2.7, 4.4, 2.7)), top = v((rnd() - 0.5) * 0.9, 10.2, (rnd() - 0.5) * 0.9), on = (y: number) => v(top.x * (y / 10.2) ** 1.6, y, top.z * (y / 10.2) ** 1.6);
  s.rod('birchbark', v(0, -0.4, 0), on(4.5), 0.17, 0.12, 6, WHITE);
  s.rod('birchbark', on(4.5), on(9.6), 0.12, 0.03, 5, WHITE, BARK);
  for (let i = 0; i < 30; i++) {
    const k = i / 29, y = 2.9 + k * 6.6, a = i * 2.4 + rnd() * 0.6, from = on(y), long = (2.5 - Math.abs(k - 0.35) * 1.7) * (0.85 + rnd() * 0.3);
    if (i % 3 === 0) s.rod('bark', from, from.clone().addScaledVector(around(a, 0.75).normalize(), long * 0.6), 0.035, 0.012, 3, TWIG);
    s.card('leaves', from, around(a, 0.55 - rnd() * 0.4 + k * 0.6), long, long * 0.86, rnd() * 3.14, paint, 0.25 + rnd() * 0.4);
  }
  s.card('leaves', on(8.6), v(0.1, 1, 0), 2.1, 1.5, 0, paint);
  s.card('leaves', on(8.6), v(0, 1, 0.1), 2.1, 1.5, 1.57, paint);
  return s.build();
}

function poplar(rnd: Dice, paint: Paint): THREE.BufferGeometry {
  const s = new Shape(v(0, 9, 0), v(1.7, 9, 1.7));
  s.rod('bark', v(0, -0.4, 0), v(0.1, 7, 0), 0.36, 0.22, 6, BARK);
  s.rod('bark', v(0.1, 7, 0), v(0, 15.6, 0.1), 0.22, 0.03, 5, BARK);
  for (let i = 0; i < 44; i++) {
    const k = i / 43, y = 1.7 + k * 12.6, a = i * 2.4 + rnd() * 0.5, wide = Math.sin(Math.min(1, k * 1.5 + 0.28) * 1.57) * (1 - k * k * 0.55);
    s.card('column', v(Math.cos(a) * 0.35 * wide, y, Math.sin(a) * 0.35 * wide), around(a, 2 + rnd() * 1.1), 2.9 + rnd() * 0.6, 1.75 * wide + 0.35, rnd() * 3.14, paint);
  }
  for (const roll of [0, 1.57]) s.card('column', v(0, 14, 0), v(0.05, 1, 0), 3.1, 1.2, roll, paint);
  return s.build();
}

function spruce(rnd: Dice, paint: Paint): THREE.BufferGeometry {
  const high = 10.6, s = new Shape(v(0, 3.6, 0), v(2.6, 6.8, 2.6));
  s.rod('bark', v(0, -0.4, 0), v(0, high - 0.4, 0), 0.2, 0.02, 5, BARK);
  for (let ring = 0; ring < 17; ring++) {
    const k = ring / 17, y = 0.8 + k * (high - 1.5), long = 2.75 * (1 - k) ** 0.86 + 0.3, n = 6 - Math.floor(k * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + ring * 0.9 + rnd() * 0.35;
      s.card('spruce', v(0, y + rnd() * 0.3, 0), around(a, 0.12 - (1 - k) * 0.28), long * (0.86 + rnd() * 0.26), long * 0.74, (rnd() - 0.5) * 1.9, paint, long * 0.2);
    }
  }
  for (const roll of [0, 1.57]) s.card('spruce', v(0, high - 1.2, 0), v(0, 1, 0), 1.4, 0.5, roll, paint);
  return s.build();
}

/** A Scots pine: a bare trunk, red above, and all its needles near the top. */
function pine(rnd: Dice, paint: Paint, thin = 1): THREE.BufferGeometry {
  const s = new Shape(v(0, 9.3, 0), v(2.8, 3.4, 2.8)), bent = v((rnd() - 0.5) * 0.9, 0, (rnd() - 0.5) * 0.9), on = (y: number) => v(bent.x * (y / 11) ** 2, y, bent.z * (y / 11) ** 2);
  const RED: Paint = [0.6, 0.33, 0.18];
  s.rod('bark', v(0, -0.4, 0), on(5.4), 0.24, 0.17, 6, BARK, [0.46, 0.28, 0.17]);
  s.rod('bark', on(5.4), on(11), 0.17, 0.04, 5, [0.46, 0.28, 0.17], RED);
  for (let i = 0; i < 3; i++) { const a = i * 2.1, y = 3.6 + i; s.rod('bark', on(y), on(y).add(around(a, 0.15).multiplyScalar(0.8)), 0.04, 0.015, 3, BARK); }
  for (let i = 0; i < 19 * thin; i++) {
    const k = i / (19 * thin), y = 6.3 + k * 4.4, a = i * 2.4 + rnd() * 0.5, long = (2.7 - k * 1.5) * (0.85 + rnd() * 0.3), way = around(a, 0.18 + k * 0.7), from = on(y);
    s.rod('bark', from, from.clone().addScaledVector(way.clone().normalize(), long * 0.55), 0.05, 0.02, 3, RED);
    for (const roll of [0.35, 1.8]) s.card('pine', from.clone().addScaledVector(way, long * 0.12), way, long, long * 0.78, roll + rnd() * 0.5, paint);
  }
  for (const roll of [0, 1.05, 2.1]) s.card('pine', on(10.1), v(0.1, 1, 0), 1.9, 1.8, roll, paint);
  return s.build();
}

function bare(rnd: Dice): THREE.BufferGeometry {
  const s = new Shape(v(0, 6, 0), v(4, 5, 4));
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, long: number, r: number, depth: number): void => {
    const to = from.clone().addScaledVector(dir, long);
    s.rod('bark', from, to, r, r * 0.68, depth > 1 ? 6 : 4, BARK);
    for (let i = 0; i < 3; i++) {
      const way = dir.clone().add(v((rnd() - 0.5) * 1.7, rnd() * 0.5, (rnd() - 0.5) * 1.7)).normalize(), next = long * (0.6 + rnd() * 0.22);
      if (depth > 0) { grow(to, way, next, r * 0.62, depth - 1); continue; }
      for (const roll of [0, 1.57]) s.card('bare', to, way, next * 1.5, next * 1.3, roll + rnd(), [0.8, 0.7, 0.6]);
    }
  };
  grow(v(0, -0.4, 0), v((rnd() - 0.5) * 0.2, 1, (rnd() - 0.5) * 0.2).normalize(), 3.2, 0.26, 2);
  return s.build();
}

function bush(rnd: Dice, paint: Paint): THREE.BufferGeometry {
  const s = new Shape(v(0, 0.3, 0), v(1.4, 1.8, 1.4));
  for (let i = 0; i < 13; i++) { const a = i * 2.4 + rnd(), up = 0.5 + rnd() * 1.6; s.card('scrub', v(Math.cos(a) * 0.12, -0.15, Math.sin(a) * 0.12), around(a, up), 1.5 + rnd() * 0.6, 1.25, rnd() * 3.14, paint); }
  return s.build();
}

function snag(rnd: Dice, high: number): THREE.BufferGeometry {
  const s = new Shape(v(0, high / 2, 0), v(2, high / 2, 2));
  s.rod('bark', v(0, -0.4, 0), v((rnd() - 0.5) * 0.7, high, (rnd() - 0.5) * 0.7), 0.24, 0.07, 6, BARK, [0.42, 0.37, 0.31]);
  for (let i = 0; i < 9; i++) {
    const y = high * (0.3 + i * 0.075), a = i * 2.4 + rnd(), long = 1.6 - i * 0.12;
    s.rod('bark', v(0, y, 0), v(Math.cos(a) * long, y - 0.25 + rnd() * 0.5, Math.sin(a) * long), 0.05, 0.012, 3, BARK);
    if (i % 2) s.card('bare', v(Math.cos(a) * long * 0.5, y, Math.sin(a) * long * 0.5), around(a, 0.1), long, long * 0.7, rnd(), [0.8, 0.7, 0.6]);
  }
  return s.build();
}

/** The look of every tree there is. The order never changes, because the pictures of far trees are kept in it. */
export interface Look { kind: Tree; geometry: THREE.BufferGeometry; /** Width and height of the tree, and how far it goes into the ground. */ wide: number; high: number }
export const DEEP = 0.4;
let looks: Look[] | null = null;
export function treeLooks(): Look[] {
  if (looks) return looks;
  const rnd = seeded(12), OCHRE: Paint = [0.92, 0.68, 0.24], RUST: Paint = [0.74, 0.47, 0.17], GOLD: Paint = [0.86, 0.66, 0.22], GREEN: Paint = [0.3, 0.42, 0.2];
  const make = (kind: Tree, geometry: THREE.BufferGeometry): Look => {
    const p = geometry.getAttribute('position');
    let wide = 0, high = 0;
    for (let i = 0; i < p.count; i++) { wide = Math.max(wide, Math.hypot(p.getX(i), p.getZ(i)) * 2); high = Math.max(high, p.getY(i)); }
    return { kind, geometry, wide, high };
  };
  return (looks = [
    make('bare', bare(rnd)), make('bare', bare(rnd)), make('birch', birch(rnd, OCHRE)), make('birch', birch(rnd, RUST)),
    make('poplar', poplar(rnd, GOLD)), make('poplar', poplar(rnd, [0.7, 0.6, 0.24])), make('pine', spruce(rnd, GREEN)), make('pine', pine(rnd, [0.36, 0.47, 0.24])), make('pine', pine(rnd, [0.32, 0.44, 0.25])),
    make('bush', bush(rnd, [0.58, 0.54, 0.24])), make('bush', bush(rnd, [0.7, 0.42, 0.18])),
    make('dead', pine(rnd, [0.95, 0.38, 0.14], 0.8)), make('dead', pine(rnd, [0.66, 0.34, 0.17], 0.6)), make('snag', snag(rnd, 8.6)), make('snag', snag(rnd, 4.4)),
  ]);
}

/** No two trees have quite the same colour. */
export function toneOf(turn: number, out = new THREE.Color()): THREE.Color {
  const k = Math.abs(Math.sin(turn * 12.9898) * 43758.5) % 1, warm = (Math.abs(Math.sin(turn * 78.233) * 9631.7) % 1) - 0.5, light = 0.74 + k * 0.5;
  return out.setRGB(light * (1 + warm * 0.2), light, light * (1 - warm * 0.2));
}
/** Which of the looks of its kind a tree has. */
export const lookOf = (kind: Tree, n: number): number => { const all = treeLooks(), mine = all.flatMap((l, i) => (l.kind === kind ? [i] : [])); return mine[n % mine.length]; };
export const stretch = (turn: number) => 0.9 + (Math.abs(turn) % 1) * 0.25;

/** Leaves and needles let some of the sun through, and keep their density when the picture of the twigs gets small. */
export function leafLight(shader: { fragmentShader: string }, dots: string): void {
  shader.fragmentShader = shader.fragmentShader
    // The cards have no front and back of their own: they are lit as parts of the crown.
    .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
    .replace('#include <alphatest_fragment>', `{ vec2 a = dFdx(vMapUv * ${dots}), b = dFdy(vMapUv * ${dots}); diffuseColor.a *= 1.0 + 0.32 * max(0.0, 0.5 * log2(max(dot(a, a), dot(b, b)))); }\n#include <alphatest_fragment>`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * (0.05 + 0.3 * pow(max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.0), 4.0));
#endif`);
}

let wood: THREE.MeshLambertMaterial | null = null;
function material(): THREE.MeshLambertMaterial {
  if (wood) return wood;
  wood = new THREE.MeshLambertMaterial({ map: twigs(), vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, alphaToCoverage: true });
  wood.shadowSide = THREE.DoubleSide;
  wood.onBeforeCompile = (s) => leafLight(s, 'vec2(1536.0, 768.0)');
  return wood;
}

export class Woods {
  readonly root = new THREE.Group();
  /** Every tree, with the middle of the square it belongs to. */
  readonly trees: (Plant & { y: number; look: number; home: [number, number] })[] = [];
  /** Whether pictures stand in for the trees that are too far away. */
  pictured = false;
  private readonly groves: { x: number; z: number; mesh: THREE.InstancedMesh }[] = [];

  constructor(level: Level, more: Plant[] = []) {
    const all = [...level.entities, ...level.sprouts ?? [], ...more], o = new THREE.Object3D(), tone = new THREE.Color(), squares = new Map<string, Woods['trees']>();
    for (const kind of KINDS) all.filter((e) => e.kind === kind).forEach((e, i) => {
      const cx = Math.floor(e.x / GROVE), cz = Math.floor(e.z / GROVE), look = lookOf(kind, i), key = `${look}/${cx}/${cz}`;
      const tree = { kind, x: e.x, z: e.z, y: e.y ?? level.ground.at(e.x, e.z), turn: e.turn ?? 0, size: e.size, look, home: [(cx + 0.5) * GROVE, (cz + 0.5) * GROVE] as [number, number] };
      this.trees.push(tree);
      const list = squares.get(key);
      if (list) list.push(tree); else squares.set(key, [tree]);
    });
    for (const list of squares.values()) {
      const mesh = new THREE.InstancedMesh(treeLooks()[list[0].look].geometry, material(), list.length);
      list.forEach((e, i) => {
        o.position.set(e.x, e.y, e.z);
        o.rotation.set(Math.sin(e.turn * 7) * 0.05, e.turn, Math.cos(e.turn * 5) * 0.05);
        o.scale.set(e.size, e.size * stretch(e.turn), e.size);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, toneOf(e.turn, tone));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.groves.push({ x: list[0].home[0], z: list[0].home[1], mesh });
      this.root.add(mesh);
    }
  }

  update(x: number, z: number, reach = 1, close = CLOSE.desk): void {
    const far = this.pictured ? close : LOST * reach;
    for (const g of this.groves) g.mesh.visible = Math.hypot(g.x - x, g.z - z) < far;
  }
}
