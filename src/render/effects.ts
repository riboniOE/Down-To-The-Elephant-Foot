import * as THREE from 'three';
import { PELLETS } from '../sim/weapons';
import { glow } from './scenery';

type P = { x: number; y: number; z: number };
const COUNT = 260;
/** Pieces in each jump of the lightning, and jumps that can be drawn at once. */
const BENDS = 12, JUMPS = 5;

/** Sparks, dust and tracers. Everything is a small grain from one shared pool. */
export class Effects {
  private readonly grains: THREE.InstancedMesh;
  private readonly live = Array.from({ length: COUNT }, () => ({
    p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, total: 1, size: 0.05, gravity: 9,
  }));
  private next = 0;
  private readonly tracers: THREE.Mesh[] = [];
  private readonly lightning: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private lightningLife = 0;
  private tracerLife = 0;
  private readonly light = new THREE.PointLight(0xbfdcff, 0, 18);
  private readonly dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    this.grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.6, 0), new THREE.MeshBasicMaterial(), COUNT);
    this.grains.frustumCulled = false;
    for (let i = 0; i < COUNT; i++) this.grains.setColorAt(i, new THREE.Color(1, 1, 1));
    const thread = new THREE.CylinderGeometry(0.014, 0.014, 1, 6).rotateX(Math.PI / 2);
    for (const [color, count] of [[0x9fd8ff, 1], [0xffb060, PELLETS]]) for (let i = 0; i < count; i++) {
      const t = new THREE.Mesh(thread, glow(color, 2));
      t.visible = t.frustumCulled = false;
      this.tracers.push(t);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BENDS * JUMPS * 6 * 3), 3));
    this.lightning = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9ad0ff).multiplyScalar(2.6), side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.lightning.visible = this.lightning.frustumCulled = false;
    scene.add(this.grains, ...this.tracers, this.lightning, this.light);
  }

  burst(at: P, count: number, color: number, speed: number, size = 0.05, life = 0.6, gravity = 9, push: P = { x: 0, y: 0, z: 0 }): void {
    for (let i = 0; i < count; i++) {
      const s = this.live[this.next];
      s.p.set(at.x, at.y, at.z);
      s.v.randomDirection().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
      s.v.x += push.x; s.v.y += push.y; s.v.z += push.z;
      s.total = s.life = life * (0.5 + Math.random() * 0.5);
      s.size = size * (0.6 + Math.random() * 0.8);
      s.gravity = gravity;
      this.grains.setColorAt(this.next, new THREE.Color(color).multiplyScalar(0.7 + Math.random() * 0.5));
      this.next = (this.next + 1) % COUNT;
    }
    if (this.grains.instanceColor) this.grains.instanceColor.needsUpdate = true;
  }

  /** One nail, or a whole load of scrap. */
  shot(muzzle: P, to: P[]): void {
    // They begin a little ahead of the barrel, which is about to jump.
    const from = new THREE.Vector3(muzzle.x, muzzle.y, muzzle.z), first = to.length > 1 ? 1 : 0;
    this.tracers.forEach((t, i) => {
      const end = to[i - first];
      t.visible = !!end && (first === 1 || i === 0);
      if (!t.visible) return;
      const b = new THREE.Vector3(end.x, end.y, end.z), a = from.clone().addScaledVector(b.clone().sub(from).normalize(), Math.min(1.4, from.distanceTo(b) / 2));
      t.position.copy(a).lerp(b, 0.5);
      t.lookAt(b);
      t.scale.z = a.distanceTo(b);
    });
    this.tracerLife = 0.05;
    this.flash(from, first ? 0xffc080 : 0xbfdcff, 45);
  }

  flash(at: P, color: number, strength: number): void {
    this.light.position.set(at.x, at.y, at.z);
    this.light.color.set(color);
    this.light.intensity = strength;
  }

  /** A white light that stays for as long as somebody asks for it, below any flash. */
  glare(at: P, strength: number): void { if (this.light.intensity < strength) this.flash(at, 0xf4f6ff, strength); }

  /** Crooked light along a path, always turned towards `eye`. */
  arc(path: P[], eye: THREE.Vector3): void {
    const p = this.lightning.geometry.getAttribute('position') as THREE.BufferAttribute;
    p.array.fill(0);
    let v = 0;
    for (let i = 1; i < path.length && i <= JUMPS; i++) {
      const a = new THREE.Vector3(path[i - 1].x, path[i - 1].y, path[i - 1].z), b = new THREE.Vector3(path[i].x, path[i].y, path[i].z), stray = Math.min(0.5, a.distanceTo(b) * 0.07);
      let last = a;
      for (let k = 1; k <= BENDS; k++) {
        const at = a.clone().lerp(b, k / BENDS);
        if (k < BENDS) at.add(new THREE.Vector3().randomDirection().multiplyScalar(stray * Math.random()));
        // About as wide on the screen near and far.
        const side = at.clone().sub(last).cross(at.clone().sub(eye)).normalize().multiplyScalar(0.002 + 0.0016 * at.distanceTo(eye));
        for (const [q, s] of [[last, 1], [last, -1], [at, 1], [at, 1], [last, -1], [at, -1]] as const) p.setXYZ(v++, q.x + side.x * s, q.y + side.y * s, q.z + side.z * s);
        last = at;
      }
    }
    p.needsUpdate = true;
    this.lightningLife = 0.09;
    const end = path[path.length - 1];
    this.flash(path.length > 1 ? end : path[0], 0x8ac4ff, 30);
  }

  update(dt: number): void {
    this.tracerLife -= dt;
    if (this.tracerLife <= 0) for (const t of this.tracers) t.visible = false;
    this.lightningLife -= dt;
    this.lightning.visible = this.lightningLife > 0;
    this.light.intensity = Math.max(0, this.light.intensity - dt * 500);
    this.live.forEach((s, i) => {
      s.life -= dt;
      if (s.life > 0) {
        s.v.y -= s.gravity * dt;
        s.p.addScaledVector(s.v, dt);
        this.dummy.position.copy(s.p);
        this.dummy.rotation.set(s.life * 9, s.life * 7, 0);
        this.dummy.scale.setScalar(s.size * Math.min(1, (s.life / s.total) * 2));
      } else this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.grains.setMatrixAt(i, this.dummy.matrix);
    });
    this.grains.instanceMatrix.needsUpdate = true;
  }
}
