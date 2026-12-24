/** Furniture of the Jupiter factory and of Yaniv station. Where it stands is in the level files, and how much room it takes in level/works.ts. */
import * as THREE from 'three';
import type { Prop } from '../level/rooms';
import type { WorksKind } from '../level/works';
import type { Kit } from './inside';
import { MAT, box, glow, rod, v } from './scenery';
import { canvas, signTexture } from './textures';

type At = [number, number, number];
const BLACK = new THREE.MeshBasicMaterial({ color: 0x020303 });

/** Things that glow are kept, so that every bench does not bring its own material. */
const lit = new Map<number, THREE.MeshBasicMaterial>();
const shine = (hex: number, power = 1): THREE.MeshBasicMaterial => { let m = lit.get(hex); if (!m) lit.set(hex, (m = glow(hex, power))); return m; };

/** A tape recorder without its lid: two reels, a head between them and a row of keys. */
export function recorder(g: THREE.Object3D, x: number, y: number, z: number, turn = 0, whole = true): void {
  const c = new THREE.Group();
  box(c, MAT.steel, [0.42, 0.13, 0.32], [0, 0.065, 0]);
  box(c, MAT.dark, [0.38, 0.012, 0.28], [0, 0.135, 0]);
  for (const s of [-1, 1]) if (whole || s > 0) { rod(c, MAT.white, v(s * 0.09, 0.14, -0.04), v(s * 0.09, 0.155, -0.04), 0.075, 0.075, 12); const top = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.075, 12), MAT.white); top.rotation.x = -Math.PI / 2; top.position.set(s * 0.09, 0.156, -0.04); c.add(top); }
  for (let i = 0; i < 5; i++) box(c, i ? MAT.white : MAT.red, [0.045, 0.02, 0.05], [-0.13 + i * 0.065, 0.145, 0.1]);
  c.position.set(x, y, z);
  c.rotation.y = turn;
  g.add(c);
}

/** One wheel set of a carriage or an engine, seen from the side. */
const wheels = (g: THREE.Object3D, x: number, y = 0.48) => { for (const z of [-0.8, 0.8]) for (const s of [-1.1, 1.1]) rod(g, MAT.dark, v(x + s, y, z - 0.07), v(x + s, y, z + 0.07), 0.48, 0.48, 16); box(g, MAT.dark, [3, 0.35, 1.9], [x, y + 0.15, 0]); };

/** A passenger carriage from outside. `dark` ones have no light in their windows. */
export function coach(g: THREE.Object3D, long = 24): void {
  box(g, MAT.olive, [long, 1.15, 2.9], [0, 1.75, 0]);
  box(g, MAT.olive, [long, 0.5, 2.9], [0, 3.35, 0]);
  box(g, BLACK, [long - 0.3, 0.8, 2.7], [0, 2.7, 0]);
  box(g, MAT.yellow, [long + 0.02, 0.07, 2.94], [0, 2.26, 0]);
  rod(g, MAT.steel, v(-long / 2, 3.1, 0), v(long / 2, 3.1, 0), 1.42, 1.42, 14).scale.z = 1;
  const n = Math.round(long / 2);
  for (let i = 0; i <= n; i++) box(g, MAT.olive, [0.55, 0.85, 2.9], [-long / 2 + (i * long) / n, 2.7, 0]);
  for (const x of [-long / 2 + 3, long / 2 - 3]) wheels(g, x);
  box(g, MAT.dark, [long, 0.3, 2.2], [0, 1.08, 0]);
}

