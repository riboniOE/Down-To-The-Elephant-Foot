import * as THREE from 'three';
import type { Anomaly, Monster } from '../sim/world';
import { MAT, box, glow, rod, v } from './scenery';
import { grimeTexture } from './textures';

const hide = new THREE.MeshLambertMaterial({ map: grimeTexture([104, 92, 80], 21) });
const cloth = new THREE.MeshLambertMaterial({ map: grimeTexture([52, 48, 42], 22) });
const bone = new THREE.MeshLambertMaterial({ map: grimeTexture([168, 156, 130], 23) });

/** The Likho: a one-eyed bringer of misfortune from Slavic folklore. */
export class Likho {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly arms: THREE.Group[] = [];
  private readonly legs: THREE.Group[] = [];
  private readonly eye: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private phase = Math.random() * 6;
  private flinch = 0;
  /** How far the head is tilted up. */
  gaze = 0;

  constructor() {
    this.root.add(this.body);
    box(this.body, cloth, [0.5, 0.35, 0.32], [0, 1.08, 0]);
    box(this.body, hide, [0.42, 0.55, 0.28], [0, 1.45, -0.05], [-0.25, 0, 0]);
    box(this.body, hide, [0.72, 0.34, 0.36], [0, 1.8, -0.14], [-0.45, 0, 0]);
    for (let i = 0; i < 4; i++) {
      box(this.body, bone, [0.5 - i * 0.04, 0.05, 0.05], [0, 1.68 - i * 0.12, -0.24 + i * 0.03]);
      box(this.body, bone, [0.07, 0.13, 0.1], [0, 1.95 - i * 0.16, 0.1 - i * 0.01], [0.5, 0, 0]);
    }
    for (let i = 0; i < 6; i++) box(this.body, cloth, [0.11, 0.4 + (i % 3) * 0.12, 0.03], [-0.22 + i * 0.09, 0.8, i % 2 ? 0.16 : -0.17]);

    this.head.position.set(0, 1.98, -0.3);
    this.body.add(this.head);
    box(this.head, bone, [0.32, 0.36, 0.34], [0, 0.14, -0.04]);
    box(this.head, hide, [0.34, 0.14, 0.38], [0, 0.32, 0]);
    box(this.head, cloth, [0.26, 0.12, 0.05], [0, -0.05, -0.2]);
    for (let i = 0; i < 4; i++) box(this.head, bone, [0.03, 0.1, 0.04], [-0.09 + i * 0.06, -0.04, -0.23]);
    this.eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), glow(0xff5a1e, 2.5));
    this.eye.position.set(0, 0.17, -0.2);
    this.head.add(this.eye);

    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.42, 1.88, -0.15);
      box(arm, hide, [0.13, 0.72, 0.13], [0, -0.34, 0]);
      box(arm, hide, [0.1, 0.72, 0.1], [0, -0.95, -0.12], [0.35, 0, 0]);
      for (let i = 0; i < 3; i++) box(arm, bone, [0.03, 0.3, 0.03], [-0.05 + i * 0.05, -1.42, -0.28], [0.4, 0, 0]);
      this.body.add(arm);
      this.arms.push(arm);
      const leg = new THREE.Group();
      leg.position.set(side * 0.16, 1, 0);
      box(leg, cloth, [0.18, 0.52, 0.2], [0, -0.24, -0.04], [0.2, 0, 0]);
      box(leg, hide, [0.12, 0.55, 0.13], [0, -0.72, 0], [-0.2, 0, 0]);
      box(leg, hide, [0.14, 0.08, 0.34], [0, -0.96, -0.08]);
      this.body.add(leg);
      this.legs.push(leg);
    }
  }

  hit(): void { this.flinch = 1; }

  update(m: Monster, dt: number, time: number): void {
    this.root.position.set(m.x, m.y, m.z);
    this.root.rotation.y = m.yaw;
    this.flinch = Math.max(0, this.flinch - dt * 4);
    if (m.state === 'dead') {
      const t = Math.min(1, m.timer / 0.6);
      this.body.rotation.x = 1.5 * t * t;
      this.body.position.y = 0.16 * t;
      this.arms.forEach((a, i) => { a.rotation.set(-1.2 * t, 0, (i ? 1 : -1) * 0.7 * t); });
      this.eye.material.color.setRGB(2.5 * (1 - t), 0.35 * (1 - t), 0.1 * (1 - t));
      // Bodies sink into the ground after a while.
      this.root.position.y -= Math.max(0, m.timer - 12) * 0.12;
      this.root.visible = m.timer < 18;
      return;
    }
    if (m.moving) this.phase += dt * 8.5;
    const swing = m.moving ? Math.sin(this.phase) : 0;
    this.legs[0].rotation.x = swing * 0.75;
    this.legs[1].rotation.x = -swing * 0.75;
    const attack = m.state === 'attack' ? 1 - m.timer / 0.45 : 0;
    // The arms rise through the wind-up and rake down at the end.
    const raise = attack < 0.75 ? attack / 0.75 * 2.6 : 2.6 - (attack - 0.75) * 9;
    const hang = m.state === 'idle' ? 0.1 : 0.5;
    this.arms[0].rotation.set(hang - swing * 0.4 + raise, 0, -0.12);
    this.arms[1].rotation.set(hang + swing * 0.4 + raise, 0, 0.12);
    this.body.position.y = m.moving ? Math.abs(Math.cos(this.phase)) * 0.08 : Math.sin(time * 1.6 + this.phase) * 0.02;
    this.body.rotation.x = (m.moving ? -0.12 : 0) + this.flinch * 0.4;
    this.head.rotation.x = this.gaze;
    this.head.rotation.z = Math.sin(time * 0.9 + this.phase) * 0.18;
    this.head.rotation.y = m.state === 'idle' ? Math.sin(time * 0.5 + this.phase) * 0.7 : 0;
    this.eye.material.color.setRGB(2.5, 0.35, 0.1).multiplyScalar(0.75 + 0.25 * Math.sin(time * 9 + this.phase));
  }
}

