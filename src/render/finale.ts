/** Pictures of the last chapters: whatever the rooms and the creatures do not show by themselves. */
import * as THREE from 'three';
import { CHARGES, LIGHT, MIRROR } from '../level/defence';
import { CRANE, LAST, ROOMS_OF_DOME, SLOTS, STACK, roofAt } from '../level/dome';
import { MARKS, along } from '../level/end';
import { floorOf } from '../level/rooms';
import { rise } from '../sim/act';
import type { Defence } from '../sim/defence';
import { WORK, type DomeWork } from '../sim/domeWork';
import { RUN, type LastRun } from '../sim/lastRun';
import type { Monster, World } from '../sim/world';
import { Likho, halo } from './actors';
import type { Effects } from './effects';
import { figure } from './inside';
import { insideTexture } from './insideTextures';
import { buildOutside, gables, shell, steps, type Outside } from './outside';
import { MAT, box, freeze, glow, rod, v } from './scenery';
import { stele } from './visit';

type P = { x: number; y: number; z: number };

export interface Kit { scene: THREE.Scene; world: World; effects: Effects; sky: THREE.HemisphereLight; sun: THREE.DirectionalLight; city: THREE.Group }
export interface ActView {
  /** Once for each picture, after the camera has been put in its place. */
  update(dt: number, time: number, camera: THREE.PerspectiveCamera): void;
  /** Something happened that has a name. The answer is how hard the ground shakes. */
  cue(name: string, at?: P): number;
  /** Drawn before the picture itself, for mirrors. */
  before?(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void;
  /** Where the view is drawn to: up and down, in radians, or null. */
  gaze?: number | null;
  /** How strong the picture is torn by static, and how golden the light behind is, 0 to 1. */
  noise: number;
  tint: number;
  /** Holds the headlamp off while the player only watches. */
  readonly unlit: boolean;
}

const beamMaterial = (color: number, power: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { power: { value: power }, color: { value: new THREE.Color(color) }, time: { value: 0 } },
  vertexShader: 'varying vec2 at; varying vec3 n; varying vec3 e; void main() { at = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
  fragmentShader: `varying vec2 at; varying vec3 n; varying vec3 e; uniform float power; uniform vec3 color; uniform float time;
    void main() { float wave = 0.8 + 0.2 * sin(at.y * 30.0 - time * 5.0 + sin(at.x * 25.0) * 2.0);
    gl_FragColor = vec4(color * power * wave * pow(abs(dot(n, e)), 2.0) * smoothstep(0.0, 0.2, at.y) * smoothstep(1.0, 0.8, at.y), 1.0); }`,
});

export class DefenceView implements ActView {
  noise = 0;
  tint = 0;
  readonly unlit = true;
  gaze: number | null = null;
  private readonly act: Defence;
  private readonly charges: { root: THREE.Group; led: THREE.Mesh; shine: THREE.Sprite }[];
  private readonly leaving = Array.from({ length: 5 }, (_, i) => ({ ...figure(), late: i * 1.5 }));
  private readonly mirror = { scene: new THREE.Scene(), likho: new Likho(), target: new THREE.WebGLRenderTarget(512, 288), sheet: new THREE.Mesh() as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>, trail: [] as { t: number; x: number; z: number; yaw: number; moving: boolean }[], on: false };
  private readonly day = new THREE.Group();
  private readonly shaft = beamMaterial(0xfff0d0, 0);

  constructor(private readonly kit: Kit) {
    const { scene, world: w, sky } = kit;
    this.act = w.act as Defence;
    // Eyes that belong to the dark see in it.
    sky.intensity = 0.95;
    sky.color.set(0x9fc0b4);
    sky.groundColor.set(0x3a4a40);
    this.charges = CHARGES.map(([x, z]) => {
      const root = new THREE.Group(), g = new THREE.Group(), y = w.terrain.floorAt(x, z);
      box(g, MAT.dark, [0.7, 0.42, 0.42], [0, 0.95, 0]);
      for (const k of [-0.2, 0, 0.2]) rod(g, MAT.red, v(k, 0.78, 0.26), v(k, 1.12, 0.26), 0.07, 0.07, 7);
      for (const k of [-0.3, 0.3]) rod(g, MAT.steel, v(k, 0, 0.2), v(k * 0.6, 0.8, 0), 0.025);
      root.add(freeze(g));
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glow(0xff3018, 2)), shine = halo(0xff3018, 1.6);
      led.position.set(0, 1.2, 0);
      shine.position.set(0, 1.2, 0);
      root.add(led, shine);
      root.position.set(x, y, z);
      scene.add(root);
      return { root, led, shine };
    });
    for (const f of this.leaving) scene.add(f.root);

