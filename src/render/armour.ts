/** The power armour: gauntlets, forearms and the body, as whoever wears it sees them, and the whole of it as others do. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { World } from '../sim/world';
import { Bench, V, worn } from './bench';
import { freeze } from './scenery';
import type { P3, Sculpt } from './sculpt';
import { canvas, type RGB } from './textures';

export type Paints = Record<'olive' | 'steel' | 'dark' | 'chrome' | 'rubber' | 'brass' | 'stripes', THREE.Material>;
/** Something with a wrist or a hip at one end, and an elbow or a knee at the other. */
export interface Arm { wrist: P3; elbow: P3 }

const RUBBER: RGB = [38, 37, 36], SEAM: RGB = [22, 21, 21];
/** The hero's number. The rescue team knows the armour by it. */
const NUMBER = '7';

export function armourPaints(): Paints {
  const stripes = canvas(64, 64, (g) => {
    g.fillStyle = '#8a6412'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#16140f';
    for (const x of [-32, 0, 32, 64]) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 16, 64); g.lineTo(x + 48, 0); g.lineTo(x + 32, 0); g.fill(); }
  }, 71);
  stripes.repeat.set(6, 1);
  const tape = worn(0xffffff, { metal: 0.2, rough: 0.6, rust: 0.6 });
  tape.map = stripes;
  tape.customProgramCacheKey = () => 'worn tape';
  return {
    olive: worn(0x3b4128, { metal: 0.35, rough: 0.5, rust: 0.45 }), steel: worn(0x4a4e50, { rust: 0.3 }), dark: worn(0x1b1c1e, { rough: 0.5, rust: 0.15 }),
    chrome: worn(0xb4b8bb, { metal: 1, rough: 0.16, wear: 0.2, rust: 0 }), rubber: worn(0x141414, { metal: 0, rough: 0.75, under: 0x2c2a28, wear: 0.4, rust: 0 }),
    brass: worn(0x5e4822, { metal: 1, rough: 0.42, under: 0x8a7040, rust: 0.25 }), stripes: tape,
  };
}

/** Bent from thick sheet: like something turned on a lathe, but with flat sides and hard edges. */
export function shell(b: Bench, material: THREE.Material, from: P3, to: P3, profile: [number, number][], sides = 10): THREE.Mesh {
  const m = b.lathe(material, from, to, profile, sides);
  // Half a side further round, so that a flat one lies on top.
  m.geometry = m.geometry.rotateY(Math.PI / sides).toNonIndexed();
  m.geometry.computeVertexNormals();
  return m;
}

const between = (a: P3, b: P3, t: number): P3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as P3;

/** One finger, from the knuckle on: a rubber glove inside, and a steel sleeve over every joint of it. */
export function finger(s: Sculpt, b: Bench, m: Paints, joints: P3[], r: number): void {
  for (let i = 0; i < joints.length - 1; i++) {
    const a = joints[i], c = joints[i + 1], k = r * (1 - i * 0.05), last = i === joints.length - 2;
    s.limb('hand', a, c, k * 0.96, k * 0.9, RUBBER, { soft: 0.01, wet: 0.25 });
    s.limb('hand', a, a, k * 1.05, k * 1.05, SEAM, { soft: 0.006, wet: 0.35 });
    shell(b, i ? m.steel : m.olive, between(a, c, 0.16), between(a, c, last ? 1.22 : 0.86),
      last ? [[0, k * 0.9], [0, k * 1.2], [0.08, k * 1.28], [0.6, k * 1.24], [0.88, k * 1.02], [1, k * 0.6], [1, 0]] : [[0, k * 0.9], [0, k * 1.2], [0.1, k * 1.3], [0.9, k * 1.26], [1, k * 1.16], [1, k * 0.9]], 8);
  }
}

