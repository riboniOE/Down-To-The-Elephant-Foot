/** The Duga: a curtain of steel cages between masts, seen from the ground below it and from ten kilometres away. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ALONG, MASTS, OUT, SMALL } from '../level/duga';
import type { Spot } from '../level/shapes';
import { MAT } from './scenery';

const HIGH = 150, LOW = 90;

/** The antenna is so large that the haze hides it later than everything else. */
export function clearer<T extends THREE.Material>(m: T, part: number): T {
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replaceAll('fogDensity', `(fogDensity * ${part.toFixed(3)})`)); };
  m.customProgramCacheKey = () => `clearer${part}`;
  return m;
}

function beam(a: [number, number, number], b: [number, number, number], thick: number): THREE.BufferGeometry {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(thick, thick, d.length(), 4, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** One mast: four legs, and crossed struts between them. */
function mast(): THREE.BufferGeometry {
  const W = 0.95, BAY = 7.5, parts: THREE.BufferGeometry[] = [], corner: Spot[] = [[-W, -W], [W, -W], [W, W], [-W, W]];
  for (const [x, z] of corner) parts.push(beam([x, -2, z], [x, HIGH, z], 0.17));
  for (let i = 0; i * BAY < HIGH; i++) corner.forEach(([x, z], k) => {
    const [p, q] = corner[(k + 1) % 4], y = i * BAY;
    parts.push(beam([x, y + BAY, z], [p, y + BAY, q], 0.07), i % 2 ? beam([x, y, z], [p, y + BAY, q], 0.07) : beam([p, y, q], [x, y + BAY, z], 0.07));
  });
  // Arms that carry the cages in front, and the curtain of wires behind.
  for (let y = 12; y < HIGH - 4; y += 16.4) parts.push(beam([0, y + 4, -1], [0, y + 4, 4.6], 0.1), beam([0, y, 1], [0, y + 4, 4.6], 0.07));
  return mergeGeometries(parts)!;
}

/** Everything thin between the masts, as pairs of points. `n` is metres in front of the line of the masts. */
function wires(line: Spot[], ground: (x: number, z: number) => number, high: number, rows: number, coarse = false): number[] {
  const out: number[] = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]], g0 = ground(...a), g1 = ground(...b), long = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / long, uz = (b[1] - a[1]) / long;
    const at = (s: number, y: number, n: number) => out.push(a[0] + ux * s + OUT[0] * n, g0 + ((g1 - g0) * s) / long + y, a[1] + uz * s + OUT[1] * n);
    for (let y = 6; y < high; y += coarse ? 12 : 2.05) { at(0, y, -1.2); at(long, y, -1.2); }
    for (let r = 0; r < rows; r++) {
      const y = 10 + (r * (high - 14)) / (rows - 1), half = long / 2;
      if (coarse) { at(0, y, 4); at(long, y, 4); continue; }
      at(0.6, y, 4.6); at(long - 0.6, y, 4.6);
      // Two cages hang end to end: a cone, a drum of eight wires, and a cone.
      for (const c of [half / 2 + 0.3, long - half / 2 - 0.3]) {
        const reach = half / 2 - 1.1, cone = 2.3, R = 1.45;
        for (let k = 0; k < 8; k++) {
          const t = (k / 8) * 6.283, dy = Math.sin(t) * R, dn = Math.cos(t) * R, u = ((k + 1) / 8) * 6.283, ey = Math.sin(u) * R, en = Math.cos(u) * R;
          at(c - reach, y, 4.6); at(c - reach + cone, y + dy, 4.6 + dn);
          at(c - reach + cone, y + dy, 4.6 + dn); at(c + reach - cone, y + dy, 4.6 + dn);
          at(c + reach - cone, y + dy, 4.6 + dn); at(c + reach, y, 4.6);
          for (const s of [c - reach + cone, c + reach - cone]) { at(s, y + dy, 4.6 + dn); at(s, y + ey, 4.6 + en); }
        }
      }
    }
  }
  return out;
}

export function antenna(ground: (x: number, z: number) => number): THREE.Group {
  const root = new THREE.Group(), one = mast(), steel = clearer(new THREE.MeshLambertMaterial({ map: MAT.rust.map, color: 0xa8a29a }), 0.42), m = new THREE.Matrix4();
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(OUT[0], OUT[1]));
  for (const [line, high, thick] of [[MASTS, HIGH, 1], [SMALL, LOW, 0.8]] as const) {
    const masts = new THREE.InstancedMesh(one, steel, line.length);
    line.forEach(([x, z], i) => masts.setMatrixAt(i, m.compose(new THREE.Vector3(x, ground(x, z), z), turn, new THREE.Vector3(thick, high / HIGH, thick))));
    masts.castShadow = true;
    root.add(masts);
    // Heavy beams from mast to mast.
    const beams = line.slice(1).flatMap((b, i) => [0.1, 0.32, 0.55, 0.78, 0.995].flatMap((k) => [-0.9, 0.9].map((n) => {
      const a = line[i];
      return beam([a[0] + OUT[0] * n, ground(...a) + high * k, a[1] + OUT[1] * n], [b[0] + OUT[0] * n, ground(...b) + high * k, b[1] + OUT[1] * n], 0.12);
    })));
    root.add(new THREE.Mesh(mergeGeometries(beams)!, steel));
    const thin = new THREE.BufferGeometry();
    thin.setAttribute('position', new THREE.Float32BufferAttribute(wires([...line], ground, high, high === HIGH ? 17 : 11), 3));
    root.add(new THREE.LineSegments(thin, clearer(new THREE.LineBasicMaterial({ color: 0x2a2620 }), 0.42)));
  }
  return root;
}

/** The same from far away: only its outline. Its origin is `from`, a place on the plan of the radar. */
export function outline(from: Spot): { root: THREE.Group; tint: THREE.Color } {
  const root = new THREE.Group(), ink = new THREE.MeshBasicMaterial({ color: 0x3a3428, fog: false }), thin = new THREE.LineBasicMaterial({ color: 0x3a3428, fog: false });
  thin.color = ink.color;
  for (const [line, high, rows] of [[MASTS, HIGH, 17], [SMALL, LOW, 11]] as const) {
    const moved = line.map(([x, z]): Spot => [x - from[0], z - from[1]]);
    root.add(new THREE.Mesh(mergeGeometries([...moved.map(([x, z]) => beam([x, 0, z], [x, high, z], 1)), ...moved.slice(1).flatMap((b, i) => [0.3, 0.65, 0.99].map((k) => beam([moved[i][0], high * k, moved[i][1]], [b[0], high * k, b[1]], 0.45)))])!, ink));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(wires(moved, () => 0, high, rows, true), 3));
    root.add(new THREE.LineSegments(g, thin));
  }
  return { root, tint: ink.color };
}

export { ALONG, OUT };