/** The Leshy: the keeper of the forest in Slavic folklore. Standing still, it is one more dead pine. */
export class Leshy {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly arms: THREE.Group[] = [];
  private readonly face: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private flinch = 0;

  constructor() {
    this.root.add(this.body);
    rod(this.body, MAT.bark, v(0, 1, 0), v(0.05, 3.3, 0), 0.27, 0.14, 6);
    // Two roots that pass for one trunk.
    for (const s of [-1, 1]) rod(this.body, MAT.bark, v(s * 0.22, -0.3, 0), v(s * 0.05, 1.3, 0), 0.13, 0.2, 5);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.15 + 0.3, y = 2.7 + (i % 3) * 0.24;
      rod(this.body, MAT.bark, v(0, y, 0), v(Math.cos(a) * 0.7, y + 0.8 + (i % 2) * 0.5, Math.sin(a) * 0.7), 0.05, 0.015, 3);
    }
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.15, 2.45, 0);
      rod(arm, MAT.bark, v(0, 0, 0), v(s * 0.75, -0.25, -0.15), 0.08, 0.05, 4);
      rod(arm, MAT.bark, v(s * 0.75, -0.25, -0.15), v(s * 0.95, -1.35, -0.45), 0.05, 0.03, 4);
      for (let i = 0; i < 4; i++) rod(arm, MAT.bark, v(s * 0.95, -1.35, -0.45), v(s * (0.75 + i * 0.13), -1.85, -0.6), 0.025, 0.006, 3);
      this.body.add(arm);
      this.arms.push(arm);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), glow(0x8dff6a, 1));
      eye.position.set(s * 0.075, 2.62, -0.17);
      this.body.add(eye);
      this.face.push(eye);
    }
    box(this.body, cloth, [0.17, 0.05, 0.05], [0, 2.44, -0.17]);
  }

  hit(): void { this.flinch = 1; }

  update(m: Monster, dt: number, time: number): void {
    this.root.position.set(m.x, m.y, m.z);
    this.root.rotation.y = m.yaw;
    this.flinch = Math.max(0, this.flinch - dt * 5);
    const awake = m.state === 'chase' || m.state === 'attack' ? 1 : m.state === 'idle' ? 0.12 : 0;
    for (const eye of this.face) eye.material.color.setRGB(0.55, 1, 0.4).multiplyScalar(awake * 1.6 + 0.02);
    if (m.state === 'dead') {
      const t = Math.min(1, m.timer / 0.9);
      this.body.rotation.x = 1.52 * t * t;
      this.body.position.y = 0.2 * t;
      this.root.position.y -= Math.max(0, m.timer - 12) * 0.12;
      this.root.visible = m.timer < 18;
      return;
    }
    // It keeps the pose in which it was caught.
    const raise = m.state === 'attack' ? 1 - m.timer / 0.45 : 0;
    if (m.moving || raise) this.arms.forEach((a, i) => { a.rotation.set(raise * 2 + Math.sin(time * 9 + i * 3) * 0.25, 0, (i ? 1 : -1) * (0.2 + raise * 0.4)); });
    this.body.rotation.z = this.flinch * 0.12 * Math.sin(time * 50);
    this.body.rotation.x = m.state === 'idle' ? 0 : -0.1;
  }
}

