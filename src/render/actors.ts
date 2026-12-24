import * as THREE from 'three';
import type { Anomaly, Monster } from '../sim/world';
import { ashes, hag, khort, leshy, likho, rigOf, vodyanoy } from './creatures';
import { glow } from './scenery';
import { skinOf, type Rig } from './sculpt';
import { grimeTexture } from './textures';

type Glow = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

/** A glowing ball. Each has its own colour, so that eyes can go out one by one. */
export function ball(r: number, color: number, strength: number): Glow {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), glow(color, strength));
}

let haloMap: THREE.Texture | null = null;
/** The soft shine around an eye, which carries through haze. */
export function halo(color: number, size: number): THREE.Sprite {
  if (!haloMap) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!, ring = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    ring.addColorStop(0, 'rgba(255,255,255,1)');
    ring.addColorStop(0.25, 'rgba(255,255,255,.35)');
    ring.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = ring;
    g.fillRect(0, 0, 64, 64);
    haloMap = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}

export const SIDES = [[-1, 'L'], [1, 'R']] as const;
export const ease = (from: number, to: number, rate: number) => from + (to - from) * Math.min(1, rate);

/** Coats of the pack: grey, nearly black, and rusty. */
const COATS = [0xa2aab0, 0x64666c, 0xa8845f];

/** The Khort: a wild dog of the Zone, named after the wolfhound of Slavic folklore. */
export class Khort {
  readonly root = new THREE.Group();
  private readonly rig: Rig;
  private readonly eyes: Glow[] = [];
  private readonly halos: THREE.Sprite[] = [];
  private readonly size: number;
  private phase = Math.random() * 6;
  private flinch = 0;
  /** 0 is standing, 1 is a flat run. */
  private pace = 0;
  private crouch = 0;
  private jaw = 0;
  private last = { x: NaN, z: 0 };
  /** How far the head is tilted up. */
  gaze = 0;

  constructor(id = 0) {
    const n = Math.abs(id);
    this.rig = rigOf(khort, skinOf(COATS[n % 3], 85, 0.006));
    this.size = 1 + ((n * 7) % 5) * 0.045;
    this.root.scale.setScalar(this.size);
    this.root.add(this.rig.mesh);
    for (const [k] of SIDES) {
      const eye = ball(0.019, 0x5cff3a, 3), shine = halo(0x2cff1c, 0.17);
      this.rig.hang('head', eye, [k * 0.056, 1.168, -0.955]);
      this.rig.hang('head', shine, [k * 0.075, 1.168, -0.99]);
      this.eyes.push(eye);
      this.halos.push(shine);
    }
  }

  hit(): void { this.flinch = 1; }
  far(far: boolean): void { this.rig.far(far); }

