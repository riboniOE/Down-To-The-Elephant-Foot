import * as THREE from 'three';
import { flashed, looms, turned } from '../sim/talk';
import { DOCTOR, MARKO, NINA, OKSANA as ROOTED, PAVEL, TARAS, type Friend, type Hazard, type Wall } from '../sim/friends';
import type { Monster } from '../sim/world';
import { SIDES, ease } from './actors';
import { Actor } from './beastActors';
import { rigOf } from './creatures';
import { BUILDS, OKSANA, SORE, doctor, marko, nina, oksana, pavel, taras, wrist, type Build } from './friendShapes';
import { glow } from './scenery';
import { skinOf, type P3 } from './sculpt';

const TAU = Math.PI * 2;
const solid = (color: number, rough = 0.6, metal = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const box = (w: number, h: number, d: number, m: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const rod = (r0: number, r1: number, h: number, m: THREE.Material, sides = 14): THREE.Mesh => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, sides), m);
const put = <T extends THREE.Object3D>(o: T, at: P3, turn: P3 = [0, 0, 0]): T => { o.position.set(...at); o.rotation.set(...turn); return o; };
const group = (...parts: THREE.Object3D[]): THREE.Group => { const g = new THREE.Group(); g.add(...parts); g.traverse((o) => { o.castShadow = true; }); return g; };

/** What a friend of Vera does with the body of a person. Each of them adds a way of moving, and what they carry. */
abstract class Person extends Actor {
  protected blow = 0;
  private struck = 0;

  constructor(make: Parameters<typeof rigOf>[0], protected readonly b: Build, skin = skinOf(0xc8c6c2, 80, 0.004)) {
    super(rigOf(make, skin));
    this.stays = true;
  }

  /** How far the end has come, from 0 to 1, and slowly enough to be seen. */
  protected end(m: Monster, seconds = 2.2): number { if (m.state !== 'dead' || m.bond?.freed) return 0; const t = Math.min(1, m.timer / seconds); return t * t * (3 - 2 * t); }
  /** 0 to 1 while an arm goes back, and then a short time in which it comes down. */
  protected swing(m: Monster, windup: number, dt: number): { back: number; down: number } {
    const now = m.bond?.act === 'blow';
    if (this.blow && !now) this.struck = 1;
    this.blow = now ? 1 - Math.max(0, m.bond!.clock) / windup : 0;
    this.struck = Math.max(0, this.struck - dt * 3.2);
    return { back: this.blow, down: this.struck };
  }

  /** Legs that walk, `long` steps of the hip. */
  protected step(p: number, long: number, bend = 0): void {
    const { rig } = this;
    SIDES.forEach(([, n], i) => {
      const a = p + i * Math.PI, s = Math.sin(a), lift = Math.max(0, Math.cos(a));
      rig.turn(`thigh${n}`, s * long + bend * 0.5);
      rig.turn(`shin${n}`, -lift * long * 1.15 - bend);
      rig.turn(`foot${n}`, lift * long * 0.35 + bend * 0.5);
    });
  }

  /** Goes down on the knees, sits back on the heels, and lets the head sink. */
  protected rest(k: number, turn = 0): void {
    const { rig, b } = this, thigh = b.hip * 0.47, shin = b.hip * 0.53 - 0.1;
    if (k <= 0) return;
    const knees = Math.min(1, k * 1.6), back = Math.max(0, (k - 0.45) / 0.55);
    rig.shift('pelvis', 0, -(shin - 0.02) * knees - thigh * 0.62 * back, thigh * 0.55 * back);
    rig.turn('pelvis', 0, 0, turn * 0.04 * back);
    for (const [, n] of SIDES) {
      rig.turn(`thigh${n}`, 0.12 * knees + 1.1 * back);
      rig.turn(`shin${n}`, -1.62 * knees - 1.02 * back);
      rig.turn(`foot${n}`, -1.2 * knees);
    }
    rig.turn('spine', -0.14 * back);
    rig.turn('chest', -0.24 * back, 0, turn * 0.06 * back);
    rig.turn('head', -0.62 * back, turn * 0.25 * back, turn * 0.12 * back);
    for (const [s, n] of SIDES) {
      rig.turn(`arm${n}`, 0.55 * back, 0, s * 0.05);
      rig.turn(`fore${n}`, 0.35 * back);
      rig.turn(`hand${n}`, 0.1 * back);
    }
  }
}

