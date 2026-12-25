/** The rail trolley, and what lies beside the two long ways: a strange meal, a fire and two broken suits of armour. */
import * as THREE from 'three';
import type { Level } from '../level/city';
import { FIRE } from '../level/five';
import { ARMOUR, PICNIC } from '../level/pipe';
import { seeded } from '../random';
import type { World } from '../sim/world';
import { MAT, box, freeze, glow, rod, v } from './scenery';
import { canvas } from './textures';

type Tick = (w: World, dt: number, time: number) => void;
const ball = (r: number, m: THREE.Material, x: number, y: number, z: number, detail = 14) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, detail, Math.round(detail * 0.7)), m); o.position.set(x, y, z); return o; };

/** A platform on four wheels, with a bench, a lamp and a socket for the Omni-Charge. It drives towards minus z. */
function trolley(): { root: THREE.Group; wheels: THREE.Object3D[]; core: THREE.MeshBasicMaterial; lamp: THREE.MeshBasicMaterial } {
  const root = new THREE.Group(), g = new THREE.Group(), core = glow(0x4ad8ff, 0.15), lamp = glow(0xffd9a0, 0.2);
  box(g, MAT.bark, [1.24, 0.06, 2.1], [0, 0.33, 0.1]);
  for (const x of [-0.4, 0, 0.4]) box(g, MAT.dark, [0.02, 0.062, 2.1], [x, 0.332, 0.1]);
  for (const x of [-0.5, 0.5]) box(g, MAT.rust, [0.09, 0.12, 2.2], [x, 0.25, 0.1]);
  for (const z of [-0.98, 1.18]) box(g, MAT.yellow, [1.3, 0.14, 0.07], [0, 0.27, z]);
  // A rail to hold, low enough to shoot over, and the box that takes the stone.
  for (const x of [-0.56, 0.56]) { rod(g, MAT.steel, v(x, 0.34, -0.9), v(x, 1.12, -0.9), 0.022); rod(g, MAT.steel, v(x, 0.34, 1.1), v(x, 0.95, 1.1), 0.022); }
  rod(g, MAT.steel, v(-0.56, 1.12, -0.9), v(0.56, 1.12, -0.9), 0.025);
  rod(g, MAT.steel, v(-0.56, 0.95, 1.1), v(0.56, 0.95, 1.1), 0.025);
  box(g, MAT.olive, [0.34, 0.42, 0.24], [-0.34, 0.57, -0.78]);
  box(g, MAT.dark, [0.3, 0.05, 0.2], [-0.34, 0.8, -0.78]);
  rod(g, MAT.dark, v(-0.34, 0.45, -0.68), v(0.1, 0.36, 0.1), 0.02);
  rod(g, MAT.steel, v(0.4, 0.34, -0.7), v(0.46, 1.0, -0.62), 0.018);
  // Two arms in front carry the lamp, where the rider sees it.
  for (const x of [-0.56, 0.56]) rod(g, MAT.steel, v(x, 1.12, -0.9), v(x * 0.25, 1.3, -1.6), 0.022);
  rod(g, MAT.steel, v(-0.14, 1.3, -1.6), v(0.14, 1.3, -1.6), 0.022);
  root.add(freeze(g));
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.1, 10), core);
  stone.position.set(-0.34, 0.86, -0.78);
  const eye = new THREE.Mesh(new THREE.CircleGeometry(0.1, 18).rotateY(Math.PI), lamp);
  eye.position.set(0, 1.36, -1.73);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.14, 18, 1, true).rotateX(Math.PI / 2), MAT.dark);
  shell.position.set(0, 1.36, -1.66);
  root.add(stone, eye, shell);
  const wheels = [-0.68, 0.88].map((z) => {
    const w = new THREE.Group();
    rod(w, MAT.steel, v(-0.5, 0, 0), v(0.5, 0, 0), 0.025);
    for (const x of [-0.45, 0.45]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 18).rotateZ(Math.PI / 2), MAT.dark); d.position.x = x; w.add(d); box(w, MAT.rust, [0.065, 0.24, 0.04], [x, 0, 0]); }
    w.position.set(0, 0.22, z);
    root.add(w);
    return w;
  });
  return { root, wheels, core, lamp };
}

