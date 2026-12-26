import * as THREE from 'three';
import type { Surface } from '../level/shapes';
import { seeded } from '../random';

export type Ctx = CanvasRenderingContext2D;
export type RGB = [number, number, number];

/** How many dots a painter's unit gets on each side. Painters think in small pictures, which come out finer than that. */
const FINE = 4, LARGEST = 1024;
const units = new WeakMap<Ctx, number>();
/** Width and height of a picture in the painter's own units. */
const sizeOf = (g: Ctx): [number, number] => { const k = units.get(g) ?? 1; return [g.canvas.width / k, g.canvas.height / k]; };

export function canvas(w: number, h: number, draw: (g: Ctx, rnd: () => number) => void, seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'), k = Math.max(1, Math.min(FINE, Math.floor(LARGEST / Math.max(w, h))));
  c.width = w * k; c.height = h * k;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  units.set(g, k);
  g.scale(k, k);
  draw(g, seeded(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Fills the whole canvas with blotchy, speckled colour. */
export function grime(g: Ctx, rnd: () => number, base: RGB, speckle: number, blotches = 14, blotch = 0.12): void {
  const [w, h] = sizeOf(g);
  g.fillStyle = `rgb(${base})`;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < blotches; i++) {
    const x = rnd() * w, y = rnd() * h, r = (6 + rnd() * w * 0.25) * 1.25, dark = rnd() < 0.6, k = dark ? blotch * rnd() : blotch * 0.6 * rnd();
    const tone = dark ? '0,0,0' : '255,240,200';
    // Drawn again on the other side so the texture tiles.
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
      const soft = g.createRadialGradient(x + ox, y + oy, r * 0.35, x + ox, y + oy, r);
      soft.addColorStop(0, `rgba(${tone},${k})`); soft.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = soft;
      g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  // Grain of two sizes: soft lumps one unit wide, and fine dust on them.
  const { width, height } = g.canvas, img = g.getImageData(0, 0, width, height), { data } = img, k = width / w;
  const lumps = Float32Array.from({ length: w * h }, () => rnd() - 0.5);
  let dust = (rnd() * 4294967296) >>> 0;
  for (let y = 0, i = 0; y < height; y++) {
    const v = y / k, y0 = Math.floor(v), fy = v - y0, up = y0 * w, down = ((y0 + 1) % h) * w;
    for (let x = 0; x < width; x++, i += 4) {
      const u = x / k, x0 = Math.floor(u), fx = u - x0, x1 = (x0 + 1) % w;
      const top = lumps[up + x0] * (1 - fx) + lumps[up + x1] * fx, low = lumps[down + x0] * (1 - fx) + lumps[down + x1] * fx;
      dust = (Math.imul(dust, 1664525) + 1013904223) >>> 0;
      const n = ((top * (1 - fy) + low * fy) * 1.1 + (dust / 4294967296 - 0.5) * 0.55) * speckle;
      data[i] += n; data[i + 1] += n; data[i + 2] += n;
    }
  }
  g.putImageData(img, 0, 0);
}

/** A stain, leaf or pebble with a soft outline, where a rectangle would look like a brick. Big ones fray at the edge. */
export function speck(g: Ctx, x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2, cy = y + h / 2, turn = x * 7 + y * 3;
  g.beginPath();
  if (w * h < 24) g.ellipse(cx, cy, w * 0.58, h * 0.58, (turn % 0.9) - 0.45, 0, 7);
  else for (let a = 0; a < 6.28; a += 0.08) {
    // Whole numbers of waves, so that the outline closes. The place decides their phase.
    const r = 0.56 + 0.13 * Math.sin(a * 2 + turn) + 0.09 * Math.sin(a * 5 + turn * 1.7) + 0.05 * Math.sin(a * 11 + turn * 2.9) + 0.03 * Math.sin(a * 23 + turn * 4.3);
    g.lineTo(cx + Math.cos(a) * w * r, cy + Math.sin(a) * h * r);
  }
  g.fill();
}

/** Round grains for dust and ash. Without a picture, points are squares. */
export function grain(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!, soft = g.createRadialGradient(16, 16, 3, 16, 16, 16);
  soft.addColorStop(0, '#fff'); soft.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = soft;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export function crack(g: Ctx, rnd: () => number, color: string, length = 26): void {
  const [w, h] = sizeOf(g);
  let x = rnd() * w, y = rnd() * h, a = rnd() * 6.28;
  g.save();
  g.strokeStyle = color;
  g.lineCap = 'round';
  for (let i = 0; i < length; i++) {
    a += (rnd() - 0.5) * 1.1;
    const nx = x + Math.cos(a), ny = y + Math.sin(a);
    // Widest where it began.
    g.lineWidth = 0.15 + 0.45 * (1 - i / length);
    g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    x = nx; y = ny;
  }
  g.restore();
}

export function streaks(g: Ctx, rnd: () => number, n: number, color: string): void {
  const [w, h] = sizeOf(g);
  g.save();
  g.globalAlpha = 0.4;
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h * 0.6, len = 8 + rnd() * 40, wide = 0.8 + rnd() * 2;
    // Three on top of each other make a run that fades to the sides.
    for (const k of [1, 0.6, 0.25]) {
      const s = g.createLinearGradient(0, y, 0, y + len * (0.6 + k * 0.4));
      s.addColorStop(0, color); s.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = s;
      g.beginPath(); g.moveTo(x - wide * k, y); g.lineTo(x + wide * k, y); g.lineTo(x + wide * k * 0.4, y + len); g.lineTo(x - wide * k * 0.4, y + len); g.fill();
    }
  }
  g.restore();
}

/** Four flats wide and five floors high, one floor every three metres. */
function panelBlock(g: Ctx, rnd: () => number): void {
  grime(g, rnd, [142, 140, 128], 20, 60, 0.14);
  const S = 64;
  for (let floor = 0; floor < 5; floor++) for (let flat = 0; flat < 4; flat++) {
    const x = flat * S, y = floor * S;
    if (rnd() < 0.35) { g.fillStyle = 'rgba(90,120,120,.22)'; g.fillRect(x, y, S, S); }
    g.fillStyle = 'rgba(30,28,24,.75)';
    g.fillRect(x, y, S, 1); g.fillRect(x, y, 1, S);
    g.fillStyle = 'rgba(255,255,240,.12)';
    g.fillRect(x + 1, y + 1, S - 1, 1);
    const wx = x + 14, wy = y + 14, ww = 36, wh = 30;
    g.fillStyle = '#6d6a5e'; g.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
    g.fillStyle = '#0c0f10'; g.fillRect(wx, wy, ww, wh);
    for (let pane = 0; pane < 2; pane++) {
      const px = wx + pane * 18;
      if (rnd() < 0.45) {
        g.fillStyle = `rgba(${90 + rnd() * 40},${110 + rnd() * 30},${105},.55)`;
        g.beginPath(); g.moveTo(px, wy); g.lineTo(px + 18, wy);
        g.lineTo(px + 18, wy + wh * rnd()); g.lineTo(px + 8, wy + wh * (0.3 + rnd() * 0.7)); g.lineTo(px, wy + wh * rnd());
        g.fill();
      }
    }
    if (rnd() < 0.3) { g.fillStyle = 'rgba(130,60,45,.7)'; g.fillRect(wx + 2, wy, 6 + rnd() * 10, wh * (0.5 + rnd() * 0.5)); }
    g.fillStyle = '#8b8878';
    g.fillRect(wx + 17, wy, 2, wh); g.fillRect(wx, wy + 10, ww, 1);
    g.fillStyle = '#a5a292'; g.fillRect(wx - 3, wy + wh + 1, ww + 6, 2);
    if (rnd() < 0.3) {
      g.fillStyle = ['#56706a', '#7c6b45', '#6d4038'][rnd() * 3 | 0];
      g.fillRect(wx - 5, wy + 18, ww + 10, 20);
      g.fillStyle = 'rgba(0,0,0,.35)';
      for (let i = 0; i < 9; i++) g.fillRect(wx - 5 + i * 5, wy + 18, 1, 20);
    }
  }
  streaks(g, rnd, 60, 'rgba(40,30,20,.4)');
  for (let i = 0; i < 12; i++) crack(g, rnd, 'rgba(25,22,20,.8)', 40);
}

const S = 64;
const painters: Record<Surface, [number, number, (g: Ctx, rnd: () => number) => void]> = {
  panel: [S * 4, S * 5, panelBlock],
  concrete: [S, S, (g, r) => {
    grime(g, r, [112, 110, 102], 22, 20, 0.16);
    g.fillStyle = 'rgba(20,20,18,.55)'; g.fillRect(0, 0, S, 1); g.fillRect(0, 32, S, 1);
    g.fillStyle = 'rgba(20,20,18,.7)';
    for (const x of [8, 40]) for (const y of [8, 40]) g.fillRect(x, y, 2, 2);
    streaks(g, r, 9, 'rgba(70,40,20,.5)');
    crack(g, r, 'rgba(20,18,16,.8)', 40);
  }],
  fence: [S, S, (g, r) => {
    grime(g, r, [74, 92, 84], 18, 10, 0.2);
    for (let x = 0; x < S; x += 8) {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 2, S);
      g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(x + 4, 0, 1, S);
    }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${110 + r() * 40},${55 + r() * 20},25,.6)`; speck(g, r() * S, S - r() * r() * S, 1 + r() * 6, 1 + r() * 5); }
    streaks(g, r, 14, 'rgba(120,60,25,.6)');
  }],
  glass: [S, S, (g, r) => {
    // The glazed fronts of the city's public buildings, one storey of four metres.
    grime(g, r, [134, 130, 118], 18, 14, 0.16);
    g.fillStyle = '#0b1012'; g.fillRect(0, 10, S, 44);
    for (let i = 0; i < 4; i++) {
      const x = i * 16;
      if (r() < 0.6) {
        g.fillStyle = `rgba(${100 + r() * 50},${125 + r() * 35},${120 + r() * 20},.6)`;
        g.beginPath(); g.moveTo(x, 10); g.lineTo(x + 16, 10); g.lineTo(x + 16, 14 + r() * 38);
        g.lineTo(x + 5 + r() * 8, 16 + r() * 36); g.lineTo(x, 14 + r() * 38); g.fill();
      }
      g.fillStyle = '#8d8a7b'; g.fillRect(x, 10, 2, 44);
    }
    g.fillStyle = '#8d8a7b'; g.fillRect(0, 26, S, 1);
    g.fillStyle = 'rgba(20,18,15,.6)'; g.fillRect(0, 0, S, 1); g.fillRect(0, 54, S, 1);
    streaks(g, r, 10, 'rgba(60,35,18,.45)');
  }],
  brick: [S, S, (g, r) => {
    grime(g, r, [138, 126, 106], 20, 18, 0.18);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) {
      const o = y % 2 ? 4 : 0;
      g.fillStyle = `rgba(${90 + r() * 60},${70 + r() * 40},50,${r() * 0.3})`; g.fillRect(x * 8 + o, y * 4, 8, 4);
      g.fillStyle = 'rgba(40,34,26,.4)'; g.fillRect(x * 8 + o, y * 4, 1, 4);
    }
    g.fillStyle = 'rgba(40,34,26,.4)';
    for (let y = 0; y < 16; y++) g.fillRect(0, y * 4, S, 1);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(166,158,138,.55)'; speck(g, r() * S, r() * S, 6 + r() * 14, 4 + r() * 10); }
    streaks(g, r, 12, 'rgba(50,40,20,.5)');
  }],
  office: [S * 2, S * 2, (g, r) => {
    // Rows of square windows in pale walls: the hotel, the city hall, hostels and schools.
    grime(g, r, [150, 148, 138], 18, 40, 0.13);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const wx = x * S + 10, wy = y * S + 14;
      g.fillStyle = '#77756a'; g.fillRect(wx - 2, wy - 2, 48, 40);
      g.fillStyle = '#0b0f11'; g.fillRect(wx, wy, 44, 36);
      if (r() < 0.6) {
        g.fillStyle = `rgba(${100 + r() * 40},${122 + r() * 30},118,.55)`;
        g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + 44, wy); g.lineTo(wx + 44, wy + 36 * r()); g.lineTo(wx + 20, wy + 10 + 24 * r()); g.lineTo(wx, wy + 36 * r()); g.fill();
      }
      g.fillStyle = '#a19e90'; g.fillRect(wx + 21, wy, 2, 36); g.fillRect(wx, wy + 11, 44, 1); g.fillRect(wx - 3, wy + 38, 50, 2);
      g.fillStyle = 'rgba(20,18,15,.5)'; g.fillRect(x * S, y * S, S, 1);
    }
    streaks(g, r, 24, 'rgba(50,35,20,.4)');
    for (let i = 0; i < 4; i++) crack(g, r, 'rgba(25,22,20,.7)', 34);
  }],
  slots: [S * 2, S, (g, r) => {
    // White slabs with one square hole each: the upper floors of the shops and the post office.
    grime(g, r, [154, 152, 143], 18, 14, 0.06);
    for (let x = 0; x < 2; x++) {
      const wx = x * S + 16;
      g.fillStyle = '#86847a'; g.fillRect(wx - 2, 15, 36, 32);
      g.fillStyle = '#090c0d'; g.fillRect(wx, 17, 32, 28);
      if (r() < 0.4) { g.fillStyle = 'rgba(110,132,126,.45)'; g.beginPath(); g.moveTo(wx, 45); g.lineTo(wx, 24); g.lineTo(wx + 12, 36); g.lineTo(wx + 26, 45); g.fill(); }
      g.fillStyle = 'rgba(24,22,18,.6)'; g.fillRect(x * S, 0, 1, S);
    }
    streaks(g, r, 20, 'rgba(50,38,22,.45)');
    for (let i = 0; i < 3; i++) crack(g, r, 'rgba(25,22,20,.7)', 30);
  }],
  gable: [S * 2, S * 2, (g, r) => {
    // Large concrete panels with tarred joints: end walls and the fence around the centre.
    grime(g, r, [138, 135, 123], 22, 46, 0.15);
    g.fillStyle = 'rgba(24,22,18,.75)';
    g.fillRect(0, 0, S * 2, 1); g.fillRect(0, S, S * 2, 1); g.fillRect(0, 0, 2, S * 2); g.fillRect(S, 0, 1, S * 2);
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(94,70,48,.35)'; speck(g, r() * 100, r() * 110, 8 + r() * 18, 5 + r() * 12); }
    streaks(g, r, 26, 'rgba(44,34,20,.45)');
    for (let i = 0; i < 6; i++) crack(g, r, 'rgba(25,22,20,.8)', 44);
  }],
  ribs: [S * 2, S * 2, (g, r) => {
    // Tall white strips of concrete, stained from the top down: the blank walls of the public buildings.
    grime(g, r, [156, 153, 142], 20, 10, 0.03);
    for (let x = 0; x < 6; x++) {
      const px = Math.round((x * S) / 3), n = r() * 0.12;
      g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${n})` : `rgba(255,246,215,${n})`; g.fillRect(px, 0, 22, S * 2);
      g.fillStyle = 'rgba(26,24,20,.55)'; g.fillRect(px, 0, 1, S * 2);
      g.fillStyle = 'rgba(255,255,240,.16)'; g.fillRect(px + 1, 0, 1, S * 2);
    }
    g.fillStyle = 'rgba(26,24,20,.35)'; g.fillRect(0, 0, S * 2, 1);
    streaks(g, r, 60, 'rgba(58,44,26,.38)');
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(96,84,62,.35)'; speck(g, r() * 110, r() * 110, 4 + r() * 12, 8 + r() * 18); }
  }],
  dark: [S, S, (g, r) => {
    // Shop windows in deep shade, most of them broken.
    grime(g, r, [40, 42, 40], 14, 8, 0.2);
    g.fillStyle = '#060808'; g.fillRect(0, 6, S, 50);
    for (let i = 0; i < 2; i++) {
      if (r() < 0.7) { g.fillStyle = `rgba(90,112,108,${0.25 + r() * 0.3})`; g.beginPath(); g.moveTo(i * 32, 56); g.lineTo(i * 32 + 32, 56); g.lineTo(i * 32 + 32, 20 + r() * 30); g.lineTo(i * 32 + 12, 14 + r() * 36); g.lineTo(i * 32, 20 + r() * 30); g.fill(); }
      g.fillStyle = '#6c6a5e'; g.fillRect(i * 32, 6, 3, 50);
    }
    g.fillStyle = '#6c6a5e'; g.fillRect(0, 16, S, 2);
  }],
  metal: [S / 2, S / 2, (g, r) => {
    grime(g, r, [150, 142, 126], 26, 12, 0.3);
    for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(${105 + r() * 40},${52 + r() * 20},24,.6)`; speck(g, r() * 32, r() * 32, 1 + r() * 5, 1 + r() * 4); }
    streaks(g, r, 8, 'rgba(110,55,22,.6)');
  }],
  planks: [S, S, (g, r) => {
    grime(g, r, [104, 86, 62], 24, 12, 0.2);
    for (let y = 0; y < S; y += 8) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.3})`; g.fillRect(0, y, S, 8);
      g.fillStyle = 'rgba(16,12,8,.85)'; g.fillRect(0, y, S, 1); g.fillRect(r() * S, y, 1, 8);
      if (r() < 0.3) { g.fillStyle = 'rgba(12,10,8,.9)'; g.fillRect(r() * 40, y + 1, 6 + r() * 14, 7); }
    }
  }],
  sludge: [S, S, (g, r) => {
    grime(g, r, [52, 84, 26], 26, 30, 0.35);
    for (let i = 0; i < 34; i++) { g.strokeStyle = `rgba(170,230,70,${r() * 0.5})`; g.beginPath(); g.arc(r() * S, r() * S, 1 + r() * 5, 0, 7); g.stroke(); }
  }],
  roof: [S, S, (g, r) => { grime(g, r, [48, 47, 44], 18); }],
  plate: [S * 2, S * 2, (g, r) => {
    // Steel sheets on the shelter of reactor four: grey paint, seams, and rust that runs down from every bolt.
    grime(g, r, [122, 116, 106], 20, 50, 0.16);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const px = x * 32, py = y * 32;
      g.fillStyle = r() < 0.3 ? `rgba(120,66,34,${0.06 + r() * 0.16})` : `rgba(${r() < 0.5 ? '0,0,0' : '220,215,200'},${r() * 0.12})`;
      g.fillRect(px, py, 32, 32);
      g.fillStyle = 'rgba(24,20,16,.7)'; g.fillRect(px, py, 32, 1); g.fillRect(px, py, 1, 32);
      g.fillStyle = 'rgba(255,250,230,.13)'; g.fillRect(px + 1, py + 1, 31, 1);
    }
    streaks(g, r, 80, 'rgba(104,60,32,.3)');
  }],
  cast: [S * 2, S * 2, (g, r) => {
    // Very large concrete walls. Without strong blotches, because the picture repeats many times on them.
    grime(g, r, [134, 131, 120], 20, 60, 0.05);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 2; x++) {
      const px = x * S + (y % 2) * 32, n = r() * 0.13;
      for (const o of [0, -S * 2]) {
        g.fillStyle = r() < 0.6 ? `rgba(0,0,0,${n})` : `rgba(255,246,220,${n})`; g.fillRect(px + o, y * 16, S, 16);
        g.fillStyle = 'rgba(24,22,18,.45)'; g.fillRect(px + o, y * 16, 1, 16); g.fillRect(px + o, y * 16, S, 1);
      }
    }
    streaks(g, r, 46, 'rgba(52,40,26,.36)');
  }],
  sash: [S * 2, S * 2, (g, r) => {
    // The tall windows of the turbine hall, one bay of six metres.
    grime(g, r, [140, 138, 128], 18, 30, 0.12);
    g.fillStyle = '#0b1012'; g.fillRect(14, 10, 100, 104);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) {
      const px = 14 + x * 16.7, py = 10 + y * 20.8;
      if (r() < 0.72) { g.fillStyle = `rgba(${92 + r() * 50},${112 + r() * 40},${104 + r() * 30},${0.35 + r() * 0.4})`; g.fillRect(px, py, 16.7, 20.8); }
      g.fillStyle = '#6f6d62'; g.fillRect(px, 10, 1.6, 104); g.fillRect(14, py, 100, 1.6);
    }
    streaks(g, r, 26, 'rgba(60,38,20,.45)');
  }],
};

