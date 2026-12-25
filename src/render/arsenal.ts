import * as THREE from 'three';
import { ARMS } from '../sim/weapons';
import type { World } from '../sim/world';
import { Bench, worn } from './bench';
import { glow } from './scenery';
import type { P3 } from './sculpt';

/**
 * The weapons besides the rifle. All are held in the same way, so the gauntlets of weapon.ts fit each of them: a grip at
 * z = 0.2 and something round, 13 cm thick, to hold between z = -0.35 and -0.56. The barrel points towards minus z.
 */
export interface Gun {
  root: THREE.Group;
  muzzle: P3;
  /** Colour of its flash, and how hard it kicks compared with the rifle. */
  light: number;
  kick: number;
  /** How much farther right and higher than the rifle it is held. */
  held?: [number, number];
  update(w: World, dt: number, kick: number, reload: number): void;
}

const paints = () => ({
  steel: worn(0x34383b), dark: worn(0x17181a, { rough: 0.5, rust: 0.12 }), rusty: worn(0x3a3230, { rough: 0.6, rust: 0.9 }),
  brass: worn(0x5e4822, { metal: 1, rough: 0.42, under: 0x8a7040, rust: 0.25 }), copper: worn(0xa85a2c, { metal: 1, rough: 0.34, under: 0xe0965c, rust: 0.1 }),
  wood: worn(0x6e3a1c, { metal: 0, rough: 0.5, under: 0x9c6a3e, wear: 0.6, rust: 0, grain: 1 }), rubber: worn(0x131313, { metal: 0, rough: 0.75, under: 0x2c2a28, wear: 0.4, rust: 0 }),
  yellow: worn(0x54420c, { metal: 0.1, rough: 0.6, rust: 0.7 }), red: worn(0x7a1d14, { metal: 0, rough: 0.55, under: 0x3a1a14, wear: 0.4, rust: 0 }),
  china: worn(0x6b665a, { metal: 0, rough: 0.28, under: 0x9a958a, wear: 0, rust: 0.15 }),
});
type Paints = ReturnType<typeof paints>;

function handle(b: Bench, m: Paints): void {
  b.plate(m.rubber, [[0.13, -0.06], [0.22, -0.07], [0.285, -0.24], [0.26, -0.265], [0.2, -0.255]], 0.062, 0, 0.016);
  b.cable(m.steel, [[0, -0.075, -0.02], [0, -0.13, 0.0], [0, -0.145, 0.06], [0, -0.13, 0.13], [0, -0.09, 0.14]], 0.006);
  b.cable(m.dark, [[0, -0.07, 0.07], [0, -0.1, 0.055], [0, -0.12, 0.065]], 0.006);
}

/** A ragged star, turned a little for each shot. */
function flash(color: number, size: number): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const at: number[] = [], add = (...p: number[]) => at.push(...p);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, far = size * (i % 2 ? 1 : 0.6), w = 0.22;
    add(0, 0, 0.02, Math.cos(a - w) * size * 0.3, Math.sin(a - w) * size * 0.3, 0, Math.cos(a) * far, Math.sin(a) * far, -size * 0.4);
    add(0, 0, 0.02, Math.cos(a) * far, Math.sin(a) * far, -size * 0.4, Math.cos(a + w) * size * 0.3, Math.sin(a + w) * size * 0.3, 0);
    add(Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0, Math.cos(a + 1) * 0.05, Math.sin(a + 1) * 0.05, 0, 0, 0, -size * 2.1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.1), side: THREE.DoubleSide, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const m = new THREE.Mesh(g, material);
  m.add(new THREE.Mesh(new THREE.SphereGeometry(size * 0.26, 20, 14).scale(1, 1, 1.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0c8).multiplyScalar(1.8), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })));
  m.visible = false;
  return m;
}

/**
 * The Desert Eagle, the hero's own. It is the only thing here that came out of a factory and was looked after: bright nickel, a barrel with
 * flat sides, and a slide that runs back with every shot. It is held in one hand.
 */
