/** What the chapters south of the city bring with them: the long way underground, the antenna, Reactor Five and the towers. */
import * as THREE from 'three';
import type { Sound } from '../audio';
import type { Level } from '../level/city';
import { CAPS, GATE, SMALL, MASTS, WARM } from '../level/duga';
import { LEVER, SHAFT, UPPER } from '../level/five';
import type { Spot } from '../level/shapes';
import { TOWER } from '../level/walk';
import { seeded } from '../random';
import { after, clicking } from '../sim/devices';
import type { World } from '../sim/world';
import { ALONG, OUT, antenna } from './antenna';
import { insideTexture } from './insideTextures';
import { LongWay } from './longWay';
import { WayView } from './finds';
import { Lookout } from './lookout';
import { MAT, box, freeze, glow, rod, v } from './scenery';
import { canvas, grime } from './textures';

type Tick = (w: World, dt: number, time: number, eye: THREE.Vector3) => void;
const plain = (color: number, fog = true) => new THREE.MeshBasicMaterial({ color, fog });

/** The seconds without any sound after the main switch. */
const HUSH = 5.4;

export class SouthView {
  readonly root = new THREE.Group();
  /** Whether the player looks out of a hatch, and sees daylight. */
  outside = false;
  private readonly ticks: Tick[] = [];
  private beat = 0;
  private count = 0;

  constructor(private readonly level: Level, private readonly sound: Sound) {
    const { south } = level.source;
    if (south === 'pipe' || south === 'five') { const way = new LongWay(level); this.root.add(way.root); this.ticks.push((w) => { way.root.visible = level.inside!.roomAt(w.x, w.z)?.storey === 0 && w.x < 30; way.update(w.z); });
      const beside = new WayView(level); this.root.add(beside.root); this.ticks.push((w, dt, time) => beside.update(w, dt, time)); }
    if (south === 'pipe') { const out = new Lookout(); this.root.add(out.root); this.ticks.push((w, _dt, time) => { this.outside = out.update(w.x, w.z, time); }); }
    if (south === 'duga') this.duga();
    if (south === 'five') this.five();
    if (south === 'walk') this.walk();
    if (level.source.lifts) this.lifts();
  }

  /** The Geiger counter: in Reactor Five it does not measure the building. */
  dose(w: World): number { return this.level.source.south === 'five' ? Math.max(w.dose, (w.z < 26 ? 0.75 : 0.3) * clicking(w)) : w.dose; }
  /** Whether nothing at all may be heard. */
  mute(w: World): boolean { return this.level.source.south === 'duga' && after(w, 'artefact') && !after(w, 'artefact', HUSH); }

  /** While the game runs: the tapping of the antenna. It loses a beat with every line that is cut. */
  play(w: World, dt: number): void {
    if (w.trolley) this.sound.roll(w.trolley.riding ? w.trolley.v / 30 : 0, dt);
    const { south } = this.level.source;
    if ((south !== 'duga' && south !== 'pipe') || (south === 'duga' && w.artefact.taken)) return;
    this.beat -= dt;
    if (this.beat > 0) return;
    this.beat = Math.max(0, this.beat + 0.1);
    this.count = (this.count + 1) % 10;
    if (south === 'pipe') { if (this.outside && w.z > 9000) this.sound.tap(0.05); return; }
    const [mx, mz] = MASTS[8], far = w.distance({ x: mx, z: mz }), indoors = w.terrain.houseAt(w.x, w.z)?.plan.name === 'Computer hall';
    if (w.hidden === false) { if (this.count === 0) this.sound.tap(indoors ? 0.3 : 0.12); return; }
    if (this.count >= 3 * w.tuned) this.sound.tap(0.03 + 0.2 * Math.max(0, 1 - far / 620) ** 2);
  }

