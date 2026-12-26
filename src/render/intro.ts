import * as THREE from 'three';
import { LANDING } from '../level/city';
import { CUES, PART, ROOF, eyeAt, helicopterAt, tailAt, type Cue, type Start } from '../sim/flight';
import type { Monster } from '../sim/world';
import { INTRO_LINES, type Line } from '../story';
import { Khort, Likho, halo } from './actors';
import { beastActor, type BeastActor } from './beastActors';
import { Helicopter } from './helicopter';

const $ = (id: string) => document.getElementById(id)!;

/** Something that plays before the player gets the controls, and holds the camera until then. */
export interface Opening {
  time: number;
  readonly root: THREE.Group;
  /** Where shadows and grass are needed. */
  readonly focus: { x: number; z: number };
  readonly suitOn: boolean;
  readonly done: boolean;
  /** Height of the weapon while it is being raised: 0 is ready. */
  readonly lowered: number;
  /** How much the electronics suffer. */
  readonly noise: number;
  readonly loudness: { rotor: number; wind: number };
  /** How far the lid of a manhole is open, if there is one. */
  readonly lid?: number;
  update(dt: number, camera: THREE.PerspectiveCamera, calm: boolean): void;
  /** Clears everything the opening put on screen. */
  end(camera: THREE.PerspectiveCamera): void;
}

/** One of the creatures that come for the helicopter: who it is, where it starts and where it wants to stand. */
interface Guest { view: Likho | Khort | BeastActor; m: Monster; from: [number, number]; to: [number, number] }

/** Puffs of smoke from the broken tail. */
const PUFFS = 26, LAST = 1.7;

/** Plays the opening flight and the drop. */
export class Intro implements Opening {
  time = 0;
  readonly root = new THREE.Group();
  /** Where shadows and grass are needed. */
  readonly focus = { x: 0, z: 0 };
  private readonly heli = new Helicopter();
  private readonly walkers: Guest[] = [];
  private readonly birds: Guest[] = [];
  private readonly smoke: { puff: THREE.Sprite; born: number }[] = [];
  private jolt = 0;
  private said: Line | null = null;

  constructor(private readonly start: Start, private readonly floor: (x: number, z: number) => number, private readonly onCue: (cue: Cue) => void, private readonly say: (line: Line) => void) {
    this.root.add(this.heli.root);
    const guest = (id: number, kind: 'likho' | 'khort' | 'nav', from: [number, number], to: [number, number]): Guest => {
      const view = kind === 'nav' ? beastActor('nav') : kind === 'khort' ? new Khort(id) : new Likho();
      this.root.add(view.root);
      view.far(false);
      return { view, from, to, m: { id: -1 - id, kind, x: from[0], z: from[1], y: 0, yaw: 0, hp: 100, full: 100, state: 'idle', timer: 0, cooldown: 0, moving: false } };
    };
    // Out from under the arcade of the Palace, on both sides of the camera.
    ([[-6, 3], [4, -8], [-14, 9], [9, -11], [-3, -5], [-20, 12]] as [number, number][]).forEach((from, i) => {
      const a = 2.5 + i * 0.36;
      this.walkers.push(guest(i, 'likho', from, [LANDING.x + Math.cos(a) * 13, LANDING.z + Math.sin(a) * 13 - 4]));
    });
    for (let i = 0; i < 4; i++) this.birds.push(guest(10 + i, 'nav', [ROOF.x + i * 4.2 - 3, ROOF.z - i * 2.9 + 2], [0, 0]));
    for (let i = 0; i < PUFFS; i++) {
      const puff = halo(0x2a2622, 1);
      puff.material.blending = THREE.NormalBlending;
      puff.visible = false;
      this.smoke.push({ puff, born: -9 });
      this.root.add(puff);
    }
    this.root.visible = false;
  }