/** Pavel stands with his face to the wall. In the dark he runs bent low; in the light he puts his arms before his eyes. */
class Pavel extends Person {
  private low = 0;
  private shield = 0;
  private tall = 0;
  constructor() {
    super(pavel, BUILDS.pavel);
    const { head, lean, r } = this.b, black = solid(0x1c1c1c, 0.5), band = solid(0x9a4a22, 0.9);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(r * 0.99, 0.011, 6, 28), band);
    strap.scale.set(0.93, 1.06, 1);
    this.rig.hang('head', put(strap, [0, 0, 0], [Math.PI / 2 - 0.12, 0, 0]), [0, head + r * 0.5, lean + r * 0.12]);
    // The glass of the lamp is broken, and one splinter of it is left.
    const lamp = group(rod(0.034, 0.027, 0.045, black), put(new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 18), solid(0x8a8a84, 0.3, 0.8)), [0, 0.024, 0], [Math.PI / 2, 0, 0]), put(new THREE.Mesh(new THREE.CircleGeometry(0.028, 5, 0.4, 2.2), solid(0xb8c8c8, 0.1, 0.3)), [0, 0.023, 0], [-Math.PI / 2, 0, 0]));
    lamp.rotation.set(-Math.PI / 2 + 0.25, 0, 0.2);
    this.rig.hang('head', lamp, [0.008, head + r * 0.46, lean - r * 1.02]);
    for (const [k] of SIDES) this.light('head', r * 0.15, 0xc8dcff, [k * r * 0.36, head - r * 0.04, lean - r * 0.8], 0.09);
  }
  protected pose(m: Monster, dt: number, time: number): void {
    const { rig, walk } = this, t = time + this.phase, b = m.bond, lit = b?.glare ?? 0, wait = !b || b.roused < 0, { back, down } = this.swing(m, PAVEL.windup, dt), end = this.end(m);
    this.low = ease(this.low, wait ? 0 : 1 - lit * 0.7, dt * 5);
    this.shield = ease(this.shield, wait || back || m.state === 'dead' ? 0 : lit, dt * 6);
    // Without an answer he stands up, until the head bends under the ceiling.
    this.tall = ease(this.tall, wait && looms(m) ? 1 : 0, dt * 2.2);
    this.root.scale.setScalar(1 + this.tall * 0.14);
    this.phase += dt * walk * (12.5 - lit * 8);
    const p = this.phase, { low, shield } = this, breath = Math.sin(t * 1.6) * 0.012 + this.tall * Math.sin(t * 5.5) * 0.035, long = walk * (0.85 - lit * 0.5);
    rig.shift('pelvis', 0, -0.24 * low + Math.abs(Math.sin(p)) * 0.05 * walk, 0);
    rig.turn('pelvis', -0.2 * low, Math.sin(p) * 0.1 * walk);
    rig.turn('spine', -0.32 * low + breath, 0, Math.sin(p) * 0.05 * walk);
    rig.turn('chest', -0.3 * low + breath - down * 0.4, back * 0.5 - down * 0.7 + this.flinch * 0.25);
    // He listens. The head turns in small jerks, and never quite to where one stands.
    const jerk = Math.floor(t * 1.7);
    rig.turn('head', (wait ? (turned(m) ? 0.1 : -0.22) - this.tall * 0.45 : 0.62 * low) - shield * 0.3 - this.flinch * 0.3, wait ? 0 : Math.sin(jerk * 12.9) * 0.3 + shield * 0.5, wait ? 0 : Math.sin(jerk * 7.7) * 0.22);
    this.step(p, long, low * 0.45);
    SIDES.forEach(([k, n], i) => {
      const s = Math.sin(p + i * Math.PI + Math.PI), strike = i ? back * -0.8 + down * 2.1 : 0;
      rig.turn(`arm${n}`, s * long * 0.8 + low * 0.45 + shield * 1.9 + strike, shield * k * 0.35, k * (0.05 + back * 0.4 * i - shield * 0.35));
      rig.turn(`fore${n}`, 0.12 + low * 0.35 + shield * 1.5 + (i ? back * 1.2 : 0), 0, -k * shield * 0.4);
      // With one hand he feels his way along the wall.
      if (wait && i && !turned(m)) { rig.turn(`arm${n}`, 1.35 + Math.sin(t * 0.7) * 0.06, 0, 0.1); rig.turn(`fore${n}`, 0.25 + Math.sin(t * 0.7 + 1) * 0.06); }
      rig.turn(`hand${n}`, down * 0.3);
    });
    this.rest(end, 1);
    this.glow((1 - end) * (0.32 + lit * 0.7), 0.3);
  }
}

const NAMES = ['Betula pendula', 'Salix alba', 'Viola odorata', 'Paris quadrifolia', 'Caltha palustris', 'Я'];
/** A paper label on a thread, written by hand. */
export function label(i: number): THREE.Group {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 72;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e6dfc8'; g.fillRect(0, 0, 128, 72);
  g.fillStyle = 'rgba(120,96,50,.18)'; g.fillRect(0, 50, 128, 22); g.fillRect(90, 0, 38, 72);
  g.fillStyle = '#2a2c4a'; g.textAlign = 'center';
  g.font = NAMES[i].length > 1 ? 'italic 17px Georgia, serif' : 'italic 44px Georgia, serif';
  g.fillText(NAMES[i], 64, NAMES[i].length > 1 ? 41 : 52);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.073), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }));
  const back = put(paper.clone(), [0, -0.17, -0.001], [0, Math.PI, 0]);
  return group(put(paper, [0, -0.17, 0]), back, put(rod(0.0015, 0.0015, 0.13, solid(0xc8bfa0, 1), 4), [0, -0.068, 0]));
}

