/** What can be searched: chests, crates, cabinets, weapon cases, and people who did not get any farther. */
import * as THREE from 'three';
import type { Holder, Stash } from '../sim/loot';
import { groza, kuvalda, samovar, skatert } from './arsenal';
import { MAT, box, freeze, glow, rod, v } from './scenery';
import { grimeTexture } from './textures';

const cloth = (rgb: [number, number, number], seed: number) => new THREE.MeshLambertMaterial({ map: grimeTexture(rgb, seed) });
const M = {
  wood: cloth([112, 78, 48], 301), pale: cloth([128, 124, 108], 302), green: cloth([74, 98, 84], 303), blue: cloth([44, 84, 138], 304), inner: cloth([30, 28, 26], 305),
  rubber: cloth([40, 41, 40], 306), glass: new THREE.MeshLambertMaterial({ color: 0x2c3a3a, emissive: 0x0a1212 }), felt: cloth([84, 34, 30], 307),
  suits: [cloth([84, 78, 48], 308), cloth([56, 66, 50], 309), cloth([92, 88, 78], 310)], pack: cloth([62, 48, 30], 311), olive: cloth([62, 68, 40], 312),
};
/** Paint that still catches the light, so that things to search can be made out in dark rooms. */
const CROSS = glow(0xd83a2a, 0.95), MARK = glow(0xe0a03c, 0.8);

/** A box without a top: `size` is the outside, standing on the floor. */
function tray(g: THREE.Object3D, m: THREE.Material, [w, h, d]: [number, number, number], t = 0.03): void {
  box(g, m, [w, t, d], [0, t / 2, 0]);
  for (const s of [-1, 1]) { box(g, m, [t, h, d], [(s * (w - t)) / 2, h / 2, 0]); box(g, m, [w - 2 * t, h, t], [0, h / 2, (s * (d - t)) / 2]); }
  box(g, M.inner, [w - 2 * t, 0.01, d - 2 * t], [0, t + 0.012, 0]);
}
/** Something round and long from one place to another: an arm, a leg, a body. */
function limb(g: THREE.Object3D, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r: number, flat = 1): void {
  const d = b.clone().sub(a), o = new THREE.Mesh(new THREE.CapsuleGeometry(r, d.length(), 6, 14), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
  o.scale.z = flat;
  o.castShadow = o.receiveShadow = true;
  g.add(o);
}
function round(g: THREE.Object3D, m: THREE.Material, r: number, at: THREE.Vector3, scale: [number, number, number] = [1, 1, 1]): void {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), m);
  o.position.copy(at); o.scale.set(...scale); o.castShadow = true;
  g.add(o);
}

