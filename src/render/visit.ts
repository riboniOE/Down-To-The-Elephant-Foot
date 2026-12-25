/** What a visitor of the town sees on the way in and on the way out: the sign, the barrier, the loudspeakers, the dome, and the switch box. */
import * as THREE from 'three';
import type { Spot } from '../level/shapes';
import { seeded } from '../random';
import { MAT, box, glow, rod, v } from './scenery';
import { canvas, grime, grimeTexture, signTexture, streaks } from './textures';

/** Concrete that somebody has washed. */
const washed = () => canvas(64, 64, (g, r) => { grime(g, r, [206, 202, 190], 16, 26, 0.05); streaks(g, r, 7, 'rgba(70,56,40,.16)'); }, 43);

/** The stone sign at the road, with the name of the town and its year, and flowers that somebody still brings. */
export function stele(clean = false): THREE.Group {
  const g = new THREE.Group(), white = new THREE.MeshLambertMaterial(clean ? { map: washed() } : { map: grimeTexture([196, 192, 180], 41) }), rnd = seeded(1970);
  box(g, clean ? white : MAT.concrete, [9.6, 0.7, 2.4], [0, 0, 0]);
  // A long low slab that rises towards the year.
  const slab = new THREE.Shape([[-4.6, 0], [4.6, 0], [4.6, 1.9], [-2.4, 1.9], [-3, 3.5], [-4.6, 3.5]].map(([x, y]) => new THREE.Vector2(x, y)));
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(slab, { depth: 0.7, bevelEnabled: false }).translate(0, 0.35, -0.35), white);
  // The texture of the walls counts in metres.
  const uv = body.geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const letters = (text: string, wide: number, high: number, x: number, y: number) => {
    const m = new THREE.MeshLambertMaterial({ map: signTexture([text], '#3d3a36', null, 1024, Math.round((1024 * high) / wide)), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const side of [1, -1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), m);
      p.position.set(side > 0 ? x : x, y, side * 0.365);
      p.rotation.y = side > 0 ? 0 : Math.PI;
      p.receiveShadow = true;
      g.add(p);
    }
  };
  letters('ПРИПЯТЬ', 6.6, 1.35, 0.95, 1.25);
  letters('1970', 1.5, 0.75, -3.85, 3.15);
  // The colours are the only fresh ones for miles.
  const stems = new THREE.MeshLambertMaterial({ color: 0x4a7a34 }), petals = [0xe8485a, 0xf2ead8, 0xf0b23a, 0xd85a9a].map((color) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.18 }));
  for (let i = 0; i < 34; i++) {
    const bunch = i % 3, x = -1.6 + bunch * 1.5 + (rnd() - 0.5) * 0.5, z = 1.05 + rnd() * 0.35, high = 0.72 + rnd() * 0.24;
    rod(g, stems, v(x, 0.35, z), v(x + (rnd() - 0.5) * 0.3, high, z + (rnd() - 0.3) * 0.3), 0.012, 0.009, 4);
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055 + rnd() * 0.025, 1), petals[(bunch + (i % 5 === 0 ? 1 : 0)) % petals.length]);
    head.position.set(x + (rnd() - 0.5) * 0.24, high, z + (rnd() - 0.4) * 0.24);
    head.scale.y = 0.7;
    g.add(head);
  }
  return g;
}

/** Height of a closed barrier. Whoever walks under it has to duck. */
export const BAR = 1.42;
/** A red and white bar across the road, shut. The origin is at its middle, and it runs along x. */
export function barrier(long: number): THREE.Group {
  const g = new THREE.Group(), n = Math.round(long / 0.9);
  for (let i = 0; i < n; i++) box(g, i % 2 ? MAT.white : MAT.red, [long / n, 0.13, 0.1], [(i + 0.5) * (long / n) - long / 2, BAR, 0]);
  box(g, MAT.steel, [0.34, 1.7, 0.4], [-long / 2 - 0.2, 0.75, 0]);
  box(g, MAT.dark, [0.8, 0.5, 0.36], [-long / 2 - 0.75, BAR, 0]);
  box(g, MAT.steel, [0.12, 1.5, 0.12], [long / 2, 0.68, 0]);
  const plate = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), glow(0xb8322a, 0.75)), back = plate.clone();
  plate.position.set(0, BAR - 0.02, 0.07); back.position.set(0, BAR - 0.02, -0.07); back.rotation.y = Math.PI;
  g.add(plate, back);
  for (const s of [1, -1]) box(g, MAT.white, [0.42, 0.1, 0.02], [0, BAR - 0.02, s * 0.08]);
  return g;
}

/** A grey horn on a lamp post: the loudspeakers of the town's radio. */
export function horn(): THREE.Group {
  const g = new THREE.Group();
  rod(g, MAT.steel, v(0, 5.4, 0), v(0.05, 5.4, 0.42), 0.035);
  for (const [turn, y] of [[0, 5.42], [2.3, 5.05]]) {
    const one = new THREE.Group(), bell = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.07, 0.5, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), grey);
    bell.castShadow = true;
    one.add(bell);
    box(one, MAT.dark, [0.2, 0.2, 0.26], [0, 0, 0.16]);
    one.position.y = y;
    one.rotation.set(0.14, turn, 0, 'YXZ');
    g.add(one);
  }
  return g;
}
const grey = new THREE.MeshLambertMaterial({ map: grimeTexture([128, 130, 128], 42), side: THREE.DoubleSide });

