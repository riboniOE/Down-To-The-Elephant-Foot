import type { Spot } from '../level/shapes';
import * as THREE from 'three';
import { groza, jarModel, kuvalda, samovar, skatert } from './arsenal';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAROUSEL, SWINGS, isEstate, type Entity, type Level, type YardThing } from '../level/city';
import { seeded } from '../random';
import { manhole } from '../sim/climb';
import type { PickupKind } from '../sim/world';
import { car } from './car';
import { FARTHEST } from './depth';
import { buildPlant } from './plant';
import { barrier, dome, horn, plug, stele, switchBox, turnAlong } from './visit';
import { YARD } from './yard';
import { crestTexture, grain, grimeTexture, mosaicTexture, signTexture, warningTexture } from './textures';

/** The plant is drawn this far away, whatever its real distance, so that it stays within sight. */
export const HORIZON = 640;
/** Things that never move are joined in squares of this size, and drawn within a distance the haze still lets through. */
const SQUARE = 120, LOST = 420;

const paint = (rgb: [number, number, number], seed: number) =>
  new THREE.MeshLambertMaterial({ map: grimeTexture(rgb, seed) });
export const glow = (color: number, strength = 1) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength) });

export const MAT = {
  rust: paint([112, 66, 42], 1),
  steel: paint([92, 96, 98], 2),
  dark: paint([34, 34, 36], 3),
  bark: paint([58, 48, 40], 4),
  yellow: paint([186, 142, 38], 5),
  bright: paint([226, 176, 26], 13),
  blue: paint([72, 98, 116], 6),
  olive: paint([84, 88, 56], 7),
  white: paint([176, 172, 158], 8),
  red: paint([140, 42, 34], 9),
  concrete: paint([108, 106, 98], 10),
};

export function box(
  parent: THREE.Object3D, material: THREE.Material, size: [number, number, number],
  at: [number, number, number], turn: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  m.position.set(...at);
  m.rotation.set(...turn);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function rod(parent: THREE.Object3D, material: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, sides = 6): THREE.Mesh {
  const d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), sides, 1, true), material);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true;
  parent.add(m);
  return m;
}
export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Joins everything that never moves into one mesh per material, which is far quicker to draw. */
export function freeze(group: THREE.Object3D): THREE.Group {
  group.updateMatrixWorld(true);
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const whole = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    whole.applyMatrix4(o.matrixWorld);
    const material = o.material as THREE.Material;
    byMaterial.set(material, [...(byMaterial.get(material) ?? []), whole]);
  });
  const out = new THREE.Group();
  for (const [material, parts] of byMaterial) {
    const m = new THREE.Mesh(mergeGeometries(parts), material);
    m.castShadow = m.receiveShadow = !(material instanceof THREE.MeshBasicMaterial);
    out.add(m);
  }
  return out;
}

/** The wheel of the Pripyat amusement park, which never opened: yellow tubs under canopies on heavy brown legs. */
export function ferrisWheel(): THREE.Group {
  const g = new THREE.Group();
  const R = 12, hub = 14.5, TUBS = 20;
  for (const z of [-0.9, 0.9]) {
    for (const [r, thick] of [[R, 0.09], [2.7, 0.2]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, thick, 4, 40), r < R ? MAT.rust : MAT.steel);
      ring.position.set(0, hub, z);
      ring.castShadow = true;
      g.add(ring);
    }
    for (const side of [-1, 1]) {
      rod(g, MAT.rust, v(side * 6, -0.5, z * 2.8), v(0, hub, z * 1.5), 0.42, 0.3, 4);
      rod(g, MAT.rust, v(side * 3.1, 7, z * 2.1), v(0, 4, z * 2.4), 0.13, 0.13, 4);
      box(g, MAT.concrete, [1.7, 0.9, 1.7], [side * 6, 0.1, z * 2.8]);
    }
    rod(g, MAT.rust, v(-3.2, 6.8, z * 2.1), v(3.2, 6.8, z * 2.1), 0.15, 0.15, 4);
  }
  rod(g, MAT.dark, v(0, hub, -1.7), v(0, hub, 1.7), 0.55, 0.55, 8);
  // The boarding platform and its rail.
  box(g, MAT.concrete, [13, 0.35, 3.4], [0, 0.1, 0]);
  for (const z of [-1.75, 1.75]) for (const y of [0.75, 1.2]) box(g, MAT.yellow, [9, 0.06, 0.06], [z, y, z]);
  for (let i = 0; i < TUBS; i++) {
    const a = (i / TUBS) * Math.PI * 2, x = Math.cos(a) * R, y = hub + Math.sin(a) * R;
    for (const z of [-0.9, 0.9]) rod(g, MAT.steel, v(0, hub, z), v(x, y, z), 0.05, 0.05, 3);
    rod(g, MAT.steel, v(x, y, -0.95), v(x, y, 0.95), 0.07, 0.07, 4);
    // Each one hangs a little differently: some bearings have seized.
    const tilt = Math.sin(i * 5.3) * 0.12, tub = new THREE.Group();
    tub.position.set(x, y, 0);
    tub.rotation.z = tilt;
    rod(tub, MAT.bright, v(0, -2.25, 0), v(0, -1.4, 0), 0.72, 0.95, 9);
    rod(tub, MAT.dark, v(0, -2.2, 0), v(0, -2.14, 0), 0.05, 0.62, 8);
    rod(tub, MAT.steel, v(0, -2.1, 0), v(0, -0.15, 0), 0.05, 0.05, 4);
    // The canopy is a deep round hood.
    rod(tub, MAT.bright, v(0, -0.62, 0), v(0, -0.12, 0), 1.05, 0.98, 9);
    rod(tub, MAT.bright, v(0, -0.12, 0), v(0, 0.12, 0), 0.98, 0.05, 9);
    g.add(tub);
  }
  return g;
}

function carousel(): THREE.Group {
  const g = new THREE.Group();
  rod(g, MAT.white, v(0, 0, 0), v(0, 4.6, 0), 0.5, 0.35, 8);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
    rod(g, i % 2 ? MAT.yellow : MAT.red, v(0, 4.4, 0), v(x * 5, 4.9, z * 5), 0.08);
    if (i % 4 === 3) continue;
    rod(g, MAT.steel, v(x * 4.9, 4.9, z * 4.9), v(x * 5.2, 1.3, z * 5.2), 0.03);
    box(g, i % 2 ? MAT.blue : MAT.yellow, [0.5, 0.08, 0.5], [x * 5.2, 1.2, z * 5.2]);
    box(g, i % 2 ? MAT.blue : MAT.yellow, [0.5, 0.5, 0.08], [x * 5.2, 1.45, z * 5.2 + 0.22]);
  }
  return g;
}

/** The swing boats: two frames, with one boat still hanging. */
function swingBoats(): THREE.Group {
  const g = new THREE.Group();
  for (const z of [-2.2, 2.2]) {
    for (const x of [-1.7, 1.7]) rod(g, MAT.rust, v(x, -0.4, z), v(0, 5.2, z), 0.12, 0.1, 5);
    rod(g, MAT.rust, v(-0.9, 2.5, z), v(0.9, 2.5, z), 0.07, 0.07, 4);
  }
  rod(g, MAT.rust, v(0, 5.2, -3), v(0, 5.2, 3), 0.13, 0.13, 6);
  // The wheels that the boats hung from.
  for (const z of [-1.1, 1.1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 4, 12), MAT.dark);
    ring.position.set(0, 5.5, z);
    g.add(ring);
  }
  for (const s of [-1, 1]) rod(g, MAT.steel, v(0, 5.2, 1.1), v(0.5 + s * 1.2, 1.5, 1.1), 0.04, 0.04, 4);
  box(g, MAT.bright, [2.6, 0.45, 0.95], [0.6, 1.2, 1.1], [0, 0, 0.1]);
  for (const s of [-1, 1]) box(g, MAT.red, [0.7, 0.4, 0.9], [0.6 + s * 1.5, 1.42 + s * 0.13, 1.1], [0, 0, 0.1 + s * 0.6]);
  // The other one lies where it fell.
  box(g, MAT.bright, [2.6, 0.45, 0.95], [-0.7, 0.2, -1.3], [0.5, 0.4, 0.15]);
  return g;
}

