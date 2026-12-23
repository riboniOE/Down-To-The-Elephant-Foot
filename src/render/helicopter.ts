import * as THREE from 'three';
import { MAT, box, freeze, glow, rod, v } from './scenery';

/** An old transport helicopter with its right-hand door open. The nose points to minus z. */
export class Helicopter {
  readonly root = new THREE.Group();
  private readonly rotor = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly beacon = glow(0xff2a14, 2);

  constructor() {
    const body = new THREE.Group();
    const skin = MAT.olive, dark = MAT.dark;
    // The cabin is a room: the opening scene is filmed from inside it.
    box(body, dark, [2.7, 0.14, 8], [0, -1.15, 0]);
    box(body, skin, [2.7, 0.3, 8], [0, -1.35, 0]);
    box(body, skin, [2.7, 0.2, 8], [0, 1.35, 0]);
    box(body, skin, [0.12, 2.5, 8], [-1.3, 0.1, 0]);
    box(body, skin, [0.12, 2.5, 2.7], [1.3, 0.1, -2.65]);
    box(body, skin, [0.12, 2.5, 2.5], [1.3, 0.1, 2.75]);
    box(body, dark, [2.6, 2.5, 0.1], [0, 0.1, -3.3]);
    box(body, dark, [2.6, 2.5, 0.1], [0, 0.1, 3.9]);
    // The door, slid back, its rails, a hand grip and a bench.
    box(body, skin, [0.08, 2.2, 2.3], [1.42, 0.1, 2.7]);
    for (const y of [-1.0, 1.24]) rod(body, MAT.steel, v(1.4, y, -1.4), v(1.4, y, 3.8), 0.04);
    for (const z of [-1.3, 1.5]) rod(body, MAT.yellow, v(1.22, -0.5, z), v(1.22, 0.9, z), 0.035);
    box(body, MAT.rust, [0.5, 0.08, 5], [-0.95, -0.6, 0]);
    for (let i = 0; i < 4; i++) box(body, skin, [0.2, 0.2, 1.1], [1.37, 0.75, -3.4 + i * 0.01], [0, 0, i * 0.4]);

    // Nose with a glazed cockpit.
    box(body, skin, [2.5, 1.5, 1.6], [0, -0.6, -4.6]);
    box(body, dark, [2.4, 1.1, 1.4], [0, 0.55, -4.5], [0.25, 0, 0]);
    box(body, skin, [1.9, 1, 0.8], [0, -0.7, -5.6]);
    for (const x of [-0.6, 0.6]) box(body, glow(0x5a7074, 0.7), [0.95, 0.75, 0.06], [x, 0.45, -5.24], [0.25, 0, 0]);
    // Engines on the roof, then the tail.
    for (const x of [-0.6, 0.6]) rod(body, skin, v(x, 1.8, -2.8), v(x, 1.8, 1.4), 0.5, 0.45, 8);
    for (const x of [-0.6, 0.6]) box(body, dark, [0.7, 0.7, 0.1], [x, 1.8, -2.8]);
    box(body, skin, [1.4, 0.9, 2.4], [0, 1.75, 1.2]);
    rod(body, skin, v(0, 0.6, 3.6), v(0, 1.1, 11.6), 1.15, 0.35, 8);
    box(body, skin, [0.2, 2.6, 1.3], [0, 2.1, 12], [-0.4, 0, 0]);
    box(body, skin, [3.4, 0.1, 0.8], [0, 1.1, 10.6]);
    // Fuel tanks and wheels.
    rod(body, dark, v(-1.6, -0.9, -1.8), v(-1.6, -0.9, 1.8), 0.42, 0.42, 8);
    for (const [x, z] of [[-1.7, 1.6], [1.7, 2.4], [0, -4]]) {
      rod(body, MAT.steel, v(x * 0.7, -1.2, z), v(x, -2, z), 0.08);
      rod(body, dark, v(x - 0.15, -2.1, z), v(x + 0.15, -2.1, z), 0.42, 0.42, 10);
    }
    rod(body, MAT.steel, v(0, 1.8, 0), v(0, 2.8, 0), 0.22, 0.16);
    this.root.add(freeze(body));

    const blades = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = (i / 5) * Math.PI * 2;
      box(arm, dark, [0.42, 0.06, 9.6], [0, 0, -5.2], [0.02, 0, 0]);
      blades.add(arm);
    }
    this.rotor.add(freeze(blades));
    this.rotor.position.y = 2.8;
    const blur = (r: number) => new THREE.Mesh(
      new THREE.CircleGeometry(r, 32),
      new THREE.MeshBasicMaterial({ color: 0x14120e, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    const disc = blur(10);
    disc.rotation.x = Math.PI / 2;
    this.rotor.add(disc);
    for (let i = 0; i < 3; i++) box(this.tail, dark, [0.05, 3, 0.22], [0, 0, 0], [(i / 3) * Math.PI, 0, 0]);
    const small = blur(1.6);
    small.rotation.y = Math.PI / 2;
    this.tail.add(small);
    this.tail.position.set(0.35, 2.9, 12.3);
    this.root.add(this.rotor, this.tail);
    for (const [x, y, z] of [[0, -1.6, -1], [0, 3.5, 12.3]]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), this.beacon);
      lamp.position.set(x, y, z);
      this.root.add(lamp);
    }
    this.root.rotation.order = 'YXZ';
    // Shadows are not redrawn every frame, so a moving one would freeze on the ground.
    this.root.traverse((o) => { o.castShadow = false; });
  }

  update(t: number): void {
    this.rotor.rotation.y = t * 21;
    this.tail.rotation.x = t * 40;
    this.beacon.color.setRGB(2.4, 0.3, 0.12).multiplyScalar(t % 1.1 < 0.16 ? 1 : 0.12);
  }
}
