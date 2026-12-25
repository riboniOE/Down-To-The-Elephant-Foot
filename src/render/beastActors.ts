import * as THREE from 'three';
import { ANCHUTKA, KIKIMORA, NAV, VOLOT, type Beast } from '../sim/beasts';
import type { Monster } from '../sim/world';
import { SIDES, ball, ease, halo } from './actors';
import { SORES, anchutka, kikimora, nav, volot } from './beastShapes';
import { rigOf } from './creatures';
import { skinOf, type Rig } from './sculpt';

/** What the newer creatures have in common: a place, a flinch, and lights that go out. */
export abstract class Actor {
  /** This one stays where it fell. */
  protected stays = false;
  readonly root = new THREE.Group();
  protected flinch = 0;
  protected phase = Math.random() * 6;
  protected walk = 0;
  protected readonly lights: { mesh: ReturnType<typeof ball>; color: THREE.Color }[] = [];
  protected readonly shines: THREE.Sprite[] = [];

  constructor(protected readonly rig: Rig) { this.root.add(rig.mesh); }

  protected light(bone: string, r: number, color: number, at: [number, number, number], size = 0): void {
    const mesh = ball(r, color, 1);
    this.rig.hang(bone, mesh, at);
    this.lights.push({ mesh, color: new THREE.Color(color) });
    if (!size) return;
    const shine = halo(color, size);
    this.rig.hang(bone, shine, [at[0], at[1], at[2] + Math.sign(at[2]) * 0.04]);
    this.shines.push(shine);
  }
  protected glow(level: number, shine = 0.4): void {
    for (const { mesh, color } of this.lights) mesh.material.color.copy(color).multiplyScalar(level * 1.5 + 0.01);
    for (const s of this.shines) s.material.opacity = Math.min(1, level * shine);
  }

  hit(): void { this.flinch = 1; }
  far(far: boolean): void { this.rig.far(far); }

  update(m: Monster, dt: number, time: number): void {
    this.root.position.set(m.x, m.y, m.z);
    this.root.rotation.y = m.yaw;
    this.flinch = Math.max(0, this.flinch - dt * 4);
    this.walk = ease(this.walk, m.moving ? 1 : 0, dt * 8);
    if (m.state === 'dead' && !this.stays) {
      // Bodies sink into the ground after a while.
      this.root.position.y -= Math.max(0, m.timer - 12) * 0.12;
      this.root.visible = m.timer < 18;
    }
    this.pose(m, dt, time);
  }
  protected abstract pose(m: Monster, dt: number, time: number): void;
}

/** The Nav: on the ground it hunches over, in the air it beats slowly, and it folds up to dive. */
export class Nav extends Actor {
  private fold = 1;
  private bank = 0;
  private lastYaw = 0;
  /** How high it was a moment ago, while it falls. */
  private floor = Infinity;
  private spin = 0;

  constructor() {
    super(rigOf(nav, skinOf(0xffffff, 60, 0.006)));
    for (const [k] of SIDES) this.light('head', 0.014, 0xffe9a0, [k * 0.054, 1.015, -0.577], 0.12);
  }