function bumperCar(material: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  box(g, MAT.dark, [1.3, 0.25, 2], [0, 0.2, 0]);
  box(g, material, [1.15, 0.45, 1.8], [0, 0.5, 0]);
  box(g, MAT.dark, [0.8, 0.3, 0.8], [0, 0.66, 0.1]);
  rod(g, MAT.steel, v(0, 0.6, 0.8), v(0, 2.6, 0.9), 0.03);
  return g;
}

/** A Soviet telephone booth with its glass gone. */
function phoneBooth(): THREE.Group {
  const g = new THREE.Group();
  box(g, MAT.red, [0.95, 0.14, 0.95], [0, 2.3, 0]);
  box(g, MAT.concrete, [1, 0.2, 1], [0, 0, 0]);
  for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) box(g, MAT.red, [0.08, 2.2, 0.08], [x, 1.2, z]);
  for (const x of [-0.42, 0.42]) box(g, MAT.red, [0.05, 0.7, 0.8], [x, 0.45, 0]);
  box(g, MAT.steel, [0.32, 0.45, 0.16], [0, 1.45, -0.36]);
  box(g, MAT.red, [0.8, 2.1, 0.05], [0, 1.2, -0.43]);
  return g;
}

function bench(): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-0.8, 0.8]) box(g, MAT.concrete, [0.14, 0.6, 0.5], [x, 0.2, 0]);
  for (const z of [-0.16, 0.02, 0.2]) box(g, MAT.blue, [2, 0.05, 0.13], [0, 0.52, z]);
  for (const y of [0.78, 0.96]) box(g, MAT.blue, [2, 0.12, 0.05], [0, y, -0.26], [-0.15, 0, 0]);
  return g;
}

function bin(): THREE.Group {
  const g = new THREE.Group();
  rod(g, MAT.concrete, v(0, -0.1, 0), v(0, 0.75, 0), 0.24, 0.34, 7);
  return g;
}

function letterbox(): THREE.Group {
  const g = new THREE.Group();
  box(g, MAT.steel, [0.1, 1.2, 0.1], [0, 0.5, 0]);
  box(g, MAT.blue, [0.5, 0.65, 0.32], [0, 1.35, 0]);
  box(g, MAT.white, [0.36, 0.05, 0.02], [0, 1.52, 0.17]);
  return g;
}

function trafficLight(): THREE.Group {
  const g = new THREE.Group();
  rod(g, MAT.white, v(0, -0.2, 0), v(0, 3.1, 0), 0.08, 0.07, 6);
  box(g, MAT.dark, [0.34, 0.95, 0.26], [0, 3.4, 0.06]);
  [MAT.red, MAT.yellow, MAT.olive].forEach((m, i) => box(g, m, [0.2, 0.2, 0.05], [0, 3.7 - i * 0.3, 0.2]));
  return g;
}

function lampPost(): THREE.Group {
  const g = new THREE.Group();
  rod(g, MAT.concrete, v(0, -0.3, 0), v(0, 7, 0), 0.16, 0.1);
  rod(g, MAT.steel, v(0, 6.9, 0), v(1.7, 7.3, 0), 0.06);
  box(g, MAT.steel, [0.7, 0.16, 0.3], [1.9, 7.3, 0]);
  return g;
}

/** One of the masts for the flags of the first of May. */
function flagpole(): THREE.Group {
  const g = new THREE.Group();
  box(g, MAT.concrete, [0.7, 0.5, 0.7], [0, 0, 0]);
  rod(g, MAT.white, v(0, 0, 0), v(0, 9.5, 0), 0.055, 0.035, 6);
  box(g, MAT.rust, [0.14, 0.14, 0.14], [0, 9.5, 0]);
  return g;
}

/** A city bus with its windows gone. Buses like these took the people of Pripyat away. */
function bus(rnd: () => number): THREE.Group {
  const g = new THREE.Group(), body = rnd() < 0.6 ? MAT.yellow : MAT.white;
  box(g, body, [2.5, 1, 9.2], [0, 0.95, 0]);
  box(g, body, [2.5, 0.35, 9.2], [0, 2.75, 0]);
  box(g, MAT.white, [2.3, 0.1, 8.8], [0, 2.95, 0]);
  box(g, MAT.dark, [2.3, 1.2, 8.9], [0, 2, 0]);
  for (let i = 0; i <= 7; i++) for (const x of [-1.22, 1.22]) box(g, body, [0.08, 1.2, 0.14], [x, 2, -4.5 + i * 1.286]);
  for (const x of [-1.15, 0, 1.15]) for (const z of [-4.55, 4.55]) box(g, body, [0.12, 1.2, 0.1], [x, 2, z]);
  box(g, MAT.rust, [2.54, 0.16, 9.24], [0, 0.55, 0]);
  for (const z of [-3.4, 3.6]) box(g, MAT.dark, [0.06, 2, 0.95], [-1.25, 1.6, z]);
  for (const x of [-0.85, 0.85]) box(g, MAT.steel, [0.3, 0.3, 0.06], [x, 0.9, 4.62]);
  wheels(g, 1.05, [-1.9, 2.29], 0.48);
  return g;
}

/** An army lorry with bows for a canvas that has rotted away. */
export function truck(): THREE.Group {
  const g = new THREE.Group();
  box(g, MAT.olive, [2.2, 1.1, 1.5], [0, 1.75, 1.5]);
  box(g, MAT.dark, [2.05, 0.5, 1.52], [0, 1.98, 1.52]);
  box(g, MAT.olive, [2.2, 0.12, 1.5], [0, 2.32, 1.5]);
  box(g, MAT.olive, [1.5, 0.8, 1.2], [0, 1.3, 2.75]);
  box(g, MAT.steel, [2.2, 0.2, 0.15], [0, 0.75, 3.4]);
  for (const x of [-0.85, 0.85]) box(g, MAT.white, [0.26, 0.26, 0.06], [x, 1.25, 3.3]);
  box(g, MAT.rust, [2.4, 0.16, 4.1], [0, 1.15, -1.35]);
  for (const x of [-1.16, 1.16]) box(g, MAT.olive, [0.08, 0.6, 4.1], [x, 1.5, -1.35]);
  for (const z of [-3.36, 0.66]) box(g, MAT.olive, [2.4, 0.6, 0.08], [0, 1.5, z]);
  for (const z of [-3.2, -2, -0.7, 0.5]) {
    for (const x of [-1.1, 1.1]) box(g, MAT.steel, [0.05, 1.2, 0.05], [x, 2.2, z]);
    box(g, MAT.steel, [2.2, 0.05, 0.05], [0, 2.8, z]);
  }
  wheels(g, 0.95, [-2.6, -1.3, 2.3], 0.52);
  g.scale.set(1.04, 1, 1.02);
  return g;
}