  get landed(): boolean { return this.time >= PART.land; }
  /** The helmet starts working a moment after the landing. */
  get suitOn(): boolean { return this.time >= PART.land + 0.8; }
  get done(): boolean { return this.time >= PART.end; }
  /** Height of the weapon while it is being raised: 0 is ready. */
  get lowered(): number { return Math.max(0, 1 - (this.time - PART.land - 0.8) / 1); }

  /** How much the electronics suffer above the square. */
  get noise(): number {
    const t = this.time;
    if (t < PART.touch || t > PART.fall) return 0;
    return t < PART.flee ? 0.12 + 0.45 * ((t - PART.touch) / (PART.flee - PART.touch)) ** 2 : 0.16;
  }

  /** Loudness of the rotor and of the air rushing past, both 0 to 1. */
  get loudness(): { rotor: number; wind: number } {
    const t = this.time;
    if (t < PART.descend) return { rotor: 0.15 + 0.85 * (t / PART.descend) ** 2, wind: 0.1 };
    if (t >= PART.bridge && t < PART.hover) return { rotor: 0.2 + 0.8 * ((t - PART.bridge) / (PART.hover - PART.bridge)) ** 2, wind: 0.1 };
    if (t < PART.fall) return { rotor: 0.75, wind: t > PART.flee ? 0.45 : 0.25 };
    const s = t - PART.fall;
    if (t < PART.land) return { rotor: 0.7 / (1 + s * s * 0.5), wind: Math.min(1, 0.3 + s * 0.2) };
    // It limps away, and then there is only wind.
    return { rotor: 0.09 * Math.max(0, 1 - (t - PART.land) / (PART.end - PART.land)), wind: 0.1 };
  }

  update(dt: number, camera: THREE.PerspectiveCamera, calm: boolean): void {
    const before = this.time, t = (this.time += dt);
    this.root.visible = true;
    for (const { at, cue } of CUES) {
      if (at < before || at >= t) continue;
      if (cue === 'jolt' || cue === 'land') this.jolt = 1;
      if (cue === 'touch') this.jolt = 0.5;
      this.onCue(cue);
    }
    this.jolt = Math.max(0, this.jolt - dt * 1.6);

    const h = helicopterAt(t, this.start), eye = eyeAt(t, this.start);
    this.heli.root.position.set(h.x, h.y, h.z);
    this.heli.root.rotation.set(h.pitch, h.yaw, h.roll);
    this.heli.update(t);
    // In these parts the picture is what the hero sees, and after the jump there is nobody left in the door.
    this.heli.hero.visible = t < PART.descend || (t >= PART.ground && t < PART.hover);
    this.chase(t, dt, h);
    this.trail(t);

    const aboard = (t >= PART.descend && t < PART.ground) || (t >= PART.hover && t < PART.fall) ? 0.004 : t >= PART.flee && t < PART.bridge ? 0.003 : 0, rush = t >= PART.fall && t < PART.land ? 0.006 : 0;
    const shake = calm ? 0 : aboard + rush + this.jolt * this.jolt * 0.06;
    const r = () => (Math.random() - 0.5) * 2 * shake;
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(eye.pitch + r(), eye.yaw + r(), calm ? 0 : eye.roll + r(), 'YXZ');
    if (camera.fov !== eye.fov) { camera.fov = eye.fov; camera.updateProjectionMatrix(); }
    const square = t >= PART.descend && t < PART.flee;
    this.focus.x = square ? LANDING.x : eye.x;
    this.focus.z = square ? LANDING.z : eye.z;
    this.overlay(t);
  }