/** The number, sprayed through a stencil. */
let stencil: THREE.MeshStandardMaterial | null = null;
function numberPlate(wide: number, high: number): THREE.Mesh {
  stencil ??= new THREE.MeshStandardMaterial({
    transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, color: 0xb9b196, map: canvas(128, 128, (g) => {
      g.clearRect(0, 0, 128, 128);
      g.fillStyle = '#fff'; g.font = '900 124px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(NUMBER, 64, 70);
      g.globalCompositeOperation = 'destination-out';
      // The bridge that holds a stencil together, and forty years of scratches.
      g.fillRect(0, 74, 128, 4);
      for (let i = 0; i < 90; i++) { const a = i * 2.4, r = (i * 37) % 90; g.globalAlpha = 0.5; g.fillRect(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + (i % 9), 1 + (i % 3)); }
    }, 72),
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(wide, high), stencil);
}

/**
 * A forearm, thick as a thigh: bellows at the wrist, a collar, a shell of bent plate with a slab of armour on it,
 * and beside it the ram that moves the hand. Returns the number that is painted on it, which cannot be merged with the rest.
 */
export function forearm(b: Bench, m: Paints, { wrist, elbow }: Arm, up = new THREE.Vector3(-0.35, 1, 0), side = 1): THREE.Mesh {
  const at = (t: number): P3 => between(wrist, elbow, t), long = V(wrist).distanceTo(V(elbow));
  const folds: [number, number][] = [[0, 0.03]];
  for (let i = 0; i <= 24; i++) folds.push([i / 24, 0.06 + i * 0.0008 + 0.008 * Math.abs(Math.sin((i / 24) * Math.PI * 3))]);
  b.lathe(m.rubber, at(-0.05), at(0.12), folds, 28);
  // The collar on which the hand turns.
  shell(b, m.steel, at(0.07), at(0.13), [[0, 0.06], [0, 0.092], [0.2, 0.1], [0.8, 0.1], [1, 0.092], [1, 0.06]], 16);
  // The cuff is wider than the arm, and hides the joint.
  shell(b, m.olive, at(0.12), at(0.27), [[0, 0.07], [0, 0.114], [0.08, 0.122], [0.7, 0.13], [1, 0.118]]);
  shell(b, m.stripes, at(0.265), at(0.3), [[0, 0.11], [0, 0.1165], [1, 0.118], [1, 0.11]]);
  shell(b, m.dark, at(0.29), at(0.34), [[0, 0.108], [1, 0.11]]);
  shell(b, m.olive, at(0.33), at(0.72), [[0, 0.09], [0, 0.117], [0.05, 0.124], [0.55, 0.142], [0.94, 0.146], [1, 0.138], [1, 0.1]]);
  shell(b, m.steel, at(0.71), at(1.05), [[0, 0.1], [0, 0.128], [0.1, 0.136], [1, 0.15]]);

  const dir = V(elbow).sub(V(wrist)).normalize(), top = up.clone().addScaledVector(dir, -up.dot(dir)).normalize(), out = dir.clone().cross(top).multiplyScalar(-side);
  const turn = new THREE.Matrix4().makeBasis(dir.clone().cross(top).negate(), top, dir);
  const place = (t: number, high: number, aside = 0): P3 => V(at(t)).addScaledVector(top, high).addScaledVector(out, aside).toArray() as P3;
  const slab = (material: THREE.Material, size: P3, t: number, high: number, aside = 0, round = 0.012) =>
    b.add(material, new RoundedBoxGeometry(...size, 3, round), place(t, high, aside)).quaternion.setFromRotationMatrix(turn);
  // The slab on top, on a dark bed, with a step in it and a bolt in each corner.
  slab(m.dark, [0.13, 0.03, long * 0.37], 0.5, 0.128);
  slab(m.olive, [0.15, 0.036, long * 0.34], 0.5, 0.15);
  slab(m.steel, [0.09, 0.024, long * 0.08], 0.375, 0.168, 0, 0.006);
  for (const t of [0.36, 0.64]) for (const k of [-1, 1]) { const p = place(t, 0.166, k * 0.058); b.tube(m.brass, p, V(p).addScaledVector(top, 0.012).toArray() as P3, 0.0095, 6); }
  // The ram: a dark barrel, a bright rod, and an eye at each end.
  for (const [k, high] of [[1, 0.05], [1, -0.03]] as const) {
    const far = 0.158 * k;
    b.tube(m.dark, place(0.4, high, far), place(0.84, high, far), 0.021, 12);
    b.tube(m.steel, place(0.39, high, far), place(0.43, high, far), 0.0265, 12);
    b.tube(m.chrome, place(0.16, high, far - 0.01), place(0.42, high, far), 0.0105, 12);
    slab(m.steel, [0.05, 0.036, 0.05], 0.165, high, far - 0.02, 0.008);
  }
  // Hoses on the other side.
  for (const k of [0, 1]) b.cable(k ? m.rubber : m.dark, [place(0.08, 0.05 - k * 0.04, -0.095), place(0.2, 0.06 - k * 0.04, -0.15), place(0.42, 0.055 - k * 0.04, -0.152), place(0.7, 0.05 - k * 0.04, -0.162), place(0.95, 0.03 - k * 0.04, -0.165)], 0.011);
  const label = numberPlate(0.105, 0.105);
  label.position.set(...place(0.535, 0.1695));
  // The number stands upright for whoever looks along the arm.
  label.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir.clone().cross(top).negate(), dir.clone().negate(), top));
  return label;
}