/** A shunting engine: a cab, a long bonnet, railings and a lamp at each end. */
export function engine(g: THREE.Object3D, lamp: THREE.Material): void {
  box(g, MAT.dark, [11.6, 0.4, 2.9], [0, 1.2, 0]);
  for (const x of [-3.7, 3.7]) wheels(g, x);
  box(g, MAT.red, [7.4, 1.5, 2], [1.9, 2.15, 0]);
  box(g, MAT.red, [2.8, 2.5, 2.8], [-3.4, 2.6, 0]);
  box(g, MAT.dark, [3.1, 0.16, 3], [-3.4, 3.93, 0]);
  for (const z of [-1.41, 1.41]) for (const x of [-4.1, -2.8]) box(g, BLACK, [0.9, 0.8, 0.03], [x, 3.15, z]);
  for (const x of [-4.82, -1.98]) box(g, BLACK, [0.03, 0.75, 2.1], [x, 3.2, 0]);
  for (let i = 0; i < 9; i++) for (const z of [-1.01, 1.01]) box(g, MAT.dark, [0.5, 0.9, 0.03], [-1.2 + i * 0.75, 2.1, z]);
  box(g, MAT.yellow, [7.42, 0.14, 2.03], [1.9, 1.55, 0]);
  rod(g, MAT.dark, v(3.6, 2.9, 0), v(3.6, 3.5, 0), 0.2, 0.17, 10);
  for (const s of [-1, 1]) {
    for (let x = -1.6; x < 5.8; x += 1.8) rod(g, MAT.yellow, v(x, 1.4, s * 1.38), v(x, 2.3, s * 1.38), 0.025);
    rod(g, MAT.yellow, v(-1.9, 2.3, s * 1.38), v(5.6, 2.3, s * 1.38), 0.025);
    box(g, MAT.red, [0.2, 0.7, 2.9], [s * 5.8, 1.15, 0]);
    for (const z of [-0.85, 0.85]) rod(g, MAT.steel, v(s * 5.85, 1.1, z), v(s * 6.2, 1.1, z), 0.09, 0.2, 10);
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), lamp);
    eye.position.set(s > 0 ? 5.62 : -4.85, s > 0 ? 2.5 : 3.7, 0);
    eye.rotation.y = (s * Math.PI) / 2;
    g.add(eye);
  }
}

/** A boxcar that has stood in the rain for forty years. */
export function boxcar(g: THREE.Object3D): void {
  box(g, MAT.rust, [11.4, 2.5, 2.8], [0, 2.4, 0]);
  rod(g, MAT.steel, v(-5.75, 3.1, 0), v(5.75, 3.1, 0), 1.5, 1.5, 12);
  for (let x = -5.4; x <= 5.4; x += 1.2) box(g, MAT.dark, [0.09, 2.4, 2.9], [x, 2.4, 0]);
  box(g, MAT.steel, [2.2, 2.1, 2.94], [0, 2.3, 0]);
  box(g, MAT.dark, [11.8, 0.3, 2], [0, 1.05, 0]);
  for (const x of [-3.8, 3.8]) wheels(g, x);
}

const posters = new Map<string, THREE.Material>();
const poster = (key: string, make: () => THREE.Texture): THREE.Material => { let m = posters.get(key); if (!m) posters.set(key, (m = new THREE.MeshLambertMaterial({ map: make() }))); return m; };

