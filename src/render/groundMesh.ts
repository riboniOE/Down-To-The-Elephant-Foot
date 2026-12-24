import * as THREE from 'three';
import type { Level } from '../level/city';
import { CELL, STREET, TILE_CELLS, rolling, smooth } from '../level/ground';
import { inside, pieces, type Spot } from '../level/shapes';
import { groundTextures } from './textures';
import { Triangles } from './triangles';

/** How far the land reaches. The haze hides its edge. */
const LAND = 900;
/** The painted plan of the streets covers this square, centred on the city square. */
const PLAN = 1280, PLAN_PIXELS = 2048;
const planned = ({ bounds: b }: Level) => Math.max(PLAN, 2 * Math.max(-b.x0, b.x1, -b.z0, b.z1) + 40);
/** Ground tiles farther away than this are drawn with a sixteenth of the triangles. */
const NEAR = 78, COARSE = 4;
/** Close tiles that are kept ready, and the distance at which the haze has swallowed a tile. */
const KEPT = 48, LOST = 500;

/** A plan of the city in plain colours: red is asphalt, green is paving, blue is bare earth, black is grass.
 * Red and green together are asphalt with moss on it. */
function paintPlan(level: Level): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = PLAN_PIXELS;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, PLAN_PIXELS, PLAN_PIXELS);
  const k = PLAN_PIXELS / planned(level);
  g.setTransform(k, 0, 0, k, PLAN_PIXELS / 2, PLAN_PIXELS / 2);
  g.lineJoin = g.lineCap = 'round';
  const line = (p: Spot[]) => { g.beginPath(); p.forEach(([x, z]) => g.lineTo(x, z)); };
  const area = (p: Spot[], color: string) => { line(p); g.closePath(); g.fillStyle = color; g.fill(); };
  const blob = (x: number, z: number, r: number) => { g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  const EARTH = '#0000ff', PAVING = '#00ff00', ASPHALT = '#ff0000', GRASS = '#000', MOSS = '#ffff00';

  // Trodden earth along the fence, under the heaps and in the ditches.
  g.fillStyle = EARTH;
  for (const h of level.ground.heaps) blob(h.x, h.z, h.r * 0.62);
  for (const m of level.ground.mounds) blob(m.x, m.z, m.r * 0.5);
  for (const [[ax, az], [bx, bz]] of pieces([...level.source.perimeter, level.source.perimeter[0]], 7)) {
    blob((ax + bx) / 2, (az + bz) / 2, 1.4 + rolling(ax, az, 9) * 1.2);
  }
  for (const p of level.paving) area(p, PAVING);
  for (const { outline, turn } of level.source.asphalt ?? []) {
    area(outline, ASPHALT);
    // Moss follows the joints of the asphalt, which was laid in large fields.
    const cos = Math.cos(turn), sin = Math.sin(turn);
    g.fillStyle = MOSS;
    for (let a = -260; a < 260; a += 0.8) for (let b = -258; b < 260; b += 9) for (const [u, w] of [[a, b], [b, a]]) {
      const x = u * cos + w * sin, z = w * cos - u * sin, thick = rolling(x, z, 11) + rolling(z + 40, x, 5) * 0.5;
      if (thick > 0.15 && inside(outline, x, z)) blob(x, z, Math.min(1.5, 0.3 + (thick - 0.15) * 1.8));
    }
  }
  for (const wide of [false, true]) {
    for (const r of level.roads) {
      if (r.width > STREET !== wide) continue;
      line(r.p);
      g.lineWidth = r.width;
      g.strokeStyle = r.width > 3 ? ASPHALT : PAVING;
      g.stroke();
    }
  }
  g.strokeStyle = EARTH;
  g.lineWidth = 4;
  for (const r of level.rails) { line(r); g.stroke(); }
  g.lineWidth = 7;
  for (const r of level.source.ridges ?? []) { line(r); g.stroke(); }
  for (const b of level.beds) area(b, GRASS);
  g.fillStyle = EARTH;
  for (const s of level.source.sludge) { area(s, EARTH); g.lineWidth = 3; g.strokeStyle = EARTH; g.stroke(); }
  for (const p of level.ground.puddles) blob(p.x, p.z, p.r * 0.7);
  for (const e of level.entities) if (e.kind === 'anomaly') blob(e.x, e.z, 1.9);
  // A clean rim, so that nothing smears outwards beyond the plan.
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.lineWidth = 6; g.strokeStyle = GRASS;
  g.strokeRect(0, 0, PLAN_PIXELS, PLAN_PIXELS);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}