const ashen = new THREE.MeshLambertMaterial({ map: grimeTexture([96, 94, 92], 24) });

/** The Nochnitsa: a night hag from Slavic folklore. By day a heap of ash, at night a tall figure made of it. */
export class Hag {
  readonly root = new THREE.Group();
  private readonly heap = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly arms: THREE.Group[] = [];
  private readonly shreds: THREE.Mesh[] = [];
  private readonly eyes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private up = 0;
  private flinch = 0;

  constructor() {
    this.root.add(this.heap, this.body);
    rod(this.heap, ashen, v(0, -0.1, 0), v(0, 0.55, 0), 0.95, 0.12, 9);
    for (let i = 0; i < 5; i++) rod(this.heap, ashen, v(Math.cos(i * 1.3) * 0.6, -0.1, Math.sin(i * 1.3) * 0.6), v(Math.cos(i * 1.3) * 0.55, 0.22, Math.sin(i * 1.3) * 0.55), 0.45, 0.08, 6);
    // Something that could be a hand sticks out.
    for (let i = 0; i < 4; i++) rod(this.heap, bone, v(0.32 + i * 0.05, 0.25, 0.2), v(0.42 + i * 0.07, 0.62 - Math.abs(i - 1.5) * 0.07, 0.24), 0.018, 0.01, 4);

    rod(this.body, cloth, v(0, 0.15, 0), v(0, 1.5, 0), 0.52, 0.27, 9);
    rod(this.body, cloth, v(0, 1.5, 0), v(0, 2.1, -0.06), 0.27, 0.34, 9);
    rod(this.body, cloth, v(0, 2.1, -0.06), v(0, 2.72, -0.16), 0.33, 0.06, 9);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), ashen);
    face.position.set(0, 2.24, -0.24);
    face.scale.set(0.85, 1.25, 0.7);
    this.body.add(face);
    box(this.body, MAT.dark, [0.09, 0.2, 0.05], [0, 2.1, -0.37]);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), glow(0xbfe6ff, 1.6));
      eye.position.set(s * 0.08, 2.3, -0.36);
      this.body.add(eye);
      this.eyes.push(eye);
      const arm = new THREE.Group();
      arm.position.set(s * 0.3, 1.95, -0.05);
      rod(arm, cloth, v(0, 0, 0), v(s * 0.2, -0.85, -0.2), 0.12, 0.17, 6);
      rod(arm, bone, v(s * 0.2, -0.8, -0.2), v(s * 0.2, -1.2, -0.34), 0.045, 0.035, 5);
      for (let i = 0; i < 4; i++) rod(arm, bone, v(s * 0.2, -1.2, -0.34), v(s * (0.11 + i * 0.06), -1.6, -0.46), 0.018, 0.006, 3);
      this.body.add(arm);
      this.arms.push(arm);
    }
    for (let i = 0; i < 9; i++) {
      const shred = box(this.body, i % 2 ? cloth : ashen, [0.16, 0.75, 0.03], [Math.cos(i * 0.7) * 0.46, 0.35, Math.sin(i * 0.7) * 0.46], [0, -i * 0.7 + 1.57, 0]);
      this.shreds.push(shred);
    }
  }

  hit(): void { this.flinch = 1; }

  update(m: Monster, dt: number, time: number, dark: boolean): void {
    this.root.position.set(m.x, m.y, m.z);
    this.root.rotation.y = m.yaw;
    this.flinch = Math.max(0, this.flinch - dt * 5);
    if (m.state === 'dead') {
      // She falls apart, and the wind takes the rest.
      this.up = Math.max(0, this.up - dt * 1.8);
      this.root.visible = m.timer < 9;
      this.heap.scale.set(1.2, Math.max(0.02, 1 - m.timer / 9), 1.2);
    } else {
      this.up = Math.max(0, Math.min(1, this.up + (dark ? dt * 1.6 : -dt * 2.2)));
      this.heap.scale.set(1, 1 - this.up * 0.85, 1);
    }
    this.body.visible = this.up > 0.01;
    this.body.scale.set(0.5 + this.up * 0.5, Math.max(0.01, this.up), 0.5 + this.up * 0.5);
    const attack = m.state === 'attack' ? 1 - m.timer / 0.45 : 0, float = m.moving ? 0.12 : 0.04;
    this.body.position.y = float + Math.sin(time * 2.3 + m.id) * 0.05;
    this.body.rotation.x = (m.moving ? -0.22 : 0) + this.flinch * 0.4;
    const reach = m.state === 'chase' ? 0.9 : 0.1;
    this.arms.forEach((a, i) => { a.rotation.set(reach + attack * 1.4 + Math.sin(time * 3 + i * 2) * 0.12, 0, (i ? 1 : -1) * 0.1); });
    this.shreds.forEach((s, i) => { s.rotation.x = Math.sin(time * 4 + i * 1.9) * 0.25 + (m.moving ? 0.35 : 0); });
    for (const eye of this.eyes) eye.material.color.setRGB(0.75, 0.9, 1).multiplyScalar(m.state === 'dead' ? 0 : 1.7);
  }
}

