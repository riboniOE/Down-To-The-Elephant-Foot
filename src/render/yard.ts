/** What stands in the yards between the blocks of flats, and by the river. */
import * as THREE from 'three';
import type { YardThing } from '../level/city';
import { MAT, box, rod, v } from './scenery';
import { signTexture } from './textures';

const cloths = [MAT.white, MAT.red, MAT.blue, MAT.yellow];
const SLOGANS = [['МИР', 'ТРУД', 'МАЙ'], ['СЛАВА', 'ПРАЦІ!'], ['МИРНИЙ АТОМ', 'У КОЖЕН ДІМ']];
let boards: THREE.Material[] | null = null;

export const YARD: Record<YardThing, (rnd: () => number) => THREE.Group> = {
  swing(rnd) {
    const g = new THREE.Group();
    for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.8]) rod(g, MAT.blue, v(x, 0, z), v(x, 2.3, 0), 0.045);
    rod(g, MAT.blue, v(-1.5, 2.3, 0), v(1.5, 2.3, 0), 0.05);
    for (const x of [-0.7, 0.7]) {
      const lean = (rnd() - 0.5) * 0.7, broken = rnd() < 0.3;
      for (const s of [-0.22, 0.22]) rod(g, MAT.steel, v(x + s, 2.3, 0), v(x + s, broken && s > 0 ? 0.9 : 0.55, lean), 0.012, 0.012, 3);
      box(g, MAT.yellow, [0.5, 0.05, 0.22], [x, broken ? 0.35 : 0.53, lean], [0, 0, broken ? 0.9 : 0]);
    }
    return g;
  },
  slide() {
    const g = new THREE.Group();
    for (const x of [-0.3, 0.3]) { rod(g, MAT.red, v(x, 0, -1.5), v(x, 2, -0.8), 0.04); rod(g, MAT.red, v(x, 0, -0.5), v(x, 2.7, -0.7), 0.035); }
    for (let i = 1; i < 7; i++) rod(g, MAT.steel, v(-0.3, i * 0.29, -1.5 + i * 0.1), v(0.3, i * 0.29, -1.5 + i * 0.1), 0.02, 0.02, 4);
    box(g, MAT.steel, [0.62, 0.05, 3], [0, 1.1, 0.62], [0.6, 0, 0]);
    for (const x of [-0.33, 0.33]) box(g, MAT.red, [0.05, 0.22, 3], [x, 1.18, 0.62], [0.6, 0, 0]);
    return g;
  },
  rocket() {
    // Every yard had a rocket to climb in.
    const g = new THREE.Group(), R = 0.85;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283, x = Math.cos(a), z = Math.sin(a), m = i % 2 ? MAT.red : MAT.blue;
      rod(g, m, v(x * R, 0, z * R), v(x * R, 2.6, z * R), 0.035, 0.035, 4);
      rod(g, m, v(x * R, 2.6, z * R), v(0, 4.1, 0), 0.035, 0.02, 4);
      if (i % 2 === 0) { rod(g, MAT.yellow, v(x * R, 1.2, z * R), v(x * 1.7, 0, z * 1.7), 0.04, 0.04, 4); }
    }
    for (const [y, r] of [[0.5, R], [1.2, R], [1.9, R], [2.6, R], [3.3, 0.45]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 4, 14), MAT.yellow); t.rotation.x = Math.PI / 2; t.position.y = y; t.castShadow = true; g.add(t); }
    return g;
  },
  sandpit() {
    const g = new THREE.Group();
    for (const s of [-1.2, 1.2]) { box(g, MAT.bark, [2.6, 0.3, 0.14], [0, 0.12, s]); box(g, MAT.bark, [0.14, 0.3, 2.6], [s, 0.12, 0]); }
    box(g, MAT.concrete, [2.3, 0.1, 2.3], [0, 0.08, 0]);
    // A wooden mushroom for shade, and a forgotten bucket.
    rod(g, MAT.white, v(0, 0, 0), v(0, 1.9, 0), 0.09);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.6, 10), MAT.red);
    cap.position.y = 2.1; cap.rotation.z = 0.08; cap.castShadow = true;
    g.add(cap);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.2, 8), MAT.yellow);
    bucket.position.set(0.7, 0.2, 0.5); bucket.rotation.z = 1.3;
    g.add(bucket);
    return g;
  },
  roundabout(rnd) {
    const g = new THREE.Group(), turn = rnd() * 6;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.07, 14), MAT.yellow);
    plate.position.y = 0.34; plate.rotation.z = 0.05; plate.castShadow = true;
    g.add(plate);
    rod(g, MAT.steel, v(0, 0, 0), v(0, 0.95, 0), 0.06);
    for (let i = 0; i < 6; i++) { const a = turn + (i / 6) * 6.283; rod(g, i % 2 ? MAT.red : MAT.blue, v(0, 0.95, 0), v(Math.cos(a) * 1.05, 0.95, Math.sin(a) * 1.05), 0.03, 0.03, 4); rod(g, MAT.steel, v(Math.cos(a) * 1.05, 0.36, Math.sin(a) * 1.05), v(Math.cos(a) * 1.05, 0.95, Math.sin(a) * 1.05), 0.025, 0.025, 4); }
    return g;
  },
  washing(rnd) {
    const g = new THREE.Group();
    for (const x of [-2.4, 2.4]) { rod(g, MAT.rust, v(x, -0.2, 0), v(x, 2.1, 0), 0.05); rod(g, MAT.rust, v(x, 2.05, -0.5), v(x, 2.05, 0.5), 0.035); }
    for (const z of [-0.45, 0, 0.45]) {
      rod(g, MAT.steel, v(-2.4, 2.05, z), v(2.4, 1.98, z), 0.008, 0.008, 3);
      for (let i = 0; i < 4; i++) if (rnd() < 0.42) { const h = 0.5 + rnd() * 0.8; box(g, cloths[Math.floor(rnd() * 4)], [0.4 + rnd() * 0.6, h, 0.015], [-1.7 + i * 1.15, 2 - h / 2, z], [(rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.12]); }
    }
    return g;
  },
  carpetbar(rnd) {
    const g = new THREE.Group();
    for (const x of [-1.1, 1.1]) rod(g, MAT.steel, v(x, -0.2, 0), v(x, 1.7, 0), 0.05);
    for (const y of [1.7, 1.1]) rod(g, MAT.steel, v(-1.1, y, 0), v(1.1, y, 0), 0.045);
    if (rnd() < 0.6) { box(g, MAT.red, [1.3, 1.25, 0.03], [0.1, 1.12, 0.06], [0.03, 0, 0]); box(g, MAT.yellow, [1.1, 1.02, 0.035], [0.1, 1.12, 0.06], [0.03, 0, 0]); box(g, MAT.red, [0.9, 0.8, 0.04], [0.1, 1.12, 0.06], [0.03, 0, 0]); box(g, MAT.red, [1.3, 0.7, 0.03], [0.1, 1.38, -0.06], [-0.03, 0, 0]); }
    return g;
  },
  slogan(rnd) {
    boards ??= SLOGANS.map((lines) => new THREE.MeshLambertMaterial({ map: signTexture(lines, '#f2e6c4', '#8c2a1e', 256, 160) }));
    const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), boards[Math.floor(rnd() * boards.length)]);
    m.position.set(0, 2.1, 0.07);
    g.add(m);
    box(g, MAT.dark, [3.3, 2.1, 0.1], [0, 2.1, 0]);
    for (const x of [-1.2, 1.2]) box(g, MAT.concrete, [0.22, 3, 0.22], [x, 0.9, -0.1]);
    return g;
  },
  boat(rnd) {
    const g = new THREE.Group(), hull = new THREE.Group(), s = rnd() < 0.5 ? MAT.blue : MAT.rust;
    for (const x of [-1, 1]) { box(hull, s, [0.08, 0.7, 4.4], [x * 0.72, 0.35, 0], [0, 0, -x * 0.25]); box(hull, s, [0.08, 0.7, 1.5], [x * 0.42, 0.42, 2.8], [0, -x * 0.5, -x * 0.25]); }
    box(hull, s, [1.4, 0.08, 4.6], [0, 0.06, 0.1]); box(hull, s, [1.5, 0.7, 0.08], [0, 0.35, -2.2]);
    for (const z of [-1, 0.6]) box(hull, MAT.bark, [1.45, 0.06, 0.32], [0, 0.5, z]);
    hull.rotation.set(0.05, 0, rnd() < 0.4 ? 2.7 : 0.22);
    if (hull.rotation.z > 1) hull.position.y = 0.8;
    g.add(hull);
    return g;
  },
  pram(rnd) {
    const g = new THREE.Group();
    box(g, rnd() < 0.5 ? MAT.blue : MAT.red, [0.42, 0.32, 0.75], [0, 0.58, 0]);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.3, 9, 6, 0, 6.3, 0, 1.6), MAT.dark);
    hood.position.set(0, 0.72, -0.18); hood.rotation.x = -0.5;
    g.add(hood);
    for (const x of [-0.22, 0.22]) for (const z of [-0.28, 0.28]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.015, 4, 10), MAT.steel); w.position.set(x, 0.14, z); w.rotation.y = Math.PI / 2; g.add(w); rod(g, MAT.steel, v(x * 0.8, 0.44, z * 0.6), v(x, 0.14, z), 0.012, 0.012, 3); }
    rod(g, MAT.steel, v(-0.2, 0.68, 0.36), v(-0.2, 1, 0.66), 0.012, 0.012, 3); rod(g, MAT.steel, v(0.2, 0.68, 0.36), v(0.2, 1, 0.66), 0.012, 0.012, 3); rod(g, MAT.steel, v(-0.2, 1, 0.66), v(0.2, 1, 0.66), 0.015, 0.015, 4);
    return g;
  },
  kiosk() {
    const g = new THREE.Group();
    box(g, MAT.blue, [2.6, 1, 2], [0, 0.5, 0]); box(g, MAT.dark, [2.5, 1.2, 1.9], [0, 1.6, 0]); box(g, MAT.white, [2.9, 0.16, 2.4], [0, 2.3, 0]);
    for (const x of [-1.28, -0.4, 0.4, 1.28]) for (const z of [-0.98, 0.98]) box(g, MAT.white, [0.07, 1.25, 0.07], [x, 1.6, z]);
    boards ??= SLOGANS.map((lines) => new THREE.MeshLambertMaterial({ map: signTexture(lines, '#f2e6c4', '#8c2a1e', 256, 160) }));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshLambertMaterial({ map: signTexture(['СОЮЗПЕЧАТЬ'], '#e8e0c8', '#28505c', 256, 54) }));
    m.position.set(0, 2.66, 1); g.add(m); box(g, MAT.dark, [2.45, 0.54, 0.06], [0, 2.66, 0.95]);
    return g;
  },
  garage(rnd) {
    const g = new THREE.Group(), m = rnd() < 0.5 ? MAT.rust : MAT.olive;
    box(g, m, [3, 2.2, 5], [0, 1.1, 0]);
    for (const x of [-0.75, 0.75]) { box(g, m, [1.35, 1.9, 0.06], [x, 1, 2.53]); box(g, MAT.steel, [0.06, 1.9, 0.08], [x, 1, 2.56]); }
    box(g, m, [1.6, 0.05, 5.1], [-0.76, 2.32, 0], [0, 0, 0.12]); box(g, m, [1.6, 0.05, 5.1], [0.76, 2.32, 0], [0, 0, -0.12]);
    return g;
  },
};
