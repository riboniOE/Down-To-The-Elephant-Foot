/** What shows through on the road bridge: the people who watched, the plant with its open reactor, and the ash that fell like snow. */
import * as THREE from 'three';
import type { Level } from '../level/city';
import { along } from '../level/shapes';
import { seeded } from '../random';
import type { World } from '../sim/world';
import { shaft } from './plant';
import { HORIZON, box, freeze, rod, v } from './scenery';
import { grain } from './textures';

/** Light in the shape of somebody. It is brightest at the edges, and the feet are hardly there. */
const spirit = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { power: { value: 0 }, time: { value: 0 }, foot: { value: 0 }, fire: { value: new THREE.Vector3() } },
  vertexShader: `uniform float time; uniform float foot; varying vec3 n; varying vec3 e; varying vec3 w; varying vec3 wn; void main() { vec4 p = modelMatrix * vec4(position, 1.0);
    p.x += sin(p.y * 9.0 + time * 2.2) * 0.012; w = p.xyz; wn = normalize(mat3(modelMatrix) * normal);
    vec4 m = viewMatrix * p; n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
  fragmentShader: `varying vec3 n; varying vec3 e; varying vec3 w; varying vec3 wn; uniform float power; uniform float time; uniform float foot; uniform vec3 fire;
    void main() { float up = w.y - foot, rim = 0.09 + 0.75 * pow(1.0 - abs(dot(normalize(n), normalize(e))), 1.9);
    float wave = 0.8 + 0.2 * sin(w.y * 34.0 - time * 3.0) * sin(w.y * 7.0 + time * 1.3), warm = max(0.0, dot(normalize(wn), fire));
    vec3 c = vec3(0.62, 0.78, 0.95) * rim + vec3(1.0, 0.45, 0.16) * warm * 0.4;
    gl_FragColor = vec4(c * wave * power * smoothstep(-0.05, 0.75, up), 1.0); }`,
});
/** Drawn first and not seen, so that no arm shines through a body. */
const solid = () => new THREE.ShaderMaterial({ colorWrite: false, uniforms: {}, vertexShader: spirit().vertexShader, fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }' });

type Kind = 'man' | 'woman' | 'child' | 'carried' | 'pram';
/** Metres along the bridge, metres to the right of the middle of the road, and what they do. */
const PEOPLE: { s: number; side: number; kind: Kind; points?: boolean; plays?: boolean }[] = [
  { s: 13, side: 5, kind: 'man' }, { s: 14.2, side: 5.1, kind: 'woman' }, { s: 23, side: 5, kind: 'woman' }, { s: 23.8, side: 5.1, kind: 'child' },
  { s: 33, side: 5, kind: 'man', points: true }, { s: 34.1, side: 5.1, kind: 'woman' }, { s: 35, side: 4.7, kind: 'child' }, { s: 39, side: 3.2, kind: 'child', plays: true }, { s: 41.5, side: 1.6, kind: 'child', plays: true },
  { s: 47, side: 5, kind: 'carried' }, { s: 48.1, side: 5, kind: 'woman' }, { s: 55, side: 4.6, kind: 'woman' }, { s: 55.9, side: 4.4, kind: 'pram' }, { s: 57, side: 5.1, kind: 'man' },
  { s: 66, side: 5, kind: 'man' }, { s: 66.9, side: 5.1, kind: 'man', points: true }, { s: 73, side: 2.4, kind: 'child', plays: true }, { s: 77, side: 5, kind: 'woman' }, { s: 78, side: 5, kind: 'child' }, { s: 88, side: 5, kind: 'man' },
];

/** Somebody who stands and looks towards minus z. */
function body(kind: Kind, points: boolean, m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const ball = (r: number, x: number, y: number, z: number, high = 1.15) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14).scale(1, high, 1), m); o.position.set(x, y, z); g.add(o); };
  if (kind === 'pram') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 10, 0, Math.PI, 0, Math.PI).rotateX(-Math.PI / 2), m);
    hood.position.set(0, 0.78, 0.16);
    g.add(hood);
    box(g, m, [0.46, 0.26, 0.86], [0, 0.66, 0]);
    for (const x of [-0.25, 0.25]) for (const z of [-0.3, 0.3]) { const o = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 6, 20).rotateY(Math.PI / 2), m); o.position.set(x, 0.18, z); g.add(o); }
    rod(g, m, v(-0.2, 0.75, 0.4), v(-0.2, 1.02, 0.72), 0.014); rod(g, m, v(0.2, 0.75, 0.4), v(0.2, 1.02, 0.72), 0.014); rod(g, m, v(-0.2, 1.02, 0.72), v(0.2, 1.02, 0.72), 0.018);
    return g;
  }
  // A child is all head and coat; it is only made smaller, with a bigger head.
  const small = kind === 'child', skirt = kind === 'woman';
  for (const k of [-1, 1]) { rod(g, m, v(k * 0.1, 0.06, 0), v(k * 0.09, 0.9, 0), 0.055, 0.085, 12); ball(0.075, k * 0.1, 0.06, -0.06, 0.7); }
  if (skirt || small) rod(g, m, v(0, small ? 0.62 : 0.46, 0), v(0, 1.05, 0), small ? 0.25 : 0.27, 0.15, 18);
  rod(g, m, v(0, 0.86, 0), v(0, 1.16, 0), 0.165, 0.15, 16);
  rod(g, m, v(0, 1.16, 0), v(0, 1.42, 0), 0.15, skirt ? 0.17 : 0.2, 16);
  rod(g, m, v(0, 1.42, 0), v(0, 1.54, 0), skirt ? 0.17 : 0.2, 0.055, 16);
  ball(small ? 0.14 : 0.1, 0, small ? 1.68 : 1.66, 0, 1.2);
  if (skirt) ball(0.108, 0, 1.68, 0.04, 1.2);
  if (kind === 'man') { rod(g, m, v(0, 1.71, 0), v(0, 1.78, 0), 0.112, 0.1, 16); rod(g, m, v(0, 1.71, -0.03), v(0, 1.722, -0.03), 0.125, 0.125, 16); }
  for (const k of [-1, 1]) {
    const shoulder = v(k * (skirt ? 0.19 : 0.22), 1.42, 0), lifted = points && k > 0, holds = kind === 'carried';
    const elbow = lifted ? v(0.24, 1.44, -0.3) : v(k * 0.27, holds ? 1.5 : 1.15, holds ? -0.18 : 0.02), hand = lifted ? v(0.2, 1.53, -0.6) : holds ? v(k * 0.13, 1.42, -0.2) : v(k * (skirt ? 0.08 : 0.25), skirt ? 1.12 : 0.92, skirt ? -0.2 : -0.08);
    rod(g, m, elbow, shoulder, 0.046, 0.058, 10);
    rod(g, m, hand, elbow, 0.036, 0.046, 10);
    ball(0.042, hand.x, hand.y, hand.z);
    ball(0.046, elbow.x, elbow.y, elbow.z, 1);
    ball(0.06, shoulder.x, shoulder.y - 0.01, 0, 1);
  }
  if (kind === 'carried') {
    // Up on the shoulders one sees more.
    rod(g, m, v(0, 1.62, 0.1), v(0, 2.02, 0.08), 0.14, 0.11, 14);
    ball(0.13, 0, 2.18, 0.06);
    for (const k of [-1, 1]) { rod(g, m, v(k * 0.1, 1.66, 0.06), v(k * 0.13, 1.4, -0.17), 0.055, 0.045, 10); rod(g, m, v(k * 0.12, 1.96, 0.06), v(k * 0.1, 1.82, -0.1), 0.035, 0.03, 8); }
  }
  if (small) g.scale.setScalar(0.66);
  return g;
}

/** The plant on that night, in metres, seen from the town: x to the east, z to the south, and the reactor in the middle. */
function burning(): { root: THREE.Group; beams: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]; embers: THREE.MeshBasicMaterial } {
  const root = new THREE.Group(), g = new THREE.Group(), rnd = seeded(1986), far = (hex: number) => new THREE.MeshBasicMaterial({ color: hex, fog: false });
  const wall = far(0x191718), lit = far(0x4a2412), pale = far(0x37251c), red = far(0x3a100a), window = far(0xc99348), hot = far(0xff7a24), white = far(0xffd9a0);
  const b = (m: THREE.Material, s: [number, number, number], p: [number, number, number], turn?: [number, number, number]) => box(g, m, s, p, turn);
  b(wall, [900, 80, 300], [300, -41, 60]);
  // The turbine hall and the three other blocks, where the lamps went on burning.
  b(wall, [625, 34, 67], [362, 17, 128]);
  for (const x of [130, 230, 420, 585]) { b(wall, [76, 62, 52], [x, 31, 66]); b(pale, [30, 74, 34], [x, 37, 60]); }
  for (let i = 0; i < 70; i++) if (rnd() < 0.65) b(window, [3.4, 2.6, 0.6], [60 + (i % 35) * 17, i < 35 ? 12 : 24, 94]), b(window, [0.6, 2.6, 3.4], [49, 8 + (i % 4) * 8, 96 + (i % 9) * 7]);
  // What is left of reactor four: walls that broke off at every height around a shaft full of light.
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2, high = 24 + rnd() * 26 + (Math.cos(a) > 0.3 ? 14 : 0) + (Math.sin(a) > 0.5 ? 8 : 0);
    b(i % 3 ? wall : lit, [7, high, 7], [10 + Math.cos(a) * 36, high / 2, Math.sin(a) * 34], [0, -a, 0]);
    if (i % 2) b(wall, [1.2, 10 + rnd() * 10, 1.2], [10 + Math.cos(a) * 35, high + 3, Math.sin(a) * 33], [rnd() - 0.5, 0, rnd() - 0.5]);
    b(lit, [5, high * 0.8, 1], [10 + Math.cos(a) * 31, high * 0.55, Math.sin(a) * 29], [0, -a + Math.PI / 2, 0]);
  }
  for (let i = 0; i < 9; i++) b(i % 2 ? pale : red, [11, 10, 11], [62, 66 + i * 10, 20]);
  for (const x of [54, 70]) b(wall, [1.4, 76, 1.4], [x, 98, 20]);
  b(white, [44, 8, 40], [10, 27, 0]);
  for (let i = 0; i < 60; i++) {
    const a = rnd() * 6.28, r = 20 + rnd() * rnd() * 90, s = 1.5 + rnd() * 4;
    b(i % 4 ? hot : white, [s, s, s], [10 + Math.cos(a) * r, Math.max(2, 44 - r * 0.42 + rnd() * 6), Math.sin(a) * r]);
  }
  root.add(freeze(g));
  const column = shaft(0x86c4ff, 13, 26, 620), glowing = shaft(0xff7a2c, 40, 70, 130), smoke = shaft(0x7a3a1c, 26, 120, 420);
  for (const [m, y] of [[column, 24], [glowing, 18], [smoke, 40]] as const) { m.position.x = 10; m.position.y += y; m.frustumCulled = false; }
  smoke.rotation.z = 0.3;
  smoke.position.x = -50;
  root.add(column, glowing, smoke);
  return { root, beams: [column, glowing, smoke], embers: hot };
}

const FLAKES = 5600, SPAN = 30, HIGH = 15;

export class SlipView {
  readonly root = new THREE.Group();
  /** 0 today, 1 on that night. */
  shown = 0;
  /** How badly it tears at the picture. */
  noise = 0;
  /** From where the light of the fire comes. It is always there, so that no material has to change for it. */
  private readonly fire = new THREE.DirectionalLight(0xff8a4a, 0);
  private readonly plant = burning();
  private readonly people: { root: THREE.Group; x: number; y: number; z: number; yaw: number; phase: number; plays: boolean; m: THREE.ShaderMaterial }[] = [];
  private readonly flakes: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly cover: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly reactor: [number, number];

  constructor(level: Level, floor: (x: number, z: number) => number) {
    const { line, from, to } = level.source.slip!, rnd = seeded(26);
    this.reactor = level.source.reactor;
    for (const { s, side, kind, points = false, plays = false } of PEOPLE) {
      const [x, z] = along(line, from + s, -side), m = spirit(), hide = solid(), root = new THREE.Group();
      hide.uniforms = m.uniforms;
      for (const [material, order] of [[hide, 6], [m, 7]] as const) { const one = freeze(new THREE.Group().add(body(kind, points, material))); one.traverse((o) => { o.renderOrder = order; o.castShadow = o.receiveShadow = false; }); root.add(one); }
      root.position.set(x, floor(x, z), z);
      const yaw = Math.atan2(-(this.reactor[0] - x), -(this.reactor[1] - z)) + (rnd() - 0.5) * 0.35;
      m.uniforms.foot.value = root.position.y;
      m.uniforms.fire.value.set(this.reactor[0] - x, 300, this.reactor[1] - z).normalize();
      this.people.push({ root, x, y: root.position.y, z, yaw, phase: rnd() * 9, plays, m });
      this.root.add(root);
    }
    const seeds = new Float32Array(FLAKES * 4).map(() => rnd()), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
    // Every flake falls, and comes back at the other side of a box around the viewer.
    this.flakes = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, power: { value: 0 }, map: { value: grain() }, size: { value: 900 } },
      vertexShader: `attribute vec4 seed; uniform float time; uniform float size; varying float near; varying float warm;
        void main() { vec3 span = vec3(${SPAN}.0, ${HIGH}.0, ${SPAN}.0);
        vec3 p = seed.xyz * span + vec3(sin(time * 0.7 + seed.w * 40.0) * 0.7, -time * (0.75 + seed.w * 0.6), cos(time * 0.6 + seed.w * 60.0) * 0.7 + time * 0.25);
        p = mod(p - cameraPosition + span * 0.5, span) - span * 0.5;
        vec4 m = viewMatrix * vec4(p + cameraPosition, 1.0); float d = max(0.3, -m.z);
        near = smoothstep(0.5, 1.6, d) * smoothstep(15.0, 9.0, length(p.xz)); warm = seed.w;
        gl_PointSize = min(size * 0.05, size * (0.036 + 0.06 * seed.w * seed.w) / d); gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform sampler2D map; uniform float power; varying float near; varying float warm;
        void main() { float a = texture2D(map, gl_PointCoord).a * near * power; gl_FragColor = vec4(mix(vec3(0.62, 0.62, 0.64), vec3(0.86, 0.68, 0.54), warm), a); }`,
    }));
    this.flakes.frustumCulled = false;
    this.flakes.renderOrder = 5;

    // It lies on the road, thickest along the railings.
    const points: number[] = [], shade: number[] = [], index: number[] = [], ACROSS = 24, STEPS = Math.ceil((to - from) / 1.2);
    for (let i = 0; i <= STEPS; i++) for (let j = 0; j <= ACROSS; j++) {
      const side = (j / ACROSS - 0.5) * 11.6, [x, z] = along(line, from + (i / STEPS) * (to - from), side), edge = Math.min(1, Math.min(i, STEPS - i) / 6);
      points.push(x, floor(x, z) + 0.07, z);
      shade.push(1, 1, 1, edge * (0.42 + 0.5 * Math.abs(side / 5.8) ** 2) * (0.65 + rnd() * 0.35));
      if (i < STEPS && j < ACROSS) { const a = i * (ACROSS + 1) + j, c = a + ACROSS + 1; index.push(a, a + 1, c, a + 1, c + 1, c); }
    }
    const land = new THREE.BufferGeometry();
    land.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    land.setAttribute('color', new THREE.Float32BufferAttribute(shade, 4));
    land.setIndex(index);
    land.computeVertexNormals();
    this.cover = new THREE.Mesh(land, new THREE.MeshLambertMaterial({ color: 0xc4c1be, emissive: 0x3c3836, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.cover.receiveShadow = false;
    this.fire.target.position.set(0, 0, 0);
    this.root.add(this.flakes, this.cover, this.plant.root, this.fire, this.fire.target);
  }

  /** Where the nearest of them stands. */
  near(w: { x: number; z: number }): { x: number; z: number } {
    const far = (p: { x: number; z: number }) => Math.hypot(p.x - w.x, p.z - w.z);
    return this.people.reduce((a, b) => (far(b) < far(a) ? b : a));
  }

  update(w: World, dt: number, time: number, camera: THREE.Vector3, height: number, calm: boolean): void {
    const past = w.slip?.past ? 1 : 0, was = this.shown;
    this.shown += (past - was) * Math.min(1, dt * (calm ? 1.8 : 13));
    if (Math.abs(past - this.shown) < 0.004) this.shown = past;
    this.noise = Math.max(0, this.noise - dt * 2.4, w.slip ? 0.12 : 0, Math.min(0.85, Math.abs(this.shown - was) * 5));
    const k = this.shown, open = k > 0.5;
    this.plant.root.visible = open;
    for (const o of [this.flakes, this.cover]) o.visible = k > 0.01;
    for (const p of this.people) p.root.visible = k > 0.01;
    this.fire.intensity = 2.1 * k * (0.86 + 0.14 * Math.sin(time * 7.3) * Math.sin(time * 3.1));
    if (k <= 0.01) return;

    const [rx, rz] = this.reactor, dx = rx - camera.x, dz = rz - camera.z, far = Math.hypot(dx, dz), at = HORIZON / far;
    this.fire.position.set(dx / far, 0.16, dz / far).multiplyScalar(100).add(this.fire.target.position);
    // Larger than it can have been from here. That night has grown in everybody's memory.
    this.plant.root.position.set(camera.x + dx * at, camera.y - (camera.y + 2) * at, camera.z + dz * at);
    this.plant.root.scale.setScalar(at * 2.1);
    const flicker = 0.88 + 0.12 * Math.sin(time * 6.1) * Math.sin(time * 2.3);
    this.plant.beams.forEach((m, i) => { m.material.uniforms.time.value = time % 1000; m.material.uniforms.power.value = [0.75, 1.5 * flicker, 0.55][i]; });
    this.plant.embers.color.setHex(0xff7a24).multiplyScalar(0.9 + 0.5 * flicker);
    const u = this.flakes.material.uniforms;
    u.time.value = time % 1000; u.power.value = k * 0.9; u.size.value = height;
    this.cover.material.opacity = k * 0.95;
    for (const p of this.people) {
      const { root, phase } = p, hop = p.plays ? Math.abs(Math.sin(time * 2.6 + phase)) : 0;
      root.position.set(p.x + (p.plays ? Math.cos(time * 0.9 + phase) * 0.7 : 0), p.y + hop * 0.16, p.z + (p.plays ? Math.sin(time * 0.9 + phase) * 0.7 : 0));
      root.rotation.set(Math.sin(time * 0.7 + phase) * 0.012, p.plays ? time * 1.1 + phase : p.yaw + Math.sin(time * 0.4 + phase) * 0.06, 0);
      // Nobody can come close to them.
      const d = Math.hypot(root.position.x - camera.x, root.position.z - camera.z);
      p.m.uniforms.power.value = k * 1.5 * Math.min(1, Math.max(0, (d - 0.9) / 1.8));
      p.m.uniforms.time.value = time % 1000;
    }
  }
}
