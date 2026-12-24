/** The siren run: the lamps that come on through the town, the cloud behind the player, and the gate in front. */
import * as THREE from 'three';
import type { Level } from '../level/city';
import { COUNT, WAKE, cloudAt } from '../sim/escape';
import type { World } from '../sim/world';
import { MAT, box, freeze, glow } from './scenery';
import { grain } from './textures';

/** The light goes from lamp to lamp at this speed, in metres per second, and the first one comes on after so many seconds. */
const SPREAD = 62, FIRST = 1.2;
/** Where the lamp hangs on its post. */
const ARM = 1.9, HIGH = 7.15;
/** Curtains of the cloud, and metres between them. */
const LAYERS = 6, APART = 10;

const LAMP_VERTEX = `attribute float when; uniform float clock; uniform float front; uniform vec4 way; uniform float size; varying float on;
void main() {
  float s = dot(position.xz - way.xy, way.zw);
  float age = clock - when;
  // A tube that has not burnt for forty years flickers before it holds.
  float start = step(0.0, age) * (age > 0.7 ? 1.0 : step(0.45, fract(age * 7.0 + when)));
  float gone = smoothstep(front + 6.0, front - 16.0, s);
  on = start * mix(1.0, 0.16, gone);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(size / max(1.0, -p.z), 3.0, size / 9.0) * step(0.001, on);
  gl_Position = projectionMatrix * p;
}`;
const LAMP_FRAGMENT = `varying float on; void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float k = pow(max(0.0, 1.0 - d), 2.6) + smoothstep(0.22, 0.05, d) * 1.6;
  gl_FragColor = vec4(vec3(1.0, 0.78, 0.42) * k * on, 1.0);
}`;
const POOL_FRAGMENT = `varying float on; varying vec2 at; void main() {
  float k = max(0.0, 1.0 - length(at));
  gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * k * k * 0.4 * on, 1.0);
}`;
export const CLOUD_VERTEX = `varying vec2 at; varying vec3 where; void main() { at = uv; where = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(where, 1.0); }`;
export const CLOUD_FRAGMENT = `varying vec2 at; varying vec3 where; uniform float time; uniform float layer; uniform float strength;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vec2(at.x * 26.0 + layer * 7.3, at.y * 5.0 - time * (0.12 + layer * 0.02));
  p += vec2(noise(p * 0.7 + time * 0.2), noise(p * 0.7 + 9.0 - time * 0.16)) * 1.3;
  float n = noise(p) * 0.55 + noise(p * 2.3 + 4.0) * 0.3 + noise(p * 5.1 - 3.0) * 0.15;
  float top = smoothstep(1.0, 0.25, at.y + (0.5 - n) * 0.7), sides = smoothstep(0.0, 0.12, at.x) * smoothstep(1.0, 0.88, at.x);
  float a = smoothstep(0.12, 0.62, n + 0.32 - at.y * 0.35) * top * sides * strength;
  // Nobody should see a curtain that hangs right before their eyes.
  a *= smoothstep(1.0, 9.0, distance(where, cameraPosition));
  vec3 c = mix(vec3(0.05, 0.062, 0.008), vec3(0.29, 0.31, 0.045), n * n * 1.5) * (0.7 + 0.4 * at.y);
  gl_FragColor = vec4(c, a);
}`;

export class AlarmView {
  readonly root = new THREE.Group();
  private readonly leaf = new THREE.Group();
  private readonly cloud = new THREE.Group();
  private readonly lamps: THREE.ShaderMaterial;
  private readonly curtains: THREE.ShaderMaterial[] = [];
  private readonly light = new THREE.PointLight(0xffc47a, 0, 26, 1.3);
  private readonly heads: { x: number; y: number; z: number; when: number }[] = [];
  private readonly pools: THREE.Mesh;
  private readonly blinker = glow(0xff8a20, 0);
  private readonly tube = glow(0xffe2b0, 0);
  private readonly signal = glow(0xff3a20, 1.6);
  private readonly mark: THREE.Sprite;
  private readonly way: { x: number; z: number; dx: number; dz: number };