/** One suit of an older make, sitting: a boiler with a porthole, and limbs of bent pipe. Its front is minus z. */
function suitOfArmour(open: boolean): THREE.Group {
  const g = new THREE.Group(), glass = new THREE.MeshLambertMaterial({ color: 0x11161a });
  const drum = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, tilt = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 16), m); o.position.set(x, y, z); o.rotation.x = tilt; o.castShadow = true; g.add(o); };
  drum(0.44, 0.5, 0.3, MAT.rust, 0, 0.2, 0);
  drum(0.46, 0.52, 0.62, MAT.olive, 0, 0.66, 0.02, 0.1);
  drum(0.5, 0.34, 0.2, MAT.olive, 0, 1.05, 0.06, 0.1);
  for (const y of [0.42, 0.9]) { const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.025, 6, 26).rotateX(Math.PI / 2), MAT.dark); hoop.position.set(0, y, 0.03); g.add(hoop); }
  // The helmet: a kettle with one round window and three bars.
  const head = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 12), MAT.steel);
  pot.scale.set(1, 1.08, 1);
  head.add(pot);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 24), MAT.rust), pane = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20).rotateY(Math.PI), glass);
  ring.position.z = -0.225; pane.position.z = -0.24;
  if (!open) for (const x of [-0.07, 0, 0.07]) rod(head, MAT.dark, v(x, -0.15, -0.265), v(x, 0.15, -0.265), 0.01);
  head.add(ring, pane);
  rod(head, MAT.dark, v(0.12, 0.2, 0.08), v(0.16, 0.55, 0.12), 0.012, 0.005);
  head.position.set(0, 1.33, 0);
  head.rotation.set(open ? 0.5 : -0.25, open ? 0.3 : -0.2, open ? 0.3 : -0.12);
  g.add(head);
  for (const s of [-1, 1]) {
    g.add(ball(0.21, MAT.olive, s * 0.6, 0.98, 0.04));
    const elbow = v(s * 0.74, 0.55, -0.12), hand = v(s * (open ? 0.5 : 0.62), 0.42, -0.5);
    rod(g, MAT.rust, v(s * 0.62, 0.9, 0), elbow, 0.12, 0.1, 10); g.add(ball(0.11, MAT.dark, elbow.x, elbow.y, elbow.z, 10));
    rod(g, MAT.olive, elbow, hand, 0.1, 0.13, 10); box(g, MAT.dark, [0.16, 0.1, 0.2], [hand.x, hand.y, hand.z - 0.08]);
    const knee = v(s * 0.34, 0.46, -0.72), foot = v(s * 0.38, 0.1, -1.12);
    rod(g, MAT.rust, v(s * 0.26, 0.24, -0.2), knee, 0.16, 0.13, 10); g.add(ball(0.15, MAT.steel, knee.x, knee.y, knee.z, 10));
    rod(g, MAT.olive, knee, foot, 0.12, 0.17, 10); box(g, MAT.dark, [0.26, 0.16, 0.42], [foot.x, 0.08, foot.z - 0.1]);
  }
  // On the back: a cylinder and a hose that leads nowhere any more.
  rod(g, MAT.red, v(-0.2, 0.45, 0.56), v(-0.2, 1.05, 0.6), 0.12, 0.12, 12);
  rod(g, MAT.dark, v(-0.2, 1.05, 0.6), v(0.24, 1.18, 0.4), 0.03);
  if (open) { box(g, MAT.dark, [0.34, 0.3, 0.03], [0.08, 0.72, -0.5], [0.1, 0, 0.1]); box(g, MAT.olive, [0.4, 0.36, 0.03], [0.5, 0.2, -0.85], [1.2, 0.3, 0]); }
  return freeze(g);
}