/** Hip, thigh and shin, in metres. */
const HIP = 0.98, THIGH = 0.47, SHIN = 0.44, ANKLE = 0.15;

function thigh(m: Paints): THREE.Group {
  const b = new Bench(), l = -THIGH;
  shell(b, m.dark, [0, 0.02, 0], [0, l, 0], [[0, 0.1], [1, 0.085]], 12);
  shell(b, m.olive, [0, -0.02, 0], [0, l * 0.86, 0], [[0, 0.1], [0, 0.158], [0.06, 0.168], [0.5, 0.162], [0.94, 0.14], [1, 0.13], [1, 0.09]]);
  // A second plate in front, and the ram on the outside.
  b.block(m.olive, [0.19, 0.25, 0.05], [0, -0.17, -0.15], [0.06, 0, 0], 0.014);
  b.block(m.steel, [0.2, 0.035, 0.05], [0, -0.3, -0.146], undefined, 0.01);
  for (const x of [-0.07, 0.07]) for (const y of [-0.08, -0.25]) b.tube(m.brass, [x, y, -0.17], [x, y, -0.186], 0.011, 6);
  for (const x of [-0.175, 0.175]) { b.tube(m.dark, [x, -0.04, 0.02], [x, -0.26, 0.01], 0.026, 12); b.tube(m.chrome, [x, -0.25, 0.01], [x * 0.85, l, 0], 0.013, 12); }
  // The knee turns with the thigh; its cap covers the gap in front.
  b.tube(m.steel, [-0.15, l, 0], [0.15, l, 0], 0.075, 14);
  b.add(m.steel, new THREE.SphereGeometry(0.135, 9, 6).scale(1, 1.05, 0.8), [0, l + 0.01, -0.09]);
  b.block(m.olive, [0.13, 0.1, 0.05], [0, l + 0.02, -0.185], undefined, 0.016);
  return b.done();
}

function shin(m: Paints): THREE.Group {
  const b = new Bench(), l = -SHIN;
  shell(b, m.dark, [0, 0, 0], [0, l - 0.04, 0], [[0, 0.075], [1, 0.09]], 12);
  shell(b, m.olive, [0, -0.09, 0.01], [0, l + 0.02, 0.01], [[0, 0.09], [0, 0.135], [0.08, 0.148], [0.55, 0.172], [0.95, 0.19], [1, 0.182], [1, 0.12]]);
  b.plate(m.olive, [[-0.13, -0.08], [-0.17, -0.1], [-0.215, l + 0.08], [-0.2, l + 0.03], [-0.14, l + 0.05]], 0.13, 0, 0.012);
  shell(b, m.stripes, [0, l + 0.055, 0.01], [0, l + 0.02, 0.01], [[0, 0.17], [0, 0.192], [1, 0.194], [1, 0.17]]);
  for (const x of [-0.17, 0.17]) { b.tube(m.dark, [x, -0.12, 0.05], [x * 1.12, l + 0.1, 0.06], 0.024, 12); b.cable(m.rubber, [[x * 0.6, 0, 0.1], [x, -0.1, 0.15], [x * 1.05, l * 0.6, 0.17], [x * 0.8, l, 0.12]], 0.014); }
  return b.done();
}

