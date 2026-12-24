/** What Sapper sees from the five hatches of the heating main: forest, a sunken road, and something grey that grows. */
import * as THREE from 'three';
import type { Entity, Level, Tree } from '../level/city';
import { HATCHES, LONG } from '../level/pipe';
import { seeded } from '../random';
import { outline } from './antenna';
import { MAT, SKY_FRAGMENT, SKY_VERTEX, box, freeze, rod, v } from './scenery';
import { canvas, grassBlades, grimeTexture, signTexture } from './textures';
import { Woods } from './trees';

/** Nothing is drawn further away than this, but everything has the size that it has from here. */
const FAR = 700;
/** Where on the plan of the radar the pipe ends. */
const END: [number, number] = [204, 78];
const TREES: Tree[] = ['birch', 'birch', 'birch', 'pine', 'pine', 'snag', 'dead', 'bare', 'bush'];
const AIR = new THREE.Color(0x57492f), INK = new THREE.Color(0x24211b);

export class Lookout {
  readonly root = new THREE.Group();
  private readonly sky: THREE.ShaderMaterial;
  private readonly far = outline(END);
  private readonly sets: THREE.Object3D[];
  private shown = -1;

  constructor() {
    const rnd = seeded(71), { root } = this;
    this.sky = new THREE.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: THREE.BackSide, depthWrite: false,
      uniforms: { time: { value: 0 }, flash: { value: 0 }, dark: { value: 0 }, reactor: { value: new THREE.Vector2(0.17, -0.985) }, aside: { value: 0 }, yellow: { value: 0 } } });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), this.sky);
    dome.frustumCulled = false; dome.renderOrder = -1;
    root.add(dome, this.far.root);

    const still = new THREE.Group();
    const land = new THREE.Shape([[-900, -900], [900, -900], [900, 900], [-900, 900]].map(([x, y]) => new THREE.Vector2(x, y)));
    land.holes.push(new THREE.Path([[-2.1, -2.1], [-2.1, 2.1], [2.1, 2.1], [2.1, -2.1]].map(([x, y]) => new THREE.Vector2(x, y))));
    const soil = grimeTexture([66, 60, 34], 31, 40);
    soil.repeat.set(1 / 3.5, 1 / 3.5);
    const ground = new THREE.Mesh(new THREE.ShapeGeometry(land).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: soil }));
    root.add(ground);
    // A concrete collar, its iron lid thrown open, and the grating to stand on.
    for (const s of [-1, 1]) { box(still, MAT.concrete, [4.6, 1.5, 0.32], [0, -0.62, s * 2.16]); box(still, MAT.concrete, [0.32, 1.5, 4], [s * 2.16, -0.62, 0]); }
    box(still, MAT.rust, [3.9, 0.12, 3.9], [3.6, 1.7, 0], [0, 0, 1.2]);
    for (const z of [-1.4, 1.4]) rod(still, MAT.steel, v(2.2, 0.1, z), v(2.9, 0.1, z), 0.09, 0.09, 8);
    for (let i = 0; i < 20; i++) box(still, MAT.steel, [4, 0.05, 0.05], [0, -1.23, -1.9 + i * 0.2]);
    for (const x of [-1.9, 0, 1.9]) box(still, MAT.rust, [0.07, 0.09, 4], [x, -1.27, 0]);
    // The road beside the pipe has sunk into the moor.
    for (let i = -14; i < 15; i++) box(still, MAT.dark, [6.2, 0.3, 8.6], [-15 + Math.sin(i * 0.9) * 0.5, -0.12 + Math.sin(i * 2.3) * 0.1, i * 8.5], [Math.sin(i * 1.7) * 0.03, 0, Math.sin(i * 3.1) * 0.05]);
    for (let i = -4; i < 5; i++) { const x = -20 + rnd(), z = i * 34, lean = (rnd() - 0.5) * 1.6; rod(still, MAT.bark, v(x, -0.5, z), v(x + lean, 8, z), 0.15, 0.11, 7); rod(still, MAT.bark, v(x + lean * 0.93 - 0.9, 7.5, z), v(x + lean * 0.93 + 0.9, 7.6, z), 0.05, 0.05, 4); }
    root.add(freeze(still));

    // Birches, pines and dead trunks, but only bushes on the line towards the south.
    const entities: Entity[] = [];
    for (let i = 0; i < 330; i++) {
      const a = rnd() * 6.283, r = 8 + rnd() ** 0.8 * 190, x = Math.cos(a) * r, z = Math.sin(a) * r, open = z > 0 && x > -z * 1.05 - 9 && x < z * 0.12 + 7;
      if (Math.abs(x + 15) < 6) continue;
      entities.push({ kind: open ? 'bush' : TREES[Math.floor(rnd() * TREES.length)], x, z, turn: rnd() * 6.283, size: open ? 0.5 + rnd() * 0.4 : 0.9 + rnd() * 0.5 });
    }
    const woods = new Woods({ entities, ground: { at: () => 0 }, source: {} } as unknown as Level);
    root.add(woods.root);
    const blades = new THREE.PlaneGeometry(0.9, 0.42).translate(0, 0.18, 0), up = blades.getAttribute('normal'), faces = [...blades.index!.array];
    blades.setIndex([...faces, ...faces.reverse()]);
    for (let i = 0; i < up.count; i++) up.setXYZ(i, 0, 1, 0);
    const N = 1500, tufts = new THREE.InstancedMesh(blades, new THREE.MeshLambertMaterial({ map: grassBlades(), alphaTest: 0.5, color: 0x9a9070 }), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = v(0, 1, 0);
    for (let i = 0; i < N; i++) { const a = rnd() * 6.283, r = 3.4 + rnd() ** 1.4 * 46, s = 0.7 + rnd() * 0.9, x = Math.cos(a) * r; tufts.setMatrixAt(i, m.compose(v(x, Math.abs(x + 15) < 3.4 ? -3 : 0, Math.sin(a) * r), q.setFromAxisAngle(UP, rnd() * 3.14), v(s, s, s))); }
    root.add(tufts);
    // The edge of the forest all around, as high as trees are at that distance.
    const edge = canvas(512, 32, (g, r) => {
      g.clearRect(0, 0, 512, 32); g.fillStyle = '#fff';
      for (let x = -4; x < 516; x += 1.6) { const h = 13 + 6 * Math.sin(x * 0.0368) + r() * 8; g.beginPath(); g.moveTo(x - 2.4, 32); g.lineTo(x, 32 - h); g.lineTo(x + 2.4, 32); g.fill(); }
    }, 8);
    edge.repeat.set(9, 1);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(560, 560, 13, 48, 1, true), new THREE.MeshBasicMaterial({ map: edge, color: 0x3c3420, alphaTest: 0.5, side: THREE.BackSide, fog: false }));
    line.position.y = 5;
    root.add(line);

    this.sets = HATCHES.map((_, i) => { const g = this.setting(i); root.add(g); return g; });
    root.visible = false;
  }

  /** One thing of its own beside each hatch. */
  private setting(i: number): THREE.Object3D {
    const g = new THREE.Group();
    if (i === 1 || i === 3) {
      // A bus stop. The bus is forty years late.
      box(g, MAT.concrete, [0.25, 2.6, 6], [-23, 1.2, 9]); box(g, MAT.concrete, [2.6, 0.22, 6.4], [-21.9, 2.6, 9]);
      for (const z of [6.2, 11.8]) box(g, MAT.blue, [2.2, 2.5, 0.2], [-22, 1.2, z]);
      box(g, MAT.bark, [0.5, 0.1, 4.6], [-22.4, 0.55, 9]);
      rod(g, MAT.steel, v(-18.9, -0.3, 13), v(-18.9, 2.7, 13), 0.05, 0.05, 6);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshLambertMaterial({ map: signTexture([i === 1 ? 'БУРЯКІВКА' : 'КОПАЧІ'], '#e8dcb0', '#38505c'), side: THREE.DoubleSide }));
      sign.position.set(-20.55, 2.62, 9); sign.rotation.y = Math.PI / 2;
      const whole = freeze(g);
      whole.add(sign);
      return whole;
    }
    if (i === 2) for (const [x, z, t] of [[-14, 14, 0.3], [-16, 24, -0.5]]) { const c = new THREE.Group(); box(c, MAT.olive, [2.2, 1.3, 4.4], [0, 1.2, -0.6]); box(c, MAT.olive, [2.1, 1.7, 1.7], [0, 1.5, 2.7]); box(c, MAT.dark, [1.8, 0.7, 0.05], [0, 1.9, 3.56]); for (const a of [-1.05, 1.05]) for (const b of [-2, 2.6]) rod(c, MAT.dark, v(a - 0.15, 0.4, b), v(a + 0.15, 0.4, b), 0.5, 0.5, 12); c.position.set(x, -0.2, z); c.rotation.set(0, t, 0.08); g.add(c); }
    if (i === 4) for (let k = 0; k < 7; k++) { rod(g, MAT.concrete, v(-10 + k * 4, -0.3, 26), v(-10 + k * 4, 2.6, 26), 0.09, 0.09, 6); if (k < 6) for (const y of [0.6, 1.2, 1.8, 2.4]) rod(g, MAT.rust, v(-10 + k * 4, y, 26), v(-6 + k * 4, y - (k % 3) * 0.1, 26), 0.018, 0.018, 3); }
    return freeze(g);
  }

  /** Shows the land above the hatch that somebody stands in, and tells whether anybody does. */
  update(x: number, z: number, time: number): boolean {
    const here = x < 30 ? -1 : HATCHES.reduce((a, h, i) => (Math.abs(h - z) < Math.abs(HATCHES[a] - z) ? i : a), 0);
    this.sky.uniforms.time.value = time;
    if (here === this.shown) return here >= 0;
    this.shown = here;
    this.root.visible = here >= 0;
    if (here < 0) return false;
    this.root.position.set(42, 0, HATCHES[here]);
    this.sets.forEach((s, i) => { s.visible = i === here; });
    // The radar has its true size and stands in its true direction.
    const away = LONG - HATCHES[here] + 60, k = Math.min(1, FAR / (away + 480));
    this.far.root.scale.setScalar(k);
    this.far.root.position.set(0, 0, away * k);
    this.far.tint.copy(INK).lerp(AIR, Math.min(0.72, away / 11000));
    return true;
  }
}
