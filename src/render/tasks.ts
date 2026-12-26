/** What moves in the chapters with ordered steps: gates, switches, and what each of them sets going. */
import * as THREE from 'three';
import type { Sound } from '../audio';
import { BELTS, CLOUD, JUPITER, WINDOWS, alongCloud, cloudAt, paneOf } from '../level/jupiter';
import { EMPTY, PANES, WAGONS, YANIV, trackAt, trainAt } from '../level/yaniv';
import type { Gate, Switch } from '../sim/tasks';
import { SURGE, blackout, did, during, since, stepOf, surging, triedFor } from '../sim/tasks';
import { RULES, type GameEvent, type World } from '../sim/world';
import { CLOUD_FRAGMENT, CLOUD_VERTEX } from './alarm';
import type { Effects } from './effects';
import { MAT, box, freeze, glow, rod, v } from './scenery';
import { canvas, signTexture } from './textures';
import { boxcar, engine, recorder } from './works';

type Event = Extract<GameEvent, { type: 'switch' | 'task' | 'gate' | 'surge' }>;
interface Part { root: THREE.Group; update: (used: number, time: number) => void }

/** Sapper's reflection is this many seconds late: one step. */
const LATE = 0.5;
const PANE_FRAGMENT = `uniform vec3 who; uniform float walk; uniform float lamp; varying vec3 where; varying float full; varying vec2 at;
float ball(vec2 p, vec2 c, vec2 r) { return smoothstep(1.12, 0.9, length((p - c) / r)); }
void main() {
  // The mirror image stands as far behind the glass as Sapper stands before it.
  vec3 ray = where - cameraPosition;
  float k = (2.0 * where.z - who.z - cameraPosition.z) / ray.z;
  vec2 p = cameraPosition.xy + ray.xy * k - who.xy;
  p.y += abs(sin(walk)) * 0.05;
  float body = max(ball(p, vec2(0.0, 1.72), vec2(0.21, 0.24)), max(ball(p, vec2(0.0, 1.2), vec2(0.46, 0.42)), max(ball(p, vec2(-0.55, 1.46), vec2(0.29, 0.21)), ball(p, vec2(0.55, 1.46), vec2(0.29, 0.21)))));
  body = max(body, max(ball(p, vec2(-0.62, 1.0 + sin(walk) * 0.05), vec2(0.17, 0.42)), ball(p, vec2(0.62, 1.0 - sin(walk) * 0.05), vec2(0.17, 0.42))));
  float visor = ball(p, vec2(0.0, 1.76), vec2(0.13, 0.055));
  float light = exp(-length(p - vec2(0.19, 1.84)) * 9.0) * lamp;
  float edge = body * smoothstep(0.1, 0.5, abs(p.x) + 0.12);
  // The tunnel wall outside, and the lamps of the carriage in the glass.
  vec3 c = vec3(0.012, 0.016, 0.018) + vec3(0.05, 0.036, 0.02) * smoothstep(0.55, 1.0, at.y) * (0.6 + 0.4 * sin(where.x * 1.6));
  c = mix(c, vec3(0.085, 0.078, 0.06) + edge * vec3(0.05, 0.045, 0.035), body * full);
  c += full * (visor * vec3(0.75, 0.42, 0.12) * 0.55 + light * vec3(1.0, 0.85, 0.6) * 1.5);
  gl_FragColor = vec4(c, 1.0);
}`;
const PANE_VERTEX = `attribute float ghost; varying vec3 where; varying float full; varying vec2 at;
void main() { at = uv; full = ghost; where = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;

const LED = { off: new THREE.MeshBasicMaterial({ color: 0x1c0806 }) };

export class TaskView {
  readonly root = new THREE.Group();
  /** How deep the player stands in the cloud, 0 to 1. */
  depth = 0;
  private readonly gates: { gate: Gate; leaves: THREE.Object3D[]; open: number; wide: number }[] = [];
  private readonly parts = new Map<string, Part>();
  private readonly more: ((w: World, dt: number, time: number, eye: THREE.Vector3) => void)[] = [];
  private readonly every: ((w: World, dt: number) => void)[] = [];
  private readonly amber = glow(0xffa030, 1.7);
  private readonly green = glow(0x50ff70, 1.6);
  private clock = 0;
  private beat = 0;

  constructor(w: World, private readonly sound: Sound, private readonly effects: Effects) {
    const plan = w.level.source.tasks!;
    plan.gates.forEach((gate, i) => this.gate(w, gate, w.terrain.barred[i]));
    for (const s of plan.switches) {
      const p = this.build(s);
      p.root.position.set(s.at[0], w.terrain.floorAt(...s.at), s.at[1]);
      p.root.rotation.y = s.turn ?? 0;
      this.parts.set(s.id, p);
      this.root.add(p.root);
    }
    if (w.level.source === JUPITER) this.factory(w);
    if (w.level.source === YANIV) this.station(w);
  }

  // Gates.

  private gate(w: World, gate: Gate, shut: boolean): void {
    if (gate.look === 'none') { this.gates.push({ gate, leaves: [], open: +!shut, wide: 0 }); return; }
    const [ax, az] = gate.corner, [bx, bz] = gate.along, wide = Math.hypot(bx - ax, bz - az), y = w.terrain.floorAt((ax + bx) / 2, (az + bz) / 2);
    const frame = new THREE.Group(), leaves: THREE.Group[] = [], halves = gate.look === 'lift' ? 2 : 1;
    frame.position.set((ax + bx) / 2, y, (az + bz) / 2);
    frame.rotation.y = -Math.atan2(bz - az, bx - ax);
    for (let i = 0; i < halves; i++) {
      const leaf = new THREE.Group(), span = wide / halves;
      box(leaf, MAT.steel, [span - 0.03, gate.high, 0.14], [0, gate.high / 2, 0]);
      if (gate.look === 'steel') {
        for (const k of [0.2, 0.5, 0.8]) box(leaf, MAT.rust, [span, 0.16, 0.24], [0, gate.high * k, 0]);
        for (let x = -span / 2 + 0.2; x < span / 2; x += 0.4) for (const z of [-0.075, 0.075]) box(leaf, MAT.yellow, [0.2, 0.22, 0.01], [x, 0.16, z], [0, 0, 0.5]);
      } else for (const x of [-span * 0.3, 0, span * 0.3]) box(leaf, MAT.dark, [0.04, gate.high, 0.17], [x, gate.high / 2, 0]);
      const f = freeze(leaf);
      f.userData.x = halves === 1 ? 0 : (i - 0.5) * span;
      f.position.x = f.userData.x;
      frame.add(f);
      leaves.push(f);
    }
    this.gates.push({ gate, leaves, open: +!shut, wide });
    this.root.add(frame);
  }

  // Switches. All of them stand with their back to a wall, or on their own foot.

  private build(s: Switch): Part {
    const root = new THREE.Group(), still = new THREE.Group(), led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), LED.off);
    let update: Part['update'] = () => {};
    const lever = (len: number, material: THREE.Material, at: [number, number, number]) => {
      const g = new THREE.Group();
      rod(g, MAT.steel, v(0, 0, 0), v(0, len, 0), 0.03, 0.024, 8);
      rod(g, material, v(0, len - 0.02, 0), v(0, len + 0.16, 0), 0.036, 0.036, 8);
      g.position.set(...at);
      root.add(g);
      return g;
    };
    switch (s.look) {
      case 'crank': {
        box(still, MAT.steel, [0.42, 0.6, 0.24], [0, 1.25, -0.2]);
        rod(still, MAT.dark, v(0.1, 1.5, -0.24), v(0.1, 4.6, -0.24), 0.03);
        led.position.set(0, 1.62, -0.1);
        const wheel = new THREE.Group();
        wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.026, 8, 24), MAT.red));
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; rod(wheel, MAT.red, v(0, 0, 0), v(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0), 0.018); }
        rod(wheel, MAT.yellow, v(0.3, 0, 0), v(0.3, 0, 0.16), 0.03);
        wheel.position.set(0, 1.25, 0.02);
        root.add(wheel);
        update = (used) => { wheel.rotation.z = used < 0 ? 0 : Math.min(1, used / 2) * 15; };
        break;
      }
      case 'board': case 'levers': {
        const wide = s.look === 'board' ? 2.4 : 2;
        box(still, MAT.olive, [wide, 2, 0.35], [0, 1.1, -0.5]);
        box(still, MAT.dark, [wide - 0.2, 1.2, 0.03], [0, 1.4, -0.31]);
        for (let i = 0; i < 6; i++) rod(still, MAT.white, v(-wide / 2 + 0.3 + i * (wide - 0.6) / 5, 1.75, -0.3), v(-wide / 2 + 0.3 + i * (wide - 0.6) / 5, 1.75, -0.27), 0.09, 0.09, 14);
        // The lead box with the Omni-Charge goes between the two clamps.
        for (const x of [-0.16, 0.16]) box(still, MAT.bright, [0.05, 0.22, 0.2], [x, 1.02, -0.22]);
        led.position.set(0, 2, -0.3);
        const h = lever(0.42, MAT.red, [wide / 2 - 0.3, 1.2, -0.27]), heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), glow(0xffb050, 2));
        heart.position.set(0, 1.03, -0.2);
        root.add(heart);
        update = (used, t) => { h.rotation.x = used < 0 ? -0.1 : Math.min(1, used * 4) * 2.4; heart.visible = used >= 0; heart.rotation.y = t; };
        break;
      }
      case 'breaker': {
        box(still, MAT.olive, [0.7, 1, 0.24], [0, 1.4, -0.5]);
        box(still, MAT.yellow, [0.5, 0.12, 0.02], [0, 1.78, -0.375]);
        led.position.set(0, 1.62, -0.36);
        const h = lever(0.34, MAT.red, [0, 1.25, -0.34]);
        update = (used) => { h.rotation.x = used < 0 ? 0.15 : Math.min(1, used * 5) * 2.6 + 0.15; };
        break;
      }
      case 'lift': {
        box(still, MAT.steel, [0.36, 0.6, 0.08], [0, 1.4, -0.6]);
        for (const y of [1.28, 1.44]) rod(still, y > 1.4 ? MAT.white : MAT.red, v(0, y, -0.56), v(0, y, -0.53), 0.05, 0.05, 14);
        led.position.set(0, 1.62, -0.55);
        break;
      }
      case 'tape': {
        box(still, MAT.bark, [0.7, 0.05, 0.5], [0, 0.95, 0]);
        for (const x of [-0.3, 0.3]) box(still, MAT.steel, [0.05, 0.95, 0.4], [x, 0.47, 0]);
        recorder(still, 0, 0.98, 0, Math.PI);
        const label = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.1), new THREE.MeshBasicMaterial({ map: signTexture([`ДЕНЬ ${{ tape1: '5', tape2: '9', tape3: '—' }[s.id]}`], '#241c14', '#d8cfae', 128, 40) }));
        label.position.set(0, 0.92, -0.27);
        label.rotation.y = Math.PI;
        root.add(label);
        led.position.set(0.24, 1.13, -0.1);
        const reels = [-1, 1].map((k) => { const m = new THREE.Group(); for (let i = 0; i < 3; i++) box(m, MAT.dark, [0.012, 0.004, 0.13], [0, 0, 0], [0, (i / 3) * Math.PI, 0]); m.position.set(k * 0.09, 1.14, 0.04); root.add(m); return m; });
        update = (used, t) => { if (used >= 0 && used < 40) for (const m of reels) m.rotation.y = t * 2.4; };
        break;
      }
      case 'points': {
        box(still, MAT.dark, [0.7, 0.2, 0.5], [0, 0.15, 0]);
        rod(still, MAT.rust, v(0, 0.12, 0), v(0, 0.12, -2.2), 0.04);
        led.position.set(0, 0.32, 0.18);
        const h = lever(1.05, MAT.white, [0, 0.2, 0]), weight = rod(h, MAT.rust, v(-0.1, 0.62, 0), v(0.1, 0.62, 0), 0.15, 0.15, 14);
        weight.castShadow = false;
        update = (used) => { const k = used < 0 ? 0 : Math.min(1, used / 1.2); h.rotation.x = 0.75 - 1.5 * k * k * (3 - 2 * k); };
        break;
      }
      case 'engine': {
        // The box on the side of the engine, which leaves together with it.
        box(still, MAT.yellow, [0.6, 0.5, 0.1], [0, 1.5, -0.93]);
        led.position.set(0, 1.62, -0.86);
        const h = lever(0.2, MAT.red, [0, 1.4, -0.86]);
        update = (used) => { h.rotation.x = used < 0 ? 0 : 1.6; root.visible = used < 1.4; };
        break;
      }
    }
    root.add(freeze(still), led);
    const pose = update;
    return { root, update: (used, t) => { pose(used, t); led.material = used >= 0 ? this.green : this.waits(s) || this.tempting(s) ? (Math.sin(t * 5) > 0 ? this.amber : LED.off) : LED.off; } };
  }
  private wanted: string[] = [];
  /** Those that can still be tried too early. */
  private untried: string[] = [];
  private tempting(s: Switch): boolean { return this.untried.includes(s.id); }
  private waits(s: Switch): boolean { return this.wanted.includes(s.id); }

  // The factory.

  private factory(w: World): void {
    const { root } = this, sky = new THREE.MeshBasicMaterial({ fog: false, map: canvas(96, 64, (g, r) => {
      const c = g.createLinearGradient(0, 0, 0, 64); c.addColorStop(0, '#8f9a2e'); c.addColorStop(0.7, '#6d7a22'); c.addColorStop(1, '#39431a'); g.fillStyle = c; g.fillRect(0, 0, 96, 64);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${150 + r() * 60},${160 + r() * 50},60,${r() * 0.16})`; g.beginPath(); g.ellipse(r() * 96, r() * 50, 6 + r() * 14, 3 + r() * 6, 0, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(16,20,8,.9)'; for (let i = 0; i < 9; i++) { const x = r() * 96; g.fillRect(x, 26 + r() * 20, 5 + r() * 12, 40); }
    }, 71) });
    const beam = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { power: { value: 1 } },
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 at; uniform float power; void main() { gl_FragColor = vec4(vec3(0.42, 0.5, 0.1) * pow(at.y, 1.7) * smoothstep(0.0, 0.2, at.x) * smoothstep(1.0, 0.8, at.x) * 0.24 * power, 1.0); }',
    });
    for (const o of WINDOWS) {
      const g = new THREE.Group(), still = new THREE.Group(), [x, z] = paneOf(o), light = beam.clone();
      const view = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3), sky);
      view.position.set(0, 3, -0.28);
      for (const px of [-1.85, 1.85]) box(still, MAT.rust, [0.14, 3.4, 0.2], [px, 3, -0.22]);
      box(still, MAT.rust, [3.9, 0.3, 0.4], [0, 4.7, -0.14]);
      box(still, MAT.concrete, [3.9, 0.14, 0.4], [0, 1.43, -0.14]);
      for (const px of [-0.6, 0.6]) box(still, MAT.dark, [0.06, 3, 0.05], [px, 3, -0.25]);
      box(still, MAT.dark, [3.6, 0.06, 0.05], [0, 3.1, -0.25]);
      // The slats of the shutter, hung from the top and let down by the crank.
      const slats = new THREE.Group();
      for (let i = 0; i < 12; i++) { box(slats, i % 2 ? MAT.steel : MAT.olive, [3.6, 0.26, 0.05], [0, -0.125 - i * 0.25, -0.1]); }
      const curtain = freeze(slats);
      curtain.position.set(0, 4.5, 0);
      const shafts = [-1, 0, 1].map((i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 6.4), light); m.position.set(i * 1.15, 1.75, 2.2); m.rotation.set(-Math.PI / 2 + 0.78 + Math.PI, 0, 0); m.rotation.order = 'YXZ'; return m; });
      g.add(view, freeze(still), curtain, ...shafts);
      g.position.set(x, 0, z);
      g.rotation.y = o.turn;
      root.add(g);
      this.more.push((w) => {
        const used = since(w, o.id), k = used < 0 ? 0 : Math.min(1, used / 2);
        curtain.scale.y = 0.06 + 0.94 * k;
        light.uniforms.power.value = 1 - k;
        for (const m of shafts) m.visible = k < 1;
      });
      this.every.push((w, dt) => { if (!did(w, o.id) && w.distance({ x, z }) < 26 && Math.random() < dt * 9) this.effects.burst({ x: x + Math.sin(o.turn) * (0.6 + Math.random() * 3) + (Math.random() - 0.5) * 3 * Math.cos(o.turn), y: 1 + Math.random() * 3.4, z: z + Math.cos(o.turn) * (0.6 + Math.random() * 3) + (Math.random() - 0.5) * 3 * Math.sin(o.turn) }, 1, 0xb8c050, 0.4, 0.035, 2.6, -0.02); });
    }

    // Cases that go round on the belts, once there is current again.
    const EACH = 6, cases = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.3, 0.44), MAT.steel, BELTS.length * EACH), at = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = v(0, 1, 0), place = v(0, 0, 0), one = v(1, 1, 1);
    cases.frustumCulled = false;
    root.add(cases);
    let run = 0, speed = 0, laid = false;
    this.more.push((w, dt) => {
      speed += (+(since(w, 'current') > 0.8) * 0.55 - speed) * Math.min(1, dt * 0.8);
      if (laid && speed < 0.001) return;
      laid = true;
      run += speed * dt;
      BELTS.forEach(([x, z], b) => { for (let i = 0; i < EACH; i++) { const n = b * EACH + i, along = (i * 2 + b * 0.7 + run * (b % 2 ? -1 : 1) + 1200) % 12; cases.setMatrixAt(n, at.compose(place.set(x - 6 + along, 1.07, z), turn.setFromAxisAngle(up, Math.sin(n * 7) * 0.3), one)); } });
      cases.instanceMatrix.needsUpdate = true;
    });

    // All the recorders at once.
    let sang = did(w, 'current');
    this.every.push((w) => { if (!sang && since(w, 'current') > 3) { sang = true; this.sound.choir([[-54, 82], [-46, 90], [-38, 98]].map(([x, z]) => ({ x, z }))); } });

    // The cloud on its way through the laboratory.
    const sheets = [0, 1, 2, 3].map((layer) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(34, 5), new THREE.ShaderMaterial({ vertexShader: CLOUD_VERTEX, fragmentShader: CLOUD_FRAGMENT, uniforms: { time: { value: 0 }, layer: { value: layer }, strength: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.renderOrder = 4 - layer;
      root.add(m);
      return m;
    });
    this.more.push((w, dt, time) => {
      const front = cloudAt(w), inside = w.level.inside!.roomAt(w.x, w.z)?.storey === 1;
      const deep = front < 0 || !inside ? 0 : Math.max(0, Math.min(1, (front - alongCloud(w.x, w.z)) / 6 + 0.3));
      this.depth += (deep - this.depth) * Math.min(1, dt * 3);
      sheets.forEach((m, layer) => {
        let far = front - layer * 2.4, leg = 0;
        m.visible = far > 0 && inside;
        if (!m.visible) return;
        while (leg < CLOUD.length - 2) { const l = Math.hypot(CLOUD[leg + 1][0] - CLOUD[leg][0], CLOUD[leg + 1][1] - CLOUD[leg][1]); if (far <= l) break; far -= l; leg++; }
        const [ax, az] = CLOUD[leg], [bx, bz] = CLOUD[leg + 1], l = Math.hypot(bx - ax, bz - az), k = Math.min(1, far / l), x = ax + (bx - ax) * k, z = az + (bz - az) * k;
        m.position.set(x, w.terrain.floorAt(x, z) + 2.3, z);
        m.rotation.y = Math.atan2(bx - ax, bz - az);
        (m.material as THREE.ShaderMaterial).uniforms.time.value = time;
      });
    });
  }

  // The station.

  private station(w: World): void {
    const { root } = this;
    // The windows of the train, with Sapper in all of them but one.
    const wide = 1.3, high = 0.9, spots: number[] = [], ghosts: number[] = [], uvs: number[] = [];
    PANES.forEach(({ x, y, z }, i) => { for (const [a, b] of [[1, 0], [0, 0], [0, 1], [1, 0], [0, 1], [1, 1]]) { spots.push(x + (a - 0.5) * wide, y + (b - 0.5) * high, z - 0.03); uvs.push(a, b); ghosts.push(i === EMPTY ? 0 : 1); } });
    const panes = new THREE.BufferGeometry();
    panes.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    panes.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    panes.setAttribute('ghost', new THREE.Float32BufferAttribute(ghosts, 1));
    const glass = new THREE.ShaderMaterial({ vertexShader: PANE_VERTEX, fragmentShader: PANE_FRAGMENT, side: THREE.DoubleSide, uniforms: { who: { value: v(0, 0, 0) }, walk: { value: 0 }, lamp: { value: 1 } } });
    root.add(new THREE.Mesh(panes, glass));
    const rims = new THREE.Group();
    for (const { x, y, z } of PANES) { for (const s of [-1, 1]) box(rims, MAT.steel, [0.05, high + 0.1, 0.05], [x + (s * wide) / 2, y, z - 0.03]); for (const s of [-1, 1]) box(rims, MAT.steel, [wide + 0.05, 0.05, 0.06], [x, y + (s * high) / 2, z - 0.03]); }
    root.add(freeze(rims));
    const trail: { t: number; x: number; y: number; z: number }[] = [];
    let steps = 0;
    this.more.push((w, _, time) => {
      const near = w.x > -112 && w.x < -2;
      rims.visible = near;
      if (!near) { trail.length = 0; return; }
      trail.push({ t: time, x: w.x, y: w.y, z: w.z });
      while (trail.length > 1 && trail[1].t <= time - LATE) trail.shift();
      const [p] = trail, { who, walk, lamp } = glass.uniforms;
      steps += Math.hypot(p.x - who.value.x, p.z - who.value.z) > 1 ? 0 : Math.hypot(p.x - who.value.x, p.z - who.value.z) * Math.PI / RULES.stride.walk;
      who.value.set(p.x, p.y, p.z);
      walk.value = steps;
      lamp.value = +w.lamp;
    });

    // The engine and its wagons.
    const lamps = glow(0xffe2b0, 0.35), loco = new THREE.Group();
    engine(loco, lamps);
    const cars = [{ g: freeze(loco), x: 80 }, ...WAGONS.map((x) => { const g = new THREE.Group(); boxcar(g); return { g: freeze(g), x }; })];
    for (const { g } of cars) root.add(g);
    this.more.push((w, dt, time) => {
      const moved = trainAt(w), running = did(w, 'engine');
      this.shown = this.shown < 0 ? moved : this.shown + (moved - this.shown) * Math.min(1, dt * 12);
      lamps.color.set(0xffe2b0).multiplyScalar(running ? 2.2 : 0.2);
      for (const { g, x } of cars) {
        const at = x + this.shown, slope = (trackAt(at + 2) - trackAt(at - 2)) / 4;
        g.position.set(at, running && this.shown < 91 ? Math.sin(time * 31 + x) * 0.006 : 0, trackAt(at));
        g.rotation.y = -Math.atan(slope);
        g.visible = Math.abs(at - w.x) < 110;
      }
    });
    let gap = 0;
    this.every.push((w, dt) => {
      if (!during(w, 'free')) return;
      const at = { x: 80 + this.shown, z: trackAt(80 + this.shown) };
      gap -= dt;
      if (gap < 0) { gap = Math.max(0.45, 1.3 - w.tasks!.clock * 0.02); this.sound.wheels(at); }
      if (Math.random() < dt * 14) this.effects.burst({ x: at.x + 3.6, y: 3.7, z: at.z }, 2, 0x4a4844, 0.9, 0.22, 1.8, -0.6);
    });
    void w;
  }
  private shown = -1;

  // Every frame.

  react(e: Event, w: World): { toast?: string; shake: number } {
    const s = this.sound, plan = w.level.source.tasks!;
    if (e.type === 'switch') {
      const o = plan.switches.find((k) => k.id === e.id)!, at = { x: o.at[0], z: o.at[1] };
      if (o.look === 'crank') s.crank(at);
      if (o.look === 'board') { s.artefact(); s.hall(at); }
      if (o.look === 'levers') { s.artefact(); s.breaker(at); }
      if (o.look === 'breaker') s.breaker(at);
      if (o.look === 'lift') s.lift(Math.abs(w.level.inside!.plan.links[o.ride!].down - w.y) / RULES.liftSpeed);
      if (o.look === 'tape') s.tape(at);
      if (o.look === 'points') s.points(at);
      if (o.look === 'engine') { s.artefact(); s.engine(at); }
      if (o.look !== 'tape') this.effects.burst({ ...at, y: w.y + 1.4 }, o.look === 'crank' ? 6 : 18, 0xffd890, 3, 0.045, 0.6);
      return { toast: o.toast, shake: o.look === 'engine' ? 0.8 : o.look === 'tape' ? 0 : 0.35 };
    }
    if (e.type === 'surge') {
      const o = plan.switches.find((k) => k.id === e.id)!, [x, z] = o.at, y = w.y + 1.5;
      if (!e.bang) {
        s.breaker({ x, z });
        s.overload({ x, z }, SURGE.bang);
        this.effects.burst({ x, y, z }, 14, 0xffd890, 3, 0.045, 0.6);
        return { toast: o.early!.toast, shake: 0.35 };
      }
      s.shortCircuit({ x, z });
      this.effects.flash({ x, y, z }, 0xcfe4ff, 160);
      this.effects.burst({ x, y, z }, 70, 0xffd890, 8, 0.06, 1.3);
      this.effects.burst({ x, y, z }, 30, 0x3a3835, 2.2, 0.07, 2.2, -0.5);
      // The lamps nearby burst with it.
      const lamps = w.level.source.inside!.lamps.filter((l) => l.tube && l.at[0] !== x && w.distance({ x: l.at[0], z: l.at[1] }) < 26);
      for (const l of lamps) this.effects.burst({ x: l.at[0], y: l.y - 0.1, z: l.at[1] }, 16, 0xffe6b0, 2.6, 0.045, 1.1);
      return { toast: 'Short circuit. Everything is out', shake: 1.6 };
    }
    if (e.type === 'gate') {
      const { look, corner, along, id } = plan.gates[e.index], at = { x: (corner[0] + along[0]) / 2, z: (corner[1] + along[1]) / 2 };
      if (look === 'steel') { if (id === 'stairs') { s.slam(at); s.slamGate(); } else s.door(at); }
      if (look === 'lift') s.door(at);
      return { shake: id === 'stairs' ? 1 : 0 };
    }
    return { shake: 0 };
  }

  /** The two loudspeakers nearest to the player. */
  announce(w: World, murmur: boolean): void {
    const all = w.level.source.inside!.props.filter((p) => p.kind === 'speaker').map(({ at: [x, z] }) => ({ x, z })).sort((a, b) => w.distance(a) - w.distance(b));
    all.slice(0, 2).forEach((at, i) => { if (!i) this.sound.chime(at); if (murmur) this.sound.murmur(at); });
  }

  /** What only happens while the game runs, and not while it is paused. */
  play(w: World, dt: number): void { for (const f of this.every) f(w, dt); }

  update(w: World, dt: number, time: number, eye: THREE.Vector3, light: THREE.PointLight): void {
    this.clock += dt;
    this.wanted = (stepOf(w)?.switches ?? []).filter((id) => !did(w, id));
    const live = !surging(w) && !blackout(w);
    this.untried = live ? w.level.source.tasks!.switches.filter((s) => s.early && !did(w, s.id) && triedFor(w, s.id) < 0).map((s) => s.id) : [];
    this.gates.forEach((g, i) => {
      if (!g.leaves.length) return;
      const to = +!w.terrain.barred[i];
      g.open += Math.max(-dt * 1.4, Math.min(dt * (g.gate.id === 'stairs' ? 5 : 0.7), to - g.open));
      const k = g.open * g.open * (3 - 2 * g.open);
      g.leaves.forEach((o) => {
        if (g.gate.id === 'stairs') { o.rotation.x = -k * 1.45; o.position.y = k * 0.1; }
        else if (g.gate.look === 'lift') o.position.x = o.userData.x + Math.sign(o.userData.x) * k * (g.wide / 2 - 0.06);
        else o.position.y = k * (g.gate.high - 0.08);
      });
    });
    const { switches } = w.level.source.tasks!;
    for (const s of switches) {
      const p = this.parts.get(s.id)!;
      p.root.visible = w.distance({ x: s.at[0], z: s.at[1] }) < 60;
      if (!p.root.visible) continue;
      // Tried too early, the lever is thrown back by the bang.
      const tried = triedFor(w, s.id), held = !did(w, s.id) && tried >= 0 && tried < SURGE.bang;
      p.update(held ? tried : since(w, s.id), time);
    }
    for (const f of this.more) f(w, dt, time, eye);
    // The nearest switch that has to be used throws some light around itself.
    const next = switches.filter((s) => this.wanted.includes(s.id)).sort((a, b) => w.distance({ x: a.at[0], z: a.at[1] }) - w.distance({ x: b.at[0], z: b.at[1] }))[0];
    this.beat += ((next ? 1 : 0) - this.beat) * Math.min(1, dt * 3);
    light.color.setHex(0xffa040);
    light.intensity = this.beat * (2.2 + 1.6 * Math.max(0, Math.sin(time * 5)));
    const hot = surging(w) ? switches.filter((s) => triedFor(w, s.id) >= 0).sort((a, b) => triedFor(w, a.id) - triedFor(w, b.id))[0] : undefined;
    if (hot) {
      // The switch box itself begins to glow.
      const t = triedFor(w, hot.id), n = hot.turn ?? 0;
      light.color.setHex(0xffe2b0);
      light.intensity = (3 + 9 * (t / SURGE.bang) ** 2) * (Math.sin(time * 53) > 0.6 ? 0.5 : 1);
      light.position.set(hot.at[0] + Math.sin(n) * 0.5, w.terrain.floorAt(...hot.at) + 1.9, hot.at[1] + Math.cos(n) * 0.5);
    } else if (next) { const n = next.turn ?? 0; light.position.set(next.at[0] + Math.sin(n) * 0.4, w.terrain.floorAt(...next.at) + 1.9, next.at[1] + Math.cos(n) * 0.4); }
  }
}