/** A fire engine of the eighties, with its ladder on the roof. */
export function fireEngine(): THREE.Group {
  const g = new THREE.Group();
  box(g, MAT.red, [2.3, 1.2, 1.9], [0, 1.7, 2.2]);
  box(g, MAT.dark, [2.15, 0.6, 1.92], [0, 2, 2.22]);
  box(g, MAT.red, [2.3, 0.14, 1.9], [0, 2.4, 2.2]);
  box(g, MAT.white, [2.34, 0.18, 6], [0, 1.45, 0.1]);
  box(g, MAT.red, [2.3, 1.5, 4.6], [0, 1.75, -1.1]);
  box(g, MAT.red, [1.6, 0.8, 0.7], [0, 1.25, 3.4]);
  box(g, MAT.steel, [2.4, 0.22, 0.14], [0, 0.75, 3.8]);
  for (const x of [-0.8, 0.8]) box(g, MAT.white, [0.28, 0.28, 0.06], [x, 1.2, 3.77]);
  for (const x of [-1.17, 1.17]) for (const z of [-2.6, -1.1, 0.4]) box(g, MAT.steel, [0.04, 0.9, 1.2], [x, 1.8, z]);
  for (const x of [-0.45, 0.45]) box(g, MAT.steel, [0.08, 0.1, 5.4], [x, 2.75, -0.6]);
  for (let i = 0; i < 9; i++) box(g, MAT.steel, [0.9, 0.05, 0.06], [0, 2.75, -3.1 + i * 0.62]);
  for (const x of [-0.6, 0.6]) rod(g, MAT.blue, v(x, 2.45, 2.3), v(x, 2.75, 2.3), 0.13, 0.1, 8);
  // One hose is still coupled.
  rod(g, MAT.white, v(1.1, 0.9, -3.2), v(1.5, 0.1, -4.4), 0.07, 0.07, 5);
  rod(g, MAT.white, v(1.5, 0.06, -4.4), v(0.4, 0.06, -7.6), 0.07, 0.07, 5);
  wheels(g, 1, [-2.5, -1.4, 2.3], 0.52);
  g.scale.set(1.06, 1.05, 1.05);
  return g;
}

/** One of the transformers that took the plant's current out into the country. */
export function transformer(): THREE.Group {
  const g = new THREE.Group();
  box(g, MAT.concrete, [4.4, 0.5, 7.6], [0, 0, 0]);
  box(g, MAT.steel, [2.4, 3, 5.4], [0, 1.75, 0]);
  for (const x of [-1.6, 1.6]) for (let i = 0; i < 9; i++) box(g, MAT.steel, [0.7, 2.4, 0.14], [x, 1.7, -2.4 + i * 0.6]);
  rod(g, MAT.steel, v(0, 4, -2.4), v(0, 4, 1.6), 0.45, 0.45, 9);
  for (const z of [-1.6, 0, 1.6]) for (let i = 0; i < 4; i++) rod(g, i % 2 ? MAT.white : MAT.rust, v(0.7, 3.2 + i * 0.4, z), v(0.8, 3.6 + i * 0.4, z), 0.24, 0.16, 7);
  return g;
}

function wheels(g: THREE.Group, x: number, along: number[], r: number): void {
  for (const s of [-x, x]) for (const z of along) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.32, 10), MAT.dark);
    w.rotation.z = Math.PI / 2;
    // The tyres are flat.
    w.position.set(s, r - 0.08, z);
    g.add(w);
  }
}

function bogies(g: THREE.Group): void {
  box(g, MAT.dark, [2.5, 0.3, 13.6], [0, 1.2, 0]);
  for (const z of [-4.6, 4.6]) {
    box(g, MAT.rust, [2, 0.4, 2.6], [0, 0.85, z]);
    for (const x of [-0.8, 0.8]) for (const dz of [-0.9, 0.9]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 8), MAT.dark);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.72, z + dz);
      g.add(w);
    }
  }
}

export function boxcar(): THREE.Group {
  const g = new THREE.Group();
  bogies(g);
  box(g, MAT.rust, [3.1, 3.05, 13.8], [0, 2.87, 0]);
  box(g, MAT.dark, [2.5, 0.34, 13.9], [0, 4.55, 0]);
  for (const x of [-1.57, 1.57]) {
    box(g, MAT.red, [0.08, 2.5, 2.4], [x, 2.7, 0]);
    for (const z of [-6.4, -4.3, -2.2, 2.2, 4.3, 6.4]) box(g, MAT.rust, [0.1, 3.05, 0.14], [x, 2.87, z]);
  }
  return g;
}

function tanker(): THREE.Group {
  const g = new THREE.Group();
  bogies(g);
  for (const [a, b, r0, r1] of [[-6, 6, 1.4, 1.4], [-6.4, -6, 0.9, 1.4], [6, 6.4, 1.4, 0.9]]) rod(g, MAT.steel, v(0, 2.75, a), v(0, 2.75, b), r0, r1, 12);
  for (const z of [-6.42, 6.42]) box(g, MAT.steel, [1.3, 1.3, 0.06], [0, 2.75, z]);
  for (const z of [-3.5, 3.5]) rod(g, MAT.rust, v(0, 2.75, z - 0.1), v(0, 2.75, z + 0.1), 1.44, 1.44, 12);
  rod(g, MAT.steel, v(0, 4, 0), v(0, 4.5, 0), 0.5, 0.5, 8);
  return g;
}

/** One of the towers that carried the plant's power to the country. */
export function pylon(): THREE.Group {
  const g = new THREE.Group(), at = (y: number) => 3.2 * (1 - y / 34) + 0.5;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [x, z] of corners) rod(g, MAT.steel, v(x * at(0), -1, z * at(0)), v(x * 0.5, 32, z * 0.5), 0.16, 0.1, 4);
  for (let y = 0; y < 30; y += 5) corners.forEach(([x, z], i) => {
    const [p, q] = corners[(i + 1) % 4], a = at(y), b = at(y + 5);
    rod(g, MAT.steel, v(x * a, y, z * a), v(p * b, y + 5, q * b), 0.06, 0.06, 3);
    rod(g, MAT.steel, v(p * a, y, q * a), v(x * b, y + 5, z * b), 0.06, 0.06, 3);
  });
  for (const [y, wide] of [[20, 5], [25, 7], [30, 4.4]]) {
    for (const z of [-0.5, 0.5]) rod(g, MAT.steel, v(-wide, y, 0), v(wide, y, z), 0.09, 0.09, 3);
    rod(g, MAT.steel, v(-wide, y, 0), v(0, y + 2, 0), 0.06, 0.06, 3);
    rod(g, MAT.steel, v(wide, y, 0), v(0, y + 2, 0), 0.06, 0.06, 3);
    // Broken wires hang down where they were cut.
    for (const x of [-wide, wide]) rod(g, MAT.dark, v(x, y, 0), v(x + 0.6, y - 4 - (y % 3) * 3, 0.8), 0.04, 0.02, 3);
  }
  return g;
}