export function eagle(): Gun {
  const root = new THREE.Group(), m = paints(), b = new Bench(), slide = new Bench(), clip = new Bench();
  const nickel = new THREE.MeshStandardMaterial({ color: 0x74767a, metalness: 0.95, roughness: 0.36 }), black = worn(0x101112, { rough: 0.45, rust: 0 });
  /** A bar with slanted shoulders, from `z0` forward to `z1`: half as wide below, half as wide on top, and how high. */
  const bar = (at: Bench, metal: THREE.Material, z0: number, z1: number, low: number, top: number, y0: number, y1: number) => {
    const edge = y0 + (y1 - y0) * 0.52, shape = new THREE.Shape([[-low, y0], [low, y0], [low, edge], [top, y1], [-top, y1], [-low, edge]].map(([x, y]) => new THREE.Vector2(x, y)));
    at.add(metal, new THREE.ExtrudeGeometry(shape, { depth: z0 - z1 - 0.008, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 2 }), [0, 0, z1 + 0.004]);
  };
  // Frame, with the dust cover under the barrel, and the grip.
  b.plate(nickel, [[-0.25, -0.022], [-0.262, -0.036], [-0.24, -0.05], [-0.06, -0.06], [-0.03, -0.082], [0.14, -0.084], [0.235, -0.075], [0.275, -0.045], [0.27, -0.022]], 0.066, 0, 0.006);
  handle(b, m);
  b.plate(nickel, [[0.118, -0.06], [0.136, -0.06], [0.206, -0.258], [0.19, -0.258]], 0.05, 0, 0.004);
  // The barrel stays where it is. A rail runs along the top, with a groove for every sight there ever was.
  bar(b, nickel, 0.03, -0.315, 0.034, 0.017, -0.018, 0.074);
  b.block(nickel, [0.024, 0.012, 0.3], [0, 0.078, -0.145], undefined, 0.003);
  for (let i = 0; i < 9; i++) b.block(black, [0.026, 0.006, 0.009], [0, 0.0835, -0.03 - i * 0.026], undefined, 0.001);
  b.lathe(black, [0, 0.03, -0.31], [0, 0.03, -0.322], [[0, 0], [0, 0.021], [1, 0.021], [1, 0.015], [0.2, 0.014], [0.2, 0]], 28);
  b.tube(black, [0, -0.004, -0.31], [0, -0.004, -0.32], 0.008, 14);
  b.plate(black, [[-0.262, 0.08], [-0.27, 0.106], [-0.284, 0.106], [-0.302, 0.08]], 0.01, 0, 0.002);
  for (const k of [-1, 1]) {
    for (const [y, z] of [[-0.05, 0.02], [-0.052, 0.2]]) b.tube(black, [k * 0.032, y, z], [k * 0.0355, y, z], 0.007, 14);
    b.plate(black, [[0.02, -0.03], [0.09, -0.032], [0.1, -0.042], [0.02, -0.04]], 0.006, k * 0.036, 0.002);
  }
  root.add(b.done());

  // The slide: the breech at the back, and two arms along the barrel.
  bar(slide, nickel, 0.268, 0.036, 0.0365, 0.019, -0.02, 0.079);
  for (const k of [-1, 1]) {
    slide.block(nickel, [0.006, 0.026, 0.23], [k * 0.0375, -0.004, -0.075], undefined, 0.002);
    for (let i = 0; i < 8; i++) slide.block(black, [0.004, 0.044, 0.0045], [k * 0.0385, 0.003, 0.165 + i * 0.0115], [0.22, 0, 0], 0.001);
    slide.plate(black, [[0.225, 0.03], [0.25, 0.034], [0.262, 0.026], [0.245, 0.018], [0.225, 0.022]], 0.008, k * 0.03, 0.002);
  }
  slide.block(black, [0.03, 0.012, 0.075], [0.018, 0.064, 0.07], [0, 0, -0.55], 0.003);
  slide.plate(black, [[0.2, 0.078], [0.205, 0.1], [0.24, 0.1], [0.255, 0.078]], 0.046, 0, 0.002);
  slide.block(nickel, [0.013, 0.013, 0.05], [0, 0.099, 0.225], undefined, 0.001);
  const back = slide.done();
  root.add(back);

  const hammer = new Bench();
  hammer.plate(black, [[0.262, -0.012], [0.272, 0.032], [0.3, 0.046], [0.306, 0.034], [0.288, 0.016], [0.282, -0.014]], 0.02, 0, 0.003);
  root.add(hammer.done());
  // The magazine, of which mostly the floor can be seen, until it falls out.
  clip.plate(nickel, [[0.15, -0.09], [0.205, -0.09], [0.262, -0.25], [0.212, -0.25]], 0.04, 0, 0.004);
  clip.plate(black, [[0.198, -0.252], [0.268, -0.262], [0.274, -0.282], [0.196, -0.272]], 0.064, 0, 0.005);
  for (let i = 0; i < 5; i++) clip.tube(m.brass, [-0.0205, -0.12 - i * 0.026, 0.184 + i * 0.0095], [-0.0225, -0.12 - i * 0.026, 0.184 + i * 0.0095], 0.007, 10);
  const magazine = clip.done();
  root.add(magazine);

  const star = flash(0xffa850, 0.26);
  star.position.set(0, 0.03, -0.4);
  root.add(star);
  return {
    root, muzzle: [0, 0.03, -0.36], light: 0xffb060, kick: 2, held: [-0.1, 0.055],
    update(w, _dt, kick, reload) {
      // It stays open when the last round is gone, and closes on a new magazine.
      const { magazine: left } = w.arms.eagle, open = !left && (w.reloading <= 0 || w.reloading > 0.3);
      back.position.z = Math.max(open ? 0.085 : 0, kick > 0.35 ? 0.1 * Math.min(1, (kick - 0.35) * 2.2) : 0);
      const out = w.reloading > 0 ? Math.min(1, reload * 1.7) : 0;
      magazine.position.set(0, -out * 0.6, out * 0.22);
      if (kick > 0.95) star.rotation.z = w.time * 37;
      star.visible = kick > 0.66;
    },
  };
}

