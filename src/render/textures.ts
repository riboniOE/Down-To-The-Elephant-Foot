import * as THREE from 'three';
import type { Surface } from '../level/shapes';
import { seeded } from '../random';

type Ctx = CanvasRenderingContext2D;
type RGB = [number, number, number];

function canvas(w: number, h: number, draw: (g: Ctx, rnd: () => number) => void, seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!, seeded(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

/** Fills the whole canvas with blotchy, speckled colour. */
function grime(g: Ctx, rnd: () => number, base: RGB, speckle: number, blotches = 14, blotch = 0.12): void {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = `rgb(${base})`;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < blotches; i++) {
    const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * w * 0.25;
    g.fillStyle = rnd() < 0.6 ? `rgba(0,0,0,${blotch * rnd()})` : `rgba(255,240,200,${blotch * 0.6 * rnd()})`;
    // Drawn again on the other side so the texture tiles.
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill();
    }
  }
  const img = g.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * speckle;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

function crack(g: Ctx, rnd: () => number, color: string, length = 26): void {
  let x = rnd() * g.canvas.width, y = rnd() * g.canvas.height, a = rnd() * 6.28;
  g.fillStyle = color;
  for (let i = 0; i < length; i++) {
    g.fillRect(x | 0, y | 0, 1, 1);
    a += (rnd() - 0.5) * 1.1;
    x += Math.cos(a); y += Math.sin(a);
  }
}

function streaks(g: Ctx, rnd: () => number, n: number, color: string): void {
  for (let i = 0; i < n; i++) {
    const x = rnd() * g.canvas.width | 0, y = rnd() * g.canvas.height * 0.6, len = 8 + rnd() * 40;
    const s = g.createLinearGradient(0, y, 0, y + len);
    s.addColorStop(0, color); s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s;
    g.fillRect(x, y, 1 + (rnd() * 2 | 0), len);
  }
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
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${110 + r() * 40},${55 + r() * 20},25,.6)`; g.fillRect(r() * S, S - r() * r() * S, 1 + r() * 6, 1 + r() * 5); }
    streaks(g, r, 14, 'rgba(120,60,25,.6)');
  }],
  asphalt: [S, S, (g, r) => {
    grime(g, r, [62, 62, 60], 30, 18, 0.2);
    for (let i = 0; i < 4; i++) crack(g, r, 'rgba(15,15,14,.9)', 50);
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(80,92,50,.6)'; g.fillRect(r() * S, r() * S, 2, 1); }
  }],
  grass: [S, S, (g, r) => {
    grime(g, r, [70, 68, 38], 34, 24, 0.24);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${90 + r() * 60},${85 + r() * 45},${35 + r() * 25},.6)`;
      g.fillRect(r() * S, r() * S, 1, 1 + r() * 3);
    }
  }],
  paving: [S, S, (g, r) => {
    grime(g, r, [104, 100, 90], 22, 14, 0.14);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.24})`; g.fillRect(x * 16, y * 16, 16, 16);
      g.fillStyle = 'rgba(28,30,18,.85)'; g.fillRect(x * 16, y * 16, 16, 1); g.fillRect(x * 16, y * 16, 1, 16);
      if (r() < 0.35) { g.fillStyle = 'rgba(92,104,48,.8)'; g.fillRect(x * 16, y * 16 + r() * 10, 2, 4); }
    }
    crack(g, r, 'rgba(20,20,16,.8)', 40);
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
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(166,158,138,.55)'; g.fillRect(r() * S, r() * S, 6 + r() * 14, 4 + r() * 10); }
    streaks(g, r, 12, 'rgba(50,40,20,.5)');
  }],
  sludge: [S, S, (g, r) => {
    grime(g, r, [52, 84, 26], 26, 30, 0.35);
    for (let i = 0; i < 34; i++) { g.strokeStyle = `rgba(170,230,70,${r() * 0.5})`; g.beginPath(); g.arc(r() * S, r() * S, 1 + r() * 5, 0, 7); g.stroke(); }
  }],
  roof: [S, S, (g, r) => { grime(g, r, [48, 47, 44], 18); }],
};

/** World size covered by one repeat of each texture. */
export const TILE: Record<Surface, [number, number]> = {
  panel: [12, 15], concrete: [3, 3], fence: [2.7, 2.7], asphalt: [3, 3], grass: [3, 3],
  paving: [3, 3], glass: [4, 4.6], brick: [3, 3], sludge: [3, 3], roof: [3, 3],
};

export function surfaceMaterials(): Record<Surface, THREE.MeshLambertMaterial> {
  const out = {} as Record<Surface, THREE.MeshLambertMaterial>;
  let seed = 41;
  for (const [name, [w, h, draw]] of Object.entries(painters) as [Surface, (typeof painters)[Surface]][]) {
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
    for (let i = 0; i < 30; i++) {
      g.strokeStyle = `rgb(${105 + r() * 65},${98 + r() * 45},${42 + r() * 30})`;
      const x = 3 + r() * 26;
      g.beginPath(); g.moveTo(x, 32); g.quadraticCurveTo(x, 18, x + (r() - 0.5) * 14, r() * 18); g.stroke();
    }
  }, 9);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function signTexture(lines: string[], ink: string, paper: string | null, w = 256, h = 64): THREE.CanvasTexture {
  return canvas(w, h, (g, r) => {
    if (paper) { g.fillStyle = paper; g.fillRect(0, 0, w, h); }
    g.fillStyle = ink;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const size = (h / lines.length) * 0.8;
    g.font = `bold ${size}px Arial, sans-serif`;
    lines.forEach((line, i) => g.fillText(line, w / 2, (h / lines.length) * (i + 0.55), w - 12));
    if (paper) streaks(g, r, 26, 'rgba(90,50,20,.7)');
  }, 77);
}
