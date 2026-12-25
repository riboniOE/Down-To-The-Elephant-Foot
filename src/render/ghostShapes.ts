/** The people of light, modelled like the creatures. None of them has legs or feet: below the hips they run out like smoke. They look towards minus z. */
import { SIDES } from './creatures';
import { face, hair, type Build } from './friendShapes';
import { Sculpt, noise3, type Model, type P3 } from './sculpt';
import type { RGB } from './textures';

/** How bright a part shines. The colour of the light belongs to the material. */
const light = (k: number): RGB => [k * 255, k * 255, k * 255];
const COAT = light(0.8), CLOTH = light(0.62), DARK = light(0.4), SKIN = light(0.92), HAIR = light(0.5), LAMP = { wet: 1, soft: 0.008 };

/** Half of the shoulders, where the arms begin. */
const SHOULDER: P3 = [0.185, 1.395, 0];
/** What an arm does before anybody moves it: elbow and hand, for the right side. */
const POSES = {
  /** Reaching down to the work in front of them. */
  work: [[0.27, 1.17, -0.11], [0.17, 1.08, -0.35]], down: [[0.265, 1.15, 0.03], [0.25, 0.9, -0.07]],
  clasp: [[0.26, 1.16, -0.03], [0.06, 1.1, -0.24]], hold: [[0.3, 1.46, -0.2], [0.13, 1.44, -0.27]], push: [[0.25, 1.17, -0.02], [0.19, 1.05, -0.3]],
} satisfies Record<string, [P3, P3]>;
type Pose = keyof typeof POSES;

interface Looks {
  seed: number;
  /** How wide the body is, 1 for most. */
  wide?: number;
  cloth?: RGB;
  left?: Pose; right?: Pose;
  /** A coat that widens below the waist. */
  skirt?: number;
  head?: number;
  bald?: boolean;
  /** Hair down to the shoulders. */
  long?: boolean;
  old?: number;
  more?: (s: Sculpt, b: Build) => void;
}

const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const toward = (a: P3, b: P3): P3 => { const d = add(b, a, -1), l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l]; };

function hand(s: Sculpt, bone: string, k: number, elbow: P3, wrist: P3): void {
  const d = toward(elbow, wrist), palm = add(wrist, d, 0.05);
  s.limb(bone, wrist, palm, 0.03, 0.036, SKIN, { scale: [0.8, 1, 1], soft: 0.03 });
  for (let i = 0; i < 4; i++) { const from: P3 = add(palm, [k * (i - 1.5) * 0.019, 0, 0]); s.limb(bone, from, add(add(from, d, 0.075 - Math.abs(i - 1.4) * 0.01), [0, -0.012, 0]), 0.0125, 0.0085, SKIN, { soft: 0.01 }); }
  s.limb(bone, add(wrist, [-k * 0.025, 0, 0]), add(add(wrist, d, 0.06), [-k * 0.05, 0.01, 0]), 0.013, 0.01, SKIN, { soft: 0.014 });
}

