import * as THREE from 'three';
import { ANOMALIES, FLAME, type Anomaly, type AnomalyKind } from '../sim/anomalies';
import type { World } from '../sim/world';
import { NOISE } from './sculpt';
import { MAT } from './scenery';
import { grimeTexture } from './textures';

/** Bends the picture around one place: how far, how much it turns and draws in, and how much it trembles. */
export interface Lens { height: number; radius: number; swirl: number; pinch: number; shimmer: number }
/** Light on everything around: colour and strength. */
type Glow = [number, number];

const grit = new THREE.MeshLambertMaterial({ map: grimeTexture([52, 48, 42], 22) });
const leaf = new THREE.MeshLambertMaterial({ color: 0x6a4a22, side: THREE.DoubleSide });
const PEBBLE = new THREE.DodecahedronGeometry(1, 0), CHIP = new THREE.TetrahedronGeometry(1), LEAF = new THREE.PlaneGeometry(1, 0.6), PLANK = new THREE.BoxGeometry(0.16, 0.05, 1), SCRAP = new THREE.BoxGeometry(1, 0.08, 0.55);
/** Always the same for the same number, so that nothing jumps about between two frames. */
const pick = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
const TURN = Math.PI * 2;

function canvas(size: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Dirt drawn out into threads that lean over, for something that turns. */
const threads = canvas(256, (c) => {
  for (let i = 0; i < 150; i++) {
    const x = pick(i, 1) * 256, y = pick(i, 2) * 256, l = 30 + pick(i, 3) * 110, v = 120 + pick(i, 5) * 80;
    c.strokeStyle = `rgba(${v}, ${v * 0.88}, ${v * 0.7}, ${0.12 + pick(i, 4) * 0.4})`;
    c.lineWidth = 1 + pick(i, 6) * 4;
    // Drawn on all sides, so that no seam shows.
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { c.beginPath(); c.moveTo(x + ox, y + oy); c.lineTo(x + ox + l, y + oy + l * 0.45); c.stroke(); }
  }
});
/** Arms of dirt that are dragged towards the middle. */
const spiral = canvas(256, (c) => {
  c.translate(128, 128);
  for (let i = 0; i < 90; i++) {
    const from = pick(i, 1) * TURN, dark = pick(i, 2) < 0.7, r0 = 14 + pick(i, 3) * 40;
    c.strokeStyle = dark ? `rgba(12, 10, 8, ${0.2 + pick(i, 4) * 0.35})` : `rgba(150, 132, 104, ${0.1 + pick(i, 4) * 0.2})`;
    c.lineWidth = 2 + pick(i, 5) * 5;
    c.beginPath();
    for (let k = 0; k <= 16; k++) { const r = r0 + (k / 16) * (118 - r0) * (0.6 + pick(i, 6) * 0.4), a = from + (k / 16) * 2.1; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.stroke();
  }
});
/** Soft waves of dust, one inside the other. */
const ripples = canvas(256, (c) => {
  for (let i = 0; i < 6; i++) for (let k = 0; k < 40; k++) {
    const a = (k / 40) * TURN;
    c.strokeStyle = i % 2 ? `rgba(20, 17, 13, ${0.2 + pick(k, i) * 0.3})` : `rgba(168, 152, 122, ${0.15 + pick(k, i) * 0.35})`;
    c.lineWidth = 5 + pick(k, i + 9) * 5;
    c.beginPath(); c.arc(128, 128, 16 + i * 19 + pick(k, i + 3) * 4, a, a + TURN / 30); c.stroke();
  }
});

const VERTEX = `varying vec2 at; varying vec3 place; varying float far;
  void main() { at = uv; place = position; vec4 m = modelViewMatrix * vec4(position, 1.0); far = length(m.xyz); gl_Position = projectionMatrix * m; }`;
/** Something that shines by itself, and fades in the haze. `solid` hides what is behind it as far as the body sets `cover`. */
function shining(body: string, uniforms: Record<string, { value: number }>, solid = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, power: { value: 0 }, ...uniforms }, vertexShader: VERTEX,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: solid ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor,
    fragmentShader: `varying vec2 at; varying vec3 place; varying float far; uniform float time, power, seed;
      ${NOISE}
      void main() { vec3 c; float cover = 1.0; ${body} float haze = exp(-far * far * 0.00008); gl_FragColor = vec4(c * haze, cover * haze); }`,
  });
}