  react(id: string, w: World): void {
    if (id === 'hoist') this.sound.lift(Math.min(12, w.ride?.time ?? 5));
    else if (id === 'stop') this.sound.rung();
    else if (id === 'guitar') this.sound.guitar();
    else if (id === 'counter') this.sound.clink({ x: w.x, z: w.z });
    else this.sound.mains({ x: w.x, z: w.z });
  }

  update(w: World, dt: number, time: number, eye: THREE.Vector3): void { for (const t of this.ticks) t(w, dt, time, eye); }

  /** Cages that go up and down, their rails, and the decks they stop at. */
  private lifts(): void {
    const { lifts = [], platforms = [] } = this.level.source, still = new THREE.Group();
    for (const l of lifts) {
      const base = this.level.ground.at(...l.at), turn = Math.atan2(OUT[0], OUT[1]), high = Math.max(...l.stops), cage = new THREE.Group();
      box(cage, MAT.steel, [2.3, 0.1, 2.3], [0, -0.05, 0]);
      for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) box(cage, MAT.yellow, [0.08, 2.5, 0.08], [x, 1.25, z]);
      box(cage, MAT.steel, [2.3, 0.07, 2.3], [0, 2.52, 0]);
      for (const z of [-1.12, 1.12]) { for (const y of [0.55, 1.1]) box(cage, MAT.yellow, [2.2, 0.05, 0.05], [0, y, z]); box(cage, MAT.rust, [2.2, 0.5, 0.02], [0, 0.27, z]); }
      rod(cage, MAT.dark, v(0, 2.5, 0), v(0, 3.4, 0), 0.05, 0.05, 6);
      const car = freeze(cage), here = new THREE.Group();
      here.add(car);
      here.position.set(l.at[0], base, l.at[1]);
      here.rotation.y = turn;
      this.root.add(here);
      const lamp = glow(0xff3a1c, 1.4), bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), lamp);
      bulb.position.set(0.9, 2.42, 0.9);
      here.add(bulb);
      this.ticks.push((w) => {
        if (w.distance({ x: l.at[0], z: l.at[1] }) < 1.3) here.position.y = w.y;
        lamp.color.setHex(l.ready || l.id in w.marks ? 0x40ff60 : 0xff3a1c).multiplyScalar(1.4);
      });
      const rails = new THREE.Group();
      for (const x of [-1.2, 1.2]) box(rails, MAT.rust, [0.14, high + 4, 0.18], [x, (high + 4) / 2, -1.34]);
      for (let y = 3; y < high + 3; y += 3) box(rails, MAT.steel, [2.4, 0.07, 0.07], [0, y, -1.4]);
      box(rails, MAT.rust, [2.7, 0.3, 1.8], [0, high + 4, -0.6]);
      rails.position.copy(here.position); rails.rotation.y = turn;
      still.add(rails);
      for (const { outline, y, roof } of platforms) {
        // Counted along the first side, with a hole where the lift comes through.
        const [a, b, , d] = outline, L = Math.hypot(b[0] - a[0], b[1] - a[1]), W = Math.hypot(d[0] - a[0], d[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [(d[0] - a[0]) / W, (d[1] - a[1]) / W];
        const deck = new THREE.Group(), s = (l.at[0] - a[0]) * u[0] + (l.at[1] - a[1]) * u[1], t = (l.at[0] - a[0]) * n[0] + (l.at[1] - a[1]) * n[1], H = 1.3, m = roof ? MAT.concrete : MAT.rust;
        for (const [s0, s1, t0, t1] of [[0, s - H, 0, W], [s + H, L, 0, W], [s - H, s + H, 0, t - H], [s - H, s + H, t + H, W]]) if (s1 > s0 && t1 > t0) box(deck, m, [s1 - s0, 0.14, t1 - t0], [(s0 + s1) / 2, -0.07, (t0 + t1) / 2]);
        if (!roof) {
          for (let k = 0; k <= L; k += 1.25) box(deck, MAT.steel, [0.12, 0.3, W], [k, -0.28, W / 2]);
          for (const k of [0.4, L - 0.4]) rod(deck, MAT.rust, v(k, -0.3, 0.2), v(k, -6, W + 1.8), 0.1, 0.1, 6);
        }
        const rail = (x0: number, z0: number, x1: number, z1: number) => { for (const h of [0.55, 1.12]) rod(deck, MAT.yellow, v(x0, h, z0), v(x1, h, z1), 0.035, 0.035, 6); const k = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2)); for (let i = 0; i <= k; i++) rod(deck, MAT.yellow, v(x0 + ((x1 - x0) * i) / k, 0, z0 + ((z1 - z0) * i) / k), v(x0 + ((x1 - x0) * i) / k, 1.12, z0 + ((z1 - z0) * i) / k), 0.03, 0.03, 5); };
        rail(0, 0, L, 0); rail(L, 0, L, W); rail(L, W, 0, W); rail(0, W, 0, 0);
        // The third axis of the deck may point the other way, so it is set by hand.
        deck.matrixAutoUpdate = false;
        deck.matrix.set(u[0], 0, n[0], a[0], 0, 1, 0, base + y, u[1], 0, n[1], a[1], 0, 0, 0, 1);
        const mirrored = u[0] * n[1] - u[1] * n[0] < 0, whole = freeze(deck);
        if (mirrored) for (const o of whole.children as THREE.Mesh[]) flip(o.geometry);
        this.root.add(whole);
      }
    }
    this.root.add(freeze(still));
  }

  private duga(): void {
    const { root, level } = this, ground = (x: number, z: number) => level.ground.at(x, z), still = new THREE.Group();
    root.add(antenna(ground));

    // The bear on the gate of the camp. One leaf stands open.
    const gate = new THREE.Group();
    for (const s of [-4.2, 4.2]) { box(gate, MAT.white, [0.8, 3.6, 0.8], [s, 1.6, 0]); box(gate, MAT.red, [1, 0.25, 1], [s, 3.5, 0]); }
    const leaf = (x: number, turn: number) => { const l = new THREE.Group(); for (const y of [0.3, 1.5, 2.7]) box(l, MAT.blue, [3.6, 0.1, 0.08], [x > 0 ? -1.8 : 1.8, y, 0]); for (let i = 0; i < 13; i++) box(l, MAT.blue, [0.07, 2.5, 0.06], [(x > 0 ? -1 : 1) * (0.1 + i * 0.29), 1.5, 0]); l.position.set(x, 0, 0); l.rotation.y = turn; gate.add(l); };
    leaf(-3.8, 1.9); leaf(3.8, -2.1);
    const bear = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.6), new THREE.MeshLambertMaterial({ map: bearTexture(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
    bear.position.set(6.2, 1.75, 1.2);
    const stand = new THREE.Group();
    stand.add(freeze(gate), bear);
    for (const x of [5.5, 6.9]) rod(stand, MAT.steel, v(x, -0.3, 1.12), v(x, 2.6, 1.12), 0.05, 0.05, 7);
    stand.position.set(GATE.at[0], ground(...GATE.at), GATE.at[1]);
    stand.rotation.y = -0.72;
    root.add(stand);

    // Nine caps on the garden wall, as if their owners had only gone in to wash their hands.
    const [a, b] = CAPS, long = Math.hypot(b[0] - a[0], b[1] - a[1]), wall = new THREE.Group(), foot = Math.min(ground(...a), ground(...b));
    box(wall, MAT.concrete, [long, 1.5, 0.4], [long / 2, 0.35, 0]); box(wall, MAT.white, [long + 0.1, 0.1, 0.55], [long / 2, 1.12, 0]);
    for (let i = 0; i < 9; i++) {
      const x = 1.2 + i * 1.35, turn = (i * 37) % 7 * 0.2;
      rod(wall, MAT.olive, v(x, 1.17, 0), v(x, 1.26, 0), 0.1, 0.1, 14); rod(wall, MAT.red, v(x, 1.2, 0), v(x, 1.235, 0), 0.104, 0.104, 14);
      rod(wall, MAT.olive, v(x, 1.26, 0), v(x + 0.01, 1.31, 0.02), 0.11, 0.155, 14); rod(wall, MAT.olive, v(x + 0.01, 1.31, 0.02), v(x + 0.01, 1.325, 0.02), 0.155, 0.02, 14);
      box(wall, MAT.dark, [0.16, 0.012, 0.09], [x + Math.sin(turn) * 0.11, 1.185, Math.cos(turn) * 0.11], [0.3, turn, 0]);
    }
    wall.position.set(a[0], foot, a[1]);
    wall.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    still.add(wall);

    // The one cabinet that is still warm.
    const warm = new THREE.Group(), seam = glow(0xff7a28, 1.3), base = level.houses?.find((h) => h.plan.name === 'Computer hall')?.base ?? ground(...WARM.at);
    box(warm, MAT.dark, [3.4, 3.4, 1], [0, 1.7, 0]);
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 3.1), new THREE.MeshLambertMaterial({ map: insideTexture('cabinet').map })); p.position.set(-1.23 + i * 0.82, 1.7, -0.51); p.rotation.y = Math.PI; warm.add(p); }
    for (let i = 0; i < 5; i++) box(warm, seam, [0.03, 3.2, 0.02], [-1.64 + i * 0.82, 1.7, -0.505]);
    rod(warm, MAT.steel, v(0, 1.2, -0.55), v(0, 1.75, -0.8), 0.04, 0.04, 8); rod(warm, MAT.red, v(-0.16, 1.75, -0.8), v(0.16, 1.75, -0.8), 0.05, 0.05, 10);
    for (let i = 0; i < 9; i++) rod(warm, MAT.dark, v(-1.5 + i * 0.37, 3.3, 0), v(-3 + i * 0.75, 5.5, 0.2), 0.06, 0.06, 6);
    warm.position.set(WARM.at[0], base + 0.05, WARM.at[1]);
    warm.rotation.y = WARM.turn;
    root.add(warm);
    const heat = new THREE.PointLight(0xff8a3c, 14, 13);
    heat.position.set(WARM.at[0] + 0.8026 * 1.6, base + 2, WARM.at[1] - 0.5965 * 1.6);
    root.add(heat);
    this.ticks.push((w, _dt, time) => { const k = w.artefact.taken ? Math.max(0, 1 - (w.time - (w.marks.artefact ?? w.time)) * 0.5) : 0.75 + 0.25 * Math.sin(time * 6.28); seam.color.setHex(0xff7a28).multiplyScalar(0.08 + 1.3 * k); heat.intensity = 14 * k; });

    // Like swallows on a wire, until the first line is cut.
    const nav = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 7, 6).scale(0.8, 1.5, 0.8), plain(0x0c0b0a), 46), m = new THREE.Matrix4(), rnd = seeded(5);
    for (let i = 0; i < 46; i++) { const k = Math.floor(rnd() * 15), t = rnd(), p = MASTS[k], q = MASTS[k + 1], x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t; nav.setMatrixAt(i, m.makeTranslation(x + OUT[0] * 0.9, ground(x, z) + 150 * [0.55, 0.78, 0.32][i % 3] + 0.7, z + OUT[1] * 0.9)); }
    root.add(nav);
    this.ticks.push((w) => { nav.count = Math.max(0, 46 - w.tuned * 16); });
    root.add(freeze(still));
    // The wind plays on the wires.
    let creak = 3;
    this.ticks.push((w, dt) => { creak -= dt; if (creak > 0 || w.artefact.taken) return; creak = 4 + Math.random() * 9; const line = Math.random() < 0.7 ? MASTS : SMALL, at = line[Math.floor(Math.random() * line.length)]; if (w.distance({ x: at[0], z: at[1] }) < 90) this.sound.creak({ x: at[0] + ALONG[0], z: at[1] }); });
  }

  private five(): void {
    const { root } = this, { z0, z1, y: HIGH, top } = SHAFT, tex = insideTexture('bare').map;
    // The slab, and the crane that carries it. It lies against the foot of the ladder first, and becomes the bridge.
    const slab = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(4, 0.9, z1 - z0), new THREE.MeshLambertMaterial({ map: tex, color: 0xd8d4c8, emissive: 0x2a2a28 }));
    slab.add(body);
    for (const x of [-1.6, 1.6]) for (const z of [-10, 10]) { const eye = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 12), MAT.rust); eye.position.set(x, 0.55, z); slab.add(eye); }
    const ropes = new THREE.Group(), hook = v(0, 9, 0);
    for (const x of [-1.6, 1.6]) for (const z of [-10, 10]) rod(ropes, MAT.dark, v(x, 0.6, z), hook, 0.04, 0.04, 5);
    box(ropes, MAT.yellow, [0.7, 1.2, 0.7], [0, 9.6, 0]);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6), MAT.dark);
    slab.add(ropes);
    root.add(slab, cable);
    // The arm of the crane, high over the open roof.
    const arm = new THREE.Group();
    for (const x of [-1, 1]) for (const y of [0, 2]) rod(arm, MAT.yellow, v(x, y, -40), v(x, y, 40), 0.16, 0.16, 5);
    for (let z = -40; z < 40; z += 4) for (const x of [-1, 1]) { rod(arm, MAT.yellow, v(x, 0, z), v(x, 2, z + 2), 0.08, 0.08, 4); rod(arm, MAT.yellow, v(x, 2, z + 2), v(x, 0, z + 4), 0.08, 0.08, 4); }
    const jib = freeze(arm);
    jib.position.set(0, top + 9, (z0 + z1) / 2);
    root.add(jib);
    const mid = { x: 8, z: (z0 + z1) / 2 }, sky = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xbcb8a8, fog: false }));
    root.add(sky);
    let lifted = 0;
    this.ticks.push((w, dt) => {
      const up = w.x > 150, seen = up || (w.x < 60 && w.z < -40);
      slab.visible = cable.visible = jib.visible = sky.visible = seen;
      sky.position.set(mid.x + (up ? UPPER : 0), top + 26, mid.z);
      lifted = w.artefact.taken ? Math.min(1, lifted + dt / 9) : 0;
      if (up) lifted = 1;
      const k = lifted * lifted * (3 - 2 * lifted), shift = up ? UPPER : 0;
      // From leaning over the ladder to lying level across the shaft.
      const h = 4.6 + (HIGH - 0.46 - 4.6) * k;
      slab.position.set(mid.x + shift, h, mid.z - 2.4 * (1 - k));
      slab.rotation.set(-0.3 * (1 - k), 0, 0.05 * Math.sin(k * 9) * (1 - k));
      ropes.visible = lifted > 0 && !up;
      cable.visible = seen && ropes.visible;
      cable.scale.y = top + 9 - h - 10; cable.position.set(mid.x, h + 10 + cable.scale.y / 2, mid.z);
      jib.position.x = mid.x + shift;
    });

    // The counter on the floor of the washroom, and the lamp of the lever.
    const { at } = this.level.source.devices!.find((d) => d.id === 'counter')!, counter = new THREE.Group(), lamp = glow(0x9adf40, 1.2);
    box(counter, MAT.olive, [0.3, 0.12, 0.18], [0, 0.06, 0]); rod(counter, MAT.steel, v(-0.22, 0.05, 0.16), v(0.14, 0.05, 0.16), 0.022, 0.022, 8);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.045, 12).rotateX(-Math.PI / 2), lamp); dial.position.set(0.05, 0.122, 0); counter.add(dial);
    counter.position.set(at[0], 0, at[1]);
    root.add(counter);
    const power = new THREE.PointLight(0xffc070, 0, 14);
    power.position.set(LEVER[0], 3, LEVER[1]);
    root.add(power);
    this.ticks.push((w, _dt, time) => { counter.visible = 'counter' in w.marks && !('back' in w.marks); lamp.color.setHex(0x9adf40).multiplyScalar(0.1 + 1.2 * clicking(w) * (Math.sin(time * 31) > 0.2 ? 1 : 0.2)); power.intensity = w.tuned && w.x < 100 ? 7 : 0; });
  }

  private walk(): void {
    const { root, level } = this, FAR = 640;
    // Two cooling towers that were never finished, at their real size and in their real direction. One carries a painting.
    const far = (at: Spot, painted: boolean) => {
      const g = new THREE.Group(), H = 92, N = 26, radius = (t: number) => 52 - 20 * t + 5.5 * t * t * t, profile = Array.from({ length: N + 1 }, (_, i) => new THREE.Vector2(radius(i / N), (i / N) * H + 7));
      const shell = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), new THREE.MeshBasicMaterial({ map: towerTexture(), fog: false, side: THREE.DoubleSide }));
      g.add(shell);
      const rib = plain(0x3f3628, false);
      for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283, b = a + 0.0785; rod(g, rib, v(Math.cos(a) * 54, 0, Math.sin(a) * 54), v(Math.cos(b) * 52, 7.2, Math.sin(b) * 52), 0.5, 0.5, 4); }
      // Scaffolding on the unfinished edge.
      for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.283, r = radius(1); if (i % 7 !== 3) rod(g, rib, v(Math.cos(a) * r, H + 5, Math.sin(a) * r), v(Math.cos(a) * r, H + 9 + (i * 5) % 4, Math.sin(a) * r), 0.16, 0.16, 3); }
      if (painted) {
        // Towards the plant, so that whoever comes from there sees it.
        const facing = Math.atan2(-(at[0] - 520), -(at[1] - 300)), wide = 0.82, n = 24, low = 0.1, high = 0.86;
        const geometry = new THREE.LatheGeometry(Array.from({ length: n + 1 }, (_, i) => { const t = low + ((high - low) * i) / n; return new THREE.Vector2(radius(t) + 0.5, t * H + 7); }), 24, facing - wide / 2, wide);
        g.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: portrait(), fog: false, transparent: true, side: THREE.DoubleSide, depthWrite: false })));
      }
      root.add(g);
      this.ticks.push((_w, _dt, _t, eye) => { const dx = at[0] - eye.x, dz = at[1] - eye.z, k = FAR / Math.hypot(dx, dz); g.position.set(eye.x + dx * k, eye.y - (eye.y + 1) * k, eye.z + dz * k); g.scale.setScalar(k); });
    };
    far(TOWER, true);
    far([697, 1670], false);

    // Catfish as long as a man, in the water that used to cool the reactors.
    const line: Spot[] = [[-120, -36], [118, -36], [165, -78], [186, -140], [186, -520]], body = new THREE.SphereGeometry(1, 14, 8).scale(0.19, 0.13, 1.05), shade = new THREE.MeshLambertMaterial({ color: 0x3c3a2c });
    const fish = Array.from({ length: 7 }, (_, i) => { const f = new THREE.Group(), tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.8, 5).rotateX(-Math.PI / 2).scale(0.25, 1, 1), shade); tail.position.z = 1.2; f.add(new THREE.Mesh(body, shade), tail); for (const s of [-1, 1]) rod(f, shade, v(s * 0.1, 0, -0.95), v(s * 0.45, 0.02, -1.35), 0.012, 0.006, 4); f.scale.setScalar(1 + (i % 3) * 0.3); root.add(f); return { f, tail }; });
    const { basins } = level.ground;
    this.ticks.push((w, _dt, time) => {
      let best = { d: Infinity, x: 0, z: 0, ux: 1, uz: 0 };
      for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, s = Math.max(0, Math.min(l, (w.x - a[0]) * ux + (w.z - a[1]) * uz)), x = a[0] + ux * s, z = a[1] + uz * s, d = w.distance({ x, z }); if (d < best.d) best = { d, x, z, ux, uz }; }
      fish.forEach(({ f, tail }, i) => {
        f.visible = best.d < 75;
        if (!f.visible) return;
        // They keep to the side on which somebody walks.
        const side = Math.max(-13, Math.min(13, (w.x - best.x) * -best.uz + (w.z - best.z) * best.ux)), t = time * (0.16 + i * 0.012) + i * 1.9, along = Math.sin(t) * 11, across = side * 0.75 + Math.cos(t * 1.7 + i) * 2.2;
        const x = best.x + best.ux * along - best.uz * across, z = best.z + best.uz * along + best.ux * across, dir = Math.cos(t) > 0 ? 1 : -1;
        f.position.set(x, basins.length ? Math.max(level.ground.at(x, z) + 0.3, basins.reduce((a, b) => (b.outline.length > a.outline.length ? b : a)).y - 0.07) : level.ground.at(x, z) + 0.4, z);
        f.rotation.y = Math.atan2(-best.ux * dir, -best.uz * dir) + Math.sin(time * 3 + i) * 0.09;
        tail.rotation.y = Math.sin(time * 5 + i) * 0.45;
      });
    });
  }
}

