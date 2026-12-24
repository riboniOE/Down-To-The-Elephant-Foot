/** The land around the plant as the last pictures show it: the dome, the blocks, the channel, the forest, Pripyat and the Duga. */
import * as THREE from 'three';
import { SHELL, roofAt } from '../level/dome';
import { seeded } from '../random';
import { MAT, box, freeze, rod, v } from './scenery';

/** A strip of the roof from west to east at both ends of `cut`, in rows from north to south. `skip` leaves places open. */
export function shell(xs: number[], zs: number[], inner: boolean, shade: (x: number, y: number, z: number) => [number, number, number], skip: (x: number, z: number) => boolean = () => false): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], uv: number[] = [];
  const put = (q: [number, number, number][]) => { for (const i of inner ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { p.push(...q[i]); c.push(...shade(...q[i])); uv.push(q[i][0] / 5, q[i][2] / 4.5); } };
  for (let i = 1; i < xs.length; i++) for (let k = 1; k < zs.length; k++) {
    const [x0, x1, z0, z1] = [xs[i - 1], xs[i], zs[k - 1], zs[k]];
    if (skip((x0 + x1) / 2, (z0 + z1) / 2)) continue;
    put([[x0, roofAt(z0), z0], [x1, roofAt(z0), z0], [x1, roofAt(z1), z1], [x0, roofAt(z1), z1]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
export const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** The two flat ends of the dome. */
export function gables(inner: boolean, shade: (x: number, y: number, z: number) => [number, number, number]): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], uv: number[] = [], zs = steps(-SHELL.half, SHELL.half, 36);
  for (const x of [-SHELL.long, SHELL.long]) for (let k = 1; k < zs.length; k++) for (let j = 0; j < 6; j++) {
    const at = (z: number, t: number): [number, number, number] => [x, roofAt(z) * t, z], q = [at(zs[k - 1], j / 6), at(zs[k], j / 6), at(zs[k], (j + 1) / 6), at(zs[k - 1], (j + 1) / 6)];
    // Counted this way round, the east end faces east.
    for (const i of (x > 0) === inner ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { p.push(...q[i]); c.push(...shade(...q[i])); uv.push(q[i][2] / 5, q[i][1] / 5); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export interface Outside {
  root: THREE.Group;
  /** The dome alone, so that it can swell and burst. */
  dome: THREE.Group;
  skin: THREE.MeshLambertMaterial;
  sky: THREE.ShaderMaterial;
  /** 0 is the red forest, 1 a green one. */
  green(k: number): void;
}

const WHEEL = new THREE.Vector3(-470, 0, -560);

export function buildOutside(): Outside {
  const root = new THREE.Group(), rnd = seeded(1986), lambert = (color: number) => new THREE.MeshLambertMaterial({ color });
  // The ground: fields, darker woods and ash, all in one coarse sheet.
  const land = new THREE.PlaneGeometry(3600, 3600, 60, 60).rotateX(-Math.PI / 2), lp = land.getAttribute('position'), lc = new Float32Array(lp.count * 3);
  for (let i = 0; i < lp.count; i++) {
    const n = 0.75 + rnd() * 0.35, near = Math.hypot(lp.getX(i), lp.getZ(i)) < 420;
    lc.set(near ? [0.3 * n, 0.28 * n, 0.23 * n] : [0.25 * n, 0.27 * n, 0.16 * n], i * 3);
  }
  land.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  const ground = new THREE.Mesh(land, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.position.y = -0.4;
  root.add(ground);

  const still = new THREE.Group(), pale = lambert(0xa39c8c), dull = lambert(0x7d776a), dark = lambert(0x4a4740), roof = lambert(0x5c5850), stripe = lambert(0x9c4636), white = lambert(0xcfcabd);
  const b = (m: THREE.Material, s: [number, number, number], p: [number, number, number]) => box(still, m, s, p);
  // The turbine hall, 600 metres of it, and the blocks behind.
  b(pale, [640, 30, 58], [230, 15, 135]);
  b(roof, [640, 2, 54], [230, 31, 135]);
  for (let i = 0; i < 40; i++) b(dark, [9, 9, 0.6], [-82 + i * 16, 17, 164.2]);
  for (const x of [165, 330, 450]) { b(dull, [84, 58, 66], [x, 29, 72]); b(pale, [38, 74, 40], [x, 37, 62]); b(roof, [40, 2, 42], [x, 75, 62]); }
  for (let i = 0; i < 6; i++) b(i % 2 ? stripe : white, [8, 15, 8], [260, 82 + i * 15, 50]);
  // Reactor five, which was never finished, with its cranes.
  b(dull, [90, 44, 70], [780, 22, 430]); b(dark, [52, 74, 46], [760, 37, 420]);
  for (const x of [715, 850]) { rod(still, MAT.rust, v(x, 0, 400), v(x, 108, 400), 1.6, 1.3, 4); rod(still, MAT.rust, v(x - 22, 104, 400), v(x + 52, 104, 400), 1.2, 1.2, 4); }
  // Pripyat.
  const windows = lambert(0x3a3c3c);
  for (let i = 0; i < 78; i++) {
    const x = -760 + rnd() * 560, z = -900 + rnd() * 420;
    if (Math.hypot(x - WHEEL.x, z - WHEEL.z) < 60 || (x > -330 && z > -640)) continue;
    const high = [15, 27, 27, 48][Math.floor(rnd() * 4)], turned = rnd() < 0.5, s: [number, number, number] = turned ? [14, high, 62] : [62, high, 14];
    b(rnd() < 0.5 ? white : pale, s, [x, high / 2, z]);
    for (let y = 4; y < high - 1; y += 5.5) b(windows, turned ? [14.3, 1.7, 58] : [58, 1.7, 14.3], [x, y, z]);
  }
  const wheel = new THREE.Group();
  for (const z of [-1.5, 1.5]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(24, 0.5, 5, 40), MAT.rust);
    ring.position.set(0, 29, z);
    wheel.add(ring);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI; rod(wheel, MAT.steel, v(-Math.cos(a) * 24, 29 - Math.sin(a) * 24, z), v(Math.cos(a) * 24, 29 + Math.sin(a) * 24, z), 0.18, 0.18, 3); }
    for (const k of [-1, 1]) rod(wheel, MAT.rust, v(k * 12, 0, z * 3), v(0, 29, z), 0.9, 0.7, 4);
  }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; box(wheel, MAT.bright, [3, 3.4, 3], [Math.cos(a) * 24, 27 + Math.sin(a) * 24, 0]); }
  wheel.position.copy(WHEEL);
  wheel.rotation.y = 0.5;
  still.add(wheel);
  // The Duga: a wall of steel on the horizon.
  for (let i = 0; i < 26; i++) {
    const x = -1300 + i * 26, high = i < 9 ? 92 : 146;
    rod(still, MAT.steel, v(x, 0, 900), v(x, high, 900), 1.5, 1.2, 4);
    for (let y = 18; y < high; y += 21) rod(still, MAT.steel, v(x, y, 900), v(x + 26, y, 900), 0.7, 0.7, 3);
    rod(still, MAT.steel, v(x, high * 0.2, 900), v(x + 26, high * 0.8, 900), 0.4, 0.4, 3);
  }
  root.add(freeze(still));

  const water = new THREE.Mesh(new THREE.PlaneGeometry(1500, 74).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5f8088, emissive: 0x25363c }));
  water.position.set(350, 0.3, 330);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(520, 40).rotateX(-Math.PI / 2), water.material);
  pond.position.set(1250, 0.2, 520);
  root.add(water, pond);

  // The forest: cones on sticks, too far away for more.
  const COUNT = 3600, cone = new THREE.ConeGeometry(4.4, 15, 5).translate(0, 10.5, 0), leaves = new THREE.MeshLambertMaterial({ color: 0xffffff }), trees = new THREE.InstancedMesh(cone, leaves, COUNT), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), at = new THREE.Vector3();
  let n = 0;
  while (n < COUNT) {
    const a = rnd() * Math.PI * 2, r = 230 + Math.sqrt(rnd()) * 1250 + Math.sin(a * 7) * 20, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if ((z > 90 && z < 380 && x > -330) || (x > -780 && x < -180 && z > -920 && z < -460) || (x > 660 && z > 330 && z < 1000) || (x < -170 && x > -460 && z > -470 && z < 330 && rnd() < 0.93)) continue;
    // Woods and clearings.
    if (Math.sin(x * 0.012) + Math.sin(z * 0.015 + x * 0.004) < -0.2 && rnd() < 0.85) continue;
    const k = 0.9 + rnd() * 0.9;
    trees.setMatrixAt(n, m.compose(at.set(x, 0, z), q.setFromAxisAngle(at.clone().set(0, 1, 0), rnd() * 6), s.set(k, k * (0.8 + rnd() * 0.5), k)));
    trees.setColorAt(n++, new THREE.Color(1, 1, 1));
  }
  root.add(trees);
  const tints = Array.from({ length: COUNT }, () => rnd()), red = new THREE.Color(0x8a4a2a), fresh = new THREE.Color(0x4a7a38);
  const green = (k: number) => { const c = new THREE.Color(); tints.forEach((t, i) => trees.setColorAt(i, c.copy(red).lerp(fresh, Math.max(0, Math.min(1, k * 1.7 - t * 0.7))).multiplyScalar(0.7 + ((t * 7) % 1) * 0.5))); trees.instanceColor!.needsUpdate = true; };
  green(0);

  const dome = new THREE.Group(), seam = (x: number, z: number) => (Math.abs((x + 200) % 18) < 0.1 || Math.abs((z + 200) % 15) < 0.1 ? 0.8 : 1);
  const skin = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xc4c9c8 });
  dome.add(new THREE.Mesh(shell(steps(-81, 81, 18), steps(-128, 128, 54), false, (x, _, z) => { const k = seam(x, z) * (0.92 + 0.08 * Math.sin(x * 3 + z)); return [k, k, k]; }), skin));
  dome.add(new THREE.Mesh(gables(false, (_, y) => [0.62 + y / 500, 0.64 + y / 500, 0.64 + y / 500]), skin));
  root.add(dome);

  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { low: { value: new THREE.Color(1.1, 0.62, 0.34) }, high: { value: new THREE.Color(0.2, 0.32, 0.5) }, sun: { value: new THREE.Vector3(0.75, 0.13, -0.65).normalize() }, shine: { value: 1 } },
    vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 low; uniform vec3 high; uniform vec3 sun; uniform float shine;
      void main() { vec3 n = normalize(d); float k = pow(1.0 - max(0.0, n.y), 4.0), s = max(0.0, dot(n, sun));
      float cloud = smoothstep(0.35, 1.0, sin(n.x * 9.0 + n.y * 30.0) * 0.5 + sin(n.z * 13.0 - n.y * 47.0) * 0.5) * smoothstep(0.02, 0.2, n.y) * (1.0 - n.y);
      vec3 c = mix(high, low, k) + low * cloud * 0.16 + vec3(1.4, 0.9, 0.5) * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.35) * shine;
      gl_FragColor = vec4(c, 1.0); }`,
  });
  const vault = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), sky);
  vault.frustumCulled = false;
  vault.renderOrder = -5;
  root.add(vault);
  return { root, dome, skin, sky, green };
}