/** A hood with a gas mask, looking towards +z. */
function hood(m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  round(g, m, 0.155, v(0, 0.012, -0.025), [1, 1.12, 1.08]);
  // The hood falls onto the shoulders.
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.215, 0.17, 20, 1), m);
  skirt.position.set(0, -0.17, -0.02); skirt.castShadow = true; g.add(skirt);
  round(g, M.rubber, 0.122, v(0, -0.018, 0.058), [0.96, 1.14, 0.86]);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.009, 8, 20), MAT.steel), lens = new THREE.Mesh(new THREE.CircleGeometry(0.037, 20), M.glass);
    for (const o of [rim, lens]) { o.position.set(s * 0.05, 0.022, 0.157); o.rotation.y = s * 0.34; g.add(o); }
    box(g, M.rubber, [0.02, 0.022, 0.15], [s * 0.137, 0.0, 0.0]);
  }
  rod(g, M.rubber, v(0, -0.075, 0.12), v(0, -0.1, 0.195), 0.034, 0.034, 14);
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.085, 18), MAT.olive);
  can.position.set(0, -0.112, 0.225); can.rotation.x = 1.17;
  g.add(can);
  return g;
}
/** The jacket, from the belt up to the shoulders along +y, with its chest towards +z. */
function jacket(m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  round(g, m, 0.2, v(0, 0.02, 0), [1.02, 0.85, 0.82]);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.205, 0.44, 22, 1), m);
  trunk.position.y = 0.24; trunk.scale.z = 0.7; trunk.castShadow = trunk.receiveShadow = true; g.add(trunk);
  round(g, m, 0.235, v(0, 0.44, 0), [1, 0.5, 0.72]);
  for (const s of [-1, 1]) { round(g, m, 0.1, v(s * 0.225, 0.44, 0)); box(g, M.pack, [0.045, 0.5, 0.012], [s * 0.115, 0.27, 0.165], [-0.05, 0, 0]); box(g, M.pack, [0.12, 0.13, 0.06], [s * 0.115, 0.17, 0.165]); }
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.213, 0.213, 0.05, 22, 1), M.pack);
  belt.position.y = 0.035; belt.scale.z = 0.74; g.add(belt);
  box(g, MAT.steel, [0.06, 0.05, 0.015], [0, 0.035, 0.16]);
  return g;
}
/** Somebody in a protective suit. `sits` against a wall behind, or lies on the back. */
function person(n: number, sits: boolean): THREE.Group {
  const g = new THREE.Group(), suit = M.suits[n % M.suits.length], head = hood(suit), body = jacket(suit);
  type P = [number, number, number];
  /** A leg or an arm through three places, with a pad on the joint, and a boot or a glove at the end. */
  const leg = (a: P, b: P, c: P, toe: number) => {
    limb(g, suit, v(...a), v(...b), 0.108); limb(g, suit, v(...b), v(...c), 0.088); round(g, M.pack, 0.1, v(b[0], b[1] + 0.02, b[2] + 0.01), [0.85, 0.9, 0.95]);
    const boot = new THREE.Group(); boot.position.set(...c); boot.rotation.x = toe;
    limb(boot, M.rubber, v(0, 0.07, 0), v(0, 0, 0), 0.093); limb(boot, M.rubber, v(0, -0.01, 0.02), v(0, -0.02, 0.17), 0.066); box(boot, M.rubber, [0.13, 0.03, 0.31], [0, -0.08, 0.07]);
    g.add(boot);
  };
  const arm = (a: P, b: P, c: P) => {
    limb(g, suit, v(...a), v(...b), 0.082); limb(g, suit, v(...b), v(...c), 0.068);
    const d = v(...c).sub(v(...b)).normalize(), at = v(...c).addScaledVector(d, 0.1);
    limb(g, M.rubber, v(...c), at, 0.058, 0.75); limb(g, M.rubber, at, at.clone().addScaledVector(d, 0.075), 0.038, 0.8);
  };
  if (sits) {
    body.position.set(0, 0.17, 0.06); body.rotation.set(-0.3, 0, 0.05);
    head.position.set(0.0, 0.86, -0.04); head.rotation.set(0.5, 0.22, 0.2);
    leg([-0.11, 0.14, 0.1], [-0.2, 0.15, 0.52], [-0.25, 0.12, 0.94], -1.25);
    leg([0.11, 0.14, 0.1], [0.21, 0.5, 0.42], [0.2, 0.17, 0.66], 0);
    arm([-0.26, 0.58, -0.06], [-0.38, 0.32, 0.02], [-0.36, 0.1, 0.24]);
    arm([0.23, 0.6, -0.06], [0.37, 0.4, 0.12], [0.18, 0.3, 0.27]);
  } else {
    body.position.set(0, 0.15, -0.02); body.rotation.set(-1.5, 0, 0.05);
    head.position.set(0.04, 0.17, -0.74); head.rotation.set(-1.4, 0.42, 0.1);
    leg([-0.11, 0.12, 0.06], [-0.18, 0.11, 0.5], [-0.27, 0.12, 0.9], -1.2);
    leg([0.11, 0.12, 0.06], [0.3, 0.36, 0.4], [0.33, 0.15, 0.74], -0.15);
    arm([-0.24, 0.14, -0.46], [-0.5, 0.08, -0.34], [-0.68, 0.07, -0.56]);
    arm([0.24, 0.15, -0.46], [0.38, 0.13, -0.2], [0.17, 0.34, -0.14]);
  }
  g.add(body, head);
  return g;
}
/** The bag of somebody, beside the body. Its flap is what opens. */
function bag(base: THREE.Group, lid: THREE.Group, sits: boolean): void {
  const at: [number, number, number] = sits ? [0.62, 0, 0.12] : [0.72, 0, 0.1], b = new THREE.Group();
  b.position.set(...at); b.rotation.y = -0.4;
  tray(b, M.pack, [0.42, 0.34, 0.26], 0.035);
  box(b, M.pack, [0.26, 0.17, 0.06], [0, 0.13, 0.155]);
  base.add(b);
  lid.position.set(at[0] + 0.05, 0.35, at[2] - 0.12); lid.rotation.y = -0.4;
  box(lid, M.pack, [0.44, 0.04, 0.3], [0, 0.01, 0.13]);
  for (const x of [-0.12, 0.12]) box(lid, MARK, [0.035, 0.045, 0.012], [x, 0.0, 0.285]);
}