/** The Kuvalda, a sledgehammer: a drum of four fat shells behind a piece of water main. */
export function kuvalda(): Gun {
  const root = new THREE.Group(), m = paints(), b = new Bench();
  // A frame cut from thick plate, open where the drum turns.
  b.plate(m.steel, [[-0.24, 0.1], [-0.24, 0.15], [0.2, 0.15], [0.3, 0.09], [0.32, -0.02], [0.26, -0.085], [0.06, -0.085], [0.06, 0.1]], 0.085);
  b.plate(m.steel, [[-0.25, -0.1], [-0.25, -0.065], [0.08, -0.065], [0.08, -0.1]], 0.07);
  b.lathe(m.dark, [0, 0.03, -0.215], [0, 0.03, -0.265], [[0, 0], [0, 0.1], [0.2, 0.11], [0.8, 0.11], [1, 0.1], [1, 0]], 36);
  for (const [x, y] of [[0.075, 0.1], [-0.075, 0.1], [0.075, -0.04], [-0.075, -0.04]]) b.tube(m.brass, [x, y, -0.26], [x, y, -0.275], 0.013, 6);
  handle(b, m);
  for (const k of [-1, 1]) {
    for (const [y, z] of [[0.125, 0.16], [0.125, -0.02], [0.125, -0.2], [0.07, 0.285], [-0.05, 0.25], [-0.06, 0.09]]) b.tube(m.brass, [k * 0.04, y, z], [k * 0.05, y, z], 0.0095, 14);
    b.plate(m.rusty, [[0.1, 0.085], [0.1, 0.108], [0.215, 0.108], [0.265, 0.07], [0.262, 0.055], [0.205, 0.088]], 0.01, k * 0.045, 0.003);
  }
  for (let i = 0; i < 9; i++) b.block(m.dark, [0.05, 0.01, 0.01], [0, 0.152, 0.15 - i * 0.034], undefined, 0.003);
  // The pipe, with weld seams, a flange, and a mouth that somebody has beaten open.
  b.lathe(m.rusty, [0, 0.055, -0.26], [0, 0.055, -0.95], [[0, 0.05], [0, 0.078], [0.03, 0.08], [0.035, 0.068], [0.5, 0.066], [0.505, 0.072], [0.53, 0.072], [0.535, 0.066], [0.86, 0.066], [0.9, 0.07], [1, 0.098], [1.0, 0.09], [0.94, 0.056], [0.7, 0.054]], 40);
  for (const z of [-0.62, -0.84]) {
    b.lathe(m.steel, [0, 0.055, z + 0.014], [0, 0.055, z - 0.014], [[0, 0.06], [0, 0.078], [1, 0.078], [1, 0.06]], 36);
    b.block(m.steel, [0.03, 0.034, 0.026], [0, 0.14, z], undefined, 0.005);
    b.tube(m.brass, [-0.022, 0.146, z], [0.022, 0.146, z], 0.007, 6);
  }
  b.block(m.yellow, [0.03, 0.012, 0.19], [0, 0.128, -0.73], undefined, 0.004);
  b.plate(m.dark, [[-0.88, 0.12], [-0.9, 0.17], [-0.92, 0.17], [-0.93, 0.12]], 0.02, 0, 0.004);
  // Something to hold it by: a wooden block, wrapped with tape at one end.
  b.lathe(m.wood, [0, -0.03, -0.3], [0, -0.03, -0.6], [[0, 0], [0, 0.05], [0.06, 0.062], [0.3, 0.067], [0.6, 0.066], [0.94, 0.06], [1, 0.05], [1, 0]], 30);
  const tape: [number, number][] = [[0, 0.05]];
  for (let i = 0; i <= 20; i++) tape.push([i / 20, 0.066 + 0.0025 * Math.abs(Math.sin(i * 0.95))]);
  b.lathe(m.rubber, [0, -0.03, -0.555], [0, -0.03, -0.625], [...tape, [1, 0]], 30);
  // The hammer, and a strap of spare shells on the side that shows.
  b.plate(m.steel, [[0.25, 0.1], [0.3, 0.19], [0.34, 0.2], [0.35, 0.18], [0.31, 0.08]], 0.03, 0, 0.007);
  b.block(m.rubber, [0.012, 0.075, 0.2], [-0.05, 0.03, 0.17], undefined, 0.005);
  for (let i = 0; i < 4; i++) {
    const z = 0.1 + i * 0.046;
    b.tube(m.red, [-0.071, -0.02, z], [-0.071, 0.068, z], 0.0195, 18);
    b.tube(m.brass, [-0.071, -0.036, z], [-0.071, -0.012, z], 0.0205, 18);
  }
  root.add(b.done());

  const drum = new THREE.Group(), d = new Bench();
  const ring: THREE.Vector2[] = [];
  // Grooves between the chambers.
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, r = 0.105 - 0.016 * Math.max(0, Math.cos(a * 4)) ** 6; ring.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); }
  d.add(m.dark, new THREE.ExtrudeGeometry(new THREE.Shape(ring), { depth: 0.23, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 }), [0, 0, -0.115]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    d.tube(m.brass, [Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0.12], [Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0.13], 0.036, 24);
    d.tube(m.copper, [Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0.128], [Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0.133], 0.011, 12);
  }
  drum.add(d.done());
  drum.position.set(0, 0.025, -0.075);
  const star = flash(0xff8a30, 0.3);
  star.position.set(0, 0.055, -1.03);
  root.add(drum, star);
  let turn = 0;
  return {
    root, muzzle: [0, 0.055, -1], light: 0xffa040, kick: 2.3,
    update(w, dt, kick, reload) {
      // A quarter turn for each shot. For a reload it swings out to the side and spins.
      const goal = (ARMS.kuvalda.magazine - w.magazine) * (Math.PI / 2);
      turn += (goal - turn) * Math.min(1, dt * 14);
      drum.rotation.z = turn + reload * 9;
      drum.position.set(-reload * 0.13, 0.025 - reload * 0.05, -0.075);
      if (kick > 0.95) star.rotation.z = w.time * 37;
      star.visible = kick > 0.62;
    },
  };
}

