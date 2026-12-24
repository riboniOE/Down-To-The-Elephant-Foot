import * as THREE from 'three';
import { glow } from './scenery';

type P = { x: number; y: number; z: number };
const COUNT = 260;

/** Sparks, dust and tracers. Everything is a small grain from one shared pool. */
export class Effects {
  private readonly grains: THREE.InstancedMesh;
  private readonly live = Array.from({ length: COUNT }, () => ({
    p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, total: 1, size: 0.05, gravity: 9,
  }));
  private next = 0;
  private readonly tracer = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6).rotateX(Math.PI / 2), glow(0x9fd8ff, 2));
  private tracerLife = 0;
  private readonly light = new THREE.PointLight(0xbfdcff, 0, 18);
  private readonly dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    this.grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.6, 0), new THREE.MeshBasicMaterial(), COUNT);
    this.grains.frustumCulled = false;
    for (let i = 0; i < COUNT; i++) this.grains.setColorAt(i, new THREE.Color(1, 1, 1));
    this.tracer.visible = false;
    this.tracer.frustumCulled = false;
    scene.add(this.grains, this.tracer, this.light);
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

  shot(muzzle: P, to: P): void {
    const a = new THREE.Vector3(muzzle.x, muzzle.y, muzzle.z), b = new THREE.Vector3(to.x, to.y, to.z);
    this.tracer.position.copy(a).lerp(b, 0.5);
    this.tracer.lookAt(b);
    this.tracer.scale.z = a.distanceTo(b);
    this.tracerLife = 0.05;
    this.light.position.copy(a);
    this.light.intensity = 45;
  }

  update(dt: number): void {
    this.tracerLife -= dt;
    this.tracer.visible = this.tracerLife > 0;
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
