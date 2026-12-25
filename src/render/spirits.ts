import * as THREE from 'three';
import { FRIENDS, type Friend } from '../sim/friends';
import { ghostly, person } from './inside';
import { box, freeze, rod } from './scenery';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** One of the six who went in with Vera, as a person made of light. Each of them still has what they were known by. */
export interface Spirit { kind: Friend; root: THREE.Group; /** 0 to 1: the right arm reaches out in front. */ reach(k: number): void; power(k: number, time: number): void }

const SIZE: Record<Friend, number> = { pavel: 1.03, oksana: 0.97, marko: 0.96, taras: 1.1, nina: 0.92, doctor: 1 };

export function spirit(kind: Friend): Spirit {
  const root = new THREE.Group(), body = new THREE.Group(), arm = new THREE.Group(), limb = new THREE.Group(), m = ghostly();
  person(body, limb, m, kind === 'taras');
  if (kind === 'pavel') { rod(body, m, v(0, 1.75, 0), v(0, 1.79, 0), 0.124, 0.124, 14); rod(body, m, v(0, 1.75, -0.1), v(0, 1.75, -0.17), 0.035, 0.05, 10); }
  if (kind === 'oksana') { rod(body, m, v(0, 1.66, 0.06), v(0, 1.3, 0.2), 0.05, 0.03, 8); for (let i = 0; i < 5; i++) rod(body, m, v(-0.2, 1.1, -0.44), v(-0.26 + i * 0.03, 1.42 + (i % 2) * 0.07, -0.5 + i * 0.03), 0.006, 0.022, 6); }
  if (kind === 'marko') { for (const k of [-1, 1]) rod(body, m, v(k * 0.1, 1.68, 0), v(k * 0.15, 1.68, 0), 0.062, 0.062, 12); const band = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.014, 6, 16, Math.PI), m); band.position.y = 1.69; body.add(band); rod(body, m, v(0.16, 1.1, 0.24), v(0.2, 2.2, 0.3), 0.008, 0.004, 5); box(body, m, [0.26, 0.34, 0.12], [0, 1.2, 0.24]); }
  if (kind === 'nina' || kind === 'doctor') rod(body, m, v(0, kind === 'nina' ? 0.42 : 0.5, 0), v(0, 1.05, 0), 0.27, 0.19, 14);
  if (kind === 'nina') { rod(body, m, v(0, 1.76, 0.05), v(0, 1.5, 0.11), 0.11, 0.07, 9); box(body, m, [0.15, 0.09, 0.06], [0, 1.2, -0.23]); rod(body, m, v(0, 1.2, -0.25), v(0, 1.2, -0.31), 0.032, 0.034, 12); }
  if (kind === 'doctor') { box(body, m, [0.22, 0.13, 0.06], [-0.2, 1.05, -0.5]); for (const k of [-1, 1]) { const glass = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 5, 14), m); glass.position.set(k * 0.042, 1.7, -0.115); body.add(glass); } }
  arm.position.set(0.24, 1.45, 0);
  arm.add(freeze(limb));
  root.add(freeze(body), arm);
  root.scale.setScalar(SIZE[kind]);
  const reach = (k: number) => { arm.rotation.x = -1.25 + 1.3 * k; };
  reach(0);
  return { kind, root, reach, power(k, time) { root.visible = k > 0.01; m.uniforms.power.value = k; m.uniforms.time.value = time % 1000; } };
}

/** All six, the doctor last: he was always the last one to go to sleep. */
export const buildSpirits = (): Spirit[] => FRIENDS.map(spirit);