/** The Groza, a thunderstorm: an open row of insulators around a glass tube, and two horns that the lightning climbs. */
export function groza(): Gun {
  const root = new THREE.Group(), m = paints(), b = new Bench();
  b.plate(m.yellow, [[-0.16, -0.075], [-0.16, 0.05], [-0.1, 0.075], [0.24, 0.075], [0.32, 0.03], [0.32, -0.05], [0.26, -0.08]], 0.115, 0, 0.012);
  handle(b, m);
  // Iron corners, seams and rivets hold the box together.
  b.plate(m.steel, [[0.2, -0.084], [0.2, 0.081], [0.247, 0.081], [0.328, 0.034], [0.328, -0.054], [0.264, -0.088]], 0.122, 0, 0.006);
  b.plate(m.steel, [[-0.166, -0.08], [-0.166, 0.054], [-0.128, 0.071], [-0.128, -0.08]], 0.122, 0, 0.006);
  b.block(m.dark, [0.119, 0.006, 0.33], [0, -0.03, 0.035], undefined, 0.002);
  for (const [y, z] of [[0.055, 0.225], [0, 0.225], [-0.06, 0.225], [0.03, 0.29], [-0.03, 0.29], [0.035, -0.147], [-0.01, -0.147], [-0.06, -0.147]]) for (const k of [-1, 1]) b.tube(m.brass, [k * 0.06, y, z], [k * 0.0665, y, z], 0.0075, 12);
  for (let i = 0; i < 6; i++) b.block(m.dark, [0.075, 0.012, 0.012], [0, 0.078, 0.17 - i * 0.03], undefined, 0.003);
  // Vents, a gauge and the cable from the pack.
  for (let i = 0; i < 5; i++) b.block(m.dark, [0.004, 0.05, 0.012], [-0.058, 0.025, 0.17 - i * 0.022], [0.25, 0, 0], 0.002);
  b.lathe(m.brass, [-0.05, 0.022, 0.02], [-0.078, 0.022, 0.02], [[0, 0.042], [0.8, 0.042], [1, 0.038], [1, 0.032], [0.85, 0.031]], 30);
  b.cable(m.rubber, [[-0.03, -0.03, 0.31], [-0.05, -0.05, 0.4], [-0.09, -0.16, 0.46], [-0.12, -0.36, 0.52]], 0.017);
  b.cable(m.red, [[-0.055, 0.05, 0.1], [-0.1, 0.1, 0.02], [-0.095, 0.105, -0.12], [-0.055, 0.1, -0.2]], 0.009);
  b.cable(m.rubber, [[0.055, 0.05, 0.1], [0.1, 0.1, 0.0], [0.095, 0.105, -0.12], [0.055, 0.1, -0.2]], 0.009);
  b.cable(m.steel, [[0, 0.075, 0.2], [0, 0.125, 0.17], [0, 0.13, 0.08], [0, 0.125, -0.01], [0, 0.075, -0.04]], 0.011);
  // The sleeve for the hand, below the glass.
  b.lathe(m.rubber, [0, -0.045, -0.29], [0, -0.045, -0.6], [[0, 0], [0, 0.045], [0.04, 0.056], [0.95, 0.056], [1, 0.045], [1, 0]], 30);
  // Porcelain insulators, stacked as on a pylon.
  const stack = (from: number, to: number, r: number) => {
    const rings: [number, number][] = [[0, 0.02]], n = 4;
    for (let i = 0; i < n; i++) rings.push([(i + 0.1) / n, r * 0.66], [(i + 0.3) / n, r * 0.98], [(i + 0.42) / n, r], [(i + 0.55) / n, r * 0.68]);
    b.lathe(m.china, [0, 0.055, from], [0, 0.055, to], [...rings, [1, r * 0.6], [1, 0.02]], 40);
  };
  stack(-0.155, -0.285, 0.088);
  stack(-0.62, -0.74, 0.082);
  for (const z of [-0.29, -0.612]) b.lathe(m.copper, [0, 0.055, z + 0.012], [0, 0.055, z - 0.012], [[0, 0.03], [0, 0.066], [0.5, 0.072], [1, 0.066], [1, 0.03]], 36);
  for (const a of [0.55, 2.59]) b.tube(m.steel, [Math.cos(a) * 0.07, 0.055 + Math.sin(a) * 0.07, -0.28], [Math.cos(a) * 0.07, 0.055 + Math.sin(a) * 0.07, -0.62], 0.007, 10);
  b.lathe(m.steel, [0, 0.055, -0.74], [0, 0.055, -0.8], [[0, 0.02], [0, 0.05], [0.4, 0.058], [1, 0.05], [1, 0]], 30);
  const horns: P3[] = [];
  for (const k of [-1, 1]) {
    b.cable(m.copper, [[k * 0.035, 0.055, -0.78], [k * 0.085, 0.065, -0.86], [k * 0.1, 0.075, -0.98], [k * 0.062, 0.08, -1.09]], 0.0115);
    b.add(m.brass, new THREE.SphereGeometry(0.024, 24, 16), [k * 0.058, 0.08, -1.1]);
    horns.push([k * 0.05, 0.08, -1.1]);
  }
  root.add(b.done());

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.31, 32, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x20405c, transparent: true, opacity: 0.3, roughness: 0.2, metalness: 0, envMapIntensity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.set(0, 0.055, -0.45);
  glass.renderOrder = 1;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.31, 12).rotateX(Math.PI / 2), glow(0x6ab8ff));
  core.position.copy(glass.position);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.034, 0.004).translate(0, 0.014, 0), glow(0xff4a20, 1.4));
  bar.position.set(-0.079, 0.012, 0.02);
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.033, 24).rotateY(-Math.PI / 2), glow(0x8fc4e0, 0.35));
  dial.position.set(-0.0745, 0.022, 0.02);
  // Sparks between the horns, and threads of light in the tube.
  const line = (color: number, n: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6 * 3), 3));
    const l = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.5), side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    l.frustumCulled = false;
    root.add(l);
    return l;
  };
  /** A thin crooked ribbon from `a` to `b`. */
  const crackle = (l: THREE.Mesh, a: P3, c: P3, stray: number, wide: number, bow = 0) => {
    const p = l.geometry.getAttribute('position') as THREE.BufferAttribute, n = p.count / 6;
    let last = new THREE.Vector3(...a);
    for (let i = 1; i <= n; i++) {
      const t = i / n, j = i < n ? stray : 0;
      const at = new THREE.Vector3(a[0] + (c[0] - a[0]) * t + (Math.random() - 0.5) * j, a[1] + (c[1] - a[1]) * t + (Math.random() - 0.5) * j + Math.sin(t * Math.PI) * bow, a[2] + (c[2] - a[2]) * t + (Math.random() - 0.5) * j);
      const side = at.clone().sub(last).cross(new THREE.Vector3(0.2, 0.4, 1)).normalize().multiplyScalar(wide);
      [[last, 1], [last, -1], [at, 1], [at, 1], [last, -1], [at, -1]].forEach(([q, k], v) => { const o = q as THREE.Vector3, s = k as number; p.setXYZ((i - 1) * 6 + v, o.x + side.x * s, o.y + side.y * s, o.z + side.z * s); });
      last = at;
    }
    p.needsUpdate = true;
  };
  const spark = line(0x9ad4ff, 8), threads = [line(0x5aa8ff, 9), line(0x8a7aff, 9)];
  root.add(core, bar, dial, glass);
  let hot = 0, next = 0;
  return {
    root, muzzle: [0, 0.08, -1.12], light: 0x8ac8ff, kick: 0.3,
    update(w, dt, kick) {
      hot = Math.max(kick, hot - dt * 1.6);
      const left = w.magazine / ARMS.groza.magazine, live = left > 0 && !w.reloading ? 1 : 0.06;
      core.material.color.set(0x6ab8ff).multiplyScalar(live * (0.5 + hot * 2.4 + Math.sin(w.time * 31) * 0.08));
      bar.rotation.x = 1.1 - left * 2.2;
      next -= dt;
      if (next <= 0) {
        next = hot > 0.4 ? 0.03 : 0.07 + Math.random() * 0.08;
        for (const l of threads) { crackle(l, [0, 0.055, -0.3], [0, 0.055, -0.6], 0.07, 0.0018); l.visible = live === 1 && (hot > 0.1 || Math.random() < 0.6); }
        crackle(spark, horns[0], horns[1], 0.035, 0.0024 + hot * 0.0025, 0.03 * Math.random());
        spark.visible = live === 1 && (hot > 0.1 || Math.random() < 0.35);
      }
    },
  };
}