/** Nearly invisible: turning grit, bent air and a dark patch give it away. */
export class AnomalyView {
  readonly root = new THREE.Group();
  private readonly bits: THREE.Mesh[] = [];
  private readonly shell: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private burst = 0;

  constructor(a: Anomaly, floor: number) {
    this.root.position.set(a.x, floor, a.z);
    const patch = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 20),
      new THREE.MeshBasicMaterial({ color: 0x0b0a08, transparent: true, opacity: 0.5, depthWrite: false }),
    );
    patch.rotation.x = -Math.PI / 2;
    patch.position.y = 0.04;
    this.root.add(patch);
    for (let i = 0; i < 16; i++) {
      const s = 0.05 + Math.random() * 0.11;
      const bit = new THREE.Mesh(new THREE.TetrahedronGeometry(s), cloth);
      this.root.add(bit);
      this.bits.push(bit);
    }
    this.shell = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 20, 14),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { time: { value: 0 }, power: { value: 0 } },
        vertexShader: `varying vec3 n; varying vec3 e; varying vec3 p; void main() { p = position;
          vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz);
          gl_Position = projectionMatrix * m; }`,
        fragmentShader: `varying vec3 n; varying vec3 e; varying vec3 p; uniform float time; uniform float power;
          void main() { float rim = pow(1.0 - abs(dot(n, e)), 2.5);
          float wave = 0.5 + 0.5 * sin(p.y * 9.0 - time * 5.0 + atan(p.x, p.z) * 3.0);
          gl_FragColor = vec4(vec3(0.45, 0.62, 0.75) * rim * (0.12 + 0.22 * wave + power * 2.0), 1.0); }`,
      }),
    );
    this.shell.position.y = 1.3;
    this.root.add(this.shell);
  }

  update(a: Anomaly, dt: number, time: number): void {
    const firing = a.state === 'firing';
    const charge = firing ? 1 - a.timer / 0.9 : 0;
    if (a.state === 'dormant' && a.timer > 4.9) this.burst = 1;
    this.burst = Math.max(0, this.burst - dt * 2.5);
    const awake = a.state === 'dormant' ? Math.max(0, 1 - a.timer) : 1;
    this.bits.forEach((bit, i) => {
      const spin = time * (firing ? 9 : 1.1) * (0.6 + (i % 5) * 0.15) + i * 2.4;
      const r = (0.35 + (i % 4) * 0.33) * (1 - charge * 0.85) + this.burst * 1.5;
      bit.position.set(Math.cos(spin) * r, (0.25 + (i % 7) * 0.32 + Math.sin(time + i) * 0.12) * awake + 0.05, Math.sin(spin) * r);
      bit.rotation.set(spin, spin * 1.3, 0);
    });
    this.shell.visible = awake > 0;
    this.shell.scale.setScalar(awake * (1 - charge * 0.6));
    this.shell.material.uniforms.time.value = time;
    this.shell.material.uniforms.power.value = charge;
  }
}

