import * as THREE from 'three';
import { CUES, PART, SQUARE, eyeAt, helicopterAt, type Cue, type Start } from '../sim/flight';
import type { Monster } from '../sim/world';
import { INTRO_LINES } from '../story';
import { Khort, Likho } from './actors';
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

/** Plays the opening flight and the drop. */
export class Intro implements Opening {
  time = 0;
  readonly root = new THREE.Group();
  /** Where shadows and grass are needed. */
  readonly focus = { x: 0, z: 0 };
  private readonly heli = new Helicopter();
  private readonly pack: { view: Likho | Khort; m: Monster; dx: number; dz: number }[] = [];
  private jolt = 0;

  constructor(private readonly start: Start, private readonly floor: (x: number, z: number) => number, private readonly onCue: (cue: Cue) => void) {
    this.root.add(this.heli.root);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4, r = 3 + (i % 4) * 2.6;
      const wild = i % 3 === 1, view = wild ? new Khort(i) : new Likho();
      const m: Monster = {
        id: -1 - i, kind: wild ? 'khort' : 'likho', x: SQUARE.x + Math.cos(a) * (r + 6), z: SQUARE.z + Math.sin(a) * (r + 6), y: 0,
        yaw: a, hp: 100, state: 'idle', timer: 0, cooldown: 0, moving: false,
      };
      this.pack.push({ view, m, dx: Math.cos(a) * r, dz: Math.sin(a) * r });
      // Seen from the air, all of them are small.
      view.far(true);
      this.root.add(view.root);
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
    if (t < PART.circle || t > PART.fall) return 0;
    return t < PART.hover ? 0.15 + 0.45 * ((t - PART.circle) / (PART.hover - PART.circle)) ** 2 : 0.2;
  }

  /** Loudness of the rotor and of the air rushing past, both 0 to 1. */
  get loudness(): { rotor: number; wind: number } {
    const t = this.time;
    if (t < PART.circle) return { rotor: 0.15 + 0.85 * (t / PART.circle) ** 2, wind: 0.1 };
    if (t < PART.fall) return { rotor: 0.75, wind: 0.3 };
    const s = t - PART.fall;
    if (t < PART.land) return { rotor: 0.7 / (1 + s * s * 0.9), wind: Math.min(1, 0.3 + s * 0.16) };
    return { rotor: 0.05 * Math.max(0, 1 - (t - PART.land) / 2), wind: 0 };
  }

  update(dt: number, camera: THREE.PerspectiveCamera, calm: boolean): void {
    const before = this.time, t = (this.time += dt);
    this.root.visible = true;
    for (const { at, cue } of CUES) {
      if (at < before || at >= t) continue;
      if (cue === 'jolt' || cue === 'land') this.jolt = 1;
      this.onCue(cue);
    }
    this.jolt = Math.max(0, this.jolt - dt * 1.6);

    const h = helicopterAt(t, this.start), eye = eyeAt(t, this.start);
    this.heli.root.position.set(h.x, h.y, h.z);
    this.heli.root.rotation.set(h.pitch, h.yaw, h.roll);
    this.heli.update(t);
    this.heli.root.visible = t < PART.land;
    this.chase(t, dt, h);

    const aboard = t >= PART.circle && t < PART.fall ? 0.004 : 0, rush = t >= PART.fall && t < PART.land ? 0.006 : 0;
    const shake = calm ? 0 : aboard + rush + this.jolt * this.jolt * 0.06;
    const r = () => (Math.random() - 0.5) * 2 * shake;
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(eye.pitch + r(), eye.yaw + r(), calm ? 0 : eye.roll + r(), 'YXZ');
    if (camera.fov !== eye.fov) { camera.fov = eye.fov; camera.updateProjectionMatrix(); }
    const circling = t >= PART.circle && t < PART.hover;
    this.focus.x = circling ? SQUARE.x : eye.x;
    this.focus.z = circling ? SQUARE.z : eye.z;
    this.overlay(t);
  }

  /** The creatures in the square run after the helicopter and stare up at it. */
  private chase(t: number, dt: number, heli: { x: number; y: number; z: number }): void {
    const here = t >= PART.circle - 0.5 && t < PART.hover;
    this.pack.forEach(({ view, m, dx, dz }, i) => {
      view.root.visible = here;
      if (!here) return;
      if (t > PART.circle + 0.9 + i * 0.25) m.state = 'chase';
      const tx = SQUARE.x + (heli.x - SQUARE.x) * 0.42 + dx - m.x, tz = SQUARE.z + (heli.z - SQUARE.z) * 0.42 + dz - m.z;
      const d = Math.hypot(tx, tz);
      m.moving = m.state === 'chase' && d > 0.6;
      if (m.moving) {
        const step = Math.min(d, (m.kind === 'khort' ? 6.4 : 5.2) * dt);
        m.x += (tx / d) * step;
        m.z += (tz / d) * step;
      }
      m.y = this.floor(m.x, m.z);
      if (m.state === 'chase') m.yaw = Math.atan2(-(heli.x - m.x), -(heli.z - m.z));
      view.gaze = m.state === 'chase' ? 0.7 : 0;
      view.update(m, dt, t);
    });
  }

  private overlay(t: number): void {
    const line = INTRO_LINES.find((l) => t >= l.at && t < l.at + l.for);
    $('introWho').textContent = line?.who ?? '';
    $('introText').textContent = line?.text ?? '';
    $('introTitle').classList.toggle('on', t >= PART.fall + 0.9 && t < PART.land - 0.25);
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