/** World size covered by one repeat of each texture. */
export const TILE: Record<Surface, [number, number]> = {
  panel: [12, 15], office: [6, 6], slots: [6.4, 4.2], gable: [6, 6], ribs: [6, 6], concrete: [3, 3], fence: [2.7, 2.7],
  glass: [4, 4.6], dark: [4, 4.4], brick: [3, 3], metal: [1.5, 1.5], planks: [3, 3], sludge: [3, 3], roof: [3, 3], plate: [12, 12], sash: [6, 8], cast: [12, 12],
};

/** What the ground is made of. Each picture covers six metres. */
const G = 128;
const soil: Record<'grass' | 'mud' | 'paving' | 'asphalt', (g: Ctx, rnd: () => number) => void> = {
  grass(g, r) {
    grime(g, r, [64, 70, 38], 32, 50, 0.2);
    for (let i = 0; i < 1100; i++) {
      g.fillStyle = `rgba(${85 + r() * 60},${84 + r() * 46},${34 + r() * 25},.55)`;
      speck(g, r() * G, r() * G, 1, 1 + r() * 3);
    }
    // Leaves of the last ten autumns.
    for (let i = 0; i < 190; i++) { g.fillStyle = `rgba(${120 + r() * 60},${72 + r() * 40},30,.7)`; speck(g, r() * G, r() * G, 1 + r() * 2, 1); }
  },
  mud(g, r) {
    grime(g, r, [74, 62, 44], 30, 40, 0.24);
    for (let i = 0; i < 220; i++) { const n = 60 + r() * 80; g.fillStyle = `rgba(${n},${n * 0.92},${n * 0.78},.7)`; speck(g, r() * G, r() * G, 1 + r() * 2, 1 + r() * 2); }
    for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(92,98,44,.6)'; speck(g, r() * G, r() * G, 2, 1); }
  },
  paving(g, r) {
    grime(g, r, [136, 131, 118], 20, 30, 0.12);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const px = x * 16, py = y * 16;
      g.fillStyle = `rgba(0,0,0,${r() * 0.24})`; g.fillRect(px, py, 16, 16);
      if (r() < 0.07) { g.fillStyle = 'rgba(66,60,38,.95)'; g.fillRect(px, py, 16, 16); }
      g.fillStyle = 'rgba(28,30,18,.8)'; g.fillRect(px, py, 16, 1); g.fillRect(px, py, 1, 16);
      if (r() < 0.4) { g.fillStyle = 'rgba(92,106,46,.8)'; g.fillRect(px, py + r() * 10, 2, 5); }
      if (r() < 0.4) { g.fillStyle = 'rgba(92,106,46,.8)'; g.fillRect(px + r() * 10, py, 6, 2); }
    }
    for (let i = 0; i < 5; i++) crack(g, r, 'rgba(20,20,16,.8)', 46);
  },
  asphalt(g, r) {
    grime(g, r, [64, 67, 71], 26, 40, 0.07);
    // Newer patches, and moss that follows the cracks.
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(28,28,28,.4)'; g.fillRect(r() * 90, r() * 90, 14 + r() * 26, 10 + r() * 22); }
    for (let i = 0; i < 9; i++) { crack(g, r, 'rgba(84,96,46,.75)', 60); crack(g, r, 'rgba(14,14,13,.8)', 45); }
    for (let i = 0; i < 90; i++) { const n = 80 + r() * 60; g.fillStyle = `rgba(${n},${n},${n - 8},.6)`; speck(g, r() * G, r() * G, 1, 1); }
  },
};