/** Oksana is a birch until she opens her arms. She glides on her roots, and never lifts one. */
class Oksana extends Person {
  private readonly labels: THREE.Group[] = [];
  private readonly hand: THREE.Mesh;
  private awake = 0;
  /** Runs on with the wind, and stops with it. */
  private air = 0;
  private calm = 0;
  constructor() {
    super(oksana, BUILDS.nina, skinOf(0xaeaca6, 46, 0.007));
    const steel = solid(0xc8c4b8, 0.25, 0.9), [x, y, z] = OKSANA.wrist;
    // The watch still goes.
    this.hand = put(box(0.003, 0.018, 0.002, solid(0x111111)), [0, 0, 0]);
    this.hand.geometry.translate(0, 0.008, 0);
    const watch = group(put(rod(0.031, 0.031, 0.013, steel, 20), [0, 0, 0], [Math.PI / 2, 0, 0]), put(new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), solid(0xf0ecdc, 0.5)), [0, 0, 0.0075]), put(this.hand, [0, 0, 0.0095]),
      put(new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.012, 6, 20), solid(0x3a2218, 0.8)), [0, 0, -0.045], [0, Math.PI / 2, 0]));
    watch.rotation.set(0, Math.PI, 0);
    this.rig.hang('handL', watch, [x + 0.055, y - 0.01, z + 0.012]);
    const twigs: [string, P3][] = [['head', [0.32, 2.72, -0.12]], ['foreR', [0.74, 1.6, -0.14]], ['head', [-0.3, 2.7, -0.16]], ['foreL', [-0.66, 1.56, -0.08]], ['armR', [0.44, 1.7, -0.08]], ['chest', [0.03, 1.72, -0.17]]];
    twigs.forEach(([bone, at], i) => { const l = label(i); this.rig.hang(bone, l, at); this.labels.push(l); });
  }
  protected pose(m: Monster, dt: number, time: number): void {
    const { rig, walk } = this, t = time + this.phase, b = m.bond, wait = !b || b.roused < 0, send = b?.act === 'send' ? Math.sin(Math.min(1, 1 - b.clock) * Math.PI) : 0;
    const { back, down } = this.swing(m, ROOTED.windup, dt), end = this.end(m, 3);
    this.awake = ease(this.awake, wait ? 0 : 1 - end, dt * 2.4);
    this.calm = ease(this.calm, wait && looms(m) ? 1 : 0, dt * 3);
    this.air += dt * (1 - this.calm);
    const { awake, air } = this, wind = Math.sin(air * 0.9) * 0.02 + Math.sin(air * 2.3) * 0.008;
    rig.turn('trunk', -0.1 * awake - 0.12 * send + wind * 0.4, 0, wind + Math.sin(t * 2.6) * 0.05 * walk);
    rig.turn('chest', -0.16 * awake - 0.25 * send - down * 0.3 + this.flinch * 0.08, back * 0.6 - down * 0.9, wind);
    rig.turn('head', -0.1 + 0.18 * awake + send * 0.25, Math.sin(t * 0.5) * 0.12 * awake, wind * 2 + 0.05);
    SIDES.forEach(([k, n], i) => {
      // As a tree her arms point up; awake they come forward.
      const up = (1 - awake) * 1.05, strike = i ? 0 : back * -0.7 + down * 1.4;
      rig.turn(`arm${n}`, awake * 0.35 + send * -0.6 + strike, k * awake * 0.35, k * (up + send * 0.3 + wind) - k * end * 0.1);
      rig.turn(`fore${n}`, awake * 0.25 - send * 0.7, k * awake * 0.55 + (i ? 0 : back * -0.4), k * (up * 0.6 + wind * 2));
      rig.turn(`hand${n}`, Math.sin(t * 1.7 + k) * 0.06 - send * 0.5, 0, 0);
    });
    this.labels.forEach((l, i) => l.rotation.set(Math.sin(air * 1.9 + i) * 0.12, Math.sin(air * 0.8 + i * 2) * 0.7, Math.sin(air * 1.5 + i * 1.4) * 0.14));
    // The watch stops when she does.
    if (m.state !== 'dead') this.hand.rotation.z = -Math.floor(time) * (TAU / 60);
  }
}