export function drawWorks(prop: Prop, g: THREE.Group, kit: Kit): boolean {
  const { size = 1 } = prop, { rnd } = kit;
  const flat = (w: number, h: number, m: THREE.Material, at: At, turn: At = [0, 0, 0]) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(...at); o.rotation.set(...turn); g.add(o); return o; };
  const legs = (w: number, d: number, h: number, m: THREE.Material = MAT.steel) => { for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) box(g, m, [0.06, h, 0.06], [x, h / 2, z]); };
  const DRAW: Record<WorksKind, () => void> = {
    bench() {
      box(g, MAT.bark, [4, 0.07, 1.1], [0, 0.88, 0]);
      legs(3.8, 0.95, 0.86);
      box(g, MAT.steel, [3.8, 0.04, 0.9], [0, 0.3, 0]);
      for (const z of [-0.02]) box(g, MAT.steel, [3.9, 0.05, 0.25], [0, 1.55, z]);
      for (const x of [-1.9, 1.9]) box(g, MAT.steel, [0.05, 0.7, 0.05], [x, 1.23, 0]);
      for (let i = 0; i < 5; i++) recorder(g, -1.6 + i * 0.8, 0.915, 0.2 + (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.4, rnd() < 0.7);
      for (let i = 0; i < 4; i++) box(g, rnd() < 0.5 ? MAT.yellow : MAT.white, [0.22, 0.08, 0.16], [-1.5 + i + rnd() * 0.3, 0.95, -0.35], [0, rnd(), 0]);
      box(g, MAT.dark, [0.4, 0.05, 0.4], [rnd() * 2 - 1, 0.48, 0.95]);
      rod(g, MAT.steel, v(0, 0, 0.95), v(0, 0.48, 0.95), 0.04);
    },
    belt() {
      box(g, MAT.steel, [12, 0.14, 1.1], [0, 0.82, 0]);
      box(g, MAT.dark, [11.9, 0.03, 0.86], [0, 0.9, 0]);
      for (let x = -5.6; x <= 5.6; x += 1.4) { for (const z of [-0.48, 0.48]) box(g, MAT.steel, [0.08, 0.8, 0.08], [x, 0.4, z]); box(g, MAT.rust, [0.05, 0.05, 1], [x, 0.3, 0]); }
      for (const x of [-6, 6]) rod(g, MAT.rust, v(x, 0.82, -0.5), v(x, 0.82, 0.5), 0.09, 0.09, 12);
    },
    overhead() {
      // The rail that carried the finished cases to the paint shop, with its hooks.
      const y = 3.7;
      for (const z of [-0.5, 0.5]) box(g, MAT.rust, [14, 0.14, 0.1], [0, y, z]);
      for (let x = -6; x <= 6; x += 3) for (const z of [-0.5, 0.5]) rod(g, MAT.dark, v(x, y, z), v(x, kit.ceiling, z), 0.03, 0.03, 5);
      for (let x = -6.6; x <= 6.6; x += 1.1) { box(g, MAT.rust, [0.06, 0.05, 1], [x, y + 0.08, 0]); if (rnd() < 0.6) { rod(g, MAT.dark, v(x, y, 0), v(x + rnd() * 0.05, y - 0.55, 0), 0.015, 0.015, 4); if (rnd() < 0.55) box(g, rnd() < 0.5 ? MAT.steel : MAT.olive, [0.5, 0.36, 0.16], [x, y - 0.72, 0], [0, rnd() * 0.5, 0]); } }
    },
    robot() {
      // An arm that never made a tape recorder.
      const a = rnd() * 0.5 + 0.5, up = v(Math.cos(a) * 0.5, 2.1, 0), out = v(1.5, 1.5 + rnd() * 0.7, 0);
      rod(g, MAT.dark, v(0, 0, 0), v(0, 0.35, 0), 0.62, 0.55, 18);
      rod(g, MAT.bright, v(0, 0.35, 0), v(0, 0.95, 0), 0.36, 0.3, 14);
      rod(g, MAT.dark, v(0, 0.95, -0.28), v(0, 0.95, 0.28), 0.27, 0.27, 14);
      rod(g, MAT.bright, v(0, 0.95, 0), up, 0.18, 0.14, 10);
      rod(g, MAT.dark, up.clone().add(v(0, 0, -0.22)), up.clone().add(v(0, 0, 0.22)), 0.2, 0.2, 14);
      rod(g, MAT.bright, up, out, 0.13, 0.09, 10);
      rod(g, MAT.steel, out, out.clone().add(v(0.12, -0.3, 0)), 0.09, 0.07, 8);
      for (const s of [-1, 1]) box(g, MAT.steel, [0.05, 0.28, 0.05], [out.x + 0.14, out.y - 0.42, s * 0.08], [s * 0.2, 0, 0]);
      rod(g, MAT.dark, v(-0.2, 0.5, 0.1), up.clone().add(v(-0.15, 0, 0.1)), 0.03, 0.03, 5);
    },
    table() {
      box(g, MAT.white, [2, 0.05, 0.9], [0, 0.75, 0]);
      legs(1.8, 0.7, 0.74);
      for (const [x, z] of [[-0.6, 0.75], [0.6, 0.75], [-0.6, -0.75], [0.6, -0.75]]) if (rnd() < 0.8) { box(g, MAT.red, [0.36, 0.04, 0.34], [x, 0.45, z], [0, rnd(), 0]); rod(g, MAT.steel, v(x, 0, z), v(x, 0.45, z), 0.03); }
      for (const x of [-0.6, 0.1, 0.65]) { rod(g, MAT.steel, v(x, 0.775, 0.1), v(x, 0.8, 0.1), 0.09, 0.13, 12); if (rnd() < 0.6) rod(g, MAT.white, v(x + 0.24, 0.775, 0), v(x + 0.24, 0.87, 0), 0.035, 0.04, 8); }
    },
    counter() {
      box(g, MAT.steel, [6, 0.95, 0.8], [0, 0.48, 0]);
      box(g, MAT.white, [6.1, 0.06, 0.9], [0, 1, 0]);
      for (let x = -2.4; x <= 2.4; x += 1.2) rod(g, MAT.steel, v(x, 1.03, 0), v(x, 1.35 - rnd() * 0.1, 0), 0.24, 0.24, 14);
      box(g, MAT.steel, [6, 0.04, 0.4], [0, 1.75, 0]);
    },
    instruments() {
      box(g, MAT.white, [2.6, 0.06, 1], [0, 0.88, 0]);
      for (const x of [-0.85, 0.85]) box(g, MAT.steel, [0.7, 0.85, 0.85], [x, 0.43, 0]);
      // Counters, scales and flasks, all of them switched off.
      for (const x of [-0.9, 0.05, 0.85]) { const w = 0.45 + rnd() * 0.25, h = 0.28 + rnd() * 0.3; box(g, rnd() < 0.5 ? MAT.olive : MAT.steel, [w, h, 0.42], [x, 0.91 + h / 2, -0.18]); rod(g, MAT.white, v(x - w * 0.2, 0.92 + h * 0.6, 0.02), v(x - w * 0.2, 0.92 + h * 0.6, 0.045), 0.075, 0.075, 12); box(g, MAT.dark, [w * 0.3, 0.05, 0.03], [x + w * 0.22, 0.92 + h * 0.6, 0.04]); }
      for (let i = 0; i < 5; i++) { const x = -1 + i * 0.45 + rnd() * 0.2; rod(g, i % 2 ? MAT.white : MAT.blue, v(x, 0.91, 0.32), v(x, 1.03 + rnd() * 0.1, 0.32), 0.05, 0.03, 8); }
    },
    shelf() {
      for (const x of [-1.18, 0, 1.18]) box(g, MAT.steel, [0.05, 2, 0.55], [x, 1, 0]);
      for (const y of [0.15, 0.72, 1.3, 1.9]) { box(g, MAT.steel, [2.4, 0.04, 0.55], [0, y, 0]); for (let i = 0; i < 6; i++) if (rnd() < 0.62) box(g, [MAT.rust, MAT.white, MAT.olive, MAT.blue][Math.floor(rnd() * 4)], [0.26, 0.14 + rnd() * 0.22, 0.34], [-0.98 + i * 0.4, y + 0.13, 0]); }
    },
    basins() {
      box(g, MAT.white, [4, 0.22, 0.55], [0, 0.78, 0]);
      for (let x = -1.5; x <= 1.5; x += 1) { box(g, MAT.dark, [0.7, 0.02, 0.38], [x, 0.895, 0.03]); rod(g, MAT.steel, v(x, 1.15, -0.25), v(x, 1.1, 0), 0.02); rod(g, MAT.steel, v(x, 0.7, 0), v(x, 0, 0), 0.03); }
      flat(4, 0.8, MAT.steel, [0, 1.75, -0.28]);
    },
    showers() {
      for (let x = -7; x <= 7; x += 2) { rod(g, MAT.rust, v(x, kit.ceiling - 0.3, 0), v(x, 2.35, 0), 0.025); rod(g, MAT.steel, v(x, 2.35, 0), v(x, 2.24, 0), 0.03, 0.14, 12); }
      rod(g, MAT.rust, v(-8, kit.ceiling - 0.3, 0), v(8, kit.ceiling - 0.3, 0), 0.05);
      for (let x = -6; x <= 6; x += 4) box(g, MAT.white, [0.08, 2, 1.6], [x, 1.1, -1]);
    },
    grating() {
      // As wide as a door. The grating has been pushed aside from below.
      const hole = new THREE.Mesh(new THREE.CircleGeometry(1, 28), BLACK), rim = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.22, 28), MAT.rust);
      for (const [o, y] of [[hole, 0.012], [rim, 0.02]] as const) { o.rotation.x = -Math.PI / 2; o.position.y = y; g.add(o); }
      const lid = new THREE.Group();
      lid.add(new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.05, 6, 28).rotateX(Math.PI / 2), MAT.rust));
      for (let i = -4; i <= 4; i++) { const l = Math.sqrt(1.04 ** 2 - (i * 0.22) ** 2); box(lid, MAT.rust, [0.05, 0.05, l * 2], [i * 0.22, 0, 0]); }
      lid.position.set(1.75, 0.16, 0.5);
      lid.rotation.set(0.05, 0.3, 0.13);
      g.add(lid);
    },
    yard() {
      // A narrow window just under the ceiling of the basement, level with the roots of the trees outside.
      const view = canvas(256, 96, (c, r) => {
        const sky = c.createLinearGradient(0, 0, 0, 96); sky.addColorStop(0, '#6f7f3c'); sky.addColorStop(1, '#2c341a'); c.fillStyle = sky; c.fillRect(0, 0, 256, 96);
        for (let i = 0; i < 34; i++) { const far = i < 20, x = r() * 256, w = far ? 2 + r() * 4 : 6 + r() * 12; c.fillStyle = far ? `rgba(40,46,22,${0.4 + r() * 0.4})` : '#0e100a'; c.beginPath(); c.moveTo(x, 96); c.lineTo(x + w * 0.2, 0); c.lineTo(x + w * 0.8, 0); c.lineTo(x + w, 96); c.fill(); }
        for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(16,20,8,${r() * 0.8})`; c.lineWidth = 1; c.beginPath(); const x = r() * 256; c.moveTo(x, 96); c.quadraticCurveTo(x + 4, 80, x + r() * 20 - 10, 66 + r() * 14); c.stroke(); }
      }, 91);
      flat(4.4, 1.1, new THREE.MeshBasicMaterial({ map: view, color: new THREE.Color(1.3, 1.3, 1.3) }), [0, 1.95, 0.02]);
      for (const y of [1.38, 2.52]) box(g, MAT.dark, [4.6, 0.09, 0.12], [0, y, 0.06]);
      for (let x = -2.2; x <= 2.2; x += 1.1) box(g, MAT.dark, [0.07, 1.1, 0.1], [x, 1.95, 0.06]);
    },
    bigdoor() {
      // The gate of chapter one, from inside, with its burnt motor.
      for (let i = 0; i < 6; i++) box(g, kit.surface('steel'), [1.02, 4.6, 0.16], [-2.55 + i * 1.02, 2.3, 0]);
      for (const y of [0.5, 2.3, 4.1]) box(g, MAT.rust, [6.2, 0.22, 0.12], [0, y, 0.12]);
      for (const x of [-3.2, 3.2]) box(g, MAT.dark, [0.3, 4.9, 0.4], [x, 2.45, 0.05]);
      box(g, MAT.yellow, [6.6, 0.3, 0.4], [0, 4.75, 0.05]);
      box(g, MAT.olive, [0.8, 0.6, 0.6], [3.9, 2.6, 0.2]);
      rod(g, MAT.dark, v(3.9, 2.9, 0.2), v(3.5, 4.7, 0.2), 0.05);
    },
    slogan() {
      flat(9, 0.7, poster('slogan', () => signTexture(['ЯКІСТЬ — СПРАВА КОЖНОГО'], '#e8dcb0', '#7c2018', 512, 40)), [0, 2.95, 0.02]);
    },
    rails() {
      // `size` metres of track.
      for (const z of [-0.76, 0.76]) { box(g, MAT.rust, [size, 0.12, 0.07], [0, 0.17, z]); box(g, MAT.steel, [size, 0.02, 0.06], [0, 0.235, z]); }
      for (let x = -size / 2 + 0.4; x < size / 2; x += 0.75) box(g, MAT.bark, [0.24, 0.12, 2.5], [x, 0.06, 0], [0, (rnd() - 0.5) * 0.05, 0]);
    },
    wreck() {
      // Two trains that met at walking pace, and climbed onto each other all the same.
      const a = new THREE.Group(), b = new THREE.Group(), c = new THREE.Group(), lamp = shine(0xffdca0, 2.4);
      engine(a, lamp);
      a.rotation.z = 0.12; a.position.set(3.2, 0.2, 0.6); a.rotation.y = 0.08;
      engine(b, BLACK);
      b.rotation.set(0, Math.PI - 0.2, 0.2); b.position.set(-4, 2, -0.8);
      coach(c, 14); c.rotation.set(0.35, 0.3, -0.18); c.position.set(-3, 3.2, 1.2);
      g.add(a, b, c);
      for (let i = 0; i < 26; i++) box(g, [MAT.rust, MAT.red, MAT.dark, MAT.olive][i % 4], [0.6 + rnd() * 1.6, 0.08, 0.4 + rnd()], [rnd() * 14 - 6, rnd() * 5.5, rnd() * 6.6 - 3.3], [rnd() * 3, rnd() * 3, rnd() * 3]);
    },
    berths() {
      // The wall between two compartments, with a seat on each side of it and beds above.
      const x = 0;
      box(g, MAT.bark, [0.07, 2.4, 1.9], [x, 1.2, 0]);
      for (const s of [-1, 1]) {
        box(g, MAT.blue, [0.52, 0.16, 1.85], [s * 0.32, 0.42, 0]);
        box(g, MAT.dark, [0.5, 0.34, 1.8], [s * 0.3, 0.17, 0]);
        box(g, MAT.blue, [0.08, 0.5, 1.8], [s * 0.08, 0.82, 0]);
        box(g, MAT.bark, [0.52, 0.06, 1.85], [s * 0.32, 1.55, 0]);
        // The beds are made.
        box(g, MAT.white, [0.48, 0.09, 1.75], [s * 0.32, 1.62, 0]);
        box(g, MAT.white, [0.4, 0.1, 0.34], [s * 0.32, 1.71, -0.66], [0.1, 0, 0]);
      }
      // A table under the drawn blind, and two glasses of tea in their holders.
      box(g, MAT.white, [0.55, 0.04, 0.5], [1.2, 0.78, -0.68]);
      rod(g, MAT.steel, v(1.2, 0, -0.85), v(1.2, 0.78, -0.85), 0.03);
      for (const z of [-0.8, -0.55]) { rod(g, MAT.steel, v(1.1, 0.8, z), v(1.1, 0.87, z), 0.045, 0.045, 10); rod(g, shine(0x7a3208, 0.7), v(1.1, 0.87, z), v(1.1, 0.93, z), 0.036, 0.036, 10); }
      box(g, MAT.white, [1.3, 0.85, 0.03], [2 - 0.6, 1.4, -0.92]);
      for (const dx of [-0.72, 0.72]) box(g, MAT.red, [0.2, 0.95, 0.06], [1.4 + dx, 1.4, -0.89]);
    },
    coach() { coach(g); },
    coachend() {
      // The end of a carriage around its open door, seen from the track.
      const m = new THREE.Group();
      for (const x of [-1.6, 1.6]) box(m, MAT.olive, [0.9, 3, 0.1], [x, 1.4, 0]);
      box(m, MAT.olive, [4.1, 0.55, 0.1], [0, 3.1 - 1.2 + 0.72, 0]);
      for (const x of [-1.75, 1.75]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), shine(0xff2a18, 1.8)); l.position.set(x, 2, 0.06); m.add(l); }
      for (const x of [-1.05, 1.05]) rod(m, MAT.steel, v(x, 0.2, 0.1), v(x, 1.7, 0.1), 0.025);
      m.position.z = 0.02;
      g.add(m);
    },
    waitbench() {
      for (let i = 0; i < 4; i++) box(g, MAT.bark, [2.2, 0.04, 0.12], [0, 0.46, -0.22 + i * 0.14]);
      for (const x of [-0.9, 0.9]) box(g, MAT.dark, [0.08, 0.45, 0.5], [x, 0.22, 0]);
      for (let i = 0; i < 3; i++) box(g, MAT.bark, [2.2, 0.1, 0.04], [0, 0.65 + i * 0.15, -0.3]);
    },
    clock() {
      // Without hands. Nobody took them, they are not on the ground.
      rod(g, MAT.dark, v(0, kit.ceiling, 0), v(0, 4.1, 0), 0.05);
      rod(g, MAT.dark, v(0, 3.5, -0.12), v(0, 3.5, 0.12), 0.66, 0.66, 26);
      const face = canvas(96, 96, (c) => { c.fillStyle = '#d8d2bc'; c.fillRect(0, 0, 96, 96); c.fillStyle = '#1c1a16'; for (let i = 0; i < 12; i++) { c.save(); c.translate(48, 48); c.rotate((i / 12) * 6.283); c.fillRect(-2, -42, 4, i % 3 ? 7 : 12); c.restore(); } c.beginPath(); c.arc(48, 48, 3, 0, 7); c.fill(); }, 92), m = new THREE.MeshBasicMaterial({ map: face, color: 0xb0b0a0 });
      for (const s of [0, Math.PI]) { const o = new THREE.Mesh(new THREE.CircleGeometry(0.58, 26), m); o.position.set(0, 3.5, s ? -0.13 : 0.13); o.rotation.y = s; g.add(o); }
    },
    speaker() {
      rod(g, MAT.steel, v(0, 0, 0), v(0, 4.4, 0), 0.07, 0.05, 8);
      for (const s of [-1, 1]) { rod(g, MAT.steel, v(0, 4.1, 0), v(s * 0.3, 4.15, 0), 0.05, 0.1, 10); rod(g, MAT.steel, v(s * 0.3, 4.15, 0), v(s * 0.75, 4.05, 0), 0.1, 0.34, 14).material = MAT.white; }
      // The end of the cable that is not connected to anything.
      rod(g, MAT.dark, v(0.06, 3.9, 0.05), v(0.12, 3.1, 0.1), 0.012, 0.012, 4);
    },
    frame() {
      // The levers that once pulled every set of points and every signal.
      box(g, MAT.dark, [3.4, 0.3, 0.8], [0, 0.15, 0]);
      for (let i = 0; i < 14; i++) { const x = -1.5 + i * 0.23, back = rnd() < 0.3 ? 0.35 : -0.12; rod(g, [MAT.red, MAT.blue, MAT.white, MAT.dark][i % 4], v(x, 0.3, 0), v(x, 1.2, back), 0.028, 0.022, 6); rod(g, MAT.steel, v(x, 1.2, back), v(x, 1.36, back * 1.15), 0.026, 0.026, 6); }
    },
    mouth() {
      // Daylight at the end of the tunnel. After so long in the dark it has no shape yet.
      const day = canvas(128, 96, (c, r) => { const s = c.createLinearGradient(0, 0, 0, 96); s.addColorStop(0, '#cfd6da'); s.addColorStop(0.62, '#b6bcb8'); s.addColorStop(0.66, '#6c7060'); s.addColorStop(1, '#4a4c40'); c.fillStyle = s; c.fillRect(0, 0, 128, 96); for (let i = 0; i < 40; i++) { const x = r() * 128, h = 10 + r() * 18; c.fillStyle = `rgba(70,74,66,${0.25 + r() * 0.4})`; c.fillRect(x, 62 - h, 1 + r(), h); } }, 93);
      flat(8, 6.4, new THREE.MeshBasicMaterial({ map: day, fog: false, color: new THREE.Color(1.15, 1.15, 1.15) }), [0, 3.2, 0.02]);
    },
    edge() { box(g, MAT.white, [size, 0.02, 0.35], [0, 0.01, 0]); },
    ring() {
      // The hatch between the rails.
      const r = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.11, 8, 30).rotateX(Math.PI / 2), MAT.concrete), hole = new THREE.Mesh(new THREE.CircleGeometry(0.95, 26), BLACK);
      r.position.y = 0.4; hole.rotation.x = -Math.PI / 2; hole.position.y = 0.3;
      rod(g, MAT.concrete, v(0, 0, 0), v(0, 0.42, 0), 1.16, 1.1, 30);
      g.add(r, hole);
    },
  };
  const draw = (DRAW as Partial<Record<string, () => void>>)[prop.kind];
  draw?.();
  return !!draw;
}
