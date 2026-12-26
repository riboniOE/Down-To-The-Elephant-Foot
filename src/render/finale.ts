/** Pictures of the last chapters: whatever the rooms and the creatures do not show by themselves. */
import * as THREE from 'three';
import { CHARGES, LIGHT, MIRROR, ON_STAIRS, ROPES, SIX } from '../level/defence';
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
import { Phantom, SHIFT } from './ghosts';
import { operator, operatorWoman } from './ghostShapes';
import { buildSpirits } from './spirits';
import { insideTexture } from './insideTextures';
import { rigOf } from './creatures';
import { buildMeadow, buildStork } from './meadow';
import { SIGN, WHEEL, buildOutside, buildings, gables, shell, steps, type Outside } from './outside';
import { vera } from './people';
import { setOut } from './air';
import { NOISE, skinOf } from './sculpt';
import { buildWild } from './wild';
import { MAT, box, boxcar, fireEngine, freeze, glow, rod, transformer, truck, v } from './scenery';
import { Blast, buildHands } from './blast';
import { buildBlockFour } from '../level/blockFour';
import { block, middle, type Prism, type Slope, type Surface } from '../level/shapes';
import { surfaceMaterials } from './textures';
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
  /** The six friends of Vera wait where the note is, and at the end on the stairs. */
  private readonly six = buildSpirits();
  private readonly leaving = Array.from({ length: 5 }, (_, i) => ({ ghost: new Phantom(i % 3 === 1 ? operatorWoman : operator, SHIFT, i * 2.1), late: i * 1.5 }));
  private readonly mirror = { scene: new THREE.Scene(), likho: new Likho(), target: new THREE.WebGLRenderTarget(512, 288), sheet: new THREE.Mesh() as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>, trail: [] as { t: number; x: number; z: number; yaw: number; moving: boolean }[], on: false };
  private readonly ropes: THREE.Group[];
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
      // Sticks of explosive in a frame, tied together with tape, with wires and a clock.
      for (const k of [-0.24, -0.12, 0, 0.12, 0.24]) for (const [dy, dz] of [[0, 0.06], [0.11, 0.005], [0, -0.06]]) { rod(g, MAT.red, v(k, 0.74 + dy, dz - 0.2), v(k, 0.74 + dy, dz + 0.2), 0.055, 0.055, 9); rod(g, MAT.steel, v(k, 0.74 + dy, dz + 0.2), v(k, 0.74 + dy, dz + 0.215), 0.03, 0.03, 7); }
      for (const z0 of [-0.12, 0.1]) box(g, MAT.dark, [0.64, 0.25, 0.035], [0, 0.79, z0]);
      box(g, MAT.steel, [0.7, 0.03, 0.46], [0, 0.665, 0]);
      box(g, MAT.dark, [0.26, 0.13, 0.17], [0, 0.975, 0.02], [-0.25, 0, 0]);
      for (let i = 0; i < 5; i++) { const k = -0.24 + i * 0.12, mid = v(k * 0.8, 0.95 + (i % 2) * 0.05, 0.26); rod(g, i % 2 ? MAT.yellow : MAT.red, v(k * 0.4, 0.97, 0.08), mid, 0.008, 0.008, 4); rod(g, i % 2 ? MAT.yellow : MAT.red, mid, v(k, 0.76, 0.27), 0.008, 0.008, 4); }
      for (const kx of [-0.3, 0.3]) for (const kz of [-0.18, 0.18]) rod(g, MAT.steel, v(kx * 1.25, 0, kz * 1.5), v(kx, 0.66, kz), 0.018, 0.018, 6);
      root.add(freeze(g));
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.01), glow(0xff3018, 2)), shine = halo(0xff3018, 0.42);
      led.position.set(0, 0.99, 0.107);
      led.rotation.x = -0.25;
      shine.position.set(0, 1, 0.14);
      root.add(led, shine);
      root.position.set(x, y, z);
      scene.add(root);
      return { root, led, shine };
    });
    for (const f of [...this.leaving.map((l) => l.ghost), ...this.six]) scene.add(f.root);
    // The holes that the team has blown into the ceilings, and what they come down on.
    this.ropes = ROPES.map(([x, z]) => {
      const root = new THREE.Group(), g = new THREE.Group(), y = w.terrain.floorAt(x, z, w.level.inside!.roomAt(x, z)!.y + 1), top = w.level.inside!.roomAt(x, z)!.top, edge = new THREE.Shape();
      for (let i = 0; i < 17; i++) { const a = (i / 17) * 6.283, r = 0.72 + ((i * 7) % 5) * 0.075; if (i) edge.lineTo(Math.cos(a) * r, Math.sin(a) * r); else edge.moveTo(r, 0); }
      const hole = new THREE.Mesh(new THREE.ShapeGeometry(edge).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x020303, side: THREE.DoubleSide }));
      hole.position.y = top - y - 0.03;
      for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.86; rod(g, MAT.rust, v(Math.cos(a) * r, top - y, Math.sin(a) * r), v(Math.cos(a) * (0.5 + (i % 3) * 0.1), top - y - 0.18 - (i % 4) * 0.09, Math.sin(a) * 0.6), 0.014, 0.014, 4); }
      for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.35 + (i % 5) * 0.24; box(g, MAT.concrete, [0.12 + (i % 3) * 0.1, 0.1 + (i % 2) * 0.07, 0.14], [Math.cos(a) * r, 0.05, Math.sin(a) * r], [i, i * 2, i * 0.5]); }
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, top - y - 0.25, 6), MAT.dark);
      rope.position.y = (top - y) / 2 + 0.1;
      root.add(hole, freeze(g), rope);
      root.position.set(x, y, z);
      root.visible = false;
      scene.add(root);
      return root;
    });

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
    // A rope hangs from the moment the wave comes.
    this.ropes.forEach((r, i) => { r.visible = act.torn > i || (act.wave === i && act.set); });
    // The shift goes home, up the corridor and past the player.
    this.leaving.forEach(({ ghost, late }) => {
      const { root } = ghost, t = w.time - late, k = act.stage === 0 && t > 0 ? rise(t, 0, 1) * (1 - rise(t, 8, 11)) : 0;
      if (k <= 0.01) { ghost.power(0, time); return; }
      const z = 12.4 - t * 1.7;
      root.position.set(MIRROR.from[0] + 20 + (late % 3 ? 0.55 : -0.55), w.terrain.floorAt(89, z, 6.4), z);
      root.rotation.y = 0;
      ghost.arm(-1.1);
      ghost.power(k * 0.75 * rise(Math.hypot(root.position.x - w.x, z - w.z), 0.6, 2), time, w);
    });

    this.six.forEach((ghost, i) => {
      const { root } = ghost, last = act.stage > 5, [x, z] = (last ? ON_STAIRS : SIX)[i], far = Math.hypot(x - w.x, z - w.z), shown = last ? rise(act.opened, 1.5, 4) : act.stage < 2 ? rise(act.mirrored, 5, 7) : 0;
      root.position.set(x, w.terrain.floorAt(x, z, 8), z);
      // They look after whoever passes.
      root.rotation.y = Math.atan2(x - w.x, z - w.z);
      // On a step there is no level place for a shine.
      ghost.uniforms.pool.value = last ? 0 : 1;
      ghost.reach(last ? 0.5 * (1 - rise(far, 1.5, 4)) : 0);
      ghost.power(shown * 0.85 * (0.35 + 0.65 * rise(far, 0.4, 1.8)), time, w);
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
      const m: Monster = { id: 1, kind: 'likho', x: p.x - Math.sin(p.yaw) * ahead, z: p.z - Math.cos(p.yaw) * ahead, y: 6.36, yaw: p.yaw + Math.PI, hp: 1, full: 1, state: 'idle', timer: 0, cooldown: 0, moving: p.moving };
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
  private readonly six = buildSpirits();
  private readonly outside: Outside;
  private readonly beams: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  private readonly stream: Stream;
  private readonly crane = new THREE.Group();
  private readonly load = new THREE.Group();
  private readonly spare: THREE.Mesh[] = [];
  private readonly eyes: THREE.Sprite[] = [];
  private readonly mark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly storks: ReturnType<typeof buildStork>[] = [];
  private readonly vera = rigOf(vera, skinOf(0xffffff, 120, 0.002));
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
    // Every plate has a shade of its own, water has run down over them, and dark seams lie between them.
    this.skin.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= vec3(0.34, 0.36, 0.36) * (0.8 + 0.4 * soft3(vAt * 2.7));').replace('#include <common>', `#include <common>\nvarying vec3 vAt; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 q = vec2(vAt.x, abs(vAt.x) > 80.9 ? vAt.y : vAt.z * 0.72 - vAt.y * 0.7 * sign(vAt.z)); vec2 cell = floor(q / vec2(4.0, 2.6)), f = abs(fract(q / vec2(4.0, 2.6)) - 0.5) * vec2(4.0, 2.6);
        float own = hash3(vec3(cell, 3.0)), fine = smoothstep(0.7, 0.1, fwidth(q.x) + fwidth(q.y)), seam = smoothstep(0.07, 0.02, min(2.0 - f.x, 1.3 - f.y)) * fine, run = soft3(vec3(q.x * 1.7, q.y * 0.07, 1.0)) * soft3(vec3(q * 0.12, 7.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.34))) * vec3(0.9, 1.15, 0.95), 0.25) * (0.93 + 0.5 * (own - 0.5) * (0.3 + 0.7 * fine)) * (1.0 - seam * 0.65) * (1.12 - run * 1.1); }`);
    };
    const roof = shell(xs, zs, true, (x, y, z) => { const k = near(x, y, z), s = Math.abs((x + 81) % 12) < 1 ? 0.7 : 1; return [(0.11 + k * 0.5) * s, (0.15 + k * 1.05) * s, (0.13 + k * 0.5) * s]; }, inHole);
    this.inner.add(new THREE.Mesh(roof, this.skin), new THREE.Mesh(gables(true, (x, y, z) => { const k = near(x, y, z) + 0.05; return [0.07 + k * 0.4, 0.1 + k * 0.8, 0.09 + k * 0.4]; }), this.skin));
    // Ribs of the arch, and the rails that the cranes hang from.
    const ribs = new THREE.Group(), iron = new THREE.MeshLambertMaterial({ color: 0x5e6a64 }), zr = steps(-126, 126, 26);
    for (let x = -78; x <= 78; x += 12) for (let i = 1; i < zr.length; i++) { const a = v(x, roofAt(zr[i - 1]) - 1.3, zr[i - 1]), b = v(x, roofAt(zr[i]) - 1.3, zr[i]); if (Math.abs(x) < 11 && a.z > -78 && a.z < -56) continue; rod(ribs, iron, a, b, 0.42, 0.42, 4); }
    for (const z of [-88, -54, -20, 20, 54, 88]) rod(ribs, iron, v(-80, roofAt(z) - 2.4, z), v(80, roofAt(z) - 2.4, z), 0.5, 0.5, 4);
    // The old shelter as it stands, far below.
    const prisms: Prism[] = [], slopes: Slope[] = [];
    buildBlockFour(0, prisms, slopes);
    const old = prisms.filter((o) => { const [x, z] = middle(o.outline); return Math.abs(x) < 76 && Math.abs(z) < 118 && o.y1 < roofAt(z) - 6; }), paint = surfaceMaterials([...new Set([...old.map((o) => o.side), ...slopes.map((o) => o.side), 'roof' as const])]);
    for (const m of Object.values(paint)) m.color.setRGB(0.1, 0.125, 0.11);
    this.inner.add(buildings(old, slopes.filter((o) => o.p.every(([x, , z]) => Math.abs(x) < 78 && Math.abs(z) < 118)), [0, 0], paint));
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
    // Brushed steel with a row of rivets along each edge, and a stamp of the works in one corner.
    metal.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; ${NOISE}`).replace('#include <map_fragment>', `
        { vec2 q = abs(vAt.xz), edge = vec2(2.48, 2.275) - q; float d = min(edge.x, edge.y), along = edge.x < edge.y ? vAt.z : vAt.x, row = length(vec2(d - 0.16, (fract(along / 0.32) - 0.5) * 0.32));
        float brushed = soft3(vec3(vAt.x * 1.3, vAt.z * 46.0, 1.0)) * 0.5 + soft3(vec3(vAt.x * 0.8, vAt.z * 0.9, 4.0)) * 0.5, rib = smoothstep(0.05, 0.02, abs(q.x - 0.82));
        diffuseColor.rgb *= vec3(0.42, 0.44, 0.45) * (0.7 + 0.55 * brushed) * (1.0 + smoothstep(0.045, 0.03, row) * 0.5 - smoothstep(0.03, 0.06, row) * smoothstep(0.085, 0.06, row) * 0.5) * (1.0 - smoothstep(0.05, 0.0, d) * 0.6) * (1.0 - rib * 0.35); }`);
    };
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
      const h = 60, m = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.1, h, 28, 1, true), beamMaterial(0x7dff8a, 0.2)), from = v(x * 0.4, 40, -14), to = v(x, roofAt(z) + 5, z);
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
    scene.add(this.crane, ...this.six.map((s) => s.root));
    this.mark = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.85, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, depthWrite: false, opacity: 0.7 }));
    scene.add(this.mark);

    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996, r = 7 + (i % 9) * 3.2, colors = [0xff5a1e, 0x5cff3a, 0xffc060, 0x8ad0ff], e = [-1, 1].map((k) => { const h = halo(colors[i % 4], 0.5 + (i % 3) * 0.12); h.position.set(Math.cos(a) * r + k * 0.16 * -Math.sin(a), 77.6 + ((i * 7) % 11) * 0.8, -65 + Math.sin(a) * r + k * 0.16 * Math.cos(a)); return h; });
      // Those of the Likhos are single.
      for (const h of i % 4 === 0 ? e.slice(0, 1) : e) { h.visible = false; h.userData.late = 3.4 + (i % 13) * 0.32; this.eyes.push(h); scene.add(h); }
    }

    // The last picture: storks, the sign of the town, and who stands there.
    for (let i = 0; i < 13; i++) { const stork = buildStork(); this.storks.push(stork); this.farewell.add(stork.root); }
    const sign = new THREE.Group().add(freeze(stele(true))), turn = Math.atan2(SIGN[0], SIGN[1]) + 0.62;
    sign.position.set(SIGN[0], 0, SIGN[1]);
    sign.rotation.y = turn;
    // In front of the flowers, and looking at them.
    this.vera.mesh.position.set(0.7, 0, 2.5);
    sign.add(this.vera.mesh);
    this.farewell.add(setOut(sign, this.outside.air), buildMeadow(this.outside.air, [SIGN[0] + 6, SIGN[1] + 5], 38, (x, z) => {
      const dx = x - SIGN[0], dz = z - SIGN[1], c = Math.cos(turn), n = Math.sin(turn), lx = dx * c - dz * n, lz = dx * n + dz * c;
      return !(Math.abs(lx) < 5 && lz > -1.4 && lz < 3.4) && this.outside.plan.at(x, z)[0] < 0.4;
    }));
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
    if (name === 'knock' || name === 'knockOnce' || name === 'closed') return 0.5;
    return 0;
  }

  /** The six go by: Pavel first, as always, and the doctor last. */
  private walkBy(time: number): void {
    this.six.forEach((ghost, i) => {
      const { root } = ghost, s = this.act.spirits[i];
      if (!s) { ghost.power(0, time); return; }
      root.position.set(s.x, s.y, s.z);
      root.rotation.y = s.yaw;
      ghost.reach(s.reach);
      ghost.power(s.power * 0.9, time, this.kit.world);
    });
  }

  update(dt: number, time: number, camera: THREE.PerspectiveCamera): void {
    this.walkBy(time);
    const { act, kit: { world: w, scene, sky, sun, city } } = this, open = 1 - act.plates / 12, fog = scene.fog as THREE.FogExp2;
    if (act.film) { this.film(act.film.time, time, camera); return; }
    // Between the static of the radio and the quiet after it.
    this.noise = act.confessing >= 0 && act.knocked < 0 ? 0.42 : Math.max(0, this.noise - dt);
    const lit = act.done < 0 ? 1 : 1 - rise(act.done, 0, 2.5), pulse = act.burst < 0.8 ? 1 + 3.4 * (1 - act.burst / 0.8) : act.breath < WORK.warn && act.stage < 5 ? 1 + 0.8 * Math.sin(time * 24) * (1 - act.breath / WORK.warn) : 1;
    const shine = (0.3 + 0.7 * open) * lit * (0.85 + 0.15 * pulse);
    this.skin.color.setRGB(0.12 + shine * 0.9, 0.14 + shine * 0.95, 0.15 + shine * 0.9);
    this.metal.color.setRGB(0.3 + shine * 0.5, 0.34 + shine * 0.85, 0.34 + shine * 0.55).multiplyScalar(0.12 + 0.88 * lit);
    sky.intensity = 0.5 + 1.5 * lit * (0.65 + 0.35 * open);
    // What light falls through the hole shows who comes in.
    sun.intensity = open > 0 ? 4.5 * lit : 0;
    sun.color.setRGB(0.72, 0.95, 0.8);
    sun.position.set(-26, 150, -100);
    sun.target.position.set(0, 78, -62);
    sun.target.updateMatrixWorld();
    fog.density = 0.0032;
    fog.color.setRGB(0.012 + 0.02 * open * lit, 0.02 + 0.055 * open * lit, 0.018 + 0.03 * open * lit);
    city.visible = true;
    this.beams.forEach((m, i) => { m.visible = !act.closed[i]; m.material.uniforms.power.value = 0.085 * pulse; m.material.uniforms.time.value = time % 1000; });
    this.stream.points.visible = open > 0.01;
    this.stream.update(time);
    (this.stream.points.material as THREE.PointsMaterial).opacity = 0.25 + 0.6 * open;
    // From in here nothing but the sky can be seen.
    this.outside.root.visible = open > 0;
    for (const o of this.outside.root.children) o.visible = o.name === 'sky';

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
    const show = act.crane >= 1 && act.done < 0 && act.riveting < 0 && (act.homing < 0 || act.answered), at = act.carrying ? SLOTS[Math.max(0, act.slot)] : STACK;
    this.mark.visible = show;
    this.mark.position.set(at[0], 78.05, at[1]);
    this.mark.material.opacity = 0.45 + 0.3 * Math.sin(time * 5);
    for (const e of this.eyes) { e.visible = act.done > e.userData.late && Math.sin(time * 0.8 + e.userData.late * 9) > -0.97; e.material.opacity = Math.min(1, (act.done - e.userData.late) * 1.4) * 0.9; }
  }

  /** From the closed roof backwards over the land, past the wheel of the town, and down to the sign at the road. */
  private film(t: number, time: number, camera: THREE.PerspectiveCamera): void {
    const { kit: { scene, sky, sun, city }, outside: { root, dome, air } } = this, fog = scene.fog as THREE.FogExp2;
    this.noise = 0;
    this.inner.visible = city.visible = this.stream.points.visible = this.crane.visible = this.mark.visible = false;
    for (const m of [...this.beams, ...this.plates, ...this.spare, ...this.eyes]) m.visible = false;
    for (const o of root.children) o.visible = true;
    root.visible = dome.visible = this.farewell.visible = true;
    root.position.y = 0;
    const morning = rise(t, 0, 20);
    air.time.value = time % 1000;
    air.fresh.value = rise(t, 6, 24);
    air.sun.value.set(0.9, 0.085 + morning * 0.075, 0.42).normalize();
    air.light.value.setRGB(1.75 + morning * 0.4, 0.7 + morning * 0.46, 0.2 + morning * 0.38);
    air.low.value.setRGB(0.72, 0.32 + morning * 0.13, 0.14 + morning * 0.17);
    air.high.value.setRGB(0.085 + morning * 0.04, 0.17 + morning * 0.09, 0.34 + morning * 0.14);
    air.mist.value.setRGB(0.24 + morning * 0.1, 0.14 + morning * 0.13, 0.13 + morning * 0.15);
    air.thick.value = 0.0034 - morning * 0.0024;
    air.thin.value = 0.00017;
    fog.density = 0;
    sky.color.copy(air.high.value).lerp(air.low.value, 0.35);
    sky.groundColor.set(0x3a3226);
    sky.intensity = 3.4;
    sun.color.copy(air.light.value);
    sun.intensity = 1.9;
    sun.position.copy(air.sun.value).multiplyScalar(900);
    sun.target.position.set(0, 0, 0);
    sun.target.updateMatrixWorld();
    // Three pictures: the dome, the town, the sign.
    const cut = FILM.town < t ? (FILM.sign < t ? 2 : 1) : 0, from = [-1, FILM.town, FILM.sign][cut], k = (t - from) / ([FILM.town, FILM.sign, 36][cut] - from), ease = k * k * (3 - 2 * k) * 0.5 + k * 0.5;
    const [wx, wz] = WHEEL, [sx, sz] = SIGN, a = v(0, 0, 0), look = v(0, 0, 0);
    if (cut === 0) { a.copy(new THREE.CatmullRomCurve3([v(-6, 105, -84), v(-34, 118, -112), v(-104, 142, -190), v(-226, 168, -300), v(-345, 172, -392)], false, 'centripetal').getPoint(ease)); look.set(2, 84, -58).lerp(v(20, 52, 0), rise(k, 0.05, 0.55)); }
    if (cut === 1) { a.set(wx - 66 + k * 16, 25 + k * 9, wz - 66 - k * 14); look.set(-120, 48, -230); }
    if (cut === 2) { a.set(sx - 9.8 + ease * 2.4, 2.7 - ease * 0.85, sz - 3.4 + ease * 0.9); look.set(sx + 40, 7.2 - ease * 1.2, sz + 33 - ease * 2); }
    camera.position.copy(a);
    camera.lookAt(look);
    lens(camera, [58, 27, 46][cut], 0.4, 7000);
    camera.updateMatrixWorld();
    this.storks.forEach(({ root: bird, flap }, i) => {
      const row = Math.ceil(i / 2) * (i % 2 ? 1 : -1), beat = Math.sin(time * 5.2 + i * 1.7) * (Math.sin(time * 0.7 + i * 0.4) > -0.1 ? 1 : 0.12);
      const lead = cut === 1 ? v(wx + 28 + (t - FILM.town) * 7, 35 + (t - FILM.town) * 0.5, wz + 52 - (t - FILM.town) * 5.4) : cut === 2 ? v(sx - 20 + (t - FILM.sign) * 9, 17 + (t - FILM.sign) * 1.1, sz + 34 + (t - FILM.sign) * 1.6) : v(-150 + t * 9, 122, -170 - t * 3);
      const dir = cut === 1 ? Math.atan2(7, -5.4) : cut === 2 ? Math.atan2(9, 1.6) : Math.atan2(9, -3), back = Math.abs(row) * 2.1, side = row * 1.75;
      bird.position.set(lead.x - Math.sin(dir) * back + Math.cos(dir) * side, lead.y + Math.sin(time * 0.9 + i) * 0.35 + beat * -0.12, lead.z - Math.cos(dir) * back - Math.sin(dir) * side);
      bird.rotation.set(0, dir + Math.PI, 0);
      bird.scale.setScalar(1.25);
      flap(beat * 0.8);
    });
    // She stands for a while, bends down with the flowers, and looks up at the birds.
    const bow = rise(t, FILM.sign + 4, FILM.sign + 6.5) * (1 - rise(t, FILM.sign + 9, FILM.sign + 11.5)), up = rise(t, FILM.sign + 11.5, FILM.sign + 13.5), breath = Math.sin(time * 1.5) * 0.012;
    this.vera.turn('hips', -bow * 0.42 + breath);
    this.vera.turn('chest', -bow * 0.5 + breath);
    this.vera.turn('head', bow * 0.1 - 0.12 * (1 - up) + up * 0.34, up * -0.5);
    for (const n of ['L', 'R']) this.vera.turn(`arm${n}`, bow * 0.5);
  }
}