/** Blades of grass that lie flat, away from the middle, with a wall of upright ones around them. */
function pressedGrass(wide: number, deep: number): THREE.Mesh {
  const rnd = seeded(77), at: number[] = [], color: number[] = [];
  for (let i = 0; i < 2600; i++) {
    const x = (rnd() - 0.5) * wide, z = (rnd() - 0.5) * deep, far = Math.hypot(x, z), a = Math.atan2(z, x) + (rnd() - 0.5) * 0.7, flat = Math.max(0, Math.min(1, (3.4 - far) / 0.6)), l = 0.28 + rnd() * 0.4, up = l * (0.95 - flat * 0.88), out = l * (0.15 + flat * 0.85), w = 0.022;
    if (far > 5.4 + rnd() * 1.6) continue;
    const c = [0.09 + rnd() * 0.07, 0.12 + rnd() * 0.06, 0.04];
    at.push(x - Math.sin(a) * w, 0, z + Math.cos(a) * w, x + Math.sin(a) * w, 0, z - Math.cos(a) * w, x + Math.cos(a) * out, 0.02 + up, z + Math.sin(a) * out);
    color.push(...c.map((q) => q * 0.5), ...c.map((q) => q * 0.5), ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  // Daylight falls on it from the hole in the roof, which no lamp of the scene knows about.
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

/** A cloth laid for a meal, and things on it that do not quite obey. */
function picnic(): { root: THREE.Group; left: THREE.Group; tick: Tick } {
  const root = new THREE.Group(), left = new THREE.Group();
  const map = canvas(128, 128, (g) => {
    // At first sight a checked tablecloth. The squares are not the same size, and no two rows agree.
    let x = 0;
    for (let i = 0; x < 128; i++) { const w = 5 + ((i * 7) % 11); let y = 0; for (let k = 0; y < 128; k++) { const h = 5 + ((k * 5 + i) % 9); g.fillStyle = (i + k) % 2 ? '#d8d2c0' : i % 5 === 3 ? '#1c2440' : '#7c1f22'; g.fillRect(x, y, w, h); y += h; } x += w; }
  }, 5);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8, 14, 14).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.14 })), p = cloth.geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, 0.09 + Math.sin(p.getX(i) * 3.1) * Math.cos(p.getZ(i) * 2.7) * 0.03);
  cloth.geometry.computeVertexNormals();
  left.add(cloth);
  const black = new THREE.MeshBasicMaterial({ color: 0x020203 }), milk = new THREE.MeshLambertMaterial({ color: 0x9aa09c, emissive: 0x20262a }), gold = glow(0xffc46a, 1.1), pale = glow(0x9fe0ff, 1);
  // Plates that lie on nothing, one above the other.
  const plates = [0, 1, 2].map((i) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.2 - i * 0.02, 0.13, 0.025, 28), milk); o.position.set(-0.85, 0.2 + i * 0.12, -0.7); left.add(o); return o; });
  // A flask on its side. What drips out of it goes up.
  const flask = new THREE.Group(); rod(flask, MAT.steel, v(0, 0, 0), v(0.46, 0.03, 0), 0.09, 0.075, 16); rod(flask, MAT.dark, v(0.46, 0.03, 0), v(0.56, 0.036, 0), 0.05, 0.05, 12); flask.position.set(0.5, 0.2, -0.85); left.add(flask);
  const drops = Array.from({ length: 7 }, () => { const o = ball(0.02, pale, 0, 0, 0, 8); left.add(o); return o; });
  // Round fruit without any light on it, and a bite that shines.
  const fruit = [[-0.7, 0.55, 0.13], [-0.48, 0.75, 0.1], [-0.86, 0.82, 0.115]].map(([x, z, r]) => { const o = ball(r, black, x, 0.12 + r, z, 20); left.add(o); return o; });
  const bite = ball(0.055, gold, -0.62, 0.3, 0.47, 12); left.add(bite);
  // Cutlery with too many joints, put down in good order.
  for (let i = 0; i < 5; i++) { const x = 0.55 + i * 0.09; rod(left, MAT.steel, v(x, 0.13, 0.5), v(x + 0.04, 0.15, 0.68), 0.008); rod(left, MAT.steel, v(x + 0.04, 0.15, 0.68), v(x - 0.02, 0.13, 0.85), 0.008); rod(left, MAT.steel, v(x - 0.02, 0.13, 0.85), v(x + 0.02, 0.16, 1.0), 0.008, 0.003); }
  const crumbs = new THREE.Group(), rnd = seeded(9);
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, r = rnd() * 1.6; crumbs.add(ball(0.012 + rnd() * 0.02, i % 4 ? MAT.bark : gold, Math.cos(a) * r, 0.05, Math.sin(a) * r, 6)); }
  root.add(pressedGrass(13, 11), freeze(crumbs), left);
  return { root, left, tick: (_w, _dt, time) => {
    plates.forEach((o, i) => { o.position.y = 0.2 + i * 0.12 + Math.sin(time * 0.9 + i) * 0.02; o.rotation.y = time * (i - 1) * 0.3; });
    drops.forEach((o, i) => { const k = (time * 0.35 + i / 7) % 1; o.position.set(1.09, 0.22 + k * 1.5, -0.85); o.scale.setScalar(1 - k * 0.8); });
    fruit.forEach((o, i) => { o.position.y = 0.12 + [0.13, 0.1, 0.115][i] + Math.max(0, Math.sin(time * 0.5 + i * 2)) * 0.09; });
  } };
}

