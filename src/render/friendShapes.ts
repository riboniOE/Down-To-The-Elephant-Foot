/** The six who came in with Vera, and what has become of them. They were people, and that still shows. All of them look towards minus z. */
import { BLACK, RAW, SIDES, blend, step } from './creatures';
import { Sculpt, noise3, type Model, type P3 } from './sculpt';
import type { RGB } from './textures';

/** The measures of somebody: heights above the ground, half the width of the shoulders, how far the head hangs forward, and lengths. */
export interface Build { hip: number; shoulder: number; head: number; wide: number; lean: number; upper: number; lower: number; /** How far the arms stand away from the body. */ out: number; r: number }

export const BUILDS = {
  pavel: { hip: 1.2, shoulder: 1.86, head: 2.08, wide: 0.21, lean: -0.17, upper: 0.52, lower: 0.56, out: 0.1, r: 0.108 },
  marko: { hip: 1.08, shoulder: 1.72, head: 1.95, wide: 0.23, lean: -0.1, upper: 0.42, lower: 0.42, out: 0.13, r: 0.112 },
  taras: { hip: 1.3, shoulder: 2.34, head: 2.6, wide: 0.55, lean: -0.24, upper: 0.66, lower: 0.62, out: 0.24, r: 0.15 },
  nina: { hip: 1.2, shoulder: 1.86, head: 2.1, wide: 0.17, lean: -0.06, upper: 0.43, lower: 0.44, out: 0.12, r: 0.106 },
  doctor: { hip: 0.98, shoulder: 1.52, head: 1.73, wide: 0.19, lean: -0.05, upper: 0.31, lower: 0.28, out: 0.1, r: 0.104 },
} satisfies Record<string, Build>;

/** Where the joints are, left (-1) and right (1). */
export const elbow = (b: Build, k: number): P3 => [k * (b.wide + b.out * 0.6), b.shoulder - b.upper, b.lean * 0.5 + 0.02];
export const wrist = (b: Build, k: number): P3 => [k * (b.wide + b.out * 0.75), b.shoulder - b.upper - b.lower, b.lean * 0.5 - 0.09];
const knee = (b: Build, k: number): P3 => [k * (0.1 + b.wide * 0.14), b.hip * 0.53, -0.03];
const ankle = (b: Build, k: number): P3 => [k * (0.1 + b.wide * 0.14), 0.1, 0.03];
const neck = (b: Build): P3 => [0, b.shoulder + 0.02, b.lean * 0.55];

function bones(s: Sculpt, b: Build): Sculpt {
  const t = b.shoulder - b.hip;
  s.bone('pelvis', null, [0, b.hip, 0]).bone('spine', 'pelvis', [0, b.hip + t * 0.22, 0]).bone('chest', 'spine', [0, b.hip + t * 0.5, b.lean * 0.25]).bone('head', 'chest', [0, b.shoulder + 0.05, b.lean * 0.75]);
  for (const [k, n] of SIDES) {
    s.bone(`arm${n}`, 'chest', [k * b.wide, b.shoulder, b.lean * 0.5]).bone(`fore${n}`, `arm${n}`, elbow(b, k)).bone(`hand${n}`, `fore${n}`, wrist(b, k));
    s.bone(`thigh${n}`, 'pelvis', [k * (0.07 + b.wide * 0.14), b.hip - 0.02, 0]).bone(`shin${n}`, `thigh${n}`, knee(b, k)).bone(`foot${n}`, `shin${n}`, ankle(b, k));
  }
  return s;
}

/** Cloth lies in folds. */
const folds = (deep: number) => (x: number, y: number, z: number) => (Math.abs(noise3(x * 9, y * 20 + x * 6, z * 9) - 0.5) - 0.25) * deep;
/** Forty years of dirt, thickest at the feet. */
const dirt = (p: P3, n: P3, c: RGB, k = 1) => {
  blend(c, [58, 50, 40], (step(0.9, 0.05, p[1]) * 0.6 + step(0.5, 0.75, noise3(p[0] * 6 + 4, p[1] * 5, p[2] * 6)) * 0.55) * k);
  blend(c, [30, 27, 24], step(0.6, 0.8, noise3(p[0] * 13, p[1] * 11 + 9, p[2] * 13)) * 0.5 * k + step(0.3, 1, -n[1]) * 0.25);
};

