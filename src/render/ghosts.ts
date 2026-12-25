/** The people of light, as they are seen: brightest at the edges, without feet, and hovering over a faint shine on the floor. */
import * as THREE from 'three';
import { rigOf } from './creatures';
import { NOISE, type Model, type Rig } from './sculpt';

/** Metres between the floor and where somebody with feet would stand. */
const HOVER = 0.2;
/** Beyond this many metres the rough shape will do. */
const FINE = 11;

/** `core` shines from within, `edge` around the outline and where they fade away. */
export interface Tone { core: number; edge: number }
export const SHIFT: Tone = { core: 0xffe9c0, edge: 0x9fd4ff };
export const FRIEND: Tone = { core: 0xffe6b8, edge: 0xffd9a0 };
export const PAST: Tone = { core: 0x8fb4da, edge: 0xa8ccf4 };

/** Below the hips everything drifts, and is left behind by whoever moves. Both passes have to bend it in the same way. */
const VERTEX = `#include <common>
#include <skinning_pars_vertex>
attribute vec3 color; attribute vec4 coat; uniform float time, phase; uniform vec3 drag;
invariant gl_Position; varying vec3 n, e, wn, rest; varying float shine, lamp;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 p = modelMatrix * vec4(transformed, 1.0);
  float low = smoothstep(1.05, 0.1, position.y), t = time * 1.1 + phase;
  p.xz += vec2(sin(t + position.y * 6.0), cos(t * 0.8 + position.y * 5.0)) * 0.075 * low * low;
  p.xyz -= drag * low * (0.35 + 0.65 * low);
  vec4 m = viewMatrix * p;
  rest = position; shine = 0.3 + 0.7 * pow(color.g, 0.5); lamp = coat.w; wn = normalize(mat3(modelMatrix) * objectNormal); n = normalize(mat3(viewMatrix) * wn); e = normalize(-m.xyz);
  gl_Position = projectionMatrix * m;
}`;
/** How much of them is there at a place. Holes open towards the end, and drift down with the smoke. */
const HERE = `${NOISE}
uniform float time, phase; varying vec3 rest;
float here() { vec3 q = vec3(rest.x * 8.0, rest.y * 4.5 + time * 0.55, rest.z * 8.0 + phase);
  return smoothstep(0.0, 0.46, soft3(q) * 0.7 + soft3(q * 2.3) * 0.3 + 0.32 - 1.12 * smoothstep(0.85, 0.02, rest.y)); }`;

/** Drawn first and not seen, so that no arm shines through a body. */
const hidden = (uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
  transparent: true, colorWrite: false, uniforms, vertexShader: VERTEX, fragmentShader: `${HERE} void main() { if (here() < 0.3) discard; gl_FragColor = vec4(0.0); }`,
});
const seen = (uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
  // Mostly light that is added, but it dims what is behind it too, so that they can be made out by day.
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms, vertexShader: VERTEX,
  fragmentShader: `${HERE} varying vec3 n, e, wn; varying float shine, lamp; uniform float power; uniform vec3 core, edge, fire;
    void main() { float k = here(); if (k < 0.004) discard;
      vec3 N = normalize(n); float side = 1.0 - abs(dot(N, normalize(e))), rim = mix(side * side * (0.45 + 0.9 * side), 1.1 * side * side * side * side, smoothstep(1.5, 1.58, rest.y)), up = 0.7 + 0.3 * normalize(wn).y;
      // Veils of light climb through the body, and the outline fades from warm to cold on the way down.
      float low = smoothstep(1.2, 0.3, rest.y), veil = soft3(vec3(rest.x * 5.0 + sin(rest.y * 5.0 + phase) * 0.6, rest.y * 2.6 - time * 0.32, rest.z * 5.0 + phase));
      vec3 c = mix(core, edge, low * 0.85) * shine * shine * up * (0.08 + 0.6 * veil * veil + 0.1 * (1.0 - low)) * 1.35 + mix(core, edge, 0.35 + 0.65 * low) * rim * 1.25 + core * lamp * 1.6;
      c += vec3(1.0, 0.42, 0.14) * max(0.0, dot(normalize(wn), fire)) * 0.45;
      gl_FragColor = vec4(c * k * power * 0.6, min(0.4, power * 0.34) * k); }`,
});

