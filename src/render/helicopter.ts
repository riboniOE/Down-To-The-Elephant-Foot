/** An old Mi-8, the transport helicopter that also flew over the burning reactor. Everything is made here, because the cabin has to be hollow: the opening is filmed from inside it. */
import * as THREE from 'three';
import { seeded } from '../random';
import { wearer } from './armour';
import { MAT, box, freeze, glow, rod, v } from './scenery';
import { speck, type Ctx } from './textures';

type P3 = [number, number, number];
/** One cross-section of a smooth body: where it is, half its width, the height of its middle and half its height. */
type Ring = [z: number, wide: number, y: number, high: number];

/** From the nose to the end of the tail boom. Between -3.9 and 4.1 it is the cabin, whose section stays the same. */
const HULL: Ring[] = [
  [-6.2, 0.02, -0.5, 0.02], [-6.13, 0.36, -0.49, 0.36], [-5.95, 0.64, -0.45, 0.64], [-5.62, 0.91, -0.36, 0.9], [-5.2, 1.12, -0.24, 1.12], [-4.7, 1.27, -0.1, 1.29], [-4.2, 1.35, 0.01, 1.38], [-3.9, 1.37, 0.05, 1.42],
  [4.1, 1.37, 0.05, 1.42], [4.8, 1.33, 0.13, 1.34], [5.5, 1.18, 0.31, 1.16], [6.2, 0.95, 0.55, 0.92], [6.9, 0.7, 0.78, 0.68], [7.6, 0.54, 0.89, 0.55], [8.6, 0.47, 0.95, 0.48], [11.4, 0.31, 1.1, 0.32], [12.2, 0.25, 1.16, 0.26], [12.42, 0.02, 1.2, 0.02],
];
/** The hole for the door on the right, in metres. The camera sits in front of it. */
const DOOR = { z0: -1.28, z1: 1.48, y0: -1.08, y1: 1.06 };
/** How square the sections are: 1 is round. */
const SQUARE = 0.84;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** A ring between the given ones, so that the outline has no corners. */
function ringAt(rings: Ring[], z: number): Ring {
  let i = 0;
  while (i < rings.length - 2 && z > rings[i + 1][0]) i++;
  const [a, b] = [rings[i], rings[i + 1]], before = rings[i - 1] ?? a, after = rings[i + 2] ?? b, d = b[0] - a[0], k = Math.max(0, Math.min(1, (z - a[0]) / d));
  const out: Ring = [z, 0, 0, 0];
  for (const n of [1, 2, 3] as const) {
    // Slopes that never overshoot: a straight stretch stays straight.
    const slope = (p: Ring, q: Ring, r: Ring) => { const l = (q[n] - p[n]) / (q[0] - p[0] || 1), m = (r[n] - q[n]) / (r[0] - q[0] || 1); return l * m <= 0 ? 0 : (2 * l * m) / (l + m); };
    const s = i ? slope(before, a, b) : (b[n] - a[n]) / d, e = i < rings.length - 2 ? slope(a, b, after) : (b[n] - a[n]) / d, k2 = k * k, k3 = k2 * k;
    out[n] = a[n] * (2 * k3 - 3 * k2 + 1) + s * d * (k3 - 2 * k2 + k) + b[n] * (3 * k2 - 2 * k3) + e * d * (k3 - k2);
  }
  return out;
}
/** A place on the skin. `turn` runs from the keel (0) over the right side (0.25) and the roof (0.5) to the left (0.75). */
function skinAt([z, wide, y, high]: Ring, turn: number, grow = 0, square = SQUARE): P3 {
  const a = turn * Math.PI * 2, bend = (n: number) => Math.sign(n) * Math.abs(n) ** square;
  return [bend(Math.sin(a)) * Math.max(0.001, wide + grow), y - bend(Math.cos(a)) * Math.max(0.001, high + grow), z];
}
const CABIN = ringAt(HULL, 0);
/** Where on the way round the right side of the cabin has this height. */
const turnOf = (y: number) => { const n = (CABIN[2] - y) / CABIN[3]; return Math.acos(Math.sign(n) * Math.abs(n) ** (1 / SQUARE)) / (Math.PI * 2); };
const SILL = turnOf(DOOR.y0), LINTEL = turnOf(DOOR.y1);

/** How far along the skin a ring lies, 0 to 1. Near the nose the skin faces forward, so its place along the axis would not do. */
const WAY = (() => {
  const list: [number, number][] = [[HULL[0][0], 0]];
  let last = HULL[0], sum = 0;
  for (let i = 1; i <= 400; i++) { const r = ringAt(HULL, mix(HULL[0][0], HULL[HULL.length - 1][0], i / 400)); sum += Math.hypot(r[0] - last[0], r[1] - last[1]); list.push([r[0], sum]); last = r; }
  return { list, long: sum };
})();
function along(z: number): number {
  const { list, long } = WAY, i = Math.max(1, list.findIndex((p) => p[0] >= z)), [a, b] = [list[i - 1], list[i]];
  return mix(a[1], b[1], Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])))) / long;
}