function legs(s: Sculpt, b: Build, cloth: RGB, thick: number): void {
  s.limb('pelvis', [0, b.hip - 0.03, 0], [0, b.hip + 0.06, 0], thick * 1.45, thick * 1.4, cloth, { scale: [1.15, 1, 0.85] });
  for (const [k, n] of SIDES) {
    s.limb(`thigh${n}`, [k * (0.07 + b.wide * 0.14), b.hip - 0.06, 0], knee(b, k), thick, thick * 0.72, cloth)
      .limb(`shin${n}`, knee(b, k), [ankle(b, k)[0], 0.2, 0.02], thick * 0.74, thick * 0.6, cloth);
  }
}
function boots(s: Sculpt, b: Build, color: RGB, size = 1): void {
  for (const [k, n] of SIDES) {
    const [x] = ankle(b, k);
    s.limb(`shin${n}`, [x, 0.27, 0.02], [x, 0.1, 0.03], 0.066 * size, 0.062 * size, color, { wet: 0.4 })
      .limb(`foot${n}`, [x, 0.055, 0.04], [x * 1.12, 0.045, -0.15 * size], 0.058 * size, 0.05 * size, color, { wet: 0.4, soft: 0.03 });
  }
}
function arms(s: Sculpt, b: Build, color: RGB, thick: number, bare?: RGB): void {
  for (const [k, n] of SIDES) {
    s.limb('chest', [k * b.wide * 0.4, b.shoulder - 0.01, b.lean * 0.4], [k * b.wide, b.shoulder - 0.02, b.lean * 0.5], thick * 1.1, thick * 1.15, color)
      .limb(`arm${n}`, [k * b.wide, b.shoulder - 0.02, b.lean * 0.5], elbow(b, k), thick * 1.1, thick * 0.8, color)
      .limb(`fore${n}`, elbow(b, k), wrist(b, k).map((v, i) => (i === 1 ? v + 0.05 : v)) as P3, thick * 0.82, thick * 0.55, bare ?? color, { soft: 0.04 });
  }
}
/** Hands with five fingers, `long` times as long as they should be. */
function hands(s: Sculpt, b: Build, skin: RGB, long = 1, size = 1, only?: number): void {
  for (const [k, n] of SIDES) {
    if (only && k !== only) continue;
    const [x, y, z] = wrist(b, k);
    s.piece(0.0135 * Math.max(1, size * 0.9), { paint: (p, _, c) => blend(c, [70, 52, 46], step(0.45, 0.75, noise3(p[0] * 24, p[1] * 18, p[2] * 24)) * 0.45) })
      .limb(`hand${n}`, [x, y + 0.03, z], [x, y - 0.075 * size, z - 0.015], 0.034 * size, 0.04 * size, skin, { scale: [0.62, 1, 1], soft: 0.03 });
    for (let i = 0; i < 4; i++) {
      const f = (i - 1.5) * 0.021 * size, l = (0.075 - Math.abs(i - 1.3) * 0.01) * size * long, top = y - 0.085 * size;
      s.limb(`hand${n}`, [x, top, z - 0.015 + f], [x - k * 0.008, top - l * 0.55, z - 0.02 + f * 1.25], 0.0125 * size, 0.0115 * size, skin, { soft: 0.009 })
        .limb(`hand${n}`, [x - k * 0.008, top - l * 0.55, z - 0.02 + f * 1.25], [x - k * 0.03, top - l, z - 0.026 + f * 1.3], 0.0115 * size, 0.008 * size, skin, { soft: 0.007 });
    }
    s.limb(`hand${n}`, [x, y - 0.03, z - 0.04 * size], [x - k * 0.02, y - 0.09 * size * long, z - 0.07 * size], 0.014 * size, 0.01 * size, skin, { soft: 0.014 }).skin();
  }
}

