import * as THREE from 'three';
import { DOME, SHELTER, STACK, arch } from '../level/blockFour';
import type { Level } from '../level/city';
import { seeded } from '../random';
import { MAT, box, freeze, glow, rod, v } from './scenery';

/** What the power plant has besides its walls, by day and in the returning night. */
export interface PlantView {
  root: THREE.Group;
  /** `dark` is 0 by day and 1 in the night of the accident. */
  update(time: number, dark: number): void;
}

/** The striped stack in its frame. */
export function stack(): THREE.Group {
  const g = new THREE.Group(), { y0, y1, r } = STACK, BANDS = 9, high = (y1 - y0) / BANDS;
  for (let i = 0; i < BANDS; i++) rod(g, i % 2 ? MAT.white : MAT.red, v(0, y0 + i * high, 0), v(0, y0 + (i + 1) * high, 0), r - i * 0.1, r - (i + 1) * 0.1, 14);
  const wide = (y: number) => 9.5 - ((y - y0) / (y1 - y0)) * 3.6, corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const top = y1 - 16, floors = 6, step = (top - y0) / floors;
  for (const [x, z] of corners) rod(g, MAT.rust, v(x * wide(y0), y0, z * wide(y0)), v(x * wide(top), top, z * wide(top)), 0.34, 0.26, 4);
  for (let f = 0; f <= floors; f++) {
    const y = y0 + f * step, a = wide(y), b = wide(y + step);
    corners.forEach(([x, z], i) => {
      const [p, q] = corners[(i + 1) % 4];
      rod(g, MAT.rust, v(x * a, y, z * a), v(p * a, y, q * a), 0.2, 0.2, 4);
      if (f === floors) return;
      rod(g, MAT.rust, v(x * a, y, z * a), v(p * b, y + step, q * b), 0.13, 0.13, 3);
      rod(g, MAT.rust, v(p * a, y, q * a), v(x * b, y + step, z * b), 0.13, 0.13, 3);
    });
  }
  for (const y of [y0 + 30, y0 + 60, y1 - 4]) rod(g, MAT.dark, v(0, y, 0), v(0, y + 0.8, 0), r + 1.3, r + 1.3, 14);
  return g;
}

/** Reactor four as it stood open that night. It fills the same ground as the shelter, so that nobody walks into thin air. */
function ruin(): { still: THREE.Group; core: THREE.Mesh[] } {
  const g = new THREE.Group(), rnd = seeded(86), { x0, z0, x1, z1 } = SHELTER;
  const wall = (x: number, z: number, wide: number, deep: number, high: number, m: THREE.Material = MAT.concrete) => box(g, m, [wide, high + 4, deep], [x, high / 2 - 2, z]);
  // The outer walls broke off at every height, highest in the west and south.
  for (let z = z0 + 2; z < z1; z += 4) {
    const k = (z - z0) / (z1 - z0), high = 13 + k * 26 + rnd() * 9;
    wall(x0 + 1, z, 2.2, 4.1, high, k > 0.3 ? MAT.white : MAT.concrete);
    if (rnd() < 0.7) box(g, MAT.dark, [0.3, 2, 2.4], [x0 - 0.15, 6 + rnd() * high * 0.5, z]);
  }
  for (let x = x0 + 2; x < x1; x += 4) wall(x, z0 + 1, 4.1, 2.2, 7 + rnd() * 6 + Math.max(0, (x - 30) * 0.8));
  for (let x = x0 + 4; x < x1; x += 7) wall(x, 50, 7, 26, 31 + rnd() * 12, MAT.white);
  // Floors and frames that still hang around the shaft.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, r = 25 + rnd() * 9, x = 10 + Math.cos(a) * r, z = Math.sin(a) * r * 0.9 - 2, high = 24 + rnd() * 22 + (z > 8 ? 9 : z < -20 ? -9 : 0);
    wall(x, z, 1.5, 1.5, high, MAT.rust);
    box(g, MAT.concrete, [9 + rnd() * 8, 0.9, 7 + rnd() * 5], [x, 8 + rnd() * high * 0.8, z], [(rnd() - 0.5) * 0.5, a, (rnd() - 0.5) * 0.6]);
  }
  // What the explosion threw out came down in the north.
  for (let i = 0; i < 190; i++) {
    const x = x0 + 3 + rnd() * (x1 - x0 - 6), z = z0 + 2 + rnd() * 46, y = 6 + ((z - z0) / 48) * 15 + rnd() * 3, s = 1.5 + rnd() * 5;
    box(g, i % 3 ? MAT.concrete : i % 2 ? MAT.rust : MAT.dark, [s * 1.5, s * 0.7, s], [x, y - 2, z], [rnd() * 2, rnd() * 3, rnd() * 2]);
  }
  for (let i = 0; i < 6; i++) box(g, MAT.concrete, [96, 5, 9], [10, 1 + i * 2.6, z0 + 7 + i * 8], [0.32, 0, 0]);
  // The lid of the reactor, on its edge in the shaft.
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 3, 20), MAT.rust);
  lid.position.set(10, 27, 0);
  lid.rotation.set(0.25, 0.4, 1.3);
  g.add(lid);

  const core: THREE.Mesh[] = [];
  const shine = (o: THREE.Mesh) => { core.push(o); return o; };
  const bed = shine(new THREE.Mesh(new THREE.CylinderGeometry(17, 12, 5, 18), glow(0xffa04a, 2.4)));
  bed.position.set(10, 20, 0);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.28, r = 6 + rnd() * 34, s = 0.5 + rnd() * 1.7;
    const lump = shine(new THREE.Mesh(new THREE.BoxGeometry(s, s, s * 1.6), glow(i % 3 ? 0xff5a1c : 0xffc070, 1.8)));
    lump.position.set(10 + Math.cos(a) * r, 21 + rnd() * 9 - r * 0.2, Math.sin(a) * r * 0.9);
    lump.rotation.set(rnd() * 3, rnd() * 3, 0);
  }
  return { still: g, core };
}