/** Two wide pipes on low supports, which carried hot water from the plant to the city. */
function heatingMain(level: Level): THREE.Group {
  const g = new THREE.Group(), stops = level.source.pipe!;
  const point = (i: number, side: number) => {
    const { at: [x, z], y } = stops[i];
    return v(x, level.ground.at(x, z) + y, z + side);
  };
  for (const side of [-0.65, 0.65]) for (let i = 1; i < stops.length; i++) {
    const a = point(i - 1, side), b = point(i, side), n = Math.max(1, Math.round(a.distanceTo(b) / 8));
    for (let k = 0; k < n; k++) {
      const p = a.clone().lerp(b, k / n), q = a.clone().lerp(b, (k + 1) / n);
      // The tin around the insulation has come off here and there.
      const bare = Math.sin(k * 7.7 + i * 3 + side) > 0.72;
      rod(g, bare ? MAT.rust : MAT.steel, p, q, bare ? 0.38 : 0.55, bare ? 0.38 : 0.55, 9);
      if (side > 0) box(g, MAT.concrete, [0.5, p.y - level.ground.at(p.x, p.z) - 0.3, 2.2], [p.x, (p.y + level.ground.at(p.x, p.z)) / 2 - 0.35, p.z - side]);
    }
  }
  return g;
}

/** A manhole: the ring around it, and the dark in it. */
function hatch(): THREE.Group {
  const g = new THREE.Group();
  rod(g, MAT.concrete, v(0, -0.4, 0), v(0, 0.45, 0), 1.12, 1.12, 24);
  const top = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.12, 24).rotateX(-Math.PI / 2).translate(0, 0.452, 0), MAT.concrete);
  // The ground is not cut open. The wall inside goes from grey to black within a hand's breadth, and below that is only black.
  const wall = new THREE.CylinderGeometry(0.97, 0.97, 0.42, 24, 3, true).translate(0, 0.24, 0), y = wall.getAttribute('position'), shade = new Float32Array(y.count * 3);
  for (let i = 0; i < y.count; i++) shade.fill(0.16 * Math.max(0, (y.getY(i) - 0.1) / 0.35) ** 2, i * 3, i * 3 + 3);
  wall.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  const dark = new THREE.Mesh(new THREE.CircleGeometry(0.97, 24).rotateX(-Math.PI / 2).translate(0, 0.05, 0), new THREE.MeshBasicMaterial({ color: 0, fog: false }));
  g.add(top, dark, new THREE.Mesh(wall, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  return g;
}

/** The iron lid of a manhole. With a `motor` there is an arm that can drag it aside. */
export function buildLid(motor: boolean): THREE.Group {
  const g = new THREE.Group(), lid = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.1, 28), MAT.rust);
  plate.castShadow = plate.receiveShadow = true;
  lid.add(plate);
  for (let i = -3; i <= 3; i++) { const l = 1.8 * Math.sqrt(1 - (i / 4) ** 2); box(lid, MAT.steel, [0.06, 0.03, l], [i * 0.24, 0.06, 0]); box(lid, MAT.steel, [l, 0.03, 0.06], [0, 0.06, i * 0.24]); }
  for (const z of [-0.5, 0.5]) box(lid, MAT.dark, [0.3, 0.1, 0.07], [0, 0.1, z]);
  g.add(lid);
  g.userData.lid = lid;
  if (motor) {
    box(g, MAT.concrete, [1.1, 0.5, 0.8], [2.6, 0.2, -1.25]);
    box(g, MAT.olive, [0.8, 0.7, 0.6], [2.6, 0.8, -1.25]);
    rod(g, MAT.steel, v(2.2, 0.8, -1.25), v(1.7, 0.8, -1.25), 0.16, 0.12, 10);
    for (const x of [2.35, 2.5, 2.65, 2.8]) box(g, MAT.dark, [0.05, 0.72, 0.64], [x, 0.8, -1.25]);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), glow(0xff3a20, 1.6));
    lamp.position.set(2.6, 1.24, -1.25);
    g.add(lamp);
    g.userData.lamp = lamp.material;
  }
  return g;
}

/** Moves the lid: 0 is shut, 1 lies beside the hole. It is lifted a little before it slides. */
export function poseLid(g: THREE.Group, open: number): void {
  const lid = g.userData.lid as THREE.Group, slide = Math.max(0, (open - 0.14) / 0.86), tip = Math.min(1, slide * 1.2);
  lid.position.set(slide * 1.72, 0.5 + Math.min(1, open * 7) * 0.1 - Math.max(0, slide - 0.6) * 0.55, slide * 0.25);
  lid.rotation.z = -Math.min(1, open * 7) * 0.07 * (1 - tip) - Math.max(0, slide - 0.6) * 1.1;
  (g.userData.lamp as THREE.MeshBasicMaterial | undefined)?.color.setHex(open >= 1 ? 0x50ff80 : open > 0 ? 0xffa030 : 0xff3a20).multiplyScalar(1.6);
}

/** Where this chapter has a manhole, if it has one. */
export function manholeOf({ drain, climbs, start }: Level['source']): [number, number] | null { return drain ?? (climbs ? manhole(start) : null); }

/** Reactor four on the horizon: where the story leads. */
function powerPlant(): THREE.Group {
  const g = new THREE.Group();
  const far = (hex: number) => new THREE.MeshBasicMaterial({ color: hex, fog: false });
  const body = far(0x4a4034), shade = far(0x3a322a), pale = far(0x77664e), red = far(0x6b2f22);
  const b = (m: THREE.Material, s: [number, number, number], p: [number, number, number]) => {
    const mesh = box(g, m, s, p);
    mesh.castShadow = mesh.receiveShadow = false;
  };
  const light = far(0x5a4d3d);
  // The turbine hall runs along the back, with the older reactors at its far end.
  b(body, [150, 26, 30], [-60, 13, 0]);
  for (let i = 0; i < 12; i++) b(shade, [1.6, 25, 1], [-130 + i * 9.4, 12.5, 15.2]);
  b(light, [150, 1.4, 31], [-60, 26, 0]);
  b(shade, [34, 20, 26], [-96, 34, -4]);
  b(red, [3, 34, 3], [-96, 58, -4]);
  // The steel and concrete shelter that was thrown over reactor four: steps, a buttressed wall and a leaning roof.
  b(shade, [60, 44, 34], [0, 22, 0]);
  b(body, [42, 58, 30], [4, 29, -2]);
  b(light, [44, 1.6, 31], [4, 58, -2]);
  b(shade, [16, 50, 36], [34, 22, 0]);
  for (let i = 0; i < 4; i++) b(i % 2 ? body : light, [58 - i * 5, 9, 5], [2, 5 + i * 10, 26 - i * 3]);
  for (let i = 0; i < 9; i++) b(shade, [1.6, 40, 3], [-24 + i * 6.6, 20, 27.5 - i * 0.1]);
  for (let i = 0; i < 6; i++) b(light, [1.2, 14, 1], [-12 + i * 6.4, 51, 13.4]);
  // Cranes that were left where they stood.
  for (const [x, y, reach] of [[58, 70, 26], [-46, 54, -20]]) {
    b(shade, [2, y, 2], [x, y / 2, 8]);
    b(shade, [Math.abs(reach) * 1.5, 1.4, 1.4], [x + reach * 0.45, y, 8]);
    b(shade, [0.5, 16, 0.5], [x + reach, y - 8, 8]);
  }
  // The striped ventilation stack in its frame.
  for (let i = 0; i < 10; i++) b(i % 2 ? pale : red, [7, 8, 7], [-16, 62 + i * 8, 0]);
  for (const x of [-22, -10]) b(shade, [1.2, 62, 1.2], [x, 88, 0]);
  for (let i = 0; i < 5; i++) b(shade, [14, 1, 9], [-16, 62 + i * 14, 0]);
  return g;
}

export const SKY_VERTEX = `varying vec3 dir; void main() {
  dir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); ${FARTHEST} }`;
