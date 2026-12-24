import { BLACK, BONE, GUMS, RAW, SIDES, blend, step } from './creatures';
import { Sculpt, noise3, type Model, type P3 } from './sculpt';
import type { RGB } from './textures';

/** The shapes of the newer creatures. As in creatures.ts they look towards minus z, in metres. */

/** The Nav: a huge bird without feathers. It is modelled with its wings spread. */
export function nav(rough: boolean): Model {
  const skin: RGB = [150, 122, 110], thin: RGB = [112, 66, 60], dark: RGB = [58, 48, 48];
  const s = new Sculpt(71, rough)
    .bone('body', null, [0, 0.62, 0]).bone('neck', 'body', [0, 0.72, -0.24]).bone('head', 'neck', [0, 0.98, -0.5])
    .bone('jaw', 'head', [0, 0.95, -0.56]).bone('tail', 'body', [0, 0.6, 0.3]);
  for (const [k, n] of SIDES) {
    s.bone(`wing${n}`, 'body', [k * 0.12, 0.74, -0.1]).bone(`fore${n}`, `wing${n}`, [k * 0.62, 0.8, 0.02]).bone(`tip${n}`, `fore${n}`, [k * 1.15, 0.8, -0.16]);
    s.bone(`leg${n}`, 'body', [k * 0.1, 0.48, 0.12]).bone(`foot${n}`, `leg${n}`, [k * 0.12, 0.26, 0.2]);
  }
  const sick = (p: P3, n: P3, c: RGB) => {
    blend(c, dark, step(0.5, 0.78, noise3(p[0] * 7, p[1] * 7, p[2] * 7 + 2)) * 0.7 + step(0.4, 1, n[1]) * 0.3);
    blend(c, RAW, step(0.66, 0.8, noise3(p[0] * 10 + 4, p[1] * 10, p[2] * 10)) * 0.8);
  };
  s.piece(0.027, { paint: sick })
    .limb('body', [0, 0.62, -0.18], [0, 0.6, 0.12], 0.145, 0.105, skin, { scale: [0.85, 1.1, 1] })
    .limb('body', [0, 0.5, -0.2], [0, 0.46, 0.02], 0.045, 0.03, skin, { soft: 0.05 })
    .limb('tail', [0, 0.6, 0.18], [0, 0.6, 0.44], 0.09, 0.035, skin)
    .limb('neck', [0, 0.7, -0.26], [0, 0.88, -0.42], 0.075, 0.05, skin)
    .limb('neck', [0, 0.88, -0.42], [0, 0.99, -0.5], 0.05, 0.05, skin);
  for (let i = 0; i < 6; i++) s.limb('body', [0, 0.785 - Math.abs(i - 2) * 0.008, -0.24 + i * 0.09], [0, 0.79 - Math.abs(i - 2) * 0.008, -0.225 + i * 0.09], 0.024, 0.018, BONE, { soft: 0.03 });
  for (const [k, n] of SIDES) {
    s.limb(`wing${n}`, [k * 0.13, 0.72, -0.1], [k * 0.6, 0.8, 0.02], 0.075, 0.04, skin)
      .limb(`fore${n}`, [k * 0.62, 0.8, 0.02], [k * 1.14, 0.8, -0.16], 0.042, 0.028, skin, { soft: 0.03 });
    // Ribs on both sides.
    for (let i = 0; i < 4; i++) s.limb('body', [k * 0.1, 0.72, -0.18 + i * 0.075], [k * 0.12, 0.54, -0.2 + i * 0.075], 0.013, 0.012, skin, { soft: 0.02 });
    s.limb(`leg${n}`, [k * 0.09, 0.5, 0.1], [k * 0.12, 0.28, 0.19], 0.055, 0.026, skin)
      .limb(`foot${n}`, [k * 0.12, 0.26, 0.2], [k * 0.12, 0.05, 0.14], 0.02, 0.018, dark, { soft: 0.02 });
  }
  s.skin();
  s.piece(0.0165, { paint: (p, n, c) => { sick(p, n, c); if (p[2] < -0.6) blend(c, [40, 34, 30], step(-0.62, -0.7, p[2])); } })
    .limb('neck', [0, 0.95, -0.46], [0, 0.99, -0.52], 0.05, 0.05, skin)
    .limb('head', [0, 1.01, -0.53], [0, 1.0, -0.6], 0.067, 0.05, skin, { scale: [0.9, 0.95, 1.1] })
    .limb('head', [0, 0.99, -0.62], [0, 0.95, -0.86], 0.034, 0.012, BLACK, { scale: [0.75, 1, 1], soft: 0.03, wet: 0.7 });
  for (const [k] of SIDES) s.limb('head', [k * 0.066, 1.015, -0.575], [k * 0.06, 1.015, -0.575], 0.02, 0.02, BLACK, { cut: true, soft: 0.008 });
  s.skin();
  s.piece(0.0165, { paint: (_, n, c) => blend(c, GUMS, step(0.2, 0.7, n[1])) })
    .limb('jaw', [0, 0.945, -0.56], [0, 0.915, -0.81], 0.026, 0.01, BLACK, { soft: 0.02, wet: 0.7 }).skin();
  // What is left of the wings: skin stretched between long fingers.
  s.piece(0.032, { paint: (p, n, c) => { blend(c, dark, noise3(p[0] * 6, p[2] * 6, 3) * 0.7); blend(c, RAW, step(0.6, 0.8, noise3(p[0] * 9, p[2] * 9, 8)) * 0.5); void n; } });
  for (const [k, n] of SIDES) {
    s.limb(`wing${n}`, [k * 0.22, 0.74, 0.06], [k * 0.56, 0.785, 0.16], 0.2, 0.22, thin, { scale: [1, 0.11, 1], soft: 0.05 })
      .limb(`fore${n}`, [k * 0.66, 0.785, 0.15], [k * 1.08, 0.79, 0.02], 0.22, 0.2, thin, { scale: [1, 0.11, 1], soft: 0.05 });
    for (let i = 0; i < 4; i++) {
      const a = 0.15 + i * 0.42;
      s.limb(`tip${n}`, [k * 1.12, 0.795, -0.12], [k * (1.12 + Math.cos(a) * 0.62), 0.79, -0.12 + Math.sin(a) * 0.6], 0.042, 0.02, thin, { scale: [1, 0.6, 1], soft: 0.045 });
    }
  }
  s.skin();
  for (const [k, n] of SIDES) {
    for (let i = 0; i < 4; i++) {
      const a = 0.15 + i * 0.42;
      s.spike(`tip${n}`, [k * 1.14, 0.81, -0.14], [k * (1.12 + Math.cos(a) * 0.86), 0.79, -0.12 + Math.sin(a) * 0.82], 0.017, BONE, { wet: 0.2 });
    }
    s.spike(`tip${n}`, [k * 1.14, 0.8, -0.17], [k * 1.2, 0.76, -0.32], 0.018, BLACK);
    for (const t of [-1, 0, 1, 2]) s.spike(`foot${n}`, [k * 0.12, 0.05, 0.14], t === 2 ? [k * 0.12, 0.01, 0.25] : [k * 0.12 + t * 0.06, 0.005, -0.01 + Math.abs(t) * 0.03], 0.017, BLACK, { mid: t === 2 ? undefined : [k * 0.12 + t * 0.035, 0.035, 0.06] });
  }
  // A few quills never fell out.
  return s.grow(150, (p, n, r) => {
    const shade = 0.6 + r() * 0.7, color: RGB = [46 * shade, 42 * shade, 44 * shade];
    if (p[2] > 0.32 && Math.abs(p[0]) < 0.12) return { long: 0.2 + r() * 0.25, wide: 0.04, dir: [(r() - 0.5) * 0.7, 0, 1], color };
    if (Math.abs(p[0]) > 0.3 && p[2] > 0.12 && Math.abs(n[1]) < 0.8) return { long: 0.12 + r() * 0.22, wide: 0.035, dir: [Math.sign(p[0]) * 0.2, -0.05, 1], color };
    if (p[1] > 0.8 && Math.abs(p[0]) < 0.1 && n[1] > 0 && r() < 0.5) return { long: 0.05 + r() * 0.07, wide: 0.012, dir: [n[0], 0.7, 0.6], color };
    return null;
  }).done();
}

