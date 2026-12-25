import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { World } from '../sim/world';
import { ARMS, type WeaponId } from '../sim/weapons';
import { groza, kuvalda, samovar, skatert, type Gun } from './arsenal';
import { Bench, V, worn } from './bench';
import { glow } from './scenery';
import { Sculpt, skinOf, type P3 } from './sculpt';
import type { RGB } from './textures';

const RUBBER: RGB = [50, 48, 45], SEAM: RGB = [30, 29, 28];

/** The left forearm: as it holds a weapon, and as the open hand is modelled. */
const HOLD: Arm = { wrist: [-0.11, -0.16, -0.31], elbow: [-0.4, -0.56, 0.34] }, OPEN: Arm = { wrist: [0, -0.005, 0.1], elbow: [0, -0.2, 1] };
interface Arm { wrist: P3; elbow: P3 }

/** Where the open hand has to be, seen from the weapon, for its forearm to lie where the holding one does, with the palm up. */
const GRIP = (() => {
  const basis = ({ wrist, elbow }: Arm, back: THREE.Vector3) => {
    const z = V(elbow).sub(V(wrist)).normalize(), x = back.clone().cross(z).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
  };
  const turn = basis(HOLD, new THREE.Vector3(-0.8, -0.6, 0)).multiply(basis(OPEN, new THREE.Vector3(0, 1, 0)).invert());
  return { turn, at: V(HOLD.wrist).sub(V(OPEN.wrist).applyQuaternion(turn)) };
})();

/** One finger: three joints from the knuckle, bent as given. */
function finger(s: Sculpt, joints: P3[], r: number): void {
  for (let i = 0; i < joints.length - 1; i++) {
    s.limb('hand', joints[i], joints[i + 1], r * (1 - i * 0.07), r * (0.95 - i * 0.07), RUBBER, { soft: 0.012, wet: 0.25 });
    // A ring of padding at every joint.
    s.limb('hand', joints[i], joints[i], r * 1.13, r * 1.13, SEAM, { soft: 0.008, wet: 0.35 });
  }
}