    const { mirror } = this, [x0, z0] = MIRROR.from, [x1, z1] = MIRROR.to;
    // The picture in the water is another creature, standing on its head under the floor.
    mirror.likho.root.scale.y = -1;
    const lamp = new THREE.HemisphereLight(0xa8c8c0, 0x506058, 2.4);
    mirror.scene.add(mirror.likho.root, lamp);
    mirror.sheet = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { picture: { value: mirror.target.texture }, size: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, power: { value: 0 } },
      vertexShader: 'varying vec3 w; void main() { w = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
      fragmentShader: `varying vec3 w; uniform sampler2D picture; uniform vec2 size; uniform float time; uniform float power;
        void main() { vec2 r = vec2(sin(w.x * 6.0 + time * 1.6 + sin(w.z * 4.0)), sin(w.z * 7.0 - time * 1.9)) * 0.0022;
        vec4 c = texture2D(picture, gl_FragCoord.xy / size + r); gl_FragColor = vec4(c.rgb * vec3(0.75, 0.95, 0.9), c.a * power); }`,
    }));
    mirror.sheet.position.set((x0 + x1) / 2, 6.36, (z0 + z1) / 2);
    mirror.sheet.renderOrder = 3;
    mirror.sheet.visible = false;
    scene.add(mirror.sheet);

    const [lx, lz] = LIGHT, beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.7, 9, 18, 1, true), this.shaft), door = new THREE.Mesh(new THREE.PlaneGeometry(2, 3.6), glow(0xfff2dc, 2.2));
    beam.rotation.z = 1.05;
    beam.position.set(lx - 3.6, 11.6, lz);
    door.rotation.y = -Math.PI / 2;
    door.position.set(lx + 0.92, 13.1, lz);
    this.day.add(beam, door);
    this.day.visible = false;
    scene.add(this.day);
  }

  before(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    const { mirror } = this;
    if (!mirror.on) return;
    renderer.getSize(mirror.sheet.material.uniforms.size.value);
    renderer.setRenderTarget(mirror.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(mirror.scene, camera);
  }

  update(dt: number, time: number, camera: THREE.PerspectiveCamera): void {
    const { act, kit: { world: w, sky }, mirror } = this;
    this.noise = Math.max(0, this.noise - dt * 0.9);
    this.charges.forEach(({ root, led, shine }, i) => {
      root.visible = act.set && act.wave === i;
      if (i === 2) root.position.y = w.terrain.floorAt(...CHARGES[2]) + 0.15;
      led.visible = shine.visible = Math.sin(time * (i === 2 && act.fuse < 20 ? 22 : 9)) > 0;
    });
    // The shift goes home, up the corridor and past the player.
    this.leaving.forEach(({ root, power, late }) => {
      const t = w.time - late, k = act.stage === 0 && t > 0 ? rise(t, 0, 1) * (1 - rise(t, 8, 11)) : 0;
      root.visible = k > 0.01;
      if (!root.visible) return;
      const z = 12.4 - t * 1.7;
      root.position.set(MIRROR.from[0] + 20 + (late % 3 ? 0.55 : -0.55), w.terrain.floorAt(89, z, 6.4) + Math.abs(Math.sin(t * 5)) * 0.04, z);
      root.rotation.y = 0;
      power(k * 0.75 * rise(Math.hypot(root.position.x - w.x, z - w.z), 0.6, 2), time);
    });

    const [mx, mz] = MIRROR.at, d = Math.hypot(w.x - mx, w.z - mz);
    mirror.on = d < 15 && act.mirrored < 60 && w.y < 7;
    mirror.sheet.visible = mirror.on;
    this.gaze = act.stage === 1 && act.mirrored > 0.6 && act.mirrored < 7.5 ? -0.86 : null;
    if (mirror.on) {
      // One step late.
      mirror.trail.push({ t: time, x: w.x, z: w.z, yaw: w.yaw, moving: w.speed > 0.5 });
      while (mirror.trail.length > 1 && mirror.trail[1].t < time - 0.45) mirror.trail.shift();
      const p = mirror.trail[0], u = mirror.sheet.material.uniforms, ahead = 1.35;
      const m: Monster = { id: 1, kind: 'likho', x: p.x - Math.sin(p.yaw) * ahead, z: p.z - Math.cos(p.yaw) * ahead, y: 6.36, yaw: p.yaw + Math.PI, hp: 1, state: 'idle', timer: 0, cooldown: 0, moving: p.moving };
      mirror.likho.update(m, dt, time);
      u.time.value = time % 1000;
      u.power.value = 0.85 * rise(act.stage ? act.mirrored : 0, 0, 1.6);
      camera.updateMatrixWorld();
    }

    const open = act.opened < 0 ? 0 : rise(act.opened, 0.2, 2.4);
    this.day.visible = open > 0;
    this.shaft.uniforms.power.value = open * 0.5;
    this.shaft.uniforms.time.value = time * 0.2;
    sky.intensity = 0.95 + open * 0.7;
  }

  cue(name: string, at?: P): number {
    const { effects: fx, world: w } = this.kit, me = { x: w.x, y: w.y + 1.2, z: w.z };
    if (name === 'answer') { this.noise = 1.1; return 0.3; }
    if (name === 'static') { this.noise = 0.8; fx.burst(me, 30, 0xbfe8ff, 13, 0.035, 0.5, 0); return 0.3; }
    if (name === 'scream') { this.noise = 0.35; fx.burst(me, 46, 0x9fd8c8, 17, 0.06, 0.6, 0); return 0.9; }
    if (name === 'robbed') { fx.burst(at!, 16, 0xe8f4ff, 4, 0.05, 0.5); return 0.35; }
    if (name === 'torn') { fx.burst(at!, 30, 0xffa040, 6, 0.06, 0.7); return 0.6; }
    if (name === 'land') { fx.burst(at!, 40, 0x8a8478, 6, 0.1, 1.2, 4); return 0.7; }
    if (name === 'bang') return 0.8;
    if (name === 'blast') { fx.flash(me, 0xffc080, 400); return 1; }
    if (name === 'rocket') { fx.burst(me, 90, 0x9a8f78, 8, 0.12, 2.4, 5, { x: 0, y: 2, z: 0 }); return 2.2; }
    return 0;
  }
}

/** Light that streams through the hole, as grains that rise from the old shelter. */
class Stream {
  readonly points: THREE.Points;
  private readonly seeds: Float32Array;
  constructor(private readonly count: number, color: number, size: number, private readonly path: (seed: number, k: number, out: THREE.Vector3) => void, private readonly speed: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
    // Round grains, which never cover the view.
    (this.points.material as THREE.PointsMaterial).onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n gl_PointSize = min(gl_PointSize, 9.0);');
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a *= smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5));');
    };
    this.points.frustumCulled = false;
    this.seeds = new Float32Array(count).map(() => Math.random());
  }
  update(time: number): void {
    const p = this.points.geometry.getAttribute('position') as THREE.BufferAttribute, at = new THREE.Vector3();
    for (let i = 0; i < this.count; i++) { this.path(this.seeds[i], (time * this.speed * (0.7 + this.seeds[i] * 0.6) + this.seeds[i] * 7.3) % 1, at); p.setXYZ(i, at.x, at.y, at.z); }
    p.needsUpdate = true;
  }
}