const drowned = new THREE.MeshLambertMaterial({ map: grimeTexture([58, 74, 60], 25) });
const weed = new THREE.MeshLambertMaterial({ map: grimeTexture([38, 52, 26], 26) });

/** The Vodyanoy: the old man of the water in Slavic folklore. Blind down here, with only its pale eyes above the surface. */
export class Vodyanoy {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly arms: THREE.Group[] = [];
  private readonly rings: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private up = 0;
  private flinch = 0;

  constructor() {
    this.root.add(this.body);
    rod(this.body, drowned, v(0, 0, 0.05), v(0, 0.9, 0), 0.5, 0.62, 10);
    rod(this.body, drowned, v(0, 0.9, 0), v(0, 1.45, -0.05), 0.62, 0.4, 10);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), drowned);
    head.scale.set(1.15, 0.72, 1);
    head.position.set(0, 1.68, -0.18);
    this.body.add(head);
    box(this.body, MAT.dark, [0.62, 0.07, 0.1], [0, 1.55, -0.55]);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0xd8e8c8, 1.1));
      eye.position.set(s * 0.24, 1.94, -0.3);
      this.body.add(eye);
      const arm = new THREE.Group();
      arm.position.set(s * 0.55, 1.25, -0.1);
      rod(arm, drowned, v(0, 0, 0), v(s * 0.22, -0.55, -0.25), 0.16, 0.12, 7);
      rod(arm, drowned, v(s * 0.22, -0.55, -0.25), v(s * 0.12, -0.8, -0.8), 0.12, 0.08, 7);
      for (let i = 0; i < 4; i++) rod(arm, bone, v(s * 0.12, -0.8, -0.8), v(s * 0.12 + (i - 1.5) * 0.12, -0.86, -1.1), 0.03, 0.01, 4);
      this.body.add(arm);
      this.arms.push(arm);
    }
    // A beard of weed.
    for (let i = 0; i < 9; i++) rod(this.body, weed, v(-0.36 + i * 0.09, 1.5, -0.46), v(-0.42 + i * 0.105, 0.75 - (i % 3) * 0.12, -0.66), 0.045, 0.015, 4);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 28), new THREE.MeshBasicMaterial({ color: 0x9ab88a, transparent: true, opacity: 0.4, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 2;
      this.root.add(ring);
      this.rings.push(ring);
    }
  }

  hit(): void { this.flinch = 1; }

  update(m: Monster, dt: number, time: number): void {
    this.root.position.set(m.x, m.y, m.z);
    this.body.rotation.y = m.yaw;
    this.flinch = Math.max(0, this.flinch - dt * 5);
    const goal = m.state === 'idle' || m.state === 'dead' ? 0 : m.state === 'attack' ? 1 : 0.62;
    this.up += (goal - this.up) * Math.min(1, dt * (goal > this.up ? 9 : 3));
    // At rest only the eyes and the crown of the head are above the water.
    this.body.position.y = -1.42 + this.up * 1.4 + Math.sin(time * 1.4 + m.id) * 0.03 - (m.state === 'dead' ? Math.min(1, m.timer) * 0.9 : 0);
    this.body.rotation.x = this.flinch * 0.3 - (m.moving ? 0.2 : 0);
    const attack = m.state === 'attack' ? 1 - m.timer / 0.5 : 0;
    this.arms.forEach((a, i) => { a.rotation.x = 0.2 + attack * 1.5 + Math.sin(time * 6 + i * 3) * (m.moving ? 0.35 : 0.04); });
    this.root.visible = m.state !== 'dead' || m.timer < 3;
    this.rings.forEach((ring, i) => {
      const k = (time * (m.moving ? 1.6 : 0.35) + i / 3 + m.id * 0.17) % 1;
      ring.position.y = 0.37;
      ring.scale.setScalar(0.5 + k * (m.moving ? 2 : 1.5));
      ring.material.opacity = (1 - k) * (m.moving ? 0.5 : 0.28);
    });
  }
}
