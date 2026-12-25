import * as THREE from 'three';
import type { Entity, Level, Tree } from '../level/city';
import { seeded } from '../random';
import { MAT, freeze, rod, v } from './scenery';
import { foliage, grimeTexture } from './textures';

/** Trees are drawn in squares of this size, so that those behind the viewer cost nothing. Thin woods with many kinds take larger ones. */
const GROVE = 110, WIDE_GROVE = 190;
/** The haze has swallowed a tree at this distance. */
const LOST = 390;
/** Groves farther away than this, counted from their middle, are drawn without the thinnest twigs. */
const COARSE = 170;

const KINDS: Tree[] = ['bare', 'birch', 'poplar', 'pine', 'bush', 'dead', 'snag'];

/** Upright cards through the trunk, lit like the open sky lights a crown, from every side. */
function cards(g: THREE.Group, material: THREE.Material, wide: number, high: number, y: number, count: number, turn = 0): void {
  for (let i = 0; i < count; i++) {
    const card = new THREE.PlaneGeometry(wide, high);
    const n = card.getAttribute('normal');
    for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 0.8, 0.6);
    // Both faces are real, because a double-sided material would turn the back's normals down.
    const faces = [...card.index!.array];
    card.setIndex([...faces, ...faces.reverse()]);
    const m = new THREE.Mesh(card, material);
    m.position.y = y + high / 2;
    m.rotation.y = turn + (i / count) * Math.PI;
    g.add(m);
  }
}

export class Woods {
  readonly root = new THREE.Group();
  private readonly groves: { x: number; z: number; mesh: THREE.InstancedMesh; near: THREE.BufferGeometry; far: THREE.BufferGeometry }[] = [];

  constructor(level: Level) {
    const leaf = (kind: Parameters<typeof foliage>[0], color: [number, number, number], seed: number) =>
      new THREE.MeshLambertMaterial({ map: foliage(kind, color, seed), alphaTest: 0.5 });
    const birchBark = new THREE.MeshLambertMaterial({ map: grimeTexture([168, 164, 152], 31, 70) });
    const ochre = leaf('leaves', [150, 112, 40], 51), rust = leaf('leaves', [118, 74, 34], 52), scrub = leaf('leaves', [92, 84, 44], 53);
    const column = leaf('column', [122, 104, 44], 54), needles = leaf('needles', [58, 76, 44], 55);
    const red = leaf('needles', [150, 66, 30], 56), brown = leaf('needles', [112, 60, 34], 57);
    const rnd = seeded(12), size = level.source.deadwood || level.houses?.length ? WIDE_GROVE : GROVE;

    const simple = new Map<THREE.Group, THREE.Group>();
    const bare = () => {
      const g = new THREE.Group(), far = new THREE.Group();
      simple.set(g, far);
      const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number): void => {
        const to = from.clone().addScaledVector(dir, len);
        rod(g, MAT.bark, from, to, r, r * 0.65, depth > 1 ? 4 : 3);
        if (depth === 0) return;
        rod(far, MAT.bark, from, to, r, r * 0.4, 3);
        for (let i = 0; i < 3; i++) {
          grow(to, dir.clone().add(v((rnd() - 0.5) * 1.7, rnd() * 0.5, (rnd() - 0.5) * 1.7)).normalize(), len * (0.55 + rnd() * 0.2), r * 0.6, depth - 1);
        }
      };
      grow(v(0, -0.4, 0), v((rnd() - 0.5) * 0.2, 1, (rnd() - 0.5) * 0.2).normalize(), 3.3, 0.27, 3);
      return g;
    };
    const birch = (leaves: THREE.Material) => {
      const g = new THREE.Group(), top = v((rnd() - 0.5) * 0.9, 8.4, (rnd() - 0.5) * 0.9);
      rod(g, birchBark, v(0, -0.4, 0), top, 0.15, 0.04, 5);
      for (let i = 0; i < 5; i++) {
        const y = 3 + i * 1.05, a = i * 2.4;
        rod(g, MAT.bark, v(top.x * (y / 8.4), y, top.z * (y / 8.4)), v(Math.cos(a) * 1.5, y + 1.3, Math.sin(a) * 1.5), 0.05, 0.02, 3);
      }
      cards(g, leaves, 4, 5.4, 3.4, 2, rnd());
      cards(g, leaves, 2.8, 3, 6.2, 1, rnd() * 3);
      return g;
    };
    const poplar = () => {
      const g = new THREE.Group();
      rod(g, MAT.bark, v(0, -0.4, 0), v((rnd() - 0.5) * 0.6, 15.5, (rnd() - 0.5) * 0.6), 0.36, 0.05, 5);
      for (let i = 0; i < 9; i++) {
        const y = 2.4 + i * 1.25, a = i * 2.4;
        rod(g, MAT.bark, v(0, y, 0), v(Math.cos(a) * 1.1, y + 3, Math.sin(a) * 1.1), 0.09, 0.03, 3);
      }
      cards(g, column, 5.2, 15.4, 1.7, 2, rnd());
      return g;
    };
    const pine = () => {
      const g = new THREE.Group();
      rod(g, MAT.bark, v(0, -0.4, 0), v(0, 7.6, 0), 0.17, 0.04, 5);
      cards(g, needles, 4.6, 8, 0.9, 3, rnd());
      return g;
    };
    const bush = () => {
      const g = new THREE.Group();
      cards(g, scrub, 2.6, 2, -0.25, 3, rnd());
      return g;
    };
    // A pine that the radiation killed: the needles turned red and stayed on, or only the trunk is left.
    const dead = (material: THREE.Material) => {
      const g = new THREE.Group();
      rod(g, MAT.bark, v(0, -0.4, 0), v((rnd() - 0.5) * 0.5, 9.4, (rnd() - 0.5) * 0.5), 0.2, 0.05, 5);
      cards(g, material, 4, 5.8, 3.7, 2, rnd());
      return g;
    };
    const snag = (high: number) => {
      const g = new THREE.Group();
      rod(g, MAT.bark, v(0, -0.4, 0), v((rnd() - 0.5) * 0.7, high, (rnd() - 0.5) * 0.7), 0.24, 0.07, 5);
      for (let i = 0; i < 7; i++) {
        const y = high * (0.35 + i * 0.09), a = i * 2.4 + rnd(), long = 1.5 - i * 0.13;
        rod(g, MAT.bark, v(0, y, 0), v(Math.cos(a) * long, y - 0.25 + rnd() * 0.5, Math.sin(a) * long), 0.05, 0.015, 3);
      }
      return g;
    };
    const shapes: Record<Tree, THREE.Group[]> = {
      bare: [bare(), bare()], birch: [birch(ochre), birch(rust)], poplar: [poplar()], pine: [pine()], bush: [bush()],
      dead: [dead(red), dead(brown)], snag: [snag(8.6), snag(4.4)],
    };