function flat(r: number, material: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), material);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.06;
  m.renderOrder = 1;
  return m;
}
const soil = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

/** Many small things of one shape. */
class Swarm {
  readonly mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  constructor(shape: THREE.BufferGeometry, material: THREE.Material, readonly count: number) {
    this.mesh = new THREE.InstancedMesh(shape, material, count);
    this.mesh.frustumCulled = false;
  }
  update(place: (o: THREE.Object3D, i: number) => void): void {
    for (let i = 0; i < this.count; i++) { this.dummy.rotation.set(0, 0, 0); place(this.dummy, i); this.dummy.updateMatrix(); this.mesh.setMatrixAt(i, this.dummy.matrix); }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const BENDS = 9;
/** Crooked light between pairs of places. */
class Arcs {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private v = 0;
  constructor(private readonly most: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(most * BENDS * 18), 3));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8fc8ff).multiplyScalar(3), side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.mesh.frustumCulled = false;
  }
  /** `eye` is where the picture is taken from, measured from the same point as the arcs. */
  draw(pairs: [THREE.Vector3, THREE.Vector3][], eye: THREE.Vector3, thick = 1): void {
    const p = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.v = 0;
    for (const [a, b] of pairs.slice(0, this.most)) {
      const stray = a.distanceTo(b) * 0.13;
      let last = a;
      for (let k = 1; k <= BENDS; k++) {
        const at = a.clone().lerp(b, k / BENDS);
        if (k < BENDS) at.add(new THREE.Vector3().randomDirection().multiplyScalar(stray * Math.random()));
        const side = at.clone().sub(last).cross(at.clone().sub(eye)).normalize().multiplyScalar(thick * (0.004 + 0.0007 * at.distanceTo(eye)));
        for (const [q, s] of [[last, 1], [last, -1], [at, 1], [at, 1], [last, -1], [at, -1]] as const) p.setXYZ(this.v++, q.x + side.x * s, q.y + side.y * s, q.z + side.z * s);
        last = at;
      }
    }
    this.mesh.geometry.setDrawRange(0, this.v);
    p.needsUpdate = true;
  }
}

/** One anomaly as it is seen. `eye` is measured from its foot. */
export abstract class AnomalyView {
  readonly root = new THREE.Group();
  lens: Lens | null = null;
  glow: Glow = [0, 0];
  /** How far it has gathered itself again after going off, and how near it is to going off. */
  protected awake = 1;
  protected charge = 0;
  /** 1 at the moment it goes off, and 0 soon after. */
  protected burst = 0;
  private was: Anomaly['state'] = 'armed';

  update(a: Anomaly, dt: number, time: number, eye: THREE.Vector3): void {
    this.charge = a.state === 'firing' ? 1 - Math.max(0, a.timer) / ANOMALIES[a.kind].fuse : 0;
    this.awake = a.state === 'dormant' ? Math.max(0, 1 - a.timer / 1.2) : 1;
    this.burst = this.was === 'firing' && a.state !== 'firing' ? 1 : Math.max(0, this.burst - dt * 2.5);
    this.was = a.state;
    this.move(a, dt, time, eye);
  }
  protected abstract move(a: Anomaly, dt: number, time: number, eye: THREE.Vector3): void;
}

