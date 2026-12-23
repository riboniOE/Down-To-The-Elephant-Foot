import * as THREE from 'three';
import { CELL, type Entity, type Level } from '../level/format';
import { WHEEL_OFFSET, type PickupKind } from '../sim/world';
import { grimeTexture, seeded, signTexture } from './textures';

const paint = (rgb: [number, number, number], seed: number) =>
  new THREE.MeshLambertMaterial({ map: grimeTexture(rgb, seed) });
export const glow = (color: number, strength = 1) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength) });

const MAT = {
  rust: paint([112, 66, 42], 1),
  steel: paint([92, 96, 98], 2),
  dark: paint([34, 34, 36], 3),
  bark: paint([58, 48, 40], 4),
  yellow: paint([186, 142, 38], 5),
  blue: paint([72, 98, 116], 6),
  olive: paint([84, 88, 56], 7),
  white: paint([176, 172, 158], 8),
  red: paint([140, 42, 34], 9),
  concrete: paint([108, 106, 98], 10),
};

export function box(
  parent: THREE.Object3D, material: THREE.Material, size: [number, number, number],
  at: [number, number, number], turn: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  m.position.set(...at);
  m.rotation.set(...turn);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

function rod(parent: THREE.Object3D, material: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, sides = 6): THREE.Mesh {
  const d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), sides), material);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true;
  parent.add(m);
  return m;
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function tree(rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number): void => {
    const to = from.clone().addScaledVector(dir, len);
    rod(g, MAT.bark, from, to, r, r * 0.65, 5);
    if (depth === 0) return;
    for (let i = 0; i < 3; i++) {
      const d = dir.clone().add(v((rnd() - 0.5) * 1.7, rnd() * 0.5, (rnd() - 0.5) * 1.7)).normalize();
      grow(to, d, len * (0.55 + rnd() * 0.2), r * 0.6, depth - 1);
    }
  };
  grow(v(0, -0.2, 0), v((rnd() - 0.5) * 0.2, 1, (rnd() - 0.5) * 0.2).normalize(), 3.1, 0.27, 3);
  return g;
}

function car(rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  const body = rnd() < 0.5 ? MAT.blue : MAT.rust;
  box(g, body, [1.7, 0.6, 4], [0, 0.62, 0]);
  box(g, body, [1.5, 0.12, 1.7], [0, 1.42, 0.15]);
  box(g, MAT.dark, [1.42, 0.5, 1.75], [0, 1.15, 0.15]);
  for (const x of [-0.7, 0.7]) for (const z of [-0.65, 0.95]) box(g, body, [0.09, 0.5, 0.09], [x, 1.15, z]);
  box(g, MAT.steel, [1.75, 0.14, 0.12], [0, 0.45, -2.02]);
  box(g, MAT.steel, [1.75, 0.14, 0.12], [0, 0.45, 2.02]);
  for (const x of [-0.6, 0.6]) box(g, MAT.white, [0.28, 0.2, 0.05], [x, 0.72, -2.01]);
  for (const x of [-0.8, 0.8]) for (const z of [-1.25, 1.25]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 9), MAT.dark);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.3, z);
    g.add(w);
  }
  g.rotation.set(0, 0.5 + rnd() * 2.2, 0.03);
  return g;
}

/** The unused wheel of the Pripyat amusement park, seen from all over the level. */
function ferrisWheel(): THREE.Group {
  const g = new THREE.Group();
  const R = 10, hub = 12.5;
  for (const z of [-0.8, 0.8]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.13, 5, 40), MAT.steel);
    ring.position.set(0, hub, z);
    ring.castShadow = true;
    g.add(ring);
    for (const side of [-1, 1]) rod(g, MAT.steel, v(side * 5, 0, z * 2.6), v(0, hub, z * 1.3), 0.2);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = Math.cos(a) * R, y = hub + Math.sin(a) * R;
    for (const z of [-0.8, 0.8]) rod(g, MAT.steel, v(0, hub, z), v(x, y, z), 0.05, 0.05, 4);
    rod(g, MAT.steel, v(x, y, -0.8), v(x, y, 0.8), 0.06, 0.06, 4);
    box(g, MAT.yellow, [1.5, 0.75, 1.1], [x, y - 1.5, 0]);
    box(g, MAT.yellow, [1.7, 0.1, 1.3], [x, y - 0.2, 0]);
    for (const s of [-0.65, 0.65]) rod(g, MAT.steel, v(x + s, y - 1.2, 0), v(x + s, y - 0.2, 0), 0.04, 0.04, 4);
  }
  return g;
}