  protected pose(m: Monster, dt: number, time: number): void {
    const { rig } = this, t = time + this.phase, dead = m.state === 'dead', idle = m.state === 'idle';
    const dive = m.state === 'attack' && m.timer <= NAV.dash, wait = m.state === 'attack' && !dive;
    this.fold = ease(this.fold, idle ? 1 : dive ? 0.55 : dead ? 0.35 : 0, dt * 6);
    const turn = Math.atan2(Math.sin(m.yaw - this.lastYaw), Math.cos(m.yaw - this.lastYaw)) / (dt || 1);
    this.lastYaw = m.yaw;
    this.bank = ease(this.bank, idle || dead ? 0 : Math.max(-0.7, Math.min(0.7, turn * 0.35)), dt * 4);
    if (dead) {
      // Falls out of the sky, turning.
      const landed = m.y >= this.floor;
      this.floor = m.y;
      this.spin = landed ? 0 : this.spin + dt * 5;
      rig.mesh.rotation.set(landed ? 0.2 : this.spin, 0, landed ? 2.7 : this.spin * 0.6);
      rig.mesh.position.y = landed ? 0.75 : 0;
    } else {
      this.floor = Infinity;
      rig.mesh.rotation.set(dive ? -0.75 : wait ? 0.45 : idle ? 0 : -0.12, 0, this.bank);
      rig.mesh.position.y = 0;
    }
    const beat = idle || dead ? 0 : dive ? 0.08 : wait ? 1.1 : 0.62, p = t * (wait ? 13 : 7.5), f = this.fold;
    rig.shift('body', 0, idle ? Math.sin(t * 1.4) * 0.008 : -Math.sin(p) * 0.09 * beat, 0);
    rig.turn('body', idle ? 0.32 : 0, 0);
    for (const [k, n] of SIDES) {
      rig.turn(`wing${n}`, 0, -k * f * 1.15, k * (Math.sin(p) * beat + 0.12 * (1 - f) - f * 0.55));
      rig.turn(`fore${n}`, 0, k * f * 2.2, k * Math.sin(p - 0.7) * beat * 0.4);
      rig.turn(`tip${n}`, 0, -k * f * 2.35, k * Math.sin(p - 1.3) * beat * 0.35);
      const tuck = idle ? 0 : wait || dive ? -0.9 : 1.1;
      rig.turn(`leg${n}`, idle ? -0.32 : tuck);
      rig.turn(`foot${n}`, idle ? 0.1 : dive ? -0.4 : 0.5);
    }
    // On the ground it picks at something.
    const peck = idle && Math.sin(t * 0.7) > 0.3 ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
    rig.turn('neck', idle ? -0.5 - peck * 1.2 : dive ? 0.35 : 0.1 + Math.sin(p) * 0.08, idle ? Math.sin(t * 0.9) * 0.6 * (1 - peck) : 0);
    rig.turn('head', idle ? 0.1 : dive ? 0.3 : 0.1 + this.flinch * 0.5, 0, 0);
    rig.turn('jaw', -(wait || dive ? 0.7 : 0.05) - this.flinch * 0.4 - (dead ? 0.4 : 0));
    rig.turn('tail', 0.1 * Math.sin(p + 1) * beat - (dive ? 0 : 0.1), 0);
    this.glow(dead ? 0 : 0.9);
  }
}

/** The Kikimora: six legs that take turns, a head that jerks, and a throat that fills before it spits. */
export class Kikimora extends Actor {
  private rise = 0;

  constructor() {
    super(rigOf(kikimora, skinOf(0xffffff, 75, 0.006)));
    for (const [k] of SIDES) this.light('head', 0.015, 0xd8ff5a, [k * 0.044, 1.425, -0.462], 0.1);
    this.light('chest', 0.052, 0x9adf20, [0, 1.245, -0.368], 0.42);
  }

