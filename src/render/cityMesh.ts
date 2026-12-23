import * as THREE from 'three';
import { isHard, nearby, type Level } from '../level/city';
import { distanceTo, inside, middle, strip, type Prism, type Spot, type Surface } from '../level/shapes';
import { TILE, grassBlades, surfaceMaterials } from './textures';

/** Side of the squares the city is cut into, so that what is out of view is not drawn. */
const CHUNK = 160;
/** How far the ground reaches. The haze hides its edge. */
const LAND = 900;

class Triangles {
  position: number[] = []; normal: number[] = []; uv: number[] = []; color: number[] = [];

  vertex(p: number[], n: number[], u: number, v: number, c: number[], shade: number): void {
    this.position.push(...p);
    this.normal.push(...n);
    this.uv.push(u, v);
    this.color.push(c[0] * shade, c[1] * shade, c[2] * shade);
  }

  mesh(material: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    return m;
  }
}

const WHITE = [1, 1, 1];
/** Walls are cut into whole windows of this width. */
const WINDOW: Partial<Record<Surface, number>> = { panel: 3, glass: 4 };

function flat(out: Triangles, outline: Spot[], y: number, up: boolean, surface: Surface, tint: number[], shade: number, holes: Spot[][] = []): void {
  const [tw, th] = TILE[surface];
  const v2 = (list: Spot[]) => list.map(([x, z]) => new THREE.Vector2(x, z));
  const points = [outline, ...holes].flat();
  for (const face of THREE.ShapeUtils.triangulateShape(v2(outline), holes.map(v2))) {
    const [a, b, c] = face.map((i) => points[i]);
    const clockwise = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
    for (const [x, z] of clockwise === up ? [a, c, b] : [a, b, c]) {
      out.vertex([x, y, z], [0, up ? 1 : -1, 0], x / tw, z / th, tint, shade);
    }
  }
}

function sides(out: Triangles, b: Prism): void {
  const [tw, th] = TILE[b.side];
  let area = 0;
  for (let i = 0; i < b.outline.length; i++) {
    const [ax, az] = b.outline[i], [bx, bz] = b.outline[(i + 1) % b.outline.length];
    area += ax * bz - bx * az;
  }
  const ring = area > 0 ? [...b.outline].reverse() : b.outline;
  let u = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 0.01) continue;
    const window = WINDOW[b.side];
    const u1 = u + (window ? Math.max(window, Math.round(l / window) * window) : l);
    const n = [-(bz - az) / l, 0, (bx - ax) / l];
    // Walls darken towards the ground, where damp and dirt collect.
    const cuts = [b.y0, ...[0, 1.6].filter((y) => y > b.y0 && y < b.y1), b.y1];
    const shade = (y: number) => (y < -0.3 ? 0.45 : y < 1 ? 0.6 : 1);
    for (let k = 1; k < cuts.length; k++) {
      const y0 = cuts[k - 1], y1 = cuts[k];
      const corners: [number, number, number, number][] = [
        [ax, y0, az, u], [bx, y0, bz, u1], [bx, y1, bz, u1], [ax, y0, az, u], [bx, y1, bz, u1], [ax, y1, az, u],
      ];
      for (const [x, y, z, uu] of corners) out.vertex([x, y, z], n, uu / tw, y / th, b.tint, shade(y));
    }
    u = u1;
  }
}

/** Turns outlines on the map into walls, roofs, streets and ground. */
export function buildCityMesh(level: Level): THREE.Group {
  const materials = surfaceMaterials();
  const group = new THREE.Group();
  const chunks = new Map<string, Triangles>();
  const chunk = (surface: Surface, [x, z]: Spot): Triangles => {
    const key = `${surface}/${Math.floor(x / CHUNK)}/${Math.floor(z / CHUNK)}`;
    let t = chunks.get(key);
    if (!t) chunks.set(key, (t = new Triangles()));
    return t;
  };
  for (const b of level.prisms) {
    const at = middle(b.outline);
    sides(chunk(b.side, at), b);
    flat(chunk('roof', at), b.outline, b.y1, true, 'roof', b.tint, 1);
    if (b.y0 > 1) flat(chunk('concrete', at), b.outline, b.y0, false, 'concrete', b.tint, 0.6);
  }
  for (const h of level.hollows) {
    const at = middle(h.outline);
    sides(chunk('concrete', at), { outline: h.outline, y0: -5, y1: h.y, side: 'concrete', tint: [1, 1, 1] });
    flat(chunk('concrete', at), h.outline, h.y, true, 'concrete', WHITE, 0.6);
  }
  for (const [key, t] of chunks) {
    const m = t.mesh(materials[key.split('/')[0] as Surface]);
    m.castShadow = true;
    group.add(m);
  }

  // Ground layers lie on top of each other, so each one is pushed back a little less than the last.
  const layer = (surface: Surface, order: number, fill: (t: Triangles) => void) => {
    const material = materials[surface].clone();
    material.polygonOffset = true;
    material.polygonOffsetFactor = material.polygonOffsetUnits = order;
    const t = new Triangles();
    fill(t);
    group.add(t.mesh(material));
  };
  const stairwell = level.hollows.length
    ? [[level.hollows[0].outline[0], level.hollows[0].outline[1], level.hollows.at(-1)!.outline[2], level.hollows.at(-1)!.outline[3]]]
    : [];
  layer('grass', 4, (t) => flat(t, [[-LAND, -LAND], [LAND, -LAND], [LAND, LAND], [-LAND, LAND]], 0, true, 'grass', WHITE, 1, stairwell));
  layer('paving', 3, (t) => { for (const p of [...level.paving, ...level.source.plazas]) flat(t, p, 0.01, true, 'paving', WHITE, 1); });
  const streets = (t: Triangles, wide: boolean, y: number, surface: Surface) => {
    for (const r of level.roads) {
      if (r.width > 3 !== wide) continue;
      for (let i = 1; i < r.p.length; i++) {
        const [a, b] = [r.p[i - 1], r.p[i]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 0.1) continue;
        // A little longer than needed, which fills the bends.
        const ex = ((b[0] - a[0]) / l) * r.width * 0.3, ez = ((b[1] - a[1]) / l) * r.width * 0.3;
        flat(t, strip([a[0] - ex, a[1] - ez], [b[0] + ex, b[1] + ez], r.width), y, true, surface, WHITE, 1);
      }
    }
  };
  layer('paving', 2, (t) => streets(t, false, 0.02, 'paving'));
  layer('asphalt', 1, (t) => streets(t, true, 0.03, 'asphalt'));
  layer('sludge', 0, (t) => { for (const s of level.source.sludge) flat(t, s, 0.05, true, 'sludge', WHITE, 1); });
  return group;
}