/** Marko beats the time with his right hand, on the door or on his own chest, and a lamp on the set counts with him. */
class Marko extends Person {
  private beat = 0;
  private count = 0;
  constructor() {
    super(marko, BUILDS.marko);
    const { head, lean, r, shoulder } = this.b, black = solid(0x18181a, 0.45), metal = solid(0x9a9c9e, 0.3, 0.85), leather = solid(0x3a2a20, 0.8);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(r * 1.13, 0.013, 8, 26, Math.PI), metal);
    this.rig.hang('head', bow, [0, head + r * 0.1, lean + r * 0.1]);
    for (const [k] of SIDES) this.rig.hang('head', group(put(rod(0.056, 0.056, 0.036, black, 20), [0, 0, 0], [0, 0, Math.PI / 2]), put(new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.018, 8, 20), leather), [-k * 0.02, 0, 0], [0, Math.PI / 2, 0]), put(rod(0.026, 0.026, 0.01, metal, 16), [k * 0.022, 0, 0], [0, 0, Math.PI / 2])), [k * r * 1.08, head - r * 0.1, lean + r * 0.06]);
    // The set hangs on his chest.
    const green = solid(0x4c5840, 0.7), y = shoulder - 0.27, z = lean * 0.4 - 0.2, dial = new THREE.Mesh(new THREE.CircleGeometry(0.036, 20), glow(0xffc870, 0.55));
    this.rig.hang('chest', group(box(0.27, 0.17, 0.085, green), put(dial, [-0.07, 0.025, -0.0435], [0, Math.PI, 0]), ...[0, 1, 2].map((i) => put(rod(0.014, 0.014, 0.02, black, 10), [0.02 + i * 0.04, -0.045, -0.05], [Math.PI / 2, 0, 0])), put(box(0.29, 0.02, 0.09, black), [0, 0.09, 0]), put(rod(0.005, 0.005, 0.5, black, 6), [-0.17, 0.27, 0.06], [-0.2, 0, 0.32])), [0, y, z]);
    this.light('chest', 0.014, 0xff3018, [0.055, y + 0.04, z - 0.05], 0.2);
  }
  protected pose(m: Monster, dt: number, time: number): void {
    const { rig, walk } = this, t = time + this.phase, b = m.bond, wait = !b || b.roused < 0, end = this.end(m), rest = b?.act === 'rest' ? 1 : 0;
    // Before the fight he taps on the door in the same time.
    const count = wait && b && (b.aid === 1 || b.act === 'beat') ? b.n : wait && b?.act === 'pause' ? 0 : wait ? Math.floor(((time * 1000) % (MARKO.beat * 1000 * 14)) / (MARKO.beat * 1000)) : b?.act === 'again' ? 99 : b?.act === 'tap' ? b.n : 0;
    if (count !== this.count) { this.count = count; if (count && (!wait || count <= MARKO.beats)) this.beat = 1; }
    this.beat = Math.max(0, this.beat - dt * 5);
    this.phase += dt * walk * 6;
    const p = this.phase, hit = this.beat, lift = !wait && b?.act === 'tap' ? b.n / MARKO.beats : 0, wave = !wait && b?.act === 'rest' ? Math.max(0, (b.clock - MARKO.rest + 0.5) * 2) : 0;
    rig.shift('pelvis', 0, Math.abs(Math.sin(p)) * 0.03 * walk - rest * 0.1 - wave * 0.12, 0);
    rig.turn('pelvis', 0, Math.sin(p) * 0.06 * walk);
    rig.turn('spine', -0.1 - rest * 0.28 - wave * 0.2);
    rig.turn('chest', -0.08 - rest * 0.18 + lift * 0.18, 0, this.flinch * 0.14);
    rig.turn('head', -0.15 - rest * 0.35 + lift * 0.3 + hit * 0.12, Math.sin(t * 0.45) * 0.25 * (1 - lift), Math.sin(t * 0.7) * 0.12);
    this.step(p, walk * 0.42, rest * 0.25 + wave * 0.3);
    rig.turn('armR', wait ? 1.25 - hit * 0.15 : 0.75 + lift * 0.4 - wave * 0.4 - hit * 0.2, 0, wait ? 0 : -0.42);
    rig.turn('foreR', wait ? 0.45 + hit * 0.35 : 1.45 - hit * 0.3 - wave);
    rig.turn('handR', hit * 0.4);
    // The left hand turns the dial. There is still nobody.
    const hear = (1 - rest) * (1 - wave);
    rig.turn('armL', 0.75 * hear + 0.15, 0, -0.95 * hear - 0.05);
    rig.turn('foreL', 1.7 * hear + 0.15, 0, 1.15 * hear);
    rig.turn('handL', 0.2 * hear);
    this.rest(end, -1);
    this.glow((1 - end) * (0.15 + hit * 1.2 + wave * 1.6), 0.55);
  }
}

