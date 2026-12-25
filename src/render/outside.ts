/** The land around the plant as the last pictures show it: the dome, the blocks, the channel, the forest, Pripyat and the Duga. */
import * as THREE from 'three';
import { SHELL, roofAt } from '../level/dome';
import { STACK, buildBlockFour } from '../level/blockFour';
import { block, middle, turning, type Prism, type Slope, type Spot, type Surface } from '../level/shapes';
import plantMap from '../level/plant-map.json';
import townMap from '../level/pripyat-map.json';
import { seeded } from '../random';
import { AIR, buildSky, newAir, outdoors, setOut, type Air } from './air';
import { flat, sides } from './cityMesh';
import { buildForest, type Stand } from './forest';
import { stack } from './plant';
import { MAT, box, ferrisWheel, freeze, pylon, rod, v } from './scenery';
import { surfaceMaterials } from './textures';
import { Triangles } from './triangles';

/** A strip of the roof from west to east at both ends of `cut`, in rows from north to south. `skip` leaves places open. */
export function shell(xs: number[], zs: number[], inner: boolean, shade: (x: number, y: number, z: number) => [number, number, number], skip: (x: number, z: number) => boolean = () => false): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], uv: number[] = [];
  const put = (q: [number, number, number][]) => { for (const i of inner ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { p.push(...q[i]); c.push(...shade(...q[i])); uv.push(q[i][0] / 5, q[i][2] / 4.5); } };
  for (let i = 1; i < xs.length; i++) for (let k = 1; k < zs.length; k++) {
    const [x0, x1, z0, z1] = [xs[i - 1], xs[i], zs[k - 1], zs[k]];
    if (skip((x0 + x1) / 2, (z0 + z1) / 2)) continue;
    put([[x0, roofAt(z0), z0], [x1, roofAt(z0), z0], [x1, roofAt(z1), z1], [x0, roofAt(z1), z1]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
export const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** The two flat ends of the dome. */
export function gables(inner: boolean, shade: (x: number, y: number, z: number) => [number, number, number]): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], uv: number[] = [], zs = steps(-SHELL.half, SHELL.half, 36);
  for (const x of [-SHELL.long, SHELL.long]) for (let k = 1; k < zs.length; k++) for (let j = 0; j < 6; j++) {
    const at = (z: number, t: number): [number, number, number] => [x, roofAt(z) * t, z], q = [at(zs[k - 1], j / 6), at(zs[k], j / 6), at(zs[k], (j + 1) / 6), at(zs[k - 1], (j + 1) / 6)];
    // Counted this way round, the east end faces east.
    for (const i of (x > 0) === inner ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { p.push(...q[i]); c.push(...shade(...q[i])); uv.push(q[i][2] / 5, q[i][1] / 5); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export interface Outside {
  root: THREE.Group;
  /** The dome alone, so that it can swell and burst. */
  dome: THREE.Group;
  /** `heat` is how hard the light inside presses against the plates, and `swell` how far they give way. */
  skin: THREE.ShaderMaterial;
  air: Air;
  /** The channel, the roads and the woods, for whatever else has to stand on the land. */
  plan: Plan;
  /** The painted walls of the chapters, set into this air. */
  paint: Record<Surface, THREE.Material>;
}

/** Where the middle of the town lies on this map. It is nearer than in truth, so that one picture can hold both. */
export const TOWN: Spot = [-700, -1000];
export const WHEEL: Spot = [TOWN[0] - 85.7, TOWN[1] - 199.2];
/** The sign at the road into the town. */
export const SIGN: Spot = [-404, -470];
const ROAD: Spot[] = [[-120, -205], [-230, -262], [-330, -372], [-392, -456], [-470, -574], [-560, -720], [-640, -860], [-690, -1000]];

/** The land seen from above: red is asphalt, red with green a concrete yard, green alone is water, and blue is forest. */
interface Plan { map: THREE.CanvasTexture; span: number; at(x: number, z: number): [number, number, number] }
const SPAN = 3000, DOTS = 1024;

function drawPlan(town: boolean): Plan {
  const c = document.createElement('canvas'), rnd = seeded(404), n = 256;
  c.width = c.height = DOTS;
  const g = c.getContext('2d', { willReadFrequently: true })!, small = document.createElement('canvas'), sg = small.getContext('2d')!;
  small.width = small.height = n;
  const waves = Array.from({ length: 9 }, () => [rnd() * 6.28, 0.004 + rnd() * 0.014, rnd() * 6.28]), wood = sg.createImageData(n, n);
  const near = (x: number, z: number, [ax, az]: Spot, r: number) => Math.min(1, Math.max(0, (Math.hypot(x - ax, z - az) - r) / 40));
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n) + 0.5) / n * SPAN - SPAN / 2, z = (Math.floor(i / n) + 0.5) / n * SPAN - SPAN / 2;
    let k = 0;
    for (const [a, f, o] of waves) k += Math.sin((x * Math.cos(a) + z * Math.sin(a)) * f + o + Math.sin(z * f * 0.7 + o));
    let b = Math.min(1, Math.max(0, 0.72 + k * 0.17));
    // The plant and everything that belongs to it, the cleared strip around the dome, the town, and the meadow at the sign.
    const px = Math.max(-128 - x, x - 720, 0), pz = Math.max(-240 - z, z - 330, 0);
    b *= Math.min(1, Math.max(0, (Math.hypot(px, pz) - 24 + k * 6) / 30)) * (town || px || z < 0 ? 1 : 0.9) * near(x, z, SIGN, 62);
    if (town) b *= 0.4 + 0.6 * near(x, z, TOWN, 470);
    wood.data.set([0, 0, b * 255, 255], i * 4);
  }
  sg.putImageData(wood, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(small, 0, 0, DOTS, DOTS);
  g.scale(DOTS / SPAN, DOTS / SPAN);
  g.translate(SPAN / 2, SPAN / 2);
  const area = (p: number[][], color: string) => { g.fillStyle = color; g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.fill(); };
  const way = (p: number[][], wide: number, color: string) => { if (p.length < 2) return; g.strokeStyle = color; g.lineWidth = wide; g.lineJoin = g.lineCap = 'round'; g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); };
  const YARD = 'rgb(255,255,0)', TAR = 'rgb(255,0,0)', WATER = 'rgb(0,255,0)', GRASS = 'rgb(0,0,0)';
  area([[-150, -170], [130, -170], [130, -80], [690, -80], [690, 190], [-150, 190]], YARD);
  if (!town) area([[-210, 130], [260, 130], [260, 262], [-210, 262]], TAR);
  // The channel, and the lake that cooled the reactors.
  for (const d of plantMap.details) if (d.kind === 'channel') area(d.p, WATER);
  way([[-1500, 520], [-700, 470], [-260, 440], [20, 400], [640, 392], [900, 420]], 46, WATER);
  area([[860, 330], [1010, 250], [1240, 210], [1500, 230], [1500, 1180], [1180, 1290], [900, 1120], [780, 860], [760, 560]], WATER);
  for (const b of [[[840, 420], [1190, 520], [1490, 700]]]) way(b, 13, GRASS);
  for (const r of plantMap.roads) way(r.p, Math.max(5, r.width), TAR);
  way(ROAD, 24, GRASS); way(ROAD, 9, TAR);
  way([[-392, -456], [-330, -560], [-120, -700], [260, -790], [900, -900], [1500, -960]], 8, TAR);
  if (town) {
    g.save(); g.translate(...TOWN);
    for (const p of townMap.paving) area(p, YARD);
    for (const r of townMap.roads) way(r.p, Math.max(6, r.width), TAR);
    g.restore();
  }
  const data = g.getImageData(0, 0, DOTS, DOTS).data, map = new THREE.CanvasTexture(c);
  map.flipY = false;
  map.colorSpace = THREE.NoColorSpace;
  map.anisotropy = 4;
  return { map, span: SPAN, at(x, z) { const px = Math.floor((x / SPAN + 0.5) * DOTS), pz = Math.floor((z / SPAN + 0.5) * DOTS); if (px < 0 || pz < 0 || px >= DOTS || pz >= DOTS) return [0, 0, 0.7]; const i = (pz * DOTS + px) * 4; return [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255]; } };
}

function buildLand(plan: Plan, air: Air): THREE.Mesh {
  return new THREE.Mesh(new THREE.CircleGeometry(7000, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...air, plan: { value: plan.map }, span: { value: plan.span } } as unknown as Record<string, THREE.IUniform>,
    vertexShader: 'varying vec3 w; varying vec2 at; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; at = position.xz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; varying vec2 at; uniform sampler2D plan; uniform float span; ${AIR}
      void main() {
        vec3 d = w - cameraPosition; float l = length(d); d /= l;
        vec2 q = at / span + 0.5; vec3 p = max(abs(at.x), abs(at.y)) < span * 0.5 ? texture2D(plan, q).rgb : vec3(0.0, 0.0, 0.55 + 0.4 * soft(at * 0.004));
        // Details fade out before they would flicker.
        float near = exp(-l * 0.012), mid = exp(-l * 0.0022);
        float big = billow(at * 0.011), small = mix(0.5, billow(at * 0.16), mid), fine = mix(0.5, billow(at * 1.7), near), grit = mix(0.5, dots(floor(at * 24.0)), exp(-l * 0.09));
        float rag = (small - 0.5) * 0.34 + (fine - 0.5) * 0.24;
        float slabs = min(p.r, p.g), hard = smoothstep(0.42, 0.56, slabs + rag * 0.5), tar = smoothstep(0.42, 0.56, p.r + rag * 0.4) * (1.0 - hard), wet = smoothstep(0.42, 0.56, p.g - p.r + rag * 0.3), wood = smoothstep(0.25, 0.7, p.b + rag);
        vec3 dry = mix(vec3(0.2, 0.145, 0.06), vec3(0.115, 0.1, 0.045), big), lush = mix(vec3(0.055, 0.082, 0.028), vec3(0.095, 0.11, 0.04), big);
        float turned = clamp(fresh * 1.5 - big * 0.5, 0.0, 1.0);
        vec3 c = mix(dry, lush, turned) * (0.45 + 0.7 * small + 0.4 * (fine - 0.5));
        c = mix(c, vec3(0.13, 0.105, 0.075) * (0.6 + 0.8 * fine), smoothstep(0.62, 0.74, small + (1.0 - turned) * 0.05) * 0.7);
        c = mix(c, mix(vec3(0.07, 0.045, 0.022), vec3(0.035, 0.05, 0.02), turned) * (0.6 + 0.8 * small), wood);
        // Concrete slabs with grass in their joints, and patched asphalt.
        vec2 slab = abs(fract(at / 6.0) - 0.5) * 6.0; float joint = smoothstep(2.86, 2.95, max(slab.x, slab.y)) * exp(-l * 0.006), own = dots(floor(at / 6.0));
        vec3 stone = vec3(0.155, 0.142, 0.122) * (0.62 + 0.3 * own * mid + 0.5 * small + 0.3 * (fine - 0.5)) * (0.8 + 0.4 * grit);
        stone = mix(stone, c * 0.8, joint * 0.85);
        float crack = smoothstep(0.035, 0.0, abs(soft(at * 0.55 + small * 2.0) - 0.5)) * near * smoothstep(0.5, 0.75, soft(at * 0.17 + 5.0));
        vec3 black = vec3(0.075, 0.074, 0.074) * (0.6 + 0.65 * small + 0.4 * (fine - 0.5)) * (0.75 + 0.5 * grit) * (1.0 - crack * 0.6);
        c = mix(mix(c, stone, hard), black, tar);
        // Low light picks out every bump, and the woods throw shadows on the meadows.
        float bump = (mix(0.5, billow((at + sun.xz * 1.2) * 0.16), mid) - small) * 2.6 + (mix(0.5, billow((at + sun.xz * 0.12) * 1.7), near) - fine) * 1.6;
        float lit = clamp(0.52 - bump * (1.0 - tar * 0.6), 0.08, 1.4) * shadow(w);
        lit *= 1.0 - 0.72 * smoothstep(0.35, 0.75, texture2D(plan, q + sun.xz * 24.0 / span).b) * (1.0 - wood * 0.4) * step(max(abs(at.x), abs(at.y)), span * 0.49);
        c *= high * 0.95 + low * 0.3 + light * lit * 0.62 + blaze(w, vec3(0.0, 1.0, 0.0)) * (0.7 + bump * 0.3);
        if (wet > 0.01) {
          float calm = 1.0 / (1.0 + l * 0.004);
          vec3 n = normalize(vec3((billow(at * 0.09 + time * 0.12) - 0.5) * 0.12 * calm + (soft(at * 0.8 - time * 0.5) - 0.5) * 0.05 * near, 1.0, (billow(at * 0.09 + 40.0 - time * 0.1) - 0.5) * 0.12 * calm)), r = reflect(d, n);
          r.y = abs(r.y);
          float skim = 0.04 + 0.96 * pow(1.0 - max(dot(-d, n), 0.0), 4.0);
          vec3 water = mix(vec3(0.02, 0.035, 0.035), heaven(r), skim) + light * pow(max(dot(r, sun), 0.0), 260.0) * 3.0 * disc + vec3(1.0, 0.42, 0.09) * fire.w * 0.05;
          c = mix(c, water, wet);
        }
        gl_FragColor = vec4(through(c, w), 1.0);
      }`,
  }));
}

/** Plates of steel, which mirror the sky. */
function buildDome(air: Air): { dome: THREE.Group; skin: THREE.ShaderMaterial } {
  const dome = new THREE.Group(), white: [number, number, number] = [1, 1, 1];
  const skin = new THREE.ShaderMaterial({
    uniforms: { ...air, heat: { value: 0 }, swell: { value: 0 } } as unknown as Record<string, THREE.IUniform>,
    vertexShader: `varying vec3 w, p, n; uniform float swell, time; ${''}
      void main() { p = position; n = normal; vec3 q = position;
        q += normal * swell * (7.0 + 9.0 * sin(position.x * 0.07 + time * 2.1) * sin(position.z * 0.05 - time * 1.7));
        vec4 o = modelMatrix * vec4(q, 1.0); w = o.xyz; gl_Position = projectionMatrix * viewMatrix * o; }`,
    fragmentShader: `varying vec3 w, p, n; uniform float heat, swell; ${AIR}
      float line(float x, float every, float wide) { float a = abs(fract(x / every + 0.5) - 0.5) * every, f = fwidth(x); return (1.0 - smoothstep(wide, wide + f * 1.5, a)) * clamp(wide * 3.5 / f, 0.0, 1.0); }
      void main() {
        vec3 d = normalize(w - cameraPosition), m = normalize(n); bool gable = abs(m.x) > 0.5;
        // Metres along the sheet: over the arch, or up the end wall.
        float up = gable ? p.y : sign(p.z) * (abs(p.z) * 0.5 + (108.0 - p.y) * 1.02);
        vec2 q = vec2(gable ? p.z : p.x, up), cell = floor(q / vec2(5.4, 9.0));
        float own = dots(cell), other = dots(cell + 31.0), wear = billow(q * 0.05), streak = billow(vec2(q.x * 0.9, q.y * 0.03));
        // No plate lies quite flat, so each one mirrors another piece of the sky.
        vec3 bent = normalize(m + (vec3(own, other, fract(own * 7.0)) - 0.5) * 0.085);
        vec3 r = reflect(d, bent); vec3 sky = heaven(vec3(r.x, abs(r.y), r.z)); if (r.y < 0.0) sky *= 0.34;
        float skim = 0.42 + 0.58 * pow(1.0 - max(dot(-d, bent), 0.0), 3.0), face = max(dot(bent, sun), 0.0);
        vec3 metal = vec3(0.56, 0.575, 0.58) * (0.86 + 0.2 * own) * (0.82 + 0.3 * wear);
        // The gap that was closed last is still bright.
        float patch_ = gable ? 0.0 : step(abs(p.x), 10.0) * step(-72.4, p.z) * step(p.z, -58.6);
        metal = mix(metal, vec3(0.86, 0.84, 0.8), patch_ * 0.8);
        vec3 c = metal * (sky * skim * 0.85 + (high * 0.55 + low * 0.18) * (0.6 + 0.4 * m.y) + light * face * 0.55);
        c += light * pow(max(dot(r, sun), 0.0), 46.0) * 0.8 * metal;
        c = mix(c, c * vec3(0.72, 0.62, 0.5), smoothstep(0.55, 0.85, streak) * 0.5 * (1.0 - patch_));
        float seam = max(line(q.x, 5.4, 0.07), line(q.y, 9.0, 0.07)), rib = line(q.x, 27.0, 0.42);
        vec2 s = abs(fract(vec2(p.x + 10.0, p.z + 72.25) / vec2(5.0, 4.5) + 0.5) - 0.5) * vec2(5.0, 4.5);
        float rim = patch_ * (1.0 - smoothstep(0.1, 0.24, min(s.x, s.y)));
        c *= 1.0 - 0.5 * seam * (1.0 - patch_) - 0.28 * rib - 0.62 * rim;
        // Dirt where the walls stand on their footing.
        c *= mix(0.5, 1.0, smoothstep(0.0, 9.0, p.y + wear * 5.0));
        // Before it bursts the light finds every joint.
        float gap = max(line(q.x, 5.4, 0.06 + heat * 0.24), line(q.y, 9.0, 0.06 + heat * 0.24)), glow_ = heat * (0.12 + 1.15 * smoothstep(0.35, 0.75, billow(q * 0.03 - time * 0.25)));
        c += vec3(3.4, 1.35, 0.22) * gap * glow_ * 1.6 + vec3(1.5, 0.34, 0.03) * glow_ * glow_ * heat;
        gl_FragColor = vec4(through(c, w), 1.0);
      }`,
  });
  dome.add(new THREE.Mesh(shell([-81, 81], steps(-128, 128, 72), false, () => white), skin), new THREE.Mesh(gables(false, () => white), skin));
  return { dome, skin };
}

/** Houses and halls as the map has them, with the same painted walls as in the chapters. */
export function buildings(prisms: Prism[], slopes: Slope[], at: Spot, paint: Record<Surface, THREE.Material>): THREE.Group {
  const parts = new Map<Surface, Triangles>(), g = new THREE.Group();
  const pick = (s: Surface) => { if (!parts.has(s)) parts.set(s, new Triangles()); return parts.get(s)!; };
  for (const b of prisms) { sides(pick, b); flat(pick('roof'), b.outline, b.y1, true, 'roof', b.tint.map((c) => Math.min(1, c)), 1); }
  for (const { p: [a, b, c, d], side, tint } of slopes) pick(side).quad(a, b, c, d, [0, 0, Math.hypot(b[0] - a[0], b[2] - a[2]) / 12, 2], tint);
  for (const [s, t] of parts) g.add(t.mesh(paint[s]));
  g.position.set(at[0], 0, at[1]);
  return g;
}

/** `town` adds Pripyat and the road there. The yard behind the turbine hall does without. */
export function buildOutside(town = true): Outside {
  const root = new THREE.Group(), rnd = seeded(1986), air = newAir(), plan = drawPlan(town);
  const heaven = buildSky(air);
  heaven.name = 'sky';
  root.add(buildLand(plan, air), heaven);

  const raw = surfaceMaterials(['panel', 'gable', 'office', 'slots', 'roof', 'ribs', 'cast', 'sash', 'concrete', 'dark', 'brick', 'fence']);
  const paint = Object.fromEntries(Object.entries(raw).map(([k, m]) => [k, outdoors(m, air)])) as unknown as Record<Surface, THREE.Material>;
  const prisms: Prism[] = [], slopes: Slope[] = [];
  buildBlockFour(0, prisms, slopes);
  // The shelter is under the dome.
  const seen = prisms.filter((p) => !p.shelter && (town || middle(p.outline)[1] < 64));
  const shade = () => { const k = 0.9 + rnd() * 0.25, w = (rnd() - 0.5) * 0.1; return [k + w, k, k - w] as Prism['tint']; };
  for (const b of plantMap.buildings) {
    const p = b.p as Spot[], size = Math.abs(turning(p));
    // Nothing stands between the sign and the dome.
    if (middle(p)[0] < -40) continue;
    if (['shelter', 'block3', 'hall', 'roof'].includes(b.kind) || size < 60) continue;
    const tall = b.kind === 'block' ? b.levels * 4 : b.kind === 'pump' ? 8.5 : b.levels > 1 ? b.levels * 3.6 : size > 1400 ? 8 : 4;
    seen.push(block(p, -1, tall, b.kind === 'pump' ? 'slots' : b.kind === 'block' ? 'ribs' : size > 600 ? 'cast' : 'brick', shade(), 0));
  }
  // Tops of the first two reactors, which stand in pairs like the last two.
  for (const [x0, x1] of [[352, 414], [500, 562]]) { seen.push(block([[x0, 0], [x1, 0], [x1, 58], [x0, 58]], 24, 46, 'ribs', [1.35, 1.35, 1.3], 0), block([[x0 + 8, 6], [x1 - 14, 6], [x1 - 14, 48], [x0 + 8, 48]], 46, 68, 'ribs', [1.2, 1.2, 1.15], 0)); }
  // Reactor five, which was never finished.
  seen.push(block([[720, 400], [800, 400], [800, 470], [720, 470]], -1, 42, 'cast', [1, 0.95, 0.88], 0), block([[734, 404], [782, 404], [782, 446], [734, 446]], 42, 70, 'concrete', [1.1, 1, 0.9], 0));
  root.add(buildings(seen, [], [0, 0], paint));
  if (town) {
    const homes: Prism[] = [];
    for (const b of townMap.buildings) {
      const p = b.p as Spot[], size = Math.abs(turning(p));
      const [mx, mz] = middle(p);
      if (size < 120 || b.levels < 0.5 || (mx + TOWN[0] > SIGN[0] - 190 && mz + TOWN[1] > SIGN[1] - 170) || mx > 420) continue;
      homes.push({ ...block(p, -1, b.levels * 3 + (b.levels > 4 ? 1.4 : 1), b.levels > 3 ? 'panel' : b.levels > 1 ? 'office' : 'slots', shade(), 0), floors: b.levels > 3 ? b.levels : undefined });
    }
    root.add(buildings(homes, [], TOWN, paint));
  }

  const still = new THREE.Group(), tower = stack(), wheel = ferrisWheel();
  tower.position.set(452 - STACK.x, -10, 34);
  still.add(tower);
  // The plain chimney that took the place of the striped one, the footing of the dome, and what stands on its crown.
  rod(still, MAT.steel, v(104, 60, 10), v(104, 116, 10), 2.6, 2.1, 14);
  for (const z of [-129.5, 129.5]) box(still, MAT.concrete, [170, 5, 4], [0, 1, z]);
  for (const x of [-84, 84]) box(still, MAT.concrete, [4, 3, 262], [x, 0.4, 0]);
  if (town) { wheel.position.set(WHEEL[0], 0, WHEEL[1]); wheel.rotation.y = 0.75; still.add(wheel); }
  // Cranes that have stood beside reactor five since that night.
  for (const [x, z, a] of [[706, 392, 0.4], [818, 478, 2.6]]) {
    const c = new THREE.Group();
    rod(c, MAT.rust, v(0, 0, 0), v(0, 92, 0), 1.3, 1.1, 4); rod(c, MAT.rust, v(-18, 88, 0), v(46, 90, 0), 0.9, 0.5, 4); rod(c, MAT.rust, v(0, 104, 0), v(34, 90, 0), 0.2, 0.2, 3); rod(c, MAT.rust, v(0, 104, 0), v(-16, 88, 0), 0.2, 0.2, 3); rod(c, MAT.rust, v(0, 90, 0), v(0, 104, 0), 0.9, 0.3, 4);
    box(c, MAT.concrete, [6, 5, 4], [-15, 85, 0]);
    c.position.set(x, 0, z); c.rotation.y = a; still.add(c);
  }
  root.add(setOut(freeze(still), air));

  // The line that carried the current away. Its wires still hang between the towers.
  const thin: number[] = [], towers: Spot[] = Array.from({ length: 9 }, (_, i) => [-190 - i * 96, -96 + i * 26 + (i % 2) * 5]), shape = freeze(pylon()), lines = new THREE.Group();
  towers.forEach(([x, z], i) => {
    for (const part of shape.children as THREE.Mesh[]) { const m = new THREE.Mesh(part.geometry, part.material); m.position.set(x, 0, z); m.rotation.y = 1.3; m.scale.setScalar(1.35); lines.add(m); }
    if (!i) return;
    const [px, pz] = towers[i - 1];
    for (const [y, o] of [[27, -6.4], [27, 6.4], [33.7, -9], [33.7, 9]]) for (let k = 0; k < 9; k++) for (const j of [k, k + 1]) { const t = j / 9; thin.push(px + (x - px) * t + o * 0.26, y - Math.sin(t * Math.PI) * 6, pz + (z - pz) * t + o * 0.96); }
  });
  root.add(setOut(lines, air));
  // The Duga: a wall of steel on the horizon.
  for (let i = 0; i < 34; i++) {
    const x = 330 + i * 22, z = 1560 - i * 5, high = i < 11 ? 92 : 148;
    thin.push(x, 0, z, x, high, z);
    for (let y = 14; y < high; y += 11) thin.push(x, y, z, x + 22, y, z - 5);
    thin.push(x, high * 0.1, z, x + 22, high * 0.9, z - 5, x + 22, high * 0.1, z - 5, x, high * 0.9, z);
  }
  const wires = new THREE.BufferGeometry();
  wires.setAttribute('position', new THREE.Float32BufferAttribute(thin, 3));
  root.add(new THREE.LineSegments(wires, outdoors(new THREE.LineBasicMaterial({ color: 0x1c1a1a }), air)));

  const trees: Stand[] = [], COUNT = town ? 17000 : 9000;
  for (let tries = 0; trees.length < COUNT && tries < COUNT * 9; tries++) {
    // Closer together in the middle, where the camera comes near.
    const a = rnd() * 6.283, r = 150 + rnd() ** 0.72 * 1450, close = trees.length % 9 < 4, x = close ? -760 + rnd() * 640 : Math.cos(a) * r, z = close ? -640 + rnd() * 960 : Math.sin(a) * r, [hard, wet, wood] = plan.at(x, z);
    if (hard > 0.1 || wet > 0.05 || rnd() > wood * 1.15 - 0.12) continue;
    const grove = Math.sin(x * 0.011 + 1) + Math.sin(z * 0.013 - x * 0.004), kind = grove > 0.35 ? (rnd() < 0.7 ? 0 : 1) : grove > -0.5 ? (rnd() < 0.5 ? 1 : 2) : rnd() < 0.55 ? 3 : 2;
    trees.push({ x, z, high: (kind === 0 ? 17 : kind === 1 ? 16 : 13) * (0.62 + rnd() * 0.62), kind, tone: rnd(), red: x < -90 && Math.hypot(x + 330, z - 20) < 270 && rnd() < 0.86 });
  }
  root.add(buildForest(trees, air));

  const { dome, skin } = buildDome(air);
  root.add(dome);
  return { root, dome, skin, air, plan, paint };
}
