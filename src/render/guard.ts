import * as THREE from 'three';
import type { Monster } from '../sim/world';
import { halo } from './actors';
import { MAT, box, freeze, glow, rod, v } from './scenery';

const SUIT = new THREE.MeshLambertMaterial({ color: 0xf2f0e8, emissive: 0x2a2c2a }), GLASS = new THREE.MeshBasicMaterial({ color: 0x141a1c }), BAND = glow(0xffb040, 0.8);
const BEAM = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { power: { value: 1 } },
  vertexShader: 'varying float k; varying vec3 n; varying vec3 e; void main() { k = uv.y; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
  fragmentShader: 'varying float k; varying vec3 n; varying vec3 e; uniform float power; void main() { gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * power * k * k * 0.34 * pow(abs(dot(n, e)), 1.5), 1.0); }',
});

/** One of the rescue team: a person of today in a white suit, with a lamp on the helmet, a radio and a rifle. */
export class Guard {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly legs: THREE.Group[] = [];
  private readonly arms = new THREE.Group();
  private readonly beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1.7, 9, 18, 1, true).translate(0, -4.5, 0).rotateX(Math.PI / 2), BEAM());
  private readonly lamp = halo(0xe8f4ff, 0.45);
  private readonly bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), glow(0xf4faff, 2));
  private readonly radio = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), glow(0x40ff70, 1.6));
  private phase = Math.random() * 6;
  private walk = 0;
  private flinch = 0;

  constructor() {
    const torso = new THREE.Group();
    rod(torso, SUIT, v(0, 0.86, 0), v(0, 1.45, 0), 0.23, 0.27, 9);
    rod(torso, SUIT, v(0, 1.45, 0), v(0, 1.56, 0), 0.27, 0.12, 9);
    rod(torso, BAND, v(0, 1.12, 0), v(0, 1.17, 0), 0.262, 0.265, 9);
    box(torso, MAT.dark, [0.34, 0.46, 0.18], [0, 1.24, 0.28]);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10), SUIT), glass = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), GLASS);
    head.position.set(0, 1.7, 0);
    glass.position.set(0, 1.69, -0.07);
    torso.add(head, glass);
    rod(torso, MAT.dark, v(-0.2, 1.5, 0.24), v(-0.24, 2.02, 0.28), 0.012, 0.008, 4);
    this.body.add(freeze(torso));
    for (const k of [-1, 1]) {
      const leg = new THREE.Group(), g = new THREE.Group();
      rod(g, SUIT, v(0, 0, 0), v(0, -0.44, 0.02), 0.12, 0.1, 7);
      rod(g, SUIT, v(0, -0.44, 0.02), v(0, -0.82, 0), 0.1, 0.09, 7);
      box(g, MAT.dark, [0.16, 0.12, 0.32], [0, -0.84, -0.05]);
      leg.add(freeze(g));
      leg.position.set(k * 0.12, 0.9, 0);
      this.legs.push(leg);
      this.body.add(leg);
    }
    const g = new THREE.Group();
    // Both hands on the rifle.
    rod(g, SUIT, v(0.27, 0, 0), v(0.24, -0.26, -0.2), 0.08, 0.07, 6);
    rod(g, SUIT, v(0.24, -0.26, -0.2), v(0.08, -0.18, -0.4), 0.07, 0.055, 6);
    rod(g, SUIT, v(-0.27, 0, 0), v(-0.2, -0.24, -0.3), 0.08, 0.07, 6);
    rod(g, SUIT, v(-0.2, -0.24, -0.3), v(0.05, -0.14, -0.62), 0.07, 0.055, 6);
    box(g, MAT.dark, [0.06, 0.13, 0.62], [0.07, -0.12, -0.42]);
    rod(g, MAT.dark, v(0.07, -0.09, -0.7), v(0.07, -0.09, -1.02), 0.018, 0.018, 5);
    this.arms.add(freeze(g));
    this.arms.position.y = 1.46;
    this.bulb.position.set(0, 1.86, -0.16);
    this.lamp.position.set(0, 1.86, -0.2);
    this.beam.position.set(0, 1.86, -0.2);
    this.beam.rotation.x = 0.06;
    this.radio.position.set(-0.24, 2.03, 0.28);
    this.body.add(this.arms, this.bulb, this.lamp, this.beam, this.radio);
    this.root.add(this.body);
  }

  hit(): void { this.flinch = 1; }
  far(_far: boolean): void { /* Simple enough as it is. */ }

  update(m: Monster, dt: number, time: number): void {
    this.root.position.set(m.x, m.y, m.z);
    this.root.rotation.y = m.yaw;
    if (m.moving) this.phase += dt * (m.gear?.lamp ? 7 : 12);
    this.walk += ((m.moving ? 1 : 0) - this.walk) * Math.min(1, dt * 9);
    this.flinch = Math.max(0, this.flinch - dt * 3);
    const { walk, phase } = this, lamp = !!m.gear?.lamp && !m.gear.out, scared = !m.gear || (!m.gear.lamp && !m.gear.radio);
    this.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(phase + i * Math.PI) * 0.7 * walk; });
    this.body.position.y = Math.abs(Math.sin(phase)) * 0.05 * walk;
    this.body.rotation.x = -0.12 * walk * (scared ? 2.4 : 1) + this.flinch * 0.3;
    // Who runs away holds the arms over the head.
    this.arms.rotation.x += ((scared ? 2.2 : m.state === 'chase' ? 0.14 : -0.35) - this.arms.rotation.x) * Math.min(1, dt * 7);
    this.bulb.visible = this.lamp.visible = this.beam.visible = lamp;
    (this.beam.material as THREE.ShaderMaterial).uniforms.power.value = 0.9 + Math.sin(time * 23 + m.id) * 0.06;
    this.radio.visible = !!m.gear?.radio && Math.sin(time * 6 + m.id) > -0.4;
  }
}
