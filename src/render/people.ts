/** People of today, modelled like the creatures: the rescue team, and Vera. They look towards minus z. */
import { SIDES, blend, step } from './creatures';
import { Sculpt, noise3, type Model, type P3 } from './sculpt';
import type { RGB } from './textures';

const mud = (from: number) => (p: P3, n: P3, c: RGB) => {
  blend(c, [74, 64, 48], step(from, 0.05, p[1]) * 0.75 * noise3(p[0] * 9, p[1] * 7, p[2] * 9) + step(0.62, 0.8, noise3(p[0] * 6 + 4, p[1] * 5, p[2] * 6)) * 0.35);
  blend(c, [60, 58, 54], step(0.3, 1, -n[1]) * 0.3);
};
/** Cloth lies in folds, mostly at the joints. */
const folds = (deep: number) => (x: number, y: number, z: number) => (Math.abs(noise3(x * 9, y * 21 + x * 6, z * 9) - 0.5) - 0.25) * deep;

/** One of the rescue team: a sealed suit with a hood, a mask with one wide glass, and an air pack. Both hands are on the rifle. */
export function rescuer(rough: boolean): Model {
  const suit: RGB = [206, 202, 188], dark: RGB = [40, 41, 42], strap: RGB = [62, 60, 52], band: RGB = [214, 128, 34], glass: RGB = [18, 22, 26], rubber: RGB = [30, 30, 30];
  const s = new Sculpt(71, rough).bone('pelvis', null, [0, 0.98, 0]).bone('chest', 'pelvis', [0, 1.12, 0]).bone('head', 'chest', [0, 1.55, -0.01]);
  for (const [k, n] of SIDES) {
    s.bone(`thigh${n}`, 'pelvis', [k * 0.1, 0.94, 0]).bone(`shin${n}`, `thigh${n}`, [k * 0.115, 0.5, -0.015]).bone(`foot${n}`, `shin${n}`, [k * 0.12, 0.1, 0.01]);
    s.bone(`arm${n}`, 'chest', [k * 0.2, 1.44, 0]);
  }
  s.bone('foreL', 'armL', [-0.27, 1.17, -0.1]).bone('foreR', 'armR', [0.29, 1.17, 0]);
  s.piece(0.024, { bump: folds(0.03), paint: mud(0.6) })
    .limb('pelvis', [0, 0.93, 0], [0, 1.04, 0], 0.15, 0.15, suit, { scale: [1.12, 1, 0.86] })
    .limb('chest', [0, 1.1, 0], [0, 1.36, -0.01], 0.152, 0.176, suit, { scale: [1.12, 1, 0.84] })
    .limb('chest', [-0.13, 1.45, 0], [0.13, 1.45, 0], 0.085, 0.085, suit)
    .limb('chest', [0, 1.46, 0], [0, 1.56, -0.01], 0.1, 0.09, suit)
    .limb('head', [0, 1.66, 0.012], [0, 1.72, 0], 0.122, 0.118, suit, { scale: [0.94, 1.08, 1.05] });
  for (const [k, n] of SIDES) {
    s.limb(`thigh${n}`, [k * 0.095, 0.9, 0], [k * 0.115, 0.52, -0.015], 0.106, 0.078, suit)
      .limb(`shin${n}`, [k * 0.115, 0.5, -0.015], [k * 0.12, 0.2, 0.005], 0.078, 0.074, suit);
  }
  // The left hand holds the barrel, the right one the grip.
  s.limb('armL', [-0.2, 1.44, 0], [-0.27, 1.17, -0.1], 0.076, 0.062, suit).limb('foreL', [-0.27, 1.17, -0.1], [-0.05, 1.19, -0.37], 0.06, 0.046, suit)
    .limb('armR', [0.2, 1.44, 0], [0.29, 1.17, 0], 0.076, 0.062, suit).limb('foreR', [0.29, 1.17, 0], [0.12, 1.14, -0.2], 0.06, 0.046, suit).skin();
  // Boots, gloves, the mask and what hangs on straps.
  s.piece(0.02);
  for (const [k, n] of SIDES) s.limb(`shin${n}`, [k * 0.12, 0.25, 0.005], [k * 0.12, 0.09, 0.012], 0.082, 0.072, rubber, { wet: 0.5 }).limb(`foot${n}`, [k * 0.12, 0.055, 0.03], [k * 0.125, 0.045, -0.15], 0.062, 0.054, rubber, { wet: 0.5 });
  s.limb('foreL', [-0.035, 1.19, -0.385], [0.035, 1.2, -0.42], 0.048, 0.042, rubber, { wet: 0.4 }).limb('foreR', [0.115, 1.14, -0.215], [0.07, 1.16, -0.24], 0.048, 0.042, rubber, { wet: 0.4 }).skin();
  s.piece(0.016)
    .limb('head', [0, 1.69, -0.07], [0, 1.69, -0.09], 0.096, 0.09, dark, { scale: [0.98, 1.05, 0.75] })
    .limb('head', [-0.034, 1.715, -0.1], [0.034, 1.715, -0.1], 0.052, 0.052, glass, { soft: 0.008, wet: 1, scale: [1, 0.86, 0.82] })
    .limb('head', [0, 1.625, -0.12], [0, 1.612, -0.165], 0.036, 0.034, dark, { soft: 0.012 })
    .limb('head', [-0.062, 1.625, -0.1], [-0.105, 1.605, -0.135], 0.036, 0.04, strap, { soft: 0.008 }).skin();
  s.piece(0.022)
    .limb('chest', [-0.075, 1.12, 0.185], [-0.075, 1.4, 0.185], 0.07, 0.07, [178, 148, 40], { wet: 0.5 })
    .limb('chest', [0.075, 1.12, 0.185], [0.075, 1.4, 0.185], 0.07, 0.07, [178, 148, 40], { wet: 0.5 })
    .limb('chest', [0, 1.46, 0.17], [0, 1.47, 0.12], 0.045, 0.05, dark)
    .limb('chest', [0.05, 1.47, 0.15], [0.12, 1.55, 0.02], 0.02, 0.02, dark).limb('head', [0.12, 1.56, 0.0], [0.05, 1.61, -0.12], 0.018, 0.018, dark);
  for (const k of [-1, 1]) s.limb('chest', [k * 0.105, 1.5, 0.06], [k * 0.105, 1.42, -0.125], 0.024, 0.024, strap).limb('chest', [k * 0.105, 1.42, -0.13], [k * 0.115, 1.14, -0.135], 0.022, 0.022, strap);
  s.limb('pelvis', [-0.155, 1.06, 0], [0.155, 1.06, 0], 0.03, 0.03, strap).skin();
  // Pouches on the belt, and the bright band by which they find each other.
  s.piece(0.02).limb('pelvis', [-0.1, 1.05, -0.14], [-0.04, 1.05, -0.15], 0.038, 0.038, strap, { soft: 0.01 }).limb('pelvis', [0.06, 1.05, -0.15], [0.12, 1.05, -0.13], 0.038, 0.038, strap, { soft: 0.01 });
  for (const [k, n] of SIDES) for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, x = k * 0.225 + Math.cos(a) * 0.072, z = -0.03 + Math.sin(a) * 0.072; s.limb(`arm${n}`, [x, 1.36, z], [x, 1.33, z], 0.022, 0.022, band, { soft: 0.02 }); }
  return s.skin().done();
}

