import * as THREE from 'three';
import { CLIMB_CUES, DOWN, RIM, UP, climbDown, climbUp, lidAt, manhole, type ClimbCue } from '../sim/climb';
import type { Start } from '../sim/flight';
import type { Line } from '../story';
import { caption } from './caption';
import { insideTexture } from './insideTextures';
import type { Opening } from './intro';
import { MAT, glow, rod, v } from './scenery';

const $ = (id: string) => document.getElementById(id)!;

/** The hero on a ladder: down into the sewers, or up through a manhole onto the road. */
export class Climb implements Opening {
  time = 0;
  readonly root = new THREE.Group();
  readonly focus = { x: 0, z: 0 };
  readonly suitOn = true;
  readonly loudness = { rotor: 0, wind: 0 };
  readonly noise = 0;
  private readonly wall: THREE.MeshBasicMaterial | null = null;
  private readonly leak: THREE.MeshBasicMaterial | null = null;
  private readonly rim: number;
  private jolt = 0;
  private said: Line | null = null;
  private readonly part: typeof DOWN | typeof UP;

  constructor(private readonly way: 'down' | 'up', private readonly start: Start, floor: (x: number, z: number) => number, name: string, private readonly lines: Line[], private readonly onCue: (cue: ClimbCue) => void, private readonly say: (line: Line) => void) {
    this.part = way === 'down' ? DOWN : UP;
    [this.focus.x, this.focus.z] = start.at;
    const [x, z] = manhole(start);
    this.rim = floor(x, z);
    const [chapter, place] = name.split(': ');
    $('placeChapter').textContent = chapter;
    $('placeName').textContent = place;
    if (way === 'down') return;
    // The inside of the shaft exists only while somebody is in it. The ground is not cut open for it.
    const map = insideTexture('brick').map.clone();
    map.repeat.set(3, 3);
    this.wall = new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.93, 0.93, 8, 24, 1, true), this.wall);
    shaft.position.set(x, this.rim + RIM - 4, z);
    this.leak = glow(0xffc890, 0);
    const slit = new THREE.Mesh(new THREE.TorusGeometry(0.915, 0.012, 5, 40).rotateX(Math.PI / 2), this.leak), rungs = new THREE.Group();
    slit.position.set(x, this.rim + RIM - 0.01, z);
    for (let y = -7; y < RIM - 0.2; y += 0.4) rod(rungs, MAT.rust, v(-0.26, y, 0), v(0.26, y, 0), 0.022);
    // In front of the climber.
    rungs.position.set(x - Math.sin(start.yaw) * 0.84, this.rim, z - Math.cos(start.yaw) * 0.84);
    rungs.rotation.y = start.yaw;
    this.root.add(shaft, slit, rungs);
  }

  /** How far the lid of the manhole is open. */
  get lid(): number { return this.way === 'up' ? lidAt(this.time) : 1; }
  get done(): boolean { return this.time >= this.part.end; }
  get lowered(): number { return Math.max(0, Math.min(1, (this.part.end - this.time) / 0.9)); }

  update(dt: number, camera: THREE.PerspectiveCamera, calm: boolean): void {
    const before = this.time, t = (this.time += dt);
    for (const { at, cue } of CLIMB_CUES[this.way]) {
      if (at < before || at >= t) continue;
      this.jolt = cue === 'rung' ? 0.3 : cue === 'suit' || cue === 'title' ? this.jolt : 1;
      this.onCue(cue);
    }
    this.jolt = Math.max(0, this.jolt - dt * 1.6);
    const eye = this.way === 'down' ? climbDown(t, this.start, 0) : climbUp(t, this.start, this.rim);
    const shake = calm ? 0 : this.jolt * this.jolt * 0.05, r = () => (Math.random() - 0.5) * 2 * shake;
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(eye.pitch + r(), eye.yaw + r(), calm ? 0 : eye.roll + r(), 'YXZ');
    this.focus.x = eye.x;
    this.focus.z = eye.z;
    this.wall?.color.setScalar(0.1 + 0.4 * this.lid);
    this.leak?.color.setRGB(1, 0.78, 0.56).multiplyScalar(1.4 * Math.max(0, 1 - this.lid * 6));

    const { end } = this.part, line = this.lines.find((_, i) => t >= 1 + i * 3.4 && t < 4.2 + i * 3.4);
    if (line && line !== this.said) this.say(this.said = line);
    caption(line, line && t - 1 - this.lines.indexOf(line) * 3.4, 2.8);
    $('introPlace').classList.toggle('on', t > 0.9 && t < 4.4);
    $('intro').classList.toggle('open', t > end - 1);
    $('introBlack').style.opacity = String(Math.max(0, 1 - t / 1.4));
    $('intro').hidden = false;
  }

  end(): void {
    this.root.visible = false;
    this.wall?.map?.dispose();
    this.wall?.dispose();
    $('intro').hidden = true;
    $('introPlace').classList.remove('on');
  }
}
