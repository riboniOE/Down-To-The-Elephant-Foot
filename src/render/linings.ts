import * as THREE from 'three';
import type { Lining } from '../level/houses';
import { canvas, crack, grime, speck, streaks, type Ctx, type RGB } from './textures';

type Paint = [metres: [number, number], (g: Ctx, r: () => number) => void];
const N = 96;

/** Plaster that has let go of the wall. */
function peel(g: Ctx, r: () => number, n: number, under: string): void {
  for (let i = 0; i < n; i++) {
    const x = r() * N, y = r() * N, w = 3 + r() * 15, h = 3 + r() * 11;
    g.fillStyle = 'rgba(20,16,12,.35)'; speck(g, x + 0.6, y + 0.8, w, h);
    g.fillStyle = under; speck(g, x, y, w, h);
  }
}
/** Oil paint up to the shoulder with a dark line on top, and whitewash above it. The picture is 3.2 metres high. */
const oil = (rgb: string, seed: RGB): Paint => [[3.2, 3.2], (g, r) => {
  grime(g, r, seed, 16, 26, 0.12);
  g.fillStyle = rgb; g.fillRect(0, 46, N, 50);
  g.fillStyle = 'rgba(34,40,38,.8)'; g.fillRect(0, 45.4, N, 0.9);
  peel(g, r, 20, 'rgba(150,143,126,.9)'); peel(g, r, 6, 'rgba(104,92,78,.9)');
  streaks(g, r, 26, 'rgba(70,48,26,.35)');
  for (let i = 0; i < 4; i++) crack(g, r, 'rgba(30,26,22,.7)', 40);
}];
const tiled = (base: RGB, side: number, metres: number, gone: number, seam = 'rgba(44,42,36,.7)'): Paint => [[metres, metres], (g, r) => {
  grime(g, r, base, 12, 14, 0.12);
  const n = N / side;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = r();
    g.fillStyle = k < gone ? 'rgba(112,102,88,.92)' : `rgba(${k < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.09})`; g.fillRect(x * side, y * side, side, side);
    g.fillStyle = seam; g.fillRect(x * side, y * side, side, 0.5); g.fillRect(x * side, y * side, 0.5, side);
  }
  streaks(g, r, 12, 'rgba(80,60,30,.3)');
}];

/** A stork that stands among reeds, about 40 units high. `y` is the ground. */
function standing(g: Ctx, x: number, y: number, s: number): void {
  g.save(); g.translate(x, y); g.scale(s, 1);
  g.strokeStyle = 'rgba(196,170,96,.9)'; g.lineWidth = 0.7;
  for (const [at, lean, high] of [[-13, -3, 20], [-10, 1, 27], [-7, -1, 15], [11, 2, 23], [14, 4, 16]]) {
    g.beginPath(); g.moveTo(at, 0); g.quadraticCurveTo(at, -high * 0.6, at + lean, -high); g.stroke();
    g.fillStyle = 'rgba(132,84,48,.95)'; g.beginPath(); g.ellipse(at + lean, -high - 1.6, 0.9, 2.6, lean * 0.05, 0, 7); g.fill();
  }
  g.strokeStyle = '#b5452f'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-1, -13); g.lineTo(-1, 0); g.moveTo(1, -13); g.lineTo(4, -8); g.lineTo(0, -6.5); g.stroke();
  g.fillStyle = '#ece4cc'; g.beginPath(); g.ellipse(0, -17, 7.4, 4.4, -0.35, 0, 7); g.fill();
  g.fillStyle = '#26302e'; g.beginPath(); g.moveTo(-1, -17); g.quadraticCurveTo(-7, -17, -10.5, -10.5); g.quadraticCurveTo(-4, -11.5, 0, -14); g.fill();
  g.strokeStyle = '#ece4cc'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(5, -19.5); g.quadraticCurveTo(9.5, -24, 6, -28.5); g.stroke(); g.lineCap = 'butt';
  g.fillStyle = '#ece4cc'; g.beginPath(); g.ellipse(6.2, -30, 2.3, 1.9, 0, 0, 7); g.fill();
  g.fillStyle = '#b5452f'; g.beginPath(); g.moveTo(7.8, -30.9); g.lineTo(16.5, -28); g.lineTo(7.8, -29); g.fill();
  g.fillStyle = '#26302e'; g.beginPath(); g.arc(6.8, -30.4, 0.45, 0, 7); g.fill();
  g.restore();
}
/** One that flies before a low sun. */
function flying(g: Ctx, x: number, y: number, s: number): void {
  g.save(); g.translate(x, y); g.scale(s, 1);
  g.fillStyle = 'rgba(206,148,72,.8)'; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill();
  g.strokeStyle = '#b5452f'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-6, 1.4); g.lineTo(-15, 3.4); g.moveTo(-6, 0.8); g.lineTo(-15, 2.4); g.stroke();
  for (const [tip, high] of [[-7, -16], [5, 14]]) {
    g.fillStyle = '#ece4cc'; g.beginPath(); g.moveTo(4, 0); g.quadraticCurveTo(tip + 9, high * 0.6, tip, high); g.quadraticCurveTo(tip - 3, high * 0.45, -4, 0); g.fill();
    g.fillStyle = '#26302e'; g.beginPath(); g.moveTo(tip + 3.6, high * 0.78); g.lineTo(tip, high); g.quadraticCurveTo(tip - 3, high * 0.45, -4, 0); g.quadraticCurveTo(tip + 1, high * 0.4, tip + 3.6, high * 0.78); g.fill();
  }
  g.fillStyle = '#ece4cc'; g.beginPath(); g.ellipse(0, 0, 7, 2.3, 0, 0, 7); g.fill(); g.fillRect(5, -0.9, 8, 1.6); g.beginPath(); g.ellipse(13.4, -0.2, 1.8, 1.4, 0, 0, 7); g.fill();
  g.fillStyle = '#b5452f'; g.beginPath(); g.moveTo(14.8, -0.8); g.lineTo(21.5, 0.4); g.lineTo(14.8, 0.7); g.fill();
  g.restore();
}