/** When the pictures of the closing film change, and when the dome bursts in the other one. */
const FILM = { town: WORK.cuts[0], sign: WORK.cuts[1], burst: 7 };
/** Sets how wide the camera sees, how near and how far. */
function lens(camera: THREE.PerspectiveCamera, fov: number, near: number, far: number): void {
  if (camera.fov === fov && camera.near === near && camera.far === far) return;
  Object.assign(camera, { fov, near, far });
  camera.updateProjectionMatrix();
}

/** Broken pieces of concrete slab. */
const RUBBLE = new THREE.MeshLambertMaterial({ map: insideTexture('burnt').map, color: 0xd8d2c4, emissive: 0x0c0b0a, flatShading: true });
const LUMPS = [0, 1, 2, 3].map((n) => {
  const g = new THREE.BoxGeometry(1.7, 0.95, 1.4, 4, 2, 4), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const a = v(p.getX(i), p.getY(i), p.getZ(i)), own = Math.sin(a.x * 5.3 + n * 9) * Math.sin(a.y * 7.1 + n * 4) + Math.sin(a.z * 6.7 + n * 2) * 0.6;
    a.multiplyScalar(0.84 + own * 0.14).multiplyScalar(1 - Math.max(0, a.length() - 0.95) * 0.35);
    p.setXYZ(i, a.x, a.y, a.z);
  }
  g.computeVertexNormals();
  return g;
});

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
  private readonly blast: Blast;
  private readonly skies: THREE.Mesh[] = [];
  private readonly hands = buildHands();
  private readonly look = { yaw: 0, pitch: 0, set: false };
  private bang = false;
  /** Where the middle of the dome is, seen from the yard. */
  private readonly middle = v(-258, 0.04, 20);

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
      fragmentShader: `varying vec3 w; uniform float time; ${NOISE}
        void main() { vec3 q = vec3(w.xz * 0.7, w.y * 0.55 - time * 1.7); q += soft3(q * 0.7 + time * 0.3) * 1.6; float n = soft3(q) * 0.55 + soft3(q * 2.3) * 0.3 + soft3(q * 5.1) * 0.15, k = smoothstep(0.3, 0.72, n);
        gl_FragColor = vec4(mix(vec3(1.5, 0.5, 0.05), vec3(3.4, 2.5, 1.2), k), 0.97); }`,
    }));
    scene.add(this.wall, this.heat);
    this.rain = new Stream(240, 0xa8e0c0, 0.09, (s, k, out) => { const a = (s * 7919) % 1, b = (s * 104729) % 1; out.set(70 + a * 36, 6.3 + k * 4.7, 50 + b * 30); }, 0.34);
    scene.add(this.rain.points);

    // A year in which nobody is left to cut anything down.
    const odd = (n: number) => Math.abs(Math.sin(n * 91.7) * 4371.3) % 1, trees: Parameters<typeof buildWild>[0] = [], inside = w.level.inside!;
    for (let i = 0; i < 17; i++) trees.push({ x: i % 2 ? -199.4 : -196.6, y: 10, z: 25 + i * 3.8, high: 2.5 + odd(i) * 0.7 });
    // In the hall they stand off the way, and well inside the walls.
    for (let i = 0; i < 40 && trees.length < 28; i++) {
      const x = -190 - odd(i * 7) * 84, z = 111 + odd(i * 11) * 40, free = (r: number) => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => inside.roomAt(x + a, z + b)?.top === 26 && !w.terrain.isBlocked(x + a, z + b));
      let near = 99;
      for (let s = MARKS[12]; s < MARKS[15]; s += 2) { const p = along(s); near = Math.min(near, Math.hypot(p.x - x, p.z - z)); }
      if (free(1.6) && near > 3 && trees.every((t) => Math.hypot(t.x - x, t.z - z) > 6)) trees.push({ x, y: w.terrain.floorAt(x, z), z, high: 5.5 + odd(i) * 4 });
    }
    this.wild.add(buildWild(trees, { x0: -200, x1: -196, z0: 23, z1: 89, y: 10, top: 13.6 }));
    scene.add(this.wild);

    kit.city.updateMatrixWorld(true);
    kit.city.traverse((o) => { if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial) { o.geometry.computeBoundingBox(); const b = (o.geometry.boundingBox as THREE.Box3).clone().applyMatrix4(o.matrixWorld); if (b.max.y > 26 && b.max.y < 32 && b.max.y - b.min.y < 0.1) this.skies.push(o); } });
    this.outside = buildOutside(false);
    const { air, root, paint } = this.outside, [mx, , mz] = this.middle.toArray();
    root.position.copy(this.middle);
    air.middle.value.copy(this.middle);
    // It is neither day nor night, and what light there is comes from the wrong side.
    air.sun.value.set(-0.62, 0.3, 0.72).normalize();
    air.light.value.setRGB(1.15, 0.52, 0.12);
    air.low.value.setRGB(0.52, 0.23, 0.045);
    air.high.value.setRGB(0.085, 0.062, 0.035);
    air.mist.value.setRGB(0.26, 0.13, 0.03);
    air.disc.value = 0.25;
    air.cloud.value = 0.74;
    air.thick.value = 0.0016;
    air.thin.value = 0.0005;
    air.fire.value.set(mx, 60, mz, 0);
    scene.add(root);
    // The front of the turbine hall, with the door in it, and the fence around the yard.
    const HALL = 163.5, X0 = -440, X1 = 200, slab = (x0: number, x1: number, y0: number, y1: number, side: Surface, z0 = HALL, z1 = HALL + 0.9, tint: Prism['tint'] = [1.15, 1.12, 1.05]) => block([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, side, tint, 0);
    const front = [slab(X0, -272.2, -1, 4, 'cast'), slab(-267.8, X1, -1, 4, 'cast'), slab(X0, X1, 4, 7, 'cast'), slab(X0, X1, 7, 14, 'sash'), slab(X0, X1, 14, 16, 'ribs'), slab(X0, X1, 16, 21.5, 'sash'), slab(X0, X1, 21.5, 24, 'ribs')];
    for (let x = X0 + 5; x < X1; x += 12) if (Math.abs(x + 270) > 3) front.push(slab(x - 0.6, x + 0.6, -1, 23, 'concrete', HALL + 0.9, HALL + 1.7, [1.2, 1.18, 1.1]));
    front.push(slab(-273.2, -266.8, 4, 4.5, 'concrete', HALL + 0.9, HALL + 2.6, [1.1, 1.1, 1.05]));
    const near = new THREE.Group(), put = (o: THREE.Group, x: number, z: number, turn: number) => { o.position.set(x, 0, z); o.rotation.y = turn; near.add(o); };
    // Pipes on the wall, and a lamp over the door.
    for (const x of [-300, -251, -222]) rod(near, MAT.rust, v(x, 0, HALL + 1.5), v(x, 23, HALL + 1.5), 0.22, 0.22, 7);
    rod(near, MAT.steel, v(X0, 6.2, HALL + 1.9), v(X1, 6.2, HALL + 1.9), 0.4, 0.4, 8);
    // Nobody can go where these stand: they are behind the fence, or against it.
    for (const x of [-322, -344, -218, -196, -174]) put(transformer(), x, 178, 0);
    put(boxcar(), -314, 214, 0.02); put(boxcar(), -314.4, 229, -0.02); put(fireEngine(), -226, 206, 2.8); put(truck(), -229, 232, 0.4);
    this.facade = new THREE.Group().add(buildings(front, [], [0, 0], paint), setOut(freeze(near), air));
    scene.add(this.facade);
    const fence: Prism[] = [], pane = (x0: number, z0: number, x1: number, z1: number) => fence.push(block([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], -0.5, 2.7, 'fence', [1.05, 1.02, 0.95], 0));
    for (const x of [-303.4, -236.8]) for (let z = 168; z < 260; z += 2.7) if (Math.sin(z * 3 + x) > -0.93) pane(x, z, x + 0.16, z + 2.6);
    for (let x = -303; x < -237; x += 2.7) if (Math.abs(x + 270) > 6) pane(x, 263, x + 2.6, 263.16);
    scene.add(buildings(fence, [], [0, 0], paint));
    this.blast = new Blast(air, { x0: -430 - mx, x1: 60 - mx, high: 24, z: HALL - mz });
    this.blast.root.position.copy(this.middle);
    this.hands.root.visible = false;
    scene.add(this.blast.root, this.hands.root);
  }

  cue(name: string, at?: P): number {
    const { effects: fx, world: w } = this.kit, me = { x: w.x, y: w.y + 1.2, z: w.z };
    const far = at ? Math.hypot(at.x - w.x, at.z - w.z) : 0;
    if (name === 'split') { fx.burst(at!, 90, 0x8a8478, 5, 0.12, 2, 5, { x: -2, y: 1, z: 0 }); return 1.6; }
    if (name === 'fall') { fx.burst(at!, 18, 0x8a8478, 4, 0.12, 0.9, 6, { x: 0, y: 1.6, z: 0 }); return 0.9 * Math.max(0, 1 - far / 16); }
    if (name === 'crack' || name === 'crackHeard') { fx.burst({ ...at!, y: at!.y - 0.2 }, 5, 0x9a9484, 1, 0.07, 1.2, 9); return 0; }
    if (name === 'omni') { fx.burst(me, 30, 0xffb040, 7, 0.05, 0.6, 0); return 0.4; }
    if (name === 'ringer') { fx.burst(me, 30, 0x9fe8ff, 6, 0.05, 0.8, 0); return 0; }
    if (name === 'jump') return 1.4;
    return 0;
  }

  update(_: number, time: number, camera: THREE.PerspectiveCamera): void {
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
        const rock = new THREE.Mesh(LUMPS[p.id % LUMPS.length], RUBBLE), mark = new THREE.Mesh(new THREE.CircleGeometry(RUN.fall.near * 0.8, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, opacity: 0 }));
        mark.position.set(p.x, p.y + 0.06, p.z);
        this.falls.set(p.id, (g = { rock, mark }));
        scene.add(rock, mark);
      }
      const k = Math.max(0, 1 + p.time / 0.45);
      g.rock.position.set(p.x, p.time < 0 ? p.y + p.size * 0.5 + (p.from - p.y) * (1 - k * k) : p.y + p.size * 0.45, p.z);
      g.rock.scale.setScalar(p.size);
      g.rock.rotation.set(p.id + Math.min(0, p.time) * 5, p.id * 2, Math.min(0, p.time) * 3);
      const mark = g.mark.material as THREE.MeshBasicMaterial, lit = p.heard && p.time < 0;
      // The colour of the dots that the Deadringer puts on the compass. It beats faster the nearer the piece is.
      mark.color.setHex(lit ? 0xff3a1c : 0x000000);
      mark.opacity = lit ? 0.65 + 0.3 * Math.sin(12 * p.time * (1 - p.time / p.warn / 2)) : p.time < 0 ? 0.55 * (1 + p.time / p.warn) : 0.35;
      g.mark.scale.setScalar(lit ? 1.25 : 1);
    }
    for (const [id, { rock, mark }] of this.falls) if (!ids.has(id)) { scene.remove(rock, mark); mark.geometry.dispose(); this.falls.delete(id); }
    this.rain.points.visible = act.progress > MARKS[2] && act.progress < MARKS[6];
    if (this.rain.points.visible && !frozen) this.rain.update(time);
    this.wild.visible = act.progress > MARKS[11] - 60 && act.progress < MARKS[16];

    const open = w.z > 146 && w.x < -230, out = act.outside >= 0 || film >= 0;
    this.outside.root.visible = this.facade.visible = open;
    // The daylight above the hall is a plane without a back. From the yard it would stand over the roof.
    for (const m of this.skies) m.visible = w.z < 165;
    if (!open) { fog.density = 0.0135; fog.color.set(0x0b0c0d); sky.intensity = 0.36; sun.intensity = 0; return; }
    // Outside it is neither day nor night.
    const k = out ? 1 : 0.5;
    sky.intensity = 0.36 + 0.9 * k;
    sky.color.set(0xd0c890);
    sky.groundColor.set(0x5a4a2a);
    sun.intensity = 1.6 * k;
    sun.color.set(0xffd070);
    sun.position.set(-520, 190, 520);
    sun.target.position.set(-250, 0, 60);
    sun.target.updateMatrixWorld();
    fog.density = 0.0016;
    fog.color.setRGB(0.3, 0.15, 0.035);
    this.outside.air.time.value = time % 1000;
    // The light inside the dome already shows through its joints.
    const heat = film < 0 ? 0.2 + 0.05 * Math.sin(time * 3) : 0.24 + 0.76 * rise(film, 2.5, 7);
    this.outside.skin.uniforms.heat.value = heat;
    this.outside.air.fire.value.w = heat * 0.9;
    if (film < 0) return;
    this.finish(film, time, camera, city);
  }

  private finish(t: number, time: number, camera: THREE.PerspectiveCamera, city: THREE.Group): void {
    const { kit: { world: w, effects: fx, sky }, look, middle } = this;
    if (!look.set) { look.set = true; look.yaw = w.yaw; look.pitch = w.pitch; }
    // Turned round slowly, whether the player wants it or not.
    const to = Math.atan2(-(middle.x - w.x), -(middle.z - w.z)), k = rise(t, 0.6, 5), d = Math.atan2(Math.sin(to - look.yaw), Math.cos(to - look.yaw));
    const tremble = t > 7 ? Math.min(0.012, (t - 7) * 0.002) : 0;
    camera.position.set(w.x, w.y + 1.75, w.z);
    camera.rotation.set(look.pitch + (0.24 - look.pitch) * k + (Math.random() - 0.5) * tremble, look.yaw + d * k + (Math.random() - 0.5) * tremble, 0, 'YXZ');
    camera.updateMatrixWorld();
    const { dome, skin, air } = this.outside, burst = t - FILM.burst;
    // The plates bend outwards, sink back once more, and then they give way.
    skin.uniforms.swell.value = rise(t, 4.2, 5.4) * 0.45 - rise(t, 5.4, 6.1) * 0.25 + rise(t, 6.1, FILM.burst) ** 2 * 1.5;
    dome.visible = burst < 0.05;
    air.whole.value = burst < 0 ? 1 : 0;
    if (burst > 0) {
      if (!this.bang) { this.bang = true; fx.flash({ x: w.x, y: w.y + 8, z: w.z - 6 }, 0xffc070, 90); fx.burst({ x: w.x, y: w.y + 1, z: w.z - 5 }, 40, 0x2c2118, 9, 0.022, 1.6, 3, { x: 0, y: 1.5, z: 5 }); }
      this.facade.visible = burst < 0.95;
      sky.intensity = 1.3 + 2.4 * Math.exp(-burst * 0.4);
      sky.color.set(0xffb060);
      city.visible = true;
    }
    this.blast.update(burst, camera.position.clone().sub(middle));
    // The hands come up in front of the face. Then only their outline is left.
    const { root, light } = this.hands, up = rise(t, 9.2, 11.2);
    root.visible = t > 9.2 && t < 19;
    light.value = 0.35 + rise(t, 10, 15) * 0.9;
    root.position.copy(camera.position);
    root.quaternion.copy(camera.quaternion);
    root.translateY(-0.5 * (1 - up) + 0.035 + Math.sin(time * 9) * 0.0016);
    root.translateX(Math.sin(time * 7.3) * 0.0014);
  }
}

export const viewOf = (kit: Kit): ActView => { const { act } = kit.world.level.source; return act === 'defence' ? new DefenceView(kit) : act === 'dome' ? new DomeView(kit) : new RunView(kit); };
