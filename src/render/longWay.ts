/**
 * Pipes and tunnels that go on for kilometres. Only the pieces around the player are drawn, twelve metres each, and their
 * lamps are worked out for every point of the picture instead of being stored. In the pipe, lamps wake as somebody comes.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Level } from '../level/city';
import { insideTexture, type InsideSurface } from './insideTextures';
import { MAT, box, freeze, rod, v } from './scenery';

type Kind = 'pipe' | 'duct' | 'tunnel';
const PIECE = 12, APART = 24, SEEN = 132, MOST = 30;
const R = 2.2, AXIS = 0.917, HIGH = 3.2;

const WAKE = `uniform float here; uniform float lampY; uniform float sparse;
float wake(float z) { return mix(smoothstep(66.0, 30.0, abs(z - here)), step(0.62, fract(sin(z * 0.371) * 43.7)), sparse); }`;
const LAMPS = `vec3 lampLight(vec3 at, vec3 n) { vec3 sum = vec3(0.0); float k = floor(at.z / ${APART}.0), x = at.x > 5.0 ? 8.0 : 2.0;
  for (int i = -1; i <= 1; i++) { float z = (k + float(i) + 0.5) * ${APART}.0; vec3 d = vec3(x, lampY, z) - at; float l = length(d), f = max(0.0, 1.0 - l / 15.0);
  sum += vec3(1.0, 0.76, 0.46) * f * f * (0.16 + 0.84 * max(0.0, dot(d / l, n))) * wake(z); } return sum * 1.35; }`;

/** The profile of a wall, from the right foot over the ceiling to the left foot, drawn out along z. The front is inside. */
function strip(points: [number, number][], long: number, [tw, th]: [number, number]): THREE.BufferGeometry {
  const position: number[] = [], normal: number[] = [], uv: number[] = [];
  let run = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    const c = [[a, 0, run], [b, 0, run + l], [b, long, run + l], [a, long, run]] as const;
    for (const k of [0, 2, 1, 0, 3, 2]) { const [p, z, s] = c[k]; position.push(p[0], p[1], z); normal.push(n[0], n[1], 0); uv.push(z / tw, s / th); }
    run += l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
const START = -Math.asin(AXIS / R);
const round = (n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const t = START + (i / n) * (Math.PI - 2 * START); return [Math.cos(t) * R, AXIS + Math.sin(t) * R]; });

export class LongWay {
  readonly root = new THREE.Group();
  private readonly uniforms: { here: { value: number }; lampY: { value: number }; sparse: { value: number } };
  private readonly kinds: { meshes: THREE.InstancedMesh[]; pieces: { x: number; y: number; z: number; long: number }[] }[] = [];
  private readonly lamps: THREE.InstancedMesh;
  private readonly spots: { x: number; y: number; z: number }[] = [];
  private readonly skins = new Map<THREE.Material, THREE.Material>();
  private last = Infinity;