/** The Kikimora: a house spirit that has lived in the walls for too long. */
export function kikimora(rough: boolean): Model {
  const skin: RGB = [126, 116, 96], cloth: RGB = [92, 34, 30], s = new Sculpt(72, rough)
    .bone('body', null, [0, 0.95, 0.05]).bone('chest', 'body', [0, 1.1, -0.12]).bone('head', 'chest', [0, 1.36, -0.3]).bone('jaw', 'head', [0, 1.33, -0.38]);
  /** Knee and foot of each leg, front to back. */
  const legs = [['A', 0.62, -0.42, 0.78, -0.78], ['B', 0.74, 0.02, 1.02, -0.02], ['C', 0.6, 0.46, 0.76, 0.84]] as const;
  for (const [k, n] of SIDES) {
    for (const [l, x, z, fx, fz] of legs) s.bone(`up${l}${n}`, 'body', [k * 0.13, 1.0, z * 0.22]).bone(`low${l}${n}`, `up${l}${n}`, [k * x, 1.5, z]).bone(`toe${l}${n}`, `low${l}${n}`, [k * fx, 0.2, fz]);
    s.bone(`arm${n}`, 'chest', [k * 0.16, 1.2, -0.2]).bone(`hand${n}`, `arm${n}`, [k * 0.24, 0.98, -0.42]);
  }
  const old = (p: P3, n: P3, c: RGB) => {
    blend(c, [72, 62, 50], step(0.45, 0.75, noise3(p[0] * 8, p[1] * 8, p[2] * 8)) * 0.7 + step(0.5, 1, n[1]) * 0.25);
    blend(c, [74, 90, 58], step(0.6, 0.78, noise3(p[0] * 6 + 7, p[1] * 6, p[2] * 6)) * 0.6);
  };
  s.piece(0.028, { paint: old })
    .limb('body', [0, 0.95, 0.26], [0, 1.0, 0.0], 0.17, 0.13, skin, { scale: [1, 0.95, 1] })
    .limb('chest', [0, 1.06, -0.05], [0, 1.2, -0.2], 0.125, 0.12, skin)
    .limb('chest', [0, 1.2, -0.2], [0, 1.34, -0.3], 0.065, 0.05, skin);
  for (let i = 0; i < 7; i++) s.limb(i < 3 ? 'chest' : 'body', [0, 1.3 - i * 0.035, -0.12 + i * 0.08], [0, 1.31 - i * 0.035, -0.1 + i * 0.08], 0.026, 0.02, skin, { soft: 0.03 });
  for (const [k, n] of SIDES) {
    for (const [l, x, z, fx, fz] of legs) {
      s.limb(`up${l}${n}`, [k * 0.1, 0.99, z * 0.2], [k * x, 1.5, z], 0.055, 0.03, skin)
        .limb(`low${l}${n}`, [k * x, 1.5, z], [k * x, 1.5, z], 0.038, 0.038, skin, { soft: 0.02 })
        .limb(`low${l}${n}`, [k * x, 1.5, z], [k * fx, 0.22, fz], 0.03, 0.018, skin, { soft: 0.02 })
        .limb(`toe${l}${n}`, [k * fx, 0.22, fz], [k * fx, 0.05, fz], 0.022, 0.02, [80, 62, 42], { soft: 0.02 });
    }
    s.limb(`arm${n}`, [k * 0.13, 1.2, -0.2], [k * 0.24, 1.0, -0.4], 0.04, 0.022, skin, { soft: 0.03 })
      .limb(`hand${n}`, [k * 0.24, 0.98, -0.42], [k * 0.1, 1.02, -0.58], 0.02, 0.022, skin, { soft: 0.02 });
  }
  s.skin();
  // The head: a long nose, a pouch full of spit, and a kerchief that somebody embroidered once.
  s.piece(0.0175, {
    paint: (p, n, c) => {
      const scarf = p[1] + p[2] * 0.62 > 1.29 && p[2] > -0.47 ? 1 : 0;
      if (scarf) {
        c[0] = cloth[0]; c[1] = cloth[1]; c[2] = cloth[2];
        blend(c, [170, 150, 120], step(0.72, 0.8, Math.abs(Math.sin(p[0] * 34)) * Math.abs(Math.sin((p[1] + p[2]) * 34))) * 0.8);
        blend(c, [40, 26, 22], noise3(p[0] * 14, p[1] * 14, p[2] * 14) * 0.7);
      } else old(p, n, c);
      if (p[2] < -0.42 && p[1] < 1.33) blend(c, GUMS, step(0.1, 0.6, -n[1]) * 0.8);
      if (p[1] < 1.3 && p[2] < -0.24) blend(c, [150, 170, 60], step(1.3, 1.22, p[1]) * 0.75);
    },
  })
    .limb('head', [0, 1.42, -0.32], [0, 1.41, -0.38], 0.115, 0.098, skin, { scale: [0.92, 1, 1] })
    .limb('head', [0, 1.475, -0.26], [0, 1.46, -0.2], 0.105, 0.07, cloth, { soft: 0.02 })
    .limb('head', [0, 1.42, -0.46], [0, 1.33, -0.68], 0.026, 0.013, skin, { soft: 0.03 })
    .limb('head', [0, 1.375, -0.55], [0, 1.372, -0.555], 0.022, 0.02, skin, { soft: 0.02 })
    .limb('head', [-0.07, 1.455, -0.445], [0.07, 1.455, -0.445], 0.018, 0.018, skin, { soft: 0.02 })
    .limb('chest', [0, 1.24, -0.33], [0, 1.27, -0.34], 0.075, 0.07, [140, 150, 70], { soft: 0.03, wet: 1 });
  for (const [k] of SIDES) s.limb('head', [k * 0.045, 1.425, -0.475], [k * 0.043, 1.425, -0.455], 0.024, 0.022, BLACK, { cut: true, soft: 0.01 });
  s.skin();
  s.piece(0.0175, { paint: (_, n, c) => blend(c, GUMS, step(0.2, 0.7, n[1])) })
    .limb('jaw', [-0.045, 1.335, -0.37], [0, 1.3, -0.5], 0.022, 0.024, skin).limb('jaw', [0.045, 1.335, -0.37], [0, 1.3, -0.5], 0.022, 0.024, skin)
    .limb('jaw', [0, 1.3, -0.5], [0, 1.325, -0.55], 0.02, 0.01, skin, { soft: 0.02 }).skin();
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.017; s.spike('head', [x, 1.345, -0.455], [x, 1.312, -0.465], 0.007, BONE); }
  for (const [k, n] of SIDES) {
    // Hen's feet.
    for (const [l, , , fx, fz] of legs) for (const t of [-1, 0, 1, 2]) {
      const a = Math.atan2(-fz, k * fx) + t * 0.6 + (t === 2 ? Math.PI - 1.2 : 0), far = t === 2 ? 0.1 : 0.19;
      s.spike(`toe${l}${n}`, [k * fx, 0.06, fz], [k * fx + Math.cos(a) * far, 0.004, fz - Math.sin(a) * far], 0.019, [92, 72, 46], { mid: [k * fx + Math.cos(a) * far * 0.55, 0.05, fz - Math.sin(a) * far * 0.55], wet: 0.2 });
    }
    for (let i = 0; i < 4; i++) s.spike(`hand${n}`, [k * (0.11 - i * 0.008), 1.03 - i * 0.014, -0.585], [k * (0.02 - i * 0.012), 1.03 - i * 0.03, -0.72 + i * 0.01], 0.01, skin, { mid: [k * 0.07, 1.05 - i * 0.02, -0.67], wet: 0.1 });
  }
  // Long grey hair, and yarn that hangs from everything she has touched.
  s.grow(150, (p, n, r) => (p[1] > 1.36 && p[2] > -0.42 && Math.abs(n[0]) > 0.35
    ? { long: 0.2 + r() * 0.35, wide: 0.014, dir: [n[0] * 0.4, -1, 0.15], color: [112, 108, 100] } : null));
  return s.grow(90, (p, n, r) => {
    const shade = 0.6 + r() * 0.6;
    if (p[1] < 1.16 && p[1] > 0.82 && Math.abs(p[0]) < 0.2 && p[2] > -0.2) return { long: 0.18 + r() * 0.4, wide: 0.06, dir: [n[0] * 0.3, -1, n[2] * 0.3], color: [cloth[0] * shade * 0.7, cloth[1] * shade, cloth[2] * shade] };
    return p[1] > 0.5 && Math.abs(p[0]) > 0.3 && r() < 0.1 ? { long: 0.15 + r() * 0.4, wide: 0.01, dir: [0, -1, 0], color: [150, 140, 120] } : null;
  }).done();
}