  protected pose(m: Monster, dt: number, time: number): void {
    const { rig, walk } = this, t = time + this.phase, dead = m.state === 'dead', fall = dead ? Math.min(1, m.timer / 0.5) : 0;
    this.phase += dt * walk * 13;
    const p = this.phase, spit = m.state === 'attack' ? 1 - m.timer / KIKIMORA.windup : 0;
    this.rise = ease(this.rise, m.state === 'idle' ? 0 : 1, dt * 5);
    // Lying in wait it is a low bundle between its own knees.
    const low = (1 - this.rise) * 0.34;
    rig.shift('body', 0, -low - fall * 0.72 + Math.sin(p * 2) * 0.025 * walk, spit * 0.16);
    rig.turn('body', 0.12 * spit - fall * 0.1 - this.flinch * 0.2, Math.sin(p) * 0.06 * walk, this.flinch * 0.15 + fall * 0.3);
    rig.turn('chest', spit * 0.35 - (m.state === 'chase' && !spit ? 0.05 : 0), Math.sin(t * 2.1) * 0.06);
    const jerk = Math.floor(t * 2.2);
    rig.turn('head', spit > 0.8 ? -0.45 : spit * 0.4 - fall * 0.5, dead ? 0 : Math.sin(jerk * 12.9) * 0.35 * (1 - spit), dead ? 0.6 : Math.sin(jerk * 7.7) * 0.4 * (1 - spit));
    rig.turn('jaw', -0.08 - spit * 0.8 - fall * 0.5 - Math.max(0, Math.sin(t * 17)) * 0.12);
    ['A', 'B', 'C'].forEach((l, i) => SIDES.forEach(([k, n], j) => {
      // Three on the ground, three in the air.
      const a = p + ((i + j) % 2 ? Math.PI : 0), lift = Math.max(0, Math.cos(a)) * walk, swing = Math.sin(a) * walk;
      const curl = fall * (0.7 + i * 0.12);
      rig.turn(`up${l}${n}`, 0, k * swing * -0.32, k * (lift * 0.26 + low * 1.05 + curl * 0.9));
      rig.turn(`low${l}${n}`, 0, 0, -k * (lift * 0.1 + low * 0.95 + curl * 2.3));
      rig.turn(`toe${l}${n}`, 0, 0, -k * (lift * 0.4 - curl * 0.8));
    }));
    SIDES.forEach(([k, n]) => {
      rig.turn(`arm${n}`, Math.sin(t * 5 + k) * 0.12 + spit * 0.9, 0, k * spit * 0.5);
      // Always spinning a thread that is not there.
      rig.turn(`hand${n}`, dead ? 0 : Math.sin(t * 9 + k * 1.5) * 0.22, dead ? 0 : Math.cos(t * 9 + k * 1.5) * 0.22);
    });
    this.glow(dead ? Math.max(0, 0.5 - m.timer) : 0.55 + spit * 1.1 + Math.sin(t * 6) * 0.05, 0.35);
  }
}

/** The Volot: walks on its knuckles, paws the ground, and runs with its head down. */
export class Volot extends Actor {
  constructor() {
    super(rigOf(volot, skinOf(0xffffff, 26, 0.012)));
    for (const [k] of SIDES) this.light('head', 0.02, 0xffb050, [k * 0.075, 2.365, -0.835], 0.2);
    for (const [at, r] of SORES) this.light('chest', r * 0.92, 0xd8400a, [at[0], at[1], at[2] - r * 0.35], r * 5);
  }

  protected pose(m: Monster, dt: number, time: number): void {
    const { rig, walk } = this, t = time + this.phase, dead = m.state === 'dead', breath = Math.sin(t * 1.5);
    const run = m.state === 'attack' && m.timer <= VOLOT.run ? 1 : 0, wait = m.state === 'attack' && !run ? 1 - (m.timer - VOLOT.run) / VOLOT.windup : 0;
    const stunned = m.state === 'stagger' ? 1 : 0, fall = dead ? Math.min(1, m.timer / 1.3) ** 2 : 0;
    this.phase += dt * (run ? 12 : 4.2) * walk;
    const p = this.phase, stride = walk * (run ? 0.85 : 0.42);
    // Its fists plough the ground before it runs.
    const paw = wait * Math.sin(t * 9);
    rig.mesh.rotation.x = -1.15 * fall;
    rig.mesh.position.set(0, 0.12 * fall, 0);
    rig.shift('pelvis', 0, -0.12 * wait - stunned * 0.3 + Math.abs(Math.sin(p)) * 0.1 * stride + breath * 0.012 - fall * 0.2, 0);
    rig.turn('pelvis', -0.18 * run + stunned * 0.1, Math.sin(p) * 0.1 * stride);
    rig.turn('spine', -0.2 * run - 0.18 * wait + stunned * 0.1 + breath * 0.012, 0, Math.sin(p) * 0.06 * stride);
    rig.turn('chest', -0.12 * run - 0.12 * wait - stunned * 0.35 + breath * 0.015 + this.flinch * 0.05, -Math.sin(p) * 0.12 * stride);
    rig.turn('head', run * 0.05 + wait * 0.25 + stunned * (Math.sin(t * 3) * 0.12 - 0.35) - fall * 0.3, stunned ? Math.sin(t * 2.3) * 0.5 : Math.sin(t * 0.6) * 0.22 * (1 - run));
    rig.turn('jaw', -0.1 - 0.5 * run - 0.3 * wait * (0.5 + 0.5 * Math.sin(t * 13)) - stunned * 0.35 - fall * 0.3);
    SIDES.forEach(([k, n], i) => {
      const a = p + i * Math.PI, s = Math.sin(a), lift = Math.max(0, Math.cos(a));
      rig.turn(`arm${n}`, -s * stride * 0.95 + (i ? paw * 0.35 : -paw * 0.12) + stunned * 0.3 + fall * 0.9, 0, k * (0.05 + lift * 0.08 * stride));
      rig.turn(`fore${n}`, lift * stride * 0.8 + 0.05 + (i ? Math.max(0, paw) * 0.4 : 0) + fall * 0.3);
      rig.turn(`hand${n}`, -lift * stride * 0.5);
      rig.turn(`thigh${n}`, s * stride * 0.85 + stunned * 0.35 + 0.1 * wait);
      rig.turn(`shin${n}`, -(lift * stride * 0.9) - stunned * 0.55 - 0.15 * wait);
      rig.turn(`foot${n}`, lift * stride * 0.4 + stunned * 0.2);
    });
    this.glow(dead ? Math.max(0, 0.8 - m.timer * 0.6) : 0.62 + 0.18 * breath + stunned * 0.4 + this.flinch * 0.3, 0.42);
  }
}