/** The switch box of the factory gate: a steel cabinet with its door open. */
export function switchBox(): THREE.Group {
  const g = new THREE.Group();
  box(g, MAT.concrete, [0.9, 0.4, 0.55], [0, 0, 0]);
  box(g, MAT.olive, [0.8, 1.35, 0.42], [0, 0.85, 0]);
  box(g, MAT.dark, [0.64, 1.1, 0.03], [0, 0.88, 0.21]);
  box(g, MAT.olive, [0.03, 1.3, 0.76], [-0.41, 0.85, 0.56], [0, 0.35, 0]);
  for (let i = 0; i < 3; i++) { box(g, MAT.steel, [0.1, 0.24, 0.07], [-0.2 + i * 0.2, 1.2, 0.24]); rod(g, MAT.rust, v(-0.2 + i * 0.2, 1.06, 0.25), v(-0.16 + i * 0.16, 0.5, 0.25), 0.016); }
  box(g, MAT.yellow, [0.26, 0.2, 0.02], [0, 0.66, 0.235]);
  rod(g, MAT.dark, v(0.3, 1.5, 0), v(0.3, 5.5, 0), 0.05);
  rod(g, MAT.dark, v(0.3, 5.4, 0), v(1.6, 6.2, 0), 0.02);
  return g;
}

/** What is under the lid of the drain: concrete, and a date that somebody scratched into it. */
export function plug(): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.97, 28).rotateX(-Math.PI / 2).translate(0, 0.33, 0), MAT.concrete);
  const text = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.68).rotateX(-Math.PI / 2).translate(0, 0.336, 0), new THREE.MeshLambertMaterial({ map: signTexture(['ИЮНЬ', '1986'], '#24211d', null, 512, 256), transparent: true }));
  top.receiveShadow = text.receiveShadow = true;
  g.add(top, text);
  return g;
}

/**
 * The plant as it stands today, seen from the town: the great arch over reactor four, the turbine hall behind it and the
 * three other blocks. In metres, with x to the east and z to the south, and the ruin in the middle.
 */
export function dome(): THREE.Group {
  const g = new THREE.Group(), far = (hex: number) => new THREE.MeshBasicMaterial({ color: hex, fog: false });
  const skin = far(0x5d5f5a), rib = far(0x474943), end = far(0x3b3c37), dark = far(0x35322a), pale = far(0x565040), red = far(0x6b3a2a);
  const b = (m: THREE.Material, s: [number, number, number], p: [number, number, number]) => { const mesh = box(g, m, s, p); mesh.castShadow = mesh.receiveShadow = false; };
  // 257 metres wide, 162 long and 108 high.
  const W = 128.5, L = 81, H = 108, N = 28, arc = (i: number): [number, number] => { const a = (i / N) * Math.PI; return [-Math.cos(a) * W, Math.sin(a) ** 0.86 * H]; };
  const place = new THREE.BufferGeometry(), points: number[] = [], ends: number[] = [];
  for (let i = 0; i < N; i++) {
    const [z0, y0] = arc(i), [z1, y1] = arc(i + 1);
    points.push(-L, y0, z0, L, y0, z0, L, y1, z1, -L, y0, z0, L, y1, z1, -L, y1, z1);
    for (const x of [-L, L]) ends.push(x, 0, z0, x, y0, z0, x, y1, z1, x, 0, z0, x, y1, z1, x, 0, z1);
    if (i % 4 === 2) for (const x of [-L - 1, L + 1]) b(rib, [1, y0 * 0.98, 1.6], [x, y0 * 0.49, z0]);
  }
  skin.side = end.side = THREE.DoubleSide;
  place.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const front = new THREE.BufferGeometry();
  front.setAttribute('position', new THREE.Float32BufferAttribute(ends, 3));
  for (const [geometry, material] of [[place, skin], [front, end]] as const) {
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3).fill(1), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 2), 2));
    g.add(new THREE.Mesh(geometry, material));
  }
  // Seams of the outer skin.
  for (let k = -3; k <= 3; k++) for (let i = 2; i < N - 2; i += 2) { const [z, y] = arc(i); b(rib, [0.9, 1.4, 4], [k * 23, y + 0.6, z]); }
  // The light that does not belong there: a seam under the crown.
  const leak = far(0xb9e07a);
  for (let i = 0; i < 5; i++) b(leak, [2, 13, 1.6], [-L - 2, 98 - i * 11.5, [0, 2.4, 1.2, 4.6, 3.6][i]]);
  // The land in front of it hides its foot.
  b(dark, [700, 60, 210], [270, -28, 40]);
  // Turbine hall, the other blocks and the newer chimney.
  b(pale, [625, 34, 67], [362, 17, 128]);
  b(dark, [100, 58, 60], [130, 29, 60]);
  for (const x of [230, 420, 585]) { b(dark, [76, 62, 52], [x, 31, 66]); b(pale, [30, 74, 34], [x, 37, 60]); }
  for (let i = 0; i < 6; i++) b(i % 2 ? red : pale, [9, 18, 9], [500, 83 + i * 18, 40]);
  return g;
}

/** Looks from `a` towards `b`, for things that run along their own x axis. */
export const turnAlong = (a: Spot, b: Spot) => Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
