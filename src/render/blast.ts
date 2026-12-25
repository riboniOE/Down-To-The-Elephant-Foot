/** The end of the world: the dome bursts, and what comes out of it. The cloud is made of rolling lumps, each with its own fire inside. */
import * as THREE from 'three';
import { seeded } from '../random';
import { AIR, type Air } from './air';
import { NOISE, Sculpt, type P3 } from './sculpt';
import type { RGB } from './textures';

const smooth = (t: number, a: number, b: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
interface Lump { kind: 'cap' | 'stem' | 'surge' | 'heart' | 'hall'; a: number; b: number; size: number; own: number }

export class Blast {
  readonly root = new THREE.Group();
  private readonly lumps: Lump[] = [];
  private readonly cloud: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly front: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly plates: THREE.InstancedMesh; private readonly stones: THREE.InstancedMesh; private readonly sparks: THREE.InstancedMesh;
  private readonly flying: { mesh: THREE.InstancedMesh; i: number; p: THREE.Vector3; v: THREE.Vector3; turn: THREE.Vector3; size: THREE.Vector3; from: number }[] = [];
  private readonly look: THREE.InstancedBufferAttribute;

  /** `wall` is the front of the hall, which the pressure tears out: from, to, height and place. All places count from the middle of the dome. */
  constructor(private readonly air: Air, wall: { x0: number; x1: number; high: number; z: number }) {
    const rnd = seeded(260486);
    for (let i = 0; i < 6; i++) this.lumps.push({ kind: 'heart', a: (i / 6) * 6.283, b: rnd(), size: 0.8 + rnd() * 0.3, own: rnd() });
    for (let i = 0; i < 52; i++) this.lumps.push({ kind: 'cap', a: i * 2.39996, b: (i / 52) * 6.283 * 3.7, size: 0.75 + rnd() * 0.5, own: rnd() });
    for (let i = 0; i < 20; i++) this.lumps.push({ kind: 'stem', a: i * 2.39996, b: i / 20, size: 0.8 + rnd() * 0.45, own: rnd() });
    for (let i = 0; i < 44; i++) this.lumps.push({ kind: 'surge', a: (i / 44) * 6.283 + rnd() * 0.1, b: rnd(), size: 0.7 + rnd() * 0.6, own: rnd() });
    // The turbine hall goes up as well, and nothing of it is left to see.
    for (let i = 0; i < 10; i++) this.lumps.push({ kind: 'hall', a: -28 + (i % 5) * 28, b: i < 5 ? 82 : 128, size: 0.85 + rnd() * 0.3, own: rnd() });
    const ball = new THREE.IcosahedronGeometry(1, 8);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(this.lumps.length * 3), 3);
    ball.setAttribute('look', this.look);
    this.cloud = new THREE.InstancedMesh(ball, new THREE.ShaderMaterial({
      uniforms: air as unknown as Record<string, THREE.IUniform>,
      vertexShader: `attribute vec3 look; varying vec3 n, w, q, own, vLook; ${NOISE}
        uniform float time;
        float lumpy(vec3 p) { return soft3(p) * 0.62 + soft3(p * 2.3 + 4.0) * 0.27 + soft3(p * 5.1 + 9.0) * 0.11; }
        void main() { vLook = look; q = position * 1.9 + look.x * 60.0; q.y -= time * 0.22; vec3 t = normalize(cross(position, vec3(0.31, 0.9, 0.2))), b = cross(position, t);
          float h = lumpy(q), e = 0.11, hx = lumpy(q + t * e * 1.9), hy = lumpy(q + b * e * 1.9);
          const float HIGH = 0.95; vec3 p = position * (0.62 + h * HIGH);
          n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (position - (t * (hx - h) + b * (hy - h)) * HIGH / e));
          vec4 o = modelMatrix * instanceMatrix * vec4(p, 1.0); w = o.xyz; own = q; q = vec3(h); gl_Position = projectionMatrix * viewMatrix * o; }`,
      fragmentShader: `varying vec3 n, w, q, own, vLook; ${AIR} ${NOISE}
        void main() { vec3 at = own * 3.6; at += (soft3(at * 0.6) - 0.5) * 1.4; float a1 = soft3(at), a2 = soft3(at * 2.3 + 5.0), a3 = soft3(at * 5.3 + 2.0), grainy = a1 * 0.5 + a2 * 0.32 + a3 * 0.18;
          float heat = vLook.y, dust = vLook.z; vec3 d = normalize(w - cameraPosition);
          // Small billows bend the light too.
          vec3 m = normalize(normalize(n) + (vec3(a2, a1, a3) - 0.5) * 1.1);
          // The folds glow, and what bulges out has cooled to smoke.
          float deep = 1.0 - smoothstep(0.38, 0.56 + heat * 0.1, q.x * 0.45 + grainy * 0.55), t = heat * (0.04 + 0.98 * deep * (0.6 + 0.8 * a2)), low_ = clamp(-m.y * 0.6 + 0.45, 0.0, 1.0);
          vec3 fireish = vec3(2.6, 0.42, 0.03) * t + vec3(1.2, 1.35, 0.2) * t * t + vec3(0.3, 0.7, 1.2) * max(t - 1.0, 0.0);
          vec3 smoke = mix(vec3(0.05, 0.04, 0.036), vec3(0.17, 0.125, 0.085), dust) * (0.5 + 0.9 * grainy);
          vec3 glow_ = vec3(1.0, 0.36, 0.06) * fire.w * (0.1 + low_ * 0.5 + 0.4 * max(dot(m, normalize(fire.xyz - w)), 0.0));
          vec3 c = smoke * (low * 0.7 + high + light * max(dot(m, sun), 0.0) * 0.5 + glow_ * 1.5) + fireish * (1.0 - dust * 0.75);
          // Edges are ragged, not cut out.
          float rim = max(dot(-d, m), 0.0); if (rim < 0.13 * grainy) discard;
          gl_FragColor = vec4(mix(through(c, w), c, 0.6), 1.0); }`,
    }), this.lumps.length);
    this.cloud.frustumCulled = false;
    this.front = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, 6.2832, 0, 1.62), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { power: { value: 0 } },
      vertexShader: 'varying vec3 n, e; void main() { vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec3 n, e; uniform float power; void main() { float k = 1.0 - abs(dot(n, e)); gl_FragColor = vec4(vec3(1.0, 0.72, 0.42) * power * pow(k, 9.0), 1.0); }',
    }));
    this.front.frustumCulled = false;

    // What flies: sheets of the dome, the wall of the hall, and burning crumbs.
    const lit = (color: number, hot: number) => new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...air, own: { value: new THREE.Color(color) }, hot: { value: hot } } as unknown as Record<string, THREE.IUniform>,
      vertexShader: 'varying vec3 n, w, p; void main() { p = position; n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vec4 o = modelMatrix * instanceMatrix * vec4(position, 1.0); w = o.xyz; gl_Position = projectionMatrix * viewMatrix * o; }',
      fragmentShader: `varying vec3 n, w, p; uniform vec3 own; uniform float hot; ${AIR}
        void main() { vec3 m = normalize(n); if (!gl_FrontFacing) m = -m; float edge = smoothstep(0.32, 0.5, max(max(abs(p.x), abs(p.y)), abs(p.z)) * step(0.2, abs(p.x) + abs(p.z)) + (billow(p.xz * 7.0) - 0.5) * 0.2);
          vec3 c = own * (0.55 + 0.6 * billow(p.xz * 5.0 + p.y)) * (high + low * 0.6 + light * max(dot(m, sun), 0.0) * 0.5 + blaze(w, m) * 0.13) + vec3(3.0, 0.75, 0.08) * hot * edge;
          gl_FragColor = vec4(through(c, w), 1.0); }`,
    });
    const sheet = new THREE.BoxGeometry(1, 1, 1, 6, 1, 4), at = sheet.getAttribute('position');
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i); at.setXYZ(i, x + Math.sin(z * 9) * 0.03, at.getY(i) + x * x * 9 - Math.sin(x * 5 + z * 4) * 0.9, z + Math.sin(x * 11) * 0.03); }
    sheet.computeVertexNormals();
    const stone = new THREE.IcosahedronGeometry(0.62, 1), sp = stone.getAttribute('position');
    for (let i = 0; i < sp.count; i++) { const k = 0.75 + 0.45 * Math.abs(Math.sin(sp.getX(i) * 7 + sp.getY(i) * 11 + sp.getZ(i) * 5)); sp.setXYZ(i, sp.getX(i) * k, sp.getY(i) * k, sp.getZ(i) * k); }
    stone.computeVertexNormals();
    this.plates = new THREE.InstancedMesh(sheet, lit(0x9aa2a4, 0.5), 130);
    this.stones = new THREE.InstancedMesh(stone, lit(0x7c7466, 0.06), 190);
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 1.7, 0.3), fog: false }), 260);
    const fly = (mesh: THREE.InstancedMesh, i: number, p: THREE.Vector3, v: THREE.Vector3, size: THREE.Vector3, from: number) => this.flying.push({ mesh, i, p, v, size, from, turn: new THREE.Vector3(rnd() * 5 - 2.5, rnd() * 5 - 2.5, rnd() * 5 - 2.5) });
    const V = THREE.Vector3;
    for (let i = 0; i < 130; i++) {
      const x = (rnd() - 0.5) * 160, z = (rnd() - 0.5) * 240, y = 108 * (1 - Math.abs(z / 128) ** 2.4) * (0.55 + rnd() * 0.45), s = 5 + rnd() ** 2 * 24, out = new V(x, y + 10, z * 0.8).normalize().multiplyScalar(48 + rnd() * 85);
      fly(this.plates, i, new V(x, y, z), out.add(new V(0, 24 + rnd() * 30, 0)), new V(s, 0.35, s * (0.4 + rnd() * 0.5)), 0);
    }
    for (let i = 0; i < 190; i++) {
      const own = i < 70, x = own ? (rnd() - 0.5) * 120 : wall.x0 + rnd() * (wall.x1 - wall.x0), y = own ? 20 + rnd() * 60 : rnd() * wall.high, s = own ? 3 + rnd() * 8 : 0.8 + rnd() ** 2 * 6;
      fly(this.stones, i, new V(x, y, own ? (rnd() - 0.5) * 100 : wall.z), own ? new V(x * 0.8, 50 + rnd() * 80, (rnd() - 0.4) * 110) : new V((x - (wall.x0 + wall.x1) / 2) * 0.22 + (rnd() - 0.5) * 14, 5 + rnd() * 26, 26 + rnd() * 46), new V(s, s * (0.5 + rnd() * 0.6), s * (0.6 + rnd() * 0.7)), own ? 0 : 0.95 + Math.abs(x - (wall.x0 + wall.x1) / 2) * 0.002);
    }
    for (let i = 0; i < 260; i++) { const d = new V().randomDirection(); d.set(rnd() * 2 - 1, rnd() * 1.1 + 0.1, rnd() * 2 - 1).normalize(); fly(this.sparks, i, d.clone().multiplyScalar(50).setY(50 + d.y * 50), d.multiplyScalar(60 + rnd() * 130), new V(0.35 + rnd() * 0.5, 0.35, 0.35), rnd() * 0.5); }
    for (const m of [this.plates, this.stones, this.sparks]) m.frustumCulled = false;
    this.root.add(this.cloud, this.front, this.plates, this.stones, this.sparks);
    this.root.visible = false;
  }

  /** The picture so many seconds after the burst. `eye` is the viewer, counted from the middle of the dome: nothing may stand in their face. */
  update(b: number, eye: THREE.Vector3): void {
    this.root.visible = b > 0;
    if (b <= 0) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
    const grow = 1 - Math.exp(-b * 1.5), R = 52 + 62 * grow + b * 13, rise_ = 24 + 62 * grow + 25 * b, hot = 1.25 * Math.exp(-b * 0.2) + 0.5 * Math.exp(-b * 2);
    this.lumps.forEach((l, i) => {
      let size = 0, heat = hot, dust = 0;
      if (l.kind === 'heart') { p.set(Math.cos(l.a) * R * 0.3, rise_ * 0.9 + (l.b - 0.5) * 30, Math.sin(l.a) * R * 0.3); size = R * 0.78 * l.size; heat = hot * 1.15; }
      if (l.kind === 'cap') {
        // The head of the cloud turns over itself: up in the middle, and down at the rim.
        const roll = l.b + b * 0.62, r = R * 0.58; p.set(Math.cos(l.a) * (R * 0.62 + Math.cos(roll) * r * 0.72), rise_ + Math.sin(roll) * r * 0.7, Math.sin(l.a) * (R * 0.62 + Math.cos(roll) * r * 0.72));
        size = R * 0.44 * l.size; heat = hot * (0.72 + 0.4 * l.own) * (Math.sin(roll) < -0.2 ? 1.25 : 0.86);
      }
      if (l.kind === 'stem') { const r = 26 + 30 * (1 - l.b) ** 2 + b * 2; p.set(Math.cos(l.a + b * 0.3) * r * 0.55, l.b * rise_ * 0.95, Math.sin(l.a + b * 0.3) * r * 0.55); size = r * 0.86 * l.size; heat = hot * (0.9 + l.own * 0.3); }
      if (l.kind === 'hall') { p.set(l.a, 12 + b * 2, l.b); size = (31 + b * 3) * smooth(b, 0.35, 1) * l.size; heat = hot * 0.5 * l.own; dust = 0.8; }
      if (l.kind === 'surge') {
        // Dust and rubble roll along the ground, faster than anybody runs.
        const r = 62 + 96 * (1 - Math.exp(-b * 0.6)) + b * 5 + l.b * 20; p.set(Math.cos(l.a) * r, 4 + l.own * 9, Math.sin(l.a) * r); size = (12 + 15 * smooth(b, 0, 2.6) + b * 1.8) * l.size; heat = hot * 0.34 * l.own; dust = 1;
      }
      size *= smooth(b, 0, 0.5) * 0.75 + 0.25;
      const near = p.distanceTo(eye); if (near < size * 1.5 + 6) size = Math.max(0.01, (near - 6) / 1.5);
      m.compose(p, q.setFromEuler(e.set(l.own * 6, l.a, l.own * 3)), s.setScalar(size));
      this.cloud.setMatrixAt(i, m);
      this.look.setXYZ(i, l.own, heat, dust);
    });
    this.cloud.instanceMatrix.needsUpdate = this.look.needsUpdate = true;
    this.front.scale.setScalar(60 + b * 215);
    this.front.material.uniforms.power.value = 0.5 * (1 - smooth(b, 0.5, 2.1));
    for (const f of this.flying) {
      const t = Math.max(0, b - f.from), drag = (1 - Math.exp(-t * 0.35)) / 0.35;
      p.copy(f.p).addScaledVector(f.v, drag); p.y -= 6.5 * t * t;
      const down = p.y < 0.4; if (down) p.y = 0.4;
      if (f.mesh === this.sparks) { const vy = f.v.y * Math.exp(-t * 0.35) - 13 * t; s.set(f.v.x, vy, f.v.z).normalize(); q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), s); s.set(f.size.x * 9 * Math.exp(-t * 0.5), f.size.x, f.size.x).multiplyScalar(down || !t ? 0.001 : Math.exp(-t * 0.22)); }
      else { q.setFromEuler(e.set(f.turn.x * t, f.turn.y * t + f.i, f.turn.z * t)); s.copy(f.size).multiplyScalar(t > 0 ? Math.min(1, Math.max(0.001, (p.distanceTo(eye) - 9) / 12)) : 0.001); }
      f.mesh.setMatrixAt(f.i, m.compose(p, q, s));
    }
    for (const g of [this.plates, this.stones, this.sparks]) g.instanceMatrix.needsUpdate = true;
    this.air.fire.value.w = 2.1 * hot;
    this.air.fire.value.y = rise_;
  }
}