/** The air around them in one mesh: a shine on the floor, a glow behind the body, and sparks that rise from where they end. */
let air: THREE.BufferGeometry | null = null;
const SPARKS = 13;
function airShape(): THREE.BufferGeometry {
  if (air) return air;
  const corner: number[] = [], seed: number[] = [], index: number[] = [];
  for (let i = 0; i < SPARKS + 2; i++) {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(x, y, 0); seed.push(i, (i * 0.618) % 1, (i * 0.381 + 0.2) % 1); }
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  }
  air = new THREE.BufferGeometry();
  air.setAttribute('position', new THREE.Float32BufferAttribute(corner, 3));
  air.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 3));
  air.setIndex(index);
  air.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.8);
  return air;
}
const airy = (uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms,
  vertexShader: `attribute vec3 seed; uniform float time, phase, pool; uniform vec3 drag; varying vec2 at; varying float much;
    void main() { at = position.xy; vec4 m;
      if (seed.x < 0.5) { much = 0.17 * pool; m = viewMatrix * modelMatrix * vec4(position.x * 0.62, 0.035, position.y * 0.62, 1.0); }
      else if (seed.x < 1.5) { much = 0.085; m = viewMatrix * modelMatrix * vec4(0.0, 1.12, 0.0, 1.0); m.xy += position.xy * vec2(0.85, 1.15); m.z -= 0.25; }
      else { float t = fract(seed.y + time * (0.07 + 0.06 * seed.z)), a = seed.z * 40.0 + time * 0.5 + phase, r = 0.1 + 0.26 * seed.y + 0.1 * t; much = 0.9 * smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.45, t);
        vec4 p = modelMatrix * vec4(cos(a) * r, 0.16 + t * 1.25, sin(a) * r + 0.06, 1.0); p.xyz -= drag * (1.2 - t);
        m = viewMatrix * p; m.xy += position.xy * (0.009 + 0.011 * seed.y); }
      gl_Position = projectionMatrix * m; }`,
  fragmentShader: `uniform float power; uniform vec3 edge, core; varying vec2 at; varying float much;
    void main() { float d = max(0.0, 1.0 - length(at)); gl_FragColor = vec4(mix(edge, core, 0.4) * d * d * much * power, 1.0); }`,
});

/** One of them. Whoever moves `root` keeps it on the floor: the hovering is done here. */
export class Phantom {
  readonly root = new THREE.Group();
  readonly uniforms;
  private readonly body = new THREE.Group();
  private readonly rig: Rig;
  private readonly veil: THREE.SkinnedMesh;
  private readonly was = new THREE.Vector3(NaN);
  private readonly speed = new THREE.Vector3();
  private clock = 0;

  constructor(make: (rough: boolean) => Model, tone: Tone, private readonly phase = 0) {
    const u = this.uniforms = {
      power: { value: 0 }, time: { value: 0 }, phase: { value: phase }, drag: { value: new THREE.Vector3() }, pool: { value: 1 },
      core: { value: new THREE.Color(tone.core) }, edge: { value: new THREE.Color(tone.edge) }, fire: { value: new THREE.Vector3() },
    };
    this.rig = rigOf(make, seen(u));
    const { mesh } = this.rig, haze = new THREE.Mesh(airShape(), airy(u));
    this.veil = new THREE.SkinnedMesh(mesh.geometry, hidden(u));
    this.veil.bind(mesh.skeleton, mesh.bindMatrix);
    this.veil.boundingSphere = mesh.boundingSphere;
    haze.renderOrder = 5;
    this.veil.renderOrder = 6;
    mesh.renderOrder = 7;
    mesh.castShadow = mesh.receiveShadow = false;
    this.body.add(this.veil, mesh);
    this.root.add(haze, this.body);
    this.arm(-0.9);
  }

  /** The right arm: how far it is lifted, 0 for straight ahead and -1.25 for hanging, and how far it turns to the left. */
  arm(lift: number, turn = 0): void {
    const k = Math.max(0, Math.min(1, (lift + 0.9) / 0.9)), upper = this.rig.bone('armR');
    // A pram has none.
    if (!upper) return;
    upper.rotation.order = 'YXZ';
    upper.rotation.set(lift + 0.9 + 0.26 * k, turn, 0);
    this.rig.turn('foreR', -0.85 * k);
  }

  /** Turns the head, to the left and up. */
  look(turn: number, up = 0): void { this.rig.bone('head').rotation.set(up, turn, 0, 'YXZ'); }

  /** How brightly they shine, which also moves them. `eye` is where they are seen from. */
  power(k: number, time: number, eye?: { x: number; z: number }): void {
    const { root, body, uniforms: u, was, speed } = this, dt = Math.min(0.1, Math.max(0, time - this.clock));
    this.clock = time;
    root.visible = k > 0.01;
    if (!root.visible) { was.setScalar(NaN); speed.setScalar(0); return; }
    // Whoever is put somewhere else has not flown there.
    const jump = !(was.distanceTo(root.position) < 1.5);
    if (dt > 0) speed.lerp(jump ? new THREE.Vector3() : root.position.clone().sub(was).divideScalar(dt).clampLength(0, 5), Math.min(1, dt * 4));
    was.copy(root.position);
    u.power.value = k;
    u.time.value = time % 1000;
    u.drag.value.copy(speed).multiplyScalar(0.2).clampLength(0, 0.55);
    body.position.y = HOVER + 0.045 * Math.sin(time * 1.25 + this.phase);
    // They lean into the way they go.
    const ahead = -speed.x * Math.sin(root.rotation.y) - speed.z * Math.cos(root.rotation.y);
    body.rotation.set(-0.055 * Math.max(-3, Math.min(5, ahead)), 0, 0.018 * Math.sin(time * 0.8 + this.phase * 2));
    if (eye) { this.rig.far(Math.hypot(eye.x - root.position.x, eye.z - root.position.z) > FINE); this.rig.mesh.castShadow = false; this.veil.geometry = this.rig.mesh.geometry; }
  }
}