  constructor(level: Level) {
    const rooms = level.inside!.rooms.filter((r) => r.long && r.long !== 'hatch'), base = rooms[0].y, tunnel = rooms[0].long === 'tunnel';
    this.uniforms = { here: { value: 0 }, lampY: { value: base + 2.95 }, sparse: { value: +tunnel } };
    for (const kind of new Set(rooms.map((r) => r.long as Kind))) {
      const pieces = rooms.filter((r) => r.long === kind).flatMap(({ at: [x0, z0, x1, z1], y }) => {
        const n = Math.max(1, Math.round((z1 - z0) / PIECE)), long = (z1 - z0) / n;
        return Array.from({ length: n }, (_, i) => ({ x: (x0 + x1) / 2, y, z: z0 + i * long, long }));
      }).sort((a, b) => a.z - b.z);
      const meshes = this.piece(kind).map((m) => { const o = new THREE.InstancedMesh(m.geometry, this.skin(m.material as THREE.Material), MOST); o.frustumCulled = false; this.root.add(o); return o; });
      this.kinds.push({ meshes, pieces });
      if (kind === 'pipe') this.root.add(this.caps(rooms.filter((r) => r.long === 'pipe').flatMap(({ at: [x0, z0, x1, z1], y }) => [[(x0 + x1) / 2, y, z0], [(x0 + x1) / 2, y, z1]])));
    }
    for (const { at: [x0, z0, x1, z1], y } of rooms) for (let z = (Math.floor(z0 / APART) + 0.5) * APART; z < z1; z += APART) if (z > z0 + 0.8) this.spots.push({ x: (x0 + x1) / 2, y: y + 3.04, z });
    const shine = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: `${WAKE} varying float on; void main() { vec4 p = instanceMatrix * vec4(position, 1.0); on = wake(instanceMatrix[3].z); gl_Position = projectionMatrix * modelViewMatrix * p; }`,
      fragmentShader: 'varying float on; void main() { gl_FragColor = vec4(mix(vec3(0.03, 0.028, 0.024), vec3(1.5, 1.2, 0.75), on), 1.0); }' });
    this.lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.09, 0.9), shine, 14);
    this.lamps.frustumCulled = false;
    this.root.add(this.lamps);
  }

  /** The same paint, lit by the lamps of the tunnel. */
  private skin(base: THREE.Material): THREE.Material {
    if (!(base instanceof THREE.MeshLambertMaterial)) return base;
    let m = this.skins.get(base) as THREE.MeshLambertMaterial | undefined;
    if (m) return m;
    m = base.clone();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = `varying vec3 vAt; varying vec3 vTo;\n${s.vertexShader}`.replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 atHere = vec4(transformed, 1.0); vec3 toHere = objectNormal;
        #ifdef USE_INSTANCING
          atHere = instanceMatrix * atHere; toHere = mat3(instanceMatrix) * toHere;
        #endif
        vAt = (modelMatrix * atHere).xyz; vTo = mat3(modelMatrix) * toHere;`);
      s.fragmentShader = `varying vec3 vAt; varying vec3 vTo;\n${WAKE}\n${LAMPS}\n${s.fragmentShader}`
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += lampLight(vAt, normalize(vTo)) * diffuseColor.rgb;');
    };
    m.customProgramCacheKey = () => 'long way';
    this.skins.set(base, m);
    return m;
  }

  private surface(s: InsideSurface): THREE.MeshLambertMaterial {
    const known = this.surfaces.get(s) ?? new THREE.MeshLambertMaterial({ map: insideTexture(s).map });
    this.surfaces.set(s, known);
    return known;
  }
  private readonly surfaces = new Map<InsideSurface, THREE.MeshLambertMaterial>();

  /** Twelve metres of it. */
  private piece(kind: Kind): THREE.Mesh[] {
    const g = new THREE.Group(), put = (points: [number, number][], s: InsideSurface) => g.add(new THREE.Mesh(strip(points, PIECE, insideTexture(s).metres), this.surface(s)));
    if (kind === 'pipe') {
      put(round(26), 'steel');
      put([[-2.02, 0], [2.02, 0]], 'silt');
      // A weld at every joint, and the braces that hold it round.
      for (const z of [0.05, 6]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(R - 0.02, z === 6 ? 0.035 : 0.085, 6, 34), MAT.rust); ring.position.set(0, AXIS, z); g.add(ring); }
      rod(g, MAT.dark, v(-1.93, 1.75, 0), v(-1.93, 1.75, PIECE), 0.06, 0.06, 7);
      rod(g, MAT.dark, v(-1.87, 1.95, 0), v(-1.87, 1.95, PIECE), 0.04, 0.04, 6);
      for (const z of [2, 8]) box(g, MAT.steel, [0.1, 0.4, 0.08], [-1.98, 1.85, z]);
    } else {
      put([[2, 0], [2, HIGH], [-2, HIGH], [-2, 0]], kind === 'duct' ? 'bare' : 'slab');
      put([[-2, 0], [2, 0]], kind === 'duct' ? 'bare' : 'silt');
      for (const x of [-1.93, 1.93]) box(g, MAT.concrete, [0.14, HIGH, 0.4], [x, HIGH / 2, 0.2]);
      box(g, MAT.concrete, [4, 0.16, 0.4], [0, HIGH - 0.08, 0.2]);
      // Trays with cables as thick as an arm.
      for (const side of kind === 'duct' ? [1] : [-1, 1]) for (const [i, y] of [1.15, 1.65, 2.15, 2.65].entries()) {
        box(g, MAT.steel, [0.42, 0.03, PIECE], [side * 1.72, y, PIECE / 2]);
        for (const z of [1.5, 4.5, 7.5, 10.5]) box(g, MAT.rust, [0.46, 0.06, 0.06], [side * 1.74, y - 0.04, z]);
        for (let k = 0; k < 3; k++) { if ((i * 3 + k * 5) % 7 === 3) continue; const x = side * (1.6 + k * 0.12); rod(g, k % 2 ? MAT.dark : MAT.bark, v(x, y + 0.07, 0), v(x, y + 0.07, PIECE), 0.052, 0.052, 7); }
      }
      if (kind === 'duct') {
        // The heating main goes on beside the walker, wrapped in tar paper.
        rod(g, MAT.dark, v(-1.55, 0.62, 0), v(-1.55, 0.62, PIECE), 0.36, 0.36, 14);
        for (const z of [0.6, 3.6, 6.6, 9.6]) rod(g, MAT.steel, v(-1.55, 0.62, z), v(-1.55, 0.62, z + 0.08), 0.375, 0.375, 14);
        for (const z of [3, 9]) box(g, MAT.concrete, [0.7, 0.3, 0.4], [-1.55, 0.14, z]);
      }
    }
    // The narrow rail in the floor.
    for (const x of [-0.45, 0.45]) { box(g, MAT.steel, [0.05, 0.07, PIECE], [x, 0.06, PIECE / 2]); box(g, MAT.rust, [0.11, 0.02, PIECE], [x, 0.02, PIECE / 2]); }
    for (let z = 0.75; z < PIECE; z += 1.5) box(g, MAT.bark, [1.3, 0.05, 0.17], [0, 0.015, z]);
    return freeze(g).children as THREE.Mesh[];
  }

  /** The square doorway of a room, closed around the round end of a pipe. */
  private caps(ends: number[][]): THREE.Mesh {
    const right = round(24).filter(([x, y]) => x >= -0.001 && y >= 0), shape = (s: number) => {
      const o = new THREE.Shape();
      o.moveTo(s * 2.3, 0); for (const [x, y] of right) o.lineTo(s * x, y);
      o.lineTo(0, HIGH + 0.05); o.lineTo(s * 2.3, HIGH + 0.05); o.closePath();
      return new THREE.ShapeGeometry(o);
    };
    const one = mergeGeometries([shape(1), shape(-1)])!, uv = one.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    const m = this.skin(this.surface('bare')).clone() as THREE.MeshLambertMaterial;
    m.side = THREE.DoubleSide;
    return new THREE.Mesh(mergeGeometries(ends.map(([x, y, z]) => one.clone().translate(x, y, z)))!, m);
  }

  update(z: number): void {
    this.uniforms.here.value = z;
    if (Math.abs(z - this.last) < 4) return;
    this.last = z;
    const m = new THREE.Matrix4();
    for (const { meshes, pieces } of this.kinds) {
      const near = pieces.filter((p) => p.z < z + SEEN && p.z + p.long > z - SEEN).slice(0, MOST);
      for (const o of meshes) {
        near.forEach((p, i) => o.setMatrixAt(i, m.makeScale(1, 1, p.long / PIECE).setPosition(p.x, p.y, p.z)));
        o.count = near.length;
        o.instanceMatrix.needsUpdate = true;
      }
    }
    const lit = this.spots.filter((p) => Math.abs(p.z - z) < SEEN).slice(0, 14);
    lit.forEach((p, i) => this.lamps.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
    this.lamps.count = lit.length;
    this.lamps.instanceMatrix.needsUpdate = true;
  }
}