interface Face { skin: RGB; hair?: RGB; /** Holes instead of eyes, or lids that are shut. */ eyes: 'shut' | 'hollow' | 'wide'; mouth?: 'calm' | 'open' | 'smile'; old?: number; paint?: (p: P3, n: P3, c: RGB) => void }
/** The face of a person, in the size of the build. Eyes can be hung into the sockets. */
export function face(s: Sculpt, b: Build, f: Face): void {
  const { r } = b, y = b.head, z = b.lean, at = (u: number, v: number, w: number): P3 => [u * r, y + v * r, z + w * r];
  const { skin, old = 0.4, mouth = 'calm' } = f, lip: RGB = [skin[0] * 0.72, skin[1] * 0.55, skin[2] * 0.55];
  s.piece(0.0112 * Math.max(1, r / 0.12), {
    bump: (px, py, pz) => (Math.abs(noise3(px * 40, py * 90, pz * 40) - 0.5) - 0.25) * 0.004 * old,
    paint: (p, n, c) => {
      const u = p[0] / r, v = (p[1] - y) / r, w = (p[2] - z) / r;
      blend(c, [skin[0] * 0.55, skin[1] * 0.44, skin[2] * 0.42], step(0.42, 0.7, noise3(p[0] * 26, p[1] * 22, p[2] * 26)) * 0.4);
      // Shadows under the eyes.
      if (w < -0.5) blend(c, [70, 48, 50], step(0.34, 0.16, Math.hypot(Math.abs(u) - 0.36, v + 0.12)) * 0.6);
      f.paint?.(p, n, c);
    },
  })
    .limb('head', at(0, 0.28, 0.25), at(0, 0.24, -0.05), r * 0.96, r * 0.9, skin, { scale: [0.86, 1.08, 1.05] })
    .limb('head', at(0, -0.22, -0.3), at(0, -0.72, -0.44), r * 0.64, r * 0.42, skin, { scale: [0.98, 1, 1], soft: r * 0.5 })
    .limb('head', at(0, -0.98, -0.62), at(0, -1, -0.62), r * 0.2, r * 0.2, skin, { soft: r * 0.3 })
    .limb('head', at(-0.4, 0.13, -0.76), at(0.4, 0.13, -0.76), r * 0.15, r * 0.15, skin, { soft: r * 0.25 })
    .limb('head', at(0, 0.02, -0.86), at(0, -0.34, -1.06), r * 0.1, r * 0.15, skin, { soft: r * 0.18 })
    .limb('chest', neck(b), at(0, -0.6, 0.1), r * 0.62, r * 0.54, skin, { soft: r * 0.3 });
  for (const [k] of SIDES) {
    s.limb('head', at(k * 0.5, -0.2, -0.58), at(k * 0.46, -0.32, -0.6), r * 0.24, r * 0.18, skin, { soft: r * 0.3 })
      .limb('head', at(k * 0.88, 0.02, 0.08), at(k * 0.88, -0.2, 0.05), r * 0.2, r * 0.14, skin, { scale: [0.45, 1, 0.8], soft: r * 0.08 })
      .limb('head', at(k * 0.13, -0.36, -1), at(k * 0.13, -0.36, -1), r * 0.1, r * 0.1, skin, { soft: r * 0.1 });
    if (f.eyes === 'shut') s.limb('head', at(k * 0.36, -0.03, -0.96), at(k * 0.36, -0.03, -0.92), r * 0.16, r * 0.15, skin, { cut: true, soft: r * 0.14 }).limb('head', at(k * 0.36, -0.04, -0.7), at(k * 0.36, -0.04, -0.7), r * 0.17, r * 0.17, skin, { soft: r * 0.03 });
    else s.limb('head', at(k * 0.36, -0.03, -0.95), at(k * 0.36, -0.03, -0.75), r * (f.eyes === 'wide' ? 0.24 : 0.2), r * 0.17, f.eyes === 'wide' ? [92, 50, 48] : BLACK, { cut: true, soft: r * 0.1 });
  }
  if (mouth === 'open') s.limb('head', at(0, -0.66, -0.98), at(0, -0.8, -0.9), r * 0.16, r * 0.2, BLACK, { cut: true, soft: r * 0.08 });
  else {
    const up = mouth === 'smile' ? 0.2 : -0.03, half = mouth === 'smile' ? 0.4 : 0.22;
    s.limb('head', at(-half, -0.64 + up, -0.76), at(0, -0.65, -0.86), r * 0.06, r * 0.085, lip, { soft: r * 0.05 }).limb('head', at(half, -0.64 + up, -0.76), at(0, -0.65, -0.86), r * 0.06, r * 0.085, lip, { soft: r * 0.05 })
      .limb('head', at(-half * 0.95, -0.645 + up, -0.88), at(0, -0.655, -1), r * 0.035, r * 0.045, BLACK, { cut: true, soft: r * 0.02 }).limb('head', at(half * 0.95, -0.645 + up, -0.88), at(0, -0.655, -1), r * 0.035, r * 0.045, BLACK, { cut: true, soft: r * 0.02 });
  }
  s.skin();
}
/** Hair on the head: a cap that lies close, and loose strands on it. `line` is where it begins above the brow, `long` how far the strands reach. */
export function hair(s: Sculpt, b: Build, color: RGB, { count = 420, long = 0.05, more = 0.03, thin = 0.012, line = 0.55, nape = -0.5 } = {}): void {
  const { r } = b, at = (u: number, v: number, w: number): P3 => [u * r, b.head + v * r, b.lean + w * r];
  s.piece(0.0125, {
    bump: (x, y, z) => (noise3(x * 70, y * 14, z * 34) - 0.5) * 0.012,
    paint: (p, _, c) => blend(c, [color[0] * 0.45, color[1] * 0.45, color[2] * 0.45], noise3(p[0] * 60, p[1] * 14, p[2] * 34) * 0.9),
  })
    .limb('head', at(0, 0.36, 0.34), at(0, 0.36, 0.02), r * 0.98, r * 0.93, color, { scale: [0.9, 1.06, 1.05] })
    .limb('head', at(0, nape + 0.35, 0.55), at(0, 0.2, 0.5), r * 0.6, r * 0.8, color, { scale: [1.05, 1, 0.9], soft: r * 0.3 })
    .limb('head', at(-0.7, line - 1.25, -1.35), at(0.7, line - 1.25, -1.35), r * 1.16, r * 1.16, color, { cut: true, soft: r * 0.06 })
    .limb('head', at(0, -1.25, 0), at(0, -1.25, -0.5), r * 0.95, r * 0.95, color, { cut: true, soft: r * 0.1 }).skin();
  s.grow(count, (p, n, q) => {
    const v = (p[1] - b.head) / r, w = (p[2] - b.lean) / r, shade = 0.6 + q() * 0.6;
    if (v < (w < 0 ? 0.3 : nape) || (w < -0.4 && v < line + 0.25) || Math.abs(p[0]) > r * 1.3) return null;
    // On top it lies back, and at the sides it falls.
    const top = Math.max(0, n[1]);
    return { long: long + q() * more, wide: thin, dir: [n[0] * 0.55 + (q() - 0.5) * 0.3, -0.85 + top * 1.05, 0.3 + top * 0.6 + n[2] * 0.35], color: [color[0] * shade, color[1] * shade, color[2] * shade] };
  });
}

/** Pavel, the scout: grown long and thin in the dark, in a quilted jacket with the straps of a climber. */
export function pavel(rough: boolean): Model {
  const b = BUILDS.pavel, jacket: RGB = [92, 94, 66], strap: RGB = [168, 74, 30], pale: RGB = [196, 184, 172], trousers: RGB = [54, 52, 50];
  const s = bones(new Sculpt(81, rough), b), t = b.shoulder - b.hip;
  s.piece(0.026, { bump: folds(0.03), paint: (p, n, c) => dirt(p, n, c) });
  legs(s, b, trousers, 0.078);
  s.skin();
  // Seams run round the jacket, a hand apart.
  s.piece(0.024, {
    bump: (x, y, z) => folds(0.02)(x, y, z) + 0.012 * step(0.86, 1, Math.cos(y * 78)),
    paint: (p, n, c) => {
      blend(c, [44, 44, 32], step(0.8, 1, Math.cos(p[1] * 78)) * 0.6);
      dirt(p, n, c);
      // The stuffing comes out at the elbows.
      for (const k of [-1, 1]) { const e = elbow(b, k); blend(c, [176, 168, 146], step(0.1, 0.05, Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2] - 0.04)) * 0.8); }
    },
  })
    .limb('pelvis', [0, b.hip - 0.06, 0], [0, b.hip + 0.1, 0], 0.142, 0.13, jacket, { scale: [1.12, 1, 0.85] })
    .limb('spine', [0, b.hip + 0.1, 0], [0, b.hip + t * 0.45, 0], 0.125, 0.13, jacket, { scale: [1.12, 1, 0.85] })
    .limb('chest', [0, b.hip + t * 0.5, b.lean * 0.2], [0, b.shoulder - 0.1, b.lean * 0.5], 0.14, 0.145, jacket, { scale: [1.2, 1, 0.85] })
    .limb('chest', [0, b.shoulder - 0.02, b.lean * 0.3], [0, b.shoulder + 0.03, b.lean * 0.6], 0.09, 0.085, jacket);
  arms(s, b, jacket, 0.056);
  s.skin();
  s.piece(0.017, { paint: (p, n, c) => dirt(p, n, c, 0.6) });
  boots(s, b, [48, 40, 32]);
  // Climbing straps, and a rope at the hip.
  for (const [k] of SIDES) s.limb('chest', [k * 0.09, b.shoulder + 0.045, b.lean * 0.35], [k * 0.115, b.shoulder - 0.13, b.lean * 0.5 - 0.135], 0.017, 0.017, strap, { soft: 0.006 }).limb('chest', [k * 0.115, b.shoulder - 0.13, b.lean * 0.5 - 0.135], [k * 0.04, b.hip + t * 0.42, -0.142], 0.017, 0.017, strap, { soft: 0.006 });
  s.limb('pelvis', [-0.155, b.hip + 0.07, -0.02], [0.155, b.hip + 0.07, -0.02], 0.024, 0.024, strap, { soft: 0.006 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283, a2 = ((i + 1) / 12) * 6.283, q = (o: number): P3 => [0.185, b.hip - 0.08 + Math.cos(o) * 0.12, Math.sin(o) * 0.09];
    s.limb('pelvis', q(a), q(a2), 0.02, 0.02, [150, 128, 84], { soft: 0.004 });
  }
  s.skin();
  hands(s, b, pale, 1.7, 1.15);
  // Below the lamp the eyes are wide and have no colour left.
  face(s, b, { skin: pale, eyes: 'wide', mouth: 'calm', old: 0.6 });
  hair(s, b, [74, 58, 44], { count: 300, long: 0.03, more: 0.05, line: 0.62 });
  return s.grow(26, (p, n, r) => (p[1] > b.hip - 0.12 && p[1] < b.hip + 0.02 && Math.abs(p[0]) < 0.2 ? { long: 0.08 + r() * 0.16, wide: 0.05, dir: [n[0] * 0.3, -1, n[2] * 0.3], color: [78, 80, 58] } : null)).done();
}