/** Lit windows, as thin sheets just outside the wall. */
function windows(): THREE.Group {
  const g = new THREE.Group(), rnd = seeded(23), lit = glow(0xffd48a, 0.95), dim = glow(0xc98a48, 0.6);
  for (let x = -31; x < 330; x += 6) for (const [y, high] of [[12, 5.4], [23, 5.4]]) {
    if (rnd() < 0.16) continue;
    box(g, rnd() < 0.7 ? lit : dim, [4.4, high, 0.08], [x, y, 131.05]);
  }
  for (let x = 60; x < 158; x += 3) for (let y = 26; y < 37; y += 3) if (rnd() < 0.5) box(g, rnd() < 0.5 ? lit : dim, [1.7, 1.5, 0.08], [x + 1.5, y + 0.4, 51.95]);
  for (let i = 0; i < 9; i++) box(g, lit, [2.6, 1.6, 0.08], [86 + i * 4, 55.5, -16.45]);
  return g;
}

/** A soft column or cloud of light, from dark at the edges to bright in the middle. */
export function shaft(color: number, r0: number, r1: number, high: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, high, 24, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, power: { value: 0 }, color: { value: new THREE.Color(color) } },
    vertexShader: `varying vec3 n; varying vec3 e; varying vec2 at; void main() { at = uv;
      vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 n; varying vec3 e; varying vec2 at; uniform float time; uniform float power; uniform vec3 color;
      void main() { float middle = pow(abs(dot(n, e)), 2.0), wave = 0.8 + 0.2 * sin(at.y * 40.0 - time * 5.0 + sin(at.x * 25.0) * 2.0);
      gl_FragColor = vec4(color * middle * wave * power * pow(max(1.0 - at.y, 0.0), 0.8), 1.0); }`,
  }));
  m.position.y = high / 2;
  m.renderOrder = 2;
  return m;
}