export function groundTextures(): Record<keyof typeof soil, THREE.CanvasTexture> {
  let seed = 90;
  return Object.fromEntries(Object.entries(soil).map(([name, draw]) => [name, canvas(G, G, draw, seed++)])) as Record<keyof typeof soil, THREE.CanvasTexture>;
}

/** `only` leaves out the pictures that nobody needs. */
export function surfaceMaterials(only?: Surface[]): Record<Surface, THREE.MeshLambertMaterial> {
  const out = {} as Record<Surface, THREE.MeshLambertMaterial>;
  let seed = 41;
  for (const [name, [w, h, draw]] of Object.entries(painters) as [Surface, (typeof painters)[Surface]][]) {
    if (only && !only.includes(name)) { seed++; continue; }
    const map = canvas(w, h, draw, seed++);
    out[name] = new THREE.MeshLambertMaterial({ map, vertexColors: true });
    if (name === 'sludge') {
      out[name].emissiveMap = map;
      out[name].emissive.set(0x9dff3a);
      out[name].emissiveIntensity = 0.9;
    }
  }
  return out;
}

/** Painted rust, cloth and skin for props and creatures. */
export function grimeTexture(base: RGB, seed: number, speckle = 34): THREE.CanvasTexture {
  return canvas(32, 32, (g, r) => {
    grime(g, r, base, speckle, 14, 0.4);
    streaks(g, r, 8, 'rgba(20,10,5,.5)');
  }, seed);
}