/** Taras moves like a wall that has decided to walk. The trowel is part of the right hand. */
class Taras extends Person {
  private run = 0;
  constructor() {
    super(taras, BUILDS.taras, skinOf(0xb4b0aa, 34, 0.009));
    const { head, lean, r } = this.b, yellow = solid(0xb8901c, 0.55), steel = solid(0xa8a8a4, 0.35, 0.85), wood = solid(0x6a4426, 0.8);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.22, 22, 12, 0, TAU, 0, Math.PI / 2), yellow), brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.42, r * 1.46, 0.018, 24), yellow);
    cap.scale.set(0.98, 0.95, 1.12); brim.scale.set(0.95, 1, 1.16);
    this.rig.hang('head', group(cap, put(brim, [0, 0.004, -0.018]), ...[-1, 0, 1].map((k) => { const rib = new THREE.Mesh(new THREE.TorusGeometry(r * (1.2 - Math.abs(k) * 0.07), 0.012, 6, 20, Math.PI), yellow); rib.scale.set(1.12, 0.97, 1.6); return put(rib, [k * r * 0.42, 0, 0], [0, Math.PI / 2, 0]); })), [0, head + r * 0.38, lean + r * 0.06]);
    const blade = new THREE.Shape([new THREE.Vector2(-0.1, 0), new THREE.Vector2(0.1, 0), new THREE.Vector2(0.075, -0.2), new THREE.Vector2(0, -0.42), new THREE.Vector2(-0.075, -0.2)]);
    const trowel = group(new THREE.Mesh(new THREE.ExtrudeGeometry(blade, { depth: 0.012, bevelEnabled: false }), steel), put(rod(0.012, 0.012, 0.12, steel, 8), [0, 0.04, 0.02], [0.5, 0, 0]), put(rod(0.032, 0.026, 0.17, wood, 10), [0, 0.13, 0.05], [0.1, 0, 0])), h = wrist(this.b, 1);
    trowel.rotation.set(0, Math.PI / 2, 0);
    this.rig.hang('handR', trowel, [h[0] - 0.05, h[1] - 0.26, h[2] - 0.03]);
    for (const [k] of SIDES) this.light('head', r * 0.09, 0xffc878, [k * r * 0.36, head - r * 0.02, lean - r * 0.86], 0.16);
    for (const [at, size] of SORE) this.light('chest', size * 0.3, 0xe04818, [at[0], at[1], at[2] + size * 0.14], size * 4.4);
  }
  protected pose(m: Monster, dt: number, time: number): void {
    const { rig, walk } = this, t = time + this.phase, b = m.bond, act = b?.act ?? '', wait = !b || b.roused < 0, end = this.end(m, 2.8), stun = act === 'stun' ? 1 : 0, brace = act === 'brace' ? 1 - b!.clock / TARAS.windup : 0, build = act === 'build' ? 1 : 0;
    this.run = ease(this.run, act === 'charge' ? 1 : 0, dt * 8);
    const { run } = this;
    this.phase += dt * walk * (4 + run * 9);
    const p = this.phase, breath = Math.sin(t * 1.3), long = walk * (0.4 + run * 0.35);
    rig.shift('pelvis', 0, Math.abs(Math.sin(p)) * 0.07 * walk + breath * 0.01 - 0.2 * Math.max(brace, stun) - build * 0.25, 0);
    rig.turn('pelvis', -0.2 * run, Math.sin(p) * 0.09 * walk);
    rig.turn('spine', -0.25 * run - 0.15 * brace - 0.35 * stun - build * 0.35 + breath * 0.01, 0, Math.sin(p) * 0.05 * walk);
    rig.turn('chest', -0.2 * run - 0.2 * brace - 0.3 * stun - build * 0.2 + this.flinch * 0.05 + breath * 0.015, -run * 0.35 - Math.sin(p) * 0.1 * walk);
    rig.turn('head', (wait ? -0.12 : 0.1) + run * 0.35 + brace * 0.25 - stun * 0.4, stun ? Math.sin(t * 2.4) * 0.45 : wait ? Math.sin(t * 0.3) * 0.5 : run * 0.3);
    this.step(p, long, brace * 0.35 + stun * 0.4 + build * 0.55);
    // Three strokes of the trowel, and there is a wall.
    const stroke = build * Math.sin(t * 16);
    // On guard he stands with his arms at his sides.
    rig.turn('armR', wait ? 0.12 + breath * 0.02 : -Math.sin(p) * long * 0.7 + build * (1.1 + stroke * 0.35) + brace * -0.5 + run * 0.7 + stun * 0.2, 0, wait ? 0.04 : -build * 0.4 + 0.05);
    rig.turn('foreR', wait ? 0.3 : 0.2 + build * 0.5 + run * 1.1 + brace * 0.7, 0, 0);
    rig.turn('armL', wait ? 0.12 - breath * 0.02 : Math.sin(p) * long * 0.7 + build * 0.8 + run * 1.15 - brace * 0.3 + stun * 0.2, 0, wait ? -0.04 : -0.05);
    rig.turn('foreL', wait ? 0.3 : 0.2 + build * 0.7 + run * 1.2 + brace * 0.6, 0, 0);
    rig.turn('handR', stroke * 0.3);
    rig.turn('handL', 0);
    this.rest(end, 1);
    this.glow((1 - end) * (0.55 + 0.2 * breath + stun * 0.7 + this.flinch * 0.3), 0.42);
  }
}

