import type { Finish } from '../level/rooms';
import type * as THREE from 'three';
import { canvas, crack, grime, speck, streaks, type Ctx } from './textures';

type Paint = [w: number, h: number, metres: [number, number], (g: Ctx, r: () => number) => void];
const N = 128;

/** Courses of brick, every other one shifted by half a brick. */
function bricks(g: Ctx, r: () => number, base: [number, number, number]): void {
  grime(g, r, [base[0] * 0.42, base[1] * 0.45, base[2] * 0.48], 14, 20, 0.2);
  const W = 9.142857, H = 3.2;
  for (let row = 0; row < N / H; row++) for (let i = -1; i < N / W; i++) {
    const k = 0.62 + r() * 0.5, dark = r() < 0.07 ? 0.35 : 1, x = i * W + (row % 2) * (W / 2);
    g.fillStyle = `rgb(${base.map((c) => Math.round(c * k * dark)).join()})`;
    g.fillRect(x + 0.35, row * H + 0.35, W - 0.7, H - 0.7);
  }
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.28})`; speck(g, r() * N, r() * N, 6 + r() * 26, 3 + r() * 14); }
}

/** Walls, floors and machines inside the plant. All of them are drawn by code; photographs were only looked at. */
const paints: Record<Finish | 'instruments' | 'desk' | 'mimic' | 'lava' | 'bark' | 'ceiling' | 'cabinet' | 'casing', Paint> = {
  gold: [N, N, [3, 3.2], (g, r) => {
    // Narrow strips of gold-coloured metal, scratched and dull after forty years.
    grime(g, r, [150, 112, 52], 14, 10, 0.05);
    for (let i = 0; i < 16; i++) {
      const x = i * 8, n = r() * 0.16;
      g.fillStyle = r() < 0.5 ? `rgba(40,22,6,${n})` : `rgba(255,226,150,${n})`; g.fillRect(x, 0, 8, N);
      g.fillStyle = 'rgba(38,24,8,.8)'; g.fillRect(x, 0, 1, N);
      g.fillStyle = 'rgba(255,230,160,.35)'; g.fillRect(x + 2, 0, 1, N);
      if (r() < 0.07) { g.fillStyle = 'rgba(22,18,14,.95)'; g.fillRect(x, r() * 60, 8, 30 + r() * 40); }
    }
    g.fillStyle = 'rgba(60,50,40,.9)'; g.fillRect(0, N - 9, N, 9);
    streaks(g, r, 20, 'rgba(40,20,8,.4)');
  }],
  paint: [N, N, [3.2, 3.2], (g, r) => {
    // Oil paint up to the shoulder and whitewash above, as in every Soviet corridor.
    grime(g, r, [168, 164, 146], 16, 26, 0.1);
    g.fillStyle = 'rgba(66,104,88,.86)'; g.fillRect(0, 62, N, 66);
    g.fillStyle = 'rgba(30,44,38,.9)'; g.fillRect(0, 61, N, 2);
    for (let i = 0; i < 15; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,116,104,.85)' : 'rgba(84,72,58,.7)'; speck(g, r() * N, r() * N, 4 + r() * 16, 4 + r() * 12); }
    streaks(g, r, 40, 'rgba(70,48,26,.4)');
    for (let i = 0; i < 5; i++) crack(g, r, 'rgba(30,26,22,.8)', 50);
  }],
  bare: [N, N, [3, 3], (g, r) => {
    grime(g, r, [104, 102, 94], 24, 40, 0.18);
    g.fillStyle = 'rgba(20,20,18,.5)'; for (const y of [0, 42, 85]) g.fillRect(0, y, N, 1);
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(18,18,16,.8)'; g.fillRect(8 + (i % 4) * 32, 20 + Math.floor(i / 4) * 42, 3, 3); }
    streaks(g, r, 46, 'rgba(60,40,24,.5)'); streaks(g, r, 14, 'rgba(190,184,160,.35)');
    for (let i = 0; i < 6; i++) crack(g, r, 'rgba(16,14,12,.9)', 60);
  }],
  hall: [N, N, [8, 8], (g, r) => {
    grime(g, r, [122, 122, 112], 18, 40, 0.14);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 2; x++) { g.fillStyle = `rgba(0,0,0,${r() * 0.16})`; g.fillRect(x * 64, y * 16, 64, 16); g.fillStyle = 'rgba(20,18,16,.5)'; g.fillRect(x * 64, y * 16, 64, 1); g.fillRect(x * 64, y * 16, 1, 16); }
    streaks(g, r, 60, 'rgba(44,32,20,.5)');
  }],
  burnt: [N * 2, N * 2, [9, 9], (g, r) => {
    // Concrete after the fire: soot, bare steel, and corners that have broken away.
    const W = N * 2;
    grime(g, r, [88, 82, 75], 26, 90, 0.16);
    g.fillStyle = 'rgba(18,16,14,.55)'; for (const y of [0, 64, 128, 192]) g.fillRect(0, y, W, 1);
    // Soot that climbed the wall in tongues.
    for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * W, w = 3 + r() * 12, h = 24 + r() * 70, s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(12,10,9,.32)'); g.fillStyle = s; g.fillRect(x, y, w, h); }
    // Where the surface has come off, the steel inside shows.
    for (let i = 0; i < 5; i++) {
      const x = r() * (W - 60), y = r() * (W - 50), pts = Array.from({ length: 9 }, (_, k) => [x + 24 + Math.cos(k * 0.698) * (12 + r() * 16), y + 18 + Math.sin(k * 0.698) * (8 + r() * 12)]);
      g.fillStyle = 'rgba(48,43,39,.95)'; g.beginPath(); pts.forEach(([px, py]) => g.lineTo(px, py)); g.fill();
      g.save(); g.clip(); g.fillStyle = 'rgba(116,64,38,.9)'; for (let k = 0; k < 8; k++) g.fillRect(x + k * 7, y - 10, 1.5, 60); for (let k = 0; k < 5; k++) g.fillRect(x - 10, y + k * 9, 80, 1); g.restore();
    }
    streaks(g, r, 60, 'rgba(96,58,36,.3)');
    for (let i = 0; i < 14; i++) crack(g, r, 'rgba(12,11,10,.85)', 70);
  }],
  marble: [N, N, [4, 4], (g, r) => {
    // The control room has a floor of broken marble, laid like crazy paving.
    grime(g, r, [80, 64, 50], 20, 10, 0.1);
    const seeds = Array.from({ length: 46 }, () => [r() * N, r() * N, r()]), W = g.canvas.width, k = W / N, img = g.getImageData(0, 0, W, W);
    for (let py = 0; py < W; py++) for (let px = 0; px < W; px++) {
      const x = px / k, y = py / k;
      let a = 1e9, b = 1e9, tone = 0;
      for (const [sx, sy, t] of seeds) {
        const dx = Math.abs(x - sx), dy = Math.abs(y - sy), d = Math.hypot(Math.min(dx, N - dx), Math.min(dy, N - dy));
        if (d < a) { b = a; a = d; tone = t; } else if (d < b) b = d;
      }
      if (b - a < 1.7) continue;
      const i = (py * W + px) * 4, n = 128 + tone * 44 + (r() - 0.5) * 16;
      img.data[i] = n; img.data[i + 1] = n * 0.95; img.data[i + 2] = n * 0.86;
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(70,44,26,${r() * 0.4})`; const d = 8 + r() * 30; speck(g, r() * N, r() * N, d, d * 0.8); }
  }],
  slab: [N, N, [4, 4], (g, r) => {
    grime(g, r, [84, 82, 76], 28, 60, 0.22);
    g.fillStyle = 'rgba(16,15,14,.7)'; g.fillRect(0, 0, N, 1); g.fillRect(0, 0, 1, N);
    for (let i = 0; i < 130; i++) { const n = 40 + r() * 90; g.fillStyle = `rgba(${n},${n * 0.95},${n * 0.88},.8)`; speck(g, r() * N, r() * N, 1 + r() * 3, 1 + r() * 2); }
    for (let i = 0; i < 8; i++) crack(g, r, 'rgba(14,12,10,.9)', 60);
  }],
  tiles: [N, N, [3.2, 3.2], (g, r) => {
    grime(g, r, [120, 104, 84], 16, 20, 0.14);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 2 ? `rgba(70,46,32,${0.3 + r() * 0.2})` : `rgba(0,0,0,${r() * 0.2})`; g.fillRect(x * 16, y * 16, 16, 16);
      if (r() < 0.1) { g.fillStyle = 'rgba(34,30,26,.9)'; g.fillRect(x * 16, y * 16, 16, 16); }
      g.fillStyle = 'rgba(20,16,12,.7)'; g.fillRect(x * 16, y * 16, 16, 1); g.fillRect(x * 16, y * 16, 1, 16);
    }
  }],
  steel: [N, N, [3, 3], (g, r) => {
    grime(g, r, [86, 84, 80], 24, 30, 0.2);
    // Tread plate: short raised strokes, each across the next.
    g.lineWidth = 1.3;
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) { const k = (x + y) % 2 ? 1 : -1, c = N / 21, px = (x + 0.5) * c, py = (y + 0.5) * c, l = c * 0.3; g.strokeStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.moveTo(px - l, py - l * k + 1); g.lineTo(px + l, py + l * k + 1); g.stroke(); g.strokeStyle = 'rgba(206,202,188,.2)'; g.beginPath(); g.moveTo(px - l, py - l * k); g.lineTo(px + l, py + l * k); g.stroke(); }
    g.fillStyle = 'rgba(14,12,10,.8)'; g.fillRect(0, 0, N, 2); g.fillRect(0, 0, 2, N);
    for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(116,62,30,${r() * 0.6})`; speck(g, r() * N, r() * N, 3 + r() * 16, 2 + r() * 8); }
  }],
  sewer: [N, N, [3.4, 3.4], (g, r) => {
    // Old brick that has stood in water: black slime up to the tide line, and white salt above it.
    bricks(g, r, [104, 74, 56]);
    const line = N * 0.62;
    for (let i = 0; i < 90; i++) { const x = r() * N, w = 2 + r() * 9, y = line - r() * 9, s = g.createLinearGradient(0, y, 0, N); s.addColorStop(0, 'rgba(20,30,16,0)'); s.addColorStop(0.25, 'rgba(22,32,18,.34)'); s.addColorStop(1, 'rgba(8,12,8,.5)'); g.fillStyle = s; g.fillRect(x, y, w, N - y); }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(196,190,168,${r() * 0.22})`; speck(g, r() * N, line - 4 - r() * 22, 3 + r() * 14, 1 + r() * 4); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(74,104,40,${r() * 0.4})`; speck(g, r() * N, line - 3 + r() * 30, 2 + r() * 8, 1 + r() * 4); }
    streaks(g, r, 36, 'rgba(24,26,16,.5)');
  }],
  brick: [N, N, [3.4, 3.4], (g, r) => {
    bricks(g, r, [108, 80, 62]);
    streaks(g, r, 40, 'rgba(26,24,18,.45)'); streaks(g, r, 12, 'rgba(196,190,170,.28)');
    for (let i = 0; i < 5; i++) crack(g, r, 'rgba(14,12,10,.85)', 60);
  }],
  silt: [N, N, [4, 4], (g, r) => {
    // Mud, gravel and whatever forty years of rain have washed in.
    grime(g, r, [62, 58, 44], 30, 70, 0.3);
    for (let i = 0; i < 160; i++) { const n = 34 + r() * 74; g.fillStyle = `rgba(${n},${n * 0.94},${n * 0.78},.7)`; speck(g, r() * N, r() * N, 1 + r() * 4, 1 + r() * 3); }
    for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(20,24,14,${0.2 + r() * 0.4})`; speck(g, r() * N, r() * N, 6 + r() * 20, 3 + r() * 9); }
  }],
  ceiling: [N, N, [4, 4], (g, r) => {
    grime(g, r, [94, 92, 86], 16, 30, 0.2);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = r() < 0.12 ? 'rgba(10,10,10,.95)' : `rgba(0,0,0,${r() * 0.2})`; g.fillRect(x * 32, y * 32, 32, 32); g.fillStyle = 'rgba(24,22,20,.7)'; g.fillRect(x * 32, y * 32, 32, 1); g.fillRect(x * 32, y * 32, 1, 32); }
  }],
  instruments: [N, N * 2, [2.25, 3.8], (g, r) => {
    // One bay of the panel wall: wiring plans behind glass on top, yellow labels, and holes where dials were taken out.
    const H = N * 2;
    grime(g, r, [104, 110, 102], 14, 30, 0.12);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) {
      const px = 22 + x * 29, py = 10 + y * 22;
      g.fillStyle = `rgb(${34 + r() * 16},${50 + r() * 18},${54 + r() * 22})`; g.fillRect(px, py, 27, 20);
      g.fillStyle = 'rgba(190,200,120,.5)'; for (let i = 0; i < 4; i++) { g.fillRect(px + 3 + r() * 10, py + 3 + i * 4, 6 + r() * 9, 1); g.fillRect(px + 4 + r() * 18, py + 3, 1, 5 + r() * 9); }
    }
    for (const [x0, w] of [[8, 4], [72, 4]]) for (let y = 0; y < 4; y++) for (let x = 0; x < w; x++) { if (r() < 0.14) continue; g.fillStyle = r() < 0.5 ? '#b09a48' : '#a8a48e'; g.fillRect(x0 + x * 12, 108 + y * 7, 10, 5); }
    for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) {
      const px = 10 + x * 29, py = 146 + y * 26, gone = r() < 0.4;
      g.fillStyle = '#7a7a6c'; g.fillRect(px - 1, py - 1, 20, 21);
      g.fillStyle = gone ? '#050606' : '#b8b49c'; g.fillRect(px, py, 18, 19);
      if (!gone) { g.fillStyle = '#181614'; g.fillRect(px + 3, py + 10, 12, 1); g.save(); g.translate(px + 9, py + 15); g.rotate((r() - 0.5) * 2); g.fillRect(0, -11, 1, 11); g.restore(); }
    }
    for (let i = 0; i < 22; i++) { g.fillStyle = r() < 0.3 ? '#8a2a1c' : '#23211e'; g.fillRect(8 + (i % 11) * 10, 228 + Math.floor(i / 11) * 10, 4, 4); }
    g.fillStyle = 'rgba(20,20,18,.8)'; g.fillRect(0, 0, 2, H); g.fillRect(0, 101, N, 1); g.fillRect(0, 140, N, 1); g.fillRect(0, 224, N, 1);
    streaks(g, r, 34, 'rgba(120,62,30,.5)');
  }],
  desk: [N, N / 2, [2.05, 1.1], (g, r) => {
    grime(g, r, [82, 94, 104], 14, 16, 0.16);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 14; x++) {
      const n = r(); if (n < 0.25) continue;
      g.fillStyle = n < 0.4 ? '#a03a28' : n < 0.55 ? '#c0a850' : n < 0.8 ? '#1a1a1a' : '#c8c4b0'; g.fillRect(6 + x * 8.6, 6 + y * 11, 4, 5);
    }
    streaks(g, r, 10, 'rgba(110,60,30,.5)');
  }],
  mimic: [N, N, [4, 4], (g, r) => {
    // The round picture of the reactor from above, with a square for each channel.
    grime(g, r, [96, 88, 70], 12, 10, 0.1);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      if (Math.hypot(x - 15.5, y - 15.5) > 15.4) continue;
      const n = r(); g.fillStyle = n < 0.1 ? '#0c0c0a' : (x * 3 + y) % 8 === 0 ? '#b03c28' : (x + y * 3) % 7 === 0 ? '#c8b050' : (x + y) % 5 === 0 ? '#3e7a88' : '#7f9a6c';
      g.fillRect(x * 4, y * 4, 3, 3);
    }
  }],
  casing: [N, N, [2, 2], (g, r) => {
    grime(g, r, [104, 110, 102], 10, 20, 0.1);
    g.fillStyle = 'rgba(20,20,18,.6)'; g.fillRect(0, 0, 1, N);
    streaks(g, r, 22, 'rgba(116,62,32,.45)');
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(112,60,32,.5)'; speck(g, r() * N, r() * N, 2 + r() * 9, 1 + r() * 4); }
  }],
  cabinet: [N / 2, N, [1.1, 2.2], (g, r) => {
    grime(g, r, [118, 124, 116], 14, 12, 0.14);
    g.fillStyle = '#14181a'; g.fillRect(8, 8, 48, 46);
    for (const y of [20, 42]) { g.fillStyle = '#7c6a4c'; g.beginPath(); g.arc(32, y, 9, 0, 7); g.fill(); g.fillStyle = '#14181a'; g.beginPath(); g.arc(32, y, 3, 0, 7); g.fill(); }
    for (let i = 0; i < 24; i++) { g.fillStyle = ['#a03a28', '#c0a850', '#2a2a26', '#cac6b2'][Math.floor(r() * 4)]; g.fillRect(9 + (i % 8) * 6, 62 + Math.floor(i / 8) * 7, 4, 4); }
    g.fillStyle = 'rgba(0,0,0,.5)'; for (let y = 90; y < 120; y += 4) g.fillRect(10, y, 44, 1);
    g.fillRect(0, 0, 1, N);
    streaks(g, r, 10, 'rgba(110,60,30,.5)');
  }],
  lava: [N, N, [1.6, 1.6], (g, r) => {
    // Glassy and nearly black, with brown and grey skins that slid over each other.
    grime(g, r, [54, 44, 36], 26, 50, 0.4);
    for (let i = 0; i < 26; i++) {
      const y = r() * N; g.strokeStyle = `rgba(${r() < 0.5 ? '16,12,10' : '128,104,82'},${0.25 + r() * 0.4})`; g.lineWidth = 1 + r() * 3;
      g.beginPath(); for (let x = 0; x <= N; x += 8) g.lineTo(x, y + Math.sin((x / N) * 6.283 * (1 + (i % 3)) + i) * 5); g.stroke();
    }
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(210,196,170,.4)'; speck(g, r() * N, r() * N, 1 + r() * 3, 1); }
  }],
  bark: [N, N, [1.5, 1.5], (g, r) => {
    // The people who found the Foot compared its skin with the bark of a tree.
    grime(g, r, [54, 48, 44], 22, 40, 0.3);
    for (let i = 0; i < 46; i++) {
      let x = r() * N, y = 0; g.strokeStyle = `rgba(${r() < 0.65 ? '14,10,9' : '112,98,84'},${0.35 + r() * 0.5})`; g.lineWidth = 1 + r() * 2.4;
      g.beginPath(); g.moveTo(x, y);
      while (y < N) { y += 7; x += (r() - 0.5) * 7; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 20; i++) { g.fillStyle = 'rgba(10,8,7,.8)'; speck(g, r() * N, r() * N, 5 + r() * 12, 1.5); }
  }],
  // New ones go to the end, because the place in this list decides how each one looks.
  white: [N, N, [3, 3], (g, r) => {
    // Enamelled panels, kept clean for a secret, and only a little yellow after forty years.
    grime(g, r, [178, 184, 180], 9, 10, 0.05);
    g.fillStyle = 'rgba(40,46,46,.55)'; for (const n of [0, 64]) { g.fillRect(n, 0, 1, N); g.fillRect(0, n, N, 1); }
    for (const x of [5, 59, 69, 123]) for (const y of [5, 59, 69, 123]) { g.fillStyle = 'rgba(50,54,54,.8)'; g.fillRect(x - 1, y - 1, 2, 2); }
    streaks(g, r, 14, 'rgba(120,96,50,.28)');
  }],
  gravel: [N, N, [3, 3], (g, r) => {
    grime(g, r, [70, 66, 60], 26, 40, 0.24);
    for (let i = 0; i < 620; i++) { const n = 34 + r() * 92; g.fillStyle = `rgba(${n},${n * 0.94},${n * 0.86},.85)`; speck(g, r() * N, r() * N, 2 + r() * 4, 2 + r() * 3); }
    for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(92,50,24,${r() * 0.35})`; speck(g, r() * N, r() * N, 6 + r() * 20, 4 + r() * 10); }
  }],
  coach: [N, N, [2, 2.4], (g, r) => {
    // Brown veneer up to the window, and cream above it, with a strip of metal between.
    grime(g, r, [158, 148, 118], 12, 14, 0.08);
    g.fillStyle = 'rgba(96,58,32,.95)'; g.fillRect(0, 78, N, 50);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,20,10' : '150,98,58'},.3)`; g.fillRect(0, 78 + r() * 50, N, 1); }
    g.fillStyle = 'rgba(170,170,160,.9)'; g.fillRect(0, 76, N, 2);
    g.fillStyle = 'rgba(24,16,10,.7)'; g.fillRect(0, 0, 1, N); g.fillRect(0, 124, N, 4);
    streaks(g, r, 12, 'rgba(60,40,20,.3)');
  }],
  carpet: [N, N, [2, 2], (g, r) => {
    grime(g, r, [92, 34, 30], 16, 20, 0.16);
    g.fillStyle = 'rgba(196,164,84,.5)'; for (const x of [12, 114]) g.fillRect(x, 0, 2, N);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(20,8,8,${r() * 0.3})`; g.fillRect(r() * N, r() * N, 2, 1); }
  }],
};
export type InsideSurface = keyof typeof paints;

const made = new Map<InsideSurface, THREE.CanvasTexture>();
export function insideTexture(kind: InsideSurface): { map: THREE.CanvasTexture; metres: [number, number] } {
  const [w, h, metres, draw] = paints[kind];
  let map = made.get(kind);
  if (!map) made.set(kind, (map = canvas(w, h, draw, 40 + Object.keys(paints).indexOf(kind))));
  return { map, metres };
}