function groundMaterial(level: Level): THREE.MeshLambertMaterial {
  const { grass, mud, paving, asphalt } = groundTextures();
  const uniforms: Record<string, THREE.IUniform> = {
    plan: { value: paintPlan(level) }, grassMap: { value: grass }, mudMap: { value: mud }, pavingMap: { value: paving }, asphaltMap: { value: asphalt },
    // Two sides and a corner of the stairwell, where the ground has a hole.
    holeAt: { value: new THREE.Vector2(1e6, 1e6) }, holeU: { value: new THREE.Vector2(1, 0) }, holeV: { value: new THREE.Vector2(0, 1) },
  };
  if (level.hollows.length) {
    const a = level.hollows[0].outline[0], b = level.hollows[0].outline[1], c = level.hollows.at(-1)!.outline[3];
    const side = (p: Spot) => { const x = p[0] - a[0], z = p[1] - a[1], l = x * x + z * z; return new THREE.Vector2(x / l, z / l); };
    uniforms.holeAt.value = new THREE.Vector2(...a);
    uniforms.holeU.value = side(b);
    uniforms.holeV.value = side(c);
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.addEventListener('dispose', () => { for (const u of Object.values(uniforms)) if (u.value instanceof THREE.Texture) u.value.dispose(); });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 place;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nplace = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 place;
uniform sampler2D plan, grassMap, mudMap, pavingMap, asphaltMap;
uniform vec2 holeAt, holeU, holeV;`)
      .replace('#include <map_fragment>', `
  vec2 inHole = vec2(dot(place - holeAt, holeU), dot(place - holeAt, holeV));
  if (inHole.x > 0.0 && inHole.x < 1.0 && inHole.y > 0.0 && inHole.y < 1.0) discard;
  vec3 far = texture2D(grassMap, place / 41.0).rgb;
  vec3 zone = texture2D(plan, place / ${planned(level).toFixed(1)} + 0.5).rgb;
  // Speckle eats into the edges, so that grass and paving do not meet in a clean line.
  zone += (texture2D(mudMap, place / 9.0).rgb - 0.055) * vec3(2.4);
  vec3 rim = smoothstep(0.44, 0.56, zone);
  float bare = rim.b, stone = rim.g, tar = rim.r;
  vec3 soil = texture2D(grassMap, place / 6.0).rgb;
  soil = mix(soil, texture2D(mudMap, place / 6.0).rgb, bare);
  soil = mix(soil, texture2D(pavingMap, place / 6.0).rgb, stone * (1.0 - bare));
  soil = mix(soil, texture2D(asphaltMap, place / 6.0).rgb, tar * (1.0 - bare));
  soil = mix(soil, vec3(0.018, 0.028, 0.004) + texture2D(grassMap, place / 3.0).rgb * vec3(0.55, 0.8, 0.4), tar * stone * (1.0 - bare));
  // The same picture at a much larger size breaks up the repetition.
  diffuseColor.rgb *= soil * (0.85 + 9.0 * far.g);`);
  };
  return material;
}

/** The triangles of a tile, with a skirt that hides gaps between tiles. Squares under a house are left out. */
function tileTriangles(cells: number, under?: (c: number, r: number) => boolean): number[] {
  const side = cells + 1, out: number[] = [];
  for (let k = 0; k < cells; k++) for (let i = 0; i < cells; i++) {
    if (under && (under(i, k) || under(i + 1, k) || under(i, k + 1) || under(i + 1, k + 1))) continue;
    const a = k * side + i, right = a + 1, below = a + side, far = below + 1;
    out.push(a, below, right, right, below, far);
  }
  const rim = (edge: number, at: (n: number) => [number, number]) => {
    const skirt = side * side + edge * side;
    for (let n = 0; n < cells; n++) {
      const [ac, ar] = at(n), [bc, br] = at(n + 1), a = ar * side + ac, b = br * side + bc, c = skirt + n, d = c + 1;
      if (under && (under(ac, ar) || under(bc, br))) continue;
      out.push(a, b, c, b, d, c, a, c, b, b, c, d);
    }
  };
  rim(0, (n) => [n, 0]);
  rim(1, (n) => [n, cells]);
  rim(2, (n) => [0, n]);
  rim(3, (n) => [cells, n]);
  return out;
}

export interface GroundView { root: THREE.Group; update(x: number, z: number): void }

interface Tile { tx: number; tz: number; x: number; z: number; far: THREE.Mesh; near: THREE.Mesh | null; used: number }

export function buildGround(level: Level): GroundView {
  const { ground } = level, root = new THREE.Group(), material = groundMaterial(level);
  const wide = ground.cols + 1, size = TILE_CELLS * CELL, h = ground.heights, bleached = level.source.asphalt ?? [];
  const boxes = (level.houses ?? []).map((o) => ({ x: o.middle[0], z: o.middle[1], r: o.reach + 2 }));
  const whole = new Map<number, THREE.BufferAttribute>();

  const build = (tx: number, tz: number, step: number): THREE.Mesh => {
    const cells = TILE_CELLS / step, side = cells + 1, position: number[] = [], normal: number[] = [], color: number[] = [];
    let low = Infinity, high = -Infinity;
    const write = (c: number, r: number, drop: number) => {
      const i = r * wide + c, x = ground.x0 + c * CELL, z = ground.z0 + r * CELL, y = h[i];
      low = Math.min(low, y - drop); high = Math.max(high, y);
      position.push(x, y - drop, z);
      const nx = h[c > 0 ? i - 1 : i] - h[c < ground.cols ? i + 1 : i], nz = h[r > 0 ? i - wide : i] - h[r < ground.rows ? i + wide : i];
      const l = Math.hypot(nx, 2 * CELL, nz);
      normal.push((nx / l) * 127, ((2 * CELL) / l) * 127, (nz / l) * 127);
      // Damp and dirt gather along walls and kerbs and in hollows.
      const around = (h[Math.max(0, i - 2)] + h[Math.min(h.length - 1, i + 2)] + h[Math.max(0, i - 2 * wide)] + h[Math.min(h.length - 1, i + 2 * wide)]) / 4;
      const hollow = Math.max(-0.25, Math.min(0.18, (y - around) * 1.3));
      const street = ground.street[i];
      const gutter = street > -1.2 && street < 0.6 ? 0.8 : 1;
      const tone = (0.5 + 0.5 * smooth(0, 2.6, ground.wall[i])) * gutter * (0.78 + hollow + rolling(x, z, 11) * 0.09 + rolling(x, z, 3.1) * 0.07)
        // The old asphalt of the squares has bleached.
        * (bleached.some((s) => inside(s.outline, x, z)) ? 1.3 : 1);
      const moss = Math.max(0, rolling(x + 70, z - 40, 14)) * 0.22;
      for (const v of [tone * (1 - moss), tone, tone * (1 - moss)]) color.push(Math.max(0, Math.min(255, v * 235)));
    };
    for (let r = 0; r < side; r++) for (let c = 0; c < side; c++) write(tx + c * step, tz + r * step, 0);
    for (const at of [(k: number) => [k, 0], (k: number) => [k, cells], (k: number) => [0, k], (k: number) => [cells, k]]) {
      for (let k = 0; k < side; k++) { const [c, r] = at(k); write(tx + c * step, tz + r * step, 0.7); }
    }
    const x = ground.x0 + tx * CELL + size / 2, z = ground.z0 + tz * CELL + size / 2;
    let index = whole.get(step);
    if (boxes.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + size * 0.71)) {
      const known = Array.from({ length: side * side }, (_, n) => ground.under(position[n * 3], position[n * 3 + 2]));
      const under = (c: number, r: number) => known[r * side + c], triangles = tileTriangles(cells, under);
      /** A piece of a square that a wall crosses, cut smaller and smaller until it follows the wall. */
      const piece = (c: number, r: number, fx: number, fz: number, s: number) => {
        const spots = [[fx, fz], [fx + s, fz], [fx, fz + s], [fx + s, fz + s]], full = step * CELL, x0 = position[(r * side + c) * 3], z0 = position[(r * side + c) * 3 + 2];
        const hidden = spots.filter(([a, b]) => ground.under(x0 + a * full, z0 + b * full)).length;
        if (hidden === 4) return;
        if (hidden && s * full > 0.2 && step === 1) { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) piece(c, r, fx + (a * s) / 2, fz + (b * s) / 2, s / 2); return; }
        if (hidden > 2 && step === 1) return;
        const n = position.length / 3, corner = [r * side + c, r * side + c + 1, (r + 1) * side + c, (r + 1) * side + c + 1];
        for (const [a, b] of spots) {
          const part = a + b < 1 ? [1 - a - b, a, b, 0] : [0, 1 - b, 1 - a, a + b - 1];
          for (const list of [position, normal, color]) for (let k = 0; k < 3; k++) list.push(corner.reduce((sum, v, m) => sum + list[v * 3 + k] * part[m], 0));
        }
        triangles.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      };
      for (let r = 0; r < cells; r++) for (let c = 0; c < cells; c++) {
        const n = [under(c, r), under(c + 1, r), under(c, r + 1), under(c + 1, r + 1)].filter(Boolean).length;
        if (n > 0 && n < 4) piece(c, r, 0, 0, 1);
      }
      index = new THREE.BufferAttribute(new Uint16Array(triangles), 1);
    } else if (!index) whole.set(step, (index = new THREE.BufferAttribute(new Uint16Array(tileTriangles(cells)), 1)));

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(normal), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(color), 3, true));
    g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, (low + high) / 2, z), Math.hypot(size / 2, size / 2, (high - low) / 2));
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  const tiles: Tile[] = [];
  for (let tz = 0; tz < ground.rows; tz += TILE_CELLS) for (let tx = 0; tx < ground.cols; tx += TILE_CELLS) {
    tiles.push({ tx, tz, x: ground.x0 + tx * CELL + size / 2, z: ground.z0 + tz * CELL + size / 2, far: build(tx, tz, COARSE), near: null, used: 0 });
  }

  // The land around the part of the city that can be walked.
  const outside = new Triangles(), STEP = size / 2;
  const x1 = ground.x0 + ground.cols * CELL, z1 = ground.z0 + ground.rows * CELL;
  const corner = (x: number, z: number): [number, number, number] => [x, ground.land(x, z) + 0.05, z];
  for (let z = ground.z0 - Math.ceil((LAND + ground.z0) / STEP) * STEP; z < LAND; z += STEP) {
    for (let x = ground.x0 - Math.ceil((LAND + ground.x0) / STEP) * STEP; x < LAND; x += STEP) {
      if (x >= ground.x0 && x < x1 && z >= ground.z0 && z < z1) continue;
      outside.quad(corner(x, z + STEP), corner(x + STEP, z + STEP), corner(x + STEP, z), corner(x, z), [0, 0, 1, 1], [0.75, 0.78, 0.75]);
    }
  }
  root.add(outside.mesh(material));
  let now = 0;

  return {
    root,
    update(x, z) {
      let early: Tile | null = null, best = NEAR + 30;
      now++;
      for (const t of tiles) {
        const d = Math.max(Math.abs(t.x - x), Math.abs(t.z - z)), near = d < NEAR;
        if (near) { t.near ??= build(t.tx, t.tz, 1); t.used = now; } else if (!t.near && d < best) { best = d; early = t; }
        if (t.near) t.near.visible = near;
        t.far.visible = !near && Math.hypot(t.x - x, t.z - z) < LOST;
      }
      // The next tile is made a little early, one at a time, and the one that was left longest ago makes room.
      if (!early) return;
      early.near = build(early.tx, early.tz, 1);
      early.near.visible = false;
      early.used = now;
      const kept = tiles.filter((t) => t.near);
      if (kept.length <= KEPT) return;
      const oldest = kept.reduce((a, b) => (b.used < a.used ? b : a));
      root.remove(oldest.near!);
      oldest.near!.geometry.dispose();
      oldest.near = null;
    },
  };
}

/** Rain water in potholes and in the two pools of the square. It mirrors the sky. */
export function buildWater(level: Level): { mesh: THREE.Mesh; update(time: number): void } {
  const { reactor } = level.source, far = Math.hypot(...reactor);
  const position: number[] = [];
  for (const { x, z, r, y } of level.ground.puddles) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2;
      position.push(x, y, z, x + Math.cos(b) * r, y, z + Math.sin(b) * r, x + Math.cos(a) * r, y, z + Math.sin(a) * r);
    }
  }
  for (const { outline, y } of level.ground.basins) {
    for (const face of THREE.ShapeUtils.triangulateShape(outline.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const [a, b, c] = face.map((i) => outline[i]);
      const clockwise = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
      for (const [x, z] of clockwise ? [a, c, b] : [a, b, c]) position.push(x, y, z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 } }]);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 at; #include <fog_pars_vertex>
      void main() { at = position; vec4 mvPosition = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`.replaceAll('#include', '\n#include').replaceAll('vertex>', 'vertex>\n'),
    fragmentShader: `varying vec3 at; uniform float time; \n#include <fog_pars_fragment>\n
      void main() { vec3 d = normalize(at - cameraPosition);
      vec2 wave = vec2(sin(at.x * 5.0 + time * 1.1 + sin(at.z * 3.0)), sin(at.z * 6.0 - time * 0.9 + sin(at.x * 4.0))) * 0.025;
      vec3 r = normalize(vec3(d.x + wave.x, -d.y, d.z + wave.y));
      vec3 c = mix(vec3(0.42, 0.29, 0.14), vec3(0.10, 0.125, 0.125), smoothstep(0.0, 0.5, r.y));
      c += vec3(0.42, 0.20, 0.05) * pow(max(dot(r, normalize(vec3(${(reactor[0] / far).toFixed(3)}, 0.16, ${(reactor[1] / far).toFixed(3)}))), 0.0), 7.0);
      float skim = pow(1.0 - max(r.y, 0.0), 3.0);
      gl_FragColor = vec4(mix(vec3(0.03, 0.028, 0.02), c, 0.35 + 0.65 * skim), 0.72 + 0.25 * skim);
      \n#include <fog_fragment>\n }`,
  }));
  return { mesh, update(time) { uniforms.time.value = time; } };
}