/** Reactor four on the horizon: where the story leads. */
function powerPlant(): THREE.Group {
  const g = new THREE.Group();
  const far = (hex: number) => new THREE.MeshBasicMaterial({ color: hex, fog: false });
  const body = far(0x4a4034), shade = far(0x3a322a), pale = far(0x77664e), red = far(0x6b2f22);
  const b = (m: THREE.Material, s: [number, number, number], p: [number, number, number]) => {
    const mesh = box(g, m, s, p);
    mesh.castShadow = mesh.receiveShadow = false;
  };
  b(body, [150, 26, 30], [-60, 13, 0]);
  b(shade, [60, 44, 34], [0, 22, 0]);
  b(body, [42, 58, 30], [4, 29, -2]);
  b(shade, [16, 50, 36], [34, 22, 0]);
  for (let i = 0; i < 5; i++) b(shade, [4, 46 - i * 4, 6], [-26 + i * 11, 20, 18]);
  // The striped ventilation stack in its frame.
  for (let i = 0; i < 10; i++) b(i % 2 ? pale : red, [7, 8, 7], [-16, 62 + i * 8, 0]);
  for (const x of [-22, -10]) b(shade, [1.2, 62, 1.2], [x, 88, 0]);
  for (let i = 0; i < 5; i++) b(shade, [14, 1, 9], [-16, 62 + i * 14, 0]);
  return g;
}

const SKY_VERTEX = `varying vec3 dir; void main() {
  dir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`;
const SKY_FRAGMENT = `varying vec3 dir; uniform float time; uniform float flash;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(dir);
  float h = max(d.y, 0.0);
  vec3 c = mix(vec3(0.36, 0.23, 0.10), vec3(0.075, 0.09, 0.085), smoothstep(0.0, 0.55, h));
  float glow = max(dot(d, normalize(vec3(0.1, 0.16, -1.0))), 0.0);
  c += vec3(0.42, 0.20, 0.05) * pow(glow, 7.0);
  vec2 p = d.xz / (h + 0.16) * 1.3 + time * 0.008;
  float cloud = noise(p) * 0.55 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1) * 0.15;
  c = mix(c, c * 0.4 + vec3(0.02, 0.025, 0.02), smoothstep(0.42, 0.75, cloud) * smoothstep(0.02, 0.2, h));
  // A pale column stands over the reactor.
  float beam = exp(-pow((d.x / max(-d.z, 0.05) + 0.045) * 26.0, 2.0)) * step(d.z, 0.0) * (1.0 - h);
  c += vec3(0.10, 0.22, 0.08) * beam * (0.7 + 0.3 * noise(vec2(d.y * 14.0 - time * 0.6, 0.0))) * (1.0 + flash * 3.0);
  gl_FragColor = vec4(c, 1.0); }`;

export interface Scenery {
  update(time: number, camera: THREE.Vector3): void;
  /** Lights the reactor's column for a moment. */
  flash(): void;
}