/** Where the Volot is sore: places on its back that glow. */
export const SORES: [P3, number][] = [[[0.02, 2.62, 0.66], 0.2], [[-0.34, 2.36, 0.68], 0.13], [[0.33, 2.3, 0.7], 0.15], [[0.06, 2.06, 0.68], 0.12]];

/** The Volot: a giant that the Zone has put together again, with the walls that fell on it. */
export function volot(rough: boolean): Model {
  const hide: RGB = [104, 88, 78], slab: RGB = [134, 130, 122], rust: RGB = [104, 56, 34], s = new Sculpt(73, rough)
    .bone('pelvis', null, [0, 1.25, 0.24]).bone('spine', 'pelvis', [0, 1.5, 0.2]).bone('chest', 'spine', [0, 1.95, 0.05]).bone('head', 'chest', [0, 2.3, -0.5]).bone('jaw', 'head', [0, 2.2, -0.58]);
  for (const [k, n] of SIDES) {
    s.bone(`arm${n}`, 'chest', [k * 0.78, 2.42, -0.12]).bone(`fore${n}`, `arm${n}`, [k * 1.02, 1.5, -0.2]).bone(`hand${n}`, `fore${n}`, [k * 0.95, 0.52, -0.46]);
    s.bone(`thigh${n}`, 'pelvis', [k * 0.3, 1.2, 0.24]).bone(`shin${n}`, `thigh${n}`, [k * 0.42, 0.68, 0.06]).bone(`foot${n}`, `shin${n}`, [k * 0.42, 0.16, 0.26]);
  }
  const scarred = (p: P3, n: P3, c: RGB) => {
    blend(c, [62, 52, 48], step(0.45, 0.75, noise3(p[0] * 3, p[1] * 3, p[2] * 3)) * 0.7 + step(0.9, 0.1, p[1]) * 0.4);
    blend(c, RAW, step(0.62, 0.76, noise3(p[0] * 5 + 6, p[1] * 5, p[2] * 5)) * 0.7);
    // The back is raw where the growths sit.
    for (const [[x, y, z], r] of SORES) blend(c, [150, 62, 30], step(r * 2, r * 0.9, Math.hypot(p[0] - x, p[1] - y, p[2] - z)) * 0.9);
    void n;
  };
  const wrinkles = (x: number, y: number, z: number) => (noise3(x * 9, y * 9, z * 9) - 0.5) * 0.05;
  s.piece(0.058, { bump: wrinkles, paint: scarred })
    .limb('pelvis', [0, 1.2, 0.26], [0, 1.45, 0.2], 0.34, 0.36, hide, { scale: [1.15, 1, 0.9], soft: 0.14 })
    .limb('spine', [0, 1.5, 0.2], [0, 1.9, 0.12], 0.38, 0.5, hide, { scale: [1.15, 1, 0.95], soft: 0.14 })
    .limb('chest', [0, 2.0, 0.04], [0, 2.4, 0.08], 0.56, 0.52, hide, { scale: [1.3, 1, 0.95], soft: 0.16 })
    .limb('chest', [0, 2.6, 0.16], [0, 2.72, 0.22], 0.36, 0.26, hide, { scale: [1.5, 0.9, 1], soft: 0.16 })
    .limb('chest', [0, 2.38, -0.28], [0, 2.32, -0.5], 0.24, 0.19, hide, { soft: 0.12 });
  for (const [k, n] of SIDES) {
    s.limb('chest', [k * 0.5, 2.5, -0.02], [k * 0.78, 2.46, -0.1], 0.36, 0.33, hide, { soft: 0.14 })
      .limb(`arm${n}`, [k * 0.8, 2.4, -0.12], [k * 1.02, 1.54, -0.2], 0.3, 0.2, hide, { soft: 0.1 })
      .limb(`fore${n}`, [k * 1.02, 1.48, -0.2], [k * 0.96, 0.6, -0.44], 0.22, 0.25, hide, { soft: 0.1 })
      .limb(`hand${n}`, [k * 0.95, 0.42, -0.48], [k * 0.93, 0.24, -0.56], 0.24, 0.2, hide, { soft: 0.08 })
      .limb(`thigh${n}`, [k * 0.28, 1.18, 0.24], [k * 0.42, 0.7, 0.06], 0.27, 0.19, hide, { soft: 0.12 })
      .limb(`shin${n}`, [k * 0.42, 0.66, 0.06], [k * 0.42, 0.2, 0.26], 0.18, 0.13, hide, { soft: 0.08 })
      .limb(`foot${n}`, [k * 0.42, 0.13, 0.24], [k * 0.44, 0.09, -0.08], 0.15, 0.12, hide, { soft: 0.07 });
    for (let i = 0; i < 4; i++) s.limb(`hand${n}`, [k * (0.77 + i * 0.105), 0.2, -0.64], [k * (0.77 + i * 0.105), 0.07, -0.86 + (i % 2) * 0.05], 0.085, 0.06, hide, { soft: 0.03 });
  }
  for (const [[x, y, z], r] of SORES) s.limb('chest', [x, y, z - 0.1], [x, y, z - 0.03], r * 1.25, r * 0.95, RAW, { soft: 0.08, wet: 1 });
  s.skin();
  // A small head between the shoulders, with eyes that have nearly grown shut.
  s.piece(0.03, {
    bump: (x, y, z) => (noise3(x * 16, y * 16, z * 16) - 0.5) * 0.022,
    paint: (p, n, c) => { scarred(p, n, c); if (p[2] < -0.72 && p[1] < 2.24) blend(c, GUMS, step(0.1, 0.6, -n[1])); },
  })
    .limb('chest', [0, 2.34, -0.4], [0, 2.32, -0.56], 0.2, 0.17, hide)
    .limb('head', [0, 2.4, -0.62], [0, 2.32, -0.72], 0.17, 0.14, hide, { scale: [1.05, 1, 1] })
    .limb('head', [-0.12, 2.42, -0.78], [0.12, 2.42, -0.78], 0.05, 0.05, hide, { soft: 0.04 })
    .limb('head', [0, 2.33, -0.85], [0, 2.3, -0.86], 0.045, 0.05, hide, { soft: 0.04 });
  for (const [k] of SIDES) s.limb('head', [k * 0.075, 2.365, -0.86], [k * 0.075, 2.365, -0.8], 0.028, 0.026, BLACK, { cut: true, soft: 0.015 });
  s.skin();
  s.piece(0.03, { paint: (_, n, c) => blend(c, GUMS, step(0.2, 0.7, n[1])) })
    .limb('jaw', [-0.13, 2.2, -0.62], [-0.07, 2.13, -0.86], 0.07, 0.07, hide).limb('jaw', [0.13, 2.2, -0.62], [0.07, 2.13, -0.86], 0.07, 0.07, hide).limb('jaw', [-0.07, 2.13, -0.86], [0.07, 2.13, -0.86], 0.07, 0.07, hide).skin();
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.034, long = i === 1 || i === 5 ? 0.13 : 0.055;
    s.spike('jaw', [x * 1.15, 2.17, -0.9], [x * 1.3, 2.18 + long, -0.915], 0.02, BONE);
  }

  // Broken wall panels that have grown into the hide, with the iron still in them. Only in front.
  const chips = (x: number, y: number, z: number) => (noise3(x * 7, y * 7, z * 7) - 0.5) * 0.03 + (noise3(x * 24, y * 24, z * 24) - 0.5) * 0.018;
  s.piece(0.036, {
    bump: chips,
    paint: (p, _, c) => {
      blend(c, [92, 88, 80], step(0.4, 0.75, noise3(p[0] * 4, p[1] * 4, p[2] * 4 + 5)) * 0.8);
      blend(c, rust, step(0.62, 0.8, noise3(p[0] * 6, p[1] * 2.2, p[2] * 6)) * 0.8);
    },
  });
  /** Bone, middle, half width, half height, and how far it leans. */
  const plates: [string, P3, number, number, number][] = [
    ['chest', [0.26, 2.16, -0.58], 0.24, 0.26, 0.05], ['chest', [-0.3, 2.06, -0.55], 0.22, 0.32, -0.08], ['chest', [-0.02, 1.72, -0.42], 0.24, 0.16, 0.02],
    ['armL', [-0.98, 2.38, -0.36], 0.2, 0.28, -0.1], ['armR', [0.98, 2.42, -0.34], 0.23, 0.24, 0.12], ['foreL', [-1.06, 1.1, -0.56], 0.16, 0.36, 0], ['foreR', [1.06, 1.12, -0.55], 0.17, 0.32, 0],
    ['thighL', [-0.42, 0.95, -0.17], 0.14, 0.2, 0], ['thighR', [0.44, 0.92, -0.16], 0.15, 0.17, 0],
  ];
  for (const [bone, at, w, h, lean] of plates) {
    const r = Math.hypot(w, h), [x, y, z] = at;
    s.limb(bone, at, at, r, r, slab, { soft: 0.012, block: { half: [w, h, 0.075], lean: lean * 2 } });
    // Every panel has lost a corner.
    const k = x > 0 ? 1 : -1;
    s.limb(bone, [x + k * w, y + h, z], [x + k * w, y + h, z], w * 0.7, w * 0.7, slab, { cut: true, soft: 0.01, block: { half: [w * 0.42, h * 0.4, 0.3], lean: 0.6 } });
  }
  s.skin();
  plates.forEach(([bone, [x, y, z], w, h], i) => {
    for (let j = 0; j < 3; j++) {
      const t = (j - 1) * 0.6, up = (i + j) % 2 ? 1 : -1, bend = ((i * 7 + j * 5) % 5 - 2) * 0.05;
      s.spike(bone, [x + w * t, y + up * h * 0.9, z], [x + w * t + bend, y + up * (h + 0.3), z - 0.1 - Math.abs(bend)], 0.014, rust, { wet: 0.1, tip: 0.011, mid: [x + w * t + bend * 0.3, y + up * (h + 0.14), z - 0.01], sides: 5 });
    }
  });
  return s.grow(140, (p, n, r) => {
    const shade = 0.6 + r() * 0.6;
    return p[1] > 1.1 && p[2] > 0.05 && n[1] > -0.2 && !SORES.some(([[x, y, z], q]) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) < q * 1.6)
      ? { long: 0.12 + r() * 0.22, wide: 0.022, dir: [n[0] * 0.5, -0.7, 0.6], color: [50 * shade, 44 * shade, 40 * shade] } : null;
  }).done();
}

