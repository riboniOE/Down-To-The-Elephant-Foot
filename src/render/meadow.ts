/** What stands near the camera at the sign of the town: tall grass that moves in the wind, and flowers in it. And the storks above. */
import * as THREE from 'three';
import { seeded } from '../random';
import { AIR, type Air } from './air';
import { grassBlades } from './textures';

const material = (air: Air, more: Record<string, THREE.IUniform>, look: string) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { ...air, ...more } as unknown as Record<string, THREE.IUniform>,
  vertexShader: `attribute vec4 at; varying vec2 u; varying vec3 w; varying float own; ${AIR}
    void main() { u = uv; own = fract(at.w * 17.0);
      vec3 p = position * vec3(at.z, at.z * (0.7 + 0.5 * own), at.z); float c = cos(at.w), s = sin(at.w);
      w = (modelMatrix * vec4(at.x + p.x * c - p.z * s, p.y, at.y + p.x * s + p.z * c, 1.0)).xyz;
      float gust = billow(w.xz * 0.09 - vec2(time * 0.45, time * 0.2)) - 0.3;
      w.xz += vec2(0.8, 0.45) * p.y * (gust * 0.5 + 0.06 * sin(time * 3.4 + own * 20.0));
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
  fragmentShader: `varying vec2 u; varying vec3 w; varying float own; uniform sampler2D picture; ${AIR}
    void main() { vec3 d = normalize(w - cameraPosition); float behind = pow(max(dot(d, sun), 0.0), 2.0); vec3 c; ${look}
      gl_FragColor = vec4(through(c, w), 1.0); }`,
});

export function buildMeadow(air: Air, middle: [number, number], reach: number, free: (x: number, z: number) => boolean): THREE.Group {
  const root = new THREE.Group(), rnd = seeded(33);
  const field = (shape: THREE.BufferGeometry, count: number, size: () => number, m: THREE.ShaderMaterial, bunch = 0) => {
    const g = new THREE.InstancedBufferGeometry(), at: number[] = [];
    g.index = shape.index;
    for (const k of ['position', 'uv']) g.setAttribute(k, shape.getAttribute(k));
    for (let i = 0, tries = 0; i < count && tries < count * 5; tries++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * reach, x = middle[0] + Math.cos(a) * r, z = middle[1] + Math.sin(a) * r;
      if (!free(x, z) || (bunch && Math.sin(x * 0.5) + Math.sin(z * 0.43 + x * 0.2) < bunch)) continue;
      at.push(x, z, size() * Math.min(1, (reach - r) / 8 + 0.2), rnd() * 6.283);
      i++;
    }
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
    g.instanceCount = at.length / 4;
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    root.add(mesh);
  };
  const blade = new THREE.PlaneGeometry(1.5, 1).translate(0, 0.46, 0);
  field(blade, 7600, () => 0.36 + rnd() * rnd() * 0.85, material(air, { picture: { value: grassBlades() } }, `
    vec4 t = texture2D(picture, u); if (t.a < 0.45) discard;
    float l = dot(t.rgb, vec3(0.5, 0.5, 0.0)) * 3.4;
    vec3 base = mix(mix(vec3(0.3, 0.23, 0.09), vec3(0.2, 0.17, 0.06), own), mix(vec3(0.065, 0.125, 0.028), vec3(0.15, 0.17, 0.05), own), clamp(fresh * 1.6 - own * 0.6, 0.0, 1.0)) * l;
    c = base * (0.3 + 0.7 * u.y) * (high * 1.1 + low * 0.35 + light * (0.3 + behind * 0.85) * smoothstep(0.1, 0.9, u.y));`));
  // A flower is a stalk with two crossed discs of petals.
  const head = new THREE.PlaneGeometry(0.16, 0.16).rotateX(-0.9).translate(0, 0.8, 0);
  field(head, 620, () => 0.62 + rnd() * 0.4, material(air, {}, `
    vec2 q = u * 2.0 - 1.0; float r = length(q), a = atan(q.y, q.x); if (r > 0.72 + 0.26 * cos(a * 6.0) || fresh < own * 0.8 + 0.12) discard;
    vec3 petal = own < 0.45 ? vec3(0.85, 0.83, 0.74) : own < 0.75 ? vec3(0.9, 0.52, 0.03) : vec3(0.72, 0.045, 0.03);
    c = mix(vec3(0.75, 0.42, 0.02), petal, smoothstep(0.22, 0.32, r)) * (high * 1.3 + low * 0.5 + light * (0.4 + behind * 0.8));`), 0.35);
  return root;
}

/** A white stork in flight: black at the tips of its wings, red at the beak and at the legs. */
export function buildStork(): { root: THREE.Group; flap(k: number): void } {
  const root = new THREE.Group(), feather = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x15120f }), white = new THREE.Color(0xf2ece0), black = new THREE.Color(0x15130f), red = new THREE.Color(0xc23a1c);
  const solid = (g: THREE.BufferGeometry, color: (z: number) => THREE.Color) => {
    const p = g.getAttribute('position'), c: number[] = [];
    for (let i = 0; i < p.count; i++) { const k = color(p.getZ(i)); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return new THREE.Mesh(g, feather);
  };
  // From the beak, through neck and body, to the feet.
  const line: [number, number, number][] = [[-1.05, 0.006, 0.02], [-0.84, 0.026, 0.03], [-0.8, 0.052, 0.035], [-0.72, 0.05, 0.035], [-0.62, 0.03, 0.015], [-0.36, 0.045, -0.01], [-0.18, 0.12, -0.02], [0.05, 0.135, -0.02], [0.28, 0.07, 0], [0.42, 0.035, 0.005], [0.44, 0.02, 0], [0.86, 0.014, -0.01], [0.95, 0.018, -0.02]];
  const p: number[] = [], index: number[] = [], N = 9;
  line.forEach(([z, r, y], i) => { for (let k = 0; k < N; k++) { const a = (k / N) * 6.283; p.push(Math.cos(a) * r, y + Math.sin(a) * r, z); if (i) { const o = i * N, m = (k + 1) % N; index.push(o + k - N, o + m - N, o + m, o + k - N, o + m, o + k); } } });
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  body.setIndex(index);
  body.computeVertexNormals();
  root.add(solid(body, (z) => (z < -0.82 || z > 0.43 ? red : white)));
  // Each wing has an arm and a hand. The long feathers of the hand stand apart like fingers.
  const wing = (outline: [number, number][], dark: (x: number, z: number) => boolean) => {
    const s = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)))).rotateX(Math.PI / 2), at = s.getAttribute('position'), c: number[] = [];
    for (let i = 0; i < at.count; i++) { const k = dark(at.getX(i), at.getZ(i)) ? black : white; c.push(k.r, k.g, k.b); }
    s.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return s;
  };
  const pairs = [-1, 1].map((k) => {
    const arm = new THREE.Group(), hand = new THREE.Group(), flip = (o: [number, number][]) => o.map(([x, z]): [number, number] => [x * k, z]);
    arm.add(new THREE.Mesh(wing(flip([[0, -0.17], [0.3, -0.25], [0.56, -0.24], [0.56, 0.12], [0.3, 0.15], [0, 0.13]]), () => false), feather), new THREE.Mesh(wing(flip([[0.06, 0.12], [0.3, 0.14], [0.56, 0.1], [0.56, 0.27], [0.3, 0.3], [0.08, 0.26]]), () => true), feather));
    hand.add(new THREE.Mesh(wing(flip([[0, -0.24], [0.2, -0.2], [0.22, 0.08], [0, 0.12]]), () => false), feather));
    const tips: [number, number][] = [[0.16, -0.2]];
    for (let i = 0; i < 6; i++) { const a = -0.24 + i * 0.27, r = 0.62 - i * 0.045; tips.push([0.14 + Math.cos(a) * r, -0.14 + Math.sin(a) * r], [0.14 + Math.cos(a + 0.15) * r * 0.6, -0.1 + Math.sin(a + 0.15) * r * 0.6]); }
    tips.push([0, 0.27], [0, 0.1], [0.18, 0.06]);
    hand.add(new THREE.Mesh(wing(flip(tips), () => true), feather));
    arm.position.set(k * 0.07, 0.05, -0.02);
    hand.position.x = k * 0.55;
    arm.add(hand);
    root.add(arm);
    return { arm, hand, k };
  });
  return { root, flap(t) { for (const { arm, hand, k } of pairs) { arm.rotation.z = k * (0.1 + t * 0.55); hand.rotation.z = k * (-0.08 + t * 0.5 - Math.abs(t) * 0.25); } } };
}