export function buildScenery(level: Level, scene: THREE.Scene): Scenery {
  const rnd = seeded(12);
  const flickers: THREE.PointLight[] = [];
  const flames: THREE.Mesh[] = [];
  let noteIndex = 0;

  const place = (o: THREE.Object3D, e: Entity) => {
    const cell = level.cells[e.row * level.cols + e.col];
    o.position.set(e.x, cell.floor, e.z);
    scene.add(o);
  };
  const lamp = (x: number, y: number, z: number, color: number, power: number, range: number) => {
    const l = new THREE.PointLight(color, power, range);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };

  for (const e of level.entities) {
    if (e.kind === 'tree') { const t = tree(rnd); t.rotation.y = rnd() * 6; place(t, e); }
    if (e.kind === 'car') place(car(rnd), e);
    if (e.kind === 'lamp') {
      const g = new THREE.Group();
      rod(g, MAT.concrete, v(0, 0, 0), v(0, 7, 0), 0.16, 0.1);
      rod(g, MAT.steel, v(0, 6.9, 0), v(1.7, 7.3, 0), 0.06);
      box(g, MAT.steel, [0.7, 0.16, 0.3], [1.9, 7.3, 0]);
      g.rotation.y = rnd() * 6;
      place(g, e);
    }
    if (e.kind === 'barrel') {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10, 1, true), MAT.rust);
      (b.material as THREE.Material).side = THREE.DoubleSide;
      b.position.y = 0.55;
      b.castShadow = true;
      g.add(b);
      for (let i = 0; i < 5; i++) {
        const f = new THREE.Mesh(new THREE.TetrahedronGeometry(0.26), glow(i % 2 ? 0xff7a1c : 0xffc04a, 1.8));
        f.position.set((rnd() - 0.5) * 0.4, 1.1, (rnd() - 0.5) * 0.4);
        g.add(f); flames.push(f);
      }
      place(g, e);
      flickers.push(lamp(e.x, 2, e.z, 0xff8a3a, 45, 22));
    }
    if (e.kind === 'note') {
      const g = new THREE.Group();
      if (noteIndex++ === 0) box(g, MAT.bark, [1.1, 0.75, 0.7], [0, 0.37, 0]);
      else rod(g, MAT.steel, v(0, 0, 0), v(0, 1.1, 0), 0.06);
      const y = noteIndex === 1 ? 0.8 : 1.15;
      const paper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.55), glow(0xe8dcb0, 0.8));
      paper.position.y = y; paper.rotation.set(0.35, 0.5, 0);
      g.add(paper);
      place(g, e);
    }
    if (e.kind === 'artefact') {
      const wheel = ferrisWheel();
      wheel.position.set(e.x, 0, e.z - WHEEL_OFFSET);
      scene.add(wheel);
    }
    if (e.kind === 'door') {
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(6, 1.1),
        new THREE.MeshLambertMaterial({ map: signTexture(['НАСОСНА СТАНЦІЯ №2'], '#d8cfae', '#3c2622', 256, 48) }),
      );
      sign.position.set(e.x, 4.45, e.z + CELL / 2 + 0.05);
      scene.add(sign);
    }
  }
  // Fixed lamps inside the buildings, and the sick light above the sludge and the stairs.
  flickers.push(lamp(5 * CELL, 2.6, 16.5 * CELL, 0xffb870, 16, 14));
  lamp(21.5 * CELL, 3.4, 2.8 * CELL, 0xff5a3a, 18, 13);
  lamp(14 * CELL, 0.2, 2.5 * CELL, 0x9dff5a, 22, 14);
  lamp(16.5 * CELL, 1.6, 23 * CELL, 0x9dff3a, 40, 22);

  const board = (lines: string[], ink: string, paper: string | null, w: number, h: number, x: number, y: number, z: number, ry: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshLambertMaterial({ map: signTexture(lines, ink, paper, 256, Math.round((256 * h) / w)), transparent: !paper }),
    );
    m.position.set(x, y, z);
    m.rotation.y = ry;
    scene.add(m);
  };
  board(['ПРИПЯТЬ', '1970'], '#e9e2c8', '#2f4a52', 5, 1.9, 23 * CELL - 0.06, 2.7, 26.5 * CELL, -Math.PI / 2);
  board(['КИДАЙ БОЛТ', 'THROW A BOLT'], '#e8e0c0', null, 2.7, 1.3, 23 * CELL - 0.05, 1.6, 14.4 * CELL, -Math.PI / 2);

  const plant = powerPlant();
  plant.position.set(14 * CELL, -4, -290);
  scene.add(plant);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: THREE.BackSide,
      depthWrite: false, uniforms: { time: { value: 0 }, flash: { value: 0 } },
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  // Ash that always hangs around the viewer.
  const COUNT = 420, SPAN = 26;
  const ash = new Float32Array(COUNT * 3).map(() => rnd() * SPAN);
  const ashGeometry = new THREE.BufferGeometry();
  const ashAttribute = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3);
  ashGeometry.setAttribute('position', ashAttribute);
  const points = new THREE.Points(ashGeometry, new THREE.PointsMaterial({ color: 0xb8ac90, size: 0.05, transparent: true, opacity: 0.7 }));
  points.frustumCulled = false;
  scene.add(points);

  const bases = flickers.map((l) => l.intensity);
  const uniforms = (sky.material as THREE.ShaderMaterial).uniforms;
  let last = 0;
  return {
    flash() { uniforms.flash.value = 1; },
    update(time, camera) {
      uniforms.time.value = time;
      uniforms.flash.value = Math.max(0, uniforms.flash.value - (time - last) * 0.5);
      last = time;
      flickers.forEach((l, i) => { l.intensity = bases[i] * (0.8 + 0.2 * Math.sin(time * 11 + i) * Math.sin(time * 7.3)); });
      flames.forEach((f, i) => {
        const p = (time * 1.3 + i * 0.21) % 1;
        f.position.y = 1 + p * 0.9;
        f.scale.setScalar(1.1 - p);
        f.rotation.set(time * 3 + i, time * 2, 0);
      });
      const wrap = (n: number) => ((n % SPAN) + SPAN) % SPAN - SPAN / 2;
      for (let i = 0; i < COUNT; i++) {
        ashAttribute.setXYZ(
          i,
          camera.x + wrap(ash[i * 3] + time * 0.5 + Math.sin(time * 0.6 + i) * 0.5 - camera.x),
          camera.y + wrap(ash[i * 3 + 1] - time * 0.35 - camera.y) * 0.5,
          camera.z + wrap(ash[i * 3 + 2] + Math.cos(time * 0.5 + i) * 0.5 - camera.z),
        );
      }
      ashAttribute.needsUpdate = true;
    },
  };
}

