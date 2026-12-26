import * as THREE from 'three';
import type { Radio } from '../radio';
import { RADIO, type Station } from '../sim/stations';
import type { World } from '../sim/world';
import type { Bend } from './anomalies';
import { loose, type Part } from './models';

/** Grains on the ground, in so many rings, and motes that hang around the set. */
const RINGS = 9, GRAINS = 1100, MOTES = 150;
const TURN = Math.PI * 2;
const pick = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

function halo(): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = el.height = 64;
  const c = el.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(el);
}

/** An army set that hangs in the air with nothing to hold it. The dust below lies in rings, as on a drum, and hops to what is being said; a ring of motes around the set draws the sound itself. */
class StationView {
  readonly root = new THREE.Group();
  private readonly set = new THREE.Group();
  private readonly grains: THREE.InstancedMesh;
  private readonly motes: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly shine: THREE.Sprite;
  private readonly dummy = new THREE.Object3D();
  private readonly ground: number[];
  /** 1 while it broadcasts, 0 when a bolt has silenced it. */
  private awake = 1;
  private loud = 0;

  constructor(readonly station: Station, parts: Part[], floor: (x: number, z: number) => number) {
    const { x, y, z } = station;
    this.root.position.set(x, y, z);
    for (const { geometry, material } of parts) { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = true; m.position.y = -0.2; this.set.add(m); }
    this.set.scale.setScalar(1.75);
    this.grains = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshLambertMaterial({ color: 0xb3a583 }), GRAINS);
    this.motes = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb347).multiplyScalar(1.7) }), MOTES);
    this.grains.frustumCulled = this.motes.frustumCulled = false;
    this.shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: 0xff9a3a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    this.root.add(this.set, this.grains, this.motes, this.shine);
    this.ground = Array.from({ length: GRAINS }, (_, i) => { const [gx, gz] = this.place(i); return floor(x + gx, z + gz) - y; });
  }

  /** Dust gathers where the ground stands still, so it lies in rings. */
  private place(i: number): [x: number, z: number] {
    const ring = i % RINGS, r = 0.55 + ring * 0.42 + (pick(i, 1) + pick(i, 2) - 1) * 0.1, a = pick(i, 3) * TURN;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }

  update(dt: number, time: number, radio: Radio | null, calm: boolean): void {
    const on = this.station.quiet > 0 ? 0 : 1, { dummy } = this;
    this.awake += (on - this.awake) * Math.min(1, dt * (on ? 1.6 : 7));
    // Far away nothing is heard yet, and it only breathes.
    const level = radio ? radio.level : 0.12 + 0.08 * Math.sin(time * 1.7);
    this.loud += (level - this.loud) * Math.min(1, dt * (level > this.loud ? 26 : 9));
    const { awake, loud } = this, high = RADIO.height * awake;
    this.set.position.set(0, high + Math.sin(time * 0.8) * 0.05 * awake - 0.02 + (1 - awake) * 0.35, 0);
    this.set.rotation.set(Math.sin(time * 0.53) * 0.12 * awake, time * 0.16, Math.sin(time * 0.71 + 1) * 0.1 * awake + (1 - awake) * 0.35, 'YXZ');
    for (let i = 0; i < GRAINS; i++) {
      const [x, z] = this.place(i), wave = Math.abs(Math.sin(time * (calm ? 9 : 21) + (i % RINGS) * 1.9 + pick(i, 4) * 0.9)), out = 1 - (i % RINGS) / (RINGS + 3);
      dummy.position.set(x, this.ground[i] + 0.025 + awake * loud * wave * out * (0.12 + pick(i, 5) ** 3 * 0.8), z);
      dummy.rotation.set(i + time * loud * 5, i * 2, 0);
      dummy.scale.setScalar(0.012 + pick(i, 6) * 0.016);
      dummy.updateMatrix();
      this.grains.setMatrixAt(i, dummy.matrix);
    }
    const samples = radio?.wave;
    for (let i = 0; i < MOTES; i++) {
      const a = (i / MOTES) * TURN, r = 1.02 + 0.05 * Math.sin(time * 0.9 + i);
      // The two ends of the piece of sound meet without a step.
      const v = samples ? samples[i] * Math.sin((i / MOTES) * Math.PI) * 1.5 : 0;
      dummy.position.set(Math.cos(a) * r, 0.05 + awake * (RADIO.height - 0.05 + Math.max(-0.6, Math.min(0.6, v)) + Math.sin(a * 3 + time) * 0.03), Math.sin(a) * r);
      dummy.rotation.set(0, a, 0);
      dummy.scale.setScalar((0.005 + pick(i, 8) * 0.007) * (0.4 + 0.6 * awake));
      dummy.updateMatrix();
      this.motes.setMatrixAt(i, dummy.matrix);
    }
    this.grains.instanceMatrix.needsUpdate = this.motes.instanceMatrix.needsUpdate = true;
    this.shine.position.set(0, high + 0.1, 0);
    this.shine.scale.setScalar(2.1 + loud * 1.3);
    this.shine.material.opacity = awake * (0.1 + loud * 0.3);
  }
}

/** All stations of a level. */
export class StationField {
  private readonly views: StationView[];

  constructor(scene: THREE.Scene, w: World) {
    const parts = w.stations.length ? loose('radio') : [];
    this.views = w.stations.map((s) => new StationView(s, parts, (x, z) => w.terrain.floorAt(x, z, s.y)));
    for (const v of this.views) scene.add(v.root);
  }

  /** `bends` is where the air can be bent, if there is still room. */
  update(w: World, dt: number, time: number, radio: Radio, seen: number, bends: Bend[], most: number, calm: boolean): void {
    for (const v of this.views) {
      const { station: s } = v, d = w.distance(s);
      v.root.visible = d < seen;
      if (d >= seen) continue;
      const mine = radio.heard?.id === s.id;
      v.update(dt, time, mine ? radio : null, calm);
      if (d < 40 && !s.quiet && bends.length < most) bends.push({ at: new THREE.Vector3(s.x, s.y + RADIO.height, s.z), lens: { height: RADIO.height, radius: 1.5, swirl: 0, pinch: 0, shimmer: 0.12 + (mine ? radio.level : 0) * 0.35 }, strength: Math.min(1, (40 - d) / 12) });
    }
  }
}