/** Nina hangs in the air like the other hags, and looks at everything through the camera. */
class Nina extends Person {
  private lift = 0;
  private burst = 0;
  private last = 0;
  readonly camera: THREE.Group;
  /** What moves with the camera when she lifts it: the camera itself, the lamp of the flash, and the glow around it. */
  private readonly held: { thing: THREE.Object3D; y: number; z: number }[];
  constructor() {
    super(nina, BUILDS.nina);
    const { shoulder, lean } = this.b, black = solid(0x1a1a1a, 0.5), chrome = solid(0xb8b8b4, 0.25, 0.9), leather = solid(0x2a201c, 0.8);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), solid(0x2a3450, 0.05, 0.6));
    this.camera = group(box(0.15, 0.058, 0.05, black), put(box(0.152, 0.024, 0.052, chrome), [0, 0.04, 0]), put(box(0.05, 0.026, 0.045, chrome), [0, 0.063, 0]), put(rod(0.036, 0.038, 0.05, black, 20), [0, -0.002, -0.045], [Math.PI / 2, 0, 0]), put(rod(0.034, 0.034, 0.008, chrome, 20), [0, -0.002, -0.07], [Math.PI / 2, 0, 0]), put(lens, [0, -0.002, -0.0745], [0, Math.PI, 0]),
      put(box(0.02, 0.05, 0.02, black), [0.055, 0.075, 0]), put(rod(0.052, 0.022, 0.03, chrome, 18), [0.055, 0.115, -0.014], [-Math.PI / 2, 0, 0]));
    this.rig.hang('chest', this.camera, [0, shoulder - 0.29, lean * 0.4 - 0.165]);
    for (const k of [-1, 1]) this.rig.hang('chest', put(box(0.012, 0.32, 0.004, leather), [0, 0, 0], [0.18, 0, k * 0.27]), [k * 0.078, shoulder - 0.11, lean * 0.4 - 0.128]);
    this.light('chest', 0.02, 0xffffff, [0.055, shoulder - 0.175, lean * 0.4 - 0.205], 1.1);
    this.held = [this.camera, this.lights[0].mesh, this.shines[0]].map((thing) => ({ thing, y: thing.position.y, z: thing.position.z }));
    for (const [k] of SIDES) this.light('head', this.b.r * 0.07, 0xfff0d8, [k * this.b.r * 0.36, this.b.head - this.b.r * 0.03, lean - this.b.r * 0.82], 0.09);
  }
  protected pose(m: Monster, dt: number, time: number): void {
    const { rig } = this, t = time + this.phase, b = m.bond, wait = !b || b.roused < 0, end = this.end(m, 2.6), aim = b?.act === 'aim' ? 1 - Math.max(0, b.clock) / NINA.aim : 0, { back, down } = this.swing(m, NINA.windup, dt);
    // Before the fight a flash goes off now and then, all by itself.
    const lit = m.state === 'dead' ? 0 : flashed(m), flash = b?.talks ? -b.n : wait ? Math.floor(t / 3.4) : (b?.n ?? 0);
    if (flash !== this.last) { this.last = flash; this.burst = 1; }
    this.burst = Math.max(0, this.burst - dt * 3.5);
    // In a talk she looks at Sapper through the camera all the time.
    this.lift = ease(this.lift, aim > 0 || b?.talks ? 1 : 0, dt * 7);
    const { lift } = this;
    rig.mesh.position.y = (1 - end) * (0.16 + Math.sin(t * 1.4) * 0.05) - end * 0.12;
    rig.shift('pelvis', 0, 0, 0);
    rig.turn('pelvis', this.walk * -0.22 + Math.sin(t * 1.1) * 0.05, 0, Math.sin(t * 0.8) * 0.04);
    rig.turn('spine', -0.05 - back * 0.1);
    rig.turn('chest', -0.08 - down * 0.35 + this.flinch * 0.2, back * 0.5 - down * 0.6);
    // Her head lies on one side, as when somebody looks for the right picture.
    rig.turn('head', 0.05 - lift * 0.12, Math.sin(t * 0.6) * 0.18 * (1 - lift), 0.18 + Math.sin(t * 0.9) * 0.1 - lift * 0.3);
    for (const { thing, y, z } of this.held) { thing.visible = !b || b.aid < 1; thing.position.y = y + lift * 0.42; thing.position.z = z - lift * 0.16; }
    for (const [k, n] of SIDES) {
      rig.turn(`thigh${n}`, 0); rig.turn(`shin${n}`, 0);
      const strike = k > 0 ? back * 1 - down * 0.2 : back * 0.6;
      rig.turn(`arm${n}`, 0.18 + Math.sin(t * 1.2 + k) * 0.06 + lift * 0.5 + strike + down * 1.1, 0, k * (0.1 - lift * 0.22 + back * 0.6));
      rig.turn(`fore${n}`, 0.35 + lift * 1.6 + back * 0.6, 0, -k * lift * 0.12);
      rig.turn(`hand${n}`, lift * -0.25 + down * 0.4);
    }
    if (end) {
      // She folds up over the camera, and it stays in her hands.
      rig.shift('pelvis', 0, -0.62 * end, 0);
      rig.turn('spine', -0.3 * end); rig.turn('chest', -0.45 * end); rig.turn('head', -0.4 * end, 0, 0.18);
      for (const [k, n] of SIDES) { rig.turn(`arm${n}`, 0.18 + 0.55 * end, 0, k * (0.1 - 0.4 * end)); rig.turn(`fore${n}`, 0.35 + 1.05 * end); }
    }
    this.glow(end ? Math.max(0, 0.4 - end) : 0.12 + aim * aim * 1.2 + lit * 0.35 + this.burst * (b?.talks ? 1.2 : 3), 0.5);
  }
}