/** The Anchutka: a small imp of the marshes, blown up with gas. */
export function anchutka(rough: boolean): Model {
  const skin: RGB = [112, 118, 70], belly: RGB = [176, 168, 72], s = new Sculpt(74, rough)
    .bone('body', null, [0, 0.4, 0]).bone('head', 'body', [0, 0.62, -0.04]).bone('jaw', 'head', [0, 0.68, -0.14]);
  for (const [k, n] of SIDES) {
    s.bone(`arm${n}`, 'body', [k * 0.17, 0.55, -0.02]).bone(`hand${n}`, `arm${n}`, [k * 0.3, 0.4, -0.1]);
    s.bone(`leg${n}`, 'body', [k * 0.09, 0.27, 0.02]).bone(`foot${n}`, `leg${n}`, [k * 0.12, 0.14, -0.04]);
  }
  const boils = (x: number, y: number, z: number) => -0.02 * step(0.62, 0.82, noise3(x * 24, y * 24, z * 24));
  const bog = (p: P3, n: P3, c: RGB) => {
    blend(c, [58, 62, 40], step(0.45, 0.72, noise3(p[0] * 12, p[1] * 12, p[2] * 12)) * 0.7 + step(0.4, 1, n[1]) * 0.25);
    blend(c, belly, step(0.1, 0.8, -n[2]) * step(0.6, 0.45, p[1]) * 0.8);
    // Veins on the belly.
    blend(c, [120, 40, 40], step(0.07, 0.0, Math.abs(noise3(p[0] * 13 + 3, p[1] * 13, p[2] * 13) - 0.5)) * step(0.7, 0.4, p[1]) * 0.75);
  };
  s.piece(0.021, { bump: boils, paint: bog })
    .limb('body', [0, 0.38, -0.02], [0, 0.45, 0.01], 0.2, 0.17, skin, { scale: [1, 1, 1.05], wet: 0.8 });
  for (const [k, n] of SIDES) {
    s.limb('body', [k * 0.08, 0.56, 0], [k * 0.16, 0.55, -0.01], 0.06, 0.045, skin, { wet: 0.6 })
      .limb(`arm${n}`, [k * 0.17, 0.55, -0.02], [k * 0.3, 0.41, -0.1], 0.036, 0.024, skin, { soft: 0.03, wet: 0.5 })
      .limb(`hand${n}`, [k * 0.3, 0.4, -0.1], [k * 0.28, 0.3, -0.21], 0.024, 0.026, skin, { soft: 0.02, wet: 0.5 })
      .limb(`leg${n}`, [k * 0.09, 0.28, 0.02], [k * 0.13, 0.15, -0.05], 0.055, 0.03, skin, { soft: 0.04, wet: 0.5 })
      .limb(`foot${n}`, [k * 0.13, 0.14, -0.045], [k * 0.13, 0.04, 0.02], 0.026, 0.022, skin, { soft: 0.02 })
      // No heels: the old stories say so.
      .limb(`foot${n}`, [k * 0.13, 0.025, 0.01], [k * 0.14, 0.02, -0.12], 0.024, 0.045, skin, { soft: 0.02, scale: [1.2, 0.5, 1] });
  }
  s.skin();
  s.piece(0.0145, {
    bump: (x, y, z) => boils(x, y, z) * 0.6,
    paint: (p, n, c) => { bog([p[0], p[1] + 1, p[2]], n, c); if (p[2] < -0.13) blend(c, GUMS, step(0.02, 0.005, Math.abs(p[1] - 0.685 - p[0] * p[0] * 1.6)) * step(0.15, 0.11, Math.abs(p[0]))); },
  })
    .limb('body', [0, 0.56, 0], [0, 0.64, -0.03], 0.09, 0.08, skin, { wet: 0.6 })
    .limb('head', [0, 0.75, -0.05], [0, 0.74, -0.09], 0.135, 0.12, skin, { scale: [1.15, 0.88, 1], wet: 0.7 })
    .limb('head', [0, 0.745, -0.2], [0, 0.73, -0.235], 0.026, 0.028, skin, { soft: 0.02, wet: 0.7 });
  for (const [k] of SIDES) {
    s.limb('head', [k * 0.066, 0.785, -0.195], [k * 0.062, 0.785, -0.16], 0.034, 0.03, BLACK, { cut: true, soft: 0.01 })
      .limb('head', [k * 0.13, 0.78, -0.04], [k * 0.27, 0.85, 0.0], 0.034, 0.008, skin, { scale: [1, 1, 0.5], soft: 0.03 })
      .limb('head', [k * 0.03, 0.83, -0.16], [k * 0.1, 0.835, -0.15], 0.018, 0.016, skin, { soft: 0.015 });
  }
  s.limb('head', [-0.1, 0.695, -0.2], [0.1, 0.695, -0.2], 0.014, 0.014, GUMS, { cut: true, soft: 0.008 }).skin();
  for (const [k, n] of SIDES) {
    s.spike('head', [k * 0.07, 0.85, -0.05], [k * 0.12, 0.97, 0.0], 0.02, [70, 58, 44], { mid: [k * 0.115, 0.91, -0.04], wet: 0.2 });
    for (let i = 0; i < 3; i++) s.spike(`hand${n}`, [k * 0.28 + (i - 1) * 0.016, 0.29, -0.22], [k * 0.28 + (i - 1) * 0.035, 0.235, -0.3], 0.009, BLACK);
  }
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.022, z = -0.195 + x * x * 2.2; s.spike('head', [x, i % 2 ? 0.71 : 0.68, z], [x, i % 2 ? 0.68 : 0.708, z - 0.008], 0.0065, BONE); }
  return s.grow(45, (p, n, r) => (p[1] > 0.8 && p[2] > -0.12 && n[1] > 0.2 ? { long: 0.06 + r() * 0.12, wide: 0.01, dir: [n[0] * 0.8 + (r() - 0.5), 0.7, 0.5], color: [44, 50, 30] } : null)).done();
}