/** The sole lies ANKLE metres below the joint. */
function boot(m: Paints): THREE.Group {
  const b = new Bench();
  b.tube(m.steel, [-0.13, 0, 0.02], [0.13, 0, 0.02], 0.07, 14);
  b.plate(m.olive, [[0.2, -0.1], [0.19, 0.0], [0.06, 0.05], [-0.1, 0.02], [-0.22, -0.045], [-0.3, -0.07], [-0.3, -0.1]], 0.27, 0, 0.022);
  // A cap of steel over the toes, and a sole like a caterpillar track.
  b.plate(m.steel, [[-0.2, -0.105], [-0.2, -0.035], [-0.27, -0.045], [-0.355, -0.08], [-0.365, -0.115]], 0.3, 0, 0.022);
  b.block(m.dark, [0.31, 0.045, 0.58], [0, -0.125, -0.08], undefined, 0.012);
  for (let i = 0; i < 7; i++) b.block(m.rubber, [0.33, 0.03, 0.045], [0, -0.135, 0.17 - i * 0.082], undefined, 0.008);
  for (const x of [-0.1, 0.1]) b.tube(m.brass, [x, -0.05, -0.27], [x, -0.03, -0.275], 0.014, 6);
  b.block(m.steel, [0.3, 0.05, 0.07], [0, -0.03, -0.06], [0.35, 0, 0], 0.012);
  return b.done();
}

/** From the hips to the collar. The helmet is where the eyes are, so nothing is drawn of it. */
function torso(m: Paints): THREE.Group {
  const b = new Bench(), z = 0.36;
  const drum = (material: THREE.Material, y0: number, y1: number, profile: [number, number][], sides = 12) => shell(b, material, [0, y0, z], [0, y1, z], profile, sides).scale.set(1, 1, 0.66);
  drum(m.dark, 0.86, 1.14, [[0, 0.2], [0.1, 0.27], [1, 0.27]]);
  drum(m.steel, 0.95, 1.02, [[0, 0.26], [0, 0.31], [1, 0.31], [1, 0.26]]);
  drum(m.olive, 1.08, 1.5, [[0, 0.26], [0, 0.33], [0.1, 0.36], [0.4, 0.46], [0.62, 0.475], [0.82, 0.44], [1, 0.33], [1, 0.26]]);
  // The collar, in which the helmet turns.
  b.lathe(m.steel, [0, 1.47, z - 0.02], [0, 1.57, z - 0.02], [[0, 0.3], [0.3, 0.3], [0.8, 0.27], [1, 0.25], [1, 0.22], [0.2, 0.22]], 32).scale.set(1, 1, 0.82);
  // Two breast plates and the ridge between them.
  for (const k of [-1, 1]) {
    b.block(m.dark, [0.33, 0.2, 0.05], [k * 0.185, 1.32, z - 0.285], [-0.12, k * -0.32, 0], 0.01);
    b.block(m.olive, [0.3, 0.17, 0.05], [k * 0.18, 1.325, z - 0.31], [-0.12, k * -0.32, 0], 0.007);
    b.block(m.stripes, [0.29, 0.02, 0.012], [k * 0.183, 1.413, z - 0.3], [-0.12, k * -0.32, 0], 0.003);
    for (const x of [0.07, 0.17, 0.27]) b.tube(m.brass, [k * x, 1.405, z - 0.36 + x * 0.3], [k * x, 1.425, z - 0.362 + x * 0.3], 0.0065, 6);
    // Shoulders like the lids of a boiler.
    const dome = shell(b, m.olive, [k * 0.5, 1.36, z], [k * 0.82, 1.5, z], [[0, 0.2], [0, 0.27], [0.12, 0.29], [0.5, 0.26], [0.85, 0.16], [1, 0.05], [1, 0]], 12);
    dome.scale.set(1, 1, 0.95);
    shell(b, m.steel, [k * 0.48, 1.352, z], [k * 0.53, 1.373, z], [[0, 0.26], [0, 0.3], [1, 0.3], [1, 0.26]], 12);
    for (let i = 0; i < 6; i++) { const a = -2.5 + i * 0.5; b.tube(m.brass, [k * 0.55, 1.385 - Math.cos(a) * 0.23, z + Math.sin(a) * 0.23], [k * 0.565, 1.39 - Math.cos(a) * 0.29, z + Math.sin(a) * 0.29], 0.012, 6); }
    // Plates that hang over the hips, and hoses to the pack.
    b.block(m.olive, [0.2, 0.22, 0.045], [k * 0.21, 0.9, z - 0.23], [-0.16, k * -0.22, 0], 0.016);
    b.cable(m.rubber, [[k * 0.16, 1.2, z - 0.3], [k * 0.3, 1.1, z - 0.27], [k * 0.38, 1.12, z - 0.05], [k * 0.36, 1.2, z + 0.2]], 0.02);
  }
  b.block(m.steel, [0.07, 0.24, 0.07], [0, 1.31, z - 0.325], [-0.12, 0, 0], 0.008);
  b.block(m.dark, [0.16, 0.16, 0.06], [0, 0.9, z - 0.22], undefined, 0.016);
  return b.done();
}