/** A small fire, what sits around it, and a guitar against a crate. */
function camp(): { root: THREE.Group; warm: THREE.Group; tick: Tick } {
  const root = new THREE.Group(), warm = new THREE.Group(), still = new THREE.Group(), kept = new THREE.Group();
  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.75, 22).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x1d1b19 })); ash.position.y = 0.012; still.add(ash);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; box(still, MAT.concrete, [0.24, 0.17, 0.18], [Math.cos(a) * 0.72, 0.08, Math.sin(a) * 0.72], [0.1, -a + i * 0.2, 0]); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05; rod(still, MAT.dark, v(Math.cos(a) * 0.5, 0.05, Math.sin(a) * 0.5), v(Math.cos(a) * -0.04, 0.34, Math.sin(a) * -0.04), 0.05, 0.035); }
  // Places to sit: a beam, a tyre, crates.
  box(still, MAT.bark, [0.4, 0.4, 2.2], [2.1, 0.2, 0.2], [0, 0.12, 0]); box(still, MAT.bark, [0.9, 0.42, 0.6], [-2.5, 0.21, -0.7], [0, 0.4, 0]); box(still, MAT.olive, [0.7, 0.5, 0.5], [-2.9, 0.25, 1.5], [0, -0.3, 0]);
  const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.15, 8, 22).rotateX(Math.PI / 2), MAT.dark); tyre.position.set(-0.3, 0.16, 2.1); still.add(tyre);
  // Six tins and seven spoons.
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, x = Math.cos(a) * 1.25, z = Math.sin(a) * 1.25; rod(kept, MAT.steel, v(x, 0, z), v(x, 0.13, z), 0.055, 0.055, 12); rod(kept, MAT.dark, v(x + 0.02, 0.08, z), v(x + 0.09, 0.25, z + 0.03), 0.008); }
  rod(kept, MAT.steel, v(1.35, 0.02, -1.1), v(1.52, 0.02, -1.2), 0.008);
  rod(kept, MAT.dark, v(-0.28, 0.42, 0), v(0.28, 0.42, 0), 0.015); rod(kept, MAT.rust, v(-0.12, 0.42, 0), v(0.12, 0.42, 0), 0.14, 0.14, 14);
  // A guitar that was mended with plywood.
  const guitar = new THREE.Group(), body = new THREE.MeshLambertMaterial({ color: 0x8a5426 }), neck = new THREE.MeshLambertMaterial({ color: 0x3a2416 });
  for (const [r, y] of [[0.21, 0.2], [0.165, 0.46]]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1, 26).rotateX(Math.PI / 2), body); o.position.y = y; guitar.add(o); }
  box(guitar, body, [0.24, 0.2, 0.1], [0, 0.34, 0]); box(guitar, neck, [0.055, 0.62, 0.035], [0, 0.9, 0.045]); box(guitar, neck, [0.09, 0.17, 0.03], [0, 1.27, 0.03], [-0.2, 0, 0]); box(guitar, MAT.dark, [0.14, 0.025, 0.02], [0, 0.17, 0.06]);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.06, 18), new THREE.MeshBasicMaterial({ color: 0x080604 })); hole.position.set(0, 0.4, 0.052); guitar.add(hole);
  for (let i = 0; i < 6; i++) rod(guitar, MAT.steel, v(-0.02 + i * 0.008, 0.18, 0.07), v(-0.018 + i * 0.007, 1.2, 0.068), 0.0015, 0.0015, 3);
  const held = new THREE.Group(); held.add(guitar); guitar.rotation.set(-0.28, 0, 0); held.position.set(-2.5, 0.02, 1.35); held.rotation.y = 1.9; kept.add(held);
  root.add(freeze(still)); warm.add(freeze(kept));
  // Many thin tongues, each with its own rhythm, bright in the middle.
  const flames = Array.from({ length: 11 }, (_, i) => {
    const core = i < 4, o = new THREE.Mesh(new THREE.ConeGeometry(core ? 0.09 : 0.075, core ? 0.62 : 0.42, 7, 1, true).translate(0, core ? 0.31 : 0.21, 0), new THREE.MeshBasicMaterial({ color: core ? 0xffc460 : 0xff6a1c, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const a = i * 2.4, far = core ? 0.05 : 0.17;
    o.position.set(Math.cos(a) * far, 0.1, Math.sin(a) * far);
    warm.add(o);
    return o;
  });
  const embers = Array.from({ length: 8 }, () => { const o = ball(0.012, glow(0xff9a40, 1.6), 0, 0, 0, 5); warm.add(o); return o; });
  root.add(warm);
  return { root, warm, tick: (_w, _dt, time) => {
    flames.forEach((o, i) => {
      const s = 1.45 + Math.sin(time * (7 + i * 1.3) + i * 2) * 0.22 + Math.sin(time * 19 + i * 5) * 0.12;
      o.scale.set(1.9 - s * 0.2, s, 1.9 - s * 0.2);
      o.rotation.set(Math.sin(time * 3.1 + i) * 0.16 - o.position.z * 0.9, 0, Math.cos(time * 2.7 + i * 2) * 0.16 + o.position.x * 0.9);
    });
    embers.forEach((o, i) => { const k = (time * 0.4 + i / 8) % 1; o.position.set(Math.sin(i * 2.4 + k * 5) * 0.16, 0.3 + k * 2, Math.cos(i * 1.7 + k * 4) * 0.16); o.scale.setScalar(1 - k); });
  } };
}

/** Everything of this file that a chapter needs. */
export class WayView {
  readonly root = new THREE.Group();
  private readonly ticks: Tick[] = [];
  private turn = 0;

  constructor(level: Level) {
    const { track, south } = level.source, floor = (x: number, z: number) => level.inside!.roomAt(x, z)!.y;
    if (track) {
      const t = trolley();
      this.root.add(t.root);
      this.ticks.push((w, dt, time) => {
        const o = w.trolley!, live = o.riding ? 1 : 0;
        t.root.position.set(o.x, floor(o.x, o.z) + (o.v > 6 ? Math.sin(time * 41) * 0.004 : 0), o.z);
        t.root.rotation.y = o.yaw;
        this.turn -= (o.v * dt) / 0.15;
        for (const r of t.wheels) r.rotation.x = this.turn;
        t.core.color.set(0x4ad8ff).multiplyScalar(live ? 1.3 + Math.sin(time * 6) * 0.2 : 0.15);
        t.lamp.color.set(0xffd9a0).multiplyScalar(live ? (o.grip ? 0.5 + Math.random() : 2) : 0.2);
      });
    }
    /** Built when somebody comes near, and only drawn there. */
    const near = (x: number, z: number, make: () => { root: THREE.Group; tick: Tick }) => {
      let made: ReturnType<typeof make> | null = null;
      this.ticks.push((w, dt, time) => {
        const here = Math.abs(w.z - z) < 60 && w.x < 30;
        if (here && !made) { made = make(); made.root.position.set(x, floor(x, z), z); this.root.add(made.root); }
        if (!made) return;
        made.root.visible = here;
        if (here) made.tick(w, dt, time);
      });
    };
    if (south === 'pipe') {
      near(17, PICNIC, () => { const p = picnic(); return { root: p.root, tick: (w, dt, time) => { p.left.visible = !('picnicGone' in w.marks); p.tick(w, dt, time); } }; });
      near(15.4, ARMOUR, () => {
        const root = new THREE.Group(), a = suitOfArmour(false), b = suitOfArmour(true), coil = new THREE.Group(), blue = new THREE.MeshBasicMaterial({ color: 0x9fc0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
        a.position.set(0, 0, 0.62); a.rotation.y = Math.PI; b.position.set(0, 0, -0.62); b.rotation.set(0.06, 0.12, 0);
        a.rotation.x = 0.05;
        for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.TorusGeometry(1.25 + i * 0.12, 0.012, 5, 60).rotateX(Math.PI / 2), blue); o.position.y = 0.5 + i * 0.35; coil.add(o); }
        root.rotation.y = 0.5;
        root.add(a, b, coil);
        return { root, tick: (w, _dt, time) => {
          const p = w.stashes.find((s) => s.kind === 'armour');
          coil.visible = !!p && p.loot?.length !== 0 && Math.sin(time * 31) > -0.92;
          coil.children.forEach((o, i) => { o.rotation.x = Math.sin(time * 0.8 + i) * 0.09; o.rotation.z = Math.cos(time * 0.7 + i * 2) * 0.09; });
        } };
      });
    }
    if (south === 'five') near(-6, FIRE, () => { const c = camp(); return { root: c.root, tick: (w, dt, time) => { c.warm.visible = !('campfireGone' in w.marks); c.tick(w, dt, time); } }; });
  }

  update(w: World, dt: number, time: number): void { for (const t of this.ticks) t(w, dt, time); }
}
