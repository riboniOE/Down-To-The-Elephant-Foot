import * as THREE from 'three';
import { CELL, type Cell, type Level, type Surface } from '../level/format';
import { TILE, grassBlades, seeded, surfaceMaterials } from './textures';

class Quads {
  position: number[] = []; normal: number[] = []; uv: number[] = []; color: number[] = []; index: number[] = [];

  /** Corners run counter-clockwise when seen from the front. */
  add(corners: number[][], normal: number[], uv: number[][], shade: number[]): void {
    const base = this.position.length / 3;
    corners.forEach((c, i) => {
      this.position.push(...c);
      this.normal.push(...normal);
      this.uv.push(...uv[i]);
      this.color.push(shade[i], shade[i], shade[i]);
    });
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  mesh(material: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setIndex(this.index);
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

/** Turns the text map into walls, floors and ceilings. */
export function buildLevelMesh(level: Level): THREE.Group {
  const materials = surfaceMaterials();
  const parts = new Map<Surface, Quads>();
  const on = (s: Surface): Quads => {
    let q = parts.get(s);
    if (!q) parts.set(s, (q = new Quads()));
    return q;
  };
  const at = (c: number, r: number): Cell | undefined =>
    c < 0 || r < 0 || c >= level.cols || r >= level.rows ? undefined : level.cells[r * level.cols + c];

  /** Corners darken where walls meet the ground. */
  const corner = (col: number, row: number, floor: number): number => {
    let walls = 0;
    for (const [c, r] of [[col - 1, row - 1], [col, row - 1], [col - 1, row], [col, row]]) {
      const n = at(c, r);
      if (!n || n.floor > floor + 0.7) walls++;
    }
    return 1 - 0.17 * walls;
  };

  for (let row = 0; row < level.rows; row++) for (let col = 0; col < level.cols; col++) {
    const cell = at(col, row)!;
    const x0 = col * CELL, x1 = x0 + CELL, z0 = row * CELL, z1 = z0 + CELL;

    const flat = (y: number, up: boolean, surface: Surface, light: number, ao: boolean): void => {
      const [tw, th] = TILE[surface];
      const pts = up
        ? [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]
        : [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
      const shade = pts.map(([x, , z]) => light * (ao ? corner(x / CELL, z / CELL, cell.floor) : 1));
      on(surface).add(pts, [0, up ? 1 : -1, 0], pts.map(([x, , z]) => [x / tw, z / th]), shade);
    };
    flat(cell.floor, true, cell.ground, cell.light, !cell.solid);
    if (cell.ceil !== null) {
      flat(cell.ceil, false, 'concrete', cell.light * 0.8, false);
      flat(cell.top, true, 'roof', 1, false);
    }
    // Sides: wherever this column is open and its neighbour is not.
    const openings: [number, number, number][] = cell.ceil === null
      ? [[cell.floor, 99, 1]]
      : [[cell.floor, cell.ceil, cell.light], [cell.top, 99, 1]];

    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = at(col + dc, row + dr);
      if (!next) continue;
      const solids: [number, number, Surface][] = [[-99, next.floor, next.side]];
      if (next.ceil !== null) solids.push([next.ceil, next.top, next.slab]);
      // Left and right edge of the wall as seen from inside this cell.
      const [ax, az, bx, bz] = dc === 1 ? [x1, z0, x1, z1] : dc === -1 ? [x0, z1, x0, z0]
        : dr === 1 ? [x1, z1, x0, z1] : [x0, z0, x1, z0];
      for (const [from, to, light] of openings) for (const [low, high, side] of solids) {
        const bottom = Math.max(from, low), top = Math.min(to, high);
        if (top - bottom < 0.01) continue;
        // Rooms inside an apartment block get painted plaster instead of windows.
        const surface: Surface = light < 1 && side === 'panel' ? 'plaster' : side;
        const [tw, th] = TILE[surface];
        const u = dc !== 0 ? [az / tw, bz / tw] : [ax / tw, bx / tw];
        const split = Math.min(top, bottom + 1.4);
        for (const [y0, y1, s0, s1] of [[bottom, split, 0.6, 1], [split, top, 1, 1]]) {
          if (y1 - y0 < 0.01) continue;
          const l0 = light * (bottom === from ? s0 : 1), l1 = light * s1;
          on(surface).add(
            [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]],
            [-dc, 0, -dr],
            [[u[0], y0 / th], [u[1], y0 / th], [u[1], y1 / th], [u[0], y1 / th]],
            [l0, l0, l1, l1],
          );
        }
      }
    }
  }
  const group = new THREE.Group();
  for (const [surface, quads] of parts) group.add(quads.mesh(materials[surface]));
  group.add(buildGrass(level));
  return group;
}

function buildGrass(level: Level): THREE.InstancedMesh {
  const blade = new THREE.PlaneGeometry(1.5, 1).translate(0, 0.45, 0);
  const material = new THREE.MeshLambertMaterial({ map: grassBlades(), alphaTest: 0.5, color: 0x9a9a88 });
  // Pointing the normals up lights the grass like the ground it grows from.
  const n = blade.getAttribute('normal');
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  // Both faces are real, because a double-sided material would turn the back's normals down.
  const faces = [...blade.index!.array];
  blade.setIndex([...faces, ...faces.reverse()]);
  const spots: THREE.Matrix4[] = [];
  const rnd = seeded(5);
  const o = new THREE.Object3D();
  level.cells.forEach((cell, i) => {
    if (cell.solid || cell.ground !== 'grass') return;
    for (let k = 0; k < 7; k++) {
      o.position.set(((i % level.cols) + rnd()) * CELL, cell.floor, (Math.floor(i / level.cols) + rnd()) * CELL);
      o.rotation.y = rnd() * Math.PI;
      o.scale.setScalar(0.5 + rnd() * 0.75);
      o.updateMatrix();
      spots.push(o.matrix.clone());
    }
  });
  const mesh = new THREE.InstancedMesh(blade, material, spots.length);
  spots.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.receiveShadow = true;
  return mesh;
}