/** The doctor walks as one walks through a ward. The recorder runs in the left hand, and in the right one he holds a syringe. */
class Doctor extends Person {
  private readonly reels: THREE.Mesh[];
  private readonly set: THREE.Group;
  private kneel = 0;
  constructor() {
    super(doctor, BUILDS.doctor);
    const { head, lean, r, shoulder } = this.b, grey = solid(0x5a5c58, 0.5), black = solid(0x161616, 0.5), chrome = solid(0xc4c4be, 0.2, 0.9), reel = solid(0x8a6a4a, 0.6);
    this.reels = [-1, 1].map((k) => put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 5), reel), [k * 0.043, 0.012, -0.034], [Math.PI / 2, 0, 0]));
    this.set = group(box(0.19, 0.115, 0.055, grey), put(box(0.165, 0.075, 0.004, black), [0, 0.012, -0.029]), ...this.reels, ...[0, 1, 2, 3].map((i) => put(box(0.022, 0.016, 0.012, chrome), [-0.045 + i * 0.03, -0.045, -0.03])), put(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.007, 6, 14, Math.PI), black), [0, 0.057, 0]));
    const h = wrist(this.b, -1);
    this.set.rotation.set(-0.35, 0, 0);
    this.rig.hang('handL', this.set, [h[0] + 0.015, h[1] - 0.13, h[2] - 0.05]);
    this.light('handL', 0.011, 0xff2010, [h[0] + 0.09, h[1] - 0.075, h[2] - 0.085], 0.34);
    const w = wrist(this.b, 1), glass = new THREE.MeshStandardMaterial({ color: 0xbfd8c0, roughness: 0.1, transparent: true, opacity: 0.6 });
    const needle = group(rod(0.014, 0.014, 0.09, glass, 12), put(rod(0.009, 0.009, 0.07, solid(0x9ad830, 0.3), 10), [0, 0, 0]), put(rod(0.0018, 0.001, 0.07, chrome, 5), [0, -0.08, 0]), put(rod(0.004, 0.004, 0.05, chrome, 6), [0, 0.065, 0]), put(rod(0.013, 0.013, 0.004, chrome, 12), [0, 0.09, 0]));
    needle.rotation.set(0.9, 0, 0);
    this.rig.hang('handR', needle, [w[0] - 0.02, w[1] - 0.12, w[2] - 0.07]);
    // Round glasses, one of them cracked.
    const wire = solid(0x4a4238, 0.3, 0.8), lens = new THREE.MeshStandardMaterial({ color: 0xcfe0e0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35 });
    const eyes = SIDES.flatMap(([k]) => [put(new THREE.Mesh(new THREE.TorusGeometry(r * 0.27, 0.0035, 6, 20), wire), [k * r * 0.37, 0, 0]), put(new THREE.Mesh(new THREE.CircleGeometry(r * 0.26, 18), lens), [k * r * 0.37, 0, 0], [0, Math.PI, 0]), put(box(0.003, 0.003, r * 1.1, wire), [k * r * 0.72, r * 0.05, r * 0.5], [0, k * 0.16, 0])]);
    this.rig.hang('head', group(...eyes, put(box(r * 0.22, 0.0035, 0.0035, wire), [0, 0, 0])), [0, head - r * 0.05, lean - r * 1.08]);
    const scope = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.007, 6, 20, Math.PI * 1.25), black);
    this.rig.hang('chest', group(put(scope, [0, 0, 0], [1.25, 0, -Math.PI * 1.12]), put(rod(0.0055, 0.0055, 0.2, black, 6), [0.045, -0.13, -0.105], [0.12, 0, 0.06]), put(rod(0.02, 0.02, 0.012, chrome, 14), [0.04, -0.24, -0.112], [Math.PI / 2, 0, 0])), [0, shoulder + 0.02, lean * 0.5 - 0.005]);
  }
  protected pose(m: Monster, dt: number, time: number): void {
    const { rig, walk } = this, t = time + this.phase, b = m.bond, wait = !b || b.roused < 0, end = this.end(m, 2.8), runs = m.state !== 'dead' && (b?.tape ?? 1) > 0, { back, down } = this.swing(m, DOCTOR.windup, dt);
    this.kneel = ease(this.kneel, b?.act === 'heal' && m.state !== 'dead' ? 1 : 0, dt * 6);
    this.phase += dt * walk * (runs ? 4.6 : 7);
    const p = this.phase, k = this.kneel, calm = runs ? 1 : 0;
    rig.shift('pelvis', 0, Math.abs(Math.sin(p)) * 0.02 * walk, 0);
    rig.turn('pelvis', 0, Math.sin(p) * 0.06 * walk);
    rig.turn('spine', -0.04 + Math.sin(t * 0.4) * 0.01);
    rig.turn('chest', -0.05 - down * 0.3 + this.flinch * 0.1, back * 0.35 - down * 0.5);
    rig.turn('head', -0.06 + (1 - calm) * 0.1, Math.sin(t * 0.35) * 0.18, 0.08 + (calm ? 0 : Math.sin(Math.floor(t * 9) * 3.1) * 0.12));
    this.step(p, walk * 0.4);
    // He holds the recorder out, as if it were for whoever comes.
    rig.turn('armL', 0.35 + calm * 0.2, 0, 0.1);
    rig.turn('foreL', 1.05 - (1 - calm) * 0.8);
    rig.turn('handL', -0.2);
    rig.turn('armR', -Math.sin(p) * 0.2 * walk + (wait ? 0.05 : 0.3) + back * 0.9 + down * 0.4, 0, back * 0.3);
    rig.turn('foreR', wait ? 0.15 : 0.7 + back * 0.9 - down * 0.7);
    rig.turn('handR', 0);
    if (k > 0.02) { this.rest(k * 0.6); rig.turn('armR', 0.7 * k, 0, -0.4 * k); rig.turn('foreR', 1.5 * k + Math.sin(t * 11) * 0.12 * k); }
    this.rest(end);
    if (runs) this.reels.forEach((r) => { r.rotation.y = -t * 2.4; });
    this.glow(runs ? 0.7 + 0.3 * Math.sin(t * 5) : 0, 0.6);
  }
}

export type FriendActor = Pavel | Oksana | Marko | Taras | Nina | Doctor;
export function friendActor(kind: Friend): FriendActor {
  return kind === 'pavel' ? new Pavel() : kind === 'oksana' ? new Oksana() : kind === 'marko' ? new Marko() : kind === 'taras' ? new Taras() : kind === 'nina' ? new Nina() : new Doctor();
}