    const o = new THREE.Object3D();
    for (const kind of KINDS) {
      const all = [...level.entities, ...level.sprouts ?? []].filter((e) => e.kind === kind);
      shapes[kind].forEach((shape, n) => {
        const parts = freeze(shape).children as THREE.Mesh[], coarse = simple.has(shape) ? (freeze(simple.get(shape)!).children[0] as THREE.Mesh).geometry : null;
        const squares = new Map<string, Entity[]>();
        all.forEach((e, i) => {
          if (i % shapes[kind].length !== n) return;
          const key = `${Math.floor(e.x / size)}/${Math.floor(e.z / size)}`;
          squares.set(key, [...(squares.get(key) ?? []), e]);
        });
        for (const [key, list] of squares) for (const part of parts) {
          const mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length);
          list.forEach((e, i) => {
            o.position.set(e.x, e.y ?? level.ground.at(e.x, e.z), e.z);
            o.rotation.set(Math.sin(e.turn * 7) * 0.05, e.turn, Math.cos(e.turn * 5) * 0.05);
            o.scale.set(e.size, e.size * (0.9 + (e.turn % 1) * 0.25), e.size);
            o.updateMatrix();
            mesh.setMatrixAt(i, o.matrix);
          });
          mesh.castShadow = mesh.receiveShadow = true;
          mesh.computeBoundingSphere();
          const [cx, cz] = key.split('/').map((c) => (Number(c) + 0.5) * size);
          this.groves.push({ x: cx, z: cz, mesh, near: part.geometry, far: coarse ?? part.geometry });
          this.root.add(mesh);
        }
      });
    }
  }

  update(x: number, z: number, reach = 1): void {
    for (const g of this.groves) {
      const d = Math.hypot(g.x - x, g.z - z);
      g.mesh.visible = d < LOST * reach;
      g.mesh.geometry = d < COARSE ? g.near : g.far;
    }
  }
}
