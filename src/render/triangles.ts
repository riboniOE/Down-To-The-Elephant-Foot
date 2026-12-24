import * as THREE from 'three';

type P3 = [number, number, number];

/** Collects triangles that share one material and never move. */
export class Triangles {
  position: number[] = [];
  normal: number[] = [];
  uv: number[] = [];
  color: number[] = [];

  vertex(p: number[], n: number[], u: number, v: number, c: number[], shade: number): void {
    this.position.push(p[0], p[1], p[2]);
    this.normal.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.color.push(c[0] * shade, c[1] * shade, c[2] * shade);
  }

  /** Four corners, anticlockwise when seen from the front. */
  quad(a: P3, b: P3, c: P3, d: P3, uv: [number, number, number, number], color: number[], shade = 1): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx], l = Math.hypot(...n) || 1;
    for (let i = 0; i < 3; i++) n[i] /= l;
    const [u0, v0, u1, v1] = uv;
    this.vertex(a, n, u0, v0, color, shade); this.vertex(b, n, u1, v0, color, shade); this.vertex(c, n, u1, v1, color, shade);
    this.vertex(a, n, u0, v0, color, shade); this.vertex(c, n, u1, v1, color, shade); this.vertex(d, n, u0, v1, color, shade);
  }

  /**
   * A block against a wall or on the ground. (x, z) is the middle of its back, (nx, nz) the way it faces.
   * The back and the bottom are left out, because nobody sees them.
   */
  box(x: number, y: number, z: number, nx: number, nz: number, wide: number, high: number, deep: number, tile: number, color: number[], bottom = false): void {
    // Seen from the front, the right-hand side lies this way.
    const rx = nz, rz = -nx, h = wide / 2;
    const at = (s: number, up: number, out: number): P3 => [x + rx * s * h + nx * out, y + up, z + rz * s * h + nz * out];
    const u = wide / tile, v = high / tile, d = deep / tile;
    this.quad(at(-1, 0, deep), at(1, 0, deep), at(1, high, deep), at(-1, high, deep), [0, 0, u, v], color);
    this.quad(at(1, 0, deep), at(1, 0, 0), at(1, high, 0), at(1, high, deep), [0, 0, d, v], color);
    this.quad(at(-1, 0, 0), at(-1, 0, deep), at(-1, high, deep), at(-1, high, 0), [0, 0, d, v], color);
    this.quad(at(-1, high, deep), at(1, high, deep), at(1, high, 0), at(-1, high, 0), [0, 0, u, d], color);
    if (bottom) this.quad(at(-1, 0, 0), at(1, 0, 0), at(1, 0, deep), at(-1, 0, deep), [0, 0, u, d], color, 0.5);
  }

  get empty(): boolean { return this.position.length === 0; }

  /** Can be called once: the lists are given up, because in a large city they take more memory than the picture. */
  mesh(material: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.normal.map((n) => Math.round(n * 127))), 3, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    this.position = []; this.normal = []; this.uv = []; this.color = [];
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    return m;
  }
}
