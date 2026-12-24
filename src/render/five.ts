/** What the builders of Reactor Five left behind. Everything is clean: nothing ever happened here. Sizes for walking are in level/rooms.ts. */
import * as THREE from 'three';
import type { BuilderKind, Prop } from '../level/rooms';
import type { Kit } from './inside';
import { MAT, box, glow, rod, v } from './scenery';

type At = [number, number, number];
const BLACK = new THREE.MeshBasicMaterial({ color: 0x030303 });
const LEAF = new THREE.MeshLambertMaterial({ color: 0x8a8a30, flatShading: true }), PALE = new THREE.MeshLambertMaterial({ color: 0xa8a69c });

export function drawBuilders(prop: Prop, g: THREE.Group, kit: Kit): boolean {
  const { size = 1 } = prop, { rnd } = kit;
  const mesh = (geometry: THREE.BufferGeometry, m: THREE.Material, at: At, turn: At = [0, 0, 0]) => { const o = new THREE.Mesh(geometry, m); o.position.set(...at); o.rotation.set(...turn); g.add(o); return o; };
  const DRAW: Record<BuilderKind, () => void> = {
    bricked() {
      // A door frame without a door, and grey bricks in it. The mortar has run out on this side.
      const face = mesh(new THREE.PlaneGeometry(1.9, 2.6, 6, 8), kit.surface('brick'), [0, 1.3, 0.05]), uv = face.geometry.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.56, uv.getY(i) * 0.76);
      for (const x of [-1.05, 1.05]) box(g, MAT.steel, [0.2, 2.8, 0.24], [x, 1.4, 0.06]);
      box(g, MAT.steel, [2.3, 0.2, 0.24], [0, 2.8, 0.06]);
      for (let i = 0; i < 16; i++) mesh(new THREE.SphereGeometry(0.05 + rnd() * 0.05, 6, 5), PALE, [(rnd() - 0.5) * 1.8, 0.2 + rnd() * 2.3, 0.05]);
      box(g, MAT.steel, [0.3, 0.02, 0.14], [0.7, 0.02, 0.5], [0, 0.6, 0]);
      for (let i = 0; i < 5; i++) box(g, kit.surface('brick'), [0.25, 0.08, 0.12], [-0.7 + (i % 2) * 0.1, 0.05 + i * 0.085, 0.45], [0, rnd() * 0.5, 0]);
    },
    birch() {
      // It grew where the rain comes in.
      const high = 4.4 * size, lean = (rnd() - 0.5) * 0.6;
      const skin = kit.surface('white');
      rod(g, skin, v(0, -0.1, 0), v(lean, high, 0), 0.09 * size, 0.03, 8);
      for (let i = 0; i < 6; i++) rod(g, MAT.dark, v(lean * (i / 7), high * (i / 7) + 0.3, 0), v(lean * (i / 7) + 0.002, high * (i / 7) + 0.34, 0), 0.09 * size * (1.06 - i * 0.1), 0.09 * size * (1.06 - i * 0.1), 8);
      for (let i = 0; i < 15; i++) {
        const y = high * (0.38 + rnd() * 0.66), a = rnd() * 6.28, r = (0.35 + rnd() * 0.8) * size * (1.3 - y / high);
        rod(g, MAT.dark, v(lean * (y / high), y - 0.25, 0), v(Math.cos(a) * r + lean * (y / high), y, Math.sin(a) * r), 0.014, 0.008, 3);
        for (let k = 0; k < 3; k++) mesh(new THREE.IcosahedronGeometry(0.17 + rnd() * 0.16, 0), LEAF, [Math.cos(a) * r + lean * (y / high) + (rnd() - 0.5) * 0.4, y + (rnd() - 0.5) * 0.35, Math.sin(a) * r + (rnd() - 0.5) * 0.4], [rnd() * 3, rnd() * 3, 0]);
      }
      for (let i = 0; i < 9; i++) mesh(new THREE.CircleGeometry(0.07, 5), LEAF, [(rnd() - 0.5) * 2, 0.012, (rnd() - 0.5) * 2], [-Math.PI / 2, 0, rnd() * 3]);
    },
    basins() {
      for (let i = 0; i < 9; i++) {
        const x = -5 + i * 1.25;
        box(g, PALE, [0.62, 0.16, 0.46], [x, 0.84, 0]); box(g, BLACK, [0.5, 0.01, 0.34], [x, 0.925, 0.01]); box(g, PALE, [0.46, 0.012, 0.3], [x, 0.93, 0.01]);
        rod(g, MAT.steel, v(x, 1.2, -0.24), v(x, 1.16, -0.02), 0.018, 0.018, 7); rod(g, MAT.steel, v(x, 0.76, 0), v(x, 0.2, -0.1), 0.03, 0.03, 7);
      }
      rod(g, MAT.steel, v(-5.4, 1.2, -0.25), v(5.4, 1.2, -0.25), 0.03, 0.03, 8);
      box(g, MAT.yellow, [0.1, 0.05, 0.06], [-1.1, 0.95, 0.05]);
    },
    holes() {
      // The place for the mimic panel, with every hole drilled and nothing in them.
      const w = 9 * size, h = 2.6;
      box(g, kit.surface('casing'), [w, h, 0.1], [0, 2.5, 0]);
      for (let x = -w / 2 + 0.3; x < w / 2 - 0.2; x += 0.42) for (let y = 1.45; y < 3.7; y += 0.42) mesh(new THREE.CircleGeometry(0.11, 10), BLACK, [x, y, 0.055]);
    },
    spare() {
      box(g, kit.surface('casing'), [2.6, 0.8, 0.8], [0, 0.4, 0]);
      const top = mesh(new THREE.PlaneGeometry(2.6, 0.95), kit.surface('casing'), [0, 0.92, 0.02], [-Math.PI / 2 + 0.24, 0, 0]);
      top.renderOrder = 0;
      for (let i = 0; i < 8; i++) for (const d of [-0.22, 0.02, 0.26]) mesh(new THREE.CircleGeometry(0.055, 9), BLACK, [-1.1 + i * 0.31, 0.932 - d * 0.245, 0.02 + d], [-Math.PI / 2 + 0.24, 0, 0]);
      // Only the middle desk ever got its button.
      if (Math.abs(prop.at[0] - 64) < 0.1) { rod(g, MAT.steel, v(0, 0.9, 0.1), v(0, 1.0, 0.12), 0.13, 0.12, 14); rod(g, glow(0xb01810, 1), v(0, 1.0, 0.12), v(0, 1.06, 0.135), 0.09, 0.08, 14); mesh(new THREE.CircleGeometry(0.08, 14), glow(0xc8200f, 1), [0, 1.062, 0.136], [-Math.PI / 2 + 0.2, 0, 0]); }
    },
    plinth() {
      box(g, kit.surface('slab'), [6, 1.1, 4], [0, 0.55, 0]);
      for (const x of [-2.6, -0.9, 0.9, 2.6]) for (const z of [-1.6, 1.6]) { rod(g, MAT.rust, v(x, 1, z), v(x, 1.55, z), 0.05, 0.05, 7); rod(g, MAT.steel, v(x, 1.28, z), v(x, 1.34, z), 0.1, 0.1, 6); }
    },
    lever() {
      box(g, MAT.yellow, [0.9, 1.05, 0.5], [0, 0.52, 0]);
      box(g, MAT.dark, [0.7, 0.03, 0.36], [0, 1.06, 0]);
      for (const x of [-0.2, 0.2]) { rod(g, MAT.steel, v(x, 1.05, 0), v(x + 0.04, 1.38, 0.1), 0.02, 0.02, 7); mesh(new THREE.SphereGeometry(0.05, 10, 8), MAT.red, [x + 0.04, 1.4, 0.1]); }
      rod(g, MAT.dark, v(0, 0.1, -0.24), v(0, kit.ceiling, -0.5), 0.035, 0.035, 6);
    },
    crane5() { /* Drawn where it moves. */ },
    scaffold() {
      for (const x of [-2.4, -0.8, 0.8, 2.4]) for (const z of [-0.6, 0.6]) rod(g, MAT.rust, v(x, 0, z), v(x, 9.4, z), 0.04, 0.04, 6);
      for (const y of [2.2, 4.4, 6.6, 8.8]) { box(g, MAT.bark, [5.1, 0.06, 1.2], [0, y, 0], [0, 0, (rnd() - 0.5) * 0.02]); for (const z of [-0.6, 0.6]) rod(g, MAT.rust, v(-2.5, y + 1, z), v(2.5, y + 1, z), 0.03, 0.03, 5); }
      for (const [a, b] of [[0, 2.2], [2.2, 4.4], [4.4, 6.6], [6.6, 8.8]]) rod(g, MAT.rust, v(-2.4, a, 0.62), v(-0.8, b, 0.62), 0.028, 0.028, 5);
    },
    trolley() {
      box(g, MAT.rust, [1.5, 0.12, 1], [0, 0.42, 0]);
      for (const x of [-0.55, 0.55]) for (const z of [-0.45, 0.45]) rod(g, MAT.dark, v(x, 0.2, z - 0.05), v(x, 0.2, z + 0.05), 0.2, 0.2, 12);
      for (let i = 0; i < 4; i++) box(g, MAT.concrete, [0.55, 0.18, 0.36], [-0.36 + (i % 2) * 0.62, 0.57 + Math.floor(i / 2) * 0.19, (rnd() - 0.5) * 0.3], [0, rnd() * 0.3, 0]);
      rod(g, MAT.steel, v(-0.74, 0.45, 0), v(-1.2, 1.15, 0), 0.03, 0.03, 6);
    },
  };
  const draw = DRAW[prop.kind as BuilderKind];
  if (!draw) return false;
  draw();
  return true;
}
