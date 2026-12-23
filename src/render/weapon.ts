import * as THREE from 'three';
import type { World } from '../sim/world';
import { box, glow } from './scenery';
import { grimeTexture } from './textures';

/** The gun and gauntlets, drawn in their own small scene on top of the world. */
export class WeaponView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
  private readonly gun = new THREE.Group();
  private readonly magazine = new THREE.Group();
  private readonly hand = new THREE.Group();
  private readonly coils: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly flash: THREE.Mesh;
  private readonly flashLight = new THREE.PointLight(0xffc080, 0, 4);
  private readonly ambient = new THREE.HemisphereLight(0xc9b994, 0x3a3830, 2.2);
  private recoil = 0;
  private throwing = 0;
  private bob = 0;

  constructor() {
    const steel = new THREE.MeshLambertMaterial({ map: grimeTexture([78, 82, 84], 31) });
    const armour = new THREE.MeshLambertMaterial({ map: grimeTexture([96, 100, 70], 32) });
    const dark = new THREE.MeshLambertMaterial({ map: grimeTexture([36, 36, 38], 33) });
    const wood = new THREE.MeshLambertMaterial({ map: grimeTexture([104, 62, 34], 34) });
    const copper = new THREE.MeshLambertMaterial({ map: grimeTexture([150, 86, 44], 35) });

    const g = this.gun;
    box(g, steel, [0.13, 0.17, 0.62], [0, 0, 0]);
    box(g, dark, [0.09, 0.05, 0.7], [0, 0.11, -0.1]);
    box(g, wood, [0.12, 0.12, 0.34], [0, -0.05, -0.42]);
    box(g, dark, [0.07, 0.07, 0.75], [0, 0.03, -0.72]);
    for (let i = 0; i < 5; i++) {
      box(g, copper, [0.12, 0.12, 0.05], [0, 0.03, -0.62 - i * 0.11]);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.04), glow(0x3aa8ff));
      c.position.set(0, 0.03, -0.665 - i * 0.11);
      g.add(c);
      this.coils.push(c);
    }
    box(g, dark, [0.02, 0.07, 0.02], [0, 0.15, -1.04]);
    box(g, steel, [0.05, 0.1, 0.05], [-0.09, 0.02, 0.05]);
    box(g, copper, [0.025, 0.025, 0.4], [0.08, 0.06, -0.12]);
    const m = this.magazine;
    m.position.set(0, -0.15, -0.12);
    box(m, dark, [0.09, 0.26, 0.15], [0, -0.08, 0], [0.15, 0, 0]);
    for (let i = 0; i < 3; i++) box(m, copper, [0.095, 0.015, 0.1], [0, -0.02 - i * 0.06, 0], [0.15, 0, 0]);
    g.add(m);
    // Right gauntlet on the grip, left one under the barrel.
    box(g, armour, [0.2, 0.2, 0.24], [0.01, -0.17, 0.2]);
    box(g, armour, [0.25, 0.27, 0.5], [0.04, -0.24, 0.55], [0.18, 0, 0]);
    box(g, dark, [0.27, 0.05, 0.1], [0.04, -0.12, 0.45], [0.18, 0, 0]);
    box(g, armour, [0.2, 0.13, 0.22], [-0.03, -0.16, -0.42]);
    box(g, armour, [0.21, 0.2, 0.6], [-0.16, -0.32, -0.12], [0.5, 0.35, 0]);
    for (let i = 0; i < 4; i++) box(g, dark, [0.05, 0.09, 0.045], [0.07, -0.08, -0.5 + i * 0.055]);
    this.flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), glow(0xbfe4ff, 3));
    this.flash.position.set(0, 0.03, -1.18);
    g.add(this.flash);

    box(this.hand, armour, [0.2, 0.16, 0.22], [0, 0, 0]);
    box(this.hand, armour, [0.22, 0.22, 0.5], [0, -0.08, 0.32], [0.2, 0, 0]);

    const key = new THREE.DirectionalLight(0xffc890, 2);
    key.position.set(-1, 2, 0.5);
    this.flashLight.position.set(0.25, 0, -1.3);
    g.scale.setScalar(0.62);
    this.hand.scale.setScalar(0.7);
    this.scene.add(g, this.hand, this.ambient, key, this.flashLight);
    this.scene.traverse((o) => { o.castShadow = o.receiveShadow = false; });
  }

  shot(): void { this.recoil = 1; }
  thrown(): void { this.throwing = 1; }

  update(w: World, dt: number, indoors: boolean): void {
    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.throwing = Math.max(0, this.throwing - dt * 2.6);
    this.bob += w.speed * dt * 1.25;
    const move = Math.min(1, w.speed / 5);
    const kick = this.recoil * this.recoil;
    const reload = w.reloading > 0 ? Math.sin((1 - w.reloading / 1.5) * Math.PI) : 0;
    this.gun.position.set(
      0.3 + Math.sin(this.bob) * 0.022 * move,
      -0.25 - Math.abs(Math.cos(this.bob)) * 0.025 * move - reload * 0.16 + (w.sprinting ? -0.07 : 0),
      -0.82 + kick * 0.13,
    );
    this.gun.rotation.set(kick * 0.13 + reload * 0.5 - (w.sprinting ? 0.18 : 0), 0.09 + (w.sprinting ? 0.35 : 0), -reload * 0.45);
    this.magazine.position.y = -0.15 - (w.reloading > 0 ? Math.max(0, Math.sin((1 - w.reloading / 1.5) * Math.PI) - 0.4) * 0.9 : 0);
    const t = 1 - this.throwing;
    this.hand.visible = this.throwing > 0;
    this.hand.position.set(-0.34 + t * 0.12, -0.5 + Math.sin(t * Math.PI) * 0.36, -0.6 - Math.sin(t * Math.PI) * 0.35);
    this.hand.rotation.x = 0.9 - t * 1.6;
    this.flash.visible = this.recoil > 0.72;
    this.flash.rotation.z = this.recoil * 40;
    this.flashLight.intensity = this.recoil > 0.6 ? 5 : 0;
    this.coils.forEach((c, i) => {
      const lit = i < Math.ceil((w.magazine / 10) * this.coils.length);
      c.material.color.set(0x3aa8ff).multiplyScalar(lit ? 1.1 + kick * 4 : 0.08);
    });
    const light = indoors ? 0.7 : 2.2;
    this.ambient.intensity += (light - this.ambient.intensity) * Math.min(1, dt * 5);
  }
}