/** Vera Kovalenko, thirty-nine years older than on the radio of that night: a long coat, a shawl, and flowers in both hands. */
export function vera(rough: boolean): Model {
  const coat: RGB = [82, 70, 74], shawl: RGB = [158, 44, 40], hair: RGB = [206, 202, 196], skin: RGB = [198, 158, 132], boot: RGB = [38, 32, 30], wool: RGB = [120, 104, 88];
  const s = new Sculpt(72, rough).bone('feet', null, [0, 0, 0]).bone('hips', 'feet', [0, 0.86, 0]).bone('chest', 'hips', [0, 1.02, 0]).bone('head', 'chest', [0, 1.4, -0.03]);
  for (const [k, n] of SIDES) s.bone(`arm${n}`, 'chest', [k * 0.165, 1.31, 0]);
  s.piece(0.022, {
    bump: (x, y, z) => (Math.abs(noise3(x * 11, y * 3, z * 11) - 0.5) - 0.25) * 0.05 * step(1.1, 0.5, y),
    paint: (p, n, c) => { blend(c, [48, 40, 42], step(0.3, 0.7, noise3(p[0] * 24, p[1] * 24, p[2] * 24)) * 0.35); if (Math.abs(p[0]) < 0.012 && n[2] < -0.4 && p[1] < 1.25) blend(c, [34, 28, 30], 0.8); },
  })
    .limb('hips', [0, 0.36, 0.01], [0, 0.9, 0], 0.2, 0.15, coat, { scale: [1, 1, 0.82], soft: 0.08 })
    .limb('chest', [0, 0.98, 0], [0, 1.24, -0.01], 0.145, 0.158, coat, { scale: [1.06, 1, 0.84], soft: 0.08 })
    .limb('chest', [-0.12, 1.31, 0], [0.12, 1.31, 0], 0.068, 0.068, coat);
  for (const [k, n] of SIDES) s.limb(`arm${n}`, [k * 0.17, 1.3, 0], [k * 0.215, 1.06, -0.04], 0.063, 0.056, coat).limb(`arm${n}`, [k * 0.215, 1.06, -0.04], [k * 0.05, 1.05, -0.26], 0.055, 0.044, coat);
  s.skin();
  s.piece(0.018, { bump: (x, y, z) => (Math.abs(noise3(x * 14, y * 26, z * 14) - 0.5) - 0.25) * 0.03 })
    .limb('chest', [-0.06, 1.37, 0.02], [0.06, 1.37, 0.02], 0.082, 0.082, shawl, { scale: [1, 0.72, 1] }).limb('chest', [-0.05, 1.35, -0.06], [0.05, 1.35, -0.06], 0.052, 0.052, shawl)
    .limb('chest', [0.05, 1.33, -0.1], [0.07, 1.12, -0.15], 0.036, 0.042, shawl).limb('chest', [-0.02, 1.33, -0.11], [-0.03, 1.2, -0.145], 0.03, 0.036, shawl).skin();
  for (const k of [-1, 1]) s.piece(0.02).limb('feet', [k * 0.075, 0.4, 0.01], [k * 0.078, 0.09, 0.015], 0.058, 0.05, boot, { wet: 0.4 }).limb('feet', [k * 0.078, 0.045, 0.03], [k * 0.085, 0.04, -0.13], 0.048, 0.042, boot, { wet: 0.4 }).skin();
  s.piece(0.014).limb('chest', [0, 1.38, -0.03], [0, 1.47, -0.05], 0.044, 0.042, skin)
    .limb('head', [0, 1.54, -0.06], [0, 1.52, -0.075], 0.086, 0.074, skin, { scale: [0.88, 1.08, 1] }).limb('head', [0, 1.47, -0.1], [0, 1.46, -0.105], 0.038, 0.034, skin)
    .limb('head', [0, 1.54, -0.145], [0, 1.515, -0.16], 0.012, 0.016, skin, { soft: 0.02 });
  for (const k of [-1, 1]) s.limb('head', [k * 0.03, 1.545, -0.14], [k * 0.034, 1.545, -0.14], 0.011, 0.011, [60, 48, 42], { cut: true, soft: 0.012 }).limb(k < 0 ? 'armL' : 'armR', [k * 0.045, 1.05, -0.275], [k * 0.01, 1.055, -0.31], 0.032, 0.028, wool);
  s.skin();
  // Her hair is tied in a knot.
  s.piece(0.015, { bump: (x, y, z) => (noise3(x * 60, y * 12, z * 30) - 0.5) * 0.012, paint: (p, _, c) => blend(c, [150, 144, 138], noise3(p[0] * 50, p[1] * 14, p[2] * 30) * 0.6) })
    .limb('head', [0, 1.585, -0.02], [0, 1.55, 0.0], 0.09, 0.088, hair, { scale: [0.95, 1, 1.02] }).limb('head', [0, 1.55, 0.09], [0, 1.545, 0.095], 0.046, 0.044, hair, { soft: 0.02 }).skin();
  // Tulips, wrapped in paper.
  s.piece(0.018).limb('chest', [0, 0.95, -0.29], [0, 1.16, -0.33], 0.018, 0.062, [198, 184, 152]).skin();
  const colors: RGB[] = [[214, 48, 58], [238, 224, 200], [236, 172, 40], [208, 70, 120]];
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4, r = 0.012 + (i % 5) * 0.016, x = Math.cos(a) * r, z = -0.34 + Math.sin(a) * r, y = 1.26 - r * 0.5 + (i % 3) * 0.018;
    s.spike('chest', [x * 0.5, 1.14, z * 0.98], [x, y, z], 0.006, [66, 104, 44], { sides: 3, tip: 0.005 }).piece(0.0125).limb('chest', [x, y, z], [x * 1.1, y + 0.03, z], 0.023, 0.015, colors[i % 4], { wet: 0.3 }).skin();
  }
  return s.done();
}