/** What rooms are lined with. All of it is drawn by code. */
const PAINTS: Record<Lining, Paint> = {
  paint: oil('rgba(74,112,92,.88)', [166, 162, 146]),
  blue: oil('rgba(72,112,138,.88)', [168, 166, 154]),
  rose: oil('rgba(156,104,88,.8)', [172, 162, 142]),
  whitewash: [[3.2, 3.2], (g, r) => { grime(g, r, [170, 166, 152], 18, 34, 0.16); peel(g, r, 16, 'rgba(128,116,98,.9)'); streaks(g, r, 20, 'rgba(84,64,38,.35)'); for (let i = 0; i < 5; i++) crack(g, r, 'rgba(40,34,28,.7)', 40); }],
  plaster: [[3.2, 3.2], (g, r) => { grime(g, r, [142, 130, 108], 20, 34, 0.18); peel(g, r, 22, 'rgba(98,86,72,.9)'); streaks(g, r, 22, 'rgba(60,44,26,.4)'); for (let i = 0; i < 6; i++) crack(g, r, 'rgba(30,24,20,.75)', 46); }],
  tiles: tiled([158, 160, 148], 6, 2.4, 0.06),
  pool: tiled([132, 158, 160], 4, 2.4, 0.035, 'rgba(60,78,80,.7)'),
  stone: [[4, 4], (g, r) => {
    grime(g, r, [132, 122, 108], 16, 24, 0.14);
    for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,60,50' : '190,180,164'},${r() * 0.24})`; g.fillRect((i % 3) * 32, Math.floor(i / 3) * 24, 32, 24); }
    g.fillStyle = 'rgba(40,34,30,.7)'; for (let y = 0; y < 4; y++) g.fillRect(0, y * 24, N, 0.6); for (let x = 0; x < 3; x++) g.fillRect(x * 32, 0, 0.6, N);
    for (let i = 0; i < 26; i++) crack(g, r, 'rgba(226,218,202,.16)', 26);
  }],
  raw: [[3, 3], (g, r) => { grime(g, r, [98, 95, 88], 26, 40, 0.2); g.fillStyle = 'rgba(20,20,18,.4)'; g.fillRect(0, 0, N, 0.6); g.fillRect(0, 48, N, 0.6); streaks(g, r, 26, 'rgba(50,36,22,.45)'); for (let i = 0; i < 6; i++) crack(g, r, 'rgba(16,14,12,.8)', 44); }],
  wood: [[2.4, 2.4], (g, r) => {
    grime(g, r, [98, 66, 40], 18, 16, 0.14);
    for (let x = 0; x < 12; x++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,10,4' : '190,130,80'},${r() * 0.22})`; g.fillRect(x * 8, 0, 8, N); g.fillStyle = 'rgba(18,10,6,.75)'; g.fillRect(x * 8, 0, 0.7, N); }
    streaks(g, r, 30, 'rgba(30,16,8,.3)');
  }],
  lino: [[3, 3], (g, r) => {
    grime(g, r, [104, 74, 52], 20, 30, 0.2);
    for (let i = 0; i < 60; i++) { g.fillStyle = r() < 0.5 ? 'rgba(168,158,138,.5)' : 'rgba(50,40,32,.5)'; speck(g, r() * N, r() * N, 1 + r() * 4, 1 + r() * 3); }
    peel(g, r, 5, 'rgba(92,88,80,.9)');
  }],
  parquet: [[2.4, 2.4], (g, r) => {
    grime(g, r, [112, 82, 52], 16, 20, 0.18);
    // Short boards in a chequer of eight, some of them gone.
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) for (let i = 0; i < 4; i++) {
      const lost = r() < 0.035, up = (x + y) % 2 === 0, [px, py, w, h] = up ? [x * 12 + i * 3, y * 12, 3, 12] : [x * 12, y * 12 + i * 3, 12, 3];
      g.fillStyle = lost ? 'rgba(40,34,28,.9)' : `rgba(${r() < 0.5 ? '24,14,6' : '206,160,104'},${r() * 0.24})`; g.fillRect(px, py, w, h);
      g.fillStyle = 'rgba(20,12,6,.5)'; g.fillRect(px, py, up ? 0.35 : w, up ? h : 0.35);
    }
    for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(120,112,96,.5)'; speck(g, r() * N, r() * N, 1 + r() * 5, 1 + r() * 4); }
  }],
  // Last, so that the others keep their patterns.
  wallpaper: [[1.6, 1.6], (g, r) => {
    grime(g, r, [170, 154, 116], 12, 20, 0.1);
    for (let x = 0; x < 6; x++) { g.fillStyle = 'rgba(126,92,58,.3)'; g.fillRect(x * 16, 0, 7, N); g.fillStyle = 'rgba(110,64,44,.45)'; g.fillRect(x * 16 + 7, 0, 0.7, N); }
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      const cx = x * 16 + 11.5, cy = y * 16 + (x % 2 ? 12 : 4);
      g.fillStyle = 'rgba(64,88,56,.7)'; g.fillRect(cx - 0.4, cy, 0.8, 5);
      g.fillStyle = 'rgba(146,58,44,.75)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(cx + Math.cos(i * 1.257) * 1.6, cy + Math.sin(i * 1.257) * 1.6, 1.2, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(222,190,104,.9)'; g.beginPath(); g.arc(cx, cy, 0.9, 0, 7); g.fill();
    }
    peel(g, r, 5, 'rgba(134,124,106,.92)'); streaks(g, r, 16, 'rgba(70,46,22,.32)');
  }],
  // Only in Flat 38, whose family still comes back for it. It has kept better than the others.
  storks: [[1.8, 1.8], (g, r) => {
    grime(g, r, [84, 124, 122], 9, 20, 0.08);
    for (let x = 0; x < 48; x++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(x * 2, 0, 1, N); }
    standing(g, 23, 45, 1); standing(g, 71, 93, -1); flying(g, 71, 24, -1); flying(g, 24, 72, 1);
    peel(g, r, 1, 'rgba(134,124,106,.8)'); streaks(g, r, 10, 'rgba(60,46,26,.24)');
  }],
};