/** Whatever lay around turns in a funnel of dirt, and the light bends around it. */
export class CrushView extends AnomalyView {
  private readonly stones = new Swarm(PEBBLE, grit, 26);
  private readonly chips = new Swarm(CHIP, grit, 22);
  private readonly leaves = new Swarm(LEAF, leaf, 16);
  private readonly planks = new Swarm(PLANK, MAT.bark, 4);
  private readonly ground = flat(1.7, soil(spiral));
  private readonly funnels: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[];
  private readonly core = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  /** Grows faster and slower without a jump. */
  private spun = Math.random() * 9;

  constructor() {
    super();
    this.funnels = [1, 0.66].map((wide, i) => {
      const map = threads.clone();
      map.repeat.set(2 - i, 1);
      const outline = Array.from({ length: 13 }, (_, k) => { const t = k / 12; return new THREE.Vector2(wide * (0.16 + 1.15 * t ** 1.7 + 0.35 * (1 - t) ** 7), t * 2.9); });
      const m = new THREE.Mesh(new THREE.LatheGeometry(outline, 28), new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaTest: 0.01 }));
      // Thin at the top and at the foot.
      const n = m.geometry.getAttribute('position').count, colors = new Float32Array(n * 4).fill(1);
      for (let k = 0; k < n; k++) { const t = m.geometry.getAttribute('position').getY(k) / 2.9; colors[k * 4 + 3] = Math.min(1, t * 5) * Math.max(0, 1 - t) ** 0.8; }
      m.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
      m.material.vertexColors = true;
      m.renderOrder = 2 + i;
      return m;
    });
    this.core.position.y = 1.25;
    this.root.add(this.ground, ...this.funnels, this.core, ...[this.stones, this.chips, this.leaves, this.planks].map((s) => s.mesh));
  }

  protected move(_a: Anomaly, dt: number, time: number): void {
    const { charge, awake, burst } = this, tight = 1 - charge ** 2 * 0.9;
    this.spun += dt * (1.3 + charge * 13) * (0.25 + 0.75 * awake);
    const { spun } = this;
    const orbit = (o: THREE.Object3D, i: number, k: number, size: number) => {
      const t = (pick(i, k) + time * 0.035 * (0.5 + pick(i, k + 1))) % 1, up = t * 2.7;
      // Things rise along the funnel, and are thrown out of it when it bursts.
      const r = (0.3 + 1.15 * t ** 1.5 + pick(i, k + 2) * 0.35) * tight + burst * (1.2 + pick(i, k + 3) * 1.6) + (1 - awake) * 0.5;
      const angle = i * 2.4 + k + spun * (1.7 - t);
      const y = (up * (1 - charge) + 1.25 * charge) * awake + 0.06;
      o.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      o.rotation.set(angle * 2 * awake + i, angle * 1.3 + i, i);
      o.scale.setScalar(size * (0.5 + pick(i, k + 4)) * Math.min(1, (1 - t) * 6, t * 9 + 0.2) );
    };
    this.stones.update((o, i) => orbit(o, i, 1, 0.075));
    this.chips.update((o, i) => orbit(o, i, 11, 0.11));
    this.leaves.update((o, i) => orbit(o, i, 21, 0.16));
    this.planks.update((o, i) => orbit(o, i, 31, 0.62));
    this.funnels.forEach((f, i) => {
      f.rotation.y = -spun * (i ? 1.7 : 1);
      f.material.map!.offset.y = -time * (i ? 0.16 : 0.1) - spun * 0.03;
      f.scale.set(tight * (0.9 + 0.1 * Math.sin(time * 1.7 + i)), 1 - charge * 0.35, tight * (0.9 + 0.1 * Math.cos(time * 1.3 + i)));
      f.material.opacity = awake * (0.62 + charge * 0.38);
      f.visible = awake > 0.02;
    });
    this.ground.rotation.z = spun * 0.35;
    (this.ground.material as THREE.MeshLambertMaterial).opacity = 0.55 + 0.45 * awake;
    this.core.scale.setScalar(charge ** 3 * (1 + 0.15 * Math.sin(time * 60)));
    this.core.visible = charge > 0.2;
    this.lens = { height: 1.35, radius: 2 + charge * 0.7, swirl: awake * (0.75 + charge * 2.6) - burst * 1.5, pinch: awake * (0.22 + charge * 0.85) - burst * 0.7, shimmer: 0 };
  }
}

