/** Everything that stands about in the buildings of Pripyat, put together from simple shapes. */
import * as THREE from 'three';
import type { Furniture, FurnitureKind, RealKind } from '../level/houses';
import { daylit } from './linings';
import { box, rod, v } from './scenery';
import { canvas, foliage, grimeTexture, signTexture, streaks, type Ctx, type RGB } from './textures';

/** What is put together here, and not loaded as a real 3D model. */
export type Made = Omit<Furniture, 'kind'> & { kind: Exclude<FurnitureKind, RealKind> };

/** A woven mat with a border and lozenges, trodden thin in the middle. */
function matWeave(g: Ctx, r: () => number): void {
  g.fillStyle = '#6e2a20'; g.fillRect(0, 0, 96, 60);
  g.strokeStyle = '#c79a4c'; g.lineWidth = 2.4; g.strokeRect(5, 5, 86, 50);
  g.strokeStyle = '#2c3a34'; g.lineWidth = 2; g.strokeRect(9, 9, 78, 42);
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 18.7;
    for (const [size, colour] of [[12, '#c79a4c'], [8, '#2c3a34'], [4, '#d8c9a0']] as const) { g.fillStyle = colour; g.beginPath(); g.moveTo(x, 30 - size * 1.3); g.lineTo(x + size * 0.72, 30); g.lineTo(x, 30 + size * 1.3); g.lineTo(x - size * 0.72, 30); g.fill(); }
  }
  for (let y = 0; y < 60; y += 1.5) { g.fillStyle = `rgba(20,12,8,${0.08 + r() * 0.16})`; g.fillRect(0, y, 96, 0.7); }
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${84 + r() * 40},${70 + r() * 30},${50 + r() * 20},${0.1 + r() * 0.2})`; g.beginPath(); g.ellipse(48 + (r() - 0.5) * 70, 30 + (r() - 0.5) * 40, 1 + r() * 7, 1 + r() * 4, r() * 3, 0, 7); g.fill(); }
}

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
/** Pieces of plaster that have come off a painting. */
const flaked = (g: Ctx, r: () => number, n: number) => {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${130 + r() * 40},${122 + r() * 36},${104 + r() * 30},.9)`; g.beginPath(); g.ellipse(r() * 128, r() * 48, 0.6 + r() * 3.2, 0.6 + r() * 2.4, r() * 3, 0, 7); g.fill(); }
  streaks(g, r, 18, 'rgba(40,24,12,.3)');
};
const disc = (g: Ctx, colour: string, x: number, y: number, w: number, h = w, turn = 0) => { g.fillStyle = colour; g.beginPath(); g.ellipse(x, y, w, h, turn, 0, 7); g.fill(); };
const shape = (g: Ctx, colour: string, ...p: number[]) => { g.fillStyle = colour; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };
const envelope = (g: Ctx, x: number, y: number, s: number, turn: number) => {
  g.save(); g.translate(x, y); g.rotate(turn); shape(g, '#f2ead6', -s, -s * 0.65, s, -s * 0.65, s, s * 0.65, -s, s * 0.65);
  g.strokeStyle = '#8c3a22'; g.lineWidth = s * 0.14; g.beginPath(); g.moveTo(-s, -s * 0.65); g.lineTo(0, s * 0.15); g.lineTo(s, -s * 0.65); g.stroke(); g.restore();
};
/** How letters have travelled: the runner, the rider, the ship, the train, the aeroplane and the cosmonaut. */
function mailMural(g: Ctx, r: () => number): void {
  const bands = ['#7a3b26', '#a4562c', '#c98a3c', '#5f8a86', '#3f6a80', '#1f3350'];
  bands.forEach((c, i) => { shape(g, c, i * 21.4 - 5, 0, i * 21.4 + 21.4, 0, i * 21.4 + 16.4, 48, i * 21.4 - 10, 48); });
  shape(g, 'rgba(240,214,150,.35)', 0, 40, 128, 8, 128, 13, 0, 46);
  for (let i = 0; i < 26; i++) disc(g, '#f4ecd2', 104 + r() * 24, r() * 30, 0.25 + r() * 0.35);
  // The runner with his scroll.
  disc(g, '#d6a47c', 10, 14, 2.6, 3.2); shape(g, '#e8dcc0', 6.6, 18, 13, 18, 14.4, 32, 5.4, 32); g.strokeStyle = '#d6a47c'; g.lineWidth = 2; g.lineCap = 'round';
  for (const [a, b, c, d, e, f] of [[8, 31, 5, 37, 1, 40], [12, 31, 15, 37, 14, 44], [12, 20, 17, 23, 19, 17], [7.4, 20, 4, 25, 7, 28]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.stroke(); }
  g.save(); g.translate(19.4, 15); g.rotate(0.5); g.fillStyle = '#f2ead6'; g.fillRect(-1.4, -3.6, 2.8, 7.2); g.restore();
  // The rider with his horn.
  disc(g, '#2c1c16', 33, 30, 8, 4.4); shape(g, '#2c1c16', 38, 30, 42, 18, 46, 20, 47, 23, 43, 23, 41, 31); g.strokeStyle = '#2c1c16'; g.lineWidth = 1.7;
  for (const [a, b, c, d, e, f] of [[27, 32, 24, 38, 20, 40], [29, 33, 28, 40, 24, 44], [38, 32, 43, 37, 47, 36], [37, 33, 40, 40, 44, 43], [25, 28, 21, 27, 20, 33]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.stroke(); }
  shape(g, '#b8342a', 30, 17, 36, 17, 37, 28, 30, 28); disc(g, '#d6a47c', 33.4, 13.4, 2.2, 2.7); shape(g, '#1c1a18', 29.6, 12.2, 37, 12.2, 35.6, 9, 31, 9); shape(g, '#e0b45a', 36, 19, 44, 13, 45, 17);
  // The ship.
  shape(g, '#3a241a', 48, 34, 66, 34, 63, 41, 51, 41); g.fillStyle = '#3a241a'; g.fillRect(56.4, 10, 0.9, 24); shape(g, '#f0e4c6', 57.6, 11, 66, 20, 65, 31, 57.6, 32); shape(g, '#e2cda0', 56, 13, 49, 22, 50, 31, 56, 32); shape(g, '#b8342a', 56.8, 10, 52, 8.4, 56.8, 7);
  g.strokeStyle = 'rgba(230,240,235,.8)'; g.lineWidth = 0.8; for (let i = 0; i < 3; i++) { g.beginPath(); for (let x = 45; x < 70; x += 1) g.lineTo(x, 42 + i * 2 + Math.sin(x * 0.9 + i) * 0.7); g.stroke(); }
  // The train.
  g.fillStyle = '#1e2a2c'; g.fillRect(70, 27, 15, 7); g.fillRect(69, 21, 6, 13); g.fillRect(81, 21, 2.4, 7); shape(g, '#b8342a', 84, 34, 89, 38, 84, 38); g.fillStyle = '#b8342a'; g.fillRect(69, 34, 16, 1.6); g.fillStyle = '#e0b45a'; g.fillRect(70.4, 23, 3, 3.4);
  for (const x of [72, 77, 82]) { disc(g, '#b8342a', x, 38, 2.5); disc(g, '#1e2a2c', x, 38, 1.1); } for (let i = 0; i < 6; i++) disc(g, `rgba(236,232,218,${0.75 - i * 0.1})`, 81 - i * 3, 17 - i * 1.6, 1.8 + i * 0.6, 1.5 + i * 0.4);
  // The aeroplane.
  g.save(); g.translate(97, 15); g.rotate(-0.35); disc(g, '#e6e2d4', 0, 0, 10, 1.9); shape(g, '#c9c5b6', -1, 0, 3, 0, -4, 10, -7, 10); shape(g, '#c9c5b6', -1, 0, 3, 0, -2, -7, -5, -7); shape(g, '#b8342a', -9, 0, -6, 0, -10, -5, -12, -5); g.restore();
  // The cosmonaut brings the last letter.
  g.save(); g.translate(115, 26); g.rotate(-0.15); g.strokeStyle = '#ece8da'; g.lineWidth = 4.4;
  for (const [a, b, c, d, e, f] of [[-3, 7, -5, 13, -9, 17], [3, 7, 4, 13, 2, 20], [-5, -3, -10, 0, -13, -5], [5, -3, 9, 2, 9, 7]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.stroke(); }
  shape(g, '#ece8da', -6, -5, 6, -5, 5, 9, -5, 9); disc(g, '#f6f2e6', 0, -10.4, 5.6); disc(g, '#26405a', 0.4, -10, 3.9, 3.2); disc(g, '#d6a47c', 0.4, -9.6, 2.4, 2.5); g.fillStyle = '#b8342a'; g.fillRect(-3, -1.6, 6, 3.6); g.restore();
  envelope(g, 101.6, 19.6, 2.8, -0.3);
  for (const [x, y, s, t] of [[22, 8, 1.6, 0.4], [48, 6, 1.4, -0.5], [68, 12, 1.5, 0.3], [88, 28, 1.7, -0.2], [90, 42, 1.4, 0.5]]) envelope(g, x, y, s, t);
  flaked(g, r, 34);
}
/** A fairy tale for the kindergarten: a hedgehog with an apple, a bear with a balloon, mushrooms and a smiling sun. */
function taleMural(g: Ctx, r: () => number): void {
  g.fillStyle = '#8fc0cc'; g.fillRect(0, 0, 128, 48); disc(g, '#f2c14a', 108, 12, 7.5); g.strokeStyle = '#f2c14a'; g.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.beginPath(); g.moveTo(108 + Math.cos(a) * 9, 12 + Math.sin(a) * 9); g.lineTo(108 + Math.cos(a) * 12, 12 + Math.sin(a) * 12); g.stroke(); }
  for (const x of [105.4, 110.6]) disc(g, '#5a3a1c', x, 10.6, 0.8, 1.1); g.strokeStyle = '#a4402c'; g.lineWidth = 0.9; g.beginPath(); g.arc(108, 12.6, 3.6, 0.35, 2.8); g.stroke();
  for (const [x, y] of [[22, 9], [62, 7], [86, 14]]) for (const [dx, w] of [[-4, 3.6], [0, 4.6], [4.4, 3.4]]) disc(g, '#eef2ea', x + dx, y - (dx ? 0 : 1.4), w, w * 0.62);
  disc(g, '#7fa24a', 30, 54, 48, 22); disc(g, '#5f8a3c', 98, 56, 52, 23);
  // A house.
  g.fillStyle = '#e6d2a4'; g.fillRect(12, 24, 14, 12); shape(g, '#b04a30', 9.4, 25, 19, 15.6, 28.6, 25); g.fillStyle = '#5a7c90'; g.fillRect(15, 27, 4, 4.4); g.fillStyle = '#7a4a2c'; g.fillRect(21, 28, 3.4, 8);
  // Mushrooms.
  for (const [x, y, s] of [[40, 38, 1], [46, 41, 0.7], [92, 41, 0.8]]) { g.fillStyle = '#f0e6d0'; g.fillRect(x - 1.5 * s, y - 5 * s, 3 * s, 6 * s); g.fillStyle = '#c8362a'; g.beginPath(); g.ellipse(x, y - 5 * s, 5.4 * s, 4.4 * s, 0, Math.PI, 0); g.fill(); for (const d of [-3, 0, 2.8]) disc(g, '#f6eee0', x + d * s, y - (6.4 + (d ? 0 : 1.6)) * s, 0.8 * s); }
  // The hedgehog and its apple.
  for (let i = 0; i < 15; i++) { const a = Math.PI * (1 + i / 14); shape(g, '#4a3626', 62 + Math.cos(a - 0.12) * 7, 40 + Math.sin(a - 0.12) * 6.4, 62 + Math.cos(a) * 10, 40 + Math.sin(a) * 9.4, 62 + Math.cos(a + 0.12) * 7, 40 + Math.sin(a + 0.12) * 6.4); }
  disc(g, '#5f4630', 62, 40, 8, 6.4); disc(g, '#d8b088', 69, 41.4, 3.9, 3); disc(g, '#1c1612', 72.7, 41, 0.8); disc(g, '#1c1612', 69.6, 40.2, 0.6); disc(g, '#c8362a', 61, 30.4, 3); shape(g, '#4a7a34', 61, 27.6, 65, 25.4, 63, 28.6);
  // The bear and its balloon.
  g.fillStyle = '#8a5a34'; for (const x of [79.6, 86.4]) disc(g, '#8a5a34', x, 21, 1.9); disc(g, '#8a5a34', 83, 24.4, 4.8, 4.4); disc(g, '#8a5a34', 83, 34, 6, 7.4); disc(g, '#c89a66', 83, 35, 3.6, 4.8); disc(g, '#c89a66', 83, 26, 2.2, 1.7); disc(g, '#1c1612', 83, 25.2, 0.8, 0.6);
  for (const x of [81.2, 84.8]) disc(g, '#1c1612', x, 23.4, 0.55); for (const x of [79.4, 86.6]) disc(g, '#6e4526', x, 41.4, 2.5, 1.7); g.strokeStyle = '#8a5a34'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(87.6, 31); g.lineTo(92, 26.6); g.stroke();
  g.strokeStyle = '#f0ead8'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(92, 26.6); g.lineTo(94, 14); g.stroke(); disc(g, '#c8362a', 94.4, 9.8, 3.5, 4.3);
  for (let i = 0; i < 22; i++) { const x = 4 + r() * 120, y = 42 + r() * 5; for (let k = 0; k < 5; k++) disc(g, ['#f0d24a', '#e8e4dc', '#d86a8a'][i % 3], x + Math.cos(k * 1.257) * 0.8, y + Math.sin(k * 1.257) * 0.8, 0.5); }
  flaked(g, r, 24);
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
    rubble: cloth([118, 112, 102], 215), khaki: cloth([96, 90, 64], 216), skin: cloth([196, 152, 124], 218),
    glass: daylit(new THREE.MeshLambertMaterial({ color: 0x6f8482 })),
    leaves: picture(foliage('leaves', [156, 124, 48], 217), true),
  };
  const lazy = <T extends THREE.Material>(make: (i: number) => T) => { const made = new Map<number, T>(); return (i: number): T => { let m = made.get(i); if (!m) made.set(i, (m = make(i))); return m; }; };
  const murals = lazy((i) => picture(canvas(128, 48, (g, r) => (i === 4 ? mailMural(g, r) : i === 5 ? taleMural(g, r) : mural(g, r, i)), 230 + i))), faces = lazy(() => picture(canvas(96, 32, portrait, 240))), boards = lazy(() => picture(canvas(96, 40, chalk, 241)));
  const windows = lazy(() => { const map = canvas(96, 96, stained, 242), m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.32 }); return daylit(m); });
  const clocks = lazy(() => picture(canvas(48, 48, clockFace, 243), true));
  const weave = lazy(() => picture(canvas(96, 60, matWeave, 38)));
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
    bed(g, f, n) { g.scale.setScalar(f.size ?? 1); legs(g, M.steel, 0.85, 1.85, 0.42); box(g, M.rust, [0.9, 0.05, 1.95], [0, 0.42, 0]); if (n % 3) box(g, M.cloth, [0.84, 0.14, 1.8], [0, 0.52, 0], [0, 0.03, 0.02]); for (const z of [-0.95, 0.95]) { for (const x of [-0.42, 0, 0.42]) box(g, M.steel, [0.04, 0.5, 0.04], [x, 0.68, z]); box(g, M.steel, [0.92, 0.05, 0.05], [0, 0.94, z]); } },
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
    mural(g, f) { const s = (f.size ?? 0) === 2 ? 1.7 : (f.size ?? 0) === 4 ? 1.5 : 1; plate(g, murals(f.size ?? 0), 8 * s, 2.9 * (s > 1 ? 1.25 : 1), [0, 1.45 * (s > 1 ? 1.25 : 1), 0.16]); },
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
    toys(g, _, n) {
      // Building blocks, a pyramid of rings and a lorry.
      const paints = [M.red, M.blue, M.yellow, M.green, M.wood];
      for (let i = 0; i < 13; i++) { const a = i * 2.4 + n, r = 0.62 * Math.sqrt(odd(n + i)), s = 0.07 + odd(i * 3 + n) * 0.05; box(g, paints[(i + n) % 5], [i % 4 ? s : s * 2.2, s, s], [Math.cos(a) * r, s / 2 + (i % 6 === 5 ? 0.09 : 0), Math.sin(a) * r], [0, a * 3, 0]); }
      for (let i = 0; i < 4; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095 - i * 0.017, 0.03, 7, 14), paints[i]); ring.rotation.x = Math.PI / 2; ring.position.set(0.42, 0.03 + i * 0.05, -0.36); g.add(ring); }
      rod(g, M.wood, v(0.42, 0, -0.36), v(0.42, 0.27, -0.36), 0.014, 0.014, 6);
      const c = new THREE.Group(); box(c, M.green, [0.15, 0.1, 0.12], [0, 0.13, 0.15]); box(c, M.yellow, [0.17, 0.09, 0.27], [0, 0.13, -0.06], [n % 2 ? -0.35 : 0, 0, 0]); box(c, M.dark, [0.09, 0.03, 0.4], [0, 0.07, 0.02]);
      for (const x of [-0.08, 0.08]) for (const z of [-0.12, 0.14]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), M.rubber); w.rotation.z = Math.PI / 2; w.position.set(x, 0.045, z); c.add(w); }
      c.position.set(-0.42, 0, 0.36); c.rotation.set(0, n * 1.3, 0); g.add(c);
    },
    doll(g, _, n) {
      // It sits, or has fallen over.
      const c = new THREE.Group(), ball = (m: THREE.Material, r: number, at: [number, number, number], scale: [number, number, number] = [1, 1, 1]) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); o.position.set(...at); o.scale.set(...scale); c.add(o); };
      const dress = [M.red, M.blue, M.yellow][n % 3], skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.13, 0.19, 14), dress); skirt.position.y = 0.1; c.add(skirt);
      ball(M.skin, 0.082, [0, 0.3, 0], [1, 1.08, 0.95]); ball([M.wood, M.dark, M.yellow][(n >> 1) % 3], 0.09, [0, 0.325, -0.016], [1.02, 0.95, 0.95]);
      for (const s of [-1, 1]) { ball(M.dark, 0.011, [s * 0.03, 0.31, 0.075]); rod(c, M.skin, v(s * 0.055, 0.19, 0), v(s * 0.15, 0.09 + (n % 2) * 0.14, 0.06), 0.02, 0.016, 7); rod(c, M.skin, v(s * 0.045, 0.03, 0.06), v(s * 0.075, 0.025, 0.25), 0.026, 0.02, 7); ball(M.white, 0.03, [s * 0.077, 0.03, 0.27], [1, 0.9, 1.3]); }
      if (n % 3 === 0) { c.rotation.x = -Math.PI / 2; c.position.y = 0.09; } g.add(c);
    },
    kidlockers(g, _, n) {
      for (let i = 0; i < 6; i++) {
        const x = -1 + i * 0.4, open = odd(n * 3 + i) < 0.34, paint = [M.pale, M.yellow, M.white][(n + i) % 3];
        for (const s of [-0.19, 0.19]) box(g, M.pale, [0.02, 1.3, 0.32], [x + s, 0.67, 0]);
        box(g, M.pale, [0.4, 0.03, 0.34], [x, 1.33, 0]); box(g, M.pale, [0.4, 0.05, 0.32], [x, 0.05, 0]); box(g, M.wood, [0.38, 1.28, 0.02], [x, 0.68, -0.15]); box(g, M.pale, [0.36, 0.02, 0.3], [x, 1.02, 0]);
        const d = new THREE.Group(); box(d, paint, [0.37, 1.24, 0.02], [0.185, 0, 0]); box(d, [M.red, M.blue, M.green][(n + i) % 3], [0.1, 0.1, 0.006], [0.185, 0.4, 0.013], [0, 0, i * 0.8]); box(d, M.steel, [0.02, 0.07, 0.03], [0.33, 0, 0.02]); d.position.set(x - 0.185, 0.69, 0.165); if (open) d.rotation.y = -1.2 - odd(i + n) * 0.6; g.add(d);
        if (open && i % 2) box(g, [M.blue, M.red][n % 2], [0.2, 0.4, 0.1], [x, 0.78, -0.03], [0, 0, 0.06]);
      }
    },
    sinks(g, f, n) {
      const w = 2.4, k = f.size ?? 1;
      for (let i = 0; i < 3; i++) {
        const x = -0.8 + i * 0.8;
        if ((n + i) % 5 === 4) { rod(g, M.steel, v(x, 0.5, -0.18), v(x + 0.05, 0.3, 0), 0.02); continue; }
        const y = 0.72 * k; box(g, M.white, [0.52, 0.05, 0.4], [x, y - 0.12, 0]); for (const s of [-0.24, 0.24]) box(g, M.white, [0.05, 0.16, 0.4], [x + s, y - 0.03, 0]); for (const s of [-0.18, 0.18]) box(g, M.white, [0.52, 0.16, 0.05], [x, y - 0.03, s]);
        box(g, M.rust, [0.3, 0.006, 0.2], [x, y - 0.09, 0]); rod(g, M.steel, v(x, y + 0.2, -0.2), v(x, y + 0.16, -0.02), 0.016); rod(g, M.steel, v(x, y - 0.14, 0), v(x, 0.1, -0.12), 0.024); box(g, M.glass, [0.4, 0.5, 0.015], [x, y + 0.62, -0.2]);
      }
      rod(g, M.rust, v(-w / 2, 0.72 * k + 0.22, -0.2), v(w / 2, 0.72 * k + 0.22, -0.2), 0.02);
    },
    phonebooth(g, _, n) {
      for (const x of [-0.5, 0.5]) box(g, M.wood, [0.05, 2.2, 0.96], [x, 1.1, 0]); box(g, M.wood, [1.05, 0.06, 1], [0, 2.2, 0]); box(g, M.wood, [1, 2.2, 0.04], [0, 1.1, -0.46]);
      box(g, M.dark, [0.3, 0.42, 0.13], [0, 1.42, -0.38]); box(g, M.steel, [0.16, 0.16, 0.02], [0, 1.38, -0.305]); box(g, M.wood, [0.8, 0.04, 0.3], [0, 1, -0.3]); box(g, M.dark, [0.07, 0.24, 0.07], n % 2 ? [-0.2, 1.44, -0.36] : [0.24, 0.72, -0.2], [0, 0, n % 2 ? 0 : 0.5]);
      if (n % 2 === 0) for (let i = 0; i < 4; i++) rod(g, M.dark, v(0.1 + i * 0.035, 1.24 - i * 0.12, -0.32 + i * 0.03), v(0.135 + i * 0.035, 1.12 - i * 0.12, -0.29 + i * 0.03), 0.012);
      const d = new THREE.Group(); for (const x of [0.04, 0.8]) box(d, M.wood, [0.09, 2.06, 0.04], [x, 1.05, 0]); for (const y of [0.08, 0.9, 2.04]) box(d, M.wood, [0.84, 0.12, 0.04], [0.42, y, 0]); box(d, M.wood, [0.7, 0.72, 0.02], [0.42, 0.48, 0]); d.position.set(-0.46, 0, 0.48); d.rotation.y = -0.5 - odd(n) * 1.1; g.add(d);
      plate(g, text(String((n % 4) + 1), '#f0ead4', '#8a2a1e', 0.42), 0.5, 0.125, [0, 2.12, 0.505]);
    },
    postboxes(g, _, n) {
      box(g, M.dark, [2.4, 1.3, 0.03], [0, 1.3, 0.02]);
      for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) { const k = odd(n * 7 + x * 3 + y * 11), cx = -1.05 + x * 0.3, cy = 0.78 + y * 0.26; if (k < 0.08) continue; box(g, k < 0.55 ? M.blue : M.steel, [0.28, 0.24, 0.02], k > 0.86 ? [cx - 0.1, cy, 0.24] : [cx, cy, 0.23], [0, k > 0.86 ? -1.2 : 0, 0]); box(g, M.dark, [0.03, 0.03, 0.02], [cx + 0.09, cy, 0.245]); }
      for (let y = 0; y < 6; y++) box(g, M.steel, [2.42, 0.014, 0.22], [0, 0.65 + y * 0.26, 0.12]); for (let x = 0; x < 9; x++) box(g, M.steel, [0.014, 1.3, 0.22], [-1.2 + x * 0.3, 1.3, 0.12]);
    },
    camera(g) {
      // A studio camera with bellows, and a floodlight beside it.
      for (const a of [0.5, 2.6, 4.7]) rod(g, M.wood, v(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34), v(0, 1.05, 0), 0.02, 0.026, 6);
      box(g, M.wood, [0.2, 0.04, 0.56], [0, 1.08, 0]); box(g, M.wood, [0.34, 0.34, 0.05], [0, 1.28, -0.24]); for (let i = 0; i < 7; i++) box(g, M.dark, [0.29 - i * 0.013, 0.29 - i * 0.013, 0.028], [0, 1.28, -0.19 + i * 0.055]); box(g, M.wood, [0.25, 0.26, 0.04], [0, 1.28, 0.2]);
      rod(g, M.steel, v(0, 1.28, 0.21), v(0, 1.28, 0.31), 0.05, 0.055, 16); rod(g, M.glass, v(0, 1.28, 0.305), v(0, 1.28, 0.315), 0.042, 0.042, 16); box(g, M.dark, [0.4, 0.42, 0.1], [0, 1.24, -0.32], [0.12, 0, 0]);
      for (const a of [0.2, 2.3, 4.4]) rod(g, M.steel, v(1 + Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36), v(1, 0.4, 0), 0.012); rod(g, M.steel, v(1, 0.3, 0), v(1, 1.9, 0), 0.016); const d = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.26, 0.24, 18, 1, true), M.steel); d.rotation.x = -1.2; d.position.set(1, 1.92, 0.1); g.add(d); const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), M.white); b.position.set(1, 1.9, 0.14); g.add(b);
    },
    sewing(g, _, n) {
      box(g, M.wood, [1.1, 0.04, 0.5], [0, 0.76, 0]); for (const x of [-0.45, 0.45]) { box(g, M.dark, [0.04, 0.72, 0.04], [x, 0.38, -0.18]); box(g, M.dark, [0.04, 0.72, 0.04], [x, 0.38, 0.18]); rod(g, M.dark, v(x, 0.1, -0.18), v(x, 0.7, 0.18), 0.012); } box(g, M.dark, [0.44, 0.03, 0.28], [0, 0.12, 0], [0.15, 0, 0]);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.014, 6, 20), M.dark); wheel.rotation.y = Math.PI / 2; wheel.position.set(0.4, 0.42, 0); g.add(wheel);
      const m = n % 3 === 2 ? M.green : M.dark; box(g, m, [0.42, 0.05, 0.18], [0.02, 0.805, 0]); box(g, m, [0.09, 0.24, 0.11], [0.18, 0.94, 0]); box(g, m, [0.36, 0.09, 0.09], [0.02, 1.05, 0]); box(g, m, [0.07, 0.15, 0.08], [-0.14, 0.97, 0]); rod(g, M.steel, v(-0.14, 0.9, 0), v(-0.14, 0.83, 0), 0.008);
      const hand = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 16), M.steel); hand.rotation.z = Math.PI / 2; hand.position.set(0.245, 1.0, 0); g.add(hand); rod(g, M.red, v(0.1, 1.1, 0), v(0.1, 1.17, 0), 0.018); box(g, [M.red, M.blue, M.khaki][n % 3], [0.4, 0.012, 0.42], [-0.28, 0.79, 0.06], [0, 0.3, 0]);
    },
    dryer(g, _, n) {
      // A chair under a hood for drying hair.
      box(g, M.red, [0.5, 0.12, 0.5], [0, 0.46, 0.06]); box(g, M.red, [0.5, 0.6, 0.1], [0, 0.8, -0.2], [-0.12, 0, 0]); for (const x of [-0.29, 0.29]) { box(g, M.dark, [0.06, 0.05, 0.42], [x, 0.68, 0.06]); box(g, M.steel, [0.03, 0.66, 0.03], [x, 0.34, 0.24]); box(g, M.steel, [0.03, 0.66, 0.03], [x, 0.34, -0.14]); }
      rod(g, M.steel, v(0, 0.1, -0.32), v(0, 1.62, -0.32), 0.022); rod(g, M.steel, v(0, 1.62, -0.32), v(0, 1.56, -0.12), 0.02);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.23, 20, 12, 0, 6.3, 0, 1.75), n % 2 ? M.white : M.pale); hood.position.set(0, 1.34, -0.04); hood.rotation.x = n % 2 ? -0.15 : -0.7; hood.material.side = THREE.DoubleSide; g.add(hood);
    },
    vanity(g, _, n) {
      // A mirror over a shelf, with what the hairdresser left there.
      box(g, M.pale, [1.2, 0.06, 0.36], [0, 0.82, 0]); box(g, M.wood, [0.5, 0.18, 0.32], [0.3, 0.7, 0]); for (const x of [-0.56, 0.56]) box(g, M.pale, [0.05, 0.8, 0.3], [x, 0.4, 0]); box(g, M.steel, [1.06, 1.16, 0.03], [0, 1.5, -0.12]); box(g, M.glass, [1, 1.1, 0.012], [0, 1.5, -0.1]);
      for (let i = 0; i < 5; i++) { const k = odd(n * 5 + i); rod(g, [M.blue, M.red, M.green, M.white][(i + n) % 4], v(-0.45 + i * 0.12, 0.85, k * 0.16 - 0.04), v(-0.45 + i * 0.12, 0.95 + k * 0.12, k * 0.16 - 0.04), 0.03, 0.022, 10); } box(g, M.dark, [0.18, 0.015, 0.04], [0.3, 0.86, 0.05], [0, 0.6, 0]);
    },
    coats(g, f, n) {
      const w = 1.7 * (f.size ?? 1); for (const x of [-w / 2, w / 2]) { rod(g, M.steel, v(x, 0, 0), v(x, 1.6, 0), 0.02); rod(g, M.steel, v(x, 0.05, -0.24), v(x, 0.05, 0.24), 0.018); } rod(g, M.steel, v(-w / 2, 1.58, 0), v(w / 2, 1.58, 0), 0.016);
      const k = Math.round(w / 0.17); for (let i = 1; i < k; i++) { const q = odd(n * 3 + i); if (q < 0.25) continue; const x = -w / 2 + (i * w) / k, m = [M.khaki, M.dark, M.blue, M.cloth, M.red, M.green][Math.floor(q * 24) % 6], long = 0.6 + odd(i + n) * 0.45; const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.25, long, 10), m); body.scale.x = 0.27; body.position.set(x, 1.46 - long / 2, 0); body.rotation.y = (q - 0.6) * 0.5; g.add(body); for (const s of [-1, 1]) rod(g, m, v(x, 1.38, s * 0.15), v(x + 0.02, 0.95, s * 0.27), 0.045, 0.038, 7); rod(g, M.steel, v(x, 1.46, 0), v(x, 1.58, 0), 0.006); }
    },
    doormat(g) {
      box(g, M.dark, [1.3, 0.02, 0.8], [0, 0.01, 0]);
      const top = plate(g, weave(0), 1.28, 0.78, [0, 0.023, 0]); top.rotation.x = -Math.PI / 2;
      for (const x of [-0.67, 0.67]) for (let i = 0; i < 14; i++) box(g, M.pale, [0.07, 0.008, 0.018], [x, 0.008, -0.36 + i * 0.055], [0, (odd(i + x) - 0.5) * 0.8, 0]);
    },
    wheelchair(g) { box(g, M.dark, [0.44, 0.05, 0.42], [0, 0.5, 0]); box(g, M.dark, [0.44, 0.44, 0.04], [0, 0.74, -0.22]); for (const x of [-0.27, 0.27]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.02, 6, 20), M.steel); w.rotation.y = Math.PI / 2; w.position.set(x, 0.31, -0.1); g.add(w); box(g, M.steel, [0.04, 0.03, 0.44], [x, 0.7, 0]); } },
    projector(g) { box(g, M.dark, [0.2, 0.24, 0.42], [0, 0.12, 0]); for (const z of [-0.12, 0.14]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 14).rotateZ(Math.PI / 2), M.red); r.position.set(0.06, 0.36, z); g.add(r); } },
    globe(g) { rod(g, M.dark, v(0, 0, 0), v(0, 0.2, 0), 0.12, 0.03); const s = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), M.blue); s.position.y = 0.38; g.add(s); box(g, M.yellow, [0.2, 0.12, 0.05], [0.04, 0.44, 0.17]); },
  };
  const build = (f: Made, n: number): THREE.Group => { const g = new THREE.Group(); make[f.kind](g, f, n); return g; };
  return { build, materials: M };
}