/** The part that stays, and the part that opens: how far it turns, and around what. */
interface Shape { base: THREE.Group; lid: THREE.Group; turn: THREE.Vector3 }
const shapes = new Map<string, Shape>();
function shape(key: string, make: (base: THREE.Group, lid: THREE.Group) => THREE.Vector3): Shape {
  let s = shapes.get(key);
  if (!s) {
    const base = new THREE.Group(), lid = new THREE.Group(), turn = make(base, lid), place = new THREE.Group();
    // Joined while it is shut and at home, so that it can turn around its hinge afterwards.
    place.position.copy(lid.position); place.rotation.copy(lid.rotation);
    lid.position.set(0, 0, 0); lid.rotation.set(0, 0, 0);
    place.add(freeze(lid));
    shapes.set(key, (s = { base: freeze(base), lid: place, turn }));
  }
  return s;
}

const MAKE: Partial<Record<Holder, (base: THREE.Group, lid: THREE.Group) => THREE.Vector3>> = {
  chest(g, lid) {
    tray(g, M.pale, [0.82, 0.4, 0.48]);
    box(g, CROSS, [0.2, 0.06, 0.01], [0, 0.22, 0.243]); box(g, CROSS, [0.06, 0.2, 0.01], [0, 0.22, 0.243]);
    for (const x of [-0.27, 0.27]) box(g, MAT.steel, [0.05, 0.09, 0.02], [x, 0.36, 0.246]);
    lid.position.set(0, 0.4, -0.24);
    box(lid, M.pale, [0.84, 0.06, 0.5], [0, 0.03, 0.24]);
    box(lid, CROSS, [0.24, 0.01, 0.075], [0, 0.063, 0.24]); box(lid, CROSS, [0.075, 0.01, 0.24], [0, 0.063, 0.24]);
    return v(-1.85, 0, 0);
  },
  crate(g, lid) {
    tray(g, M.olive, [0.98, 0.42, 0.52], 0.035);
    for (const x of [-0.36, 0.36]) for (const z of [-0.27, 0.27]) box(g, M.wood, [0.08, 0.42, 0.025], [x, 0.21, z]);
    for (const x of [-1, 1]) rod(g, M.pack, v(x * 0.51, 0.27, -0.1), v(x * 0.51, 0.27, 0.1), 0.018);
    box(g, MARK, [0.34, 0.028, 0.008], [0, 0.26, 0.263]); box(g, MARK, [0.2, 0.028, 0.008], [0, 0.2, 0.263]);
    lid.position.set(0, 0.42, -0.26);
    for (let i = 0; i < 4; i++) box(lid, M.olive, [1, 0.03, 0.125], [0, 0.015, 0.07 + i * 0.13]);
    for (const x of [-0.36, 0.36]) box(lid, M.wood, [0.08, 0.025, 0.53], [x, 0.042, 0.265]);
    return v(-1.95, 0, 0);
  },
  toolbox(g, lid) {
    tray(g, M.blue, [0.74, 0.3, 0.4], 0.02);
    for (const x of [-0.24, 0.24]) box(g, MAT.steel, [0.06, 0.08, 0.02], [x, 0.28, 0.206]);
    box(g, glow(0x3c9cf0, 0.8), [0.3, 0.03, 0.008], [0, 0.16, 0.203]);
    lid.position.set(0, 0.3, -0.2);
    box(lid, M.blue, [0.76, 0.05, 0.42], [0, 0.025, 0.2]);
    for (const x of [-0.16, 0.16]) box(lid, MAT.steel, [0.025, 0.07, 0.025], [x, 0.08, 0.2]);
    rod(lid, MAT.steel, v(-0.17, 0.115, 0.2), v(0.17, 0.115, 0.2), 0.016, 0.016, 10);
    return v(-1.8, 0, 0);
  },
  cupboard(g, lid) {
    for (const x of [-0.5, 0.5]) box(g, M.wood, [0.03, 1.86, 0.48], [x, 0.98, -0.03]);
    for (const y of [0.08, 0.5, 0.92, 1.34, 1.9]) box(g, M.wood, [1, 0.03, 0.46], [0, y, -0.03]);
    box(g, M.inner, [1, 1.86, 0.015], [0, 0.98, -0.26]); box(g, M.wood, [0.98, 0.07, 0.42], [0, 0.035, -0.04]);
    box(g, M.wood, [0.49, 1.78, 0.025], [0.25, 0.99, 0.215]); box(g, MARK, [0.02, 0.12, 0.02], [0.04, 0.98, 0.236]);
    for (let i = 0; i < 3; i++) box(g, i % 2 ? M.felt : M.pale, [0.05 + i * 0.012, 0.24, 0.18], [-0.36 + i * 0.08, 0.63, -0.08], [0, 0, i === 2 ? -0.16 : 0]);
    lid.position.set(-0.5, 0, 0.215);
    box(lid, M.wood, [0.49, 1.78, 0.025], [0.25, 0.99, 0]); box(lid, MARK, [0.02, 0.12, 0.02], [0.46, 0.98, 0.021]);
    return v(0, -1.9, 0);
  },
  locker(g, lid) {
    for (const x of [-0.45, 0, 0.45]) box(g, M.green, [0.025, 1.84, 0.48], [x, 0.98, -0.03]);
    for (const y of [0.07, 1.55, 1.9]) box(g, M.green, [0.9, 0.025, 0.48], [0, y, -0.03]);
    box(g, M.inner, [0.9, 1.84, 0.015], [0, 0.98, -0.26]);
    const door = (o: THREE.Group, x: number, z: number) => {
      box(o, M.green, [0.43, 1.78, 0.02], [x, 0.98, z]);
      for (let i = 0; i < 4; i++) box(o, MAT.dark, [0.24, 0.014, 0.006], [x, 1.62 + i * 0.045, z + 0.012]);
      box(o, MARK, [0.09, 0.045, 0.006], [x, 1.5, z + 0.012]); box(o, MAT.steel, [0.03, 0.12, 0.025], [x + 0.16, 1.02, z + 0.02]);
    };
    door(g, 0.225, 0.21);
    for (const x of [-0.4, -0.05]) box(g, MAT.steel, [0.012, 0.012, 0.3], [x, 1.42, -0.03]);
    rod(g, MAT.steel, v(-0.43, 1.42, -0.04), v(-0.02, 1.42, -0.04), 0.01);
    box(g, M.pack, [0.26, 0.6, 0.08], [-0.24, 1.08, -0.08]);
    lid.position.set(-0.45, 0, 0.21);
    door(lid, 0.225, 0);
    return v(0, -2, 0);
  },
  case(g, lid) {
    tray(g, MAT.dark, [1.36, 0.2, 0.46], 0.025);
    box(g, M.felt, [1.3, 0.02, 0.4], [0, 0.05, 0]);
    for (const x of [-0.45, 0.45]) box(g, MARK, [0.07, 0.07, 0.015], [x, 0.18, 0.236]);
    rod(g, MAT.steel, v(-0.1, 0.12, 0.26), v(0.1, 0.12, 0.26), 0.014, 0.014, 8);
    lid.position.set(0, 0.2, -0.23);
    box(lid, MAT.dark, [1.38, 0.09, 0.48], [0, 0.045, 0.23]);
    for (const x of [-0.4, 0, 0.4]) box(lid, MAT.steel, [0.03, 0.02, 0.48], [x, 0.095, 0.23]);
    return v(-1.9, 0, 0);
  },
};