/** Scrap that floats, tied to the ground and to itself by lightning. */
class ShockView extends AnomalyView {
  private readonly scrap = new Swarm(SCRAP, MAT.steel, 11);
  private readonly bits = new Swarm(CHIP, MAT.rust, 14);
  private readonly arcs = new Arcs(22);
  private readonly burnt = flat(1.8, new THREE.MeshBasicMaterial({ color: 0x050506, transparent: true, opacity: 0.55, depthWrite: false }));
  private readonly veins: THREE.Mesh;
  private readonly light: THREE.ShaderMaterial;
  private wait = 0;
  private spark = 0;
  private readonly spots = Array.from({ length: 11 }, () => new THREE.Vector3());

  constructor() {
    super();
    // The figure that lightning leaves behind: thin lines where two fields of noise meet.
    this.light = shining(`float r = length(place.xy) / 2.3, a = atan(place.y, place.x);
      float bend = soft3(vec3(place.xy * 2.6, seed)) * 2.4 + soft3(vec3(place.xy * 7.0, seed + 4.0)) * 0.8;
      float vein = pow(1.0 - abs(sin(a * 3.5 + bend * 2.6)), 14.0 * (0.4 + r)) + 0.6 * pow(1.0 - abs(sin(a * 8.0 - bend * 4.0 + 1.0)), 22.0);
      float wave = 0.35 + 0.65 * smoothstep(0.35, 0.0, abs(fract(time * 0.7 - r * 0.8) - 0.5));
      c = vec3(0.16, 0.42, 1.0) * vein * wave * smoothstep(1.0, 0.35, r) * power * 1.7;`, { seed: { value: Math.random() * 50 } });
    this.veins = flat(2.3, this.light);
    this.veins.position.y = 0.09;
    this.veins.renderOrder = 2;
    this.root.add(this.burnt, this.veins, this.scrap.mesh, this.bits.mesh, this.arcs.mesh);
  }