  update(m: Monster, dt: number, time: number): void {
    const { rig } = this, dead = m.state === 'dead', t = time + this.phase;
    this.root.position.set(m.x, m.y, m.z);
    this.root.rotation.y = m.yaw;
    this.flinch = Math.max(0, this.flinch - dt * 4);
    // The legs follow the ground that is really covered.
    const speed = Number.isNaN(this.last.x) || !dt ? 0 : Math.min(12, Math.hypot(m.x - this.last.x, m.z - this.last.z) / dt);
    this.last = { x: m.x, z: m.z };
    const leap = m.state === 'attack' ? 1 - m.timer / 0.6 : 0, air = leap > 0.4 ? Math.sin(((leap - 0.4) / 0.6) * Math.PI) : 0;
    this.pace = ease(this.pace, dead ? 0 : Math.min(1, speed / 7), dt * 8);
    this.crouch = ease(this.crouch, m.state === 'attack' && leap < 0.4 ? 1 : 0, dt * 14);
    this.jaw = ease(this.jaw, m.state === 'attack' ? 1 : m.state === 'chase' ? 0.3 + 0.12 * Math.sin(t * 11) : 0.05, dt * 12);

    const { pace } = this, trot = Math.min(1, pace * 2.2) * (1 - pace) * 1.4;
    this.phase += dt * (pace > 0.03 ? 5 + pace * 9 : 0);
    const p = this.phase, bound = pace * pace, fall = dead ? Math.min(1, m.timer / 0.45) : 0;
    const drop = -0.16 * this.crouch - 0.05 * (1 - pace) * (m.state === 'chase' ? 1 : 0);
    rig.shift('body', 0, drop + Math.sin(p) * 0.07 * bound + air * 0.3 + (pace < 0.05 ? Math.sin(t * 2) * 0.006 : 0), 0);
    rig.turn('body', Math.sin(p + 0.6) * 0.12 * bound - this.crouch * 0.05 + air * 0.35 + this.flinch * 0.2, 0, this.flinch * 0.15);
    // The back folds and stretches at a run.
    rig.turn('hips', Math.sin(p) * 0.3 * bound - air * 0.3, 0);
    rig.turn('chest', -Math.sin(p) * 0.14 * bound, 0);
    for (const [k, n] of SIDES) {
      const side = k > 0 ? Math.PI : 0, late = k > 0 ? 0.5 : 0;
      const front = Math.sin(p + late) * 0.95 * bound + Math.sin(p + side) * 0.5 * trot + air * 1.1;
      const back = -Math.sin(p + late + 0.5) * 0.95 * bound + Math.sin(p + side + Math.PI) * 0.5 * trot - air * 0.9;
      const lift = Math.max(0, Math.cos(p + late)) * bound + Math.max(0, Math.cos(p + side)) * trot * 0.7;
      const push = Math.max(0, -Math.cos(p + late + 0.5)) * bound + Math.max(0, Math.cos(p + side + Math.PI)) * trot * 0.7;
      const low = Math.max(0, -drop) * 4.2;
      rig.turn(`arm${n}`, front - low * 0.9 + fall * 0.6, 0, k * fall * 0.15);
      rig.turn(`fore${n}`, -lift * 1.1 + low * 1.6 - fall * 0.8);
      rig.turn(`hand${n}`, -lift * 0.7 - low * 0.7 - air * 0.5);
      rig.turn(`thigh${n}`, back + low * 0.9 - fall * 0.5, 0, k * fall * 0.1);
      rig.turn(`shank${n}`, -push * 0.75 - low * 1.5 + fall * 0.3);
      rig.turn(`foot${n}`, push * 0.75 + low * 0.7);
      rig.turn(`jaw${n}`, -this.jaw * 0.42 - fall * 0.2, -k * this.jaw * 0.3, k * this.jaw * 0.35);
      // Ears lie flat before a bite.
      rig.turn(`ear${n}`, -0.75 * Math.max(this.crouch, this.jaw - 0.3) - pace * 0.3 + (Math.sin(t * 1.3 + k) > 0.97 ? 0.3 : 0), 0, 0);
    }
    const hunting = m.state === 'chase' || m.state === 'attack', look = m.state === 'idle' ? Math.sin(t * 0.6) * 0.5 : 0;
    // At rest it sniffs the ground, on the hunt the head stays low and level.
    const sniff = m.state === 'idle' ? 0.5 + 0.5 * Math.sin(t * 0.35) : 0;
    rig.turn('neck', -(hunting ? 0.28 : 0) - sniff * 0.75 - Math.sin(p) * 0.12 * bound + this.gaze * 0.6 - fall * 0.5, look * 0.5, 0);
    rig.turn('head', (hunting ? 0.22 : 0) + sniff * 0.1 + this.gaze * 0.6 + this.crouch * 0.1 - this.flinch * 0.4, look * 0.6, Math.sin(t * 0.8) * 0.06);
    const wag = Math.sin(t * (hunting ? 5 : 1.2)) * 0.16;
    rig.turn('tail0', (hunting ? 0.75 : 0.05) * (1 - fall) + bound * 0.25, wag, 0);
    rig.turn('tail1', hunting ? 0.25 : -0.1, wag * 1.6, 0);

    // Falls on its side, and sinks into the ground after a while.
    rig.mesh.rotation.z = fall * fall * 1.45 * (m.id % 2 ? 1 : -1);
    rig.mesh.position.y = fall * 0.15 / this.size;
    if (dead) {
      this.root.position.y -= Math.max(0, m.timer - 12) * 0.1;
      this.root.visible = m.timer < 18;
    }
    const light = (1 - fall) * (hunting ? 1 : 0.7) * (0.9 + 0.1 * Math.sin(t * 7)) * (Math.sin(t * 0.9) > 0.985 ? 0.1 : 1);
    for (const eye of this.eyes) eye.material.color.setRGB(0.1, 1.7, 0.06).multiplyScalar(light + 0.01);
    for (const shine of this.halos) shine.material.opacity = light * 0.35;
  }
}

/** The Likho: a one-eyed bringer of misfortune from Slavic folklore. */
export class Likho {
  readonly root = new THREE.Group();
  private readonly rig = rigOf(likho, skinOf(0xc2bab0, 60, 0.006));
  private readonly eye = ball(0.05, 0xff5a1e, 1);
  private readonly shine = halo(0xff4a10, 0.42);
  private phase = Math.random() * 6;
  private flinch = 0;
  private walk = 0;
  private hunt = 0;
  /** How far the head is tilted up. */
  gaze = 0;