/** The Anchutka: waddles at great speed, and swells before it bursts. */
export class Anchutka extends Actor {
  constructor() {
    super(rigOf(anchutka, skinOf(0xffffff, 130, 0.003)));
    for (const [k] of SIDES) this.light('head', 0.022, 0xffb52a, [k * 0.063, 0.785, -0.178], 0.11);
  }

  protected pose(m: Monster, dt: number, time: number): void {
    const { rig, walk } = this, t = time + this.phase, swell = m.state === 'attack' ? 1 - Math.max(0, m.timer) / ANCHUTKA.fuse : 0;
    // Nothing is left to look at.
    if (m.state === 'dead') { this.root.visible = false; return; }
    this.phase += dt * walk * 17;
    const p = this.phase, idle = m.state === 'idle' ? 1 : 0, size = 1 + swell * 0.4 + swell * Math.sin(t * 60) * 0.05;
    rig.bone('body').scale.setScalar(size);
    rig.shift('body', 0, Math.abs(Math.sin(p)) * 0.06 * walk - idle * 0.09 + swell * 0.08, 0);
    rig.turn('body', -0.22 * walk + this.flinch * 0.4, 0, Math.sin(p) * 0.2 * walk);
    rig.turn('head', 0.2 * walk + idle * 0.15 * Math.sin(t * 0.9), Math.sin(t * (idle ? 0.8 : 3)) * 0.3, Math.sin(p + 1) * 0.12 * walk + Math.sin(t * 2.2) * 0.08);
    for (const [k, n] of SIDES) {
      const s = Math.sin(p + (k > 0 ? Math.PI : 0));
      rig.turn(`leg${n}`, s * 0.95 * walk + idle * 0.8, 0, k * swell * 0.5);
      rig.turn(`foot${n}`, -Math.max(0, -s) * 0.7 * walk - idle * 1.1);
      // Arms up, all the way.
      rig.turn(`arm${n}`, walk * 1.5 + Math.sin(t * 11 + k) * 0.25 * walk, 0, k * (walk * 1.1 + swell * 0.9));
      rig.turn(`hand${n}`, 0.3 + Math.sin(t * 9 + k * 2) * 0.2);
    }
    this.glow(0.75 + swell * 1.6, 0.5);
  }
}

export type BeastActor = Nav | Kikimora | Volot | Anchutka;
export function beastActor(kind: Beast): BeastActor {
  return kind === 'nav' ? new Nav() : kind === 'kikimora' ? new Kikimora() : kind === 'volot' ? new Volot() : new Anchutka();
}