  protected move(a: Anomaly, dt: number, time: number, eye: THREE.Vector3): void {
    const { charge, awake, burst, spots } = this;
    // It does not burn all the time. It gathers, crackles, and is quiet for a moment.
    const beat = Math.max(0, Math.sin(time * 2.1 + a.x) + Math.sin(time * 5.3 + a.z) * 0.7);
    const wild = a.state === 'dormant' ? awake * 0.2 : Math.min(1, 0.25 + beat * 0.5 + charge);
    this.scrap.update((o, i) => {
      const angle = i * 2.4 + time * 0.12, r = (0.35 + pick(i, 1) * 1.05) * (1 - charge * 0.45) + burst * 0.7, shake = wild * 0.035;
      const y = 0.08 + awake * (0.35 + pick(i, 2) * 1.75 + Math.sin(time * 0.9 + i * 1.7) * 0.1);
      o.position.set(Math.cos(angle) * r + (Math.random() - 0.5) * shake, y, Math.sin(angle) * r + (Math.random() - 0.5) * shake);
      spots[i].copy(o.position);
      o.rotation.set(awake * (i + time * 0.25), i * 1.9 + time * 0.2 * awake, awake * i);
      o.scale.setScalar(0.2 + pick(i, 3) * 0.26);
    });
    this.bits.update((o, i) => {
      const angle = i * 1.7, r = 0.3 + pick(i, 5) * 1.4;
      o.position.set(Math.cos(angle) * r, 0.06 + awake * wild * pick(i, 6) * 0.35 * Math.abs(Math.sin(time * 9 + i)), Math.sin(angle) * r);
      o.rotation.set(i, i * 2, 0);
      o.scale.setScalar(0.04 + pick(i, 7) * 0.05);
    });
    this.spark = Math.max(0, this.spark - dt * 9);
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = 0.045 + Math.random() * 0.05;
      const rim = (r: number, y = 0.07) => { const t = Math.random() * TURN; return new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r); };
      const some = () => spots[Math.floor(Math.random() * spots.length)], pairs: [THREE.Vector3, THREE.Vector3][] = [];
      if (burst > 0.25) for (let i = 0; i < 16; i++) pairs.push([new THREE.Vector3(0, 1, 0), rim(1.5 + Math.random() * 2, Math.random() < 0.6 ? 0.07 : 0.5 + Math.random() * 2)]);
      else {
        for (let i = 0; i < Math.round(1 + wild * 6 + charge * 7 + Math.random()); i++) pairs.push([some(), Math.random() < 0.45 ? some() : rim(0.4 + Math.random() * 1.6)]);
        // Some only creep over the ground.
        if (awake > 0.5) for (let i = 0; i < 1 + wild * 3; i++) { const from = rim(1.7 * Math.random()); pairs.push([from, from.clone().add(rim(0.6, 0))]); }
      }
      this.arcs.draw(pairs, eye, 1 + burst * 1.4);
      if (pairs.length > 2) this.spark = 1;
    }
    this.light.uniforms.time.value = time;
    this.light.uniforms.power.value = awake * (0.3 + wild * 0.9) + burst * 3;
    this.glow = [0x7ab8ff, awake * (2 + wild * 9 * this.spark) + burst * 70];
    this.lens = charge + burst > 0 ? { height: 1.1, radius: 1.8, swirl: 0, pinch: charge * 0.3 - burst * 0.5, shimmer: 0 } : null;
  }
}