/** The steel dome of today: ribbed plates outside, dim frames inside, and one small hole high up in the north. */
function dome(): { root: THREE.Group; skin: THREE.ShaderMaterial; smoke: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> } {
  const root = new THREE.Group(), still = new THREE.Group(), { x0, z0, x1, z1, high } = DOME, zm = (z0 + z1) / 2, half = (z1 - z0) / 2, N = 40;
  const at = (i: number): [number, number] => { const [z, y] = arch(i / N); return [zm + z * half, y * high]; };
  const points: number[] = [], normals: number[] = [];
  const put = (ps: [number, number, number][], n: [number, number, number]) => { for (const p of ps) { points.push(...p); normals.push(...n); } };
  for (let i = 0; i < N; i++) {
    const [za, ya] = at(i), [zb, yb] = at(i + 1), l = Math.hypot(zb - za, yb - ya) || 1, n: [number, number, number] = [0, (zb - za) / l, -(yb - ya) / l];
    put([[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, ya, za], [x1, yb, zb], [x0, yb, zb]], n);
    for (const [x, s] of [[x0, -1], [x1, 1]]) put([[x, -3, za], [x, ya, za], [x, yb, zb], [x, -3, za], [x, yb, zb], [x, -3, zb]], [s, 0, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  // Where the hole is: about 80 metres up on the north side.
  let k = 0;
  while (at(k)[1] < 80) k++;
  const [hz, hy] = at(k), hx = -6;
  const skin = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { hole: { value: new THREE.Vector3(hx, hy, hz) }, air: { value: new THREE.Color(0x57432c) } },
    vertexShader: `varying vec3 p; varying vec3 n; varying vec3 eye; varying float d; void main() { p = position; n = normal; eye = cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz;
      vec4 m = modelViewMatrix * vec4(position, 1.0); d = length(m.xyz); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 p; varying vec3 n; varying vec3 eye; varying float d; uniform vec3 hole; uniform vec3 air;
      float h(vec2 q) { return fract(sin(dot(q, vec2(41.3, 289.1))) * 43758.5); }
      float line(float x, float every, float wide) { float a = abs(fract(x / every + 0.5) - 0.5) * every, w = fwidth(x); return (1.0 - smoothstep(wide, wide + w, a)) * clamp(wide * 3.0 / w, 0.0, 1.0); }
      void main() {
        float r = length((p - hole) * vec3(1.0, 1.0, 0.8)) + (h(floor(p.xy * 1.5)) - 0.5) * 0.8;
        if (abs(n.x) < 0.5 && r < 2.6) discard;
        bool gable = abs(n.x) > 0.5; vec2 q = gable ? p.zy : vec2(p.x, abs(n.y) > 0.7 ? p.z : p.y);
        float plate = h(floor(q / vec2(6.0, 12.0)));
        if (dot(n, eye) < 0.0) {
          // Inside: white frames of tube in front of dark sheets.
          float frame = max(max(line(q.x, 13.5, 0.4), line(q.y, 12.0, 0.35)), line(q.x + q.y * 1.125, 13.5, 0.2));
          vec3 c = mix(vec3(0.035, 0.04, 0.041) * (0.8 + 0.4 * plate), vec3(0.17, 0.18, 0.175), frame * 0.8) * (0.55 + 0.45 * smoothstep(110.0, 0.0, p.y));
          c += vec3(0.25, 0.4, 0.1) * exp(-r * 0.35);
          gl_FragColor = vec4(c, 1.0); return;
        }
        vec3 sun = normalize(vec3(-74.0, 143.0, 179.0));
        float light = 0.42 + 0.75 * max(dot(n, sun), 0.0) + 0.12 * n.y;
        vec3 c = vec3(0.25, 0.25, 0.235) * light * (0.9 + 0.16 * plate);
        c *= 1.0 - 0.3 * line(q.x, 6.0, 0.12) - 0.25 * line(q.y, 12.0, 0.14);
        c *= 1.0 - 0.28 * smoothstep(14.0, 0.0, p.y) * h(floor(q * vec2(0.8, 0.1)));
        // Soot around the hole.
        if (!gable) c = mix(c, vec3(0.03, 0.035, 0.015), 0.85 * smoothstep(9.0, 2.0, r));
        gl_FragColor = vec4(mix(c, air * 0.62, 1.0 - exp(-d * 0.0013)), 1.0);
      }`,
  });
  root.add(new THREE.Mesh(g, skin));
  // The footing, and gates that are shut for good.
  for (const z of [z0, z1]) box(still, MAT.concrete, [x1 - x0 + 3, 4, 3], [(x0 + x1) / 2, 0, z]);
  for (const z of [-100, -80]) { box(still, MAT.steel, [0.5, 9, 9], [x1 + 0.5, 4.5, z]); box(still, MAT.rust, [0.7, 0.5, 9.6], [x1 + 0.5, 9.2, z]); }
  box(still, MAT.steel, [9, 9, 0.5], [-4, 4.5, z0 - 1.3]);
  // Two cranes sleep under the crown, on rails that hang from the frames.
  for (const z of [-38, 48]) box(still, MAT.dark, [x1 - x0 - 6, 1.4, 1.2], [(x0 + x1) / 2, 92, z]);
  for (const x of [-72, 14]) {
    for (const o of [-2.6, 2.6]) box(still, MAT.white, [1.2, 3.4, 96], [x + o, 88.6, 5]);
    for (let z = -40; z <= 50; z += 9) box(still, MAT.white, [6, 0.5, 0.5], [x, 90, z]);
    box(still, MAT.rust, [7, 4.5, 8], [x, 85.4, x < 0 ? -20 : 26]);
    rod(still, MAT.dark, v(x, 83, x < 0 ? -20 : 26), v(x, 68, x < 0 ? -20 : 26), 0.12, 0.12, 4);
  }
  // Lamps along the walkways.
  const lamp = glow(0xdfeee6, 1.5);
  for (let x = x0 + 12; x < x1; x += 22) for (const s of [-1, 1]) for (const i of [4, 8]) { const [z, y] = at(s < 0 ? i : N - i); box(still, lamp, [1.4, 0.25, 0.5], [x, y - 1, z - s * 1.4]); }
  root.add(freeze(still));
  const smoke = shaft(0x86b552, 1.6, 15, 90);
  smoke.position.set(hx, hy + 44, hz - 3);
  smoke.rotation.z = -0.24;
  smoke.material.uniforms.power.value = 0.5;
  smoke.frustumCulled = false;
  root.add(smoke);
  return { root, skin, smoke };
}

export function buildPlant(level: Level, scene: THREE.Scene): PlantView {
  const root = new THREE.Group(), day = new THREE.Group(), night = new THREE.Group(), base = level.ground.at(-60, 0);
  const tower = stack(), still = new THREE.Group();
  tower.position.set(STACK.x, 0, STACK.z);
  // Vents along the roof of the turbine hall, and lamps on its wall.
  for (let x = -20; x < 420; x += 24) {
    box(still, MAT.steel, [9, 2.6, 5], [x, 32.2, 97]);
    rod(still, MAT.rust, v(x + 12, 31, 112), v(x + 12, 34, 112), 0.8, 0.8, 8);
  }
  still.position.y = base;
  root.add(freeze(still));

  // Pipes on high supports run all over the yards.
  const pipes = new THREE.Group(), HIGH = 5.6;
  for (const { line, supports } of level.trestles) {
    for (let i = 1; i < line.length; i++) for (const [side, r] of [[-0.5, 0.36], [0.45, 0.24]]) {
      const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (-(b[1] - a[1]) / l) * side, dz = ((b[0] - a[0]) / l) * side;
      rod(pipes, side < 0 ? MAT.steel : MAT.rust, v(a[0] + dx, level.ground.at(...a) + HIGH + r, a[1] + dz), v(b[0] + dx, level.ground.at(...b) + HIGH + r, b[1] + dz), r, r, 7);
    }
    for (const [x, z] of supports) {
      const y = level.ground.at(x, z);
      box(pipes, MAT.concrete, [0.42, HIGH + 1, 0.42], [x, y + HIGH / 2 - 0.5, z]);
      box(pipes, MAT.rust, [1.8, 0.24, 1.8], [x, y + HIGH - 0.1, z]);
    }
  }
  root.add(freeze(pipes));

  // A few things on top of the shelter: the pipes of its light roof, and a walkway.
  for (let x = -28; x < 56; x += 5) rod(day, MAT.steel, v(x, 54.6, -32), v(x, 63.4, 3), 0.5, 0.5, 6);
  box(day, MAT.rust, [92, 1.6, 1.2], [12, 63.6, 3]);
  for (const [x, z] of [[-31, -32], [-31, 30], [57, -32], [57, 30]]) rod(day, MAT.rust, v(x, 0, z), v(x, 57, z), 0.7, 0.7, 6);
  // The striped stack was taken down in 2013, and a plain one stands beside its place.
  rod(day, MAT.steel, v(74, 58, 20), v(74, 118, 20), 2.6, 2.2, 12);
  const roof = new THREE.Group().add(freeze(day)), today = dome();
  roof.add(today.root);
  roof.position.y = base;

  const { still: walls, core } = ruin();
  const broken = freeze(walls);
  // The shadows of that night are still those of the shelter, because shadows are what the player hides in.
  for (const m of broken.children) m.castShadow = m.receiveShadow = false;
  const hot = new THREE.Group();
  hot.add(...core);
  const beam = shaft(0x9fd8ff, 11, 20, 420), halo = shaft(0xff8a3c, 24, 40, 60);
  for (const s of [beam, halo]) { s.position.x = 10; s.position.y += 20; }
  const striped = freeze(new THREE.Group().add(tower));
  night.add(striped, broken, freeze(hot), windows().children.length ? freeze(windows()) : new THREE.Group(), beam, halo);
  night.position.y = base;
  root.add(roof, night);
  scene.add(root);

  return {
    root,
    update(time, dark) {
      const open = dark > 0.5;
      night.visible = dark > 0.02;
      broken.visible = striped.visible = open;
      today.smoke.material.uniforms.time.value = time % 1000;
      hot.visible = open;
      roof.visible = !open;
      beam.material.uniforms.power.value = dark * 0.85;
      halo.material.uniforms.power.value = dark * (0.8 + 0.1 * Math.sin(time * 5));
      for (const s of [beam, halo]) s.material.uniforms.time.value = time % 1000;
    },
  };
}
