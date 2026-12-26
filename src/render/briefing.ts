import * as THREE from 'three';
import { LANDING } from '../level/city';
import { FADE, SHOT, briefingEye, briefingHelicopter } from '../sim/briefing';
import { BRIEFING_LINES, type Line } from '../story';
import { Helicopter } from './helicopter';
import type { Opening } from './intro';

const $ = (id: string) => document.getElementById(id)!;

/** The helicopter above Pripyat: the picture behind the menu, and then the way in, while Vera explains the job. */
export class Briefing implements Opening {
  time = 0;
  readonly root = new THREE.Group();
  readonly focus: { x: number; z: number } = { ...LANDING };
  readonly suitOn = false;
  readonly lowered = 1;
  readonly noise = 0;
  /** Seconds since the page was opened. The circle goes on from there when the player begins. */
  private clock = 0;
  private readonly heli = new Helicopter();
  private said: Line | null = null;

  constructor(private readonly say: (line: Line) => void) { this.root.add(this.heli.root); }

  /** Nobody has begun yet, so it only turns its circles behind the menu. */
  get waiting(): boolean { return this.time === 0; }
  get done(): boolean { return this.time >= SHOT.end; }
  /** Quiet enough to listen to somebody. */
  get loudness(): { rotor: number; wind: number } { return { rotor: this.time >= SHOT.away ? 0.4 : 0.28, wind: 0.2 }; }

  /** The picture behind the menu. It stands still for those who want less movement. */
  idle(dt: number, camera: THREE.PerspectiveCamera, calm: boolean): void {
    if (!calm) this.clock += dt;
    this.look(camera);
  }

  update(dt: number, camera: THREE.PerspectiveCamera, calm: boolean): void {
    this.clock += dt;
    this.time += dt;
    this.look(camera, calm ? 0 : 0.0016);
    const t = this.time, line = BRIEFING_LINES.find((l) => t >= l.at && t < l.at + l.for);
    if (line && line !== this.said) this.say(this.said = line);
    $('introWho').textContent = line?.who ?? '';
    $('introText').textContent = line?.text ?? '';
    $('introTitle').classList.remove('on');
    $('intro').classList.remove('open');
    $('introBlack').style.opacity = String(Math.max(0, 1 - (SHOT.end - t) / FADE));
    $('intro').hidden = false;
  }

  private look(camera: THREE.PerspectiveCamera, shake = 0): void {
    const h = briefingHelicopter(this.time, this.clock), eye = briefingEye(this.time, this.clock), r = () => (Math.random() - 0.5) * 2 * shake;
    this.heli.root.position.set(h.x, h.y, h.z);
    this.heli.root.rotation.set(h.pitch, h.yaw, h.roll);
    this.heli.update(this.clock);
    // Above the town the picture is what one sees from the helicopter, so it must not be in it. From the door the hero looks out themselves.
    this.heli.root.visible = this.time < SHOT.avenue || this.time >= SHOT.cabin;
    this.heli.hero.visible = this.time >= SHOT.away;
    const wheel = this.time >= SHOT.wheel && this.time < SHOT.plant;
    this.focus.x = wheel ? eye.x : LANDING.x;
    this.focus.z = wheel ? eye.z : LANDING.z;
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(eye.pitch + r(), eye.yaw + r(), eye.roll, 'YXZ');
    if (camera.fov !== eye.fov) { camera.fov = eye.fov; camera.updateProjectionMatrix(); }
  }

  end(camera: THREE.PerspectiveCamera): void {
    this.root.visible = false;
    $('intro').hidden = true;
    camera.fov = 74;
    camera.updateProjectionMatrix();
  }
}