/** Ground that glows in its cracks, and now and then a column of fire. */
class FlameView extends AnomalyView {
  private readonly ash = flat(1.8, new THREE.MeshBasicMaterial({ color: 0x080504, transparent: true, opacity: 0.7, depthWrite: false }));
  private readonly cracks: THREE.ShaderMaterial;
  private readonly fires: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  private readonly licks: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  private readonly embers = new Swarm(CHIP, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a20).multiplyScalar(2.4) }), 30);
  private readonly cinders = new Swarm(PEBBLE, grit, 18);
  /** 0 to 1, how high the fire stands. */
  private high = 0;

  constructor() {
    super();
    const seed = Math.random() * 50;
    this.cracks = shining(`float r = length(place.xy) / 1.8;
      vec2 q = place.xy * 2.1 + seed; q += (vec2(soft3(vec3(q * 1.7, 1.0)), soft3(vec3(q * 1.7, 9.0))) - 0.5) * 0.9;
      float n = abs(soft3(vec3(q, 3.0)) - 0.5) + abs(soft3(vec3(q * 2.3, 5.0)) - 0.5) * 0.35;
      float crack = smoothstep(0.11, 0.0, n), heat = 0.45 + 0.55 * soft3(vec3(place.xy * 1.3, time * 0.7));
      c = mix(vec3(1.0, 0.16, 0.01), vec3(1.0, 0.62, 0.18), crack * heat) * (crack * 5.0 + 0.22) * heat * smoothstep(1.0, 0.25, r) * power;`, { seed: { value: seed } });
    const fire = (k: number) => shining(`float up = at.y, a = at.x * 6.2832;
      vec3 q = vec3(cos(a) * 1.3, up * 3.4 - time * 5.2, sin(a) * 1.3 + seed);
      float n = soft3(q) * 0.62 + soft3(q * 2.6 + vec3(0.0, -time * 3.0, 0.0)) * 0.38;
      float body = smoothstep(0.24 + up * 0.52, 0.62 + up * 0.42, n + (1.0 - up) * 0.16) * smoothstep(0.0, 0.04, up);
      float hot = clamp((n - 0.42 - up * 0.25) * 2.6 + power * 0.35, 0.0, 1.0);
      c = mix(vec3(0.55, 0.05, 0.004), mix(vec3(1.0, 0.24, 0.02), vec3(1.0, 0.62, 0.20), hot), smoothstep(0.0, 0.5, hot)) * body * (0.7 + hot * 1.1);
      cover = body * 0.8;`, { seed: { value: seed + k * 7 } }, true);
    const cone = (low: number, wide: number, high: number) => new THREE.LatheGeometry(Array.from({ length: 11 }, (_, i) => { const t = i / 10; return new THREE.Vector2(low + (wide - low) * Math.sin(Math.min(1, t * 1.25) * 1.57), t * high); }), 26);
    this.fires = [cone(0.35, 1.15, FLAME.high + 1), cone(0.2, 0.7, FLAME.high + 0.2), cone(0.1, 0.34, FLAME.high - 1)].map((g, i) => new THREE.Mesh(g, fire(i)));
    this.licks = Array.from({ length: 5 }, (_, i) => {
      const m = new THREE.Mesh(cone(0.03, 0.13, 0.7), fire(i + 5));
      m.position.set(Math.cos(i * 2.4 + seed) * (0.25 + pick(i, 2)), 0.04, Math.sin(i * 2.4 + seed) * (0.25 + pick(i, 2)));
      return m;
    });
    const cracks = flat(1.8, this.cracks);
    cracks.position.y = 0.08;
    cracks.renderOrder = 2;
    this.root.add(this.ash, cracks, ...this.fires, ...this.licks, this.embers.mesh, this.cinders.mesh);
    this.cinders.update((o, i) => { const r = 0.9 + pick(i, 1) * 0.8; o.position.set(Math.cos(i * 2.4) * r, 0.05, Math.sin(i * 2.4) * r); o.rotation.set(i, i, 0); o.scale.setScalar(0.05 + pick(i, 2) * 0.09); });
  }

  protected move(a: Anomaly, dt: number, time: number): void {
    const burning = a.state === 'burning', { awake, charge } = this;
    this.high += ((burning ? Math.min(1, a.timer * 2.5) : 0) - this.high) * Math.min(1, dt * (burning ? 16 : 6));
    const { high } = this, hot = a.state === 'dormant' ? 0.25 + awake * 0.75 : 1;
    this.cracks.uniforms.time.value = time;
    this.cracks.uniforms.power.value = hot * (0.85 + 0.3 * Math.sin(time * 1.4 + a.x)) + charge * 3 + high * 2;
    this.fires.forEach((f, i) => {
      f.visible = high > 0.02;
      f.scale.set(0.75 + 0.25 * high + 0.05 * Math.sin(time * 17 + i), high, 0.75 + 0.25 * high);
      f.rotation.y = time * (i - 1) * 0.8;
      f.material.uniforms.time.value = time;
      f.material.uniforms.power.value = 0.55 + i * 0.2;
    });
    this.licks.forEach((f, i) => {
      // One or two of them burn at any time.
      const size = Math.max(0, Math.sin(time * 0.8 + i * 1.9)) * awake * (a.state === 'dormant' ? 0 : 1) + charge * 1.6;
      f.visible = size > 0.03;
      f.scale.set(0.6 + size * 0.5, size, 0.6 + size * 0.5);
      f.material.uniforms.time.value = time * 0.6 + i;
      f.material.uniforms.power.value = 0.75;
    });
    this.embers.update((o, i) => {
      const t = (pick(i, 1) + time * (0.12 + pick(i, 2) * 0.16) * (1 + (high > 0.3 ? 1.5 : 0))) % 1, r = 0.25 + pick(i, 3) * 1.1 + t * 0.25;
      o.position.set(Math.cos(i * 2.4 + t * 2) * r, t * (1.9 + high * 4), Math.sin(i * 2.4 + t * 2) * r);
      o.rotation.set(t * 9, i, 0);
      o.scale.setScalar((0.012 + pick(i, 4) * 0.014) * (1 - t) * Math.min(1, t * 8) * (a.state === 'dormant' ? awake : 1) * (1 + high));
    });
    const flicker = 0.8 + 0.12 * Math.sin(time * 23) + 0.08 * Math.sin(time * 41 + 2);
    this.glow = [0xff7a2a, (hot * 3 + charge * 10 + high * 75) * flicker];
    this.lens = { height: 0.9 + high * 1.6, radius: 1.8 + high * 1.5, swirl: 0, pinch: 0, shimmer: hot * 0.45 };
  }
}