/** A figure in a coat, for the one who comes with flowers. */
function visitor(): THREE.Group {
  const g = new THREE.Group(), coat = new THREE.MeshLambertMaterial({ color: 0x5a4a42 }), hair = new THREE.MeshLambertMaterial({ color: 0xb8b4ac }), skin = new THREE.MeshLambertMaterial({ color: 0xc8a48a }), boots = new THREE.MeshLambertMaterial({ color: 0x2a2624 }), scarf = new THREE.MeshLambertMaterial({ color: 0x9a3a34 });
  for (const k of [-0.1, 0.1]) rod(g, boots, v(k, 0, 0), v(k, 0.5, 0), 0.075, 0.08, 7);
  rod(g, coat, v(0, 0.4, 0), v(0, 1.05, 0), 0.27, 0.2, 10);
  rod(g, coat, v(0, 1.05, 0), v(0, 1.42, -0.06), 0.2, 0.19, 10);
  rod(g, scarf, v(0, 1.4, -0.06), v(0, 1.52, -0.07), 0.14, 0.1, 9);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 9), skin), back = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 9), hair);
  head.position.set(0, 1.63, -0.12);
  back.position.set(0, 1.655, -0.085);
  g.add(head, back);
  for (const k of [-1, 1]) { rod(g, coat, v(k * 0.2, 1.38, -0.06), v(k * 0.2, 1.1, -0.22), 0.07, 0.06, 7); rod(g, coat, v(k * 0.2, 1.1, -0.22), v(k * 0.06, 0.98, -0.42), 0.06, 0.05, 7); }
  const colors = [0xe8485a, 0xf2ead8, 0xf0b23a];
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.02 + (i % 5) * 0.022, f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshLambertMaterial({ color: colors[i % 3], emissive: colors[i % 3], emissiveIntensity: 0.25 })); f.position.set(Math.cos(a) * r, 1.16 + (i % 3) * 0.03, -0.46 + Math.sin(a) * r); g.add(f); }
  return g;
}

export class DomeView implements ActView {
  noise = 0;
  tint = 0;
  readonly unlit = true;
  private readonly act: DomeWork;
  private readonly inner = new THREE.Group();
  private readonly skin: THREE.MeshBasicMaterial;
  /** The new plates are cleaner than the rest, and lit from below. */
  private readonly metal = new THREE.MeshBasicMaterial({ map: insideTexture('steel').map });
  private readonly plates: THREE.Mesh[];
  private readonly outside: Outside;
  private readonly beams: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  private readonly stream: Stream;
  private readonly crane = new THREE.Group();
  private readonly load = new THREE.Group();
  private readonly spare: THREE.Mesh[] = [];
  private readonly eyes: THREE.Sprite[] = [];
  private readonly mark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly storks: THREE.Group[] = [];
  private readonly vera = visitor();
  private readonly farewell = new THREE.Group();

  constructor(private readonly kit: Kit) {
    const { scene, world: w, sky } = kit;
    this.act = w.act as DomeWork;
    sky.intensity = 1.1;
    sky.color.set(0x9cc4ac);
    sky.groundColor.set(0x3c5244);
    const steel = insideTexture('steel').map, xs = [...steps(-81, -15, 11), ...steps(-10, 10, 4), ...steps(15, 81, 11)], zs = [...steps(-128, -76, 11), -72.25, -67.75, -63.25, -58.75, ...steps(-54, 128, 34)];
    const inHole = (x: number, z: number) => Math.abs(x) < 10 && z > -72.25 && z < -58.75;
    const near = (x: number, y: number, z: number) => 1 / (1 + (Math.hypot(x, y - 85, z + 65) / 34) ** 2);
    // Green light on the steel around the hole. After the last plate only the lamps of the dome are left.
    this.skin = new THREE.MeshBasicMaterial({ map: steel, vertexColors: true });
    const roof = shell(xs, zs, true, (x, y, z) => { const k = near(x, y, z), s = Math.abs((x + 81) % 12) < 1 ? 0.7 : 1; return [(0.11 + k * 0.5) * s, (0.15 + k * 1.05) * s, (0.13 + k * 0.5) * s]; }, inHole);
    this.inner.add(new THREE.Mesh(roof, this.skin), new THREE.Mesh(gables(true, (x, y, z) => { const k = near(x, y, z) + 0.05; return [0.07 + k * 0.4, 0.1 + k * 0.8, 0.09 + k * 0.4]; }), this.skin));
    // Ribs of the arch, and the rails that the cranes hang from.
    const ribs = new THREE.Group(), iron = new THREE.MeshLambertMaterial({ color: 0x5e6a64 }), zr = steps(-126, 126, 26);
    for (let x = -78; x <= 78; x += 12) for (let i = 1; i < zr.length; i++) { const a = v(x, roofAt(zr[i - 1]) - 1.3, zr[i - 1]), b = v(x, roofAt(zr[i]) - 1.3, zr[i]); if (Math.abs(x) < 11 && a.z > -78 && a.z < -56) continue; rod(ribs, iron, a, b, 0.42, 0.42, 4); }
    for (const z of [-88, -54, -20, 20, 54, 88]) rod(ribs, iron, v(-80, roofAt(z) - 2.4, z), v(80, roofAt(z) - 2.4, z), 0.5, 0.5, 4);
    // The old shelter, small as a toy.
    const old = new THREE.MeshLambertMaterial({ color: 0x5c5a50 }), rust = new THREE.MeshLambertMaterial({ color: 0x5a4032 });
    for (const [sx, sy, sz, px, py, pz] of [[74, 34, 58, 0, 17, 4], [48, 52, 40, -4, 26, 0], [30, 62, 26, 10, 31, 2], [78, 18, 20, 0, 9, -32], [60, 22, 26, 4, 11, 46]] as const) box(ribs, old, [sx, sy, sz], [px, py, pz]);
    for (let i = 0; i < 9; i++) box(ribs, i % 2 ? rust : old, [3, 40 - i, 2], [-36 + i * 9, 20, -27 + (i % 2)]);
    for (let i = 0; i < 12; i++) rod(ribs, rust, v(-34 + i * 6, 53, -20), v(-34 + i * 6, 53, 20), 1.3, 1.3, 6);
    box(ribs, new THREE.MeshLambertMaterial({ color: 0x35382f }), [170, 1, 262], [0, -0.6, 0]);
    // Undersides and posts of the walkways, which the rooms do not have.
    for (const r of ROOMS_OF_DOME) {
      const [x0, z0, x1, z1] = r.at, n = r.stairs ? Math.round((x1 - x0) / 2) : 1;
      for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, y = floorOf(r, (a + b) / 2, z0); box(ribs, iron, [b - a, 0.25, z1 - z0], [(a + b) / 2, y - (r.stairs ? 0.62 : 0.3), (z0 + z1) / 2]); }
      if (!r.stairs) for (const [x, z] of [[x0 + 0.2, z0 + 0.2], [x1 - 0.2, z1 - 0.2]]) if (roofAt(z) > r.y + 4) rod(ribs, iron, v(x, r.y - 0.4, z), v(x, roofAt(z) - 1, z), 0.09, 0.09, 4);
    }
    // The crane box, and the frame with the plates.
    const [bx, bz] = CRANE, [px, pz] = STACK;
    box(ribs, MAT.yellow, [0.6, 1.5, 0.9], [bx + 0.9, 70.75, bz]);
    box(ribs, MAT.dark, [0.4, 0.2, 2.6], [px - 1.4, 78.2, pz]);
    this.inner.add(freeze(ribs));
    scene.add(this.inner);

