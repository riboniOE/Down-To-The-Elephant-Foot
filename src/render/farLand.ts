/** The land beyond the town, up to and past the plant, so that it does not end where the streets do. */
import * as THREE from 'three';
import type { Level } from '../level/city';
import { rolling } from '../level/ground';
import { distanceTo } from '../level/shapes';

/** How far it reaches, the side of its squares, and how much deeper it lies than the land that is drawn in detail. */
const REACH = 3600, STEP = 80, DEEPER = 1.6;

export function buildFarLand(level: Level, grass: THREE.Texture): THREE.Mesh {
  const { bounds: b, ground, source } = level, x0 = b.x0 - REACH, z0 = b.z0 - REACH, cols = Math.ceil((b.x1 - b.x0 + 2 * REACH) / STEP) + 1, rows = Math.ceil((b.z1 - b.z0 + 2 * REACH) / STEP) + 1;
  const position: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = x0 + c * STEP, z = z0 + r * STEP, away = distanceTo(source.perimeter, x, z), k = Math.min(1, Math.max(0, (away - 650) / 700));
    // Where no single trees stand any more, their tops are the ground.
    const crowns = k * (9 + rolling(x, z, 170) * 3);
    position.push(x, ground.land(x, z) - DEEPER + crowns + k * rolling(x, z, 640) * 6, z);
    uv.push(x / 23, z / 23);
    // Pines are dark and birches yellow, in the same groves as the trees that stand closer by.
    const grove = 0.5 + 0.5 * rolling(x, z, 190), light = 0.62 + rolling(x + 50, z, 330) * 0.16;
    color.push(light * (1.05 + 0.75 * (1 - grove) * k), light * (1.05 + 0.1 * (1 - grove) * k), light * 0.7);
  }
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = r * cols + c, d = a + cols; index.push(a, d, a + 1, a + 1, d, d + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: grass, vertexColors: true }));
  m.frustumCulled = false;
  return m;
}