/** Dust, stones and leaves that fall upwards. */
class SpringView extends AnomalyView {
  private readonly stones = new Swarm(PEBBLE, grit, 24);
  private readonly leaves = new Swarm(LEAF, leaf, 18);
  private readonly threads = new Swarm(new THREE.BoxGeometry(0.012, 1, 0.012), new THREE.MeshLambertMaterial({ color: 0xb8ad94, transparent: true, opacity: 0.4, depthWrite: false }), 26);
  private readonly ground = flat(1.7, soil(ripples));
  private readonly rings: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[];
  private readonly air: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  /** 1 when everything has just been thrown up. */
  private thrown = 0;

  constructor() {
    super();
    this.rings = Array.from({ length: 4 }, (_, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 5, 40), new THREE.MeshLambertMaterial({ color: 0xa89c80, transparent: true, depthWrite: false }));
      m.rotation.x = Math.PI / 2;
      m.renderOrder = 2 + i;
      return m;
    });
    const map = threads.clone();
    map.rotation = Math.PI / 2;
    map.repeat.set(1, 2);
    this.air = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 5, 24, 1, true), new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.air.position.y = 2.5;
    this.root.add(this.ground, ...this.rings, this.air, this.stones.mesh, this.leaves.mesh, this.threads.mesh);
  }

  protected move(_a: Anomaly, dt: number, time: number): void {
    const { awake, burst } = this;
    this.thrown = burst === 1 ? 1 : Math.max(0, this.thrown - dt * 0.9);
    // The ground breathes: it sinks slowly and jerks up again.
    const breath = (time * 0.55) % 1, kick = Math.exp(-breath * 7);
    const flung = Math.sin(this.thrown * Math.PI) * 4;
    const float = (o: THREE.Object3D, i: number, k: number, size: number, high: number) => {
      const r = 0.2 + pick(i, k) * 1.2 + burst * 0.4, angle = i * 2.4 + k + time * 0.07;
      o.position.set(Math.cos(angle) * r, 0.08 + awake * (pick(i, k + 1) * high + kick * 0.3 * (1.3 - r / 1.6) + Math.sin(time * 1.1 + i * 1.3) * 0.07) + flung * (0.4 + pick(i, k + 2)), Math.sin(angle) * r);
      o.rotation.set(i + time * 0.5 * awake + flung * 2, i * 2 + time * 0.3 * awake, i);
      o.scale.setScalar(size * (0.5 + pick(i, k + 3)));
    };
    this.stones.update((o, i) => float(o, i, 1, 0.075, 0.9));
    this.leaves.update((o, i) => float(o, i, 11, 0.17, 1.7));
    this.threads.update((o, i) => {
      const t = (pick(i, 21) + time * (0.35 + pick(i, 22) * 0.5) * (1 + burst * 3)) % 1, r = 0.15 + pick(i, 23) * 0.95, long = 0.35 + pick(i, 24) * 0.7;
      o.position.set(Math.cos(i * 2.4) * r, 0.2 + t * t * 3.6, Math.sin(i * 2.4) * r);
      o.scale.set(1, long * Math.min(1, t * 4) * Math.min(1, (1 - t) * 3) * awake + 0.001, 1);
    });
    this.rings.forEach((m, i) => {
      // Three rings of dust run outwards one after the other. The last one is the wave when it goes off.
      const wave = i === 3, k = wave ? 1 - this.thrown : (breath + i / 3) % 1;
      m.scale.setScalar(wave ? 0.4 + k * 9 : 0.3 + k * 1.5);
      m.position.y = 0.07 + (wave ? 0.1 : 0.05 * (1 - k));
      m.material.opacity = wave ? this.thrown * 0.8 : (1 - k) * 0.5 * awake;
      m.visible = m.material.opacity > 0.01;
    });
    this.air.material.map!.offset.set(-time * 0.9, 0);
    this.air.material.opacity = 0.1 * awake + burst * 0.5;
    this.air.scale.y = 0.55 + 0.05 * Math.sin(time * 2) + this.thrown * 0.5;
    this.air.position.y = 2.5 * this.air.scale.y;
    this.lens = { height: 0.7 + this.thrown * 2, radius: 1.5 + this.thrown, swirl: 0, pinch: -awake * (0.2 + kick * 0.2) - burst * 0.8, shimmer: 0.15 * awake };
  }
}

