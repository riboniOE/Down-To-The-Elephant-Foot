/**
 * Trees that are far away. Each is a single picture that turns to the viewer, taken once from the real tree, so that
 * tens of thousands of them cost no more than a few buildings. The forest can go on to the horizon that way.
 */
import * as THREE from 'three';
import type { Level, Tree } from '../level/city';
import { rolling } from '../level/ground';
import type { House } from '../level/houses';
import { distanceTo, inside, nearestOn, type Spot } from '../level/shapes';
import { seeded } from '../random';
import { DEEP, leafLight, lookOf, stretch, toneOf, treeLooks, type Plant, type Woods } from './trees';
import { twigs } from './twigs';

/** Dots of one picture, and how many stand side by side. */
const WIDE = 256, HIGH = 512, ROW = 8;

let album: THREE.WebGLRenderTarget | null = null;
/** Takes the picture of every tree. Colours are kept as square roots, because eight bits are not enough for dark ones otherwise. */
function pictures(renderer: THREE.WebGLRenderer): THREE.Texture {
  if (album) return album.texture;
  const looks = treeLooks(), rows = Math.ceil(looks.length / ROW);
  album = new THREE.WebGLRenderTarget(ROW * WIDE, rows * HIGH, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexColors: true, uniforms: { map: { value: twigs() } },
    vertexShader: 'varying vec2 at; varying vec3 tint; void main() { at = uv; tint = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 at; varying vec3 tint; uniform sampler2D map; void main() { vec4 t = texture2D(map, at); if (t.a < 0.32) discard; gl_FragColor = vec4(sqrt(t.rgb * tint), 1.0); }',
  });
  const scene = new THREE.Scene(), before = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
  const mesh = new THREE.Mesh(looks[0].geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  renderer.setRenderTarget(album);
  // What shows at the edges when the pictures get small has the colour of twigs.
  renderer.setClearColor(new THREE.Color().setRGB(0.36, 0.31, 0.2, THREE.LinearSRGBColorSpace), 0);
  renderer.clear();
  looks.forEach((l, i) => {
    mesh.geometry = l.geometry;
    const camera = new THREE.OrthographicCamera(-l.wide / 2, l.wide / 2, l.high, -DEEP, 0.1, 60);
    camera.position.z = 30;
    album!.viewport.set((i % ROW) * WIDE, Math.floor(i / ROW) * HIGH, WIDE, HIGH);
    album!.scissor.copy(album!.viewport);
    album!.scissorTest = true;
    renderer.setRenderTarget(album);
    renderer.render(scene, camera);
  });
  album.scissorTest = false;
  album.viewport.set(0, 0, album.width, album.height);
  renderer.setRenderTarget(before.target);
  renderer.setClearColor(before.color, before.alpha);
  material.dispose();
  return album.texture;
}

/** What decides whether a picture shows. `twin`: a real tree takes its place close by. `wood`: it is always there. `air`: only seen from the helicopter. */
type Role = 'twin' | 'wood' | 'air';
interface Stand { x: number; y: number; z: number; turn: number; size: number; look: number; home: [number, number]; role: Role }

/** Woods outside the fence, up to this many metres away from it, and the strip along the fence that has real trees. */
const OUT = 1150, STRIP = 95;
/** Side of the squares of the plan that says where trees may stand. */
const CELL = 4;

/** Where nothing may grow: streets, squares, houses, water, and the strips that keep the view of the plant open. */
class Clearings {
  private readonly taken: Uint8Array;
  private readonly cols: number;
  readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number;

  constructor(level: Level) {
    const { bounds: b, source } = level;
    this.x0 = b.x0 - OUT; this.z0 = b.z0 - OUT; this.x1 = b.x1 + OUT; this.z1 = b.z1 + OUT;
    this.cols = Math.ceil((this.x1 - this.x0) / CELL);
    this.taken = new Uint8Array(this.cols * Math.ceil((this.z1 - this.z0) / CELL));
    for (const r of level.roads) this.line(r.p, r.width / 2 + (r.width > 4 ? 4 : 1.6));
    for (const r of level.rails) this.line(r, 5);
    for (const [area, more] of [...level.paving.map((p) => [p, 1] as const), ...level.prisms.filter((p) => !p.open).map((p) => [p.outline, 3] as const), ...(level.houses ?? []).map((h) => [outlineOf(h), 4] as const),
      ...level.ground.basins.map((o) => [o.outline, 3] as const), ...source.sludge.map((o) => [o, 2] as const), ...level.decks.map((d) => [d.outline, 2] as const), ...(source.cleared ?? []).map((o) => [o, 0] as const)]) this.area(area, more);
  }