/** Oksana, the botanist: a birch, unless one looks for a face. A yellow raincoat has grown into the bark. */
export const OKSANA = { head: 2.36, wrist: [-0.86, 1.72, -0.2] as P3 };
export function oksana(rough: boolean): Model {
  const bark: RGB = [206, 202, 190], dark: RGB = [34, 30, 28], coat: RGB = [186, 150, 34], skin: RGB = [208, 186, 164], y = OKSANA.head;
  const s = new Sculpt(82, rough).bone('foot', null, [0, 0, 0]).bone('trunk', 'foot', [0, 0.7, 0]).bone('chest', 'trunk', [0, 1.5, 0]).bone('head', 'chest', [0, 2.12, -0.03]);
  const joint = (k: number): [P3, P3, P3] => [[k * 0.2, 1.98, 0], [k * 0.6, 1.62, -0.03], [k * 0.86, 1.72, -0.2]];
  for (const [k, n] of SIDES) { const [a, e, h] = joint(k); s.bone(`arm${n}`, 'chest', a).bone(`fore${n}`, `arm${n}`, e).bone(`hand${n}`, `fore${n}`, h); }
  /** The dark dashes of a birch, which lie across the trunk. */
  const dash = (p: P3) => step(0.63, 0.7, noise3(Math.atan2(p[0], p[2]) * 2.2 + 9, p[1] * 17, 3)) * step(0.35, 0.55, noise3(p[0] * 7, p[1] * 2.6 + 4, p[2] * 7));
  const birch = (p: P3, n: P3, c: RGB) => {
    blend(c, [160, 142, 118], step(0.45, 0.75, noise3(p[0] * 5, p[1] * 3, p[2] * 5)) * 0.5);
    blend(c, dark, dash(p) * 0.9 + step(0.75, 0.05, p[1] + noise3(p[0] * 6, p[1] * 3, p[2] * 6) * 0.35) * 0.85);
    blend(c, [84, 92, 48], step(0.6, 0.78, noise3(p[0] * 6 + 7, p[1] * 4, p[2] * 6)) * step(1.3, 0.2, p[1]) * 0.7 + step(0.4, 1, -n[1]) * 0.05);
  };
  s.piece(0.034, { bump: (x, py, z) => -0.018 * Math.abs(noise3(x * 11, py * 4, z * 11) - 0.5) * 2, paint: birch })
    .limb('trunk', [0, 0.35, 0], [0.02, 1.25, 0], 0.17, 0.125, bark, { soft: 0.1 })
    .limb('chest', [0.02, 1.25, 0], [0, 1.85, 0], 0.125, 0.135, bark, { scale: [1.12, 1, 0.9], soft: 0.08 })
    .limb('chest', [0, 1.9, 0], [0, 2.16, -0.03], 0.09, 0.055, bark, { soft: 0.08 });
  // Roots, in place of feet.
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.2, far = 0.5 + (i % 3) * 0.16, c = Math.cos(a), e = Math.sin(a);
    s.limb('foot', [c * 0.08, 0.42, e * 0.08], [c * far * 0.55, 0.08, e * far * 0.55], 0.1, 0.055, bark, { soft: 0.08 }).limb('foot', [c * far * 0.55, 0.08, e * far * 0.55], [c * far + e * 0.1, -0.05, e * far - c * 0.1], 0.055, 0.025, bark, { soft: 0.05 });
  }
  for (const [k, n] of SIDES) {
    const [a, e, h] = joint(k);
    s.limb('chest', [k * 0.06, 1.95, 0], a, 0.07, 0.052, bark, { soft: 0.06 }).limb(`arm${n}`, a, e, 0.05, 0.036, bark).limb(`fore${n}`, e, h, 0.036, 0.026, bark, { soft: 0.04 });
  }
  s.skin();
  // What is left of the raincoat: the shoulders, one side, a hood.
  s.piece(0.028, {
    bump: folds(0.035),
    paint: (p, n, c) => { dirt(p, n, c, 0.8); blend(c, bark, step(0.52, 0.66, noise3(p[0] * 5 + 2, p[1] * 5, p[2] * 5))); blend(c, dark, dash(p) * 0.5); },
  })
    .limb('chest', [0, 1.45, 0.005], [0, 1.88, 0], 0.147, 0.146, coat, { scale: [1.14, 1, 0.92], soft: 0.06 })
    .limb('chest', [-0.16, 1.95, 0], [0.16, 1.95, 0], 0.072, 0.072, coat, { soft: 0.05 })
    .limb('armL', [-0.2, 1.97, 0], [-0.46, 1.74, -0.02], 0.064, 0.06, coat)
    .limb('armR', [0.2, 1.97, 0], [0.34, 1.86, -0.01], 0.064, 0.064, coat)
    .limb('chest', [0, 2.05, 0.1], [0, 2.16, 0.11], 0.1, 0.075, coat, { scale: [1.2, 1, 0.7] }).skin();
  // The face is the only place that the bark has not reached yet.
  const b: Build = { ...BUILDS.nina, head: y, lean: -0.05, shoulder: 2.12, r: 0.106 };
  face(s, b, { skin, eyes: 'shut', mouth: 'calm', old: 0.3, paint: (p, _, c) => {
    const edge = Math.hypot(p[0] * 1.1, (p[1] - y + 0.02) * 0.9) + noise3(p[0] * 30, p[1] * 30, p[2] * 30) * 0.035, k = p[2] > -0.1 ? 1 : step(0.085, 0.108, edge);
    blend(c, bark, k); if (k > 0.5) blend(c, dark, dash([p[0], p[1] * 1.6, p[2]]) * 0.9);
  } });
  // A crown grows out of the skull and the shoulders.
  const crown: P3[] = [];
  const twig: RGB = [58, 44, 38];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, out = 0.16 + (i % 3) * 0.1, base: P3 = [Math.cos(a) * 0.06, y + 0.07, Math.sin(a) * 0.05 + 0.02], mid: P3 = [Math.cos(a) * out, y + 0.32 + (i % 4) * 0.05, Math.sin(a) * out + 0.05], end: P3 = [Math.cos(a) * out * 2.2, y + 0.55 + (i % 3) * 0.12, Math.sin(a) * out * 2.2 + 0.1];
    s.spike('head', base, end, 0.02, i % 2 ? twig : bark, { mid, wet: 0, tip: 0.003 });
    crown.push(mid, end);
    s.spike('head', mid, [mid[0] * 1.7, mid[1] + 0.1, mid[2] * 1.9 - 0.05], 0.008, twig, { wet: 0, sides: 4, tip: 0.002 });
  }
  for (const [k, n] of SIDES) {
    const [, e, h] = joint(k);
    for (let i = 0; i < 4; i++) {
      const up = i * 0.1, from: P3 = [e[0] + (h[0] - e[0]) * i * 0.25, e[1] + (h[1] - e[1]) * i * 0.25, e[2] + (h[2] - e[2]) * i * 0.25], end: P3 = [from[0] + k * (0.12 + up * 0.6), from[1] + 0.34 - up * 0.3, from[2] + (i % 2 ? 0.16 : -0.1)];
      s.spike(`fore${n}`, from, end, 0.014, twig, { wet: 0, mid: [(from[0] + end[0]) / 2, from[1] + 0.12, (from[2] + end[2]) / 2], tip: 0.002 });
    }
    // Fingers of twigs.
    for (let i = 0; i < 5; i++) { const f = (i - 2) * 0.05; s.spike(`hand${n}`, h, [h[0] + k * (0.2 - Math.abs(f)), h[1] + f * 1.4, h[2] - 0.3 + Math.abs(f)], 0.016, bark, { wet: 0, mid: [h[0] + k * 0.13, h[1] + f, h[2] - 0.14], tip: 0.002 }); }
  }
  // Yellow leaves, and long thin twigs that hang down like hair.
  s.grow(120, (p, n, r) => (p[1] > y + 0.05 && p[2] > -0.1 ? { long: 0.3 + r() * 0.5, wide: 0.009, dir: [n[0] * 0.6, -1, 0.2 + n[2] * 0.5], color: twig } : null));
  return s.grow(520, (p, _, r) => {
    const high = p[1] > y + 0.2 || (Math.abs(p[0]) > 0.6 && p[1] > 1.62 && r() < 0.5);
    if (!high) return null;
    const c: RGB = r() < 0.6 ? [204, 158, 40] : r() < 0.6 ? [150, 146, 50] : [172, 104, 32];
    return { long: 0.05 + r() * 0.035, wide: 0.045, dir: [(r() - 0.5) * 2, -0.3 - r(), (r() - 0.5) * 2], color: c };
  }).done();
}