export function buildDoor(): THREE.Group {
  const g = new THREE.Group();
  box(g, MAT.steel, [CELL, 4, 0.35], [0, 2, 0]);
  for (const y of [0.6, 2, 3.4]) box(g, MAT.rust, [CELL, 0.25, 0.5], [0, y, 0]);
  for (let i = 0; i < 5; i++) box(g, MAT.yellow, [0.3, 0.7, 0.4], [-1.2 + i * 0.6, 1.3, 0.02], [0, 0, 0.5]);
  return g;
}

export function buildPickup(kind: PickupKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'medkit') {
    box(g, MAT.white, [0.6, 0.35, 0.42], [0, 0, 0]);
    box(g, glow(0xe03a2a, 1.2), [0.3, 0.37, 0.1], [0, 0, 0]);
    box(g, glow(0xe03a2a, 1.2), [0.1, 0.37, 0.3], [0, 0, 0]);
  } else if (kind === 'ammo') {
    box(g, MAT.olive, [0.62, 0.34, 0.36], [0, 0, 0]);
    for (let i = 0; i < 4; i++) box(g, glow(0xffb84a, 0.9), [0.06, 0.2, 0.06], [-0.2 + i * 0.13, 0.25, 0]);
  } else if (kind === 'iodine') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 8), glow(0x7a4bd0, 1.1));
    g.add(b);
    box(g, MAT.white, [0.26, 0.12, 0.26], [0, 0.27, 0]);
  } else {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 8), MAT.steel);
    g.add(b);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.22, 8), glow(0x4ad8ff, 1.4));
    g.add(core);
  }
  return g;
}

/** A dark stone wrapped in slow rings of light. */
export function buildArtefact(): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), glow(0xff8a20, 1.1)));
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4 + i * 0.1, 0.018, 4, 24), glow(0xffc060, 0.8));
    ring.rotation.set(i * 1.1, i * 0.7, 0);
    g.add(ring);
  }
  return g;
}