export interface LiningMaterial { material: THREE.MeshLambertMaterial; metres: [number, number] }

/** Daylight that comes in through the windows is worked out beforehand and kept at the corners as `lit`. Sunbeams and the headlamp stay as they are. */
export function daylit<T extends THREE.MeshLambertMaterial>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit;\nvarying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit;').replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nirradiance *= vLit;');
  };
  material.customProgramCacheKey = () => 'daylit';
  return material;
}

export function linings(): Record<Lining, LiningMaterial> {
  const out = {} as Record<Lining, LiningMaterial>;
  let seed = 300;
  for (const [name, [metres, draw]] of Object.entries(PAINTS) as [Lining, Paint][]) out[name] = { material: daylit(new THREE.MeshLambertMaterial({ map: canvas(N, N, draw, seed++) })), metres };
  return out;
}

/** What is left of a window pane. */
export function shards(): THREE.CanvasTexture {
  return canvas(64, 64, (g, r) => {
    for (let k = 0; k < 4; k++) {
      const x0 = (k % 2) * 32, y0 = Math.floor(k / 2) * 32;
      for (let i = 0; i < 7 - k * 2 + 2; i++) {
        const a = r() * 4, s = Math.floor(a), t = (a - s) * 32, [ex, ey] = [[t, 0], [32, t], [t, 32], [0, t]][s], deep = 5 + r() * 16;
        g.fillStyle = `rgba(${150 + r() * 40},${170 + r() * 30},${164 + r() * 30},1)`;
        g.beginPath(); g.moveTo(x0 + Math.max(0, ex - 7 * r()), y0 + Math.max(0, ey - 7 * r()));
        g.lineTo(x0 + Math.min(32, ex + 9 * r()), y0 + Math.min(32, ey + 9 * r()));
        g.lineTo(x0 + ex + (16 - ex) * (deep / 20), y0 + ey + (16 - ey) * (deep / 20)); g.fill();
      }
    }
  }, 91);
}