const VIEWS: Record<AnomalyKind, new () => AnomalyView> = { crush: CrushView, shock: ShockView, flame: FlameView, spring: SpringView };

/** Creatures and anomalies farther away than this many metres are not worth drawing; bent air is not even at this distance. */
const BENT = 40;
/** So many places can bend the picture at once. */
export const LENSES = 3;
export interface Bend { at: THREE.Vector3; lens: Lens; strength: number }

/** All the anomalies of a level, the light of the nearest ones, and how they bend the picture. */
export class AnomalyField {
  private readonly views: AnomalyView[];
  /** How well each of them can be seen, 0 to 1. */
  private readonly seen: number[];
  private readonly light = new THREE.PointLight(0xffffff, 0, 16, 1.6);
  readonly bends: Bend[] = [];

  constructor(scene: THREE.Scene, list: readonly Anomaly[]) {
    this.views = list.map((a) => {
      const v = new VIEWS[a.kind]();
      v.root.position.set(a.x, a.y, a.z);
      scene.add(v.root);
      return v;
    });
    this.seen = list.map(() => 0);
    // Where nothing glows there is no light to pay for.
    if (list.some((a) => a.kind === 'shock' || a.kind === 'flame')) scene.add(this.light);
  }

  update(w: World, dt: number, time: number, eye: THREE.Vector3, visible: (a: Anomaly) => boolean): void {
    let bright = 0;
    this.light.intensity = 0;
    this.bends.length = 0;
    this.views.forEach((v, i) => {
      const a = w.anomalies[i], shown = visible(a);
      v.root.visible = shown;
      if (!shown) { this.seen[i] = 0; return; }
      const from = eye.clone().sub(v.root.position), d = from.length();
      v.update(a, dt, time, from);
      const [color, strength] = v.glow, share = strength / Math.max(4, d);
      if (d < 60 && share > bright) {
        bright = share;
        this.light.color.set(color);
        this.light.intensity = strength;
        this.light.position.set(a.x, a.y + (a.state === 'burning' ? 2 : 0.8), a.z);
      }
      if (!v.lens || d > BENT) return;
      const clear = w.terrain.canSee(eye.x, eye.y, eye.z, a.x, a.y + v.lens.height, a.z);
      this.seen[i] += ((clear ? 1 : 0) - this.seen[i]) * Math.min(1, dt * 10);
      if (this.seen[i] > 0.02) this.bends.push({ at: new THREE.Vector3(a.x, a.y + v.lens.height, a.z), lens: v.lens, strength: this.seen[i] * Math.min(1, (BENT - d) / 12) });
    });
    this.bends.sort((a, b) => a.at.distanceToSquared(eye) - b.at.distanceToSquared(eye)).splice(LENSES);
  }
}