  constructor() {
    this.root.add(this.rig.mesh);
    this.rig.hang('head', this.eye, [0, 2.17, -0.392]);
    this.rig.hang('head', this.shine, [0, 2.17, -0.47]);
    // A slit, so that it looks at you and does not merely glow.
    const slit = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0x160402 }));
    slit.scale.set(0.5, 1.9, 0.5);
    this.rig.hang('head', slit, [0, 2.17, -0.436]);
  }

  hit(): void { this.flinch = 1; }
  far(far: boolean): void { this.rig.far(far); }

  update(m: Monster, dt: number, time: number): void {
    const { rig } = this;
    this.root.position.set(m.x, m.y, m.z);
    this.root.rotation.y = m.yaw;
    this.flinch = Math.max(0, this.flinch - dt * 4);
    if (m.state === 'dead') {
      // The knees give way first, then it falls on its face.
      const t = Math.min(1, m.timer / 0.75), knees = Math.min(1, t * 2), over = Math.max(0, t * 1.6 - 0.6) ** 2;
      rig.mesh.rotation.x = -1.42 * over;
      rig.mesh.position.y = -0.42 * knees * (1 - over) + 0.14 * over;
      for (const [k, n] of SIDES) {
        rig.turn(`thigh${n}`, 0.9 * knees * (1 - over), 0, k * 0.1);
        rig.turn(`shin${n}`, -1.7 * knees * (1 - over) - 0.15 * over);
        rig.turn(`arm${n}`, 0.4 + 1.3 * over, 0, k * 0.5 * over);
        rig.turn(`fore${n}`, 0.4);
      }
      rig.turn('spine', -0.3 * knees * (1 - over));
      rig.turn('head', 0.5 * over, 0.5 * over);
      rig.turn('jaw', -0.6);
      this.eye.material.color.setRGB(1.7, 0.26, 0.04).multiplyScalar(1 - t);
      this.shine.material.opacity = 0.6 * (1 - t);
      // Bodies sink into the ground after a while.
      this.root.position.y -= Math.max(0, m.timer - 12) * 0.12;
      this.root.visible = m.timer < 18;
      return;
    }
    if (m.moving) this.phase += dt * 8.5;
    this.walk = ease(this.walk, m.moving ? 1 : 0, dt * 9);
    this.hunt = ease(this.hunt, m.state === 'idle' ? 0.3 : 1, dt * 5);
    const { walk, hunt } = this, p = this.phase, breath = Math.sin(time * 1.7 + m.id);
    const attack = m.state === 'attack' ? 1 - m.timer / 0.45 : 0;
    // The arms rise through the wind-up and rake down at the end.
    const raise = attack < 0.75 ? (attack / 0.75) * 2.5 : 2.5 - (attack - 0.75) * 9;
    rig.shift('pelvis', 0, -0.05 * hunt - Math.cos(p * 2) * 0.035 * walk, 0);
    rig.turn('pelvis', -0.1 * walk, Math.sin(p) * 0.12 * walk, Math.sin(p) * 0.04 * walk);
    rig.turn('spine', -0.16 * hunt - attack * 0.2 + this.flinch * 0.45 + breath * 0.012, -Math.sin(p) * 0.16 * walk);
    rig.turn('chest', -0.1 * hunt + breath * 0.02 + this.flinch * 0.2, -Math.sin(p) * 0.1 * walk, 0);
    for (const [k, n] of SIDES) {
      const s = Math.sin(p + (k > 0 ? Math.PI : 0)), lift = Math.max(0, Math.cos(p + (k > 0 ? Math.PI : 0)));
      rig.turn(`thigh${n}`, (s * 0.7 + 0.12) * walk + 0.16 * hunt, 0, 0);
      rig.turn(`shin${n}`, -(lift * 1.05 + 0.1) * walk - 0.3 * hunt);
      rig.turn(`foot${n}`, (lift * 0.4) * walk + 0.14 * hunt);
      rig.turn(`arm${n}`, -s * 0.45 * walk + 0.55 * hunt + raise + breath * 0.02, 0, k * (0.06 + 0.16 * hunt + attack * 0.15));
      rig.turn(`fore${n}`, 0.12 + 0.5 * hunt + Math.min(0.7, raise * 0.35));
      rig.turn(`hand${n}`, 0.1 + 0.35 * hunt - raise * 0.2 + Math.sin(time * 3.1 + k) * 0.06);
    }
    const idle = 1 - hunt, twitch = Math.sin(time * 1.9 + m.id * 2) > 0.94 ? Math.sin(time * 40) * 0.1 : 0;
    rig.turn('head', this.gaze + 0.24 * hunt - this.flinch * 0.5, Math.sin(time * 0.5 + this.phase) * 0.7 * idle, Math.sin(time * 0.9 + m.id) * 0.16 + twitch);
    rig.turn('jaw', -0.06 - 0.16 * hunt * (1 + Math.sin(time * 2.7)) - (attack ? 0.55 : 0) - this.flinch * 0.4);
    const light = 0.75 + 0.25 * Math.sin(time * 9 + m.id);
    this.eye.material.color.setRGB(1.7, 0.26, 0.04).multiplyScalar(light);
    this.shine.material.opacity = 0.6 * light;
  }
}