/** Turns every triangle round, after a mirroring. */
function flip(g: THREE.BufferGeometry): void {
  for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) { const t = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, t); }
}

const disc = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, turn = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, 6.3); g.fill(); };

/** A bear cub in a red scarf, cut out of plywood and painted by somebody's father. */
function bearTexture(): THREE.CanvasTexture {
  return canvas(128, 160, (g, r) => {
    g.clearRect(0, 0, 128, 160);
    const fur = '#7a4c22', pale = '#c89a5a';
    disc(g, 36, 24, 14, 14, fur); disc(g, 92, 24, 14, 14, fur); disc(g, 36, 24, 7, 7, pale); disc(g, 92, 24, 7, 7, pale);
    disc(g, 64, 112, 38, 44, fur); disc(g, 64, 118, 24, 30, pale);
    disc(g, 22, 92, 11, 25, fur, 0.6); disc(g, 108, 74, 11, 26, fur, 0.5); disc(g, 42, 150, 17, 10, fur); disc(g, 86, 150, 17, 10, fur);
    disc(g, 64, 46, 37, 33, fur); disc(g, 64, 57, 19, 15, pale); disc(g, 64, 49, 7, 5, '#1c120a');
    disc(g, 49, 39, 5, 6, '#f0e8d0'); disc(g, 79, 39, 5, 6, '#f0e8d0'); disc(g, 50, 40, 3, 4, '#120c08'); disc(g, 78, 40, 3, 4, '#120c08');
    g.strokeStyle = '#2a160a'; g.lineWidth = 2.5; g.beginPath(); g.arc(64, 54, 12, 0.35, Math.PI - 0.35); g.stroke();
    g.fillStyle = '#b02a1c'; g.beginPath(); g.moveTo(36, 74); g.lineTo(92, 74); g.lineTo(70, 88); g.lineTo(64, 104); g.lineTo(58, 88); g.closePath(); g.fill();
    // Forty winters have eaten some of the paint.
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 60; i++) disc(g, r() * 128, r() * 160, 1 + r() * 4, 1 + r() * 3, `rgba(${r() < 0.5 ? '150,140,118' : '60,40,24'},${0.3 + r() * 0.5})`);
    g.globalCompositeOperation = 'source-over';
  }, 12);
}