/** The Samovar: a tea urn that keeps an anomaly warm until it is thrown. */
export function samovar(): Gun {
  const root = new THREE.Group(), m = paints(), b = new Bench();
  b.plate(m.steel, [[-0.2, -0.085], [-0.2, -0.03], [0.24, -0.03], [0.32, -0.05], [0.31, -0.085], [0.24, -0.1]], 0.09);
  handle(b, m);
  // The urn lies on its side, with everything a good samovar has: a belly, a foot, two handles and a tap.
  b.lathe(m.brass, [0, 0.075, 0.27], [0, 0.075, -0.27], [[0, 0], [0, 0.03], [0.03, 0.036], [0.06, 0.03], [0.1, 0.05], [0.14, 0.078], [0.17, 0.08], [0.19, 0.074], [0.3, 0.104], [0.45, 0.118], [0.6, 0.116], [0.75, 0.1], [0.82, 0.084], [0.84, 0.092], [0.88, 0.094], [0.9, 0.084], [0.96, 0.08], [1, 0.09], [1, 0.06]], 48);
  // Flutes along the belly.
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    b.cable(m.brass, [[0.096, 0.11], [0.112, 0.06], [0.119, 0.0], [0.115, -0.06], [0.1, -0.12]].map(([r, z]): P3 => [Math.cos(a) * r, 0.075 + Math.sin(a) * r, z]), 0.0055);
  }
  for (const k of [-1, 1]) b.cable(m.wood, [[k * 0.1, 0.12, 0.09], [k * 0.155, 0.15, 0.07], [k * 0.165, 0.155, 0.0], [k * 0.155, 0.15, -0.07], [k * 0.1, 0.12, -0.09]], 0.012);
  b.tube(m.brass, [0, 0.19, 0.05], [0, 0.225, 0.05], 0.014, 16);
  b.lathe(m.brass, [-0.04, 0.23, 0.05], [0.04, 0.23, 0.05], [[0, 0], [0.05, 0.012], [0.2, 0.012], [0.3, 0.006], [0.7, 0.006], [0.8, 0.012], [0.95, 0.012], [1, 0]], 14);
  // A gauge for the pressure.
  b.lathe(m.steel, [-0.1, 0.09, -0.02], [-0.134, 0.09, -0.02], [[0, 0.036], [0.8, 0.036], [1, 0.032], [1, 0.027], [0.85, 0.026]], 28);
  // Below: a wooden sleeve. In front: springs and an iron cage that holds the jar.
  b.lathe(m.wood, [0, -0.02, -0.28], [0, -0.02, -0.58], [[0, 0], [0, 0.05], [0.05, 0.06], [0.5, 0.064], [0.95, 0.06], [1, 0.05], [1, 0]], 30);
  b.cable(m.copper, [[0.07, 0.03, -0.22], [0.1, 0.0, -0.32], [0.09, -0.01, -0.5], [0.08, 0.03, -0.62]], 0.009);
  b.lathe(m.steel, [0, 0.075, -0.27], [0, 0.075, -0.58], [[0, 0.03], [0, 0.075], [0.08, 0.078], [0.1, 0.05], [0.9, 0.05], [0.92, 0.09], [1, 0.094], [1, 0.02]], 36);
  for (const z of [-0.72, -0.86]) b.add(m.steel, new THREE.TorusGeometry(0.098, 0.009, 10, 40), [0, 0.075, z]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26, x = Math.cos(a), y = Math.sin(a); b.cable(m.rusty, [[x * 0.09, 0.075 + y * 0.09, -0.57], [x * 0.1, 0.075 + y * 0.1, -0.72], [x * 0.1, 0.075 + y * 0.1, -0.86], [x * 0.112, 0.075 + y * 0.112, -0.92]], 0.0075); }
  root.add(b.done());
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.028, 24).rotateY(-Math.PI / 2), glow(0xd8c8a0, 0.35));
  dial.position.set(-0.1295, 0.09, -0.02);
  const jar = jarModel();
  jar.root.position.set(0, 0.075, -0.75);
  jar.root.rotation.x = -Math.PI / 2;
  root.add(dial, jar.root);
  return {
    root, muzzle: [0, 0.075, -0.95], light: 0xb48aff, kick: 1.7,
    update(w, _, __, reload) {
      // The next jar slides in from the front.
      const has = w.magazine > 0, half = w.reloading > 0 && w.reloading < ARMS.samovar.reload * 0.55;
      jar.root.visible = has || half;
      jar.root.position.z = -0.75 - (half ? reload * 0.3 : 0);
      jar.update(w.time);
    },
  };
}