/** A smooth body through the rings. `hole` leaves out a part of it, `inside` turns it inside out. */
function loft(rings: Ring[], { cols = 28, step = 0.4, grow = 0, square = SQUARE, inside = false, hole = false, from = -Infinity, to = Infinity, map = (z: number, turn: number): [number, number] => [z / 4, turn] }: {
  cols?: number; step?: number; grow?: number; square?: number; inside?: boolean; hole?: boolean; from?: number; to?: number; map?: (z: number, turn: number) => [number, number];
} = {}): THREE.BufferGeometry {
  const zs = new Set<number>(hole ? [DOOR.z0, DOOR.z1] : []), turns = new Set<number>(hole ? [SILL, LINTEL] : []);
  for (let i = 1; i < rings.length; i++) { const n = Math.ceil((rings[i][0] - rings[i - 1][0]) / step); for (let k = 0; k <= n; k++) zs.add(Math.max(from, Math.min(to, +mix(rings[i - 1][0], rings[i][0], k / n).toFixed(4)))); }
  for (let i = 0; i <= cols; i++) if (!hole || (Math.abs(i / cols - SILL) > 0.008 && Math.abs(i / cols - LINTEL) > 0.008)) turns.add(i / cols);
  const Z = [...zs].sort((a, b) => a - b), T = [...turns].sort((a, b) => a - b), position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
  const first = rings[0][0], end = rings[rings.length - 1][0], sign = inside ? -1 : 1;
  for (const z of Z) for (const t of T) {
    const p = skinAt(ringAt(rings, z), t, grow, square), e = 0.012;
    const a = skinAt(ringAt(rings, Math.max(first, z - e)), t, grow, square), b = skinAt(ringAt(rings, Math.min(end, z + e)), t, grow, square), c = skinAt(ringAt(rings, z), t - 0.004, grow, square), d = skinAt(ringAt(rings, z), t + 0.004, grow, square);
    const n = new THREE.Vector3(d[0] - c[0], d[1] - c[1], 0).cross(new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])).normalize().multiplyScalar(-sign);
    // At the very tips the skin has no direction of its own.
    if (z === first || z === end) n.set(0, 0, (z === first ? -1 : 1) * sign);
    position.push(...p); normal.push(n.x, n.y, n.z); uv.push(...map(z, t));
  }
  for (let i = 0; i < Z.length - 1; i++) for (let k = 0; k < T.length - 1; k++) {
    if (hole && Z[i] >= DOOR.z0 && Z[i + 1] <= DOOR.z1 && T[k] >= SILL && T[k + 1] <= LINTEL) continue;
    const a = i * T.length + k, b = a + 1, c = a + T.length, d = c + 1;
    index.push(...(inside ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Three pictures of the same skin: its colours, what stands out of it, and what shines. */
function skin(w: number, h: number, draw: (colour: Ctx, bump: Ctx, shine: Ctx, rnd: () => number) => void, seed: number): THREE.MeshPhongMaterial {
  const [colour, bump, shine] = [1, 0.5, 0.5].map((k) => { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d')!; g.scale(k, k); return g; });
  for (const [g, tone] of [[bump, '#808080'], [shine, '#262626']] as const) { g.fillStyle = tone; g.fillRect(0, 0, w, h); }
  draw(colour, bump, shine, seeded(seed));
  const [map, bumpMap, specularMap] = [colour, bump, shine].map((g) => { const t = new THREE.CanvasTexture(g.canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
  map.colorSpace = THREE.SRGBColorSpace;
  // A little light of its own stands for the sky, which would shine on it from all sides.
  return new THREE.MeshPhongMaterial({ map, bumpMap, bumpScale: 2.2, specularMap, specular: 0xb0a890, shininess: 46, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.09 });
}
/** A seam between two sheets of metal, with its rivets. */
function seam(c: Ctx, b: Ctx, x0: number, y0: number, x1: number, y1: number): void {
  for (const [g, tone, wide] of [[c, 'rgba(16,16,10,0.5)', 1.5], [b, '#3c3c3c', 2]] as const) { g.strokeStyle = tone; g.lineWidth = wide; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
  const l = Math.hypot(x1 - x0, y1 - y0), nx = (-(y1 - y0) / l) * 5, ny = ((x1 - x0) / l) * 5;
  for (let d = 4; d < l; d += 9) for (const s of [-1, 1]) {
    const x = x0 + ((x1 - x0) * d) / l + nx * s, y = y0 + ((y1 - y0) * d) / l + ny * s;
    c.fillStyle = 'rgba(20,20,14,0.34)'; c.fillRect(x - 1, y - 1, 2, 2);
    b.fillStyle = '#b4b4b4'; b.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
}
/** Chips, scratches and dirt that runs down. */
function wear(c: Ctx, rnd: () => number, w: number, h: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, s = 1 + rnd() * 4;
    c.fillStyle = rnd() < 0.4 ? `rgba(176,170,148,${0.15 + rnd() * 0.3})` : rnd() < 0.5 ? 'rgba(98,58,34,0.4)' : `rgba(18,16,10,${rnd() * 0.3})`;
    speck(c, x, y, s * (1 + rnd() * 2), s);
  }
}
function camouflage(c: Ctx, rnd: () => number, w: number, h: number, size: number, n: number): void {
  c.fillStyle = '#6c7150'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    c.fillStyle = ['#47513a', '#8d8262', '#47513a', '#5c6146'][i % 4];
    const x = rnd() * w, y = rnd() * h, a = size * (0.7 + rnd()), b = size * (0.4 + rnd() * 0.5);
    for (const oy of [-h, 0, h]) for (const ox of [-w, 0, w]) speck(c, x + ox, y + oy, a, b);
  }
}
function glassOf(c: Ctx, b: Ctx, s: Ctx, path: (g: Ctx) => void, top: [number, number], low: [number, number]): void {
  const sky = c.createLinearGradient(...top, ...low);
  // The sky mirrored in the upper half, and the dark cockpit below.
  sky.addColorStop(0, '#aab4ae'); sky.addColorStop(0.42, '#6f7f80'); sky.addColorStop(0.5, '#2c3638'); sky.addColorStop(1, '#161c1e');
  c.fillStyle = sky; path(c); c.fill();
  c.strokeStyle = '#1c1c16'; c.lineWidth = 7; path(c); c.stroke();
  c.strokeStyle = '#77785c'; c.lineWidth = 2.5; path(c); c.stroke();
  s.fillStyle = '#ffffff'; path(s); s.fill();
  b.fillStyle = '#5a5a5a'; path(b); b.fill(); b.strokeStyle = '#d8d8d8'; b.lineWidth = 6; path(b); b.stroke();
}

let paints: { hull: THREE.MeshPhongMaterial; plate: THREE.MeshPhongMaterial; lining: THREE.MeshLambertMaterial; rubber: THREE.MeshLambertMaterial; webbing: THREE.MeshLambertMaterial; blade: THREE.MeshPhongMaterial; blur: THREE.MeshBasicMaterial; small: THREE.MeshBasicMaterial } | null = null;

/** The turning blades smear behind themselves. */
function smear(blades: number, long: number, strength: number): THREE.MeshBasicMaterial {
  const n = 512, el = document.createElement('canvas'), turn = Math.PI * 2; el.width = el.height = n;
  const g = el.getContext('2d')!, img = g.createImageData(n, n);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const dx = x - n / 2 + 0.5, dy = y - n / 2 + 0.5, r = Math.hypot(dx, dy) / (n / 2);
    // Seen from above, the rotor turns against the clock, and the canvas counts with it.
    const behind = (((Math.atan2(dy, dx) + Math.PI / 2) % (turn / blades)) + turn / blades) % (turn / blades), k = behind / long;
    img.data.set([16, 15, 12, k < 1 && r > 0.05 ? 255 * strength * (1 - k) ** 1.6 * Math.min(1, (0.99 - r) * 40) : 0], i);
  }
  g.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(el); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false });
}

function materials(): NonNullable<typeof paints> {
  if (paints) return paints;
  const W = 3072, H = 1024, X = (z: number) => along(z) * W, Y = (turn: number) => (1 - turn) * H;
  const hull = skin(W, H, (c, b, s, rnd) => {
    camouflage(c, rnd, W, H, 230, 60);
    // Pale blue from below, as they are, with a soft edge.
    for (const [y0, y1] of [[H, H - 150], [0, 150]]) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#7f918f'); g.addColorStop(0.75, '#7f918f'); g.addColorStop(1, 'rgba(127,145,143,0)'); c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), W, 150); }
    wear(c, rnd, W, H, 900);
    // Sheets of metal: rings around the body, and lines along it.
    for (const z of [-3.95, -2.9, -1.95, 2.15, 3.1, 4.1, 5.1, 6.1, 7.2, 8.4, 9.6, 10.8, 11.8]) seam(c, b, X(z), 0, X(z), H);
    for (const t of [0.09, 0.2, 0.31, 0.42, 0.58, 0.69, 0.8, 0.91]) seam(c, b, X(-3.95), Y(t), X(12), Y(t));
    // The two doors at the back meet in the middle.
    seam(c, b, X(4.1), Y(0.001), X(7), Y(0.001));
    // Hatches.
    for (let i = 0; i < 16; i++) { const x = X(-3.4 + rnd() * 14), y = rnd() * H, w = 24 + rnd() * 50, h = 20 + rnd() * 30; for (const [g, tone] of [[c, 'rgba(14,14,8,0.5)'], [b, '#3a3a3a']] as const) { g.strokeStyle = tone; g.lineWidth = 1.6; g.strokeRect(x, y, w, h); } c.fillStyle = rnd() < 0.3 ? 'rgba(150,140,104,0.35)' : 'rgba(0,0,0,0.08)'; c.fillRect(x, y, w, h); }
    // Soot from the engines runs back along both sides, under the rotor.
    for (const t of [0.365, 0.635]) for (let i = 0; i < 26; i++) { const x = X(1.2) + rnd() * 60, y = Y(t) + (rnd() - 0.5) * 80, l = 300 + rnd() * 760, g = c.createLinearGradient(x, 0, x + l, 0); g.addColorStop(0, 'rgba(10,9,7,0.2)'); g.addColorStop(1, 'rgba(10,9,7,0)'); c.fillStyle = g; c.fillRect(x, y, l, 6 + rnd() * 26); }
    // Dirty water runs down from the seams, towards the keel on both sides.
    for (let i = 0; i < 240; i++) { const left = rnd() < 0.5, x = X(-3.8) + rnd() * (X(11.5) - X(-3.8)), y = Y(left ? 0.58 + rnd() * 0.2 : 0.42 - rnd() * 0.2), l = (30 + rnd() * 130) * (left ? -1 : 1), g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(22,18,10,${0.1 + rnd() * 0.25})`); g.addColorStop(1, 'rgba(22,18,10,0)'); c.fillStyle = g; c.fillRect(x, Math.min(y, y + l), 1 + rnd() * 5, Math.abs(l)); }
    // The glass of the cockpit: windows between ribs, all round the upper nose, and two rows at the chin.
    const pane = (z0: number, z1: number, t0: number, t1: number) => {
      const x0 = X(z0), x1 = X(z1), [y0, y1] = [Y(t0), Y(t1)], r = Math.min(16, (x1 - x0) / 3, Math.abs(y1 - y0) / 3);
      glassOf(c, b, s, (g) => { g.beginPath(); g.moveTo(x0 + r, y0); g.lineTo(x1 - r, y0); g.quadraticCurveTo(x1, y0, x1, y0 + Math.sign(y1 - y0) * r); g.lineTo(x1, y1 - Math.sign(y1 - y0) * r); g.quadraticCurveTo(x1, y1, x1 - r, y1); g.lineTo(x0 + r, y1); g.quadraticCurveTo(x0, y1, x0, y1 - Math.sign(y1 - y0) * r); g.lineTo(x0, y0 + Math.sign(y1 - y0) * r); g.quadraticCurveTo(x0, y0, x0 + r, y0); g.closePath(); }, [x1, 0], [x0, 0]);
    };
    for (const [a, d] of [[0.255, 0.335], [0.345, 0.494]]) for (const side of [0, 1]) { const [t0, t1] = side ? [1 - d, 1 - a] : [a, d]; pane(a > 0.3 ? -5.93 : -5.8, -4.85, t0, t1); }
    for (const [a, d] of [[0.06, 0.145], [0.155, 0.24]]) for (const side of [0, 1]) { const [t0, t1] = side ? [1 - d, 1 - a] : [a, d]; pane(-6.02, -5.42, t0, t1); }
    // The sliding windows of the pilots.
    const low = turnOf(-0.12), high = turnOf(0.86);
    for (const side of [0, 1]) { const [t0, t1] = side ? [1 - high, 1 - low] : [low, high], x0 = X(-4.72), x1 = X(-3.98), top = side ? Y(t0) : Y(t1), foot = side ? Y(t1) : Y(t0); glassOf(c, b, s, (g) => { g.beginPath(); g.rect(x0, Math.min(Y(t0), Y(t1)), x1 - x0, Math.abs(Y(t1) - Y(t0))); }, [0, top], [0, foot]); }
    // The two pilots behind the glass, in helmets.
    for (const side of [0, 1]) {
      const y = Y(side ? 0.6 : 0.4), x = X(-5.35);
      for (const [tone, dx, w, h] of [['#23271f', -34, 30, 46], ['#6e5a48', 2, 15, 13], ['#7b7d68', 13, 16, 17]] as const) { c.fillStyle = tone; c.beginPath(); c.ellipse(x + dx, y, w, h, 0, 0, 7); c.fill(); }
      const up = side ? 1 : -1, wx = X(-4.36), wy = Y(side ? 1 - turnOf(0.36) : turnOf(0.36));
      for (const [tone, dy, w, h] of [['#23271f', -34, 34, 24], ['#6e5a48', 0, 14, 15], ['#7b7d68', 9, 17, 14]] as const) { c.fillStyle = tone; c.beginPath(); c.ellipse(wx, wy + dy * up, w, h, 0, 0, 7); c.fill(); }
    }
    // Round windows along the cabin.
    for (const [side, zs] of [[0, [-2.42, 2.62, 3.55]], [1, [-2.9, -1.75, -0.6, 0.55, 1.7, 2.85]]] as const) for (const z of zs) {
      const t = turnOf(0.42), y = Y(side ? 1 - t : t), x = X(z), rx = (0.23 / WAY.long) * W, ry = (0.23 / 8.1) * H, way = side ? -1 : 1;
      glassOf(c, b, s, (g) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); }, [0, y - ry * way], [0, y + ry * way]);
    }
    // The frame of the open door.
    c.strokeStyle = '#a03a24'; c.lineWidth = 5; c.strokeRect(X(DOOR.z0) - 6, Y(LINTEL) - 6, X(DOOR.z1) - X(DOOR.z0) + 12, Y(SILL) - Y(LINTEL) + 12);
    // The cap at the tip of the nose.
    c.fillStyle = '#5d6250'; c.fillRect(0, 0, X(-6.07), H); s.fillStyle = '#262626'; s.fillRect(0, 0, X(-6.07), H);
    // Numbers and warnings, readable from their own side.
    const write = (text: string, z: number, y: number, size: number, ink: string, side: number) => { c.save(); c.translate(X(z), Y(side ? 1 - turnOf(y) : turnOf(y))); c.scale(side ? 1 : -1, side ? -1 : 1); c.fillStyle = ink; c.font = `bold ${size}px "Arial Narrow", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 0); c.restore(); };
    for (const side of [0, 1]) { write('13', side ? -3.35 : -3.3, -0.2, 118, '#c9c2a4', side); write('НЕ КУРИТЬ', 2.6, -0.35, 17, '#b8472c', side); }
    write('АВАРИЙНЫЙ ВЫХОД', 1.7, 0.86, 14, '#b8472c', 1);
    c.fillStyle = '#c0392b'; for (const x of [X(10.95)]) c.fillRect(x, 0, 26, H);
    c.fillStyle = 'rgba(30,24,14,0.4)'; for (let i = 0; i < 60; i++) speck(c, X(10.95) + rnd() * 26, rnd() * H, 3 + rnd() * 8, 2 + rnd() * 6);
  }, 38);
  const plate = skin(1024, 512, (c, b, _, rnd) => {
    camouflage(c, rnd, 1024, 512, 150, 26); wear(c, rnd, 1024, 512, 420);
    for (let x = 0; x < 1024; x += 256) seam(c, b, x + 60, 0, x + 60, 512);
    for (const y of [70, 190, 322, 442]) seam(c, b, 0, y, 1024, y);
    for (let i = 0; i < 90; i++) { const x = rnd() * 1024, l = 60 + rnd() * 260, y = rnd() * 512, g = c.createLinearGradient(x, 0, x + l, 0); g.addColorStop(0, 'rgba(12,10,8,0.24)'); g.addColorStop(1, 'rgba(12,10,8,0)'); c.fillStyle = g; c.fillRect(x, y, l, 2 + rnd() * 14); }
  }, 8);
  const flat = (w: number, h: number, draw: (g: Ctx, rnd: () => number) => void, seed: number) => { const { map } = skin(w, h, (c, _b, _s, rnd) => draw(c, rnd), seed); return map!; };
  // Quilted cloth, held by buttons.
  const lining = new THREE.MeshLambertMaterial({ emissive: 0xffffff, emissiveIntensity: 0.05, map: flat(512, 512, (g, rnd) => {
    g.fillStyle = '#6d6f5c'; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const s = g.createRadialGradient(x * 64 + 32, y * 64 + 28, 4, x * 64 + 32, y * 64 + 32, 44); s.addColorStop(0, `rgba(196,190,158,${0.1 + rnd() * 0.16})`); s.addColorStop(0.7, 'rgba(90,90,70,0.06)'); s.addColorStop(1, `rgba(10,10,6,${0.18 + rnd() * 0.16})`); g.fillStyle = s; g.fillRect(x * 64, y * 64, 64, 64); g.fillStyle = '#2c2a20'; g.beginPath(); g.arc(x * 64, y * 64, 2, 0, 7); g.fill(); }
    wear(g, rnd, 512, 512, 260);
    for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(40,30,16,${rnd() * 0.3})`; speck(g, rnd() * 512, rnd() * 512, 40 + rnd() * 90, 20 + rnd() * 70); }
  }, 12) });
  lining.emissiveMap = lining.map;
  const rubber = new THREE.MeshLambertMaterial({ map: flat(256, 256, (g, rnd) => { g.fillStyle = '#26262a'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#1c1c1f' : '#35353a'; g.fillRect(0, i * 16, 256, 7); } wear(g, rnd, 256, 256, 200); }, 3) });
  const webbing = new THREE.MeshLambertMaterial({ map: flat(256, 256, (g, rnd) => { g.fillStyle = '#8a3524'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 64; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.22)' : 'rgba(255,220,180,0.08)'; g.fillRect(i * 4, 0, 2, 256); g.fillRect(0, i * 4, 256, 2); } wear(g, rnd, 256, 256, 160); }, 5) });
  const blade = skin(1024, 64, (c, _, __, rnd) => { c.fillStyle = '#3d3f3a'; c.fillRect(0, 0, 1024, 64); wear(c, rnd, 1024, 64, 260); c.fillStyle = '#c79a2c'; c.fillRect(0, 0, 46, 64); for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(120 + i * 105, 0, 2, 64); } }, 6);
  return (paints = { hull, plate, lining, rubber, webbing, blade, blur: smear(5, 0.75, 0.5), small: smear(3, 1.6, 0.42) });
}

/** The nose points to minus z, and the door on the right is open. */
export class Helicopter {
  readonly root = new THREE.Group();
  private readonly rotor = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly beacon = glow(0xff2a14, 2);
  /** The hero in the open door. Out of sight while the picture is what they see themselves. */
  readonly hero = wearer();

  constructor() {
    const M = materials(), body = new THREE.Group(), dark = MAT.dark;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, at: P3 = [0, 0, 0], turn: P3 = [0, 0, 0], parent: THREE.Object3D = body) => { const o = new THREE.Mesh(g, m); o.position.set(...at); o.rotation.set(...turn); parent.add(o); return o; };
    add(loft(HULL, { cols: 48, step: 0.24, hole: true, map: (z, t) => [along(z), t] }), M.hull);
    this.cabin(body, M, add);

    // The door has slid back along its rails. It is as curved as the wall behind it.
    const leaf = loft([[1.56, ...CABIN.slice(1)] as Ring, [4.0, ...CABIN.slice(1)] as Ring], { cols: 96, step: 0.6, grow: 0.075, map: (z, t) => [along(z + 0.9), t] }), whole = leaf.toNonIndexed(), kept: Record<string, number[]> = { position: [], normal: [], uv: [] }, y = whole.getAttribute('position');
    for (let i = 0; i < y.count; i += 3) if ([0, 1, 2].every((k) => y.getX(i + k) > 0.4 && y.getY(i + k) > -1.12 && y.getY(i + k) < 1.14)) for (const name of Object.keys(kept)) { const a = whole.getAttribute(name); for (let k = 0; k < 3; k++) for (let n = 0; n < a.itemSize; n++) kept[name].push(a.array[(i + k) * a.itemSize + n]); }
    const door = new THREE.BufferGeometry(); for (const [name, list] of Object.entries(kept)) door.setAttribute(name, new THREE.Float32BufferAttribute(list, name === 'uv' ? 2 : 3)); add(door, M.hull);
    for (const h of [-1.13, 1.12]) { const [x] = skinAt(CABIN, turnOf(h), 0.06); rod(body, MAT.steel, v(x, h, -1.4), v(x, h, 4.05), 0.028, 0.028, 8); }

    // Two engines side by side on the roof, each behind a dust cover shaped like a mushroom, and the gearbox behind them.
    for (const x of [-0.5, 0.5]) {
      add(loft([[-2.72, 0.3, 0, 0.3], [-2.66, 0.37, 0, 0.37], [-2.3, 0.44, 0, 0.44], [-0.6, 0.5, 0, 0.47], [1.2, 0.47, 0, 0.45]], { square: 0.95, step: 0.3 }), M.plate, [x, 1.72, 0]);
      add(new THREE.CylinderGeometry(0.27, 0.27, 0.3, 24).rotateX(Math.PI / 2), dark, [x, 1.72, -2.8]);
      add(new THREE.SphereGeometry(0.37, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 0.62), M.plate, [x, 1.72, -2.94]);
      add(new THREE.TorusGeometry(0.36, 0.022, 6, 28), MAT.steel, [x, 1.72, -2.94]);
      // Exhaust pipes, black with soot.
      const out = Math.sign(x), pipe = new THREE.CatmullRomCurve3([v(x + out * 0.1, 1.74, 0.55), v(x + out * 0.42, 1.76, 0.72), v(x + out * 0.66, 1.8, 1.02)]);
      add(new THREE.TubeGeometry(pipe, 8, 0.24, 18), MAT.rust); add(new THREE.TubeGeometry(pipe, 8, 0.2, 18).scale(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x080706, side: THREE.BackSide }));
    }
    add(loft([[-2.2, 0.3, 1.5, 0.2], [-1.4, 0.72, 1.6, 0.42], [-0.4, 0.86, 1.68, 0.62], [0.6, 0.86, 1.7, 0.68], [1.8, 0.78, 1.62, 0.6], [3, 0.52, 1.45, 0.42], [4.1, 0.2, 1.3, 0.2], [4.3, 0.02, 1.28, 0.02]], { step: 0.35, square: 0.9 }), M.plate);
    // The tail: a fin that leans back, a stabiliser on each side, and the skid below.
    const fin = add(loft([[0, 0.12, 0, 0.72], [0.9, 0.1, 0.02, 0.58], [2.1, 0.07, 0.04, 0.42], [2.28, 0.015, 0.04, 0.32]], { cols: 20, square: 1 }), M.plate); fin.rotation.set(-Math.PI / 2 + 0.52, 0, 0); fin.position.set(0, 1.12, 11.75);
    for (const s of [-1, 1]) { const wing = add(loft([[0, 0.38, 0, 0.06], [1.25, 0.28, 0, 0.04], [1.36, 0.16, 0, 0.012]], { cols: 16, square: 1 }), M.plate); wing.rotation.y = (s * Math.PI) / 2; wing.position.set(s * 0.2, 1.08, 10.4); }
    rod(body, MAT.steel, v(0, 0.95, 11.4), v(0, 0.12, 12.2), 0.045, 0.04, 8); rod(body, MAT.steel, v(0, 0.98, 12.1), v(0, 0.14, 12.2), 0.03, 0.03, 8);
    add(new THREE.CylinderGeometry(0.17, 0.2, 0.3, 18).rotateZ(Math.PI / 2), M.plate, [0.16, 2.9, 12.72]);
    // Fuel: a long tank on the left. The right side stays free for whoever jumps.
    add(loft([[-2.3, 0.02, 0, 0.02], [-2.2, 0.2, 0, 0.2], [-1.95, 0.36, 0, 0.36], [-1.5, 0.43, 0, 0.43], [1.9, 0.43, 0, 0.43], [2.35, 0.36, 0, 0.36], [2.6, 0.2, 0, 0.2], [2.7, 0.02, 0, 0.02]], { square: 1, step: 0.5 }), M.plate, [-1.62, -0.82, 0]);
    for (const z of [-1.2, 0.2, 1.6]) add(new THREE.TorusGeometry(0.44, 0.022, 5, 24), MAT.steel, [-1.62, -0.82, z]);
    // Wheels on struts: one pair under the nose, one wheel on each side.
    const wheel = (x: number, z: number, r = 0.42) => { add(new THREE.TorusGeometry(r * 0.68, r * 0.32, 12, 26).rotateY(Math.PI / 2).scale(1.05, 1, 1), M.rubber, [x, r - 2.5, z]); add(new THREE.CylinderGeometry(r * 0.48, r * 0.48, r * 0.42, 18).rotateZ(Math.PI / 2), MAT.steel, [x, r - 2.5, z]); };
    for (const s of [-1, 1]) {
      wheel(s * 2.08, 2.5); wheel(s * 0.2, -4, 0.3);
      add(new THREE.SphereGeometry(0.15, 14, 10).scale(0.8, 1.2, 1), M.plate, [s * 1.4, 0.08, 2.45]); rod(body, MAT.steel, v(s * 1.38, 0.1, 2.45), v(s * 1.86, -1.2, 2.5), 0.085, 0.085, 12); rod(body, MAT.white, v(s * 1.86, -1.2, 2.5), v(s * 1.95, -1.95, 2.5), 0.05, 0.05, 12);
      rod(body, MAT.steel, v(s * 0.8, -1.2, 2.1), v(s * 2, -2.06, 2.5), 0.06, 0.05, 10); rod(body, MAT.steel, v(s * 0.8, -1.2, 3), v(s * 2, -2.06, 2.5), 0.05, 0.05, 10);
    }
    rod(body, MAT.steel, v(0, -1.1, -3.9), v(0, -2.14, -4), 0.075, 0.06, 12); rod(body, MAT.steel, v(0, -1.2, -3.1), v(0, -1.95, -3.95), 0.04, 0.04, 8); rod(body, MAT.steel, v(-0.26, -2.2, -4), v(0.26, -2.2, -4), 0.045, 0.045, 8);
    // A winch over the door, aerials, the pitot tubes, wipers, and steps to the engines.
    rod(body, MAT.steel, v(1.1, 1.36, 1.1), v(1.86, 1.52, 1.1), 0.05, 0.04, 10); add(new THREE.CylinderGeometry(0.13, 0.13, 0.32, 18).rotateX(Math.PI / 2), M.plate, [1.82, 1.4, 1.1]); rod(body, dark, v(1.82, 1.3, 1.1), v(1.82, 1.02, 1.1), 0.012, 0.012, 6); add(new THREE.TorusGeometry(0.05, 0.014, 6, 14, 4.6), MAT.yellow, [1.82, 0.96, 1.1]);
    for (const s of [-1, 1]) { rod(body, MAT.steel, v(s * 0.62, -0.95, -5.4), v(s * 0.62, -1.02, -6.5), 0.022, 0.014, 8); rod(body, dark, v(s * 0.12, 0.36, -5.68), v(s * 0.52, 0.62, -5.32), 0.012, 0.012, 5); }
    rod(body, dark, v(0, 1.42, 5.2), v(0, 2.2, 5.5), 0.016, 0.008, 6); rod(body, dark, v(0, 1.3, 6.2), v(0, 2.42, 11.95), 0.006, 0.006, 4);
    for (const z of [7.4, 9]) rod(body, dark, v(0, 0.5, z), v(0, 0.12, z + 0.12), 0.014, 0.01, 6);
    // The mast.
    rod(body, MAT.steel, v(0, 2.2, 0), v(0, 2.8, 0), 0.2, 0.15, 18); add(new THREE.CylinderGeometry(0.44, 0.52, 0.09, 26), MAT.steel, [0, 2.46, 0]);
    this.root.add(freeze(body));

    const hub = new THREE.Group();
    add(new THREE.CylinderGeometry(0.3, 0.36, 0.26, 24), MAT.steel, [0, 0, 0], [0, 0, 0], hub); add(new THREE.SphereGeometry(0.24, 18, 10).scale(1, 0.7, 1), dark, [0, 0.16, 0], [0, 0, 0], hub);
    for (let i = 0; i < 5; i++) {
      const arm = new THREE.Group(); arm.rotation.y = (i / 5) * Math.PI * 2;
      rod(arm, MAT.steel, v(0, 0, 0), v(0, 0.03, -1.05), 0.11, 0.085, 12); add(new THREE.SphereGeometry(0.14, 12, 8), dark, [0, 0.02, -0.62], [0, 0, 0], arm); rod(arm, dark, v(0.2, 0, -0.3), v(0.22, 0.02, -1.1), 0.05, 0.05, 8); rod(arm, MAT.steel, v(-0.16, -0.32, -0.3), v(-0.16, 0, -0.85), 0.022, 0.022, 6);
      // The blades carry the weight, so they bend up towards their tips.
      const air = add(loft([[-10.4, 0.2, 0.62, 0.008], [-10.3, 0.25, 0.6, 0.02], [-7, 0.26, 0.28, 0.026], [-4, 0.26, 0.1, 0.032], [-1.7, 0.26, 0.03, 0.038], [-1.05, 0.1, 0.02, 0.05]], { cols: 12, step: 1.2, square: 1, map: (z, t) => [(z + 10.4) / 9.4, t] }), M.blade, [0, 0, 0], [0, 0, 0], arm); air.rotation.z = 0.1;
      hub.add(arm);
    }
    this.rotor.add(freeze(hub));
    this.rotor.position.y = 2.86;
    // A shallow cone, as high as the blades.
    const disc = new THREE.CircleGeometry(10.4, 40, 0).toNonIndexed(), p = disc.getAttribute('position');
    disc.rotateX(-Math.PI / 2);
    for (let i = 0; i < p.count; i++) p.setY(i, 0.3 * Math.hypot(p.getX(i), p.getZ(i)) / 10.4);
    this.rotor.add(new THREE.Mesh(disc, M.blur));
    const fan = new THREE.Group();
    add(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 16).rotateZ(Math.PI / 2), MAT.steel, [0, 0, 0], [0, 0, 0], fan);
    for (let i = 0; i < 3; i++) { const arm = new THREE.Group(); arm.rotation.x = (i / 3) * Math.PI * 2; add(loft([[-1.72, 0.012, 0, 0.12], [-1.66, 0.02, 0, 0.14], [-0.4, 0.03, 0, 0.13], [-0.1, 0.04, 0, 0.05]], { cols: 10, step: 0.6, square: 1, map: (z, t) => [(z + 1.72) / 2, t] }), M.blade, [0, 0, 0], [0, 0, 0.25], arm); fan.add(arm); }
    this.tail.add(freeze(fan));
    const small = new THREE.Mesh(new THREE.CircleGeometry(1.74, 32), M.small); small.rotation.y = Math.PI / 2; this.tail.add(small);
    this.tail.position.set(0.42, 2.9, 12.72);
    this.root.add(this.rotor, this.tail);
    for (const at of [[0, -1.42, -1], [0, 3.2, 13.02]] as P3[]) add(new THREE.SphereGeometry(0.1, 12, 8), this.beacon, at, [0, 0, 0], this.root);
    for (const [s, c] of [[-1, 0xff3020], [1, 0x30ff70]]) add(new THREE.SphereGeometry(0.055, 8, 6), glow(c, 1.6), [s * 1.4, 0.02, -2.72], [0, 0, 0], this.root);
    this.hero.position.set(0.95, DOOR.y0, 0.68); this.hero.rotation.y = -Math.PI / 2;
    this.root.add(this.hero);
    this.root.rotation.order = 'YXZ';
    // Shadows are not redrawn every frame, so a moving one would freeze on the ground.
    this.root.traverse((o) => { o.castShadow = false; });
  }

  /** The room inside, as far as it can be seen: quilted walls, ribs, a bench and the frame of the door. */
  private cabin(body: THREE.Group, M: ReturnType<typeof materials>, add: (g: THREE.BufferGeometry, m: THREE.Material, at?: P3, turn?: P3, parent?: THREE.Object3D) => THREE.Mesh): void {
    const IN = -0.09, room: Ring[] = [[-3.6, ...CABIN.slice(1)] as Ring, [4.05, ...CABIN.slice(1)] as Ring], perimeter = 8;
    add(loft(room, { cols: 48, step: 0.6, grow: IN, inside: true, hole: true, map: (z, t) => [z / 2, (t * perimeter) / 2] }), M.lining);
    // The edge of the hole, as thick as the wall.
    const frame: THREE.Vector3[] = [], strip = (a: P3[], b: P3[]) => { for (let i = 0; i < a.length - 1; i++) for (const q of [a[i], b[i], a[i + 1], a[i + 1], b[i], b[i + 1]]) frame.push(v(...q)); };
    const up = Array.from({ length: 13 }, (_, i) => mix(SILL, LINTEL, i / 12)), at = (z: number, t: number, grow: number) => skinAt([z, ...CABIN.slice(1)] as Ring, t, grow);
    for (const [z, first, second] of [[DOOR.z0, 0.012, IN], [DOOR.z1, IN, 0.012]]) strip(up.map((t) => at(z, t, first)), up.map((t) => at(z, t, second)));
    for (const [t, first, second] of [[LINTEL, 0.012, IN], [SILL, IN, 0.012]]) strip([at(DOOR.z0, t, first), at(DOOR.z1, t, first)], [at(DOOR.z0, t, second), at(DOOR.z1, t, second)]);
    const edge = new THREE.BufferGeometry().setFromPoints(frame); edge.computeVertexNormals(); edge.setAttribute('uv', new THREE.Float32BufferAttribute(frame.flatMap((p) => [p.z + p.x, p.y]), 2)); add(edge, MAT.steel);
    // Ribs, and a stout frame round the door.
    const hoop = (z: number, r: number, m: THREE.Material, t0 = 0, t1 = 1, grow = IN - 0.02) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => v(...at(z, mix(t0, t1, i / 29), grow)))), 48, r, 8), m);
    for (const z of [-3, -2.15, 2.35, 3.2]) hoop(z, 0.035, MAT.olive);
    for (const z of [DOOR.z0 - 0.06, DOOR.z1 + 0.06]) hoop(z, 0.045, MAT.olive, 0.06, 0.94);
    const [head] = at(0, LINTEL + 0.012, IN - 0.02); rod(body, MAT.olive, v(head, DOOR.y1 + 0.08, DOOR.z0), v(head, DOOR.y1 + 0.08, DOOR.z1), 0.045, 0.045, 10);
    // Floor with treads, its worn sill, and the rail that the door runs on.
    const floor = add(new THREE.BoxGeometry(2.3, 0.07, 7.6), M.rubber, [0, DOOR.y0 - 0.035, 0.2]); const uv = floor.geometry.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 6);
    box(body, MAT.steel, [0.16, 0.03, DOOR.z1 - DOOR.z0], [at(0, SILL, 0)[0] - 0.05, DOOR.y0 + 0.012, (DOOR.z0 + DOOR.z1) / 2]);
    for (let i = 0; i < 12; i++) add(new THREE.CylinderGeometry(0.016, 0.018, 0.012, 8), BOLT, [at(0, SILL, 0)[0] - 0.05, DOOR.y0 + 0.033, mix(DOOR.z0 + 0.1, DOOR.z1 - 0.1, i / 11)]);
    // Grips beside the door, bent at both ends.
    for (const z of [DOOR.z0 - 0.17, DOOR.z1 + 0.17]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(1.23, -0.52, z), v(1.12, -0.46, z), v(1.1, -0.36, z), v(1.1, 0.62, z), v(1.12, 0.74, z), v(1.2, 0.8, z)]), 24, 0.022, 10), MAT.yellow);
    // Round windows with the sky in them, belts, a fire extinguisher, a first-aid box and cables under the roof.
    for (const [side, z] of [[1, -2.42], [1, 2.62], [-1, -1.75], [-1, -0.6], [-1, 0.55], [-1, 1.7]]) { const t = turnOf(0.42), [x, y] = at(z, t, IN - 0.035), low = at(z, t - 0.01, IN), high = at(z, t + 0.01, IN), pane = new THREE.Group(); pane.position.set(side * x, y, z); pane.rotation.set(0, (-side * Math.PI) / 2, 0); body.add(pane); const lean = Math.atan2(low[0] - high[0], high[1] - low[1]); add(new THREE.CircleGeometry(0.22, 26), SKY, [0, 0, 0], [lean, 0, 0], pane); add(new THREE.TorusGeometry(0.23, 0.035, 8, 28), BOLT, [0, 0, 0], [lean, 0, 0], pane); }
    for (const z of [-1.72, 1.98]) for (const s of [-0.09, 0.09]) rod(body, M.webbing, v(1.14, 0.95, z + s), v(1.18, -0.6, z - s * 0.4), 0.02, 0.02, 5);
    add(new THREE.CapsuleGeometry(0.085, 0.36, 6, 16), MAT.red, [1.02, -0.72, -1.72]); add(new THREE.CylinderGeometry(0.03, 0.045, 0.1, 10), BOLT, [1.02, -0.42, -1.72]);
    box(body, MAT.white, [0.12, 0.26, 0.34], [1.12, -0.55, 2.02]); box(body, MAT.red, [0.004, 0.16, 0.05], [1.057, -0.55, 2.02]); box(body, MAT.red, [0.004, 0.05, 0.16], [1.056, -0.55, 2.02]);
    for (let i = 0; i < 4; i++) rod(body, BOLT, v(0.72 + i * 0.045, 1.2 - i * 0.025, -3.5), v(0.72 + i * 0.045, 1.2 - i * 0.025, 3.9), 0.014, 0.014, 6);
    // The bench on the other side.
    box(body, M.webbing, [0.44, 0.045, 5.4], [-0.95, -0.6, 0.2]); rod(body, MAT.steel, v(-0.73, -0.61, -2.5), v(-0.73, -0.61, 2.9), 0.022, 0.022, 8);
    for (let z = -2.4; z < 3; z += 0.88) rod(body, MAT.steel, v(-0.73, -0.61, z), v(-0.78, -1.08, z), 0.018, 0.018, 8);
    // Walls at both ends, and the way to the pilots.
    for (const [z, turn] of [[-3.55, 0], [4, Math.PI]]) add(new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: 40 }, (_, i) => { const [x, y] = at(0, i / 40, IN); return new THREE.Vector2(x, y); }))), M.lining, [0, 0, z], [0, turn, 0]);
    box(body, BOLT, [0.72, 1.7, 0.03], [0, -0.22, -3.53]); for (const x of [-0.37, 0.37]) rod(body, MAT.olive, v(x, -1.08, -3.5), v(x, 0.64, -3.5), 0.03, 0.03, 8);
  }

  update(t: number): void {
    this.rotor.rotation.y = t * 21;
    this.tail.rotation.x = t * 40;
    this.beacon.color.setRGB(2.4, 0.3, 0.12).multiplyScalar(t % 1.1 < 0.16 ? 1 : 0.12);
  }
}
const SKY = glow(0xc8a870, 0.55), BOLT = MAT.dark;