/** Tall dry grass that grows wherever the viewer is, and nowhere else. */
export class Grass {
  private static readonly SPACING = 1.15;
  private static readonly REACH = 46;
  readonly mesh: THREE.InstancedMesh;
  private at: Spot = [1e9, 1e9];
  /** What grows on each square metre or so, worked out once. */
  private readonly known = new Map<number, boolean>();
  private readonly tiles = new Map<string, ReturnType<typeof nearby>>();

  constructor(private readonly level: Level) {
    const blade = new THREE.PlaneGeometry(1.5, 1).translate(0, 0.45, 0);
    // Pointing the normals up lights the grass like the ground it grows from.
    const n = blade.getAttribute('normal');
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    // Both faces are real, because a double-sided material would turn the back's normals down.
    const faces = [...blade.index!.array];
    blade.setIndex([...faces, ...faces.reverse()]);
    const material = new THREE.MeshLambertMaterial({ map: grassBlades(), alphaTest: 0.5, color: 0x8c9c78 });
    const side = Math.ceil((Grass.REACH * 2) / Grass.SPACING) + 1;
    this.mesh = new THREE.InstancedMesh(blade, material, side * side);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  private grows(i: number, k: number): boolean {
    const key = (i + 4096) * 8192 + (k + 4096);
    let yes = this.known.get(key);
    if (yes === undefined) {
      const x = i * Grass.SPACING, z = k * Grass.SPACING;
      const tx = Math.floor(x / 24), tz = Math.floor(z / 24);
      let tile = this.tiles.get(`${tx}/${tz}`);
      if (!tile) this.tiles.set(`${tx}/${tz}`, (tile = nearby(this.level, tx * 24 + 12, tz * 24 + 12, 13)));
      const weed = Math.abs(Math.sin(i * 57.3 + k * 113.9) * 9173.7) % 1 < 0.13;
      yes = !isHard(tile, x, z)
        && (weed || !this.level.source.plazas.some((s) => inside(s, x, z)))
        && !this.level.source.sludge.some((s) => distanceTo(s, x, z) < 0.5)
        && !this.level.hollows.some((h) => distanceTo(h.outline, x, z) < 1.8)
        && !tile.prisms.some((b) => b.y0 < 1 && inside(b.outline, x, z));
      this.known.set(key, yes);
    }
    return yes;
  }

  update(x: number, z: number): void {
    if (Math.hypot(x - this.at[0], z - this.at[1]) < 5) return;
    this.at = [x, z];
    const { SPACING, REACH } = Grass;
    const o = new THREE.Object3D();
    let count = 0;
    for (let i = Math.ceil((x - REACH) / SPACING); i * SPACING < x + REACH; i++) {
      for (let k = Math.ceil((z - REACH) / SPACING); k * SPACING < z + REACH; k++) {
        const h = Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1, h2 = (h * 97.3) % 1, h3 = (h * 541.7) % 1;
        const d = Math.hypot(i * SPACING - x, k * SPACING - z);
        if (d > REACH || !this.grows(i, k)) continue;
        o.position.set((i + h - 0.5) * SPACING, 0, (k + h2 - 0.5) * SPACING);
        o.rotation.y = h3 * Math.PI;
        // Shrinking towards the rim hides where the grass stops.
        o.scale.setScalar((0.5 + h2 * 0.75) * Math.min(1, (REACH - d) / 12 + 0.15));
        o.updateMatrix();
        this.mesh.setMatrixAt(count++, o.matrix);
      }
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