/** Marko, the radio man: aerials have grown out of his back, and wire out of everything else. */
export function marko(rough: boolean): Model {
  const b = BUILDS.marko, wool: RGB = [104, 58, 44], shirt: RGB = [142, 140, 128], trousers: RGB = [62, 64, 72], skin: RGB = [186, 156, 134], copper: RGB = [186, 98, 48];
  const s = bones(new Sculpt(83, rough), b), t = b.shoulder - b.hip;
  s.piece(0.025, { bump: folds(0.03), paint: (p, n, c) => dirt(p, n, c) });
  legs(s, b, trousers, 0.088);
  s.skin();
  // A knitted jumper with a stripe that somebody made for him.
  s.piece(0.023, {
    bump: (x, y, z) => folds(0.02)(x, y, z) + Math.sin(y * 170) * 0.0025,
    paint: (p, n, c) => {
      const row = (p[1] - b.hip - t * 0.62) / 0.045;
      if (Math.abs(row) < 1.6 && p[2] < 0.2) blend(c, Math.floor((p[0] + p[2]) * 34 + Math.floor(row)) % 2 ? [206, 190, 150] : [60, 72, 84], 0.8);
      blend(c, [66, 40, 32], step(0.2, 1, Math.sin(p[1] * 170)) * 0.3);
      dirt(p, n, c, 0.8);
    },
  })
    .limb('pelvis', [0, b.hip + 0.02, 0], [0, b.hip + 0.12, 0], 0.15, 0.15, wool, { scale: [1.12, 1, 0.88] })
    .limb('spine', [0, b.hip + 0.1, 0], [0, b.hip + t * 0.45, 0], 0.15, 0.152, wool, { scale: [1.12, 1, 0.88] })
    .limb('chest', [0, b.hip + t * 0.5, b.lean * 0.2], [0, b.shoulder - 0.1, b.lean * 0.45], 0.158, 0.155, wool, { scale: [1.18, 1, 0.86] });
  arms(s, b, wool, 0.066);
  s.skin();
  s.piece(0.018, { paint: (p, n, c) => dirt(p, n, c, 0.7) }).limb('chest', [-0.05, b.shoulder + 0.03, b.lean * 0.55], [0.05, b.shoulder + 0.03, b.lean * 0.55], 0.066, 0.066, shirt).skin();
  s.piece(0.017);
  boots(s, b, [40, 36, 34]);
  s.skin();
  hands(s, b, skin, 1.25, 1.1);
  face(s, b, { skin, eyes: 'shut', mouth: 'open', old: 0.7 });
  hair(s, b, [92, 84, 78], { count: 420, long: 0.05, more: 0.05 });
  // A beard, as nobody has shaved him since.
  s.grow(260, (p, n, r) => {
    const v = (p[1] - b.head) / b.r, w = (p[2] - b.lean) / b.r;
    return v < -0.42 && v > -1.2 && w < -0.1 && !(Math.abs(p[0]) < b.r * 0.2 && v > -0.95 && w < -0.7) ? { long: 0.03 + r() * 0.04, wide: 0.01, dir: [n[0] * 0.5, -1, n[2] * 0.5], color: r() < 0.4 ? [140, 132, 124] : [88, 78, 70] } : null;
  });
  // Copper wire comes out of the mouth and goes round and round both arms.
  s.piece(0.0135);
  for (const [k, n] of SIDES) for (let i = 0; i < 30; i++) {
    const q = (j: number): P3 => { const u = j / 30, e = elbow(b, k), h = wrist(b, k), a = j * 0.95; return [e[0] + (h[0] - e[0]) * u + Math.cos(a) * (0.062 - u * 0.018), e[1] + (h[1] + 0.05 - e[1]) * u, e[2] + (h[2] - e[2]) * u + Math.sin(a) * (0.062 - u * 0.018)]; };
    s.limb(`fore${n}`, q(i), q(i + 1), 0.0075, 0.0075, copper, { soft: 0.002, wet: 1 });
  }
  s.skin();
  s.spike('head', [0, b.head - 0.075, b.lean - 0.075], [0.03, b.head - 0.3, b.lean - 0.2], 0.007, copper, { wet: 1, mid: [0.01, b.head - 0.15, b.lean - 0.17], tip: 0.006 });
  s.spike('head', [0.012, b.head - 0.08, b.lean - 0.075], [-0.05, b.head - 0.34, b.lean - 0.17], 0.006, copper, { wet: 1, mid: [-0.02, b.head - 0.17, b.lean - 0.18], tip: 0.005 });
  for (let i = 0; i < 9; i++) {
    const k = i - 4, tall = 0.75 + ((i * 5) % 4) * 0.16, from: P3 = [k * 0.032, b.shoulder - 0.06 - (i % 3) * 0.14, 0.07], to: P3 = [k * 0.13, b.shoulder + tall * 0.8, 0.3 + (i % 3) * 0.12];
    s.spike('chest', from, to, 0.013, [170, 172, 174], { wet: 1, sides: 6, tip: 0.004 });
    s.piece(0.011).limb('chest', to, to, 0.013, 0.013, [170, 172, 174], { wet: 1 }).skin();
    s.piece(0.014).limb('chest', [from[0], from[1], from[2] + 0.005], [from[0] * 1.1, from[1] + 0.03, from[2] + 0.02], 0.028, 0.018, RAW, { wet: 0.9 }).skin();
  }
  return s.done();
}