/** The Leshy: the keeper of the forest in Slavic folklore. Standing still, it is one more dead pine. */
export class Leshy {
  readonly root = new THREE.Group();
  private readonly rig = rigOf(leshy, skinOf(0xffffff, 30, 0.015));
  private readonly eyes: Glow[] = [];
  private flinch = 0;

  constructor() {
    this.root.add(this.rig.mesh);
    for (const [k] of SIDES) {
      const eye = ball(0.03, 0x8dff6a, 1);
      this.rig.hang('trunk', eye, [k * 0.085, 2.62, -0.155]);
      this.eyes.push(eye);
    }
  }

  hit(): void { this.flinch = 1; }
  far(far: boolean): void { this.rig.far(far); }

  update(m: Monster, dt: number, time: number): void {
    const { rig } = this, { mesh } = rig;
    this.root.position.set(m.x, m.y, m.z);
    this.root.rotation.y = m.yaw;
    this.flinch = Math.max(0, this.flinch - dt * 5);
    const awake = m.state === 'chase' || m.state === 'attack' ? 1 : m.state === 'idle' ? 0.12 : 0;
    for (const eye of this.eyes) eye.material.color.setRGB(0.3, 1, 0.16).multiplyScalar(awake * 1.3 + 0.02);
    if (m.state === 'dead') {
      const t = Math.min(1, m.timer / 0.9);
      mesh.rotation.x = 1.52 * t * t;
      mesh.position.y = 0.2 * t;
      this.root.position.y -= Math.max(0, m.timer - 12) * 0.12;
      this.root.visible = m.timer < 18;
      return;
    }
    // It keeps the pose in which it was caught.
    const raise = m.state === 'attack' ? 1 - m.timer / 0.45 : 0;
    if (m.moving || raise) SIDES.forEach(([k, n], i) => {
      rig.turn(`arm${n}`, raise * 1.9 + Math.sin(time * 9 + i * 3) * 0.25, 0, k * (0.2 + raise * 0.4));
      rig.turn(`fore${n}`, raise * 0.5 + 0.25 + Math.sin(time * 7 + i * 2) * 0.3);
    });
    mesh.rotation.z = this.flinch * 0.12 * Math.sin(time * 50);
    mesh.rotation.x = m.state === 'idle' ? 0 : -0.1;
  }
}

/** The Nochnitsa: a night hag from Slavic folklore. By day a heap of ash, at night a tall figure made of it. */
export class Hag {
  readonly root = new THREE.Group();
  private readonly pile = rigOf(ashes, skinOf(0xffffff, 40, 0.01));
  private readonly heap = this.pile.mesh;
  private readonly rig = rigOf(hag, skinOf(0xffffff, 45, 0.007));
  private readonly eyes: Glow[] = [];
  private up = 0;
  private flinch = 0;

  constructor() {
    this.root.add(this.heap, this.rig.mesh);
    for (const [k] of SIDES) {
      const eye = ball(0.02, 0xbfe6ff, 1.6), shine = halo(0x9fd4ff, 0.2);
      this.rig.hang('head', eye, [k * 0.06, 2.33, -0.305]);
      this.rig.hang('head', shine, [k * 0.062, 2.33, -0.36]);
      shine.material.opacity = 0.55;
      this.eyes.push(eye);
    }
  }

  hit(): void { this.flinch = 1; }
  far(far: boolean): void { this.rig.far(far); this.pile.far(far); }

