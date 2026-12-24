import type * as THREE from 'three';
import { Rig, Sculpt, noise3, type Model, type P3 } from './sculpt';
import type { RGB } from './textures';

/** The shapes of all creatures. They look towards minus z, and all lengths are in metres. */

export const SIDES = [[-1, 'L'], [1, 'R']] as const;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const blend = (c: RGB, to: RGB, t: number) => { for (let i = 0; i < 3; i++) c[i] = mix(c[i], to[i], t); };
export const step = (from: number, to: number, x: number) => { const t = Math.max(0, Math.min(1, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

export const BONE: RGB = [196, 180, 146], RAW: RGB = [104, 46, 38], GUMS: RGB = [84, 22, 24], BLACK: RGB = [16, 14, 14];

const made = { fine: new Map<Maker, Model>(), rough: new Map<Maker, Model>() };
type Maker = (rough: boolean) => Model;
/** A creature of its own, with bones to move. Each shape is modelled only once, when it is first needed. */
export function rigOf(make: Maker, material: THREE.Material): Rig {
  const model = (rough: boolean) => {
    const known = rough ? made.rough : made.fine;
    if (!known.has(make)) known.set(make, make(rough));
    return known.get(make)!;
  };
  return new Rig(model(false), model(true), material);
}

/** How bald and sore the Khort is at a place, 0 to 1. */
const mange = ([x, y, z]: P3) => step(0.62, 0.74, noise3(x * 5 + 3, y * 5, z * 4 + 8));

/** The Khort: a wolf-sized dog of the Zone, starved and grown wrong. */
export function khort(rough: boolean): Model {
  const fur: RGB = [92, 80, 66], pale: RGB = [128, 112, 92], skin: RGB = [112, 90, 78];
  const s = new Sculpt(41, rough)
    .bone('body', null, [0, 0.88, 0.1]).bone('chest', 'body', [0, 0.9, -0.08]).bone('hips', 'body', [0, 0.88, 0.26])
    .bone('neck', 'chest', [0, 0.98, -0.46]).bone('head', 'neck', [0, 1.14, -0.78])
    .bone('jawL', 'head', [-0.03, 1.09, -0.86]).bone('jawR', 'head', [0.03, 1.09, -0.86])
    .bone('earL', 'head', [-0.06, 1.23, -0.8]).bone('earR', 'head', [0.06, 1.23, -0.8])
    .bone('tail0', 'hips', [0, 0.92, 0.5]).bone('tail1', 'tail0', [0, 0.76, 0.74]);
  for (const [k, n] of SIDES) {
    s.bone(`arm${n}`, 'chest', [k * 0.13, 0.86, -0.36]).bone(`fore${n}`, `arm${n}`, [k * 0.15, 0.6, -0.27]).bone(`hand${n}`, `fore${n}`, [k * 0.145, 0.29, -0.33]);
    s.bone(`thigh${n}`, 'hips', [k * 0.11, 0.84, 0.4]).bone(`shank${n}`, `thigh${n}`, [k * 0.15, 0.56, 0.27]).bone(`foot${n}`, `shank${n}`, [k * 0.145, 0.32, 0.56]);
  }

  s.piece(0.034, {
    paint: (p, n, c) => {
      blend(c, [54, 48, 43], step(0.1, 0.9, n[1]) * 0.85);
      blend(c, pale, step(0.2, 0.9, -n[1]) * 0.5);
      blend(c, [48, 40, 34], step(0.45, 0.1, p[1]) * 0.6);
      blend(c, skin, mange(p) * 0.85);
      blend(c, RAW, step(0.74, 0.84, noise3(p[0] * 9, p[1] * 9 + 4, p[2] * 9)) * 0.8);
    },
  })
    .limb('chest', [0, 0.79, -0.4], [0, 0.84, -0.06], 0.2, 0.175, fur, { scale: [0.8, 1.15, 1] })
    .limb('body', [0, 0.85, -0.06], [0, 0.91, 0.3], 0.165, 0.105, fur, { scale: [0.8, 1, 1] })
    .limb('hips', [0, 0.88, 0.34], [0, 0.86, 0.47], 0.135, 0.115, fur)
    .limb('chest', [0, 1.0, -0.36], [0, 0.99, -0.04], 0.085, 0.05, fur)
    .limb('body', [0, 0.99, -0.04], [0, 0.98, 0.3], 0.045, 0.045, fur)
    .limb('neck', [0, 0.93, -0.42], [0, 1.12, -0.74], 0.15, 0.1, fur)
    .limb('tail0', [0, 0.92, 0.5], [0, 0.76, 0.74], 0.05, 0.036, fur)
    .limb('tail1', [0, 0.76, 0.74], [0, 0.52, 0.86], 0.034, 0.02, fur);
  for (const [k, n] of SIDES) {
    s.limb(`arm${n}`, [k * 0.12, 0.88, -0.36], [k * 0.15, 0.62, -0.27], 0.115, 0.066, fur)
      .limb(`fore${n}`, [k * 0.15, 0.6, -0.27], [k * 0.145, 0.3, -0.33], 0.058, 0.036, fur, { soft: 0.04 })
      .limb(`hand${n}`, [k * 0.145, 0.29, -0.33], [k * 0.145, 0.07, -0.355], 0.037, 0.034, fur, { soft: 0.03 })
      .limb(`thigh${n}`, [k * 0.1, 0.84, 0.39], [k * 0.15, 0.58, 0.28], 0.14, 0.074, fur)
      .limb(`shank${n}`, [k * 0.15, 0.56, 0.27], [k * 0.145, 0.33, 0.55], 0.062, 0.034, fur, { soft: 0.04 })
      .limb(`foot${n}`, [k * 0.145, 0.32, 0.56], [k * 0.145, 0.07, 0.5], 0.034, 0.033, fur, { soft: 0.03 });
    for (const t of [-1, 0, 1]) {
      s.limb(`hand${n}`, [k * 0.145 + t * 0.022, 0.05, -0.36], [k * 0.145 + t * 0.03, 0.032, -0.43], 0.032, 0.022, fur, { soft: 0.018 });
      s.limb(`foot${n}`, [k * 0.145 + t * 0.022, 0.05, 0.49], [k * 0.145 + t * 0.03, 0.032, 0.41], 0.032, 0.022, fur, { soft: 0.018 });
    }
    // Starved: every rib shows.
    for (let i = 0; i < 6; i++) {
      const z = -0.36 + i * 0.075;
      s.limb('chest', [k * 0.1, 1.0, z + 0.03], [k * (0.158 - i * 0.004), 0.83, z], 0.011, 0.017, skin, { soft: 0.02 });
      s.limb('chest', [k * (0.158 - i * 0.004), 0.83, z], [k * 0.1, 0.65 + i * 0.012, z - 0.03], 0.017, 0.01, skin, { soft: 0.02 });
    }
  }
  // Growths, on one side only.
  for (const [x, y, z, r] of [[0.15, 0.98, -0.3, 0.062], [0.17, 0.9, -0.2, 0.045], [0.12, 1.03, -0.2, 0.04], [-0.13, 0.93, 0.33, 0.055], [-0.09, 1.02, -0.52, 0.045]] as const) {
    s.limb(z > 0 ? 'hips' : 'chest', [x, y, z], [x, y, z], r, r, RAW, { soft: 0.03, wet: 0.9 });
  }
  s.skin();

  s.piece(0.0185, {
    paint: (p, n, c) => {
      blend(c, [54, 48, 43], step(0.2, 0.9, n[1]) * 0.7);
      blend(c, skin, mange([p[0] + 0.3, p[1], p[2]]) * 0.8);
      // The inside of the mouth.
      if (p[2] < -0.9) blend(c, GUMS, step(1.1, 1.075, p[1]) * step(0, 0.5, -n[1]));
      // The lips have drawn back from the teeth.
      if (p[2] < -0.95) blend(c, RAW, step(1.115, 1.09, p[1]) * 0.8);
    },
  })
    .limb('neck', [0, 1.06, -0.66], [0, 1.12, -0.76], 0.108, 0.1, fur)
    .limb('head', [0, 1.165, -0.8], [0, 1.17, -0.9], 0.1, 0.078, fur, { scale: [1, 0.9, 1] })
    .limb('head', [0, 1.135, -0.93], [0, 1.115, -1.16], 0.058, 0.036, fur, { scale: [0.95, 0.9, 1], soft: 0.05 })
    .limb('head', [0, 1.17, -0.92], [0, 1.15, -1.12], 0.03, 0.018, fur, { soft: 0.03 })
    .limb('head', [0, 1.135, -1.185], [0, 1.135, -1.195], 0.024, 0.02, BLACK, { soft: 0.012, wet: 1 });
  for (const [k, n] of SIDES) {
    s.limb('head', [k * 0.03, 1.218, -0.88], [k * 0.068, 1.2, -0.945], 0.026, 0.022, fur, { soft: 0.025 })
      .limb('head', [k * 0.06, 1.11, -0.84], [k * 0.045, 1.115, -0.96], 0.05, 0.026, fur, { soft: 0.04 })
      .limb('head', [k * 0.066, 1.168, -0.968], [k * 0.066, 1.168, -0.968], 0.026, 0.026, BLACK, { cut: true, soft: 0.012 })
      .limb('head', [k * 0.013, 1.135, -1.215], [k * 0.013, 1.135, -1.215], 0.007, 0.007, BLACK, { cut: true, soft: 0.004 })
      // One ear is torn.
      .limb(`ear${n}`, [k * 0.062, 1.225, -0.8], [k * (k < 0 ? 0.088 : 0.08), k < 0 ? 1.37 : 1.31, -0.775], 0.043, 0.009, fur, { scale: [1, 1, 0.5], soft: 0.02 })
      .limb(`ear${n}`, [k * 0.066, 1.235, -0.832], [k * 0.082, 1.32, -0.806], 0.026, 0.006, skin, { cut: true, soft: 0.006 });
  }
  s.skin();
  // The lower jaw has split down the middle.
  for (const [k, n] of SIDES) {
    s.piece(0.0185, { paint: (_, normal, c) => blend(c, GUMS, step(0.1, 0.7, normal[1])) })
      .limb(`jaw${n}`, [k * 0.05, 1.085, -0.83], [k * 0.042, 1.055, -0.95], 0.034, 0.025, fur, { soft: 0.03 })
      .limb(`jaw${n}`, [k * 0.042, 1.055, -0.95], [k * 0.02, 1.052, -1.13], 0.024, 0.018, RAW, { soft: 0.03, wet: 0.8 })
      .skin();
    for (let i = 0; i < 6; i++) {
      const t = i / 5, z = -0.95 - t * 0.205, x = k * (0.043 - t * 0.02), fang = i === 5;
      s.spike('head', [x * 1.05, 1.1, z], [x * 1.1, 1.065 - (fang ? 0.045 : 0.008 * (i % 2)), z - 0.006], fang ? 0.011 : 0.008, BONE);
      s.spike(`jaw${n}`, [x * 0.95, 1.06, z + 0.012], [x * 1.05, 1.1 + (i === 4 ? 0.03 : 0.004 * (i % 2)), z + 0.004], i === 4 ? 0.01 : 0.007, BONE);
    }
    for (const t of [-1, 0, 1]) {
      s.spike(`hand${n}`, [k * 0.145 + t * 0.03, 0.036, -0.44], [k * 0.145 + t * 0.036, 0.004, -0.49], 0.011, BLACK);
      s.spike(`foot${n}`, [k * 0.145 + t * 0.03, 0.036, 0.42], [k * 0.145 + t * 0.036, 0.004, 0.37], 0.011, BLACK);
    }
  }
  // The spine has broken through between the shoulders.
  for (let i = 0; i < 7; i++) {
    const z = -0.46 + i * 0.09, high = 0.07 + 0.075 * Math.sin(((i + 1) / 8) * Math.PI);
    s.spike(i < 5 ? 'chest' : 'body', [0, 1.045 + (i > 4 ? -0.02 : 0), z], [(i % 2 ? 1 : -1) * 0.014, 1.06 + high, z + 0.05 + high * 0.4], 0.02, BONE, { wet: 0.3 });
  }

  return s.grow(1700, (p, n, r) => {
    const [x, y, z] = p, bald = mange(p) > 0.4 && r() < 0.9;
    if (y < 0.3 || z < -0.92 || (z < -0.8 && y > 1.2)) return null;
    const shade = 0.75 + r() * 0.5, back = n[1] > 0.45 && Math.abs(x) < 0.09, dark: RGB = [68 * shade, 60 * shade, 52 * shade], light: RGB = [116 * shade, 102 * shade, 84 * shade];
    if (z > 0.52 && y > 0.45) return { long: 0.1 + r() * 0.08, wide: 0.022, dir: [n[0] * 0.5, -0.5 + n[1] * 0.3, 0.75], color: dark };
    if (bald) return null;
    // A mane that stands up from the skull to the tail.
    if (back && z < 0.5) return { long: 0.08 + r() * 0.08, wide: 0.02, dir: [n[0] * 0.6 + (r() - 0.5) * 0.4, 0.62, 0.75], color: dark };
    if (z < -0.42 && y > 0.75) return { long: 0.08 + r() * 0.06, wide: 0.024, dir: [n[0] * 0.55, -0.45 + n[1] * 0.4, 0.7], color: r() < 0.5 ? dark : light };
    if (n[1] < -0.3 && y > 0.6) return { long: 0.05 + r() * 0.05, wide: 0.02, dir: [n[0] * 0.3, -0.9, 0.5], color: light };
    if (y < 0.5) return r() < 0.3 ? { long: 0.035 + r() * 0.02, wide: 0.014, dir: [n[0] * 0.4, -0.9, 0.4 + n[2] * 0.3], color: dark } : null;
    return { long: 0.045 + r() * 0.035, wide: 0.02, dir: [n[0] * 0.25, -0.45 + n[1] * 0.25, 0.85], color: r() < 0.5 ? dark : light };
  }).done();
}

/** The Likho: tall, starved, with a single eye. */
export function likho(rough: boolean): Model {
  const hide: RGB = [128, 116, 102], cloth: RGB = [52, 47, 40], scab: RGB = [104, 58, 46];
  const s = new Sculpt(42, rough)
    .bone('pelvis', null, [0, 1.08, 0]).bone('spine', 'pelvis', [0, 1.26, 0]).bone('chest', 'spine', [0, 1.52, -0.06])
    .bone('head', 'chest', [0, 2.0, -0.26]).bone('jaw', 'head', [0, 2.06, -0.26]);
  for (const [k, n] of SIDES) {
    s.bone(`arm${n}`, 'chest', [k * 0.37, 1.86, -0.13]).bone(`fore${n}`, `arm${n}`, [k * 0.47, 1.27, -0.08]).bone(`hand${n}`, `fore${n}`, [k * 0.46, 0.7, -0.2]);
    s.bone(`thigh${n}`, 'pelvis', [k * 0.13, 1.05, 0]).bone(`shin${n}`, `thigh${n}`, [k * 0.17, 0.58, -0.06]).bone(`foot${n}`, `shin${n}`, [k * 0.16, 0.1, 0.05]);
  }
  const sore = (p: P3, n: P3, c: RGB) => {
    blend(c, [82, 70, 60], step(0.3, 0.9, n[1]) * 0.35 + step(0.7, 0.1, p[1]) * 0.45);
    blend(c, scab, step(0.58, 0.72, noise3(p[0] * 7, p[1] * 6, p[2] * 7 + 3)) * 0.85);
    blend(c, [66, 70, 58], step(0.6, 0.75, noise3(p[0] * 5 + 9, p[1] * 4, p[2] * 5)) * 0.5);
  };
  s.piece(0.034, { paint: sore })
    .limb('pelvis', [0, 1.06, 0], [0, 1.16, 0], 0.15, 0.13, cloth, { scale: [1.15, 1, 0.85] })
    .limb('spine', [0, 1.2, 0], [0, 1.46, -0.04], 0.095, 0.12, hide)
    .limb('chest', [0, 1.52, -0.07], [0, 1.78, -0.14], 0.16, 0.185, hide, { scale: [1.12, 1, 0.85] })
    .limb('chest', [0, 1.88, -0.02], [0, 1.8, 0.02], 0.13, 0.11, hide)
    .limb('chest', [0, 1.86, -0.14], [0, 2.02, -0.25], 0.08, 0.062, hide);
  for (const [k, n] of SIDES) {
    s.limb('chest', [k * 0.12, 1.86, -0.12], [k * 0.34, 1.87, -0.13], 0.085, 0.075, hide)
      .limb('chest', [k * 0.02, 1.8, -0.29], [k * 0.3, 1.89, -0.2], 0.018, 0.022, hide, { soft: 0.025 })
      .limb(`arm${n}`, [k * 0.38, 1.86, -0.13], [k * 0.47, 1.29, -0.08], 0.078, 0.042, hide)
      .limb(`arm${n}`, [k * 0.41, 1.68, -0.13], [k * 0.44, 1.5, -0.12], 0.058, 0.045, hide)
      .limb(`fore${n}`, [k * 0.47, 1.27, -0.08], [k * 0.46, 0.72, -0.2], 0.054, 0.03, hide, { soft: 0.035 })
      .limb(`hand${n}`, [k * 0.46, 0.7, -0.2], [k * 0.46, 0.6, -0.225], 0.036, 0.04, hide, { soft: 0.03 })
      .limb(`thigh${n}`, [k * 0.12, 1.04, 0], [k * 0.17, 0.6, -0.06], 0.1, 0.055, hide)
      .limb(`shin${n}`, [k * 0.17, 0.58, -0.065], [k * 0.16, 0.12, 0.05], 0.058, 0.034, hide, { soft: 0.035 })
      .limb(`foot${n}`, [k * 0.16, 0.07, 0.06], [k * 0.17, 0.04, -0.17], 0.045, 0.036, hide, { soft: 0.03 });
    for (let i = 0; i < 6; i++) {
      const y = 1.78 - i * 0.055;
      s.limb('chest', [k * 0.17, y + 0.02, -0.02], [k * 0.13, y - 0.01, -0.25 + i * 0.012], 0.012, 0.015, hide, { soft: 0.02 });
      s.limb('chest', [k * 0.13, y - 0.01, -0.25 + i * 0.012], [k * 0.03, y + 0.02, -0.29 + i * 0.016], 0.015, 0.009, hide, { soft: 0.02 });
    }
  }
  for (let i = 0; i < 9; i++) s.limb(i < 5 ? 'chest' : 'spine', [0, 1.95 - i * 0.085, 0.1 - Math.max(0, i - 1) * 0.004], [0, 1.94 - i * 0.085, 0.11 - Math.max(0, i - 1) * 0.004], 0.028, 0.02, hide, { soft: 0.03 });
  s.skin();
  // The fingers need finer work than the rest.
  for (const [k, n] of SIDES) {
    s.piece(0.017, { paint: sore });
    for (let i = 0; i < 4; i++) {
      const x = k * 0.46 + (i - 1.5) * 0.032, z = -0.235 - (i % 2) * 0.012, low = 0.4 - (i === 1 || i === 2 ? 0.05 : 0);
      s.limb(`hand${n}`, [x, 0.6, z], [x + (i - 1.5) * 0.012, 0.5, z - 0.05], 0.019, 0.016, hide, { soft: 0.012 })
        .limb(`hand${n}`, [x + (i - 1.5) * 0.012, 0.5, z - 0.05], [x + (i - 1.5) * 0.014, low, z - 0.045], 0.018, 0.012, hide, { soft: 0.01 });
    }
    s.skin();
    for (let i = 0; i < 4; i++) {
      const x = k * 0.46 + (i - 1.5) * 0.046, z = -0.28 - (i % 2) * 0.012, low = 0.41 - (i === 1 || i === 2 ? 0.05 : 0);
      s.spike(`hand${n}`, [x, low, z], [x, low - 0.23, z - 0.03], 0.013, [58, 48, 38], { mid: [x, low - 0.11, z - 0.045] });
      if (i < 3) s.spike(`foot${n}`, [k * 0.17 + (i - 1) * 0.026, 0.04, -0.19], [k * 0.17 + (i - 1) * 0.04, 0.004, -0.29], 0.014, [58, 48, 38]);
    }
  }
  s.piece(0.019, {
    paint: (p, n, c) => {
      sore(p, n, c);
      blend(c, [62, 52, 44], step(2.24, 2.34, p[1] + p[2] * 0.25 + 0.06) * (0.35 + 0.65 * noise3(p[0] * 22, p[1] * 8, p[2] * 22)));
      const r = Math.hypot(p[0], (p[1] - 2.17) * 0.9);
      if (p[2] < -0.3) blend(c, RAW, step(0.09, 0.05, r) * 0.8);
      if (p[1] < 2.09 && p[2] < -0.25) blend(c, GUMS, step(0.2, 0.7, -n[1]));
    },
  })
    .limb('head', [0, 2.2, -0.27], [0, 2.27, -0.15], 0.128, 0.145, hide, { scale: [0.88, 1.05, 1] })
    .limb('head', [0, 2.08, -0.34], [0, 2.08, -0.4], 0.078, 0.058, hide, { scale: [0.95, 1, 1] })
    .limb('chest', [0, 1.96, -0.2], [0, 2.02, -0.24], 0.062, 0.06, hide)
    // A heavy brow hangs over the eye.
    .limb('head', [-0.085, 2.215, -0.36], [0, 2.245, -0.4], 0.034, 0.038, hide, { soft: 0.03 })
    .limb('head', [0.085, 2.215, -0.36], [0, 2.245, -0.4], 0.034, 0.038, hide, { soft: 0.03 })
    .limb('head', [0, 2.17, -0.44], [0, 2.17, -0.4], 0.058, 0.056, RAW, { cut: true, soft: 0.02, wet: 1 });
  for (const [k] of SIDES) {
    s.limb('head', [k * 0.1, 2.13, -0.3], [k * 0.06, 2.11, -0.39], 0.034, 0.028, hide, { soft: 0.03 })
      .limb('head', [k * 0.02, 2.09, -0.45], [k * 0.012, 2.115, -0.45], 0.01, 0.007, BLACK, { cut: true, soft: 0.006 });
  }
  s.skin();
  s.piece(0.019, { paint: (_, n, c) => blend(c, GUMS, step(0.2, 0.7, n[1])) });
  for (const [k] of SIDES) s.limb('jaw', [k * 0.09, 2.06, -0.25], [k * 0.033, 1.915, -0.385], 0.03, 0.03, hide);
  s.limb('jaw', [-0.028, 1.91, -0.39], [0.028, 1.91, -0.39], 0.034, 0.034, hide).skin();
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.24, x = Math.sin(a) * 0.075, z = -0.34 - Math.cos(a) * 0.075, long = 0.05 + ((i * 7) % 4) * 0.012;
    s.spike('head', [x, 2.055, z], [x * 1.05, 2.05 - long, z - 0.006], 0.011, BONE);
    if (i % 2) s.spike('jaw', [x * 0.85, 1.93, z + 0.015], [x * 0.95, 1.96 + long, z + 0.006], 0.01, BONE);
  }
  s.grow(130, (p, n, r) => (p[1] > 2.2 && p[2] > -0.3
    ? { long: 0.2 + r() * 0.45, wide: 0.012, dir: [n[0] * 0.7, -0.75, 0.35 + n[2] * 0.4], color: [44, 38, 32] } : null));
  return s.grow(46, (p, n, r) => {
    const shade = 0.7 + r() * 0.7;
    return p[1] > 0.99 && p[1] < 1.16 && Math.abs(p[0]) < 0.24
      ? { long: 0.14 + r() * r() * 0.65, wide: 0.07 + r() * 0.06, dir: [n[0] * 0.18, -1, n[2] * 0.18], color: [50 * shade, 45 * shade, 38 * shade] } : null;
  }).done();
}

/** The Leshy: a dead pine, as long as nobody looks too closely. */
export function leshy(rough: boolean): Model {
  const bark: RGB = [74, 61, 50], deep: RGB = [30, 24, 20], moss: RGB = [72, 80, 44];
  const s = new Sculpt(43, rough).bone('trunk', null, [0, 0, 0]);
  for (const [k, n] of SIDES) s.bone(`arm${n}`, 'trunk', [k * 0.15, 2.45, 0]).bone(`fore${n}`, `arm${n}`, [k * 0.88, 2.2, -0.15]);
  const plates = (x: number, y: number, z: number) => Math.abs(noise3(x * 13, y * 3.2, z * 13) - 0.5) * 2;
  s.piece(0.04, {
    bump: (x, y, z) => -0.045 * Math.min(0.6, plates(x, y, z)),
    paint: (p, n, c) => {
      blend(c, deep, step(0.3, 0.02, plates(...p)) * 0.85);
      blend(c, moss, step(0.5, 0.75, noise3(p[0] * 4, p[1] * 2.5, p[2] * 4)) * step(-0.2, 0.7, n[1] + n[2] * 0.5) * 0.7);
      if (p[2] < -0.1 && p[1] > 2.2 && p[1] < 2.8) blend(c, [12, 9, 8], step(0.035, -0.02, Math.min(Math.hypot(Math.abs(p[0]) - 0.085, p[1] - 2.62) - 0.05, Math.hypot(p[0] * 1.6, (p[1] - 2.4) * 0.6) - 0.055)));
    },
  })
    .limb('trunk', [0, 0.95, 0], [0.02, 2.1, 0], 0.235, 0.19, bark, { soft: 0.12 })
    .limb('trunk', [0.02, 2.1, 0], [0.05, 3.35, 0], 0.19, 0.075, bark)
    .limb('trunk', [-0.13, 2.72, -0.14], [0.13, 2.72, -0.14], 0.05, 0.05, bark)
    .limb('trunk', [0.1, 1.5, 0.12], [0.12, 1.62, 0.15], 0.11, 0.09, bark);
  for (const [k, n] of SIDES) {
    s.limb('trunk', [k * 0.24, -0.1, 0], [k * 0.06, 1.25, 0], 0.13, 0.17, bark, { soft: 0.1 });
    // Roots that could be feet.
    for (const [x, z] of [[0.55, -0.3], [0.62, 0.12], [0.25, -0.5], [0.3, 0.45]]) s.limb('trunk', [k * 0.24, 0.14, 0], [k * x, -0.06, z], 0.085, 0.035, bark, { soft: 0.08 });
    s.limb(`arm${n}`, [k * 0.12, 2.46, 0], [k * 0.55, 2.36, -0.04], 0.095, 0.062, bark, { soft: 0.08 })
      .limb(`arm${n}`, [k * 0.55, 2.36, -0.04], [k * 0.88, 2.2, -0.15], 0.062, 0.058, bark)
      .limb(`fore${n}`, [k * 0.88, 2.2, -0.15], [k * 0.98, 1.6, -0.36], 0.058, 0.045, bark)
      .limb(`fore${n}`, [k * 0.98, 1.6, -0.36], [k * 0.95, 1.14, -0.45], 0.045, 0.052, bark)
      .limb('trunk', [k * 0.085, 2.62, -0.24], [k * 0.085, 2.62, -0.18], 0.055, 0.045, deep, { cut: true, soft: 0.02 });
  }
  s.limb('trunk', [0, 2.47, -0.26], [0.01, 2.31, -0.26], 0.05, 0.06, deep, { cut: true, soft: 0.02 }).skin();
  for (const [k, n] of SIDES) for (let i = 0; i < 5; i++) {
    const x = k * 0.95 + (i - 2) * 0.045, out = (i - 2) * 0.075;
    s.spike(`fore${n}`, [x, 1.14, -0.46], [x + out, 0.6 + Math.abs(i - 2) * 0.05, -0.62], 0.027, bark, { wet: 0, mid: [x + out * 1.1, 0.88, -0.6], tip: 0.003 });
  }
  // Splinters around the mouth pass for a rotten knot.
  for (let i = 0; i < 6; i++) s.spike('trunk', [-0.05 + i * 0.02, i % 2 ? 2.3 : 2.49, -0.185], [-0.045 + i * 0.018, i % 2 ? 2.375 : 2.4, -0.215], 0.011, [104, 86, 64], { wet: 0 });
  for (let i = 0; i < 9; i++) {
    const a = i * 1.15 + 0.3, y = 2.75 + (i % 4) * 0.17, r = 0.55 + (i % 3) * 0.2, c = Math.cos(a), e = Math.sin(a), up = 0.55 + (i % 2) * 0.45;
    const mid: P3 = [c * r * 0.6, y + up * 0.35, e * r * 0.6], end: P3 = [c * r, y + up, e * r];
    s.spike('trunk', [0.03, y, 0], end, 0.05, bark, { wet: 0, mid, tip: 0.006 });
    s.spike('trunk', mid, [mid[0] + c * 0.35 - e * 0.25, mid[1] + 0.28, mid[2] + e * 0.35 + c * 0.25], 0.022, bark, { wet: 0, sides: 4 });
    s.spike('trunk', mid, [mid[0] + c * 0.2 + e * 0.3, mid[1] + 0.4, mid[2] + e * 0.2 - c * 0.3], 0.018, bark, { wet: 0, sides: 4 });
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2.3, y = 0.9 + i * 0.23;
    s.spike('trunk', [Math.cos(a) * 0.17, y, Math.sin(a) * 0.17], [Math.cos(a) * 0.38, y + 0.05, Math.sin(a) * 0.38], 0.022, bark, { wet: 0, sides: 4, tip: 0.008 });
  }
  return s.grow(110, (p, _, r) => (p[1] > 1.2 && Math.abs(p[0]) > 0.25
    ? { long: 0.1 + r() * 0.22, wide: 0.02, dir: [(r() - 0.5) * 0.2, -1, (r() - 0.5) * 0.2], color: r() < 0.5 ? moss : [60, 56, 40] } : null)).done();
}

const ASH: RGB = [128, 124, 120], SOOT: RGB = [44, 41, 40];

/** The Nochnitsa while the night lasts. */
export function hag(rough: boolean): Model {
  const robe: RGB = [62, 57, 54], s = new Sculpt(44, rough)
    .bone('hem', null, [0, 0, 0]).bone('waist', 'hem', [0, 1.1, 0]).bone('chest', 'waist', [0, 1.6, 0]).bone('head', 'chest', [0, 2.08, -0.1]).bone('jaw', 'head', [0, 2.2, -0.2]);
  for (const [k, n] of SIDES) s.bone(`arm${n}`, 'chest', [k * 0.24, 1.92, -0.04]).bone(`fore${n}`, `arm${n}`, [k * 0.42, 1.42, -0.06]).bone(`hand${n}`, `fore${n}`, [k * 0.44, 0.95, -0.24]);
  s.piece(0.048, {
    // The robe hangs in folds.
    bump: (x, y, z) => Math.sin(Math.atan2(x, z) * 11 + noise3(x * 3, y * 2, z * 3) * 5) * 0.028 * step(1.75, 0.6, y),
    paint: (p, _, c) => {
      blend(c, ASH, step(0.45, 0.7, noise3(p[0] * 6, p[1] * 3, p[2] * 6)) * 0.55 + step(0.7, 0, p[1]) * 0.35);
      blend(c, SOOT, step(0.55, 0.72, noise3(p[0] * 4 + 5, p[1] * 4, p[2] * 4)) * 0.7);
    },
  })
    .limb('hem', [0, 0.18, 0.04], [0, 0.95, 0], 0.46, 0.27, robe, { scale: [1, 0.6, 1], soft: 0.1 })
    .limb('waist', [0, 0.95, 0], [0, 1.35, 0], 0.27, 0.165, robe, { soft: 0.1 })
    .limb('chest', [0, 1.4, 0], [0, 1.82, -0.02], 0.16, 0.165, robe, { scale: [1.15, 1, 0.85] })
    .limb('chest', [0, 1.9, 0.02], [0, 2.1, -0.1], 0.11, 0.07, robe);
  for (const [k, n] of SIDES) {
    s.limb('chest', [k * 0.1, 1.9, -0.02], [k * 0.24, 1.9, -0.04], 0.09, 0.08, robe)
      .limb(`arm${n}`, [k * 0.25, 1.9, -0.04], [k * 0.42, 1.44, -0.06], 0.085, 0.075, robe)
      .limb(`fore${n}`, [k * 0.42, 1.42, -0.06], [k * 0.45, 1.08, -0.19], 0.078, 0.115, robe)
      .limb(`fore${n}`, [k * 0.45, 0.98, -0.23], [k * 0.45, 1.02, -0.21], 0.085, 0.07, SOOT, { cut: true, soft: 0.02 })
      .limb(`fore${n}`, [k * 0.44, 1.15, -0.16], [k * 0.44, 0.93, -0.25], 0.036, 0.03, ASH, { soft: 0 })
      .limb(`hand${n}`, [k * 0.44, 0.93, -0.25], [k * 0.44, 0.86, -0.28], 0.036, 0.038, ASH, { soft: 0.02 });
  }
  s.skin();
  const face = (p: P3) => Math.min(Math.hypot(Math.abs(p[0]) - 0.062, p[1] - 2.33) - 0.036, Math.hypot(p[0], (p[1] - 2.15) * 0.5) - 0.036);
  s.piece(0.019, {
    paint: (p, _, c) => {
      blend(c, SOOT, step(0.5, 0.75, noise3(p[0] * 13, p[1] * 11, p[2] * 13)) * 0.6);
      // The scalp is as dark as the hair on it.
      blend(c, [58, 55, 53], step(2.38, 2.44, p[1] + (p[2] + 0.25) * 0.5));
      if (p[2] < -0.2) blend(c, BLACK, step(0.022, -0.008, face(p)));
    },
  })
    .limb('head', [0, 2.35, -0.16], [0, 2.33, -0.22], 0.135, 0.115, ASH, { scale: [0.86, 1.1, 1] })
    .limb('head', [0, 2.24, -0.25], [0, 2.09, -0.25], 0.075, 0.045, ASH, { scale: [0.95, 1, 1] })
    .limb('head', [0, 2.33, -0.33], [0, 2.255, -0.352], 0.014, 0.017, ASH, { soft: 0.02 })
    .limb('chest', [0, 2.0, -0.03], [0, 2.2, -0.16], 0.06, 0.055, ASH)
    .limb('head', [0, 2.19, -0.35], [0, 2.1, -0.33], 0.024, 0.032, BLACK, { cut: true, soft: 0.015 });
  for (const [k] of SIDES) {
    s.limb('head', [k * 0.075, 2.27, -0.27], [k * 0.05, 2.25, -0.31], 0.03, 0.022, ASH, { soft: 0.025 })
      .limb('head', [k * 0.062, 2.33, -0.345], [k * 0.06, 2.33, -0.31], 0.037, 0.03, BLACK, { cut: true, soft: 0.015 });
  }
  s.skin();
  for (const [k, n] of SIDES) for (let i = 0; i < 4; i++) {
    const x = k * 0.44 + (i - 1.5) * 0.024, out = (i - 1.5) * 0.045;
    s.spike(`hand${n}`, [x, 0.87, -0.285], [x + out, 0.44 + Math.abs(i - 1.5) * 0.05, -0.44], 0.015, [94, 88, 82], { wet: 0.2, mid: [x + out, 0.67, -0.4], tip: 0.001 });
  }
  s.grow(420, (p, n, r) => {
    const shade = 0.6 + r() * 0.9;
    return p[1] > 2.3 && p[2] > -0.27 && n[2] > -0.75
      ? { long: 0.45 + r() * 0.75, wide: 0.02, dir: [n[0] * 0.45, -1, 0.1 + n[2] * 0.35], color: [64 * shade, 61 * shade, 59 * shade] } : null;
  });
  return s.grow(170, (p, n, r) => {
    const shade = 0.7 + r() * 0.8, sleeve = p[1] > 0.95 && p[1] < 1.2 && Math.abs(p[0]) > 0.34;
    return (p[1] < 0.75 && p[1] > 0.1) || sleeve
      ? { long: sleeve ? 0.2 + r() * 0.2 : 0.3 + r() * 0.35, wide: sleeve ? 0.05 : 0.12, dir: [n[0] * 0.45, -1, n[2] * 0.45], color: [56 * shade, 52 * shade, 50 * shade] } : null;
  }).done();
}

/** What she is by day: a heap of ash, with something in it that could be a hand. */
export function ashes(rough: boolean): Model {
  const s = new Sculpt(45, rough).bone('heap', null, [0, 0, 0]).piece(0.055, {
    bump: (x, y, z) => (noise3(x * 6, y * 6, z * 6) - 0.5) * 0.09 + (noise3(x * 17, y * 17, z * 17) - 0.5) * 0.03,
    paint: (p, n, c) => {
      blend(c, SOOT, step(0.45, 0.75, noise3(p[0] * 5, p[1] * 5, p[2] * 5)) * 0.75);
      blend(c, [168, 164, 158], step(0.4, 1, n[1]) * step(0.4, 0.7, noise3(p[0] * 9, p[1] * 9 + 7, p[2] * 9)) * 0.6);
    },
  }).limb('heap', [0, -0.15, 0], [0.03, 0.34, 0], 0.75, 0.2, ASH, { scale: [1.15, 0.75, 1.05], soft: 0.2 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.18, r = 0.55 + (i % 3) * 0.14;
    s.limb('heap', [Math.cos(a) * r, -0.05, Math.sin(a) * r], [Math.cos(a) * r * 0.8, 0.08, Math.sin(a) * r * 0.8], 0.27, 0.16, ASH, { scale: [1, 0.7, 1], soft: 0.2 });
  }
  s.skin().piece(0.02).limb('heap', [0.3, 0.1, 0.16], [0.38, 0.4, 0.24], 0.034, 0.036, ASH);
  for (let i = 0; i < 4; i++) {
    const x = 0.35 + i * 0.024, tall = 0.6 - Math.abs(i - 1.5) * 0.045;
    s.limb('heap', [x, 0.42, 0.24], [x + (i - 1.5) * 0.02, 0.52, 0.255], 0.015, 0.013, ASH, { soft: 0.01 })
      .limb('heap', [x + (i - 1.5) * 0.02, 0.52, 0.255], [x + (i - 1.5) * 0.02, tall, 0.21], 0.013, 0.009, ASH, { soft: 0.008 });
  }
  return s.skin().done();
}

/** The Vodyanoy: bloated, blind, and older than the plant. */
export function vodyanoy(rough: boolean): Model {
  const hide: RGB = [84, 104, 80], belly: RGB = [142, 146, 112], s = new Sculpt(46, rough)
    .bone('body', null, [0, 0.4, 0]).bone('head', 'body', [0, 1.4, 0]).bone('jaw', 'head', [0, 1.56, -0.12]);
  for (const [k, n] of SIDES) s.bone(`arm${n}`, 'body', [k * 0.5, 1.22, -0.06]).bone(`fore${n}`, `arm${n}`, [k * 0.78, 0.74, -0.32]).bone(`hand${n}`, `fore${n}`, [k * 0.66, 0.44, -0.84]);
  const slime = (p: P3, n: P3, c: RGB) => {
    blend(c, belly, step(0.2, 0.9, -n[2]) * step(1.4, 0.9, p[1]) * 0.8);
    blend(c, [40, 54, 40], step(0.45, 0.7, noise3(p[0] * 5, p[1] * 5, p[2] * 5)) * 0.7 + step(0.4, 1, n[1]) * 0.25);
    blend(c, [112, 66, 56], step(0.64, 0.78, noise3(p[0] * 7 + 4, p[1] * 7, p[2] * 7)) * 0.6);
  };
  /** Warts. */
  const warts = (x: number, y: number, z: number) => -0.035 * step(0.62, 0.85, noise3(x * 16, y * 16, z * 16));
  s.piece(0.054, { bump: warts, paint: slime })
    .limb('body', [0, 0.25, 0.04], [0, 0.72, -0.02], 0.44, 0.5, hide, { scale: [1.08, 1, 0.95], wet: 0.8, soft: 0.12 })
    .limb('body', [0, 0.8, 0], [0, 1.22, 0.02], 0.48, 0.36, hide, { scale: [1.12, 1, 0.85], wet: 0.8, soft: 0.12 })
    .limb('body', [0, 1.3, 0], [0, 1.5, -0.06], 0.33, 0.3, hide, { scale: [1.15, 1, 1], wet: 0.8, soft: 0.1 });
  for (const [k, n] of SIDES) {
    s.limb('body', [k * 0.3, 1.24, 0], [k * 0.5, 1.2, -0.05], 0.19, 0.17, hide, { wet: 0.8, soft: 0.1 })
      .limb('body', [k * 0.17, 1.02, -0.32], [k * 0.2, 0.98, -0.3], 0.15, 0.14, hide, { wet: 0.8, soft: 0.05 })
      .limb(`arm${n}`, [k * 0.52, 1.2, -0.06], [k * 0.78, 0.76, -0.32], 0.155, 0.1, hide, { wet: 0.8, soft: 0.08 })
      .limb(`fore${n}`, [k * 0.78, 0.74, -0.32], [k * 0.66, 0.46, -0.82], 0.115, 0.065, hide, { wet: 0.8 })
      .limb(`hand${n}`, [k * 0.66, 0.44, -0.84], [k * 0.64, 0.42, -0.94], 0.075, 0.07, hide, { wet: 0.8, scale: [1.2, 0.8, 1] });
    for (let i = 0; i < 3; i++) s.limb('body', [k * (0.36 - i * 0.02), 1.44 - i * 0.07, -0.16], [k * (0.39 - i * 0.02), 1.4 - i * 0.07, 0.02], 0.014, 0.014, GUMS, { cut: true, soft: 0.02 });
  }
  s.skin();
  s.piece(0.03, {
    bump: warts,
    paint: (p, n, c) => { slime(p, n, c); if (p[2] < -0.3) blend(c, GUMS, step(0.05, 0.015, Math.abs(p[1] - 1.56 + p[0] * p[0] * 0.5))); },
  })
    .limb('head', [0, 1.68, -0.12], [0, 1.68, -0.24], 0.335, 0.31, hide, { scale: [1.3, 0.74, 1], wet: 0.85 })
    .limb('head', [-0.22, 1.6, -0.46], [0.22, 1.6, -0.46], 0.055, 0.055, hide, { wet: 0.9, soft: 0.05 })
    .limb('body', [0, 1.4, 0], [0, 1.58, -0.06], 0.32, 0.3, hide, { scale: [1.15, 1, 1], wet: 0.8, soft: 0.1 })
    .limb('head', [-0.27, 1.515, -0.56], [0.27, 1.515, -0.56], 0.045, 0.045, GUMS, { cut: true, wet: 1, soft: 0.02 })
    .limb('head', [-0.2, 1.545, -0.56], [0.2, 1.545, -0.56], 0.05, 0.05, GUMS, { cut: true, wet: 1, soft: 0.02 });
  for (const [k] of SIDES) {
    s.limb('head', [k * 0.23, 1.86, -0.26], [k * 0.235, 1.87, -0.3], 0.125, 0.115, hide, { wet: 0.9, soft: 0.05 })
      .limb('head', [k * 0.05, 1.68, -0.6], [k * 0.05, 1.7, -0.57], 0.018, 0.012, BLACK, { cut: true, soft: 0.01 });
  }
  s.skin();
  s.piece(0.03, { bump: warts, paint: (p, n, c) => { slime(p, n, c); blend(c, GUMS, step(0.3, 0.8, n[1])); } })
    .limb('jaw', [-0.3, 1.46, -0.3], [0, 1.43, -0.5], 0.075, 0.075, hide, { wet: 0.9 }).limb('jaw', [0, 1.43, -0.5], [0.3, 1.46, -0.3], 0.075, 0.075, hide, { wet: 0.9 })
    .limb('jaw', [0, 1.4, -0.2], [0, 1.41, -0.34], 0.2, 0.17, belly, { scale: [1.2, 0.6, 1], wet: 0.9 }).skin();
  for (let i = 0; i < 15; i++) {
    const a = (i - 7) * 0.17, x = Math.sin(a) * 0.3, z = -0.24 - Math.cos(a) * 0.29, long = 0.045 + ((i * 5) % 4) * 0.014;
    s.spike('head', [x, 1.585, z], [x, 1.57 - long, z - 0.01], 0.013, [170, 164, 120]);
    if (i % 2) s.spike('jaw', [x * 0.95, 1.48, z + 0.02], [x * 0.95, 1.5 + long, z + 0.01], 0.012, [170, 164, 120]);
  }
  for (const [k, n] of SIDES) for (let i = 0; i < 4; i++) {
    const x = k * 0.64 + (i - 1.5) * 0.05, out = (i - 1.5) * 0.07;
    s.spike(`hand${n}`, [x, 0.43, -0.96], [x + out * 1.2, 0.33, -1.25], 0.03, [70, 84, 62], { mid: [x + out, 0.44, -1.12], wet: 0.9 });
  }
  return s.grow(260, (p, n, r) => {
    const shade = 0.6 + r() * 0.8, color: RGB = [62 * shade, 84 * shade, 36 * shade];
    // A beard of weed, and more of it on the shoulders.
    if (p[1] > 1.36 && p[1] < 1.5 && p[2] < -0.36) return { long: 0.45 + r() * 0.45, wide: 0.035, dir: [p[0] * 0.5, -1, -0.12], color };
    if (n[1] > 0.4 && p[1] > 1.05 && p[2] > -0.1 && r() < 0.35) return { long: 0.3 + r() * 0.4, wide: 0.035, dir: [n[0] * 0.8, -0.7, n[2] * 0.8], color };
    return null;
  }).done();
}