interface Leg { thigh: THREE.Group; shin: THREE.Group; boot: THREE.Group; shade: THREE.Mesh }

/** The hero's own body. It is drawn over the world like the weapon, and only while somebody looks down at it. */
export class BodyView {
  readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(74, 1, 0.02, 10);
  private readonly root = new THREE.Group();
  private readonly trunk = new THREE.Group();
  private readonly legs: Leg[] = [];
  private readonly sky = new THREE.HemisphereLight(0xc9b994, 0x3a3830, 2.2);
  private readonly sun = new THREE.DirectionalLight(0xffc890, 2);
  private readonly lamp = new THREE.PointLight(0xffe2b8, 0, 5, 1.2);
  /** What is under water does not show. */
  private readonly surface = new THREE.Plane(new THREE.Vector3(0, 1, 0), 9);
  private reach = 0;
  private readonly way = new THREE.Vector2(0, -1);
  private air = 0;

  constructor(paints: Paints) {
    const m = Object.fromEntries(Object.entries(paints).map(([id, p]) => {
      const own = (p as THREE.MeshStandardMaterial).clone();
      // A copy of a material does not take its shader changes along.
      own.onBeforeCompile = p.onBeforeCompile;
      own.customProgramCacheKey = p.customProgramCacheKey;
      own.clippingPlanes = [this.surface];
      return [id, own];
    })) as unknown as Paints;
    const dark = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, clippingPlanes: [this.surface], map: canvas(64, 64, (g) => {
      const fade = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      fade.addColorStop(0, 'rgba(0,0,0,.75)'); fade.addColorStop(0.5, 'rgba(0,0,0,.45)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
    }, 73) });
    const [t, s, f] = [thigh(m), shin(m), boot(m)];
    for (let i = 0; i < 2; i++) {
      const leg: Leg = { thigh: t.clone(), shin: s.clone(), boot: f.clone(), shade: new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1).rotateX(-Math.PI / 2), dark) };
      this.legs.push(leg);
      this.root.add(leg.thigh, leg.shin, leg.boot, leg.shade);
    }
    this.trunk.add(torso(m));
    this.root.add(this.trunk);
    this.sun.position.set(-0.4, 1, 0.9);
    this.scene.add(this.root, this.sky, this.sun, this.lamp);
    this.scene.traverse((o) => { o.castShadow = o.receiveShadow = false; });
  }

  /** Whether any of it can be in the picture. */
  static seen(pitch: number): boolean { return pitch < -0.42; }

  /** `eye` is the camera that sees the world, `dip` how far the last step has pressed the body down, and `light` how bright it is around the hero. */
  update(w: World, dt: number, eye: THREE.PerspectiveCamera, dip: number, light: number): void {
    const { x, z } = w.drift, fast = Math.min(8.8, Math.hypot(x, z)), walking = fast > 0.4 && !w.ride && !w.trolley?.riding, ease = Math.min(1, dt * 9);
    if (walking) {
      const sin = Math.sin(w.yaw), cos = Math.cos(w.yaw);
      this.way.lerp(new THREE.Vector2(x * cos - z * sin, x * sin + z * cos).divideScalar(fast), ease);
    }
    this.reach += ((walking ? 0.24 + fast * 0.028 : 0) - this.reach) * ease;
    this.air += ((w.airborne ? 1 : 0) - this.air) * ease;
    this.root.rotation.y = w.yaw;
    this.trunk.position.set(Math.sin(w.gait * Math.PI) * 0.03 * (this.reach / 0.4), dip, 0);
    this.trunk.rotation.y = Math.cos(w.gait * Math.PI) * 0.12 * this.reach;
    this.legs.forEach((leg, i) => this.pose(leg, i, w.gait, dip));

    this.surface.constant = w.depth > 0.05 ? -w.depth : 9;
    this.camera.fov = eye.fov;
    this.camera.aspect = eye.aspect;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(eye.position.x - w.x, eye.position.y - w.y, eye.position.z - w.z);
    this.camera.quaternion.copy(eye.quaternion);
    this.sky.intensity = light * 0.55;
    this.sun.intensity = light * 0.5;
    this.scene.environmentIntensity = light * 0.3;
    this.lamp.intensity = w.lamp ? 1.1 : 0;
    this.lamp.position.copy(this.camera.position);
  }

  /** A foot is planted in front, carries the body over it, and is lifted again behind. */
  private pose(leg: Leg, i: number, gait: number, dip: number): void {
    const k = i ? 1 : -1, u = (gait + i) % 2, swing = Math.max(0, u - 1), s = u < 1 ? 1 - 2 * u : -1 + 2 * THREE.MathUtils.smoothstep(swing, 0, 1);
    const lift = Math.sin(swing * Math.PI) * 0.45 * this.reach + this.air * 0.12;
    const ahead = (1 - this.reach * 1.6) * (i ? -0.05 : 0.05);
    const foot = new THREE.Vector3(k * 0.235 + this.way.x * s * this.reach, ANKLE + lift, -0.4 + ahead + this.way.y * s * this.reach);
    const hip = new THREE.Vector3(k * 0.2, HIP + dip, 0.06), line = foot.clone().sub(hip), far = Math.min(line.length(), THIGH + SHIN - 0.004);
    line.normalize();
    // The knee goes forward, as far as thigh and shin need.
    const bend = (THIGH * THIGH - SHIN * SHIN + far * far) / (2 * far), out = Math.sqrt(Math.max(0, THIGH * THIGH - bend * bend));
    const front = new THREE.Vector3(k * 0.12, 0, -1); front.addScaledVector(line, -front.dot(line)).normalize();
    const knee = hip.clone().addScaledVector(line, bend).addScaledVector(front, out), ankle = hip.clone().addScaledVector(line, far);
    this.bone(leg.thigh, hip, knee);
    this.bone(leg.shin, knee, ankle);
    leg.boot.position.copy(ankle);
    // Up on the toes behind, and heel first in front.
    leg.boot.rotation.set(swing ? Math.sin(swing * Math.PI) * (swing < 0.5 ? -0.5 : 0.25) * (this.reach / 0.4) : 0, k * -0.1, 0);
    leg.shade.position.set(foot.x, 0.01, foot.z - 0.08);
    leg.shade.scale.setScalar(1 + lift * 1.5);
    leg.shade.visible = this.air < 0.5;
  }

  private bone(part: THREE.Group, from: THREE.Vector3, to: THREE.Vector3): void {
    const y = from.clone().sub(to).normalize(), z = new THREE.Vector3(0, 0, 1); z.addScaledVector(y, -z.dot(y)).normalize();
    part.position.copy(from);
    part.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
  }

  render(renderer: THREE.WebGLRenderer): void { renderer.render(this.scene, this.camera); }
  /** Prepares the materials, so that the first look down does not stutter. */
  compile(renderer: THREE.WebGLRenderer): void { renderer.compile(this.scene, this.camera); }
}

