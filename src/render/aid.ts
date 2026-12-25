/** What is seen of the help for one of Vera's friends: the thing that is missing, the cable, and the light that they turn into. */
import * as THREE from 'three';
import { friendOf, isFriend, type Friend } from '../sim/friends';
import { aidOf } from '../sim/talk';
import type { World } from '../sim/world';
import { halo } from './actors';
import { label } from './friendActors';
import { spirit, type Spirit } from './spirits';

const smooth = (t: number, a: number, b: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Seconds after which the body is gone and only the light is left. */
const TURNS = 1.5;

export class AidView {
  readonly root = new THREE.Group();
  private readonly soul: Spirit;
  private readonly item = new THREE.Group();
  private readonly shine = halo(0xffe0a0, 1.7);
  private readonly cable: THREE.Mesh<THREE.BufferGeometry, THREE.Material> | null = null;
  /** Where the light goes, once it has turned away from the player. */
  private away: number | null = null;

  constructor(kind: Friend) {
    this.soul = spirit(kind);
    this.soul.power(0, 0);
    if (kind === 'oksana') { const paper = label(5); paper.scale.setScalar(2.2); paper.position.y = 0.72; this.item.add(paper); }
    if (kind === 'taras') { const brick = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.36), new THREE.MeshStandardMaterial({ color: 0x8a3a24, roughness: 0.95 })); brick.scale.setScalar(1.25); brick.position.y = 0.26; brick.rotation.set(0.25, 0, 0.3); brick.castShadow = true; this.item.add(brick); }
    if (kind === 'marko') {
      this.cable = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.5 }));
      this.cable.frustumCulled = false;
      this.root.add(this.cable);
    }
    this.item.add(this.shine);
    this.root.add(this.soul.root, this.item);
  }

  update(w: World, time: number, eye: THREE.Vector3): void {
    const m = friendOf(w), b = m?.bond, step = aidOf(w)?.step;
    this.item.visible = !!b?.item && step === 'find';
    if (this.item.visible) {
      const { x, y, z } = b!.item!;
      this.item.position.set(x, y, z);
      this.item.rotation.y = Math.atan2(w.x - x, w.z - z) + Math.sin(time * 1.3) * 0.25;
      this.shine.position.y = 0.55;
      (this.shine.material as THREE.SpriteMaterial).opacity = 0.5 + 0.3 * Math.sin(time * 3);
    }
    if (this.cable) {
      this.cable.visible = step === 'wait' && !!m;
      if (this.cable.visible) {
        // From the chest of the suit to the set on his, and slack in between.
        const from = new THREE.Vector3(eye.x + Math.cos(w.yaw) * -0.22, eye.y - 0.42, eye.z + Math.sin(w.yaw) * 0.22), to = new THREE.Vector3(m!.x - Math.sin(m!.yaw) * 0.3, m!.y + 1.42, m!.z - Math.cos(m!.yaw) * 0.3);
        const mid = from.clone().lerp(to, 0.5);
        mid.y -= Math.max(0.12, 0.7 - from.distanceTo(to) * 0.18);
        this.cable.geometry.dispose();
        this.cable.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 18, 0.012, 6);
      }
    }
    const t = b?.freed ? m!.timer : -1;
    if (!m || t < 0 || t > 9 || !isFriend(m.kind)) { this.soul.power(0, time); this.away = null; return; }
    const turn = smooth(t, 3.4, 4.6), gone = Math.max(0, t - 4);
    // Oksana steps out of the birch, and walks past it.
    const tree = m.kind === 'oksana', face = Math.atan2(m.x - w.x, m.z - w.z);
    this.away ??= face + (tree ? 1.1 : 0);
    const ahead = tree ? 0.9 * smooth(t, 0.5, 2) : 0, out = this.away + Math.PI, off = Math.atan2(Math.sin(out - face), Math.cos(out - face));
    // They look at Sapper once more, lift a hand, and go.
    this.soul.root.rotation.y = face + off * turn;
    this.soul.root.position.set(m.x - Math.sin(face) * ahead + Math.sin(this.away) * gone * 0.9, m.y + gone * 0.32 + Math.sin(time * 1.4) * 0.015, m.z - Math.cos(face) * ahead + Math.cos(this.away) * gone * 0.9);
    this.soul.reach(smooth(t, 1.9, 2.6) * (1 - smooth(t, 3.2, 3.8)));
    this.soul.power(1.25 * smooth(t, 0.5, TURNS) * (1 - smooth(t, 5.4, 8.6)), time);
  }

  /** Whether the body of a friend can still be seen. The birch stays a birch. */
  static stays(m: { kind: string; timer: number; bond?: { freed: boolean } }): boolean { return !m.bond?.freed || m.kind === 'oksana' || m.timer < TURNS; }
}