export const SKY_FRAGMENT = `varying vec3 dir; uniform float time; uniform float flash; uniform float dark; uniform vec2 reactor; uniform float aside; uniform float yellow;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float scatter(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(dir);
  float h = max(d.y, 0.0);
  vec3 c = mix(vec3(0.36, 0.23, 0.10), vec3(0.075, 0.09, 0.085), smoothstep(0.0, 0.55, h));
  // Turned so that the reactor is straight ahead, at minus z.
  vec2 r = vec2(dot(d.xz, vec2(-reactor.y, reactor.x)), -dot(d.xz, reactor));
  float glow = max(dot(vec3(r.x, d.y, r.y), normalize(vec3(0.0, 0.16, -1.0))), 0.0);
  c += vec3(0.42, 0.20, 0.05) * pow(glow, 7.0);
  vec2 p = d.xz / (h + 0.16) * 1.3 + time * 0.008;
  float cloud = noise(p) * 0.55 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1) * 0.15;
  c = mix(c, c * 0.4 + vec3(0.02, 0.025, 0.02), smoothstep(0.42, 0.75, cloud) * smoothstep(0.02, 0.2, h));
  // On the night of the accident the sky was clear and black, and lit from below.
  vec3 stars = vec3(step(0.9975, scatter(floor(d.xz / (h + 0.3) * 170.0)))) * 0.5 * smoothstep(0.1, 0.4, h);
  c = mix(c, vec3(0.012, 0.02, 0.034) + stars + vec3(0.30, 0.13, 0.05) * pow(glow, 5.0), dark);
  // A pale column stands over the reactor.
  float beam = exp(-pow((r.x / max(-r.y, 0.05) + aside) * 34.0, 2.0)) * step(r.y, 0.0) * (1.0 - h);
  c += mix(vec3(0.10, 0.22, 0.08), vec3(0.10, 0.18, 0.26), dark) * beam * (0.7 + 0.3 * noise(vec2(d.y * 14.0 - time * 0.6, 0.0))) * (1.0 + flash * 3.0);
  // On the way out the light turns yellow.
  c = mix(c, c * vec3(1.35, 1.12, 0.55) + vec3(0.06, 0.045, 0.0), yellow);
  gl_FragColor = vec4(c, 1.0); }`;

/** Places of one kind of thing that the map knows about. */
const map = (level: Level, kind: string) => level.marks.filter((m) => m.kind === kind).map((m) => m.at);

export interface Scenery {
  update(time: number, camera: THREE.Vector3): void;
  /** 0 by day, 1 in the night of the accident. */
  dark: number;
  /** How far the light has turned yellow, 0 to 1. */
  yellow?: number;
  /** No ash in the air, for a camera that sits inside a cabin. */
  still?: boolean;
  /** Lights the reactor's column for a moment. */
  flash(): void;
}