    const metal = this.metal;
    const plateShape = new THREE.BoxGeometry(4.96, 0.22, 4.55);
    this.plates = SLOTS.map(([x, z]) => {
      const m = new THREE.Mesh(plateShape, metal), slope = Math.atan2(roofAt(z + 2.25) - roofAt(z - 2.25), 4.5);
      // Steeper than flat, so a plate is longer than its gap is deep.
      m.scale.z = 1 / Math.cos(slope);
      m.position.set(x, roofAt(z) - 0.1, z);
      m.rotation.x = -slope;
      m.userData.home = m.position.y;
      m.visible = false;
      scene.add(m);
      return m;
    });
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 2.2), metal); m.position.set(px - 0.6, 78.2 + i * 0.17, pz + 0.6); this.spare.push(m); scene.add(m); }

    this.outside = buildOutside();
    // Seen through the hole it stands a little higher than it is, so that the horizon looks in.
    this.outside.root.position.y = 26;
    this.outside.dome.visible = false;
    scene.add(this.outside.root);

    this.beams = SLOTS.map(([x, z]) => {
      const h = 60, m = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.1, h, 14, 1, true), beamMaterial(0x7dff8a, 0.2)), from = v(x * 0.4, 40, -14), to = v(x, roofAt(z) + 5, z);
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.scale.y = from.distanceTo(to) / h;
      m.quaternion.setFromUnitVectors(v(0, 1, 0), to.sub(from).normalize());
      scene.add(m);
      return m;
    });
    this.stream = new Stream(420, 0x9dffa6, 0.34, (s, k, out) => {
      const [x, z] = SLOTS[Math.floor(s * 997) % SLOTS.length], a = s * 40, r = (1 - k) * 16 + 1.5;
      out.set(x * k + Math.cos(a + k * 3) * r, 34 + (roofAt(z) + 6 - 34) * k ** 0.8, -10 + (z + 10) * k + Math.sin(a + k * 3) * r * 0.6);
    }, 0.16);
    scene.add(this.stream.points);

    // The bridge crane with its hook.
    const c = new THREE.Group();
    box(c, MAT.yellow, [2.2, 1.6, 2.2], [0, 0, 0]);
    this.crane.add(freeze(c));
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 5).translate(0, -0.5, 0), MAT.dark);
    rope.name = 'rope';
    this.crane.add(rope, this.load);
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(plateShape, metal); m.position.y = -0.3 * i; this.load.add(m); }
    scene.add(this.crane);
    this.mark = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.85, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, depthWrite: false, opacity: 0.7 }));
    scene.add(this.mark);

    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996, r = 7 + (i % 9) * 3.2, colors = [0xff5a1e, 0x5cff3a, 0xffc060, 0x8ad0ff], e = [-1, 1].map((k) => { const h = halo(colors[i % 4], 0.5 + (i % 3) * 0.12); h.position.set(Math.cos(a) * r + k * 0.16 * -Math.sin(a), 77.6 + ((i * 7) % 11) * 0.8, -65 + Math.sin(a) * r + k * 0.16 * Math.cos(a)); return h; });
      // Those of the Likhos are single.
      for (const h of i % 4 === 0 ? e.slice(0, 1) : e) { h.visible = false; h.userData.late = 3.4 + (i % 13) * 0.32; this.eyes.push(h); scene.add(h); }
    }

    // The last picture: storks, the sign of the town, and who stands there.
    const wing = new THREE.MeshLambertMaterial({ color: 0xf4efe4, emissive: 0x6a6258, side: THREE.DoubleSide }), tip = new THREE.MeshLambertMaterial({ color: 0x24211e, side: THREE.DoubleSide }), beak = new THREE.MeshLambertMaterial({ color: 0xd04a28 });
    for (let i = 0; i < 15; i++) {
      const g = new THREE.Group();
      rod(g, wing, v(0, 0, 0.5), v(0, 0, -0.4), 0.12, 0.16, 6);
      rod(g, wing, v(0, 0, -0.4), v(0, 0.05, -1), 0.07, 0.05, 5);
      rod(g, beak, v(0, 0.05, -1), v(0, 0, -1.45), 0.04, 0.01, 4);
      rod(g, beak, v(0, 0, 0.5), v(0, -0.05, 1.3), 0.03, 0.02, 4);
      for (const k of [-1, 1]) { const arm = new THREE.Group(), a = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.55).rotateX(-Math.PI / 2), wing), b = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5).rotateX(-Math.PI / 2), tip); a.position.x = k * 0.55; b.position.x = k * 1.32; arm.add(a, b); arm.name = k < 0 ? 'l' : 'r'; g.add(arm); }
      this.storks.push(g);
      this.farewell.add(g);
    }
    const sign = freeze(stele());
    sign.position.set(-270, 0, -426);
    sign.rotation.y = Math.PI * 0.86;
    // In front of the flowers, and looking at them.
    this.vera.position.set(0.5, 0, 2.05);
    sign.add(this.vera);
    this.farewell.add(sign);
    this.farewell.visible = false;
    scene.add(this.farewell);
  }

  cue(name: string): number {
    const { effects: fx, world: w } = this.kit, me = { x: w.x, y: w.y + 1.4, z: w.z };
    if (name === 'breath') { for (const [i, [x, z]] of SLOTS.entries()) if (!this.act.closed[i]) fx.burst({ x, y: roofAt(z) - 4, z }, 9, 0x9dffa6, 7, 0.09, 0.8, 0); return 0.7; }
    if (name === 'plate') { fx.burst({ ...me, y: w.y + 5 }, 40, 0xffd080, 6, 0.05, 0.9); return 0.8; }
    if (name === 'rivet') { fx.burst({ ...me, y: w.y + 4 }, 26, 0xffe0a0, 4, 0.035, 0.7); return 0.3; }
    if (name === 'bolt') { fx.burst({ ...me, y: w.y + 3 }, 16, 0xffe0a0, 3, 0.035, 0.6); return 0.3; }
    if (name === 'crane') { fx.burst(me, 26, 0x9ad0ff, 5, 0.04, 0.5); return 0.5; }
    if (name === 'knock' || name === 'closed') return 0.5;
    return 0;
  }

  update(dt: number, time: number, camera: THREE.PerspectiveCamera): void {
    const { act, kit: { world: w, scene, sky, sun, city } } = this, open = 1 - act.plates / 12, fog = scene.fog as THREE.FogExp2;
    if (act.film) { this.film(act.film.time, time, camera); return; }
    // Between the static of the radio and the quiet after it.
    this.noise = act.confessing >= 0 && act.knocked < 0 ? 0.42 : Math.max(0, this.noise - dt);
    const lit = act.done < 0 ? 1 : 1 - rise(act.done, 0, 2.5), pulse = act.burst < 0.8 ? 1 + 3.4 * (1 - act.burst / 0.8) : act.breath < WORK.warn && act.stage < 5 ? 1 + 0.8 * Math.sin(time * 24) * (1 - act.breath / WORK.warn) : 1;
    const shine = (0.3 + 0.7 * open) * lit * (0.85 + 0.15 * pulse);
    this.skin.color.setRGB(0.12 + shine * 0.9, 0.14 + shine * 0.95, 0.15 + shine * 0.9);
    this.metal.color.setRGB(0.3 + shine * 0.5, 0.34 + shine * 0.85, 0.34 + shine * 0.55).multiplyScalar(0.12 + 0.88 * lit);
    sky.intensity = 0.3 + 0.8 * lit * (0.55 + 0.45 * open);
    sun.intensity = 0;
    fog.density = 0.0032;
    fog.color.setRGB(0.012 + 0.02 * open * lit, 0.02 + 0.055 * open * lit, 0.018 + 0.03 * open * lit);
    city.visible = true;
    this.beams.forEach((m, i) => { m.visible = !act.closed[i]; m.material.uniforms.power.value = 0.13 * pulse; m.material.uniforms.time.value = time % 1000; });
    this.stream.points.visible = open > 0.01;
    this.stream.update(time);
    (this.stream.points.material as THREE.PointsMaterial).opacity = 0.25 + 0.6 * open;
    this.outside.root.visible = open > 0;
    this.outside.sky.uniforms.low.value.setRGB(0.5, 0.42, 0.36);
    this.outside.sky.uniforms.high.value.setRGB(0.12, 0.18, 0.26);
    this.outside.sky.uniforms.shine.value = 0.2;

    this.plates.forEach((m, i) => {
      const working = act.riveting === i || (i === LAST && act.carrying > 0 && act.plates === 11 && act.bolts > 0), on = act.closed[i];
      m.visible = on || working;
      m.position.y = m.userData.home - (on ? 0 : i === LAST ? 0.4 * (1 - act.bolts / 4) : 1.6 * (1 - act.rivet));
    });
    this.spare.forEach((m, i) => { m.visible = act.crane >= 1 && i < Math.ceil((12 - act.plates - act.carrying) / 2); });
    // The crane follows the player with what hangs on it.
    const up = act.crane < 0 ? 0 : rise(act.crane, 0, 1), want = act.crane < 1 ? v(CRANE[0] - 8 - up * 40, 92, -70 + up * 12) : v(w.x + 0.5, 100, w.z - 0.5);
    want.y = roofAt(want.z) - 2;
    this.crane.position.lerp(want, this.crane.position.lengthSq() < 1 ? 1 : Math.min(1, dt * 2.6));
    const drop = act.carrying ? Math.max(1.5, this.crane.position.y - (w.y + 5.4)) : 2.2;
    this.crane.getObjectByName('rope')!.scale.y = drop;
    this.load.visible = act.carrying > 0 && act.riveting < 0 && !(act.plates === 11 && act.bolts > 0);
    this.load.position.y = -drop;
    this.load.rotation.y = Math.sin(time * 0.7) * 0.25;
    this.load.children[1].visible = act.carrying > 1;
    const show = act.crane >= 1 && act.done < 0 && act.riveting < 0 && (act.homing < 0 || act.knocked >= 7), at = act.carrying ? SLOTS[Math.max(0, act.slot)] : STACK;
    this.mark.visible = show;
    this.mark.position.set(at[0], 78.05, at[1]);
    this.mark.material.opacity = 0.45 + 0.3 * Math.sin(time * 5);
    for (const e of this.eyes) { e.visible = act.done > e.userData.late && Math.sin(time * 0.8 + e.userData.late * 9) > -0.97; e.material.opacity = Math.min(1, (act.done - e.userData.late) * 1.4) * 0.9; }
  }

  /** From the roof backwards over the land, down to the sign of the town. */
  private film(t: number, time: number, camera: THREE.PerspectiveCamera): void {
    const { kit: { scene, sky, sun, city }, outside } = this, fog = scene.fog as THREE.FogExp2;
    this.noise = 0;
    this.inner.visible = city.visible = this.stream.points.visible = this.crane.visible = this.mark.visible = false;
    for (const m of [...this.beams, ...this.plates, ...this.spare, ...this.eyes]) m.visible = false;
    outside.root.visible = outside.dome.visible = this.farewell.visible = true;
    outside.root.position.y = 0;
    outside.green(rise(t, 4, 24));
    const morning = rise(t, 1, 16);
    outside.sky.uniforms.low.value.setRGB(1.2, 0.56 + morning * 0.14, 0.26 + morning * 0.2);
    outside.sky.uniforms.high.value.setRGB(0.2 + morning * 0.12, 0.34 + morning * 0.16, 0.56 + morning * 0.18);
    outside.sky.uniforms.shine.value = 1;
    fog.density = 0.00052;
    fog.color.setRGB(0.9, 0.52, 0.32);
    sky.color.set(0xb8cce0);
    sky.groundColor.set(0x6a6448);
    sky.intensity = 1.5;
    sun.color.set(0xffc890);
    sun.intensity = 2.6;
    sun.position.set(760, 190, -520);
    sun.target.position.set(0, 0, 0);
    sun.target.updateMatrixWorld();
    // Where the camera is, and what it looks at.
    const path = new THREE.CatmullRomCurve3([v(-34, 132, -108), v(-110, 210, -190), v(-240, 290, -360), v(-330, 190, -520), v(-296, 34, -476), v(-279.5, 4.4, -441)], false, 'centripetal');
    const k = rise(t, -3, 24), look = v(0, 60, 0).lerp(v(-226, 20, -380), rise(t, 15, 25));
    camera.position.copy(path.getPoint(k));
    camera.lookAt(look);
    camera.updateMatrixWorld();
    this.storks.forEach((g, i) => {
      const row = Math.ceil(i / 2) * (i % 2 ? 1 : -1), s = time * 9 + i * 0.3;
      g.position.set(-560 + t * 17 - Math.abs(row) * 3.4, 118 + Math.sin(time + i) * 1.2 - t * 2.2, -470 + row * 3.2 + t * 3.4);
      g.rotation.set(0, -Math.PI / 2 - 0.2, 0);
      g.scale.setScalar(1.7);
      const flap = Math.sin(s * 0.55) * (Math.sin(time * 0.6 + i) > -0.2 ? 0.5 : 0.08);
      g.getObjectByName('l')!.rotation.z = -flap;
      g.getObjectByName('r')!.rotation.z = flap;
    });
    // She bends down with the flowers, and stands up again.
    const bow = rise(t, 24, 26) * (1 - rise(t, 28.5, 31));
    this.vera.rotation.x = -bow * 0.6;
  }
}

