/** The small saloon and estate of the 1970s that stood in every yard. Drawn at its true size, 4.07 metres long, 1.61 wide and 1.44 high, and then enlarged by `CAR.scale`. */
import * as THREE from 'three';
import { CAR } from '../level/city';
import { darken, lidOf, stand } from './library';
import { MAT, box, freeze, rod, v } from './scenery';

/** The middle of the front and rear wheels along the car, and how large they are. The nose points to minus z. */
const FRONT = -1.25, REAR = 1.174, WHEEL = 0.3;
type Corners = [halfWidth: number, y: number, front: number, back: number];

/** A box whose top is smaller than its bottom. */
function tapered(parent: THREE.Object3D, material: THREE.Material, [w0, y0, a0, b0]: Corners, [w1, y1, a1, b1]: Corners): void {
  const low = [[-w0, y0, a0], [w0, y0, a0], [w0, y0, b0], [-w0, y0, b0]], high = [[-w1, y1, a1], [w1, y1, a1], [w1, y1, b1], [-w1, y1, b1]];
  const position: number[] = [], uv: number[] = [];
  const face = (p: number[][]) => { for (const i of [0, 1, 2, 0, 2, 3]) { position.push(...p[i]); uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0); } };
  for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; face([low[k], low[i], high[i], high[k]]); }
  face([high[3], high[2], high[1], high[0]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  parent.add(new THREE.Mesh(g, material));
}

/** Where the boot of the saloon begins and ends along the car, how deep it is, and half the width of its lid. */
const BOOT = { from: 1.25, to: 1.96, floor: 0.7, half: 0.6 };

/** The same two cars as real models, in one of five colours. They are as large as those made by code. */
function realCar(choice: number, estate: boolean): { root: THREE.Group; lid: THREE.Group } | null {
  const name = estate ? 'estate' : 'car', tint = [0x9fc0e0, 0xffffff, 0xd07058, 0xa8b078, 0xe0c890][choice], root = stand(name, tint);
  if (!root) return null;
  // The hinge: under the rear window, or at the edge of the roof.
  const at: [number, number, number] = estate ? [0, 1.62, 1.8] : [0, 1.08, 1.7], lid = new THREE.Group(), things = new THREE.Group();
  darken(root, name);
  // What was packed for three days: a suitcase and a blanket.
  const y = 0.86, z = estate ? 1.75 : 2;
  box(things, MAT.dark, [1.4, 0.03, estate ? 1.3 : 0.8], [0, y - 0.02, z]);
  box(things, MAT.bark, [0.58, 0.17, 0.4], [-0.32, y + 0.08, z], [0, 0.12, 0]); box(things, MAT.olive, [0.45, 0.12, 0.38], [0.35, y + 0.05, z - 0.04], [0, -0.2, 0]);
  root.add(freeze(things));
  lid.position.set(...at);
  lid.add(lidOf(name, at, tint));
  root.add(lid);
  return { root, lid };
}

/** `lid` is the boot lid, or the tailgate of the estate. Its only child is what turns when it opens: around x, to minus. */
export function car(rnd: () => number, estate: boolean): { root: THREE.Group; lid: THREE.Group } {
  const choice = Math.floor(rnd() * 5), real = realCar(choice, estate);
  if (real) return real;
  const root = new THREE.Group(), g = new THREE.Group();
  const paint = [MAT.blue, MAT.white, MAT.red, MAT.olive, MAT.rust][choice];
  root.add(g);

  // The body from the side, with an arch over each wheel.
  const side = new THREE.Shape();
  side.moveTo(-1.99, 0.24);
  side.lineTo(-2.02, 0.5); side.lineTo(-1.98, 0.78); side.lineTo(-1.88, 0.84); side.lineTo(-0.74, 0.93); side.lineTo(BOOT.from - 0.05, 0.94);
  if (estate) { side.lineTo(1.9, 0.88); side.lineTo(2.0, 0.8); } else { side.lineTo(BOOT.from - 0.05, BOOT.floor); side.lineTo(2.01, BOOT.floor); }
  side.lineTo(2.01, 0.45); side.lineTo(1.97, 0.26);
  for (const z of [REAR, FRONT]) { side.lineTo(z + 0.37, 0.24); side.absarc(z, WHEEL, 0.375, -0.16, Math.PI + 0.16, false); }
  side.closePath();
  const shell = new THREE.ExtrudeGeometry(side, { depth: 1.52, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelOffset: -0.03, bevelSegments: 1, curveSegments: 7 });
  shell.translate(0, 0, -0.76).rotateY(-Math.PI / 2);
  g.add(new THREE.Mesh(shell, paint));
  box(g, MAT.dark, [1.2, 0.34, 3.5], [0, 0.4, 0]);

  // Glass all round, with the roof and its pillars over it.
  const back = estate ? 1.9 : 1.22, top = estate ? 1.72 : 0.86, roof = 1.39;
  tapered(g, MAT.dark, [0.71, 0.9, -0.76, estate ? 1.12 : back], [0.585, roof, -0.2, estate ? 1.08 : top]);
  tapered(g, paint, [0.62, roof - 0.02, -0.25, top + 0.05], [0.56, roof + 0.045, -0.12, top - 0.06]);
  const pillar = (z0: number, z1: number, wide: number) => { for (const s of [-1, 1]) rod(g, paint, v(s * 0.715, 0.9, z0), v(s * 0.595, roof, z1), wide, wide, 4); };
  pillar(-0.76, -0.2, 0.03); pillar(0.28, 0.3, 0.035); pillar(back, top, estate ? 0.045 : 0.075);
  if (estate) pillar(1.16, 1.12, 0.05);

  const lid = new THREE.Group(), leaf = new THREE.Group();
  if (estate) {
    // Behind the seats there is room up to the tailgate, with glass on both sides.
    for (const s of [-1, 1]) box(g, MAT.dark, [0.015, 0.5, 0.68], [s * 0.645, 1.15, 1.46], [0, 0, s * 0.25]);
    lid.position.set(0, roof, top + 0.02);
    const lean = -Math.atan2(back - top, roof - 0.88), high = Math.hypot(back - top, roof - 0.88), pane = new THREE.Group();
    pane.rotation.x = lean;
    box(pane, MAT.dark, [1.14, high * 0.7, 0.02], [0, -high * 0.42, 0]);
    box(pane, paint, [1.16, 0.07, 0.04], [0, -0.03, 0]); box(pane, paint, [1.34, 0.12, 0.045], [0, -high + 0.05, 0]);
    for (const s of [-1, 1]) rod(pane, paint, v(s * 0.57, -0.02, 0), v(s * 0.66, -high + 0.04, 0), 0.035, 0.035, 4);
    box(pane, MAT.steel, [0.16, 0.03, 0.03], [0, -high + 0.05, 0.035]);
    leaf.add(pane);
  } else {
    // The wings and the sill around the boot. What is between them is dark.
    const { from, to, floor, half } = BOOT, wing = new THREE.Shape();
    wing.moveTo(from - 0.06, floor - 0.02); wing.lineTo(from - 0.06, 0.94); wing.lineTo(1.9, 0.88); wing.lineTo(2.0, 0.8); wing.lineTo(2.01, floor - 0.02); wing.closePath();
    for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(wing, { depth: 0.79 - half, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(s > 0 ? 0.79 : -half, 0, 0), paint));
    box(g, paint, [half * 2, 0.1, 0.05], [0, floor + 0.03, 1.98]);
    box(g, MAT.dark, [half * 2, 0.01, to - from], [0, floor + 0.035, (from + to) / 2]);
    lid.position.set(0, 0.94, from);
    const long = 2.0 - from;
    box(leaf, paint, [half * 2 - 0.015, 0.028, long], [0, -0.028, long / 2], [0.085, 0, 0]);
    box(leaf, paint, [half * 2 - 0.015, 0.1, 0.03], [0, -0.1, long + 0.005]);
    box(leaf, MAT.steel, [0.16, 0.03, 0.03], [0, -0.09, long + 0.025]);
  }
  // What was packed for three days: a suitcase and a blanket.
  const y = estate ? 0.93 : BOOT.floor + 0.04, z = estate ? 1.5 : 1.6;
  box(g, MAT.bark, [0.46, 0.14, 0.32], [-0.26, y + 0.07, z], [0, 0.12, 0]); box(g, MAT.steel, [0.1, 0.03, 0.02], [-0.24, y + 0.09, z + 0.17], [0, 0.12, 0]);
  box(g, MAT.olive, [0.36, 0.1, 0.3], [0.28, y + 0.05, z - 0.04], [0, -0.2, 0]);
  lid.add(freeze(leaf));
  g.add(lid);

  // Chrome, lamps and the seams of the doors.
  for (const s of [-1, 1]) {
    const z = s * 2.06;
    box(g, MAT.steel, [1.6, 0.11, 0.07], [0, 0.45, z]);
    for (const x of [-0.45, 0.45]) box(g, MAT.dark, [0.06, 0.2, 0.05], [x, 0.45, z + s * 0.04]);
  }
  box(g, MAT.dark, [1.36, 0.19, 0.03], [0, 0.66, -2.015]);
  for (let i = 0; i < 4; i++) box(g, MAT.steel, [0.86, 0.012, 0.02], [0, 0.6 + i * 0.04, -2.035]);
  for (const x of [-0.58, 0.58]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12).rotateX(Math.PI / 2), MAT.white);
    lamp.position.set(x, 0.66, -2.03);
    g.add(lamp);
    box(g, MAT.red, [0.24, 0.13, 0.03], [x, 0.68, 2.015]);
  }
  box(g, MAT.white, [0.5, 0.11, 0.02], [0, 0.6, 2.03]);
  for (const s of [-1, 1]) {
    for (const z of [-0.72, 0.28, 1.06]) box(g, MAT.dark, [0.012, 0.6, 0.014], [s * 0.798, 0.61, z]);
    box(g, MAT.steel, [0.02, 0.02, 3.5], [s * 0.798, 0.72, 0]);
    for (const z of [0.16, 0.92]) box(g, MAT.steel, [0.03, 0.03, 0.13], [s * 0.81, 0.8, z]);
  }
  box(g, MAT.steel, [0.12, 0.08, 0.04], [-0.86, 0.99, -0.55]);

  // Forty years on flat tyres. Now and then somebody has taken a wheel, and the car rests on its axle.
  const gone = rnd() < 0.35 ? Math.floor(rnd() * 4) : -1;
  [[-1, FRONT], [1, FRONT], [-1, REAR], [1, REAR]].forEach(([s, z], i) => {
    if (i === gone) return;
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL, WHEEL, 0.17, 16).rotateZ(Math.PI / 2), MAT.dark);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.18, 12).rotateZ(Math.PI / 2), MAT.steel);
    for (const m of [tyre, cap]) { m.position.set(s * 0.69, WHEEL, z); g.add(m); }
  });
  g.scale.setScalar(CAR.scale);
  g.position.y = -0.05 * CAR.scale;
  if (gone >= 0) { g.rotation.z = gone % 2 ? -0.045 : 0.045; g.rotation.x = gone < 2 ? -0.03 : 0.03; }
  return { root, lid };
}
