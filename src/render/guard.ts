import * as THREE from 'three';
import type { Monster } from '../sim/world';
import { halo } from './actors';
import { rigOf } from './creatures';
import { rescuer } from './people';
import { MAT, box, freeze, glow, rod, v } from './scenery';
import { skinOf } from './sculpt';

const SKIN = skinOf(0xffffff, 150, 0.0016);
const BEAM = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying float k; varying vec3 n, e; void main() { k = uv.y; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
  fragmentShader: 'varying float k; varying vec3 n, e; void main() { gl_FragColor = vec4(vec3(0.85, 0.94, 1.0) * k * k * k * 0.2 * pow(abs(dot(n, e)), 2.5), 1.0); }',
});
/** A short rifle. It points along minus z, and is held at the grip. */
const rifle = (): THREE.Group => {
  const g = new THREE.Group();
  box(g, MAT.dark, [0.042, 0.075, 0.27], [0, 0.045, -0.06]);
  box(g, MAT.dark, [0.036, 0.1, 0.16], [0, 0.015, 0.2], [0.12, 0, 0]);
  box(g, MAT.dark, [0.034, 0.17, 0.055], [0, -0.07, -0.13], [0.22, 0, 0]);
  box(g, MAT.dark, [0.032, 0.1, 0.04], [0, -0.04, 0.02], [-0.3, 0, 0]);
  rod(g, MAT.steel, v(0, 0.05, -0.18), v(0, 0.05, -0.38), 0.024, 0.021, 8);
  rod(g, MAT.dark, v(0, 0.055, -0.38), v(0, 0.055, -0.58), 0.0105, 0.0105, 6);
  rod(g, MAT.dark, v(0, 0.055, -0.55), v(0, 0.055, -0.61), 0.016, 0.016, 6);
  rod(g, MAT.dark, v(0, 0.1, -0.12), v(0, 0.1, 0.03), 0.017, 0.017, 8);
  return g;
};

/** One of the rescue team: a person of today in a sealed suit, with a lamp on the forehead, a radio and a rifle. */
export class Guard {
  readonly root = new THREE.Group();
  private readonly rig = rigOf(rescuer, SKIN);
  private readonly gun = new THREE.Group().add(freeze(rifle()));
  private readonly beam = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 1.5, 9, 20, 1, true).translate(0, -4.5, 0).rotateX(Math.PI / 2), BEAM);
  private readonly lamp = halo(0xe8f4ff, 0.4);
  private readonly bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), glow(0xf4faff, 2));
  private readonly radio = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), glow(0x40ff70, 1.6));
  private phase = Math.random() * 6;
  private walk = 0; private flinch = 0; private raise = 0; private hands = 0; private hang = 0;

  constructor() {
    const { rig } = this, set = new THREE.Group();
    rig.hang('chest', this.gun, [0.085, 1.165, -0.24]);
    this.gun.rotation.set(0.04, 0.17, 0);
    // The lamp sits in a strap over the hood.
    rod(set, MAT.dark, v(0, 0, 0.035), v(0, 0, -0.03), 0.045, 0.05, 10);
    rig.hang('head', freeze(set), [0, 1.815, -0.125]);
    rig.hang('head', this.bulb, [0, 1.815, -0.15]);
    rig.hang('head', this.lamp, [0, 1.815, -0.2]);
    rig.hang('head', this.beam, [0, 1.815, -0.17]);
    this.beam.rotation.x = -0.09;
    const talk = new THREE.Group();
    box(talk, MAT.dark, [0.062, 0.13, 0.036], [0, 0, 0]);
    rod(talk, MAT.dark, v(0.02, 0.06, 0), v(0.024, 0.27, 0.012), 0.006, 0.004, 5);
    rig.hang('chest', freeze(talk), [-0.115, 1.36, -0.155]);
    rig.hang('chest', this.radio, [-0.128, 1.435, -0.172]);
    this.root.add(rig.mesh);
  }

  hit(): void { this.flinch = 1; }
  far(far: boolean): void { this.rig.far(far); }

  update(m: Monster, dt: number, time: number): void {
    const { rig } = this, rope = m.gear?.rope ?? 0, lamp = !!m.gear?.lamp && !m.gear.out, scared = !m.gear || (!m.gear.lamp && !m.gear.radio), run = scared && !rope;
    const ease = (from: number, to: number, speed: number) => from + (to - from) * Math.min(1, dt * speed);
    this.root.position.set(m.x, m.y, m.z);
    this.root.rotation.y = m.yaw;
    // One full swing of both legs covers about one and a half metres.
    if (m.moving) this.phase += dt * (run ? 13 : 7.6);
    this.walk = ease(this.walk, m.moving ? 1 : 0, 9);
    this.flinch = Math.max(0, this.flinch - dt * 3);
    this.raise = ease(this.raise, m.state === 'chase' ? 1 : 0, 7);
    this.hands = ease(this.hands, scared ? 1 : 0, 8);
    this.hang = ease(this.hang, rope ? 1 : 0, 8);
    const { walk, phase, raise, hands, hang } = this, swing = Math.sin(phase), stride = run ? 0.85 : 0.46, breath = Math.sin(time * 1.7 + m.id) * 0.012, look = Math.sin(time * 0.45 + m.id * 2) * 0.4 * (1 - walk) * (1 - raise) * (1 - hang);
    ['L', 'R'].forEach((n, i) => {
      const s = i ? -swing : swing, up = Math.max(0, i ? Math.cos(phase) : -Math.cos(phase));
      rig.turn(`thigh${n}`, (s * stride + up * 0.25) * walk + hang * (0.75 + i * 0.25 + Math.sin(time * 6 + i * 3) * 0.12) + (i ? -0.06 : 0.1) * (1 - walk) * raise);
      rig.turn(`shin${n}`, -(0.12 + up * (run ? 1.35 : 0.8)) * walk - hang * 1.15);
      rig.turn(`foot${n}`, (-s * 0.25 + up * 0.2) * walk + hang * 0.4);
      // Hands: at the rifle, over the head, or one above the other on the rope.
      const free = Math.max(hands, hang);
      rig.turn(`arm${n}`, raise * 0.1 + free * (1.55 + hang * (0.5 + (i ? 0.25 : -0.15) + Math.sin(time * 6 + i * 3) * 0.2)), 0, (i ? -1 : 1) * hands * 0.12);
      rig.turn(`fore${n}`, free * 0.55);
    });
    rig.shift('pelvis', 0, (Math.abs(swing) - 0.5) * -0.045 * walk - raise * 0.03, 0);
    rig.turn('pelvis', -walk * (run ? 0.2 : 0.05), swing * 0.09 * walk);
    rig.turn('chest', breath - walk * (run ? 0.16 : 0.04) + this.flinch * 0.35 - raise * 0.05, -swing * 0.14 * walk + look * 0.4);
    rig.turn('head', walk * (run ? 0.2 : 0.03) + hang * 0.5 + this.flinch * 0.2, look);
    this.gun.visible = !scared && !rope;
    this.gun.rotation.x = 0.04 - 0.28 * (1 - raise) * (1 - walk * 0.5);
    this.bulb.visible = this.lamp.visible = this.beam.visible = lamp;
    this.radio.visible = !!m.gear?.radio && Math.sin(time * 6 + m.id) > -0.4;
  }
}