/** The gun and gauntlets, drawn in their own small scene on top of the world. */
export class WeaponView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
  /** Moves with every step and shot: the gauntlets and whichever weapon is out. */
  private readonly gun = new THREE.Group();
  private readonly rifle = new THREE.Group();
  private readonly others: Record<Exclude<WeaponId, 'gvozd'>, Gun>;
  private shown: WeaponId = 'gvozd';
  private lowered = 0;
  private readonly magazine = new THREE.Group();
  /** The left arm exists twice, holding the weapon and open. Only one of the two is ever visible. */
  private readonly holding = new THREE.Group();
  private readonly hand = new THREE.Group();
  private readonly coils: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly flash: THREE.Mesh;
  private readonly flashLight = new THREE.PointLight(0xffc080, 0, 4);
  private readonly ambient = new THREE.HemisphereLight(0xc9b994, 0x3a3830, 2.2);
  private recoil = 0;
  private throwing = 0;
  private bob = 0;

  constructor() {
    const steel = worn(0x34383b), dark = worn(0x17181a, { rough: 0.5, rust: 0.12 }), copper = worn(0xa85a2c, { metal: 1, rough: 0.34, under: 0xe0965c, rust: 0.1 });
    const brass = worn(0x5e4822, { metal: 1, rough: 0.42, under: 0x8a7040, rust: 0.25 }), wood = worn(0x6e3a1c, { metal: 0, rough: 0.5, under: 0x9c6a3e, wear: 0.6, rust: 0, grain: 1 });
    const olive = worn(0x2c301d, { metal: 0.1, rough: 0.62, rust: 0.3 }), rubber = worn(0x131313, { metal: 0, rough: 0.75, under: 0x2c2a28, wear: 0.4, rust: 0 });
    const red = worn(0x7a1d14, { metal: 0, rough: 0.55, under: 0x3a1a14, wear: 0.4, rust: 0 }), cream = worn(0x4a412b, { metal: 0.05, rough: 0.7, rust: 0.4 });
    const g = this.rifle, b = new Bench();
    this.gun.add(g);

    // The receiver, milled from one piece, with a stamped cover on top.
    b.plate(steel, [[-0.27, -0.05], [-0.27, 0.045], [-0.2, 0.06], [0.27, 0.06], [0.31, 0.03], [0.31, -0.045], [0.24, -0.075], [0.02, -0.075], [-0.03, -0.085], [-0.2, -0.085]], 0.105);
    b.lathe(dark, [0, 0.052, 0.29], [0, 0.052, -0.2], [[0, 0], [0, 0.03], [0.015, 0.045], [0.2, 0.046], [0.215, 0.05], [0.235, 0.05], [0.25, 0.046], [0.42, 0.046], [0.435, 0.05], [0.455, 0.05], [0.47, 0.046], [0.64, 0.046], [0.655, 0.05], [0.675, 0.05], [0.69, 0.046], [0.985, 0.045], [1, 0.03], [1, 0]]);
    b.block(steel, [0.07, 0.05, 0.03], [0, 0.03, 0.315]);
    // The slot where the bolt runs, the handle, and rivets on the side that faces the player.
    b.block(dark, [0.012, 0.028, 0.2], [0.05, 0.035, 0.02]);
    b.lathe(steel, [0.05, 0.036, -0.03], [0.13, 0.044, -0.03], [[0, 0.011], [0.7, 0.011], [0.72, 0.016], [0.95, 0.017], [1, 0.01], [1, 0]], 16);
    for (const [z, y] of [[-0.23, 0.03], [-0.23, -0.055], [-0.05, -0.058], [0.1, -0.052], [0.26, 0.01], [0.27, -0.03]]) b.tube(brass, [-0.05, y, z], [-0.0575, y, z], 0.0085, 12);
    b.plate(dark, [[0.03, -0.005], [0.2, 0.006], [0.215, -0.008], [0.2, -0.022], [0.03, -0.018]], 0.014, -0.058, 0.004);
    b.tube(steel, [-0.05, -0.008, 0.19], [-0.07, -0.008, 0.19], 0.016, 16);

    // Two capacitors feed the coils. The gauge between them shows that there is still something in them.
    for (const [z0, z1] of [[-0.02, -0.17], [-0.185, -0.335]]) {
      b.lathe(cream, [-0.082, 0.045, z0], [-0.082, 0.045, z1], [[0, 0], [0, 0.024], [0.03, 0.029], [0.97, 0.029], [1, 0.024], [1, 0]], 24);
      for (const t of [0.12, 0.88]) b.lathe(brass, [-0.082, 0.045, z0 + (z1 - z0) * (t - 0.035)], [-0.082, 0.045, z0 + (z1 - z0) * (t + 0.035)], [[0, 0.029], [0.05, 0.032], [0.95, 0.032], [1, 0.029]], 24);
      b.block(steel, [0.05, 0.012, 0.02], [-0.06, 0.016, (z0 + z1) / 2]);
    }
    b.lathe(brass, [-0.05, -0.02, -0.12], [-0.078, -0.02, -0.12], [[0, 0.034], [0.8, 0.034], [1, 0.031], [1, 0.026], [0.85, 0.025]], 28);
    b.tube(cream, [-0.06, -0.02, -0.12], [-0.072, -0.02, -0.12], 0.026, 24);
    b.block(red, [0.003, 0.021, 0.0035], [-0.0735, -0.012, -0.125], [0.5, 0, 0], 0.001);
    b.cable(red, [[-0.082, 0.045, -0.335], [-0.085, 0.05, -0.39], [-0.07, 0.075, -0.46], [-0.05, 0.085, -0.54], [-0.04, 0.066, -0.6]], 0.008);
    b.cable(rubber, [[-0.082, 0.03, -0.335], [-0.094, 0.02, -0.4], [-0.08, 0.03, -0.5], [-0.055, 0.04, -0.6]], 0.008);
    b.cable(rubber, [[-0.082, 0.045, -0.015], [-0.085, 0.045, 0.05], [-0.07, 0.03, 0.12], [-0.055, 0.0, 0.14]], 0.007);

    // Sights.
    b.plate(dark, [[-0.2, 0.09], [-0.2, 0.12], [-0.24, 0.13], [-0.31, 0.105], [-0.31, 0.08]], 0.05, 0, 0.005);
    for (const x of [-0.016, 0.016]) b.block(dark, [0.013, 0.024, 0.014], [x, 0.14, -0.215], undefined, 0.003);
    b.plate(dark, [[-1.0, 0.05], [-1.015, 0.115], [-1.035, 0.115], [-1.06, 0.05]], 0.022, 0, 0.004);
    b.tube(dark, [0, 0.11, -1.025], [0, 0.155, -1.025], 0.0055, 10);
    b.add(dark, new THREE.TorusGeometry(0.03, 0.005, 8, 24), [0, 0.142, -1.025]);

    // Wooden handguard with cooling slots, held by two steel bands.
    const guard = b.lathe(wood, [0, -0.012, -0.27], [0, -0.012, -0.585], [[0, 0], [0, 0.05], [0.04, 0.06], [0.3, 0.068], [0.6, 0.066], [0.95, 0.056], [1, 0.048], [1, 0]], 32);
    guard.scale.set(1, 1, 1.08);
    for (const z of [-0.285, -0.565]) b.lathe(steel, [0, -0.012, z + 0.011], [0, -0.012, z - 0.011], [[0, 0.055], [0.1, 0.064], [0.9, 0.064], [1, 0.055]], 32);
    for (let i = 0; i < 4; i++) for (const k of [-1, 1]) b.block(dark, [0.012, 0.014, 0.045], [k * 0.053, 0.033, -0.34 - i * 0.06], [0, 0, k * 0.75], 0.006);

    // Barrel, windings and the rails that hold them.
    b.tube(dark, [0, 0.03, -0.55], [0, 0.03, -1.12], 0.021, 20);
    for (let i = 0; i < 6; i++) {
      const z = -0.6 - i * 0.082;
      // Every turn of the copper wire is there.
      const wire: [number, number][] = [[0, 0.02]];
      for (let k = 0; k <= 30; k++) wire.push([k / 30, 0.048 + 0.0045 * Math.abs(Math.sin((k / 30) * Math.PI * 5))]);
      wire.push([1, 0.02]);
      b.lathe(copper, [0, 0.03, z + 0.02], [0, 0.03, z - 0.02], wire, 30);
      for (const e of [0.022, -0.022]) b.lathe(dark, [0, 0.03, z + e + 0.003], [0, 0.03, z + e - 0.003], [[0, 0.02], [0, 0.054], [0.5, 0.057], [1, 0.054], [1, 0.02]], 30);
    }
    for (const a of [0.5, 2.64, 4.71]) b.tube(steel, [Math.cos(a) * 0.063, 0.03 + Math.sin(a) * 0.063, -0.575], [Math.cos(a) * 0.063, 0.03 + Math.sin(a) * 0.063, -1.05], 0.0065, 10);
    b.lathe(steel, [0, 0.03, -1.035], [0, 0.03, -1.17], [[0, 0.02], [0, 0.064], [0.06, 0.07], [0.16, 0.07], [0.22, 0.045], [0.3, 0.036], [0.42, 0.036], [0.45, 0.044], [0.58, 0.044], [0.61, 0.036], [0.7, 0.036], [0.73, 0.044], [0.94, 0.044], [1, 0.038], [1, 0.024], [0.75, 0.022]], 30);
    // Grip, trigger and its guard.
    b.plate(rubber, [[0.13, -0.06], [0.22, -0.07], [0.285, -0.24], [0.26, -0.265], [0.2, -0.255]], 0.062, 0, 0.016);
    b.cable(steel, [[0, -0.075, -0.02], [0, -0.13, 0.0], [0, -0.145, 0.06], [0, -0.13, 0.13], [0, -0.09, 0.14]], 0.006);
    b.cable(dark, [[0, -0.07, 0.07], [0, -0.1, 0.055], [0, -0.12, 0.065]], 0.006);
    g.add(b.done());

    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.034, 28, 1, true).rotateX(Math.PI / 2), glow(0x3aa8ff));
      c.position.set(0, 0.03, -0.641 - i * 0.082);
      g.add(c);
      this.coils.push(c);
    }

    const m = this.magazine, clip = new Bench();
    m.position.set(0, -0.15, -0.12);
    clip.plate(dark, [[-0.062, 0.08], [0.062, 0.08], [0.066, -0.02], [0.05, -0.12], [0.02, -0.21], [-0.1, -0.17], [-0.072, -0.08]], 0.062, 0, 0.01);
    for (const x of [-0.032, 0.032]) for (const k of [0, 1]) clip.plate(steel, [[-0.03 + k * 0.045, 0.05], [-0.018 + k * 0.045, 0.05], [-0.014 + k * 0.045, -0.04], [-0.04 + k * 0.04, -0.15], [-0.052 + k * 0.04, -0.145], [-0.026 + k * 0.045, -0.04]], 0.008, x, 0.003);
    for (let i = 0; i < 6; i++) clip.tube(brass, [-0.034, 0.04 - i * 0.022, 0.045], [-0.041, 0.04 - i * 0.022, 0.045], 0.008, 10);
    m.add(clip.done());
    g.add(m);

    // The right glove holds the grip, the left one carries the handguard.
    const cloth = skinOf(0xffffff, 190, 0.0012), right = new Sculpt(61).bone('hand', null, [0, 0, 0]).piece(0.0095);
    right.limb('hand', [0.036, -0.1, 0.235], [0.042, -0.19, 0.27], 0.045, 0.042, RUBBER, { wet: 0.2, soft: 0.03 })
      .limb('hand', [0.03, -0.14, 0.27], [0.06, -0.21, 0.37], 0.05, 0.05, RUBBER, { wet: 0.2, soft: 0.03 })
      .limb('hand', [0.01, -0.085, 0.265], [-0.02, -0.09, 0.27], 0.035, 0.03, RUBBER, { wet: 0.2, soft: 0.03 });
    finger(right, [[-0.018, -0.095, 0.265], [-0.052, -0.098, 0.215], [-0.054, -0.108, 0.155]], 0.021);
    finger(right, [[0.062, -0.1, 0.2], [0.05, -0.092, 0.12], [0.022, -0.098, 0.066]], 0.02);
    for (let i = 0; i < 3; i++) finger(right, [[0.066, -0.14 - i * 0.04, 0.215 + i * 0.014], [0.055, -0.142 - i * 0.04, 0.135 + i * 0.016], [-0.005, -0.144 - i * 0.04, 0.118 + i * 0.016], [-0.046, -0.146 - i * 0.038, 0.15 + i * 0.016]], 0.0205);
    this.gun.add(new THREE.Mesh(right.skin().done().geometry, cloth));

    const left = new Sculpt(62).bone('hand', null, [0, 0, 0]).piece(0.0095);
    left.limb('hand', [-0.035, -0.105, -0.37], [-0.03, -0.108, -0.5], 0.042, 0.038, RUBBER, { wet: 0.2, soft: 0.03 })
      .limb('hand', [-0.06, -0.11, -0.4], [-0.115, -0.165, -0.3], 0.047, 0.05, RUBBER, { wet: 0.2, soft: 0.03 });
    finger(left, [[-0.08, -0.09, -0.375], [-0.092, -0.035, -0.425], [-0.082, 0.004, -0.475]], 0.022);
    for (let i = 0; i < 4; i++) finger(left, [[-0.03, -0.112, -0.375 - i * 0.043], [0.04, -0.105, -0.385 - i * 0.043], [0.086, -0.05, -0.39 - i * 0.043], [0.076, 0.004, -0.392 - i * 0.043]], 0.0205);
    this.holding.add(new THREE.Mesh(left.skin().done().geometry, cloth));

    const armour = new Bench(), leftArmour = new Bench();
    this.sleeve(armour, { olive, steel, rubber, brass }, [0.055, -0.2, 0.36], [0.2, -0.46, 0.98]);
    this.sleeve(leftArmour, { olive, steel, rubber, brass }, HOLD.wrist, HOLD.elbow);
    // Plates on the backs of the hands and the knuckles.
    armour.block(olive, [0.03, 0.085, 0.09], [0.088, -0.16, 0.265], [-0.25, 0.15, -0.1], 0.012);
    leftArmour.block(olive, [0.022, 0.05, 0.1], [-0.108, -0.115, -0.37], [0.2, -0.45, 0.5], 0.01);
    leftArmour.block(olive, [0.018, 0.034, 0.04], [-0.112, -0.055, -0.41], [0.55, 0, 0.25], 0.008);
    for (let i = 0; i < 3; i++) armour.block(olive, [0.016, 0.03, 0.05], [0.084, -0.14 - i * 0.04, 0.175 + i * 0.015], undefined, 0.008);
    this.holding.add(leftArmour.done());
    this.gun.add(armour.done(), this.holding);
    this.others = { kuvalda: kuvalda(), groza: groza(), samovar: samovar(), skatert: skatert() };
    for (const other of Object.values(this.others)) { other.root.visible = false; this.gun.add(other.root); }
    this.flash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 2), glow(0xbfe4ff, 3));
    this.flash.position.set(0, 0.03, -1.22);
    this.flash.scale.set(1, 1, 2.6);
    g.add(this.flash);

    // The left hand again, open, for throwing bolts. It takes the place of the one that holds the weapon.
    const open = new Sculpt(63).bone('hand', null, [0, 0, 0]).piece(0.0095), shell = new Bench();
    open.limb('hand', [0, 0, 0.07], [0, 0, -0.03], 0.05, 0.05, RUBBER, { wet: 0.2, soft: 0.03, scale: [1.25, 0.75, 1] });
    for (let i = 0; i < 4; i++) finger(open, [[-0.054 + i * 0.036, 0.004, -0.06], [-0.058 + i * 0.038, 0.01, -0.125], [-0.054 + i * 0.036, -0.03, -0.165], [-0.05 + i * 0.034, -0.07, -0.16]], 0.0205);
    finger(open, [[0.06, -0.01, 0.03], [0.085, -0.04, -0.03], [0.06, -0.07, -0.08]], 0.022);
    this.sleeve(shell, { olive, steel, rubber, brass }, OPEN.wrist, OPEN.elbow);
    shell.block(olive, [0.11, 0.022, 0.1], [0, 0.042, 0.01], [0.08, 0, 0], 0.01);
    this.hand.add(new THREE.Mesh(open.skin().done().geometry, cloth), shell.done());

    const key = new THREE.DirectionalLight(0xffc890, 2);
    key.position.set(-1, 2, 0.5);
    this.flashLight.position.set(0.25, 0, -1.3);
    this.gun.scale.setScalar(0.62);
    this.hand.scale.setScalar(0.62);
    this.scene.add(this.gun, this.hand, this.ambient, key, this.flashLight);
    this.scene.traverse((o) => { o.castShadow = o.receiveShadow = false; });
  }

  /** An armoured forearm, from the wrist to the elbow. */
  private sleeve(b: Bench, m: Record<'olive' | 'steel' | 'rubber' | 'brass', THREE.Material>, wrist: P3, elbow: P3): void {
    const at = (t: number): P3 => [0, 1, 2].map((i) => wrist[i] + (elbow[i] - wrist[i]) * t) as P3;
    // Rubber folds at the wrist, then two shells that slide into each other.
    const folds: [number, number][] = [[0, 0.03]];
    for (let i = 0; i <= 24; i++) folds.push([i / 24, 0.054 + i * 0.0006 + 0.007 * Math.abs(Math.sin((i / 24) * Math.PI * 4))]);
    b.lathe(m.rubber, at(-0.03), at(0.18), folds, 32);
    b.lathe(m.steel, at(0.15), at(0.2), [[0, 0.055], [0, 0.074], [0.2, 0.079], [0.8, 0.079], [1, 0.074]], 36);
    b.lathe(m.olive, at(0.19), at(0.58), [[0, 0.06], [0, 0.078], [0.04, 0.084], [0.5, 0.093], [0.9, 0.1], [0.94, 0.106], [1, 0.106], [1, 0.09]], 36);
    b.lathe(m.olive, at(0.56), at(1), [[0, 0.08], [0, 0.094], [0.1, 0.1], [1, 0.118]], 36);
    // A raised rib with screws, on the side that shows.
    const dir = V(elbow).sub(V(wrist)).normalize(), up = new THREE.Vector3(-0.35, 1, 0).addScaledVector(dir, -new THREE.Vector3(-0.35, 1, 0).dot(dir)).normalize(), side = dir.clone().cross(up);
    const rib = new RoundedBoxGeometry(0.05, 0.03, V(wrist).distanceTo(V(elbow)) * 0.3, 3, 0.011), mid = V(at(0.38)).addScaledVector(up, 0.088);
    const turn = new THREE.Matrix4().makeBasis(side.negate(), up, dir);
    b.add(m.olive, rib, mid.toArray()).quaternion.setFromRotationMatrix(turn);
    for (const t of [0.27, 0.49]) {
      const p = V(at(t)).addScaledVector(up, 0.1);
      b.tube(m.brass, p.toArray(), p.clone().addScaledVector(up, 0.008).toArray(), 0.011, 6);
    }
  }

  /** Something for the metal to reflect: a dull bright sky, a dark ground and a low sun. */
  reflect(renderer: THREE.WebGLRenderer): void {
    const room = new THREE.Scene(), sky = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; void main() { vec3 n = normalize(d);
        vec3 c = mix(vec3(0.85, 0.66, 0.4), vec3(0.42, 0.44, 0.42), smoothstep(0.0, 0.8, n.y));
        c = mix(vec3(0.07, 0.055, 0.04), c, smoothstep(-0.12, 0.06, n.y));
        gl_FragColor = vec4(c + vec3(7.0, 4.4, 2.0) * smoothstep(0.93, 0.99, dot(n, normalize(vec3(-0.55, 0.6, 0.45)))), 1.0); }`,
    }));
    room.add(sky);
    const maker = new THREE.PMREMGenerator(renderer);
    this.scene.environment = maker.fromScene(room, 0.03).texture;
    maker.dispose();
    sky.geometry.dispose();
    sky.material.dispose();
  }

  shot(): void { this.recoil = 1; }
  /** A place in the world that `camera` sees exactly where the end of the barrel is drawn. */
  muzzle(camera: THREE.Camera): THREE.Vector3 {
    const [x, y, z] = this.shown === 'gvozd' ? [0, 0.03, -1.2] : this.others[this.shown].muzzle;
    this.gun.updateWorldMatrix(true, false);
    const seen = this.gun.localToWorld(new THREE.Vector3(x, y, z)).project(this.camera).setZ(0.5).unproject(camera);
    return seen.sub(camera.position).setLength(1.3).add(camera.position);
  }
  thrown(): void { this.throwing = 1; }

  /** The left hand lets go of the weapon, throws, and takes hold again. Call it after the weapon has moved. */
  private pose(): void {
    const t = 1 - this.throwing, { smoothstep, lerp } = THREE.MathUtils;
    this.hand.visible = this.throwing > 0;
    this.holding.visible = !this.hand.visible;
    if (!this.hand.visible) return;
    this.gun.updateMatrix();
    const away = smoothstep(t, 0, 0.3) * (1 - smoothstep(t, 0.5, 1)), flick = smoothstep(t, 0.12, 0.5);
    const from = GRIP.at.clone().applyMatrix4(this.gun.matrix), turn = this.gun.quaternion.clone().multiply(GRIP.turn);
    this.hand.position.copy(from).lerp(new THREE.Vector3(-0.2, lerp(-0.1, -0.17, flick), lerp(-0.95, -1.12, flick)), away);
    this.hand.quaternion.copy(turn).slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(lerp(1, 0.42, flick), -0.2, 0)), away);
  }

  update(w: World, dt: number, indoors: boolean): void {
    // The old weapon goes down, and the new one comes up.
    const away = w.weapon !== this.shown;
    this.lowered = Math.max(0, Math.min(1, this.lowered + (away ? 1 : -1) * dt * 5.5));
    if (away && this.lowered >= 1) {
      this.shown = w.weapon;
      this.rifle.visible = this.shown === 'gvozd';
      for (const [id, { root }] of Object.entries(this.others)) root.visible = id === this.shown;
      this.recoil = 0;
    }
    const other = this.shown === 'gvozd' ? null : this.others[this.shown], heavy = other?.kick ?? 1;
    this.recoil = Math.max(0, this.recoil - (dt * 5) / Math.max(1, heavy * 0.7));
    this.throwing = Math.max(0, this.throwing - dt * 2.2);
    this.bob += w.speed * dt * 1.25;
    const move = Math.min(1, w.speed / 5);
    const kick = this.recoil * this.recoil;
    const reload = w.reloading > 0 ? Math.sin((1 - w.reloading / ARMS[w.weapon].reload) * Math.PI) : 0;
    this.gun.position.set(
      0.3 + Math.sin(this.bob) * 0.022 * move,
      -0.25 - Math.abs(Math.cos(this.bob)) * 0.025 * move - reload * 0.16 - this.lowered * 0.62 + (w.sprinting ? -0.07 : 0),
      -0.82 + kick * 0.13 * heavy,
    );
    this.gun.rotation.set(kick * 0.13 * heavy + reload * 0.5 - this.lowered * 0.7 - (w.sprinting ? 0.18 : 0), 0.09 + (w.sprinting ? 0.35 : 0), -reload * 0.45);
    this.magazine.position.y = -0.15 - (w.reloading > 0 ? Math.max(0, reload - 0.4) * 0.9 : 0);
    this.pose();
    if (other) other.update(w, dt, kick, reload);
    this.flash.visible = !other && this.recoil > 0.72;
    this.flash.rotation.z = this.recoil * 40;
    this.flashLight.color.set(other?.light ?? 0xffc080);
    this.flashLight.intensity = this.recoil > 0.6 ? 5 : 0;
    this.coils.forEach((c, i) => {
      const lit = i < Math.ceil((w.arms.gvozd.magazine / ARMS.gvozd.magazine) * this.coils.length);
      c.material.color.set(0x3aa8ff).multiplyScalar(lit ? 1.6 + kick * 4 : 0.08);
    });
    const light = indoors ? 0.7 : 2.2;
    this.ambient.intensity += (light - this.ambient.intensity) * Math.min(1, dt * 5);
    this.scene.environmentIntensity = this.ambient.intensity * 0.4;
  }
}