/** The gauntlets of the armour, held up against the light. The viewer sees their backs. */
export function buildHands(): { root: THREE.Group; light: { value: number } } {
  const root = new THREE.Group(), cloth: RGB = [58, 55, 50], seam: RGB = [34, 32, 30], olive: RGB = [74, 80, 54], steel: RGB = [92, 94, 92], light = { value: 0 };
  const s = new Sculpt(63).bone('hand', null, [0, 0, 0]);
  const at = (x: number, y: number, z: number): P3 => [x, y, z];
  s.piece(0.0068).limb('hand', at(0.002, -0.05, 0.008), at(0, 0.02, 0), 0.041, 0.05, cloth, { scale: [1.2, 1, 0.66], soft: 0.03, wet: 0.2 }).limb('hand', at(-0.042, 0.025, 0), at(0.044, 0.02, 0), 0.028, 0.026, cloth, { soft: 0.02, wet: 0.2 });
  // Four fingers, spread and a little bent, and the thumb.
  const finger = (joints: P3[], r: number) => { for (let i = 1; i < joints.length; i++) s.limb('hand', joints[i - 1], joints[i], r * (1.04 - i * 0.05), r * (1 - i * 0.05), cloth, { soft: 0.004, wet: 0.2 }); };
  const fingers: { joints: P3[]; r: number }[] = [[-0.057, -0.3, 1.2], [-0.02, -0.1, 1.36], [0.019, 0.1, 1.31], [0.056, 0.32, 1.1]].map(([x, lean, long]) => { const j = (k: number, z: number): P3 => [x + Math.sin(lean) * k * long, 0.034 + Math.cos(lean) * k * long, z]; return { joints: [j(0, 0), j(0.044, -0.006), j(0.074, -0.02), j(0.1, -0.038)], r: 0.0145 }; });
  fingers.push({ joints: [at(-0.038, -0.045, 0), at(-0.086, -0.012, -0.014), at(-0.114, 0.034, -0.028)], r: 0.0175 });
  for (const f of fingers) finger(f.joints, f.r);
  s.skin();
  // Steel sleeves on the fingers, with a gap at every joint.
  s.piece(0.0062);
  const mix = (a: P3, b: P3, t: number): P3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as P3;
  for (const { joints, r } of fingers) for (let i = 1; i < joints.length; i++) s.limb('hand', mix(joints[i - 1], joints[i], 0.36), mix(joints[i - 1], joints[i], 0.72), r * 1.24, r * 1.18, i === 1 ? olive : steel, { soft: 0 });
  s.skin();
  // The bar over the knuckles, the collar, the wide cuff, and the arm that goes down out of the picture.
  s.piece(0.012).limb('hand', at(-0.05, 0.022, 0.026), at(0.05, 0.02, 0.026), 0.018, 0.018, steel, { soft: 0 }).limb('hand', at(0.004, -0.085, 0.014), at(0.006, -0.104, 0.02), 0.05, 0.052, seam, { soft: 0.01 })
    .limb('hand', at(0.012, -0.15, 0.036), at(0.024, -0.2, 0.06), 0.07, 0.076, olive, { soft: 0.006 }).limb('hand', at(0.026, -0.225, 0.07), at(0.03, -0.24, 0.076), 0.07, 0.07, seam, { soft: 0 }).limb('hand', at(0.034, -0.27, 0.09), at(0.11, -0.52, 0.24), 0.076, 0.09, olive, { soft: 0.01 })
    .limb('hand', at(0.085, -0.13, 0.03), at(0.12, -0.4, 0.15), 0.014, 0.018, steel, { soft: 0 }).skin();
  s.piece(0.009).limb('hand', at(0, -0.03, 0.03), at(0, -0.002, 0.026), 0.034, 0.038, olive, { scale: [1.2, 1, 0.42], soft: 0.008 }).skin();
  const g = s.done().geometry, material = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { light },
    vertexShader: 'varying vec3 c, n, e, p; void main() { c = color; p = position; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -m.xyz; gl_Position = projectionMatrix * m; }', vertexColors: true,
    fragmentShader: `varying vec3 c, n, e, p; uniform float light; ${NOISE}
      void main() { vec3 m = normalize(n), d = normalize(e); float rim = 1.0 - abs(dot(m, d)), weave = 0.75 + 0.5 * soft3(p * 420.0);
        // The light comes from behind the hands: it creeps round every edge, and shines through where they are thin.
        vec3 k = c * weave * (0.3 + 0.35 * max(m.y, 0.0)) + vec3(2.6, 1.15, 0.22) * light * pow(rim, 3.2) * 1.1 ;
        gl_FragColor = vec4(k, 1.0); }`,
  });
  for (const k of [-1, 1]) { const h = new THREE.Mesh(g, material); h.scale.x = k; h.position.set(k * 0.185, 0, -0.53); h.rotation.set(-0.12, k * 0.12, k * -0.2); h.frustumCulled = false; root.add(h); }
  return { root, light };
}