export function grassBlades(): THREE.CanvasTexture {
  const t = canvas(32, 32, (g, r) => {
    for (let i = 0; i < 46; i++) {
      g.fillStyle = `rgb(${105 + r() * 65},${98 + r() * 45},${48 + r() * 34})`;
      const x = 3 + r() * 26;
      const tipX = x + (r() - 0.5) * 14, tipY = r() * 18, w = 0.26 + r() * 0.26;
      g.beginPath(); g.moveTo(x - w, 32); g.quadraticCurveTo(x - w, 18, tipX, tipY); g.quadraticCurveTo(x + w, 18, x + w, 32); g.fill();
    }
  }, 9);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** Leaves or needles on a see-through card. */
export function foliage(kind: 'needles' | 'leaves' | 'column', color: RGB, seed: number): THREE.CanvasTexture {
  const tall = kind === 'column' ? 3 : 1;
  const t = canvas(64, 64 * tall, (g, r) => {
    const tone = () => { const k = 0.6 + r() * 0.7; return `rgb(${color.map((c) => Math.min(255, c * k) | 0)})`; };
    if (kind === 'needles') {
      // One pine: tiers of drooping branches, wide at the bottom.
      for (let y = 4; y < 62; y += 2) for (let i = 0; i < 9; i++) {
        const wide = (y / 62) * 29 * (0.65 + ((y * 7) % 13) / 30), x = 32 + (r() - 0.5) * 2 * wide;
        g.strokeStyle = tone();
        g.beginPath(); g.moveTo(32 + (x - 32) * 0.35, y - 2); g.lineTo(x, y + 3 + r() * 2); g.stroke();
      }
    } else for (let i = 0; i < (kind === 'column' ? 3000 : 520); i++) {
      const h = r() * 62, y = h * tall, a = r() * 6.28;
      const wide = kind === 'column' ? 7 + 21 * Math.sin(Math.min(1, h / 40) * 1.57) : 30 * Math.sqrt(Math.max(0, 1 - ((h - 32) / 31) ** 2));
      // Gaps between the branches let the sky through.
      if (Math.sin(y * 0.4 + a) > (kind === 'column' ? 0.75 : 0.6)) continue;
      g.fillStyle = tone();
      speck(g, 32 + Math.cos(a) * wide * Math.sqrt(r()), y, 1 + r() * 1.8, 1 + r() * 1.3);
    }
  }, seed);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** The arms of Soviet Ukraine that stand on the roofs of two tall blocks. */
export function crestTexture(): THREE.CanvasTexture {
  return canvas(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.lineWidth = 7; g.strokeStyle = '#8a7030';
    g.beginPath(); g.arc(32, 32, 25, -1.1, 4.25); g.stroke();
    g.fillStyle = '#7a2a20'; g.beginPath(); g.moveTo(16, 16); g.lineTo(48, 16); g.lineTo(46, 40); g.lineTo(32, 50); g.lineTo(18, 40); g.fill();
    g.strokeStyle = '#c8a040'; g.lineWidth = 3;
    g.beginPath(); g.arc(32, 28, 7, -1.4, 2.2); g.stroke();
    g.beginPath(); g.moveTo(26, 22); g.lineTo(39, 37); g.stroke();
    g.fillStyle = '#a03024'; g.fillRect(18, 52, 28, 8);
    g.fillStyle = '#b8402c'; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 - 1.571, q = i % 2 ? 3 : 7; g.lineTo(32 + Math.cos(a) * q, 8 + Math.sin(a) * q); }
    g.fill();
  }, 5);
}