  private each(x0: number, z0: number, x1: number, z1: number, hit: (x: number, z: number) => boolean): void {
    for (let z = Math.max(this.z0, z0); z <= Math.min(this.z1 - CELL, z1 + CELL); z += CELL) for (let x = Math.max(this.x0, x0); x <= Math.min(this.x1 - CELL, x1 + CELL); x += CELL) {
      const i = this.slot(x, z), mx = this.x0 + ((i % this.cols) + 0.5) * CELL, mz = this.z0 + (Math.floor(i / this.cols) + 0.5) * CELL;
      if (!this.taken[i] && hit(mx, mz)) this.taken[i] = 1;
    }
  }
  private slot(x: number, z: number): number { return Math.floor((z - this.z0) / CELL) * this.cols + Math.floor((x - this.x0) / CELL); }
  private line(p: Spot[], half: number): void {
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]];
      this.each(Math.min(a[0], b[0]) - half, Math.min(a[1], b[1]) - half, Math.max(a[0], b[0]) + half, Math.max(a[1], b[1]) + half, (x, z) => { const [nx, nz] = nearestOn(a, b, x, z); return Math.hypot(nx - x, nz - z) < half; });
    }
  }
  private area(p: Spot[], more: number): void {
    if (!p.length) return;
    const xs = p.map((s) => s[0]), zs = p.map((s) => s[1]);
    this.each(Math.min(...xs) - more, Math.min(...zs) - more, Math.max(...xs) + more, Math.max(...zs) + more, (x, z) => inside(p, x, z) || (more > 0 && distanceTo(p, x, z) < more));
  }
  free(x: number, z: number): boolean { return x > this.x0 && z > this.z0 && x < this.x1 && z < this.z1 && !this.taken[this.slot(x, z)]; }
}
const outlineOf = (h: House): Spot[] => { const [x, z] = h.middle, r = h.reach * 0.75; return [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]; };

export interface Forest { /** Real trees along the fence. Nobody gets there, so nothing has to stop at them. */ near: Plant[]; far: Stand[] }

/** The forest that has taken the land around the town, and what has grown between the houses. */
export function plantForest(level: Level): Forest {
  const rnd = seeded(86), plan = new Clearings(level), { perimeter, reactor, wheel, deadwood, growth = 1 } = level.source, near: Plant[] = [], far: Stand[] = [];
  // How far it is to the fence, on a coarse grid, because it takes long to find out.
  const SIDE = 24, cols = Math.ceil((plan.x1 - plan.x0) / SIDE) + 1, known = new Float32Array(cols * (Math.ceil((plan.z1 - plan.z0) / SIDE) + 1)).fill(-1);
  const away = (x: number, z: number) => {
    const c = Math.floor((x - plan.x0) / SIDE), r = Math.floor((z - plan.z0) / SIDE), i = r * cols + c;
    if (known[i] < 0) known[i] = distanceTo(perimeter, plan.x0 + (c + 0.5) * SIDE, plan.z0 + (r + 0.5) * SIDE);
    return known[i] < SIDE * 2 ? distanceTo(perimeter, x, z) : known[i];
  };
  const STEP = 8;
  for (let z = plan.z0; z < plan.z1; z += STEP) for (let x = plan.x0; x < plan.x1; x += STEP) {
    const px = x + rnd() * STEP, pz = z + rnd() * STEP, dice = rnd(), pick = rnd(), size = rnd(), turn = rnd() * 60;
    if (!plan.free(px, pz)) continue;
    const d = away(px, pz);
    if (d > OUT || Math.hypot(px - reactor[0], pz - reactor[1]) < 420) continue;
    // Glades, and less and less trees where the haze hides them anyway. There they are larger instead.
    const open = rolling(px + 400, pz, 90) * 0.5 + rolling(px, pz + 700, 31) * 0.35, inTown = d <= 3;
    if (dice > (inTown ? 0.62 : d < 420 ? 0.98 : 0.98 - ((d - 420) / (OUT - 420)) * 0.5) * (open > 0.42 ? 0.15 : 1)) continue;
    const grove = rolling(px, pz, 60) + (pick - 0.5) * 1.1;
    let kind: Tree = grove > -0.22 ? 'pine' : grove > -0.5 ? 'birch' : pick < 0.13 ? 'bare' : 'birch';
    if (inTown && kind !== 'pine' && (pick * 10) % 1 < 0.35) kind = 'poplar';
    // The forest that the first cloud killed does not end at the fence.
    if (deadwood && distanceTo(deadwood, px, pz) < 40 + rolling(px, pz, 45) * 30) kind = pick < 0.62 ? 'dead' : 'snag';
    const grown = (0.62 + size * 0.62) * growth * (inTown ? 0.8 : 1 + Math.max(0, d - 420) / 2200);
    if (d > 3 && d < STRIP) { near.push({ kind, x: px, z: pz, turn, size: grown }); continue; }
    // Out of the way of the pictures that are taken from the ground.
    if (inTown && wheel && (Math.hypot(px - 25, pz - 25) < 75 || Math.hypot(px - wheel.at[0], pz - wheel.at[1]) < 66)) continue;
    far.push({ x: px, y: level.ground.at(px, pz), z: pz, turn, size: grown, look: lookOf(kind, Math.floor(size * 97)), home: [px, pz], role: inTown ? 'air' : 'wood' });
  }
  return { near, far };
}

/** Far trees are drawn in squares of this size, so that those behind the viewer cost nothing. */
const SQUARE = 420;