export class RunView implements ActView {
  noise = 0;
  tint = 0;
  readonly unlit: boolean = false;
  private readonly act: LastRun;
  private readonly crack: THREE.Mesh[];
  private readonly wall: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly heat = new THREE.PointLight(0xffc840, 0, 40);
  private readonly falls = new Map<number, { rock: THREE.Mesh; mark: THREE.Mesh }>();
  private readonly rain: Stream;
  private readonly wild = new THREE.Group();
  private readonly outside: Outside;
  private readonly facade: THREE.Group;
  private readonly shards: { m: THREE.Mesh; v: THREE.Vector3; r: THREE.Vector3 }[] = [];
  private readonly fire: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly hands = new THREE.Group();
  private readonly look = { yaw: 0, pitch: 0, set: false };
  private bang = false;
  /** Where the middle of the dome is, seen from the yard. */
  private readonly middle = v(-236, 0, -12);

  constructor(private readonly kit: Kit) {
    const { scene, world: w } = kit;
    this.act = w.act as LastRun;
    const stone = new THREE.MeshLambertMaterial({ map: insideTexture('burnt').map, emissive: 0x141210 });
    // The wall behind the Foot, in two halves with a jagged seam.
    this.crack = [-1, 1].map((k) => {
      const s = new THREE.Shape([[k * 2.1, -0.1], [k * 2.1, 3.7], [0.15, 3.7], [-0.25, 2.8], [0.3, 2.1], [-0.2, 1.4], [0.25, 0.7], [-0.1, -0.1]].map(([x, y]) => new THREE.Vector2(x, y)));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }).translate(0, 0, -0.2), stone);
      const uv = m.geometry.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
      m.position.set(30, 6.4, 8);
      m.rotation.y = -Math.PI / 2;
      m.userData.side = k;
      scene.add(m);
      return m;
    });
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40, 1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 } },
      vertexShader: 'varying vec3 w; void main() { w = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
      fragmentShader: `varying vec3 w; uniform float time; void main() { float n = sin(w.x * 1.3 + time * 7.0 + sin(w.y * 2.1 - time * 5.0)) * sin(w.y * 1.9 + time * 6.0 + w.z) * 0.5 + 0.5;
        gl_FragColor = vec4(mix(vec3(2.2, 1.35, 0.25), vec3(3.2, 2.8, 1.8), n), 0.96); }`,
    }));
    scene.add(this.wall, this.heat);
    this.rain = new Stream(240, 0xa8e0c0, 0.09, (s, k, out) => { const a = (s * 7919) % 1, b = (s * 104729) % 1; out.set(70 + a * 36, 6.3 + k * 4.7, 50 + b * 30); }, 0.34);
    scene.add(this.rain.points);

    // A year in which nobody is left to cut anything down.
    const bark = MAT.bark, leaf = new THREE.MeshLambertMaterial({ color: 0x35522a, emissive: 0x0a1206, flatShading: true }), fern = new THREE.MeshLambertMaterial({ color: 0x46662e, emissive: 0x0a1206, side: THREE.DoubleSide }), rnd = (n: number) => Math.abs(Math.sin(n * 91.7) * 4371.3) % 1;
    const still = new THREE.Group();
    const tree = (x: number, z: number, y: number, high: number, n: number) => {
      rod(still, bark, v(x, y - 0.1, z), v(x + rnd(n) * 0.5 - 0.25, y + high, z + rnd(n + 1) * 0.5 - 0.25), 0.17, 0.07, 6);
      for (let i = 0; i < 11; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24 + rnd(n + i) * 0.26, 0), leaf); c.position.set(x + (rnd(n + i * 3) - 0.5) * 1.7, y + high * (0.7 + (i % 5) * 0.075), z + (rnd(n + i * 5) - 0.5) * 1.7); c.rotation.set(i, i * 2, 0); c.scale.y = 0.7; still.add(c); }
    };
    const { floorAt } = { floorAt: (x: number, z: number) => w.terrain.floorAt(x, z) };
    for (let i = 0; i < 17; i++) tree(i % 2 ? -199.4 : -196.6, 27 + i * 3.7, 10, 2.5 + rnd(i) * 0.6, i);
    for (let i = 0; i < 260; i++) { const x = -199.8 + rnd(i) * 3.6, z = 23 + rnd(i + 0.5) * 66, f = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.5 + rnd(i * 2) * 0.5).translate(0, 0.28, 0), fern); f.position.set(x, 10, z); f.rotation.set(0.35, rnd(i * 3) * 6, 0); still.add(f); }
    for (let i = 0; i < 9; i++) { const x = -190 - rnd(i * 7) * 80, z = 110 + rnd(i * 11) * 40; if (w.level.inside!.roomAt(x, z)) tree(x, z, floorAt(x, z), 5 + rnd(i) * 3, i * 13); }
    this.wild.add(freeze(still));
    scene.add(this.wild);

    this.outside = buildOutside();
    this.outside.root.position.copy(this.middle);
    // The forest here is in the way of nothing: the yard lies between the hall and the channel.
    scene.add(this.outside.root);
    const f = new THREE.Group(), plaster = new THREE.MeshLambertMaterial({ color: 0x8c8474 }), pane = new THREE.MeshLambertMaterial({ color: 0x33383a, emissive: 0x2a2410 });
    const part = (x0: number, x1: number, y0: number, y1: number) => box(f, plaster, [x1 - x0, y1 - y0, 0.5], [(x0 + x1) / 2, (y0 + y1) / 2, 163.6]);
    part(-420, -272.2, 0, 30); part(-267.8, -120, 0, 30); part(-272.2, -267.8, 4, 30);
    for (let x = -414; x < -124; x += 12) box(f, pane, [7, 11, 0.7], [x, 17, 163.6]);
    this.facade = freeze(f);
    scene.add(this.facade);

    this.fire = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 26), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, power: { value: 1 } },
      vertexShader: 'varying vec3 p; varying vec3 n; varying vec3 e; void main() { p = position; vec3 q = position * (1.0 + 0.08 * sin(position.x * 9.0 + position.y * 7.0) * sin(position.z * 8.0)); vec4 m = modelViewMatrix * vec4(q, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: `varying vec3 p; varying vec3 n; varying vec3 e; uniform float time; uniform float power;
        void main() { float a = sin(p.x * 9.0 + time * 1.4 + sin(p.y * 11.0 - time * 2.2) * 1.6) * sin(p.z * 10.0 + p.y * 5.0 - time) * 0.5 + 0.5, face = max(0.0, dot(n, e));
        vec3 c = mix(vec3(0.9, 0.16, 0.01), vec3(2.3, 1.25, 0.2), a * 0.6 + face * 0.4); gl_FragColor = vec4(c * power, smoothstep(0.0, 0.35, face)); }`,
    }));
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 90, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1.1), transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.fire.position.copy(this.middle);
    this.ring.position.copy(this.middle).setY(6);
    this.fire.visible = this.ring.visible = false;
    scene.add(this.fire, this.ring);
    const silver = new THREE.MeshLambertMaterial({ color: 0x9aa09e, side: THREE.DoubleSide }), concrete = new THREE.MeshLambertMaterial({ color: 0x5c564a });
    for (let i = 0; i < 150; i++) {
      const plate = i % 3 > 0, size = 4 + rnd(i) * 15, m = new THREE.Mesh(plate ? new THREE.BoxGeometry(size, 0.6, size * (0.5 + rnd(i + 3) * 0.5)) : new THREE.IcosahedronGeometry(size * 0.35, 0), plate ? silver : concrete), z = (rnd(i + 7) - 0.5) * 230, x = (rnd(i + 9) - 0.5) * 150;
      m.position.set(this.middle.x + x, roofAt(z) * (0.4 + rnd(i + 2) * 0.6), this.middle.z + z);
      m.visible = false;
      scene.add(m);
      this.shards.push({ m, v: v(x * (0.4 + rnd(i) * 0.7), 36 + rnd(i + 4) * 84, z * 0.5 + 26 * (rnd(i + 5) + 0.2)), r: v(rnd(i) * 3 - 1.5, rnd(i + 1) * 3 - 1.5, rnd(i + 2) * 3 - 1.5) });
    }
    // The hands of the armour, against the light.
    const black = new THREE.MeshBasicMaterial({ color: 0x120d06, fog: false, transparent: true });
    for (const k of [-1, 1]) {
      const g = new THREE.Group();
      rod(g, black, v(k * 0.44, -0.62, -0.1), v(k * 0.2, -0.2, -0.62), 0.1, 0.07, 9);
      box(g, black, [0.13, 0.14, 0.06], [k * 0.19, -0.13, -0.64], [0, 0, k * -0.2]);
      for (let i = 0; i < 4; i++) rod(g, black, v(k * (0.24 - i * 0.034), -0.07, -0.64), v(k * (0.27 - i * 0.045), 0.06 + (i % 3) * 0.015, -0.66), 0.016, 0.013, 6);
      rod(g, black, v(k * 0.13, -0.15, -0.64), v(k * 0.06, -0.06, -0.65), 0.018, 0.014, 6);
      this.hands.add(g);
    }
    this.hands.visible = false;
    scene.add(this.hands);
  }

  cue(name: string, at?: P): number {
    const { effects: fx, world: w } = this.kit, me = { x: w.x, y: w.y + 1.2, z: w.z };
    const far = at ? Math.hypot(at.x - w.x, at.z - w.z) : 0;
    if (name === 'split') { fx.burst(at!, 90, 0x8a8478, 5, 0.12, 2, 5, { x: -2, y: 1, z: 0 }); return 1.6; }
    if (name === 'fall') { fx.burst(at!, 18, 0x8a8478, 4, 0.12, 0.9, 6, { x: 0, y: 1.6, z: 0 }); return 0.9 * Math.max(0, 1 - far / 16); }
    if (name === 'mute') { fx.burst(at!, 10, 0x9fc8d8, 2, 0.08, 0.9, 2); return 0; }
    if (name === 'crack') { fx.burst({ ...at!, y: at!.y - 0.2 }, 5, 0x9a9484, 1, 0.07, 1.2, 9); return 0; }
    if (name === 'ember') { fx.burst(me, 30, 0xffb040, 7, 0.05, 0.6, 0); return 0.4; }
    if (name === 'hush') { fx.burst(me, 30, 0x9fe8ff, 6, 0.05, 0.8, 0); return 0; }
    if (name === 'jump') return 1.4;
    return 0;
  }

  update(dt: number, time: number, camera: THREE.PerspectiveCamera): void {
    const { act, kit: { world: w, scene, sky, sun, city } } = this, fog = scene.fog as THREE.FogExp2, film = act.film?.time ?? -1;
    const split = rise(w.door.open, 0, 1);
    for (const m of this.crack) { const k = m.userData.side as number; m.position.z = 8 + k * split * 1.7; m.rotation.x = -split * 0.12; m.position.y = 6.4 - split * 0.5; m.visible = act.progress < 40; }
    // The light, a wall that comes along the corridors.
    const f = along(Math.max(0, act.front)), seen = act.open && act.outside < 0 && act.front > 1;
    this.wall.visible = seen;
    this.wall.position.set(f.x, w.y + 4, f.z);
    this.wall.rotation.y = Math.atan2(f.dx, f.dz);
    this.wall.material.uniforms.time.value = time % 1000;
    this.heat.position.set(f.x + f.dx * 3, w.y + 2, f.z + f.dz * 3);
    this.heat.intensity = seen ? 260 : 0;
    const frozen = act.on.minute > 0;
    this.tint = film >= 0 ? 0 : act.heat ** 2 * 0.42;
    this.noise = act.open || film >= 0 ? 0 : act.clock > 9 ? 0.4 : 0.15;
    const ids = new Set<number>();
    for (const p of act.falls) {
      ids.add(p.id);
      let g = this.falls.get(p.id);
      if (!g) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(p.size, 0), MAT.concrete), mark = new THREE.Mesh(new THREE.CircleGeometry(RUN.fall.near * 0.8, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, opacity: 0 }));
        mark.position.set(p.x, p.y + 0.06, p.z);
        this.falls.set(p.id, (g = { rock, mark }));
        scene.add(rock, mark);
      }
      const k = Math.max(0, 1 + p.time / 0.45);
      g.rock.position.set(p.x, p.time < 0 ? p.y + p.size * 0.5 + (p.from - p.y) * (1 - k * k) : p.y + p.size * 0.45, p.z);
      g.rock.rotation.set(p.id + Math.min(0, p.time) * 5, p.id * 2, Math.min(0, p.time) * 3);
      (g.mark.material as THREE.MeshBasicMaterial).opacity = p.time < 0 ? 0.55 * (1 + p.time / RUN.fall.warn) : 0.35;
    }
    for (const [id, { rock, mark }] of this.falls) if (!ids.has(id)) { scene.remove(rock, mark); rock.geometry.dispose(); mark.geometry.dispose(); this.falls.delete(id); }
    this.rain.points.visible = act.progress > MARKS[2] && act.progress < MARKS[6];
    if (this.rain.points.visible && !frozen) this.rain.update(time);
    this.wild.visible = act.progress > MARKS[11] - 60 && act.progress < MARKS[16];

    const open = w.z > 146 && w.x < -230, out = act.outside >= 0 || film >= 0;
    this.outside.root.visible = this.facade.visible = open;
    if (!open) { fog.density = 0.0135; fog.color.set(0x0b0c0d); sky.intensity = 0.36; sun.intensity = 0; return; }
    // Outside it is neither day nor night.
    const k = out ? 1 : 0.5;
    sky.intensity = 0.36 + 0.9 * k;
    sky.color.set(0xd0c890);
    sky.groundColor.set(0x5a4a2a);
    sun.intensity = 1.6 * k;
    sun.color.set(0xffd070);
    sun.position.set(-520, 190, 420);
    sun.target.position.set(-250, 0, 60);
    sun.target.updateMatrixWorld();
    fog.density = 0.0009;
    fog.color.setRGB(0.42, 0.28, 0.08);
    const s = this.outside.sky.uniforms;
    s.low.value.setRGB(0.8, 0.47, 0.1);
    s.high.value.setRGB(0.24, 0.24, 0.13);
    s.shine.value = 0;
    if (film < 0) return;
    this.finish(film, dt, time, camera, city);
  }

  private finish(t: number, dt: number, time: number, camera: THREE.PerspectiveCamera, city: THREE.Group): void {
    const { kit: { world: w, effects: fx }, look, middle } = this;
    if (!look.set) { look.set = true; look.yaw = w.yaw; look.pitch = w.pitch; }
    // Turned round slowly, whether the player wants it or not.
    const to = Math.atan2(-(middle.x - w.x), -(middle.z - w.z)), k = rise(t, 0.6, 5), d = Math.atan2(Math.sin(to - look.yaw), Math.cos(to - look.yaw));
    const tremble = t > 7 ? Math.min(0.012, (t - 7) * 0.002) : 0;
    camera.position.set(w.x, w.y + 1.75, w.z);
    camera.rotation.set(look.pitch + (0.17 - look.pitch) * k + (Math.random() - 0.5) * tremble, look.yaw + d * k + (Math.random() - 0.5) * tremble, 0, 'YXZ');
    camera.updateMatrixWorld();
    const { dome, skin } = this.outside, swell = rise(t, 4.6, 7);
    dome.scale.set(1 + swell * 0.12, 1 + swell * 0.22 + Math.sin(t * 2.4) * 0.012, 1 + swell * 0.09);
    skin.emissive.setRGB(1, 0.62, 0.12).multiplyScalar(swell ** 2 * 1.5);
    const burst = t - 7;
    dome.visible = burst < 0;
    this.fire.visible = this.ring.visible = burst > 0;
    if (burst > 0) {
      if (!this.bang) { this.bang = true; fx.flash({ x: w.x, y: w.y + 8, z: w.z - 6 }, 0xffe0a0, 900); }
      const r = 60 + 210 * (1 - Math.exp(-burst * 0.36));
      this.fire.scale.set(r, r * 1.12, r);
      this.fire.position.y = 20 + burst * 14;
      this.fire.material.uniforms.time.value = time % 1000;
      this.ring.scale.setScalar(40 + burst * burst * 26 + burst * 60);
      for (const { m, v: speed, r: spin } of this.shards) { m.visible = true; speed.y -= 13 * dt; m.position.addScaledVector(speed, dt); m.rotation.x += spin.x * dt; m.rotation.y += spin.y * dt; }
      this.facade.visible = burst < 1.6;
      city.visible = true;
    }
    // The hands come up in front of the face. Then only their outline is left.
    this.hands.visible = t > 10.5 && t < 19;
    this.hands.position.copy(camera.position);
    this.hands.quaternion.copy(camera.quaternion);
    this.hands.translateY(-0.55 * (1 - rise(t, 10.5, 13)));
  }
}

export const viewOf = (kit: Kit): ActView => { const { act } = kit.world.level.source; return act === 'defence' ? new DefenceView(kit) : act === 'dome' ? new DomeView(kit) : new RunView(kit); };