/** Sleepers and rusty rails. */
export function buildRails(level: Level, wood: (at: Spot) => Triangles, steel: (at: Spot) => Triangles): void {
  const { ground } = level, HALF = 0.76;
  for (const line of level.rails) for (const [a, b] of pieces(line, 1.5)) {
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (Math.hypot(x, z) > 330 || l < 0.1) continue;
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, y = ground.at(x, z);
    wood([x, z]).box(x - dx * 0.13, y - 0.1, z - dz * 0.13, dx, dz, 2.6, 0.2, 0.26, 3, [0.62, 0.52, 0.42]);
    for (const s of [-HALF, HALF]) {
      const at = (p: Spot, side: number, up: number): [number, number, number] => [p[0] - dz * side, ground.at(...p) + up, p[1] + dx * side];
      const rail = steel([x, z]), rust = [0.62, 0.42, 0.3];
      rail.quad(at(a, s + 0.04, 0.27), at(b, s + 0.04, 0.27), at(b, s - 0.04, 0.27), at(a, s - 0.04, 0.27), [0, 0, 1, 0.1], [0.85, 0.7, 0.6]);
      rail.quad(at(a, s + 0.04, 0.08), at(b, s + 0.04, 0.08), at(b, s + 0.04, 0.27), at(a, s + 0.04, 0.27), [0, 0, 1, 0.1], rust);
      rail.quad(at(b, s - 0.04, 0.08), at(a, s - 0.04, 0.08), at(a, s - 0.04, 0.27), at(b, s - 0.04, 0.27), [0, 0, 1, 0.1], rust);
    }
  }
}