/** The Skatert: a roll of cloth that nobody wove here. Its folds stand in the air in front of it, one for each time it can be used. */
export function skatert(): Gun {
  const root = new THREE.Group(), m = paints(), b = new Bench();
  // Straps and a grip, so that a gauntlet can hold it. Those are ours.
  handle(b, m);
  b.lathe(m.rubber, [0, -0.02, 0.24], [0, -0.02, -0.6], [[0, 0], [0, 0.05], [0.04, 0.062], [0.5, 0.066], [0.96, 0.062], [1, 0.05], [1, 0]], 30);
  for (const z of [0.14, -0.12, -0.33]) b.lathe(m.copper, [0, -0.02, z], [0, -0.02, z - 0.03], [[0, 0.06], [0, 0.07], [1, 0.07], [1, 0.06]], 30);
  root.add(b.done());
  const map = document.createElement('canvas'); map.width = map.height = 64;
  const c = map.getContext('2d')!;
  let x = 0;
  for (let i = 0; x < 64; i++) { const w = 3 + ((i * 7) % 8); let y = 0; for (let k = 0; y < 64; k++) { const h = 3 + ((k * 5 + i) % 7); c.fillStyle = (i + k) % 2 ? '#cfc8b4' : i % 5 === 3 ? '#1c2440' : '#7c1f22'; c.fillRect(x, y, w, h); y += h; } x += w; }
  const print = new THREE.CanvasTexture(map); print.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.MeshStandardMaterial({ map: print, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide, envMapIntensity: 0.6 }), rim = glow(0xbfe6ff, 1.3);
  // A body of cloth, wound tightly.
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.46, 9, 6).rotateX(Math.PI / 2), cloth);
  roll.position.set(0, 0.07, -0.02);
  root.add(roll);
  const folds = [0, 1, 2].map((i) => {
    const g = new THREE.Group(), size = 0.19 + i * 0.05, sheet = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 6, 6), cloth), p = sheet.geometry.getAttribute('position');
    // The middle is missing: there, one sees through to somewhere bright.
    for (let k = 0; k < p.count; k++) { const r = Math.hypot(p.getX(k), p.getY(k)) / size; p.setZ(k, -r * r * 0.16); }
    sheet.geometry.computeVertexNormals();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03 + i * 0.012, 0.0028, 6, 36), rim);
    g.add(sheet, ring);
    g.position.set(0, 0.07, -0.42 - i * 0.17);
    root.add(g);
    return g;
  });
  return {
    root, muzzle: [0, 0.07, -0.95], light: 0xdfeaff, kick: 0.5,
    update(w, _, kick) {
      const n = w.arms.skatert.magazine;
      folds.forEach((g, i) => {
        const out = i < n ? 1 : 0, s = g.scale.x + (out - g.scale.x) * 0.16;
        g.scale.setScalar(Math.max(0.001, s));
        g.rotation.set(Math.sin(w.time * 1.3 + i) * 0.1, Math.cos(w.time * 1.1 + i * 2) * 0.12, w.time * (0.35 - i * 0.3) + kick * 1.5);
      });
      roll.rotation.z = w.time * 0.25;
    },
  };
}