/** Taras, the builder: walls have grown round him. His back is as it was, in blue overalls, and it is sore. */
export const SORE: [P3, number][] = [[[0.02, 2.02, 0.24], 0.13], [[-0.18, 1.82, 0.22], 0.09], [[0.17, 1.76, 0.22], 0.08]];
export function taras(rough: boolean): Model {
  const b = BUILDS.taras, cloth: RGB = [52, 78, 116], skin: RGB = [180, 140, 116], mortar: RGB = [138, 132, 122], y0 = b.hip;
  const s = bones(new Sculpt(84, rough), b), t = b.shoulder - b.hip;
  s.piece(0.042, { bump: folds(0.05), paint: (p, n, c) => { dirt(p, n, c); blend(c, mortar, step(0.55, 0.72, noise3(p[0] * 5, p[1] * 4 + 2, p[2] * 5)) * 0.7); } });
  legs(s, b, cloth, 0.17);
  s.limb('spine', [0, y0 + 0.05, 0], [0, y0 + t * 0.45, 0], 0.27, 0.31, cloth, { scale: [1.15, 1, 0.86], soft: 0.12 })
    .limb('chest', [0, y0 + t * 0.5, -0.02], [0, b.shoulder - 0.16, b.lean * 0.45], 0.33, 0.33, cloth, { scale: [1.28, 1, 0.82], soft: 0.12 });
  arms(s, b, cloth, 0.155, skin);
  s.skin();
  // The seams have split over the back.
  s.piece(0.024, { paint: (p, _, c) => { blend(c, RAW, 0.35 + noise3(p[0] * 14, p[1] * 14, p[2] * 14) * 0.6); } });
  for (const [[x, y, z], r] of SORE) s.limb('chest', [x, y - r * 0.3, z - 0.02], [x, y + r * 0.3, z - 0.02], r, r * 0.8, [150, 74, 58], { scale: [1, 1, 0.45], wet: 0.9 });
  s.skin();
  s.piece(0.03);
  boots(s, b, [62, 50, 38], 1.9);
  s.skin();
  hands(s, b, skin, 1, 2.3);
  // Rows of bricks over the chest, the belly, the shoulders and the arms.
  const bricks = (bone: string, list: [number, number, number, number][], size = 1) => {
    s.piece(0.03, { paint: (p, n, c) => { blend(c, [70, 40, 32], step(0.5, 0.8, noise3(p[0] * 9, p[1] * 9, p[2] * 9)) * 0.7); blend(c, [190, 184, 172], step(0.6, 0.8, noise3(p[0] * 16 + 3, p[1] * 16, p[2] * 16)) * 0.55 + step(0.7, 1, -n[1]) * 0.3); } });
    list.forEach(([x, y, z, lean], i) => {
      const shade = 0.8 + ((i * 7) % 5) * 0.08;
      s.limb(bone, [x, y, z], [x, y, z], 0.14 * size, 0.14 * size, [142 * shade, 86 * shade, 70 * shade], { soft: 0.004, block: { half: [0.118 * size, 0.05 * size, 0.07 * size], lean } });
    });
    s.skin();
  };
  const wall = (from: number, rows: number, half: number, z: (x: number, r: number) => number): [number, number, number, number][] => Array.from({ length: rows }, (_, r) => {
    const n = Math.floor((half * 2) / 0.26) + (r % 2);
    return Array.from({ length: n }, (_, i): [number, number, number, number] => { const x = (i - (n - 1) / 2) * 0.262; return [x, from + r * 0.122, z(x, r), Math.sin(i * 3.7 + r * 2.1) * 0.05]; });
  }).flat();
  s.piece(0.04, { bump: (x, y, z) => (noise3(x * 12, y * 12, z * 12) - 0.5) * 0.04 }).limb('chest', [-0.2, y0 + t * 0.62, b.lean * 0.5 - 0.2], [0.2, y0 + t * 0.62, b.lean * 0.5 - 0.2], 0.24, 0.24, mortar, { scale: [1.1, 1.3, 0.62], soft: 0.08 }).skin();
  bricks('chest', wall(y0 + t * 0.4, 5, 0.42, (x) => b.lean * 0.5 - 0.35 + x * x * 0.55));
  bricks('spine', wall(y0 + 0.03, 3, 0.34, (x) => -0.27 + x * x * 0.7));
  for (const [k, n] of SIDES) {
    const e = elbow(b, k), h = wrist(b, k);
    bricks(`arm${n}`, [[k * 0.62, b.shoulder + 0.05, -0.12, k * 0.2], [k * 0.66, b.shoulder - 0.09, -0.2, k * 0.14], [k * 0.68, b.shoulder - 0.22, -0.18, 0.05], [k * 0.5, b.shoulder + 0.13, -0.08, k * 0.35]]);
    bricks(`fore${n}`, [0.12, 0.36, 0.6].map((u, i): [number, number, number, number] => [e[0] + (h[0] - e[0]) * u + k * 0.05, e[1] + (h[1] - e[1]) * u, e[2] + (h[2] - e[2]) * u - 0.1, i * 0.1 * k]), 0.95);
  }
  face(s, b, { skin, eyes: 'hollow', mouth: 'calm', old: 1, paint: (p, _, c) => blend(c, mortar, step(0.52, 0.7, noise3(p[0] * 12, p[1] * 12, p[2] * 12)) * 0.8) });
  // A moustache, grey with cement.
  s.grow(160, (p, n, r) => {
    const v = (p[1] - b.head) / b.r, w = (p[2] - b.lean) / b.r;
    return v < -0.38 && v > -0.62 && w < -0.75 && Math.abs(p[0]) < b.r * 0.45 ? { long: 0.07 + r() * 0.05, wide: 0.014, dir: [Math.sign(p[0]) * 0.7 + n[0], -0.8, n[2] * 0.4], color: r() < 0.5 ? [150, 144, 132] : [104, 88, 70] } : null;
  });
  return s.done();
}