/** Somebody made of light. The arms can be turned, and so can the head. */
function somebody(rough: boolean, { seed, wide = 1, cloth = COAT, left = 'work', right = 'work', skirt = 0.19, head = 0.104, bald, long, old = 0.4, more }: Looks): Model {
  const b: Build = { hip: 0.95, shoulder: 1.45, head: 1.665, wide: 0.2, lean: -0.02, upper: 0.3, lower: 0.28, out: 0.1, r: head };
  const s = new Sculpt(seed, rough, rough ? 1.6 : 1.28).bone('hips', null, [0, 0.95, 0]).bone('chest', 'hips', [0, 1.1, 0]).bone('head', 'chest', [0, 1.5, 0]);
  const arms = SIDES.map(([k, n]) => {
    const at = (p: P3): P3 => [k * p[0] * wide, p[1], p[2]], [elbow, wrist] = POSES[k < 0 ? left : right].map(at);
    s.bone(`arm${n}`, 'chest', at(SHOULDER)).bone(`fore${n}`, `arm${n}`, elbow);
    return { k, n, shoulder: at(SHOULDER), elbow, wrist };
  });
  s.piece(0.021, { bump: (x, y, z) => (Math.abs(noise3(x * 10, y * 7 + x * 5, z * 10) - 0.5) - 0.25) * 0.035 })
    .limb('hips', [0, 1.02, 0], [0, 0.6, 0.02], 0.14 * wide, skirt * wide, cloth, { scale: [1.04, 1, 0.82], soft: 0.09 })
    .limb('chest', [0, 1.08, 0], [0, 1.34, -0.005], 0.142 * wide, 0.158 * wide, cloth, { scale: [1.12, 1, 0.8], soft: 0.08 })
    .limb('chest', [-0.115 * wide, 1.405, 0], [0.115 * wide, 1.405, 0], 0.068, 0.068, cloth)
    .limb('chest', [0, 1.42, 0], [0, 1.5, 0], 0.088, 0.06, cloth, { soft: 0.07 });
  // What would be legs trails away in the middle, and in strands around it.
  s.limb('hips', [0, 0.6, 0.02], [0.015, 0.3, 0.08], skirt * 0.86 * wide, 0.075 * wide, cloth, { scale: [1.04, 1, 0.84], soft: 0.1 }).limb('hips', [0.015, 0.3, 0.08], [-0.02, 0.02, 0.19], 0.075 * wide, 0.018, cloth, { soft: 0.1 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.4, x = Math.cos(a) * skirt * 0.76 * wide, z = Math.sin(a) * skirt * 0.6 * wide, low = 0.12 + ((i * 7) % 5) * 0.055;
    s.limb('hips', [x, 0.62, z], [x * 0.75 + 0.03 * Math.sin(i * 2.3), low, z * 0.7 + 0.13], 0.055, 0.012, cloth, { soft: 0.045 });
  }
  for (const { n, shoulder, elbow, wrist } of arms) s.limb(`arm${n}`, shoulder, elbow, 0.062, 0.05, cloth).limb(`fore${n}`, elbow, wrist, 0.054, 0.046, cloth, { soft: 0.045 });
  s.skin();
  s.piece(0.0125);
  for (const { k, n, elbow, wrist } of arms) hand(s, `fore${n}`, k, elbow, wrist);
  s.skin();
  // Even and calm: light has no blemishes, only the shade of its folds.
  face(s, b, { skin: SKIN, eyes: 'shut', old, paint: (_, _n, c) => { for (let i = 0; i < 3; i++) c[i] = SKIN[i]; } });
  if (!bald) hair(s, b, HAIR, { count: 0, line: 0.95 });
  if (long) s.piece(0.0165).limb('head', [0, 1.68, 0.05], [0, 1.52, 0.07], 0.098, 0.06, HAIR, { scale: [1.08, 1, 0.75], soft: 0.03 }).skin();
  more?.(s, b);
  return s.done();
}

/** A ring of small lumps, for glasses and the like. */
const ring = (s: Sculpt, at: P3, r: number, thick: number, sides = 9) => { for (let i = 0; i < sides; i++) { const p = (j: number): P3 => [at[0] + Math.cos((j / sides) * 6.283) * r, at[1] + Math.sin((j / sides) * 6.283) * r, at[2]]; s.limb('head', p(i), p(i + 1), thick, thick, SKIN, { soft: 0.004 }); } };
/** The round white cap that everybody wore inside the plant. */
const cap = (s: Sculpt) => s.piece(0.015).limb('head', [0, 1.75, 0.02], [0, 1.768, 0.025], 0.112, 0.108, COAT, { scale: [0.97, 0.5, 1.08], soft: 0.03 }).skin();

export const operator = (rough: boolean): Model => somebody(rough, { seed: 101, more: cap });
export const operatorWoman = (rough: boolean): Model => somebody(rough, { seed: 102, wide: 0.9, skirt: 0.2, long: true, more: cap });
/** Walks ahead with one arm stretched out. */
export const leader = (rough: boolean): Model => somebody(rough, { seed: 103, left: 'down', more: cap });

/** One shape for near and far, which halves the time that it takes to make. */
const plain = (rough: boolean, make: (rough: boolean) => Model) => { let one: Model | null = null; return (): Model => (one ??= make(rough)); };

/** Pavel, with the lamp of a climber on his helmet. */
export const pavelLight = plain(false, (rough) => somebody(rough, {
  seed: 111, cloth: CLOTH, left: 'down', bald: true, wide: 1.04,
  more: (s) => { s.piece(0.0155).limb('head', [0, 1.735, 0.012], [0, 1.755, 0.012], 0.124, 0.12, COAT, { scale: [0.96, 0.82, 1.1], soft: 0.02 }).limb('head', [-0.09, 1.71, -0.06], [0.09, 1.71, -0.06], 0.03, 0.03, COAT, { soft: 0.03 }).skin().piece(0.0135).limb('head', [0, 1.75, -0.12], [0, 1.75, -0.165], 0.034, 0.044, light(1), LAMP).skin(); },
}));
/** Oksana, with her braid and an armful of birch twigs. */
export const oksanaLight = plain(false, (rough) => somebody(rough, {
  seed: 112, wide: 0.88, skirt: 0.2, long: true, left: 'clasp',
  more: (s) => {
    s.piece(0.0155);
    for (let i = 0; i < 6; i++) s.limb('chest', [0.02 * Math.sin(i * 2), 1.6 - i * 0.075, 0.115 + i * 0.012], [-0.02 * Math.sin(i * 2), 1.555 - i * 0.075, 0.125 + i * 0.012], 0.036 - i * 0.002, 0.03 - i * 0.002, HAIR, { soft: 0.012 });
    s.skin();
    for (let i = 0; i < 9; i++) { const lean = (i - 4) * 0.045, high = 1.5 + ((i * 5) % 4) * 0.045; s.spike('foreL', [-0.05, 1.0, -0.24], [-0.12 + lean, high, -0.3 - (i % 3) * 0.04], 0.0035, SKIN, { mid: [-0.07 + lean * 0.4, 1.26, -0.28], tip: 0.0015, wet: 0.1 }); for (let j = 0; j < 4; j++) { const t = 0.45 + j * 0.15, x = -0.06 + lean * t - 0.06 * t, y = 1.0 + (high - 1.0) * t; s.spike('foreL', [x, y, -0.25 - t * 0.05], [x + (j % 2 ? 0.032 : -0.032), y + 0.03, -0.27 - t * 0.06], 0.0085, SKIN, { sides: 4, wet: 0.15 }); } }
  },
}));
/** Marko, with headphones, and the radio set before his chest. */
export const markoLight = plain(false, (rough) => somebody(rough, {
  seed: 113, cloth: CLOTH, left: 'clasp',
  more: (s) => {
    s.piece(0.0145);
    for (const k of [-1, 1]) s.limb('head', [k * 0.098, 1.665, 0.01], [k * 0.128, 1.665, 0.01], 0.05, 0.044, COAT, { soft: 0.008 });
    for (let i = 0; i < 8; i++) { const p = (j: number): P3 => [Math.cos((j / 8) * Math.PI) * 0.122, 1.675 + Math.sin((j / 8) * Math.PI) * 0.128, 0.01]; s.limb('head', p(i), p(i + 1), 0.014, 0.014, COAT, { soft: 0.006 }); }
    s.skin().piece(0.0165).limb('chest', [0, 1.2, -0.175], [0, 1.2, -0.175], 0.16, 0.16, COAT, { block: { half: [0.125, 0.085, 0.045], lean: 0 }, soft: 0.01 });
    s.skin().piece(0.0135).limb('chest', [-0.06, 1.22, -0.225], [-0.06, 1.22, -0.23], 0.024, 0.024, light(1), LAMP).limb('chest', [0.06, 1.22, -0.225], [0.06, 1.22, -0.23], 0.024, 0.024, light(1), LAMP).skin();
    s.spike('chest', [0.105, 1.28, -0.17], [0.17, 2.12, -0.05], 0.0045, SKIN, { tip: 0.002, wet: 0.2 });
  },
}));
/** Taras, broad and tall, in a builder's cap and overalls. */
export const tarasLight = plain(false, (rough) => somebody(rough, {
  seed: 114, cloth: CLOTH, left: 'down', bald: true, wide: 1.26, skirt: 0.18, head: 0.112,
  more: (s) => {
    s.piece(0.0155).limb('head', [0, 1.755, 0.015], [0, 1.785, 0.01], 0.122, 0.112, COAT, { scale: [1, 0.66, 1.08], soft: 0.02 }).limb('head', [-0.05, 1.735, -0.12], [0.05, 1.735, -0.12], 0.05, 0.05, COAT, { scale: [1, 0.28, 1], soft: 0.012 }).skin();
    s.piece(0.0165);
    for (const k of [-1, 1]) s.limb('chest', [k * 0.1, 1.49, -0.02], [k * 0.09, 1.28, -0.165], 0.024, 0.024, COAT, { soft: 0.008 });
    s.limb('chest', [0, 1.2, -0.15], [0, 1.2, -0.15], 0.14, 0.14, COAT, { block: { half: [0.115, 0.09, 0.03], lean: 0 }, soft: 0.02 }).skin();
  },
}));
/** Nina, with long hair and her camera held before her. */
export const ninaLight = plain(false, (rough) => somebody(rough, {
  seed: 115, wide: 0.86, skirt: 0.225, long: true, left: 'clasp',
  more: (s) => {
    s.piece(0.0155).limb('chest', [0, 1.6, 0.09], [0, 1.33, 0.125], 0.095, 0.07, HAIR, { scale: [1.1, 1, 0.55], soft: 0.03 }).skin();
    s.piece(0.0135).limb('chest', [0, 1.19, -0.245], [0, 1.19, -0.245], 0.1, 0.1, COAT, { block: { half: [0.075, 0.045, 0.026], lean: 0 }, soft: 0.006 }).limb('chest', [0, 1.19, -0.27], [0, 1.19, -0.315], 0.034, 0.036, light(1), LAMP).skin();
  },
}));
/** The doctor, in a long white coat, with glasses and his papers. */
export const doctorLight = plain(false, (rough) => somebody(rough, {
  seed: 116, skirt: 0.215, old: 0.9,
  more: (s) => {
    s.piece(0.0095);
    for (const k of [-1, 1]) { ring(s, [k * 0.041, 1.665, -0.137], 0.03, 0.0062); s.limb('head', [k * 0.072, 1.67, -0.13], [k * 0.095, 1.672, 0], 0.0055, 0.0055, SKIN, { soft: 0.003 }); }
    s.limb('head', [-0.012, 1.672, -0.14], [0.012, 1.672, -0.14], 0.0055, 0.0055, SKIN, { soft: 0.003 }).skin();
    s.piece(0.0145).limb('foreL', [-0.12, 1.13, -0.385], [-0.12, 1.13, -0.385], 0.17, 0.17, light(1), { block: { half: [0.125, 0.1, 0.013], lean: 0.1 }, soft: 0.004 }).skin();
  },
}));

/** The people of the night on the bridge, only seen from a few steps away, in what they had on when they ran out to look. */
export const onlooker = plain(true, (rough) => somebody(rough, {
  seed: 121, cloth: CLOTH, left: 'down', right: 'down',
  more: (s) => { s.piece(0.0155).limb('head', [0, 1.75, 0.01], [0, 1.785, 0.01], 0.112, 0.105, DARK, { scale: [1, 0.72, 1.08], soft: 0.02 }).limb('head', [0, 1.725, 0.005], [0, 1.73, 0.005], 0.158, 0.158, DARK, { scale: [1, 0.12, 1.08], soft: 0.02 }).skin(); },
}));
export const onlookerWoman = plain(true, (rough) => somebody(rough, {
  seed: 122, wide: 0.88, skirt: 0.225, left: 'clasp', right: 'clasp', bald: true,
  // A shawl over her hair, tied under the chin.
  more: (s) => { s.piece(0.0155).limb('head', [0, 1.69, 0.03], [0, 1.7, 0.02], 0.125, 0.118, CLOTH, { scale: [0.94, 1.06, 1] }).limb('head', [0, 1.655, -0.18], [0, 1.67, -0.18], 0.105, 0.105, CLOTH, { cut: true, scale: [0.82, 1.1, 1], soft: 0.02 }).limb('chest', [0, 1.52, 0.05], [0, 1.36, 0.1], 0.09, 0.03, CLOTH, { scale: [1.3, 1, 0.6] }).skin(); },
}));
/** Only made smaller, with a bigger head. */
export const child = plain(true, (rough) => somebody(rough, { seed: 123, cloth: CLOTH, wide: 0.92, skirt: 0.24, head: 0.138, left: 'down', right: 'down', long: true }));
/** Up on the shoulders one sees more. */
export const carrier = plain(true, (rough) => somebody(rough, {
  seed: 124, cloth: CLOTH, left: 'hold', right: 'hold', bald: true,
  more: (s) => {
    s.piece(0.021).limb('chest', [0, 1.66, 0.13], [0, 1.98, 0.09], 0.125, 0.1, COAT, { scale: [1.1, 1, 0.85] }).limb('chest', [0, 2.02, 0.09], [0, 2.06, 0.08], 0.05, 0.045, SKIN);
    for (const k of [-1, 1]) s.limb('chest', [k * 0.09, 1.62, 0.1], [k * 0.14, 1.56, -0.13], 0.066, 0.052, COAT).limb('chest', [k * 0.14, 1.56, -0.13], [k * 0.13, 1.37, -0.17], 0.05, 0.028, COAT).limb('chest', [k * 0.11, 1.95, 0.08], [k * 0.1, 1.8, -0.1], 0.042, 0.03, COAT);
    s.skin().piece(0.0155).limb('chest', [0, 2.17, 0.07], [0, 2.18, 0.06], 0.118, 0.116, SKIN, { scale: [0.92, 1.08, 1] }).limb('chest', [0, 2.21, 0.09], [0, 2.22, 0.09], 0.118, 0.114, HAIR, { scale: [0.98, 1.02, 1], soft: 0.01 }).skin();
  },
}));
/** It floats as well, and has no wheels. */
export const pram = plain(true, (rough) => {
  const s = new Sculpt(125, rough).bone('hips', null, [0, 0.7, 0]);
  s.piece(0.022).limb('hips', [0, 0.72, -0.3], [0, 0.72, 0.3], 0.21, 0.23, CLOTH, { scale: [1, 0.85, 1] }).limb('hips', [0, 0.98, 0], [0, 0.98, -0.5], 0.21, 0.21, CLOTH, { cut: true, soft: 0.02 })
    .limb('hips', [0, 0.84, 0.24], [0, 0.88, 0.2], 0.25, 0.25, COAT, { scale: [0.95, 1.05, 0.95], soft: 0.03 }).limb('hips', [0, 0.9, -0.06], [0, 0.86, 0.04], 0.2, 0.19, COAT, { cut: true, soft: 0.02 });
  for (let i = 0; i < 5; i++) s.limb('hips', [(i % 2 ? 1 : -1) * 0.09, 0.6, -0.26 + i * 0.13], [(i % 2 ? 1 : -1) * 0.05, 0.24 + (i % 3) * 0.07, -0.16 + i * 0.13], 0.07, 0.014, CLOTH, { soft: 0.06 });
  s.skin().piece(0.0165);
  for (const k of [-1, 1]) s.limb('hips', [k * 0.18, 0.82, 0.4], [k * 0.18, 1.04, 0.7], 0.017, 0.017, SKIN, { soft: 0.01 });
  return s.limb('hips', [-0.18, 1.04, 0.7], [0.18, 1.04, 0.7], 0.02, 0.02, SKIN, { soft: 0.01 }).skin().done();
});