/** A preserving jar with a small anomaly in it. It stands upright. */
export function jarModel(): { root: THREE.Group; update(time: number): void } {
  const root = new THREE.Group(), b = new Bench(), steel = worn(0x34383b), rubber = worn(0x4a1510, { metal: 0, rough: 0.7, wear: 0.2, rust: 0 });
  b.lathe(steel, [0, 0.112, 0], [0, 0.132, 0], [[0, 0], [0, 0.055], [0.3, 0.058], [0.8, 0.058], [1, 0.05], [1, 0]], 28);
  b.lathe(rubber, [0, 0.102, 0], [0, 0.112, 0], [[0, 0.03], [0, 0.056], [1, 0.056], [1, 0.03]], 28);
  root.add(b.done());
  const glass = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.13], [0.06, -0.13], [0.076, -0.118], [0.078, 0.06], [0.07, 0.085], [0.052, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 32),
    new THREE.MeshStandardMaterial({ color: 0x24463c, transparent: true, opacity: 0.3, roughness: 0.22, metalness: 0, envMapIntensity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  glass.renderOrder = 2;
  const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(0.022, 2), glow(0xe8d8ff, 1.8));
  const rings = [0, 1, 2].map((i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036 + i * 0.012, 0.0022, 6, 40), glow(0x9a5aff, 1.5));
    root.add(ring);
    return ring;
  });
  root.add(heart, glass);
  return {
    root,
    update(time) {
      rings.forEach((ring, i) => ring.rotation.set(time * (1.7 + i), time * (2.3 - i * 0.9), i));
      heart.scale.setScalar(0.85 + 0.2 * Math.sin(time * 7));
      heart.position.y = Math.sin(time * 2.1) * 0.015;
    },
  };
}