  /** What lives around the square comes out: one kind on foot, one from the roof. */
  private chase(t: number, dt: number, heli: { x: number; y: number; z: number }): void {
    const here = t >= PART.ground - 0.5 && t < PART.flee;
    this.walkers.forEach(({ view, m, to }, i) => {
      view.root.visible = here;
      if (!here) return;
      const dx = to[0] - m.x, dz = to[1] - m.z, d = Math.hypot(dx, dz);
      m.moving = t > PART.touch - 1 + i * 0.22 && d > 0.6;
      if (m.moving) {
        m.state = 'chase';
        const step = Math.min(d, (t < PART.roof ? 2.6 : 6) * dt);
        m.x += (dx / d) * step;
        m.z += (dz / d) * step;
      }
      m.y = this.floor(m.x, m.z);
      m.yaw = Math.atan2(-(heli.x - m.x), -(heli.z - m.z));
      if ('gaze' in view) view.gaze = t > PART.lift ? 0.7 : 0;
      view.update(m, dt, t);
    });
    const tail = tailAt(Math.min(t, PART.hit), this.start);
    this.birds.forEach(({ view, m, from }, i) => {
      view.root.visible = here;
      if (!here) return;
      const begin = PART.roof + 0.25 + i * 0.3, k = Math.max(0, (t - begin) / (PART.hit - PART.roof - 0.25)), last = { x: m.x, z: m.z };
      if (k <= 0) { m.x = from[0]; m.z = from[1]; m.y = ROOF.y - 0.3; m.yaw = 1.9; m.state = 'idle'; view.update(m, dt, t); return; }
      m.moving = true;
      m.state = 'chase';
      // The first hits the tail and falls off it. The others miss, and climb again.
      const over = Math.max(0, k - 1), dive = Math.min(1, k), miss = i ? 3 + i * 2.2 : 0;
      const goal = { x: tail.x + (i % 2 ? miss : -miss), z: tail.z + miss * 0.6 };
      m.x = from[0] + (goal.x - from[0]) * (dive + (i ? over : over * 0.12));
      m.z = from[1] + (goal.z - from[1]) * (dive + (i ? over : over * 0.12));
      m.y = Math.max(this.floor(m.x, m.z) + 0.4, ROOF.y + (tail.y + miss * 0.5 - ROOF.y) * dive * dive + (i ? over * 26 : -over * over * 60));
      m.yaw = Math.atan2(-(m.x - last.x), -(m.z - last.z));
      view.update(m, dt, t);
    });
  }

  /** Smoke hangs in the air where the tail was. */
  private trail(t: number): void {
    const smoking = t > PART.hit && t < PART.land + 1.5, at = tailAt(t, this.start);
    const next = Math.floor(t * (PUFFS / LAST)) % PUFFS;
    this.smoke.forEach(({ puff }, i) => {
      const s = this.smoke[i];
      if (smoking && i === next && t - s.born > LAST * 0.5) {
        s.born = t;
        puff.position.set(at.x, at.y + 0.4, at.z);
      }
      const age = (t - s.born) / LAST;
      // After a cut the old puffs are somewhere else.
      puff.visible = age < 1 && s.born > PART.hit && !CUTS.some((c) => s.born < c && t >= c);
      puff.scale.setScalar(1.4 + age * 5);
      puff.material.opacity = 0.62 * (1 - age);
    });
  }

  private overlay(t: number): void {
    const line = INTRO_LINES.find((l) => t >= l.at && t < l.at + l.for);
    if (line && line !== this.said) this.say(this.said = line);
    $('introWho').textContent = line?.who ?? '';
    $('introText').textContent = line?.text ?? '';
    $('introTitle').classList.toggle('on', t >= PART.fall + 0.6 && t < PART.land - 0.25);
    $('intro').classList.toggle('open', this.landed);
    const black = t < 1.2 ? 1 - t / 1.2 : this.landed ? Math.max(0, 1 - (t - PART.land) / 0.7) : 0;
    $('introBlack').style.opacity = String(black);
    $('intro').hidden = false;
  }

  /** Clears everything the opening put on screen. */
  end(camera: THREE.PerspectiveCamera): void {
    this.root.visible = false;
    $('intro').hidden = true;
    $('introTitle').classList.remove('on');
    camera.fov = 74;
    camera.updateProjectionMatrix();
  }
}
/** Moments at which the picture jumps to another place. */
const CUTS = [PART.flee, PART.bridge, PART.hover];
