/** One picture with everything that trees are made of: twigs with leaves, boughs with needles, and bark. */
import * as THREE from 'three';
import { seeded } from '../random';

type Ctx = CanvasRenderingContext2D;
/** The fields of the picture, in the order in which they are painted: four in a row, two rows. */
export const FIELD = { leaves: 0, column: 1, spruce: 2, pine: 3, bare: 4, scrub: 5, bark: 6, birchbark: 7 } as const;
export type Field = keyof typeof FIELD;
/** Dots on each side of a field. Painters use them as they are. */
const SIDE = 384;

/** Where a field lies in the picture: `u` and `v` go from 0 to 1 in it. A rim is left out, so that nothing of the next field shows from afar. */
export function within(field: Field, u: number, v: number): [number, number] {
  const n = FIELD[field], rim = 0.02;
  return [((n % 4) + rim + u * (1 - 2 * rim)) / 4, 1 - (Math.floor(n / 4) + rim + (1 - v) * (1 - 2 * rim)) / 2];
}

const grey = (l: number, warm = 0) => `rgb(${Math.min(255, l * (1 + warm)) | 0},${Math.min(255, l) | 0},${Math.min(255, l * (1 - warm)) | 0})`;

function stem(g: Ctx, x0: number, y0: number, x1: number, y1: number, wide: number, light: number): void {
  g.strokeStyle = grey(light, 0.12); g.lineWidth = wide; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + (x1 - x0) * 0.05, x1, y1); g.stroke();
}

/** A twig from the left edge to the right one, that forks, with `end` painted along its thinnest parts. */
function fork(g: Ctx, r: () => number, x: number, y: number, a: number, long: number, wide: number, depth: number, end: (x: number, y: number, a: number, k: number) => void): void {
  const n = 5;
  for (let i = 0; i < n; i++) {
    const l = long / n, nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l;
    stem(g, x, y, nx, ny, wide * (1 - i / n * 0.6), 58 + r() * 26);
    if (depth > 0 && i > 0) for (const s of i % 2 ? [-1] : [1]) fork(g, r, nx, ny, a + s * (0.55 + r() * 0.4), long * (0.62 - i * 0.07), wide * 0.55, depth - 1, end);
    if (depth < 2) end(nx, ny, a, i / n);
    x = nx; y = ny; a += (r() - 0.5) * 0.22;
  }
}

/** One leaf, lighter on one half, so that it looks folded along its middle. */
function leaf(g: Ctx, x: number, y: number, a: number, long: number, wide: number, light: number, warm: number): void {
  g.save();
  g.translate(x, y); g.rotate(a);
  for (const s of [-1, 1]) {
    g.fillStyle = grey(light * (s > 0 ? 1 : 0.8), warm);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(long * 0.4, s * wide, long, 0); g.closePath(); g.fill();
  }
  g.restore();
}

const leafy = (most: number, long: number, wide: number, spread: number) => (g: Ctx, r: () => number): void => {
  const leaves: [number, number, number, number][] = [];
  fork(g, r, 0, SIDE / 2, 0, SIDE * 0.84, 5, 2, (x, y, a) => { for (let i = 0; i < most; i++) leaves.push([x + (r() - 0.5) * spread, y + (r() - 0.5) * spread, a + (r() - 0.5) * 3, r()]); });
  // Those behind lie in the shade of the others.
  leaves.forEach(([x, y, a, k], i) => leaf(g, x, y, a, long * (0.7 + k * 0.6), wide * (0.7 + k * 0.5), 110 + (i / leaves.length) * 70 + k * 60, (k - 0.5) * 0.22));
};

const spruce = (g: Ctx, r: () => number): void => {
  const middle = SIDE / 2;
  const comb = (x: number, y: number, a: number, long: number) => {
    stem(g, x, y, x + Math.cos(a) * long, y + Math.sin(a) * long, 2.4, 70);
    for (let d = 3; d < long; d += 1.7) for (const s of [-1, 1]) {
      const k = d / long, l = (13 + r() * 6) * (1 - k * 0.45), b = a + s * (0.75 + r() * 0.35), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      g.strokeStyle = grey(95 + r() * 85 + k * 55, 0.02); g.lineWidth = 1.7;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke();
    }
  };
  for (let x = 20; x < SIDE * 0.93; x += 17) for (const s of [-1, 1]) {
    const k = x / SIDE, wide = Math.min(1, 0.45 + k * 1.6) * (1.04 - k) * SIDE * 0.62;
    comb(x, middle, s * (0.85 + r() * 0.22), wide * (0.8 + r() * 0.3));
  }
  comb(0, middle, 0, SIDE * 0.95);
};

const pine = (g: Ctx, r: () => number): void => {
  const tufts: [number, number, number][] = [];
  fork(g, r, 0, SIDE / 2, 0, SIDE * 0.8, 6, 2, (x, y, a) => tufts.push([x, y, a]));
  tufts.forEach(([x, y, a], n) => {
    for (let i = 0; i < 26; i++) {
      const b = a + (r() - 0.5) * 3.4, l = 16 + r() * 15;
      g.strokeStyle = grey(80 + (n / tufts.length) * 60 + r() * 90, 0.02); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke();
    }
  });
};

const bare = (g: Ctx, r: () => number): void => { for (const a of [-0.32, 0.02, 0.36]) fork(g, r, 0, SIDE / 2, a, SIDE * 0.86, 5, 3, () => {}); };

/** Bark runs up and down the field. */
const bark = (white: boolean) => (g: Ctx, r: () => number): void => {
  g.fillStyle = grey(white ? 205 : 118, 0.05); g.fillRect(0, 0, SIDE, SIDE);
  for (let i = 0; i < (white ? 900 : 2600); i++) {
    const x = r() * SIDE, y = r() * SIDE;
    g.fillStyle = white ? `rgba(${r() < 0.3 ? '60,52,46' : '232,226,212'},${0.15 + r() * 0.5})` : `rgba(${r() < 0.55 ? '40,32,26' : '176,160,140'},${0.12 + r() * 0.3})`;
    if (white) g.fillRect(x, y, 6 + r() * 30, 1 + r() * 2.4); else g.fillRect(x, y, 1.5 + r() * 4, 10 + r() * 46);
  }
  if (white) for (let i = 0; i < 22; i++) { g.fillStyle = 'rgba(34,28,26,.85)'; g.beginPath(); g.ellipse(r() * SIDE, r() * SIDE, 12 + r() * 22, 3 + r() * 6, (r() - 0.5) * 0.4, 0, 7); g.fill(); }
};

let known: THREE.CanvasTexture | null = null;
export function twigs(): THREE.CanvasTexture {
  if (known) return known;
  const c = document.createElement('canvas');
  c.width = SIDE * 4; c.height = SIDE * 2;
  const g = c.getContext('2d')!;
  // In the order of FIELD.
  [leafy(3, 21, 7, 30), leafy(4, 18, 7, 26), spruce, pine, bare, leafy(2, 15, 6, 24), bark(false), bark(true)].forEach((paint, i) => {
    g.save();
    g.translate((i % 4) * SIDE, Math.floor(i / 4) * SIDE);
    g.beginPath(); g.rect(0, 0, SIDE, SIDE); g.clip();
    paint(g, seeded(61 + i));
    g.restore();
  });
  const t = (known = new THREE.CanvasTexture(c));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
