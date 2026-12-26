/** Everything that stands about in the buildings of Pripyat, put together from simple shapes. */
import * as THREE from 'three';
import type { Furniture, FurnitureKind, RealKind } from '../level/houses';
import { daylit } from './linings';
import { box, rod, v } from './scenery';
import { canvas, foliage, grimeTexture, signTexture, streaks, type Ctx, type RGB } from './textures';

/** What is put together here, and not loaded as a real 3D model. */
export type Made = Omit<Furniture, 'kind'> & { kind: Exclude<FurnitureKind, RealKind> };

const cloth = (rgb: RGB, seed: number) => daylit(new THREE.MeshLambertMaterial({ map: grimeTexture(rgb, seed) }));
const picture = (map: THREE.Texture, cut = false) => daylit(new THREE.MeshLambertMaterial(cut ? { map, alphaTest: 0.5, side: THREE.DoubleSide } : { map }));

/** A painted wall: workers, the sun and the atom, in the flat shapes of the time. No real person is shown. */
function mural(g: Ctx, r: () => number, which: number): void {
  const [sky, sun, land] = [['#b9793c', '#e0b45a', '#5a3a2c'], ['#6f8f94', '#d9b36a', '#3f5a4e'], ['#a4523a', '#e8c477', '#34302e'], ['#5f86a0', '#f0d68a', '#6a7a48']][which % 4];
  g.fillStyle = sky; g.fillRect(0, 0, 128, 48);
  g.fillStyle = sun; for (let i = 0; i < 22; i += 2) { const a = Math.PI + (i / 22) * Math.PI; g.beginPath(); g.moveTo(64, 40); g.lineTo(64 + Math.cos(a) * 120, 40 + Math.sin(a) * 120); g.lineTo(64 + Math.cos(a + 0.14) * 120, 40 + Math.sin(a + 0.14) * 120); g.globalAlpha = 0.3; g.fill(); }
  g.globalAlpha = 1; g.beginPath(); g.arc(64, 40, 12, 0, 7); g.fill();
  g.fillStyle = land; g.fillRect(0, 38, 128, 10);
  g.strokeStyle = '#efe6cf'; g.lineWidth = 0.9;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(64, 18, 15, 5.4, (i * Math.PI) / 3, 0, 7); g.stroke(); }
  g.fillStyle = '#c23f2c'; g.beginPath(); g.arc(64, 18, 2.4, 0, 7); g.fill();
  for (let i = 0; i < 8; i++) {
    const x = [8, 19, 31, 43, 85, 97, 109, 120][i], h = 25 + r() * 7, coat = ['#7c2f26', '#2f4c5c', '#c9b48a', '#4b5a3a', '#8a5a2c'][Math.floor(r() * 5)];
    g.fillStyle = coat; g.beginPath(); g.moveTo(x - 5, 46); g.lineTo(x - 3.6, 46 - h * 0.68); g.lineTo(x + 3.6, 46 - h * 0.68); g.lineTo(x + 5, 46); g.fill();
    g.save(); g.translate(x, 46 - h * 0.62); g.rotate(i < 4 ? 0.7 : -0.7); g.fillRect(-1.1, -10, 2.2, 11); g.restore();
    g.fillStyle = '#d6a47c'; g.beginPath(); g.ellipse(x, 46 - h * 0.8, 2.5, 3.2, 0, 0, 7); g.fill();
    g.fillStyle = i % 3 ? '#3a2a20' : '#e6e0d0'; g.fillRect(x - 2.8, 46 - h * 0.93, 5.6, 1.9);
  }
  // Pieces of plaster have fallen off.
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${130 + r() * 40},${122 + r() * 36},${104 + r() * 30},.9)`; g.beginPath(); g.ellipse(r() * 128, r() * 48, 1 + r() * 4, 1 + r() * 3, r() * 3, 0, 7); g.fill(); }
  streaks(g, r, 20, 'rgba(40,24,12,.35)');
}
/** A portrait for the parade: a stern face of nobody in particular. */
function portrait(g: Ctx, r: () => number): void {
  for (let i = 0; i < 4; i++) {
    const x = i * 24;
    g.fillStyle = ['#8c2f24', '#5c6a5c', '#7a5a34', '#46545c'][i]; g.fillRect(x, 0, 24, 32);
    g.fillStyle = '#26282c'; g.beginPath(); g.ellipse(x + 12, 33, 11, 11, 0, 0, 7); g.fill();
    g.fillStyle = '#e4dccb'; g.fillRect(x + 10.4, 21, 3.2, 5); g.fillStyle = '#8c2018'; g.fillRect(x + 11.4, 22, 1.2, 6);
    g.fillStyle = '#c69a78'; g.beginPath(); g.ellipse(x + 12, 13.5, 5.4 + r(), 7.4, 0, 0, 7); g.fill();
    g.fillStyle = '#4a4038'; g.beginPath(); g.ellipse(x + 12, 8, 5.8, 3 + r() * 2, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#2c2420'; g.fillRect(x + 8.6, 12, 2.4, 0.9); g.fillRect(x + 13, 12, 2.4, 0.9); g.fillRect(x + 10, 17.6, 4, 0.7);
    g.strokeStyle = '#a8842c'; g.lineWidth = 1.6; g.strokeRect(x + 0.8, 0.8, 22.4, 30.4);
  }
  streaks(g, r, 14, 'rgba(30,20,10,.4)');
}
const chalk = (g: Ctx, r: () => number) => {
  g.fillStyle = '#26382e'; g.fillRect(0, 0, 96, 40);
  g.fillStyle = 'rgba(220,226,214,.08)'; for (let i = 0; i < 9; i++) g.fillRect(r() * 80, r() * 34, 10 + r() * 24, 3);
  g.fillStyle = 'rgba(230,232,220,.8)'; g.font = 'italic 7px Georgia, serif';
  g.fillText('26 квітня', 6, 11); g.fillText('Класна робота', 6, 21); g.fillText('E = mc²', 60, 14); g.fillText('2 + 2 =', 60, 30);
  g.fillStyle = '#6a4a2c'; g.fillRect(0, 38, 96, 2);
};
/** The coloured glass of the river café: fish, waves and a sun in thick pieces. */
const stained = (g: Ctx, r: () => number) => {
  g.fillStyle = '#1c1a18'; g.fillRect(0, 0, 96, 96);
  const tone = (x: number, y: number) => {
    const d = Math.hypot(x - 70, y - 22), wave = y > 54 + Math.sin(x * 0.12) * 7;
    const fish = (Math.abs(x - 30) / 20) ** 2 + (Math.abs(y - 70) / 8) ** 2 < 1;
    return d < 13 ? [246, 178, 52] : d < 26 && Math.floor(Math.atan2(y - 22, x - 70) * 4) % 2 ? [226, 92, 40] : fish ? [230, 120, 58] : wave ? [34, 104 + r() * 60, 150 + r() * 50] : [196 + r() * 40, 160 + r() * 40, 84 + r() * 40];
  };
  for (let y = 0; y < 96; y += 6) for (let x = 0; x < 96; x += 6) {
    if (r() < 0.05) continue;
    g.fillStyle = `rgb(${tone(x + 3, y + 3)})`; const k = r() * 1.6;
    g.beginPath(); g.moveTo(x + 0.6 + k, y + 0.6); g.lineTo(x + 5.6, y + 0.7 + k * 0.5); g.lineTo(x + 5.5 - k * 0.6, y + 5.5); g.lineTo(x + 0.6, y + 5.4); g.fill();
  }
};
const clockFace = (g: Ctx) => {
  g.fillStyle = '#d8d2c0'; g.beginPath(); g.arc(24, 24, 23, 0, 7); g.fill();
  g.strokeStyle = '#1c1a18'; g.lineWidth = 1.6; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.beginPath(); g.moveTo(24 + Math.cos(a) * 18, 24 + Math.sin(a) * 18); g.lineTo(24 + Math.cos(a) * 21.5, 24 + Math.sin(a) * 21.5); g.stroke(); }
  // It stopped at 1:23, like all of them.
  for (const [a, l] of [[(1.4 / 12) * 6.283, 11], [(23 / 60) * 6.283, 17]]) { g.lineWidth = l < 12 ? 2.6 : 1.6; g.beginPath(); g.moveTo(24, 24); g.lineTo(24 + Math.sin(a) * l, 24 - Math.cos(a) * l); g.stroke(); }
};

export function workshop() {
  const M = {
    steel: cloth([104, 108, 108], 201), rust: cloth([112, 68, 44], 202), dark: cloth([36, 36, 38], 203), wood: cloth([112, 76, 46], 204), pale: cloth([172, 166, 150], 205), white: cloth([186, 184, 172], 206),
    cloth: cloth([120, 116, 98], 207), red: cloth([136, 38, 30], 208), blue: cloth([70, 100, 122], 209), green: cloth([78, 100, 72], 210), yellow: cloth([186, 146, 56], 211), rubber: cloth([54, 54, 46], 212), paper: cloth([190, 182, 156], 213), bark: cloth([120, 116, 106], 214),
    rubble: cloth([118, 112, 102], 215), khaki: cloth([96, 90, 64], 216),
    glass: daylit(new THREE.MeshLambertMaterial({ color: 0x6f8482 })),
    leaves: picture(foliage('leaves', [156, 124, 48], 217), true),
  };
  const lazy = <T extends THREE.Material>(make: (i: number) => T) => { const made = new Map<number, T>(); return (i: number): T => { let m = made.get(i); if (!m) made.set(i, (m = make(i))); return m; }; };
  const murals = lazy((i) => picture(canvas(128, 48, (g, r) => mural(g, r, i), 230 + i))), faces = lazy(() => picture(canvas(96, 32, portrait, 240))), boards = lazy(() => picture(canvas(96, 40, chalk, 241)));
  const windows = lazy(() => { const map = canvas(96, 96, stained, 242), m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.32 }); return daylit(m); });
  const clocks = lazy(() => picture(canvas(48, 48, clockFace, 243), true));
  const words = new Map<string, THREE.Material>();
  const text = (line: string, ink: string, paper: string | null, bright: number): THREE.Material => {
    const key = `${line}/${ink}`;
    let m = words.get(key);
    // Exit signs are painted with something that still glows a little.
    if (!m) words.set(key, (m = new THREE.MeshBasicMaterial({ map: signTexture([line], ink, paper, 128, 32), color: new THREE.Color(bright, bright, bright) })));
    return m;
  };
  const plate = (g: THREE.Object3D, m: THREE.Material, w: number, h: number, at: [number, number, number], turn = 0, uv?: [number, number, number, number]) => {
    const p = new THREE.PlaneGeometry(w, h);
    if (uv) { const a = p.getAttribute('uv'); for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * (uv[2] - uv[0]), uv[1] + a.getY(i) * (uv[3] - uv[1])); }
    const mesh = new THREE.Mesh(p, m); mesh.position.set(...at); mesh.rotation.y = turn; g.add(mesh); return mesh;
  };
  const legs = (g: THREE.Group, m: THREE.Material, w: number, d: number, h: number, t = 0.05) => { for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) box(g, m, [t, h, t], [x, h / 2, z]); };
  const odd = (n: number) => Math.abs(Math.sin(n * 127.1) * 43758.5) % 1;

  const make: Record<Made['kind'], (g: THREE.Group, f: Furniture, n: number) => void> = {
    bed(g, _, n) { legs(g, M.steel, 0.85, 1.85, 0.42); box(g, M.rust, [0.9, 0.05, 1.95], [0, 0.42, 0]); if (n % 3) box(g, M.cloth, [0.84, 0.14, 1.8], [0, 0.52, 0], [0, 0.03, 0.02]); for (const z of [-0.95, 0.95]) { for (const x of [-0.42, 0, 0.42]) box(g, M.steel, [0.04, 0.5, 0.04], [x, 0.68, z]); box(g, M.steel, [0.92, 0.05, 0.05], [0, 0.94, z]); } },
    cot(g) { legs(g, M.steel, 0.62, 1.1, 0.95, 0.04); box(g, M.white, [0.62, 0.08, 1.1], [0, 0.5, 0]); for (const x of [-0.31, 0.31]) { box(g, M.steel, [0.03, 0.03, 1.1], [x, 0.93, 0]); for (let i = 0; i < 6; i++) box(g, M.steel, [0.02, 0.42, 0.02], [x, 0.72, -0.45 + i * 0.18]); } },
    desk(g, _, n) { box(g, M.wood, [1.25, 0.05, 0.55], [0, 0.74, 0], [0, 0, n % 5 ? 0 : 0.06]); legs(g, M.steel, 1.1, 0.45, 0.72, 0.04); for (const x of [-0.3, 0.32]) { box(g, M.wood, [0.38, 0.03, 0.36], [x, 0.44, 0.62]); box(g, M.wood, [0.38, 0.2, 0.03], [x, 0.76, 0.8], [0.12, 0, 0]); box(g, M.steel, [0.32, 0.42, 0.03], [x, 0.22, 0.64]); } if (n % 2) box(g, M.paper, [0.24, 0.02, 0.32], [-0.2, 0.78, 0], [0, n, 0]); },
    chair(g, _, n) { const c = new THREE.Group(); legs(c, M.steel, 0.36, 0.36, 0.44, 0.035); box(c, n % 2 ? M.wood : M.red, [0.42, 0.05, 0.42], [0, 0.46, 0]); box(c, n % 2 ? M.wood : M.red, [0.42, 0.24, 0.04], [0, 0.82, -0.2]); for (const x of [-0.18, 0.18]) box(c, M.steel, [0.035, 0.5, 0.035], [x, 0.68, -0.2]); if (n % 4 === 0) { c.rotation.x = -Math.PI / 2; c.position.set(0, 0.22, 0); } g.add(c); },
    seats(g, f, n) { const long = 4 * (f.size ?? 1), k = Math.round(long / 0.56); for (let i = 0; i < k; i++) { const x = (i + 0.5) * (long / k) - long / 2, up = odd(n * 7 + i) < 0.75; box(g, M.red, [long / k - 0.07, 0.52, 0.07], [x, 0.68, -0.18], [-0.14, 0, 0]); box(g, M.red, [long / k - 0.07, up ? 0.4 : 0.07, up ? 0.08 : 0.42], [x, up ? 0.5 : 0.42, up ? -0.05 : 0.08]); if (i) box(g, M.wood, [0.05, 0.55, 0.36], [x - long / k / 2, 0.3, -0.02]); } },
    counter(g, f) { const w = 3 * (f.size ?? 1); box(g, M.wood, [w, 1, 0.7], [0, 0.5, 0]); box(g, M.pale, [w + 0.12, 0.07, 0.84], [0, 1.03, 0]); for (let i = 1; i < w; i++) box(g, M.dark, [0.03, 0.9, 0.02], [i - w / 2, 0.5, 0.355]); },
    shelf(g, f, n) { const w = 2.4 * (f.size ?? 1); for (let i = 0; i < 4; i++) box(g, M.steel, [w, 0.04, 0.55], [0, 0.18 + i * 0.55, 0], [0, 0, i === n % 5 ? 0.08 : 0]); for (const x of [-w / 2, 0, w / 2]) box(g, M.rust, [0.05, 2, 0.5], [x, 1, 0]); for (let i = 0; i < 9; i++) { const k = odd(n * 3 + i); if (k < 0.35) continue; box(g, k < 0.55 ? M.paper : k < 0.75 ? M.red : k < 0.9 ? M.glass : M.blue, [0.16 + k * 0.2, 0.16 + odd(i + n) * 0.2, 0.2], [(k - 0.5) * (w - 0.5) * (i % 2 ? 1 : -0.8), 0.32 + (i % 3) * 0.55, 0]); } },
    trolley(g) { const c = new THREE.Group(); box(c, M.steel, [0.5, 0.03, 0.8], [0, 0.45, 0]); for (const x of [-0.26, 0.26]) { box(c, M.steel, [0.025, 0.03, 0.9], [x, 0.98, 0]); for (let i = 0; i < 6; i++) box(c, M.steel, [0.02, 0.5, 0.02], [x, 0.72, -0.38 + i * 0.155]); } for (const z of [-0.4, 0.4]) { box(c, M.steel, [0.5, 0.03, 0.03], [0, 0.95, z]); for (let i = 0; i < 4; i++) box(c, M.steel, [0.02, 0.5, 0.02], [-0.2 + i * 0.13, 0.7, z]); } for (const x of [-0.2, 0.2]) for (const z of [-0.34, 0.34]) { rod(c, M.steel, v(x, 0.45, z * 0.7), v(x, 0.1, z), 0.02); box(c, M.dark, [0.04, 0.12, 0.12], [x, 0.06, z]); } box(c, M.red, [0.5, 0.05, 0.05], [0, 1.02, 0.5]); g.add(c); },
    piano(g) { const s = new THREE.Shape(); s.moveTo(-0.72, 0.9); s.lineTo(0.72, 0.9); s.lineTo(0.72, 0.1); s.quadraticCurveTo(0.62, -0.95, 0.02, -0.9); s.quadraticCurveTo(-0.7, -0.9, -0.72, 0.1); const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false }), M.dark); body.rotation.x = Math.PI / 2; body.position.y = 1.02; body.castShadow = true; g.add(body); const lid = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), M.dark); lid.rotation.set(Math.PI / 2, 0.75, 0, 'ZYX'); lid.position.set(-0.2, 1.55, 0); lid.castShadow = true; g.add(lid); box(g, M.white, [1.24, 0.03, 0.17], [0, 0.93, 1.0]); for (let i = 0; i < 10; i++) if (i !== 4) box(g, M.dark, [0.04, 0.03, 0.1], [-0.54 + i * 0.12, 0.955, 0.96]); box(g, M.dark, [1.44, 0.1, 0.26], [0, 0.86, 1.0]); for (const [x, z] of [[-0.6, 0.7], [0.6, 0.7], [-0.2, -0.7]]) box(g, M.dark, [0.11, 0.7, 0.11], [x, 0.35, z]); },
    rubble(g, f, n) { const s = f.size ?? 1; for (let i = 0; i < 15; i++) { const a = i * 2.4 + n, r = s * 0.95 * Math.sqrt(odd(n + i)), k = odd(n * 5 + i); box(g, k < 0.2 ? M.pale : M.rubble, [0.25 + k * 0.6 * s, 0.16 + k * 0.2, 0.25 + odd(i * 3) * 0.5 * s], [Math.cos(a) * r, 0.05 + (1 - r / (s * 0.95)) * 0.6 * s, Math.sin(a) * r], [k - 0.5, a, k * 1.2 - 0.6]); } rod(g, M.rust, v(-0.4 * s, 0.1, 0), v(0.5 * s, 0.9 * s, 0.3), 0.015); },
    column(g, f) { const w = 0.46 * (f.size ?? 1); box(g, M.pale, [w, f.up ?? 3.8, w], [0, (f.up ?? 3.8) / 2, 0]); },
    tree(g, f) { const s = (f.size ?? 1) * 5.2; rod(g, M.bark, v(0, -0.1, 0), v(0.15, s * 0.92, 0.1), 0.07, 0.02, 5); for (let i = 0; i < 3; i++) plate(g, M.leaves, s * 0.42, s * 0.62, [0.1, s * 0.63, 0], (i * Math.PI) / 3); for (let i = 0; i < 9; i++) box(g, M.rubble, [0.2, 0.08, 0.16], [Math.cos(i * 2.2) * 0.3, 0.03, Math.sin(i * 2.2) * 0.3], [0, i, 0.2]); },
    masks(g, f, n) { const s = f.size ?? 1; for (let i = 0; i < 26 * s; i++) { const a = i * 2.4 + n, r = 1.8 * s * Math.sqrt(odd(n + i * 1.7)), c = new THREE.Group(); c.position.set(Math.cos(a) * r, 0.07, Math.sin(a) * r); c.rotation.set(odd(i) * 1.2 - 0.4, a * 3, odd(i + 9) - 0.5); const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 5), i % 4 ? M.rubber : M.khaki); head.scale.set(0.9, 0.7, 1.1); c.add(head); for (const x of [-0.045, 0.045]) { const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 7), M.glass); eye.position.set(x, 0.08, 0.04); c.add(eye); } if (i % 2) rod(c, M.rubber, v(0, 0.02, 0.1), v(0.1, -0.02, 0.4), 0.025, 0.02, 5); g.add(c); } },
    board(g) { plate(g, boards(0), 3, 1.25, [0, 0.62, 0.05]); box(g, M.wood, [3.1, 0.06, 0.1], [0, -0.02, 0.04]); },
    screen(g) { box(g, M.white, [9, 4.4, 0.05], [0, 2.4, 0]); box(g, M.dark, [9.4, 0.2, 0.12], [0, 0.12, 0]); box(g, M.dark, [9.4, 0.2, 0.12], [0, 4.7, 0]); for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), M.cloth); t.position.set(3 - i * 5, 1.4, 0.12); t.rotation.set(0.25, 0, 0.3); g.add(t); } },
    portraits(g, f, n) { for (let i = 0; i < 3; i++) { const k = (n + i) % 4, c = new THREE.Group(); plate(c, faces(0), 1.05, 1.4, [0, 0.7, 0.03], 0, [k / 4, 0, (k + 1) / 4, 1]); box(c, M.wood, [1.1, 1.44, 0.04], [0, 0.7, 0]); c.position.set((i - 1) * 1.25, 0.03, 0.42 + i * 0.05); c.rotation.set(-0.24, (odd(n + i) - 0.5) * 0.3, 0); g.add(c); } void f; },
    curtain(g) { for (let i = 0; i < 6; i++) box(g, M.red, [0.42, 6.4, 0.16], [(i - 2.5) * 0.4, 3.4, (i % 2) * 0.13], [0, 0.25 * (i % 2 ? 1 : -1), 0.01 * (i - 3)]); },
    mural(g, f) { const s = (f.size ?? 0) === 2 ? 1.7 : 1; plate(g, murals(f.size ?? 0), 8 * s, 2.9 * (s > 1 ? 1.25 : 1), [0, 1.45 * (s > 1 ? 1.25 : 1), 0.16]); },
    glasswork(g, f) { const n = f.size ?? 0; plate(g, windows(0), 2.6, 3.4, [0, 1.7, 0.02], 0, [(n % 3) / 3, 0, (n % 3 + 1) / 3, 1]); for (const x of [-1.3, 0, 1.3]) box(g, M.dark, [0.06, 3.4, 0.08], [x, 1.7, 0]); },
    hoop(g) { box(g, M.white, [1.7, 1.1, 0.05], [0, 3.35, 0.7]); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 5, 14), M.red); ring.rotation.x = Math.PI / 2; ring.position.set(0, 3.05, 1); g.add(ring); for (const x of [-0.5, 0.5]) rod(g, M.steel, v(x, 3.2, 0.1), v(x, 3.5, 0.7), 0.03); },
    towers(g) { for (const [x, high] of [[-1.9, 3], [1.9, 1.1]]) { box(g, M.pale, [1.2, 0.18, 3], [x, high, -0.4]); for (const z of [-1.4, 0.2]) box(g, M.pale, [0.3, high, 0.3], [x, high / 2, z]); for (const s of [-0.58, 0.58]) { rod(g, M.steel, v(x + s, high + 0.95, -1.8), v(x + s, high + 0.95, 0.6), 0.025); for (const z of [-1.8, -0.6, 0.6]) rod(g, M.steel, v(x + s, high, z), v(x + s, high + 0.95, z), 0.02); } for (const s of [-0.3, 0.3]) rod(g, M.steel, v(x + s, 0, -2), v(x + s, high + 0.9, -1.85), 0.025); for (let y = 0.3; y < high; y += 0.35) rod(g, M.steel, v(x - 0.3, y, -1.98), v(x + 0.3, y, -1.98), 0.02); } },
    lanes(g, f) { if ((f.size ?? 1) === 2) for (let i = 0; i < 6; i++) box(g, M.dark, [0.22, 0.012, 21], [-5 + i * 2, 0.015, 0], [0.108, 0, 0]); else for (const [w, d, x, z] of [[0.08, 17, -9, 0], [0.08, 17, 9, 0], [18, 0.08, 0, -8.5], [18, 0.08, 0, 8.5], [18, 0.06, 0, 0], [0.08, 17, 0, 0]]) box(g, M.white, [w, 0.012, d], [x, 0.01, z]); },
    clock(g, f) { const s = f.size ?? 1; plate(g, clocks(0), s, s, [0, 0, 0.14]); box(g, M.dark, [s * 0.7, s * 0.7, 0.08], [0, 0, 0.07]); },
    cabinet(g, _, n) { box(g, n % 2 ? M.white : M.wood, [1.05, 1.85, 0.44], [0, 0.93, -0.02]); box(g, n % 2 ? M.glass : M.wood, [0.46, 1.1, 0.03], [-0.25, 1.25, 0.21]); box(g, n % 2 ? M.white : M.wood, [0.48, 1.6, 0.03], [0.62, 0.95, 0.38], [0, -1, 0]); },
    rack(g, _, n) {
      // A cabinet of the old computer. The machine is gone; the frame, the doors and the cables are left.
      for (const x of [-1.68, -0.56, 0.56, 1.68]) box(g, M.pale, [0.07, 2.2, 0.96], [x, 1.1, 0]);
      for (const y of [0.05, 2.18]) box(g, M.pale, [3.4, 0.08, 0.96], [0, y, 0]);
      for (let i = 0; i < 3; i++) {
        const x = -1.12 + i * 1.12, k = Math.floor(odd(n + i * 5) * 5);
        box(g, M.dark, [1.05, 2.1, 0.03], [x, 1.1, -0.44]);
        for (let y = 0.4; y < 2; y += 0.36) if (k !== 1) box(g, M.steel, [1.05, 0.03, 0.7], [x, y, -0.06]);
        if (k > 2) box(g, M.pale, [1.04, 2.04, 0.04], [x, 1.1, 0.48]);
        else if (k === 0) box(g, M.pale, [1.04, 2.04, 0.04], [x - 0.86, 1.1, 0.86], [0, -1.15, 0]);
        else for (let c = 0; c < 4; c++) rod(g, c % 2 ? M.dark : M.red, v(x - 0.3 + c * 0.2, 2, 0.1), v(x - 0.4 + c * 0.24, 0.1, 0.5), 0.022);
        for (let c = 0; c < 3; c++) rod(g, M.dark, v(x + c * 0.1, 2.2, 0), v(x + c * 0.3 - 0.4, 5.5, 0.1 * c), 0.035);
      }
    },
    gurney(g) { box(g, M.cloth, [0.62, 0.1, 1.9], [0, 0.82, 0]); box(g, M.steel, [0.68, 0.05, 1.98], [0, 0.74, 0]); for (const x of [-0.28, 0.28]) { rod(g, M.steel, v(x, 0.74, -0.8), v(x, 0.12, 0.7), 0.02); rod(g, M.steel, v(x, 0.74, 0.8), v(x, 0.12, -0.7), 0.02); } for (const x of [-0.28, 0.28]) for (const z of [-0.75, 0.75]) box(g, M.dark, [0.04, 0.13, 0.13], [x, 0.065, z]); },
    gear(g, _, n) { box(g, M.khaki, [0.7, 0.16, 0.5], [0, 0.08, 0], [0, n, 0]); box(g, M.khaki, [0.5, 0.14, 0.3], [0.15, 0.2, 0.1], [0.1, n + 0.8, 0]); for (const x of [-0.25, 0.05]) { box(g, M.dark, [0.13, 0.32, 0.14], [x, 0.16, 0.45], [0, 0.4, x > 0 ? 0 : 1.4]); box(g, M.dark, [0.13, 0.1, 0.28], [x, 0.05, 0.52], [0, 0.4, 0]); } if (n % 2) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 9, 6, 0, 6.3, 0, 1.7), M.pale); h.position.set(-0.3, 0.2, -0.2); h.rotation.z = 0.4; g.add(h); } },
    lamp(g, f) { if ((f.size ?? 1) === 2) { rod(g, M.steel, v(0, 2.9, 0), v(0, 2.3, 0), 0.04); const d = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.62, 0.22, 14), M.white); d.position.y = 2.2; g.add(d); for (let i = 0; i < 6; i++) box(g, M.glass, [0.18, 0.03, 0.18], [Math.cos(i * 1.047) * 0.36, 2.08, Math.sin(i * 1.047) * 0.36]); } else { rod(g, M.dark, v(0, 2.9, 0), v(0.1, 2.35, 0), 0.01); box(g, M.white, [0.3, 0.1, 0.3], [0.1, 2.3, 0], [0.2, 0, 0.2]); } },
    papers(g, _, n) { for (let i = 0; i < 24; i++) box(g, i % 5 ? M.paper : M.blue, [0.2, 0.006, 0.28], [(odd(n + i) - 0.5) * 2.6, 0.012 + (i % 3) * 0.004, (odd(n * 3 + i * 2) - 0.5) * 2.2], [0, i * 2.4, 0]); },
    pipes(g) { for (let i = 0; i < 3; i++) rod(g, i % 2 ? M.rust : M.steel, v(-3, 2.2 + i * 0.24, 0.15), v(3, 2.2 + i * 0.24, 0.15), 0.08 - i * 0.015, 0.08 - i * 0.015, 7); rod(g, M.rust, v(1.6, 0, 0.18), v(1.6, 2.2, 0.18), 0.07); const w = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 5, 12), M.red); w.position.set(1.6, 1.3, 0.34); g.add(w); },
    table(g, _, n) { box(g, M.wood, [1.35, 0.05, 0.75], [0, 0.75, 0]); legs(g, M.steel, 1.2, 0.6, 0.74, 0.045); if (n % 2) for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.03, 8), M.white); p.position.set(-0.4 + i * 0.35, 0.79, (i % 2) * 0.3 - 0.15); g.add(p); } },
    lockers(g, _, n) { /* The two on the left can be opened, and stash.ts draws them. */ for (let i = 2; i < 4; i++) { const x = -0.75 + i * 0.5; box(g, M.green, [0.47, 1.85, 0.45], [x, 0.93, 0]); if ((i + n) % 3 === 0) { box(g, M.dark, [0.4, 1.7, 0.02], [x, 0.93, 0.23]); box(g, M.green, [0.42, 1.72, 0.03], [x + 0.32, 0.93, 0.4], [0, -1.1, 0]); } else box(g, M.steel, [0.03, 0.14, 0.03], [x + 0.17, 1, 0.24]); } },
    floorsign(g, f) { plate(g, text(f.text ?? '', '#e8e0c4', '#2c3a30', 0.6), 1.2, 0.3, [0, 0, 0.14]); },
    exit(g, f) { plate(g, text(f.text ?? 'ВИХІД', '#d6ffd0', '#14582c', 1.5), 0.96, 0.24, [0, 0, 0.18]); },
    notice(g, f) { plate(g, text(f.text ?? '', '#7c1c12', '#c8c0a4', 0.42), 1.5 * (f.size ?? 1), 0.38 * (f.size ?? 1), [0, 0, 0.16]); },
    hangsign(g, f) { box(g, M.red, [2.3, 0.56, 0.05], [0, 0, 0]); for (const s of [1, -1]) plate(g, text(f.text ?? '', '#f0ead4', '#8a2a1e', 0.42), 2.2, 0.5, [0, 0, 0.03 * s], s > 0 ? 0 : Math.PI); for (const x of [-0.9, 0.9]) rod(g, M.steel, v(x, 0.28, 0), v(x, 1.1, 0), 0.012); },
    fallen(g) { box(g, M.pale, [3.3, 0.16, 1.3], [0, 0.72, 0], [0.12, 0, 0.36]); box(g, M.rubble, [0.9, 0.5, 0.9], [1.1, 0.2, 0.1], [0.2, 0.6, 0.1]); box(g, M.rubble, [0.6, 0.3, 0.5], [-1.2, 0.12, 0.3], [0, 1, 0.2]); for (const z of [-0.4, 0, 0.4]) rod(g, M.rust, v(-1.55, 0.12, z), v(-2.1, 0.3, z + 0.1), 0.012); },
    wallbars(g) { for (const x of [-1.2, 0, 1.2]) box(g, M.wood, [0.07, 2.6, 0.12], [x, 1.35, 0.2]); for (let i = 0; i < 11; i++) if (i !== 6) box(g, M.wood, [2.4, 0.045, 0.045], [0, 0.25 + i * 0.22, 0.27]); },
    machine(g, _, n) { box(g, n % 2 ? M.red : M.pale, [0.86, 1.72, 0.7], [0, 0.88, -0.02]); box(g, M.dark, [0.6, 0.4, 0.04], [0, 1.25, 0.34]); box(g, M.dark, [0.34, 0.3, 0.05], [0, 0.72, 0.34]); plate(g, text(n % 2 ? 'ГАЗ-ВОДА' : 'КВИТКИ', '#f0ead4', '#8a2a1e', 0.42), 0.7, 0.17, [0, 1.62, 0.345]); },
    planter(g, _, n) { box(g, M.pale, [1.6, 0.5, 0.6], [0, 0.25, 0]); for (let i = 0; i < 4; i++) plate(g, M.leaves, 0.8, 1.1 + odd(n + i) * 0.8, [-0.55 + i * 0.36, 0.9, 0], i * 0.9); },
    props(g) { const flat = plate(g, murals(3), 3.4, 2.4, [0, 1.25, 0.1]); flat.rotation.x = -0.12; box(g, M.wood, [3.5, 0.1, 0.1], [0, 0.05, 0]); for (const x of [-1.2, 1.2]) rod(g, M.wood, v(x, 2, 0), v(x, 0, -0.8), 0.04); const star = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 5), M.red); star.rotation.x = Math.PI / 2 - 0.2; star.position.set(2.2, 0.7, 0.2); g.add(star); },
    mirror(g) { box(g, M.glass, [6, 2, 0.03], [0, 1.4, 0.15]); for (let i = 0; i < 5; i++) box(g, M.dark, [0.04, 2, 0.04], [-3 + i * 1.5, 1.4, 0.16]); rod(g, M.wood, v(-3, 1, 0.4), v(3, 1, 0.4), 0.03); },
    bath(g) { box(g, M.white, [0.76, 0.14, 1.75], [0, 0.18, 0]); for (const x of [-0.36, 0.36]) box(g, M.white, [0.08, 0.5, 1.75], [x, 0.4, 0]); for (const z of [-0.84, 0.84]) box(g, M.white, [0.76, 0.5, 0.08], [0, 0.4, z]); box(g, M.rust, [0.6, 0.02, 1.5], [0, 0.26, 0]); rod(g, M.steel, v(0, 0.6, -0.9), v(0, 1.1, -0.9), 0.02); },
    flatdoor(g, f) {
      // The front door of a flat, padded and shut for good. It hangs on the wall, 0.12 behind its place.
      box(g, M.wood, [1.06, 2.14, 0.06], [0, 1.07, 0.15]); box(g, M.rubber, [0.9, 2.02, 0.05], [0, 1.02, 0.18]); box(g, M.steel, [0.05, 0.16, 0.05], [0.36, 1, 0.22]);
      for (const y of [0.45, 0.95, 1.45]) box(g, M.dark, [0.88, 0.02, 0.02], [0, y, 0.205]);
      plate(g, text(f.text ?? '', '#7c1c12', '#c8c0a4', 0.42), 0.36, 0.09, [0, 1.66, 0.212]);
    },
    wheelchair(g) { box(g, M.dark, [0.44, 0.05, 0.42], [0, 0.5, 0]); box(g, M.dark, [0.44, 0.44, 0.04], [0, 0.74, -0.22]); for (const x of [-0.27, 0.27]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.02, 6, 20), M.steel); w.rotation.y = Math.PI / 2; w.position.set(x, 0.31, -0.1); g.add(w); box(g, M.steel, [0.04, 0.03, 0.44], [x, 0.7, 0]); } },
    projector(g) { box(g, M.dark, [0.2, 0.24, 0.42], [0, 0.12, 0]); for (const z of [-0.12, 0.14]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 14).rotateZ(Math.PI / 2), M.red); r.position.set(0.06, 0.36, z); g.add(r); } },
    globe(g) { rod(g, M.dark, v(0, 0, 0), v(0, 0.2, 0), 0.12, 0.03); const s = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), M.blue); s.position.y = 0.38; g.add(s); box(g, M.yellow, [0.2, 0.12, 0.05], [0.04, 0.44, 0.17]); },
  };
  const build = (f: Made, n: number): THREE.Group => { const g = new THREE.Group(); make[f.kind](g, f, n); return g; };
  return { build, materials: M };
}