/** `floor` tells how high a thing has to stand. */
export function buildScenery(level: Level, scene: THREE.Scene, floor: (x: number, z: number) => number): Scenery {
  const rnd = seeded(12);
  const flickers: THREE.PointLight[] = [];
  const flames: THREE.Mesh[] = [];

  const still = new THREE.Group();
  /** What is only drawn within some distance of the viewer. */
  const parts: { x: number; z: number; far: number; o: THREE.Object3D }[] = [];
  const place = (o: THREE.Object3D, e: { x: number; z: number }, turn = 0, y = floor(e.x, e.z)) => {
    o.position.set(e.x, y, e.z);
    o.rotation.y = turn;
    still.add(o);
  };
  /** As `place`, but leaning with the slope of the ground. */
  const lay = (o: THREE.Object3D, e: { x: number; z: number }, turn: number, reach = 1) => {
    place(o, e);
    // A bridge is level, whatever the ground does underneath.
    const n = floor(e.x, e.z) > level.ground.at(e.x, e.z) + 1 ? { x: 0, y: 1, z: 0 } : level.ground.normal(e.x, e.z, reach);
    o.quaternion.setFromUnitVectors(v(0, 1, 0), v(n.x, n.y, n.z)).multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), turn));
  };
  const lamp = (x: number, y: number, z: number, color: number, power: number, range: number) => {
    const l = new THREE.PointLight(color, power, range);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };

  const trefoil = new THREE.MeshLambertMaterial({ map: warningTexture(), side: THREE.DoubleSide });
  for (const e of level.entities) {
    if (e.kind === 'car') lay(car(rnd, isEstate(e.x, e.z)), e, e.turn, 2);
    if (e.kind === 'bus') lay(bus(rnd), e, e.turn, 3);
    if (e.kind === 'truck') lay(truck(), e, e.turn, 2.4);
    if (e.kind === 'engine') lay(fireEngine(), e, e.turn, 2.4);
    if (e.kind === 'transformer') place(transformer(), e, e.turn);
    if (e.kind === 'wagon') place(boxcar(), e, e.turn);
    if (e.kind === 'phone') place(phoneBooth(), e, e.turn);
    if (e.kind === 'bench') lay(bench(), e, e.turn);
    if (e.kind === 'bin') lay(bin(), e, e.turn);
    if (e.kind === 'letterbox') place(letterbox(), e, e.turn);
    if (e.kind === 'warning') {
      const g = new THREE.Group();
      rod(g, MAT.rust, v(0, -0.3, -0.04), v(0, 1.5, -0.04), 0.04);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), trefoil);
      m.position.y = 1.45;
      g.add(m);
      place(g, e, e.turn);
    }
    if (e.kind === 'flagpole') place(flagpole(), e, e.turn);
    if (e.kind === 'signal') place(trafficLight(), e, e.turn);
    if (e.kind === 'fallen') {
      const post = new THREE.Group(), fallen = lampPost();
      fallen.rotation.set(0, 0, Math.PI / 2 - 0.02);
      fallen.position.y = 0.2;
      post.add(fallen);
      lay(post, e, e.turn, 2.5);
    }
    if (e.kind === 'barrel') {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10), MAT.rust);
      b.position.y = 0.55;
      g.add(b);
      place(g, e);
      for (let i = 0; i < 5; i++) {
        const f = new THREE.Mesh(new THREE.TetrahedronGeometry(0.26), glow(i % 2 ? 0xff7a1c : 0xffc04a, 1.8));
        f.position.set(e.x + (rnd() - 0.5) * 0.4, 0, e.z + (rnd() - 0.5) * 0.4);
        scene.add(f);
        f.userData.base = floor(e.x, e.z);
        flames.push(f);
      }
      flickers.push(lamp(e.x, floor(e.x, e.z) + 2, e.z, 0xff8a3a, 45, 22));
    }
    if (e.kind === 'note') {
      const g = new THREE.Group();
      rod(g, MAT.steel, v(0, 0, 0), v(0, 1.1, 0), 0.06);
      const paper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.55), glow(0xe8dcb0, 0.8));
      paper.position.y = 1.15;
      paper.rotation.set(0.35, 0.5, 0);
      g.add(paper);
      place(g, e, 0, e.y);
    }
    if (e.kind in YARD) place(YARD[e.kind as YardThing](rnd), e, e.turn);
  }
  const { wheel } = level.source;
  if (wheel) place(ferrisWheel(), { x: wheel.at[0], z: wheel.at[1] }, wheel.turn);
  if (wheel) place(carousel(), CAROUSEL);
  if (wheel) place(swingBoats(), SWINGS, wheel.turn);
  if (wheel) [MAT.red, MAT.yellow, MAT.blue, MAT.red, MAT.yellow, MAT.blue].forEach((m, i) => {
    const along = (i - 2.5) * 3.7, out = (i % 3 - 1) * 2.6;
    place(bumperCar(m), { x: -128.2 + along * 0.494 + out * 0.87, z: -115 + along * 0.87 - out * 0.494 }, i * 1.9);
  });

  // The arms on the roofs, and the frames that hold the big letters.
  const arms = new THREE.MeshLambertMaterial({ map: crestTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
  for (const c of level.crests) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), arms);
    m.position.set(c.x, c.y, c.z);
    m.rotation.y = c.turn;
    scene.add(m);
    for (const s of [-2, 2]) rod(still, MAT.steel, v(c.x + Math.cos(c.turn) * s, c.y - 4, c.z - Math.sin(c.turn) * s), v(c.x + Math.cos(c.turn) * s, c.y + 1.5, c.z - Math.sin(c.turn) * s), 0.1);
  }
  for (const c of level.mosaics) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6), new THREE.MeshLambertMaterial({ map: mosaicTexture(), alphaTest: 0.5 }));
    m.position.set(c.x, c.y, c.z);
    m.rotation.y = c.turn;
    m.receiveShadow = true;
    scene.add(m);
  }
  for (const s of level.signs) {
    if (!s.dark || s.lines.length > 1) continue;
    const y = (s.base ?? floor(...s.at)) + s.y, dx = Math.cos(s.turn), dz = -Math.sin(s.turn), n = Math.round(s.width / 2.5);
    const at = (along: number, up: number) => v(s.at[0] + dx * along - Math.sin(s.turn) * 0.25, y + up, s.at[1] + dz * along - Math.cos(s.turn) * 0.25);
    for (const up of [-s.height * 0.36, s.height * 0.3]) rod(still, MAT.rust, at(-s.width / 2, up), at(s.width / 2, up), 0.05, 0.05, 4);
    for (let i = 0; i <= n; i++) rod(still, MAT.rust, at((i / n - 0.5) * s.width, -s.height / 2 - 1), at((i / n - 0.5) * s.width, s.height * 0.4), 0.05, 0.05, 4);
  }
  for (const d of map(level, 'pylon')) place(pylon(), { x: d[0], z: d[1] }, 0.4);
  if (level.source.pipe) still.add(...heatingMain(level).children);
  const { stele: stone, barriers = [], escape } = level.source;
  if (stone) place(stele(), { x: stone.at[0], z: stone.at[1] }, stone.turn, level.ground.at(...stone.at));
  for (const [a, b] of barriers) place(barrier(Math.hypot(b[0] - a[0], b[1] - a[1])), { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2 }, turnAlong(a, b));
  if (escape) place(switchBox(), { x: escape.box.at[0], z: escape.box.at[1] }, escape.box.turn);
  const hole = manholeOf(level.source);
  if (hole) place(hatch(), { x: hole[0], z: hole[1] });
  if (hole && escape) place(plug(), { x: hole[0], z: hole[1] }, 0.4);
  // Block Four is entered from the same kind of shaft, which stands open.
  else if (level.source.carried) {
    const g = hatch(), lid = buildLid(false), [x, z] = manhole(level.start);
    poseLid(lid, 1);
    g.add(lid);
    place(g, { x, z });
  }
  const squares = new Map<string, THREE.Group>();
  for (const o of [...still.children]) {
    const at = [o.position.x, o.position.z].map((n) => Math.floor(n / SQUARE)), key = at.join('/');
    if (!squares.has(key)) squares.set(key, new THREE.Group());
    squares.get(key)!.add(o);
  }
  for (const [key, group] of squares) {
    const [x, z] = key.split('/').map((n) => (Number(n) + 0.5) * SQUARE), o = freeze(group);
    parts.push({ x, z, far: LOST + SQUARE, o });
    scene.add(o);
  }

  // Street lamps are one shape, repeated.
  const repeat = (shape: THREE.Group, list: Entity[]) => {
    const models = freeze(shape).children as THREE.Mesh[], groups = new Map<string, Entity[]>(), o = new THREE.Object3D();
    for (const e of list) {
      const key = `${Math.floor(e.x / SQUARE / 2)}/${Math.floor(e.z / SQUARE / 2)}`;
      groups.set(key, [...groups.get(key) ?? [], e]);
    }
    for (const mine of groups.values()) for (const part of models) {
      const m = new THREE.InstancedMesh(part.geometry, part.material, mine.length);
      mine.forEach((e, i) => {
        o.position.set(e.x, level.ground.at(e.x, e.z), e.z);
        o.rotation.set(Math.sin(e.x) * 0.04, e.turn, Math.cos(e.z) * 0.05);
        o.scale.setScalar(e.size);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.castShadow = m.receiveShadow = true;
      m.computeBoundingSphere();
      const { center: { x, z }, radius } = m.boundingSphere!;
      parts.push({ x, z, far: LOST + radius, o: m });
      scene.add(m);
    }
  };
  repeat(lampPost(), level.entities.filter((e) => e.kind === 'lamp'));
  repeat(horn(), level.entities.filter((e) => e.kind === 'horn'));
  repeat(boxcar(), level.entities.filter((e) => e.kind === 'boxcar'));
  repeat(tanker(), level.entities.filter((e) => e.kind === 'tanker'));

  // The sick light above the sludge and at the bottom of the stairs.
  lamp(level.exit.x, level.door.base + (level.source.drain ? 0.9 : -0.8), level.exit.z, 0x9dff5a, 14, 9);
  const [pool] = level.source.radiation;
  if (level.source.sludge.length) lamp(pool.at[0], floor(...pool.at) + 1.8, pool.at[1], 0x9dff3a, 60, 28);

  for (const s of level.signs) {
    const paper = s.board ? '#2f4a52' : null;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(s.width, s.height),
      new THREE.MeshBasicMaterial({
        map: signTexture(s.lines, s.ink ?? (s.dark ? '#3a1710' : '#f4ead0'), paper, 1024, Math.round((1024 * s.height) / s.width), s.italic),
        color: paper ? 0x808080 : 0xb0a890, transparent: !paper, side: paper ? THREE.DoubleSide : THREE.FrontSide,
      }),
    );
    m.position.set(s.at[0], (s.base ?? floor(...s.at)) + s.y, s.at[1]);
    m.rotation.set(0, s.turn, s.lean ? s.lean * 0.12 : 0, 'YXZ');
    parts.push({ x: s.at[0], z: s.at[1], far: 40 + s.height * 160, o: m });
    scene.add(m);
    if (s.board) for (const x of [-s.width / 2 + 0.3, s.width / 2 - 0.3]) {
      box(m, MAT.steel, [0.14, s.y + s.height / 2, 0.14], [x, -(s.y - s.height / 2) / 2, -0.1]);
    }
  }

  // The horizon has no plant when the player stands in front of the real one.
  const plant = new THREE.Group();
  if (!level.source.plant) scene.add(plant.add(freeze(level.source.dome ? dome() : powerPlant())));
  const near = level.source.plant ? buildPlant(level, scene) : null;

  const bank = level.source.cloud && cloudBank(...level.source.cloud);
  if (bank) scene.add(bank);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: THREE.BackSide,
      depthWrite: false, uniforms: { time: { value: 0 }, flash: { value: 0 }, dark: { value: 0 }, reactor: { value: new THREE.Vector2(1, 0) }, aside: { value: level.source.dome ? 0 : 0.0375 }, yellow: { value: 0 } },
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  // Ash that always hangs around the viewer.
  const COUNT = 420, SPAN = 26;
  const ash = new Float32Array(COUNT * 3).map(() => rnd() * SPAN);
  const ashGeometry = new THREE.BufferGeometry();
  const ashAttribute = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3);
  ashGeometry.setAttribute('position', ashAttribute);
  const points = new THREE.Points(ashGeometry, new THREE.PointsMaterial({ color: 0xb8ac90, map: grain(), size: 0.065, transparent: true, depthWrite: false, opacity: 0.7 }));
  points.frustumCulled = false;
  scene.add(points);

  const bases = flickers.map((l) => l.intensity);
  const uniforms = (sky.material as THREE.ShaderMaterial).uniforms;
  let last = 0;
  return {
    dark: 0,
    flash() { uniforms.flash.value = 1; },
    update(time, camera) {
      uniforms.time.value = time;
      points.visible = !this.still;
      if (bank) (bank.material as THREE.ShaderMaterial).uniforms.time.value = time;
      uniforms.dark.value = this.dark;
      uniforms.yellow.value = this.yellow ?? 0;
      near?.update(time, this.dark);
      for (const p of parts) p.o.visible = Math.hypot(p.x - camera.x, p.z - camera.z) < p.far;
      // Always in its true direction. The old ruin is larger than life, and grows on the way there.
      const [rx, rz] = level.source.reactor, dx = rx - camera.x, dz = rz - camera.z, far = Math.hypot(dx, dz);
      // On the night that shows through there is no arch.
      plant.visible = !level.source.slip || this.dark < 0.5;
      if (level.source.dome) {
        // The arch has its true size: whoever looks for it sees what a visitor sees.
        const k = HORIZON / far;
        // From the air the haze ends the land closer by than the plant, whose foot must not hang above it.
        const foot = k + Math.max(0, Math.min(1, (camera.y - 14) / 16)) * Math.max(0, 0.9 - 0.28 * Math.max(0, Math.min(1, (camera.y - 70) / 25)) - k);
        plant.position.set(camera.x + dx * k, camera.y - (camera.y + 2) * foot, camera.z + dz * k);
        plant.scale.setScalar(k);
      } else {
        plant.position.set(camera.x + (dx / far) * HORIZON, -6, camera.z + (dz / far) * HORIZON);
        plant.rotation.y = Math.atan2(-dx, -dz);
        plant.scale.setScalar(1.5 * (3490 / far) ** 0.6);
      }
      uniforms.reactor.value.set(dx / far, dz / far);
      uniforms.flash.value = Math.max(0, uniforms.flash.value - (time - last) * 0.5);
      last = time;
      flickers.forEach((l, i) => { l.intensity = bases[i] * (0.8 + 0.2 * Math.sin(time * 11 + i) * Math.sin(time * 7.3)); });
      flames.forEach((f, i) => {
        const p = (time * 1.3 + i * 0.21) % 1;
        f.position.y = f.userData.base + 1 + p * 0.9;
        f.scale.setScalar(1.1 - p);
        f.rotation.set(time * 3 + i, time * 2, 0);
      });
      const wrap = (n: number) => ((n % SPAN) + SPAN) % SPAN - SPAN / 2;
      for (let i = 0; i < COUNT; i++) {
        ashAttribute.setXYZ(
          i,
          camera.x + wrap(ash[i * 3] + time * 0.5 + Math.sin(time * 0.6 + i) * 0.5 - camera.x),
          camera.y + wrap(ash[i * 3 + 1] - time * 0.35 - camera.y) * 0.5,
          camera.z + wrap(ash[i * 3 + 2] + Math.cos(time * 0.5 + i) * 0.5 - camera.z),
        );
      }
      ashAttribute.needsUpdate = true;
    },
  };
}