/** The round mosaic on the end wall of the post office: a blue flower with a sun in it. */
export function mosaicTexture(): THREE.CanvasTexture {
  return canvas(64, 64, (g, r) => {
    g.clearRect(0, 0, 64, 64);
    const disc = (radius: number, color: string) => { g.fillStyle = color; g.beginPath(); g.arc(32, 32, radius, 0, 7); g.fill(); };
    disc(31, '#1f4a6e'); disc(28, '#3f7fa6');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      g.fillStyle = i % 2 ? '#a8cbd6' : '#24587f';
      g.beginPath(); g.ellipse(32 + Math.cos(a) * 17, 32 + Math.sin(a) * 17, 10, 4, a, 0, 7); g.fill();
    }
    disc(8, '#c98a2c'); disc(5, '#a8402a');
    // The small tiles, some of which have fallen.
    for (let y = 0; y < 64; y += 2) for (let x = 0; x < 64; x += 2) {
      if (Math.hypot(x - 32, y - 32) > 31) continue;
      const n = r();
      g.fillStyle = n < 0.07 ? 'rgba(150,146,134,.95)' : `rgba(0,0,0,${n * 0.35})`;
      g.fillRect(x, y, 2, 2);
    }
  }, 8);
}

/** The trefoil that warns of radiation. */
export function warningTexture(): THREE.CanvasTexture {
  return canvas(64, 64, (g, r) => {
    grime(g, r, [190, 146, 34], 26, 10, 0.25);
    g.strokeStyle = '#1c1812'; g.lineWidth = 3; g.strokeRect(2, 2, 60, 60);
    g.fillStyle = '#1c1812';
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.524; g.beginPath(); g.moveTo(32, 32); g.arc(32, 32, 23, a, a + 1.047); g.fill(); }
    g.fillStyle = '#be9222'; g.beginPath(); g.arc(32, 32, 7, 0, 7); g.fill();
    g.fillStyle = '#1c1812'; g.beginPath(); g.arc(32, 32, 4.5, 0, 7); g.fill();
    streaks(g, r, 8, 'rgba(90,45,20,.8)');
  }, 6);
}

export function signTexture(lines: string[], ink: string, paper: string | null, w = 256, h = 64, italic = false): THREE.CanvasTexture {
  return canvas(w, h, (g, r) => {
    if (paper) { g.fillStyle = paper; g.fillRect(0, 0, w, h); }
    g.fillStyle = ink;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const size = (h / lines.length) * 0.8;
    g.font = `${italic ? 'italic ' : ''}bold ${size}px Arial, sans-serif`;
    lines.forEach((line, i) => g.fillText(line, w / 2, (h / lines.length) * (i + 0.55), w - 12));
    if (paper) streaks(g, r, 26, 'rgba(90,50,20,.7)');
  }, 77);
}