/** The helmet: a boiler with a slit of thick glass, a filter on each cheek and a lamp beside the brow. Its middle is the neck. */
function helmet(m: Paints, light: THREE.Material): THREE.Group {
  const b = new Bench();
  b.lathe(m.dark, [0, -0.04, 0], [0, 0.06, 0], [[0, 0.17], [1, 0.19]], 24);
  b.lathe(m.olive, [0, 0.03, 0], [0, 0.42, 0], [[0, 0.17], [0, 0.205], [0.08, 0.222], [0.5, 0.226], [0.68, 0.212], [0.84, 0.165], [0.95, 0.09], [1, 0]], 32).scale.set(1, 1, 1.12);
  b.lathe(m.steel, [0, 0.285, 0], [0, 0.312, 0], [[0, 0.2], [0, 0.236], [1, 0.234], [1, 0.2]], 32).scale.set(1, 1, 1.12);
  b.plate(m.steel, [[-0.2, 0.39], [-0.1, 0.43], [0.06, 0.44], [0.2, 0.36], [0.2, 0.33], [0.06, 0.4], [-0.1, 0.39], [-0.2, 0.35]], 0.05, 0, 0.006);
  // The slit, set back under the brow.
  const arc = (r0: number, y: number, high: number, wide: number, material: THREE.Material) => b.add(material, new THREE.CylinderGeometry(r0, r0, high, 24, 1, true, Math.PI - wide / 2, wide).scale(1, 1, 1.12), [0, y, 0]);
  arc(0.236, 0.215, 0.115, 1.9, m.dark); arc(0.24, 0.217, 0.062, 1.66, light);
  b.block(m.olive, [0.3, 0.03, 0.09], [0, 0.29, -0.235], [0.22, 0, 0], 0.01);
  b.block(m.steel, [0.12, 0.13, 0.07], [0, 0.1, -0.235], [-0.15, 0, 0], 0.016);
  for (const y of [0.07, 0.1, 0.13]) b.block(m.dark, [0.085, 0.012, 0.02], [0, y, -0.272], [-0.15, 0, 0], 0.004);
  for (const k of [-1, 1]) { b.tube(m.steel, [k * 0.12, 0.1, -0.17], [k * 0.19, 0.075, -0.29], 0.052, 20); b.tube(m.dark, [k * 0.186, 0.077, -0.283], [k * 0.195, 0.073, -0.298], 0.042, 20); b.cable(m.rubber, [[k * 0.15, 0.05, -0.16], [k * 0.27, -0.02, -0.12], [k * 0.27, -0.1, 0.1], [k * 0.2, -0.12, 0.22]], 0.02); }
  b.tube(m.dark, [0.225, 0.31, -0.02], [0.235, 0.31, -0.17], 0.045, 20); b.tube(light, [0.235, 0.31, -0.168], [0.2355, 0.31, -0.178], 0.036, 20);
  return b.done();
}
/** A closed fist, as seen from some way off. */
function fist(m: Paints, at: P3, turn: P3): THREE.Group {
  const b = new Bench();
  b.block(m.olive, [0.13, 0.05, 0.12], [0, 0.045, 0], undefined, 0.016);
  for (let i = 0; i < 4; i++) { const x = -0.05 + i * 0.034; b.tube(m.steel, [x, 0.035, -0.06], [x, -0.025, -0.075], 0.017, 10); b.tube(m.rubber, [x, -0.03, -0.075], [x, -0.05, -0.02], 0.016, 10); }
  b.tube(m.steel, [-0.075, 0.02, 0], [-0.05, -0.045, -0.04], 0.019, 10);
  const g = b.done(); g.position.set(...at); g.rotation.set(...turn);
  return g;
}
/** The hero as others see them, standing with the right hand on a grip beside them. They look towards minus z, and their soles are at 0. */
export function wearer(): THREE.Group {
  // There is nothing for metal to mirror out there, so these paints are duller than those of the hands, and carry a little light of the sky.
  const plain = (color: number, more = {}) => { const w = worn(color, { metal: 0.12, rough: 0.55, under: 0xa8a69a, rust: 0.55, ...more }); w.emissive.setHex(color); w.emissiveIntensity = 0.28; return w; };
  const stripes = plain(0xffffff); stripes.map = (armourPaints().stripes as THREE.MeshStandardMaterial).map; stripes.emissiveIntensity = 0; stripes.customProgramCacheKey = () => 'worn tape';
  const m: Paints = { olive: plain(0x62683a), steel: plain(0x6c6e6a), dark: plain(0x242526, { wear: 0.4 }), chrome: plain(0xb4b4ae), rubber: plain(0x1a1a1a, { wear: 0.2 }), brass: plain(0x8a6c34), stripes };
  const light = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a3a).multiplyScalar(1.15) }), all = new THREE.Group();
  const HIPS = THIGH + SHIN + ANKLE - 0.012, body = torso(m); body.position.set(0, HIPS - HIP, -0.36);
  const head = helmet(m, light); head.position.set(0, 1.56 + HIPS - HIP, -0.02); head.rotation.set(0.1, 0.5, 0);
  all.add(body, head);
  for (const [k, ahead] of [[-1, 0.16], [1, -0.1]]) {
    const leg = new THREE.Group(), low = new THREE.Group(), foot = boot(m), t = thigh(m);
    leg.position.set(k * 0.19, HIPS, 0); leg.rotation.set(ahead, 0, k * 0.07); low.position.y = -THIGH; low.rotation.x = -ahead * 0.4; foot.position.y = -SHIN; foot.rotation.set(-ahead * 0.6, k * -0.12, k * -0.07);
    low.add(shin(m), foot); leg.add(t, low); all.add(leg);
  }
  // One arm reaches for the grip, the other hangs.
  for (const [elbow, wrist, turn] of [[[0.92, 1.24, 0.02], [1.13, 1.55, -0.24], [0.5, 0, 1.45]], [[-0.84, 1.12, 0.06], [-0.86, 0.76, -0.1], [1.3, 0, 0]]] as P3[][]) {
    const b = new Bench(), shoulder: P3 = [Math.sign(elbow[0]) * 0.62, 1.46, 0];
    shell(b, m.dark, shoulder, elbow, [[0, 0.11], [1, 0.1]], 12); shell(b, m.olive, between(shoulder, elbow, 0.25), between(shoulder, elbow, 0.9), [[0, 0.1], [0, 0.135], [0.5, 0.142], [1, 0.128], [1, 0.1]]);
    b.add(m.steel, new THREE.SphereGeometry(0.125, 14, 10), elbow);
    const number = forearm(b, m, { wrist, elbow }, new THREE.Vector3(Math.sign(elbow[0]), 0.2, -0.3), Math.sign(elbow[0])), reach = V(wrist).sub(V(elbow)).normalize();
    all.add(b.done(), number, fist(m, V(wrist).addScaledVector(reach, 0.09).toArray() as P3, turn));
  }
  return freeze(all);
}
