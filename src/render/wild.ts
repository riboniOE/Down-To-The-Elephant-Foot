/** A year in which nobody is left to cut anything down: trees that grow through floors, ivy on walls, and grass between the slabs. */
import * as THREE from 'three';
import { seeded } from '../random';
import { MAT, freeze, rod, v } from './scenery';
import { foliage, grassBlades } from './textures';

type Card = { at: THREE.Vector3; size: number; turn: THREE.Euler; tone: number };

export function buildWild(list: { x: number; y: number; z: number; high: number }[], hall: { x0: number; x1: number; z0: number; z1: number; y: number; top: number }): THREE.Group {
  const root = new THREE.Group(), wood = new THREE.Group(), rnd = seeded(2090), leaves: Card[] = [], grass: Card[] = [];
  const spread = (k: number) => (rnd() - 0.5) * 2 * k;
  for (const t of list) {
    const thick = 0.045 + t.high * 0.028, bend = v(spread(0.35), 0, spread(0.35)), line = [0, 0.3, 0.62, 1].map((k) => v(t.x + bend.x * k * k * 1.6 + (k ? spread(0.1) : 0), t.y - 0.1 + t.high * k, t.z + bend.z * k * k * 1.6 + (k ? spread(0.1) : 0)));
    for (let i = 1; i < line.length; i++) rod(wood, MAT.bark, line[i - 1], line[i], thick * (1.25 - i * 0.28), thick * (0.98 - i * 0.26), 8);
    // Roots have lifted the floor.
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + rnd(), r = thick * (4 + rnd() * 4); rod(wood, MAT.bark, v(t.x, t.y + thick * 1.6, t.z), v(t.x + Math.cos(a) * r, t.y - 0.03, t.z + Math.sin(a) * r), thick * 0.6, thick * 0.16, 5); }
    const crown = t.high * 0.36;
    for (let i = 0; i < 6; i++) {
      const k = 0.5 + i * 0.08, from = line[1].clone().lerp(line[3], (k - 0.3) / 0.7), a = i * 2.4 + rnd(), to = from.clone().add(v(Math.cos(a) * crown * 0.8, t.high * 0.16, Math.sin(a) * crown * 0.8));
      rod(wood, MAT.bark, from, to, thick * 0.4, thick * 0.12, 5);
      for (let c = 0; c < 4; c++) leaves.push({ at: from.clone().lerp(to, 0.45 + c * 0.2).add(v(spread(0.18), spread(0.16), spread(0.18)).multiplyScalar(t.high / 3)), size: (0.55 + rnd() * 0.4) * (t.high / 3) ** 0.8, turn: new THREE.Euler(spread(1.2), rnd() * 6.283, spread(0.6)), tone: rnd() });
    }
  }
  // Ivy climbs both walls, thickest at the bottom and in some places more than in others.
  const { x0, x1, z0, z1, y, top } = hall;
  for (let i = 0; i < 460; i++) {
    const side = i % 2, z = z0 + rnd() * (z1 - z0), wet = 0.5 + 0.5 * Math.sin(z * 0.55 + side * 2), h = rnd() ** (1.7 - wet) * (top - y) * (0.35 + wet * 0.65);
    leaves.push({ at: v(side ? x0 + 0.05 + rnd() * 0.12 : x1 - 0.05 - rnd() * 0.12, y + h, z), size: 0.42 + rnd() * 0.5, turn: new THREE.Euler(spread(0.35), (side ? 1 : -1) * Math.PI / 2 + spread(0.35), rnd() * 6.283), tone: rnd() * 0.6 });
  }
  // It hangs from the ceiling as well.
  for (let i = 0; i < 26; i++) { const x = x0 + 0.5 + rnd() * (x1 - x0 - 1), z = z0 + rnd() * (z1 - z0), long = 0.35 + rnd() * 0.85; rod(wood, MAT.bark, v(x, top, z), v(x + spread(0.08), top - long, z), 0.012, 0.007, 4); for (let k = 0; k < 4; k++) leaves.push({ at: v(x, top - long * (k / 3), z), size: 0.3 - k * 0.04, turn: new THREE.Euler(spread(0.4), rnd() * 6.283, spread(0.4)), tone: rnd() }); }
  // Grass is thick along the walls. In the middle someone still walks.
  for (let i = 0; i < 620; i++) { const e = rnd() ** 1.8, x = i % 2 ? x0 + e * 1.7 : x1 - e * 1.7, size = 0.3 + rnd() * 0.5 * (1 - e * 0.7); grass.push({ at: v(x, y + size * 0.46, z0 + rnd() * (z1 - z0)), size, turn: new THREE.Euler(spread(0.14), rnd() * 6.283, 0), tone: rnd() }); }
  for (const t of list) for (let i = 0; i < 9; i++) { const size = 0.35 + rnd() * 0.45; grass.push({ at: v(t.x + spread(0.9), t.y + size * 0.46, t.z + spread(0.9)), size, turn: new THREE.Euler(0, rnd() * 6.283, 0), tone: rnd() }); }

  const cards = (all: Card[], map: THREE.Texture, wide: number, a: THREE.Color, b: THREE.Color) => {
    const g = new THREE.PlaneGeometry(wide, 1, 2, 2), p = g.getAttribute('position');
    // A little hollow, so that no card is ever quite flat. All of them take the light from above.
    for (let i = 0; i < p.count; i++) p.setZ(i, (p.getX(i) ** 2 + p.getY(i) ** 2) * -0.45);
    g.computeVertexNormals();
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0x2c4020, emissiveMap: map }), all.length), o = new THREE.Object3D();
    all.forEach((c, i) => { o.position.copy(c.at); o.rotation.copy(c.turn); o.scale.setScalar(c.size); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, a.clone().lerp(b, c.tone)); });
    m.frustumCulled = false;
    root.add(m);
  };
  cards(leaves, foliage('leaves', [118, 158, 72], 91), 1, new THREE.Color(0x86a070), new THREE.Color(0xd8e08c));
  cards(grass, grassBlades(), 1.2, new THREE.Color(0x7fae5c), new THREE.Color(0xc8c870));
  root.add(freeze(wood));
  return root;
}