function towerTexture(): THREE.CanvasTexture {
  const t = canvas(256, 128, (g, r) => {
    grime(g, r, [112, 98, 72], 10, 40, 0.12);
    g.fillStyle = 'rgba(40,32,20,.35)'; for (let y = 0; y < 128; y += 5) g.fillRect(0, y, 256, 0.8); for (let x = 0; x < 256; x += 8) g.fillRect(x, 0, 0.7, 128);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(46,34,20,${r() * 0.3})`; g.fillRect(r() * 256, 0, 1 + r() * 3, 30 + r() * 90); }
  }, 33);
  t.repeat.set(3, 1);
  return t;
}

/** Somebody with a mask over the mouth and a camera in both hands, in a few tones of grey on bare concrete. */
function portrait(): THREE.CanvasTexture {
  return canvas(192, 256, (g, r) => {
    g.clearRect(0, 0, 192, 256);
    const D = 'rgba(34,30,26,.94)', M = 'rgba(92,82,68,.92)', L = 'rgba(186,174,148,.92)', W = 'rgba(214,206,184,.94)';
    // Coat and shoulders, fading out below.
    g.fillStyle = M; g.beginPath(); g.moveTo(10, 256); g.quadraticCurveTo(18, 178, 66, 162); g.lineTo(128, 162); g.quadraticCurveTo(176, 178, 184, 256); g.closePath(); g.fill();
    g.fillStyle = 'rgba(34,30,26,.5)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(24 + i * 18, 256); g.lineTo(40 + i * 13, 184 + (i % 3) * 8); g.lineTo(34 + i * 18, 256); g.fill(); }
    disc(g, 96, 92, 45, 58, L); disc(g, 122, 98, 20, 50, 'rgba(120,106,84,.65)');
    // A white cap, drawn down to the brows.
    g.fillStyle = W; g.beginPath(); g.moveTo(48, 74); g.quadraticCurveTo(52, 16, 98, 18); g.quadraticCurveTo(144, 20, 146, 74); g.quadraticCurveTo(96, 54, 48, 74); g.fill();
    g.strokeStyle = 'rgba(80,70,54,.7)'; g.lineWidth = 1.5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(60 + i * 18, 60); g.quadraticCurveTo(70 + i * 14, 38, 96, 20); g.stroke(); }
    for (const x of [76, 117]) { disc(g, x, 86, 12, 7, 'rgba(70,58,44,.8)'); disc(g, x, 87, 8, 4.5, W); disc(g, x + 1, 87, 4, 4.4, D); g.fillStyle = D; g.fillRect(x - 13, 74, 26, 3); }
    // The mask: only a piece of gauze.
    g.fillStyle = W; g.beginPath(); g.moveTo(54, 104); g.quadraticCurveTo(97, 92, 140, 104); g.quadraticCurveTo(136, 150, 97, 154); g.quadraticCurveTo(58, 150, 54, 104); g.fill();
    g.strokeStyle = 'rgba(90,80,62,.6)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(58 + i, 112 + i * 9); g.quadraticCurveTo(97, 104 + i * 11, 137 - i, 112 + i * 9); g.stroke(); }
    // The camera, held below the chin.
    g.fillStyle = D; g.fillRect(58, 172, 78, 46); g.fillRect(80, 163, 32, 12);
    disc(g, 97, 196, 20, 20, 'rgba(120,110,92,.95)'); disc(g, 97, 196, 15, 15, D); disc(g, 92, 190, 5, 5, 'rgba(200,196,180,.8)');
    for (const s of [0, 1]) for (let i = 0; i < 4; i++) disc(g, s ? 142 - i : 52 + i, 180 + i * 10, 11, 5.5, L, s ? -0.2 : 0.2);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 130; i++) disc(g, r() * 192, 30 + r() * 226, 0.6 + r() * 2.4, 1 + r() * 6, `rgba(0,0,0,${r() * 0.55})`);
    const fade = g.createLinearGradient(0, 214, 0, 256); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = fade; g.fillRect(0, 210, 192, 46);
    g.globalCompositeOperation = 'source-over';
  }, 91);
}