const GUNS = { kuvalda, groza, samovar, skatert };

export class StashView {
  readonly root = new THREE.Group();
  private readonly lid: THREE.Object3D | null = null;
  private readonly turn: THREE.Vector3 = new THREE.Vector3();
  private readonly gun: THREE.Object3D | null = null;
  private wide = 0;

  /** `lid` is what opens on something that is drawn elsewhere: a car. */
  constructor(s: Stash, n: number, lid?: THREE.Object3D) {
    const { kind } = s;
    const parts = kind === 'person' ? shape(`person${n % 3}${s.wall}`, (g, lid) => { g.add(person(n, s.wall)); bag(g, lid, s.wall); return v(-2.1, 0, 0); }) : MAKE[kind] && shape(kind, MAKE[kind]);
    if (parts) {
      this.lid = parts.lid.clone();
      this.turn = parts.turn;
      this.root.add(parts.base.clone(), this.lid);
    }
    if (lid) { this.lid = lid; this.turn = v(-1.25, 0, 0); }
    if (s.only && s.only in GUNS) {
      this.gun = GUNS[s.only as keyof typeof GUNS]().root;
      this.gun.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = false; });
      // On its side: in the case, or on the grass.
      this.gun.rotation.set(0, Math.PI / 2, Math.PI / 2, 'YXZ');
      this.gun.updateMatrixWorld(true);
      const whole = new THREE.Box3();
      // The flash at its muzzle does not count.
      this.gun.traverseVisible((o) => { if (o instanceof THREE.Mesh) whole.expandByObject(o); });
      const mid = whole.getCenter(new THREE.Vector3());
      this.gun.position.set(-mid.x, (kind === 'picnic' ? 0.03 : 0.06) - whole.min.y, -mid.z);
      this.root.add(this.gun);
    }
    this.root.position.set(s.x, s.y, s.z);
    this.root.rotation.y = s.turn;
  }

  update(s: Stash, dt: number): void {
    this.wide += ((s.loot ? 1 : 0) - this.wide) * Math.min(1, dt * 7);
    if (this.lid) this.lid.children[0].rotation.set(this.turn.x * this.wide, this.turn.y * this.wide, this.turn.z * this.wide);
    if (this.gun) this.gun.visible = s.loot?.length !== 0;
  }
}