let barkRoot: { geometry: THREE.BufferGeometry; material: THREE.Material } | null = null;
/** The ground heaves where a root is about to come up, and then it stands there for a moment. */
export class RootView {
  readonly root = new THREE.Group();
  private readonly mound: THREE.Mesh;
  private readonly spikes: THREE.Group;
  constructor() {
    barkRoot ??= { geometry: new THREE.ConeGeometry(0.11, 1.5, 7, 5).translate(0, 0.75, 0), material: solid(0x5a4a3c, 0.95) };
    this.mound = new THREE.Mesh(new THREE.RingGeometry(0.15, 1.1, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c140c, transparent: true, opacity: 0, depthWrite: false }));
    this.mound.position.y = 0.04;
    this.spikes = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const spike = new THREE.Mesh(barkRoot.geometry, barkRoot.material), a = i * 1.05;
      spike.position.set(Math.cos(a) * (i ? 0.4 : 0), 0, Math.sin(a) * (i ? 0.4 : 0));
      spike.rotation.set(Math.sin(a) * 0.45, a, -Math.cos(a) * 0.45);
      spike.scale.setScalar(i ? 0.72 : 1.1);
      spike.castShadow = true;
      this.spikes.add(spike);
    }
    this.root.add(this.mound, this.spikes);
  }
  update(h: Hazard): void {
    const wait = Math.min(1, h.age / h.at), up = h.age - h.at;
    this.root.position.set(h.x, h.y, h.z);
    (this.mound.material as THREE.MeshBasicMaterial).opacity = up < 0 ? wait * 0.75 : Math.max(0, 0.7 - up * 0.5);
    this.mound.scale.setScalar(0.6 + wait * 0.55);
    const high = up < 0 ? -0.97 + wait * 0.06 + Math.sin(h.age * 50) * 0.01 : up < 1 ? Math.min(0, -0.9 + up * 12) : -(up - 1) * 1.9;
    this.spikes.position.y = high * 1.5;
    this.spikes.visible = h.age > h.at * 0.5;
  }
}

/** The wave that Marko sends out: a low wall of blue noise, on the ground. */
export class RingView {
  readonly root = new THREE.Group();
  private readonly skin: THREE.MeshBasicMaterial;
  constructor() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 32;
    const g = c.getContext('2d')!;
    for (let x = 0; x < 256; x += 2) { const tall = 6 + Math.abs(Math.sin(x * 0.37) + Math.sin(x * 1.13)) * 12; const fade = g.createLinearGradient(0, 32 - tall, 0, 32); fade.addColorStop(0, 'rgba(160,220,255,0)'); fade.addColorStop(1, 'rgba(190,232,255,1)'); g.fillStyle = fade; g.fillRect(x, 32 - tall, 1.6, tall); }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping; map.repeat.x = 10;
    this.skin = new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    this.root.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0), this.skin));
  }
  update(h: Hazard): void {
    const r = Math.max(0.1, h.age * MARKO.wave), left = 1 - r / h.at;
    this.root.position.set(h.x, h.y + 0.03, h.z);
    this.root.scale.set(r, 0.62 + 0.3 * left, r);
    this.root.rotation.y = h.age * 9;
    this.skin.opacity = Math.min(1, left * 2.4);
  }
}

/** Rows of bricks that rise out of the ground, and sink back before they fall. */
export class WallView {
  readonly root = new THREE.Group();
  private readonly bricks: THREE.InstancedMesh;
  /** The place that is still empty, and what belongs into it. */
  private filled = false;
  private readonly gap: { n: number; m: THREE.Matrix4 } | null = null;
  constructor(wall: Wall) {
    const rows = 7, across = Math.round(wall.long / 0.3), high = TARAS.wall / rows, m = new THREE.Matrix4(), turn = new THREE.Quaternion(), color = new THREE.Color();
    this.bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.285, high * 0.9, 0.36), solid(0xffffff, 0.95), rows * across);
    for (let r = 0; r < rows; r++) for (let i = 0; i < across; i++) {
      const n = r * across + i, off = Math.sin(n * 12.9) * 0.02;
      turn.setFromEuler(new THREE.Euler(0, off * 2, off));
      m.compose(new THREE.Vector3((i - (across - 1) / 2 + (r % 2 ? 0.25 : -0.25)) * 0.3, (r + 0.5) * high, off), turn, new THREE.Vector3(1, 1, 1));
      if (wall.keeps && r === 5 && i === Math.floor(across / 2)) { this.gap = { n, m: m.clone() }; m.makeScale(0, 0, 0); }
      this.bricks.setMatrixAt(n, m);
      this.bricks.setColorAt(n, color.setRGB(0.36, 0.13, 0.08).multiplyScalar(0.8 + 0.4 * Math.abs(Math.sin(n * 7.7))));
    }
    this.bricks.castShadow = this.bricks.receiveShadow = true;
    const mortar = box(wall.long, TARAS.wall * 0.97, 0.3, solid(0x7a756a, 1));
    mortar.position.y = TARAS.wall * 0.485;
    if (this.gap) { const hole = box(0.27, high * 0.86, 0.372, new THREE.MeshBasicMaterial({ color: 0x0c0908 })); hole.position.setFromMatrixPosition(this.gap.m); hole.name = 'hole'; this.root.add(hole); }
    this.root.add(this.bricks, mortar);
    this.root.rotation.y = wall.turn;
  }
  update(wall: Wall): void {
    const up = wall.keeps ? 1 : Math.min(1, wall.age * 7), old = wall.keeps ? 0 : Math.max(0, wall.age - TARAS.stands + 1.2);
    if (this.gap && wall.whole && !this.filled) { this.filled = true; this.root.getObjectByName('hole')!.visible = false; this.bricks.setMatrixAt(this.gap.n, this.gap.m); this.bricks.instanceMatrix.needsUpdate = true; }
    this.root.position.set(wall.x + Math.sin(wall.age * 60) * 0.012 * old, wall.y - TARAS.wall * (1 - up), wall.z);
  }
}