/** Nina, the photographer: one of the hags by now, but with a denim jacket, short hair and a smile. */
export function nina(rough: boolean): Model {
  const b = BUILDS.nina, ash: RGB = [150, 145, 140], denim: RGB = [82, 98, 116], skirt: RGB = [92, 88, 86], soot: RGB = [44, 41, 40];
  const s = bones(new Sculpt(85, rough), b), t = b.shoulder - b.hip;
  // Below the hips there is only ash that hangs in the air.
  s.piece(0.034, {
    bump: (x, y, z) => Math.sin(Math.atan2(x, z) * 9 + noise3(x * 3, y * 2, z * 3) * 5) * 0.022 * step(b.hip, 0.5, y),
    paint: (p, _, c) => { blend(c, ash, step(0.42, 0.7, noise3(p[0] * 6, p[1] * 3, p[2] * 6)) * 0.6); blend(c, soot, step(0.7, 0.2, p[1]) * 0.7 + step(0.55, 0.72, noise3(p[0] * 5 + 5, p[1] * 5, p[2] * 5)) * 0.5); },
  })
    .limb('pelvis', [0, 0.5, 0.06], [0, b.hip, 0], 0.17, 0.125, skirt, { soft: 0.08, scale: [1.05, 1, 0.9] })
    .limb('pelvis', [0, 0.3, 0.1], [0, 0.5, 0.06], 0.06, 0.17, skirt, { soft: 0.08 }).skin();
  s.piece(0.021, {
    bump: folds(0.028),
    paint: (p, n, c) => {
      // White seams, and ash wherever it has worn through.
      if (Math.abs(p[0]) < 0.008 && n[2] < -0.3) blend(c, [178, 170, 150], 0.7);
      blend(c, ash, step(0.5, 0.68, noise3(p[0] * 9, p[1] * 7, p[2] * 9)) * 0.75);
      blend(c, soot, step(0.6, 0.78, noise3(p[0] * 7 + 3, p[1] * 8, p[2] * 7)) * 0.6);
    },
  })
    .limb('spine', [0, b.hip + 0.1, 0], [0, b.hip + t * 0.45, 0], 0.112, 0.112, denim, { scale: [1.1, 1, 0.85] })
    .limb('chest', [0, b.hip + t * 0.5, b.lean * 0.2], [0, b.shoulder - 0.1, b.lean * 0.4], 0.12, 0.122, denim, { scale: [1.15, 1, 0.86] })
    .limb('chest', [-0.06, b.shoulder + 0.03, b.lean * 0.4], [0.06, b.shoulder + 0.03, b.lean * 0.4], 0.052, 0.052, denim);
  arms(s, b, denim, 0.048);
  s.skin();
  hands(s, b, [120, 114, 110], 1.6, 1);
  face(s, b, { skin: ash, eyes: 'hollow', mouth: 'smile', old: 0.3, paint: (p, _, c) => blend(c, soot, step(0.5, 0.75, noise3(p[0] * 15, p[1] * 15, p[2] * 15)) * 0.6) });
  hair(s, b, [96, 88, 82], { count: 620, long: 0.1, more: 0.06, thin: 0.013, line: 0.32, nape: -0.9 });
  // It blows away at the edges.
  return s.grow(130, (p, n, r) => (p[1] < 0.85 && Math.abs(p[0]) < 0.2 ? { long: 0.18 + r() * 0.35, wide: 0.05 + r() * 0.05, dir: [n[0] * 0.5, -1, 0.35 + n[2] * 0.4], color: r() < 0.5 ? [70, 66, 64] : [110, 106, 102] } : null)).done();
}