  constructor(private readonly level: Level) {
    const gate = level.gate!, plan = level.source.escape!, [bx, bz] = plan.box.at, l = Math.hypot(gate.x - bx, gate.z - bz), dx = (gate.x - bx) / l, dz = (gate.z - bz) / l;
    this.way = { x: bx, z: bz, dx, dz };
    // The gate: plates in a frame, with a warning edge.
    const plates = new THREE.Group(), { wide, high } = gate;
    box(plates, MAT.steel, [wide, high, 0.14], [0, high / 2, 0]);
    for (let i = 0; i <= 6; i++) box(plates, MAT.rust, [0.14, high, 0.24], [(i / 6 - 0.5) * (wide - 0.14), high / 2, 0]);
    for (const y of [0.12, high * 0.35, high * 0.68, high - 0.12]) box(plates, MAT.rust, [wide, 0.2, 0.26], [0, y, 0]);
    for (let i = 0; i < 12; i++) box(plates, i % 2 ? MAT.bright : MAT.dark, [wide / 12, 0.26, 0.3], [((i + 0.5) / 12 - 0.5) * wide, 0.16, 0]);
    this.leaf.add(freeze(plates));
    this.leaf.position.set(gate.x, gate.sill, gate.z);
    this.leaf.rotation.y = gate.turn;
    const frame = new THREE.Group();
    for (const s of [-1, 1]) box(frame, MAT.steel, [0.3, high + 0.5, 0.5], [s * (wide / 2 + 0.12), (high + 0.5) / 2, 0]);
    box(frame, MAT.steel, [wide + 0.6, 0.35, 0.5], [0, high + 0.32, 0]);
    // The lamp over the gate faces the street.
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), this.blinker), tube = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.2), this.tube);
    blink.position.set(wide / 2 + 0.1, high + 0.75, 0.55);
    tube.position.set(0, high + 0.85, 0.6);
    const fixed = freeze(frame);
    fixed.add(blink, tube);
    fixed.position.copy(this.leaf.position);
    fixed.rotation.y = gate.turn;
    this.root.add(this.leaf, fixed);

    for (const e of level.entities) if (e.kind === 'lamp') {
      const x = e.x + Math.cos(e.turn) * ARM, z = e.z - Math.sin(e.turn) * ARM;
      this.heads.push({ x, y: level.ground.at(e.x, e.z) + HIGH, z, when: FIRST + Math.hypot(x - bx, z - bz) / SPREAD });
    }
    const points = new THREE.BufferGeometry();
    points.setAttribute('position', new THREE.Float32BufferAttribute(this.heads.flatMap((h) => [h.x, h.y, h.z]), 3));
    points.setAttribute('when', new THREE.Float32BufferAttribute(this.heads.map((h) => h.when), 1));
    this.lamps = new THREE.ShaderMaterial({
      vertexShader: LAMP_VERTEX, fragmentShader: LAMP_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { clock: { value: -1 }, front: { value: -999 }, way: { value: new THREE.Vector4(bx, bz, dx, dz) }, size: { value: 900 } },
    });
    const shine = new THREE.Points(points, this.lamps);
    shine.frustumCulled = false;
    // Pools of light under the lamps on the way to the gate, laid out on the ground as it is.
    const close = this.heads.filter((h) => { const s = (h.x - bx) * dx + (h.z - bz) * dz, off = Math.abs((h.x - bx) * dz - (h.z - bz) * dx); return s > -90 && s < l + 25 && off < 60; });
    const spots: number[] = [], from: number[] = [], when: number[] = [];
    for (const h of close) for (let i = 0; i < 144; i++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
      const u = (i % 12) + a - 6, v = Math.floor(i / 12) + b - 6;
      spots.push(h.x + u, level.ground.at(h.x + u, h.z + v) + 0.07, h.z + v);
      from.push(u / 6, v / 6);
      when.push(h.when);
    }
    const carpet = new THREE.BufferGeometry();
    carpet.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    carpet.setAttribute('uv', new THREE.Float32BufferAttribute(from, 2));
    carpet.setAttribute('when', new THREE.Float32BufferAttribute(when, 1));
    this.pools = new THREE.Mesh(carpet, new THREE.ShaderMaterial({
      vertexShader: LAMP_VERTEX.replace('varying float on;', 'varying float on; varying vec2 at;').replace('gl_PointSize', 'at = uv; gl_PointSize'), fragmentShader: POOL_FRAGMENT,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: this.lamps.uniforms,
    }));
    this.pools.frustumCulled = false;

    const curtain = new THREE.PlaneGeometry(520, 74, 1, 1).translate(0, 31, 0);
    for (let i = 0; i < LAYERS; i++) {
      const material = new THREE.ShaderMaterial({
        vertexShader: CLOUD_VERTEX, fragmentShader: CLOUD_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { time: { value: 0 }, layer: { value: i }, strength: { value: 0 } },
      });
      const one = new THREE.Mesh(curtain, material);
      one.position.z = i * APART;
      // The farthest is drawn first.
      one.renderOrder = 20 - i;
      this.curtains.push(material);
      this.cloud.add(one);
    }
    this.cloud.rotation.y = Math.atan2(-dx, -dz);

    const [mx, mz] = plan.box.at, base = level.ground.at(mx, mz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), this.signal);
    bulb.position.set(mx + Math.sin(plan.box.turn) * 0.24, base + 1.62, mz + Math.cos(plan.box.turn) * 0.24);
    this.mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: grain(), color: 0xff6030, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.mark.position.copy(bulb.position);
    this.root.add(shine, this.pools, this.cloud, this.light, bulb, this.mark);
    this.cloud.visible = this.pools.visible = shine.visible = false;
    this.shine = shine;
  }
  private readonly shine: THREE.Points;

  /** How deep the camera is in the cloud, 0 to 1. */
  depth = 0;

  update(w: World, time: number, height: number): void {
    const e = w.escape, { x, z, dx, dz } = this.way, clock = e ? e.clock : -1, front = e ? cloudAt(e.clock) : -999;
    // It folds up under the lintel.
    const open = e?.open ?? 0;
    this.leaf.position.y = this.level.gate!.sill + open * this.level.gate!.high * 0.96;
    this.leaf.scale.y = 1 - open * 0.96;
    this.shine.visible = this.pools.visible = this.cloud.visible = !!e;
    this.depth = 0;
    // The box waits for somebody, with a small red light.
    const away = Math.hypot(w.x - x, w.z - z), waits = w.sealed && !e ? 0.4 + 0.6 * Math.max(0, Math.sin(time * 3.4)) : 0;
    this.signal.color.setHex(e ? 0x50ff80 : 0xff3a20).multiplyScalar(e ? 1.6 : 0.15 + waits * 1.6);
    this.mark.material.color.setHex(e ? 0x50ff80 : 0xff6030).multiplyScalar(e ? 0.5 : waits * Math.min(1, 0.35 + away / 30));
    this.mark.scale.setScalar(0.5 + Math.min(4.5, away * 0.04));
    this.blinker.color.setHex(0xff8a20).multiplyScalar(e && clock > 2.5 ? (Math.sin(time * 7) > 0 ? 2.4 : 0.3) : 0.12);
    this.tube.color.setHex(0xffe2b0).multiplyScalar(clock > 2 ? (clock < 3.2 && Math.sin(time * 40) > 0 ? 0.2 : 1.7) : 0.16);
    if (!e) { this.light.intensity = 0; return; }
    const u = this.lamps.uniforms;
    u.clock.value = clock;
    u.front.value = front;
    u.size.value = height * 1.5;
    // One real light moves along with the player, from lamp to lamp.
    let best = this.heads[0], near = Infinity;
    for (const h of this.heads) { const d = Math.hypot(h.x - w.x, h.z - w.z); if (d < near && clock > h.when + 0.5) { near = d; best = h; } }
    this.light.position.set(best.x, best.y - 0.4, best.z);
    this.light.intensity = near < 40 && e.home < 0 ? 60 * Math.min(1, (40 - near) / 25) : 0;
    // The front comes to the player; what lies behind it is only seen through it.
    this.cloud.position.set(x + dx * front, this.level.ground.at(x + dx * front, z + dz * front) - 4, z + dz * front);
    const rise = Math.min(1, Math.max(0, (clock - 4) / 5));
    for (const m of this.curtains) { m.uniforms.time.value = time; m.uniforms.strength.value = rise * 0.92; }
    if (e.home < 0) this.depth = Math.max(0, Math.min(1, (front - ((w.x - x) * dx + (w.z - z) * dz) + 14) / 26)) * rise;
    // It stops before the factory.
    this.cloud.visible = clock < WAKE + COUNT + 6;
  }
}