export class FarWoods {
  readonly root = new THREE.Group();
  private readonly uniforms = { eye: { value: new THREE.Vector2() }, close: { value: 190 }, air: { value: 0 } };
  private readonly squares: { mesh: THREE.Mesh<THREE.InstancedBufferGeometry>; at: THREE.Sphere; twins: number; count: number }[] = [];

  constructor(renderer: THREE.WebGLRenderer, woods: Woods, forest: Stand[]) {
    const material = this.material(pictures(renderer)), lists = new Map<string, Stand[]>(), rnd = seeded(5);
    // In no order, so that a slower machine can leave out the last ones. The twins come first, because they are always needed.
    for (let i = forest.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [forest[i], forest[k]] = [forest[k], forest[i]]; }
    for (const t of [...woods.trees.map((o): Stand => ({ ...o, role: 'twin' })), ...forest]) {
      const key = `${Math.floor(t.x / SQUARE)}/${Math.floor(t.z / SQUARE)}`, list = lists.get(key);
      if (list) list.push(t); else lists.set(key, [t]);
    }
    for (const list of lists.values()) this.square(list, material);
  }

  private square(list: Stand[], material: THREE.Material): void {
    const looks = treeLooks(), g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), tone = new THREE.Color(), box = new THREE.Box3(), p = new THREE.Vector3();
    g.index = quad.index;
    for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, quad.getAttribute(name));
    const spot = new Float32Array(list.length * 4), form = new Float32Array(list.length * 3), home = new Float32Array(list.length * 2), color = new Float32Array(list.length * 3);
    list.forEach((t, i) => {
      const l = looks[t.look];
      spot.set([t.x, t.y - DEEP * t.size, t.z, t.role === 'twin' ? 0 : t.role === 'wood' ? 1 : 2], i * 4);
      // Every other tree is seen from its other side.
      form.set([t.look, l.wide * t.size * (Math.floor(t.turn * 7) % 2 ? -1 : 1), (l.high + DEEP) * t.size * stretch(t.turn)], i * 3);
      home.set(t.home, i * 2);
      toneOf(t.turn, tone).toArray(color, i * 3);
      box.expandByPoint(p.set(t.x, t.y, t.z));
    });
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4));
    g.setAttribute('form', new THREE.InstancedBufferAttribute(form, 3));
    g.setAttribute('home', new THREE.InstancedBufferAttribute(home, 2));
    g.setAttribute('color', new THREE.InstancedBufferAttribute(color, 3));
    g.instanceCount = list.length;
    // As much more as the tallest tree.
    g.boundingSphere = box.expandByScalar(26).getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(g, material);
    this.root.add(mesh);
    this.squares.push({ mesh, at: g.boundingSphere, twins: list.filter((t) => t.role === 'twin').length, count: list.length });
  }

  private material(map: THREE.Texture): THREE.Material {
    const rows = Math.ceil(treeLooks().length / ROW), material = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, alphaToCoverage: true });
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec4 spot; attribute vec3 form; attribute vec2 home; uniform vec2 eye; uniform float close, air;`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>
  vMapUv = vec2((mod(form.x, ${ROW}.0) + 0.02 + uv.x * 0.96) / ${ROW}.0, (floor(form.x / ${ROW}.0) + 0.004 + uv.y * 0.99) / ${rows}.0);`)
        .replace('#include <beginnormal_vertex>', `
  vec3 ahead = normalize(cameraPosition - spot.xyz), aside = normalize(vec3(ahead.z, 0.0, -ahead.x));
  // Seen from above, a crown is as round as from the side.
  vec3 upward = normalize(mix(vec3(0.0, 1.0, 0.0), cross(ahead, aside), 0.5));
  vec3 objectNormal = normalize(aside * position.x * 1.5 + ahead * 0.45 + vec3(0.0, 0.3 + 0.5 * position.y, 0.0));`)
        .replace('#include <begin_vertex>', `
  float there = distance(eye, spot.xz), shown = 1.0;
  if (spot.w < 0.5) shown = step(close, distance(eye, home));
  else if (spot.w > 1.5) shown = air * smoothstep(48.0, 66.0, distance(cameraPosition, spot.xyz));
  vec3 transformed = shown > 0.0 ? spot.xyz + aside * position.x * form.y * shown + upward * position.y * form.z * shown : vec3(0.0, -999.0, 0.0);`);
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 taken = texture2D(map, vMapUv); diffuseColor *= vec4(taken.rgb * taken.rgb, taken.a);');
      leafLight(s, `vec2(${ROW * WIDE}.0, ${rows * HIGH}.0)`);
    };
    return material;
  }

  /** `sight` is how far the haze lets anything through. `air` is 1 while somebody looks down from the helicopter. `share` is how much of the forest this machine can draw. */
  update(x: number, z: number, sight: number, close: number, air: number, share: number): void {
    this.uniforms.eye.value.set(x, z);
    this.uniforms.close.value = close;
    this.uniforms.air.value = air;
    for (const { mesh, at, twins, count } of this.squares) {
      mesh.visible = Math.hypot(at.center.x - x, at.center.z - z) < sight + at.radius;
      mesh.geometry.instanceCount = twins + Math.floor((count - twins) * share);
    }
  }
}