/** The radiation cloud from far away: a wall as high as thunderclouds, lit from inside, that stands and does not come closer. */
function cloudBank([x0, z0]: Spot, [x1, z1]: Spot): THREE.Mesh {
  const long = Math.hypot(x1 - x0, z1 - z0), HIGH = 230;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(long, HIGH, 1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, spanning: { value: long / HIGH } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 at; uniform float time; uniform float spanning;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vec2(at.x * spanning, at.y) * 5.0; float t = time * 0.03;
      float b = n(p + vec2(t, -t)) * 0.5 + n(p * 2.1 - vec2(t, t)) * 0.3 + n(p * 4.7 + t) * 0.2;
      float top = 0.5 + 0.4 * n(vec2(at.x * spanning * 1.7, 3.0)) + (b - 0.5) * 0.35;
      float a = smoothstep(top, top - 0.3, at.y) * smoothstep(0.0, 0.08, at.x) * smoothstep(1.0, 0.92, at.x);
      vec3 c = mix(vec3(0.09, 0.1, 0.035), vec3(0.34, 0.4, 0.1), b * b * 1.7);
      gl_FragColor = vec4(c, a * 0.85); }`,
  }));
  m.position.set((x0 + x1) / 2, HIGH / 2 - 12, (z0 + z1) / 2);
  m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  m.renderOrder = 1;
  return m;
}

export function buildDoor(): THREE.Group {
  const g = new THREE.Group();
  box(g, MAT.steel, [4.2, 3.4, 0.3], [0, 1.7, 0]);
  for (const y of [0.4, 1.8, 3.1]) box(g, MAT.rust, [4.2, 0.22, 0.42], [0, y, 0]);
  for (let i = 0; i < 5; i++) box(g, MAT.yellow, [0.3, 0.7, 0.4], [-1.5 + i * 0.75, 1.1, 0.02], [0, 0, 0.5]);
  return g;
}

export function buildPickup(kind: PickupKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'medkit') {
    box(g, MAT.white, [0.6, 0.35, 0.42], [0, 0, 0]);
    box(g, glow(0xe03a2a, 1.2), [0.3, 0.37, 0.1], [0, 0, 0]);
    box(g, glow(0xe03a2a, 1.2), [0.1, 0.37, 0.3], [0, 0, 0]);
  } else if (kind === 'ammo') {
    box(g, MAT.olive, [0.62, 0.34, 0.36], [0, 0, 0]);
    for (let i = 0; i < 4; i++) box(g, glow(0xffb84a, 0.9), [0.06, 0.2, 0.06], [-0.2 + i * 0.13, 0.25, 0]);
  } else if (kind === 'iodine') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 8), glow(0x7a4bd0, 1.1));
    g.add(b);
    box(g, MAT.white, [0.26, 0.12, 0.26], [0, 0.27, 0]);
  } else if (kind === 'kuvalda' || kind === 'groza' || kind === 'samovar' || kind === 'skatert') {
    const gun = { kuvalda, groza, samovar, skatert }[kind]().root;
    gun.position.z = 0.35;
    gun.scale.setScalar(1.15);
    gun.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = false; });
    g.add(gun);
    // A lamp of its own would cost too much, so a ring on the ground shows the place.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.018, 6, 48).rotateX(Math.PI / 2), glow(0xffb84a, 1.2));
    ring.position.y = -0.85;
    g.add(ring);
  } else if (kind === 'shield') {
    // A coil in a cage, humming.
    for (const y of [-0.16, 0.16]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 26).rotateX(Math.PI / 2), MAT.steel); ring.position.y = y; g.add(ring); }
    for (let i = 0; i < 4; i++) { const a = i * 1.571; rod(g, MAT.dark, v(Math.cos(a) * 0.2, -0.16, Math.sin(a) * 0.2), v(Math.cos(a) * 0.2, 0.16, Math.sin(a) * 0.2), 0.016); }
    for (let i = 0; i < 5; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.014, 6, 22).rotateX(Math.PI / 2), glow(0xc8dcff, 1.5)); ring.position.y = -0.1 + i * 0.05; g.add(ring); }
  } else if (kind === 'scrap') {
    const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 24), MAT.rust);
    g.add(tin);
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI * 2, r = i < 6 ? 0.15 : 0;
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 12), glow(0xd8402a, 0.8)), cap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.06, 12), glow(0xffb84a, 0.8));
      shell.position.set(Math.cos(a) * r, 0.18, Math.sin(a) * r);
      cap.position.set(Math.cos(a) * r, 0.29, Math.sin(a) * r);
      g.add(shell, cap);
    }
  } else if (kind === 'charge') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.46, 20), MAT.white);
    g.add(body);
    for (const y of [-0.13, 0, 0.13]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.028, 8, 28).rotateX(Math.PI / 2), glow(0x5aa8ff, 1.5)); ring.position.y = y; g.add(ring); }
    const pole = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), MAT.steel);
    pole.position.y = 0.28;
    g.add(pole);
  } else if (kind === 'jars') {
    for (const [x, z] of [[-0.13, 0.05], [0.13, 0.08], [0, -0.13]]) {
      const { root } = jarModel();
      root.position.set(x, 0, z);
      root.scale.setScalar(1.5);
      g.add(root);
    }
  } else {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 8), MAT.steel);
    g.add(b);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.22, 8), glow(0x4ad8ff, 1.4));
    g.add(core);
  }
  return g;
}

/** A listening post: a field radio with a wire reel on a tripod, and a lamp that shows from afar whether it is on. */
export class PostView {
  readonly root = new THREE.Group();
  private readonly lamp = glow(0xff9a2a, 1.6);
  private readonly dial = glow(0x3a2a18);
  private readonly halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: grain(), color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  private readonly dish = new THREE.Group();

  constructor() {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; rod(g, MAT.steel, v(Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55), v(Math.sin(a) * 0.05, 1.02, Math.cos(a) * 0.05), 0.022); }
    box(g, MAT.olive, [0.62, 0.36, 0.34], [0, 1.18, 0]);
    box(g, MAT.steel, [0.56, 0.3, 0.02], [0, 1.18, 0.175]);
    for (const x of [-0.2, -0.08]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.04, 12).rotateX(Math.PI / 2), MAT.dark); k.position.set(x, 1.1, 0.2); g.add(k); }
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 18).rotateZ(Math.PI / 2), MAT.dark);
    reel.position.set(0.46, 0.26, 0.2);
    g.add(reel);
    rod(g, MAT.steel, v(-0.2, 1.36, 0), v(-0.2, 2.5, 0), 0.014, 0.006);
    rod(g, MAT.steel, v(0.14, 1.36, 0), v(0.14, 1.72, 0), 0.02);
    this.root.add(freeze(g));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.09), this.dial);
    face.position.set(0.12, 1.22, 0.19);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), this.lamp);
    bulb.position.set(-0.2, 2.5, 0);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 8, 0, Math.PI * 2, 0, 0.95).rotateX(-Math.PI / 2).translate(0, 0, 0.3), new THREE.MeshLambertMaterial({ map: grimeTexture([92, 96, 98], 2), side: THREE.DoubleSide }));
    rod(this.dish, MAT.steel, v(0, 0, 0), v(0, 0, -0.32), 0.01);
    this.dish.add(bowl);
    this.dish.position.set(0.14, 1.8, 0);
    this.halo.position.copy(bulb.position);
    this.root.add(face, bulb, this.dish, this.halo);
  }

  /** `next` is the post the player is looking for; its lamp blinks in amber and can be seen across a square. */
  update(on: boolean, next: boolean, time: number, away: number): void {
    const beat = on ? 0.8 : next ? 0.35 + 0.65 * Math.max(0, Math.sin(time * 3.4)) : 0.12;
    this.lamp.color.setHex(on ? 0x6aff8a : 0xff9a2a).multiplyScalar(0.3 + beat * 1.6);
    this.dial.color.setHex(on ? 0xffd890 : 0x2a2018);
    this.halo.material.color.setHex(on ? 0x50ff80 : 0xffa040).multiplyScalar(beat * Math.min(1, 0.35 + away / 30));
    this.halo.scale.setScalar((on ? 0.4 : 0.6) + Math.min(3.2, away * 0.035));
    if (on) this.dish.rotation.y = time * 0.7;
  }
}

/** A hand wheel on a standing pipe, in the sewers. Its lamp blinks until the valve is open. */
export class ValveView {
  readonly root = new THREE.Group();
  private readonly lamp = glow(0xff3a20, 1.6);
  private readonly halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: grain(), color: 0xff4020, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  private readonly wheel = new THREE.Group();
  private turned = 0;

  constructor() {
    const g = new THREE.Group();
    rod(g, MAT.rust, v(0, 0, 0), v(0, 0.95, 0), 0.2, 0.2, 14);
    for (const y of [0.05, 0.72, 0.95]) rod(g, MAT.dark, v(0, y, 0), v(0, y + 0.07, 0), 0.31, 0.31, 14);
    rod(g, MAT.rust, v(-0.8, 0.45, 0), v(0.8, 0.45, 0), 0.17, 0.17, 12);
    for (const x of [-0.8, 0.8]) rod(g, MAT.rust, v(x, 0.6, 0), v(x, -0.1, 0), 0.17, 0.17, 12);
    rod(g, MAT.steel, v(0, 1.02, 0), v(0, 1.36, 0), 0.05, 0.05, 8);
    rod(g, MAT.steel, v(-0.4, 0.5, 0), v(-0.4, 2, 0), 0.02);
    this.root.add(freeze(g));
    this.wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 28).rotateX(Math.PI / 2), MAT.red));
    for (let i = 0; i < 2; i++) { const a = (i * Math.PI) / 2; rod(this.wheel, MAT.red, v(Math.cos(a) * -0.4, 0, Math.sin(a) * -0.4), v(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4), 0.025, 0.025, 6); }
    this.wheel.position.y = 1.32;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), this.lamp);
    bulb.position.set(-0.4, 2.03, 0);
    this.halo.position.copy(bulb.position);
    this.root.add(this.wheel, bulb, this.halo);
  }

  update(on: boolean, next: boolean, time: number, away: number): void {
    const beat = on ? 0.8 : next ? 0.35 + 0.65 * Math.max(0, Math.sin(time * 3.4)) : 0.12;
    this.lamp.color.setHex(on ? 0x6aff8a : 0xff3a20).multiplyScalar(0.3 + beat * 1.6);
    this.halo.material.color.setHex(on ? 0x50ff80 : 0xff4020).multiplyScalar(beat * Math.min(1, 0.35 + away / 30));
    this.halo.scale.setScalar(0.5 + Math.min(1.6, away * 0.03));
    if (on) this.wheel.rotation.y = this.turned += (9 - this.turned) * 0.04;
  }
}

export type Relic = 'omnicharge' | 'deadringer' | 'minute';
/** The light of each artefact: its stone, its rings and what it throws on the ground. */
export const RELIC: Record<Relic, [stone: number, rings: number, light: number]> = {
  omnicharge: [0xff8a20, 0xffc060, 0xffa850], deadringer: [0x1c2c3a, 0x9ad8ff, 0x9ad8ff], minute: [0xf4f0ff, 0xb48aff, 0xc8a8ff],
};

/** A stone wrapped in slow rings of light. */
export function buildArtefact(relic: Relic): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), glow(RELIC[relic][0], 1.1)));
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4 + i * 0.1, 0.018, 4, 24), glow(RELIC[relic][1], 0.8));
    ring.rotation.set(i * 1.1, i * 0.7, 0);
    g.add(ring);
  }
  return g;
}