/** The doctor: hardly changed at all. A white coat, grey hair, and a calm face with its eyes shut. */
export function doctor(rough: boolean): Model {
  const b = BUILDS.doctor, coat: RGB = [150, 148, 136], trousers: RGB = [74, 72, 70], jumper: RGB = [82, 96, 84], skin: RGB = [198, 176, 156], leather: RGB = [82, 52, 34];
  const s = bones(new Sculpt(86, rough), b), t = b.shoulder - b.hip;
  s.piece(0.022, { bump: folds(0.025), paint: (p, n, c) => dirt(p, n, c) });
  legs(s, b, trousers, 0.082);
  s.limb('chest', [0, b.hip + t * 0.6, -0.06], [0, b.shoulder - 0.04, -0.07], 0.1, 0.07, jumper, { scale: [1, 1, 0.7] }).skin();
  s.piece(0.02, {
    bump: folds(0.028),
    paint: (p, n, c) => {
      dirt(p, n, c, 0.55);
      // Buttons, pockets, and what forty years of patients have left.
      if (n[2] < -0.3 && Math.abs(p[0]) < 0.01) blend(c, [140, 136, 124], 0.7);
      blend(c, [112, 44, 32], step(0.62, 0.76, noise3(p[0] * 7 + 1, p[1] * 5, p[2] * 7)) * step(0.4, 0.9, p[1]) * 0.75);
    },
  })
    .limb('pelvis', [0, 0.62, 0.02], [0, b.hip, 0], 0.19, 0.155, coat, { scale: [1.08, 1, 0.85], soft: 0.06 })
    .limb('spine', [0, b.hip, 0], [0, b.hip + t * 0.45, 0], 0.152, 0.145, coat, { scale: [1.1, 1, 0.85] })
    .limb('chest', [0, b.hip + t * 0.5, 0], [0, b.shoulder - 0.09, b.lean * 0.4], 0.148, 0.146, coat, { scale: [1.18, 1, 0.84] })
    .limb('chest', [-0.02, b.shoulder - 0.03, -0.16], [0.02, b.shoulder - 0.2, -0.18], 0.045, 0.012, coat, { cut: true, soft: 0.02 });
  arms(s, b, coat, 0.06);
  s.skin();
  s.piece(0.0145, { paint: (p, n, c) => dirt(p, n, c, 0.5) });
  boots(s, b, [36, 30, 28], 0.95);
  // The strap of the bag.
  s.limb('chest', [-0.12, b.shoulder + 0.045, -0.03], [-0.1, b.shoulder - 0.07, -0.135], 0.015, 0.015, leather, { soft: 0.004 }).limb('chest', [-0.1, b.shoulder - 0.07, -0.135], [0.03, b.hip + t * 0.5, -0.152], 0.015, 0.015, leather, { soft: 0.004 }).limb('spine', [0.03, b.hip + t * 0.5, -0.152], [0.19, b.hip - 0.04, -0.02], 0.014, 0.014, leather, { soft: 0.004 }).skin();
  s.piece(0.018).limb('pelvis', [0.235, b.hip - 0.12, 0], [0.235, b.hip - 0.12, 0], 0.16, 0.16, leather, { wet: 0.4, block: { half: [0.055, 0.085, 0.14], lean: 0 } }).skin();
  hands(s, b, skin, 1.1, 1);
  face(s, b, { skin, eyes: 'shut', mouth: 'calm', old: 0.9 });
  hair(s, b, [178, 174, 168], { count: 360, long: 0.035, more: 0.03, line: 1.0 });
  return s.grow(60, (p, n, r) => (p[1] > 0.38 && p[1] < 0.66 && Math.hypot(p[0], p[2]) > 0.15 ? { long: 0.1 + r() * 0.22, wide: 0.06, dir: [n[0] * 0.2, -1, n[2] * 0.2], color: [178, 174, 160] } : null)).done();
}