  update(m: Monster, dt: number, time: number, dark: boolean): void {
    const { rig } = this, body = rig.mesh, t = time + m.id * 1.7;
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
    body.visible = this.up > 0.01;
    body.scale.set(0.5 + this.up * 0.5, Math.max(0.01, this.up), 0.5 + this.up * 0.5);
    const attack = m.state === 'attack' ? 1 - m.timer / 0.45 : 0, run = m.moving ? 1 : 0;
    body.position.y = (m.moving ? 0.12 : 0.04) + Math.sin(t * 2.3) * 0.05;
    // The hem trails behind while she glides.
    rig.turn('hem', 0.06 * Math.sin(t * 2.6) + run * 0.1, 0, Math.sin(t * 1.9) * 0.05);
    rig.turn('waist', -run * 0.24 + Math.sin(t * 2.6 + 1) * 0.04 + this.flinch * 0.3, 0, -Math.sin(t * 1.9) * 0.05);
    rig.turn('chest', -run * 0.1 - attack * 0.25 + this.flinch * 0.2, Math.sin(t * 1.1) * 0.08);
    rig.turn('head', run * 0.3 + attack * 0.2, 0, Math.sin(t * 0.8) * 0.22);
    const reach = m.state === 'chase' ? 0.95 : 0.1;
    SIDES.forEach(([k, n], i) => {
      rig.turn(`arm${n}`, reach + attack * 1.3 + Math.sin(t * 3 + i * 2) * 0.12, 0, k * (0.1 + attack * 0.3));
      rig.turn(`fore${n}`, 0.2 + reach * 0.35 + Math.sin(t * 2.4 + i) * 0.12);
      rig.turn(`hand${n}`, 0.25 * reach + Math.sin(t * 4 + i * 3) * 0.12);
    });
    for (const eye of this.eyes) eye.material.color.setRGB(0.75, 0.9, 1).multiplyScalar(m.state === 'dead' ? 0 : 1.7);
  }
}

/** The Vodyanoy: the old man of the water in Slavic folklore. Blind down here, with only its pale eyes above the surface. */
export class Vodyanoy {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly rig = rigOf(vodyanoy, skinOf(0xffffff, 34, 0.008));
  private readonly rings: Glow[] = [];
  private up = 0;
  private flinch = 0;

  constructor() {
    this.root.add(this.body);
    this.body.add(this.rig.mesh);
    for (const [k] of SIDES) this.rig.hang('head', ball(0.092, 0xb4c49a, 0.75), [k * 0.245, 1.895, -0.345]);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 28), new THREE.MeshBasicMaterial({ color: 0x9ab88a, transparent: true, opacity: 0.4, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = 2;
      this.root.add(ring);
      this.rings.push(ring);
    }
  }

  hit(): void { this.flinch = 1; }
  far(far: boolean): void { this.rig.far(far); }

  update(m: Monster, dt: number, time: number): void {
    const { rig } = this;
    this.root.position.set(m.x, m.y, m.z);
    this.body.rotation.y = m.yaw;
    this.flinch = Math.max(0, this.flinch - dt * 5);
    const goal = m.state === 'idle' || m.state === 'dead' ? 0 : m.state === 'attack' ? 1 : 0.62;
    this.up += (goal - this.up) * Math.min(1, dt * (goal > this.up ? 9 : 3));
    // At rest only the eyes and the crown of the head are above the water.
    this.body.position.y = -1.42 + this.up * 1.4 + Math.sin(time * 1.4 + m.id) * 0.03 - (m.state === 'dead' ? Math.min(1, m.timer) * 0.9 : 0);
    this.body.rotation.x = this.flinch * 0.3 - (m.moving ? 0.2 : 0);
    const attack = m.state === 'attack' ? 1 - m.timer / 0.5 : 0;
    rig.turn('head', attack * 0.25, Math.sin(time * 0.7 + m.id) * 0.12, 0);
    rig.turn('jaw', -attack * 0.75 - this.up * 0.12 * (1 + Math.sin(time * 2)));
    SIDES.forEach(([k, n], i) => {
      rig.turn(`arm${n}`, 0.2 + attack * 1.3 + Math.sin(time * 6 + i * 3) * (m.moving ? 0.35 : 0.04), 0, k * attack * 0.3);
      rig.turn(`fore${n}`, attack * 0.4 + Math.sin(time * 6 + i * 3 + 1) * (m.moving ? 0.3 : 0.05));
      rig.turn(`hand${n}`, Math.sin(time * 3 + i) * 0.1 + attack * 0.4);
    });
    this.root.visible = m.state !== 'dead' || m.timer < 3;
    this.rings.forEach((ring, i) => {
      const k = (time * (m.moving ? 1.6 : 0.35) + i / 3 + m.id * 0.17) % 1;
      ring.position.y = 0.37;
      ring.scale.setScalar(0.5 + k * (m.moving ? 2 : 1.5));
      ring.material.opacity = (1 - k) * (m.moving ? 0.5 : 0.28);
    });
  }
}

const grit = new THREE.MeshLambertMaterial({ map: grimeTexture([52, 48, 42], 22) });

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
      const bit = new THREE.Mesh(new THREE.TetrahedronGeometry(s), grit);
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