/** Kerb stones, the edges of lawns and pools, and what is left of the road paint. */
export function buildStreets(level: Level, stone: (at: Spot) => Triangles, paint: (at: Spot) => Triangles): void {
  const { bounds: b } = level;
  const roadway = level.decks.filter((d) => d.road);
  /** The ground, or the bridge above it. */
  const ground = {
    basins: level.ground.basins,
    distance: (...a: Parameters<typeof level.ground.distance>) => level.ground.distance(...a),
    at: (x: number, z: number) => roadway.find((d) => inside(d.outline, x, z))?.y ?? level.ground.at(x, z),
  };
  const near = (x: number, z: number, more: number) => x > b.x0 - more && x < b.x1 + more && z > b.z0 - more && z < b.z1 + more;
  const odd = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
  const KERB = [1.25, 1.25, 1.2];

  /** Paint that follows the ground, `wide` metres across and running along `turn`. */
  const stripe = (x: number, z: number, turn: number, long: number, wide: number) => {
    const dx = Math.sin(turn), dz = Math.cos(turn), h = wide / 2, n = Math.ceil(long);
    const at = (along: number, across: number): [number, number, number] => {
      const px = x + dx * along + dz * across, pz = z + dz * along - dx * across;
      return [px, ground.at(px, pz) + 0.025, pz];
    };
    for (let i = 0; i < n; i++) {
      const a = -long / 2 + (long * i) / n, c = a + long / n;
      if (odd(x + a, z) < 0.12) continue;
      paint([x, z]).quad(at(a, h), at(a, -h), at(c, -h), at(c, h), [0, 0, wide / 3, 1 / 3], [1.5, 1.48, 1.4], 0.8 + odd(z, x + a) * 0.3);
    }
  };

  for (const r of level.roads) {
    if (r.width < STREET) continue;
    let walked = 2;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], l = Math.hypot(bx - ax, bz - az);
      if (l < 0.2) continue;
      const dx = (bx - ax) / l, dz = (bz - az) / l, n = Math.max(1, Math.round(l / 2.2));
      for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
        const at = ((k + 0.5) / n) * l, x = ax + dx * at - dz * s * (r.width / 2 + 0.12), z = az + dz * at + dx * s * (r.width / 2 + 0.12);
        if (!near(x, z, 30) || odd(x, z) < 0.07 || ground.distance('street', x, z) < -0.25) continue;
        // Stones have sunk and shifted, but never by much.
        const y = ground.at(x, z) - 0.2 + (odd(z, x) - 0.5) * 0.07;
        stone([x, z]).box(x - dz * s * 0.12, y, z + dx * s * 0.12, dz * s, -dx * s, l / n - 0.04, 0.33, 0.24, 3, KERB);
      }
      if (r.width >= 7) {
        for (; walked < l; walked += 9) {
          const x = ax + dx * walked, z = az + dz * walked;
          const crossing = level.crossings.some((c) => Math.hypot(c.x - x, c.z - z) < 5);
          if (near(x, z, 30) && odd(x, z) > 0.25 && !crossing) stripe(x, z, Math.atan2(dx, dz), 3, 0.16);
        }
        walked -= l;
      }
    }
  }
  for (const c of level.crossings) {
    if (!near(c.x, c.z, 30)) continue;
    for (let a = -c.width / 2 + 0.6; a < c.width / 2; a += 1.1) stripe(c.x + Math.cos(c.turn) * a, c.z - Math.sin(c.turn) * a, c.turn, 3.4, 0.5);
  }

  const edge = (outline: Spot[], high: number, deep: number, down: number) => {
    for (const [p, q] of pieces([...outline, outline[0]], 1.6)) {
      const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 0.1 || odd(x, z) < 0.05) continue;
      let nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l;
      if (inside(outline, x + nx * 0.3, z + nz * 0.3)) { nx = -nx; nz = -nz; }
      const y = ground.at(x + nx * 0.8, z + nz * 0.8);
      // Seen from both sides, so there are two of them back to back.
      stone([x, z]).box(x, y - down, z, nx, nz, l + 0.02, high + down, deep, 3, KERB);
      stone([x, z]).box(x, y - down, z, -nx, -nz, l + 0.02, high + down, deep, 3, KERB);
    }
  };
  for (const bed of level.beds) edge(bed, 0.34, 0.14, 0.3);
  for (const pool of ground.basins) edge(pool.outline, 0.3, 0.25, 1);
}
