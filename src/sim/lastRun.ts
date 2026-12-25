import { MARKS, YEARS, along } from '../level/end';
import { Act, rise, type Point } from './act';
import type { Controls, Monster } from './world';

export const RUN = {
  /** Seconds of warning before the wall splits. */
  warning: 29,
  pace: 7.6, burst: 12.6,
  /** The light behind: how far back it starts, and how fast it comes. It never falls far behind, and never quite gives up. */
  behind: 46, front: 6.3, chase: 8.6,
  omni: { lasts: 3, rest: 9 }, ringer: { lasts: 5, rest: 12 }, minute: { lasts: 3, rest: 20, jump: 9 },
  fall: { warn: 0.95, near: 1.35, hurt: 16 },
  /** With the Deadringer: how many seconds earlier a piece is heard, and how much harder it hits. */
  heard: { sooner: 1, harder: 1.6 },
  film: 44,
};
/** Creatures that run from the player: where on the way, and who. */
const HERDS: [at: number, ahead: number, kinds: Monster['kind'][]][] = [
  [9, 14, ['likho', 'khort', 'likho', 'khort', 'khort']], [96, 22, ['likho', 'likho', 'khort']], [122, 24, ['vodyanoy', 'likho']],
  [250, 24, ['khort', 'khort', 'likho', 'hag']], [420, 26, ['khort', 'likho', 'likho']], [555, 26, ['khort', 'khort', 'likho', 'volot']], [650, 22, ['khort', 'likho', 'khort']],
];
/** Where a new try begins, in metres along the way. */
const GATES = [0, MARKS[3], MARKS[7], MARKS[11] - 60, MARKS[12]];

export interface Fall { id: number; x: number; z: number; y: number; from: number; time: number; size: number; /** Seconds from the first crack to the ground. */ warn: number; /** The Deadringer shows where it will land. */ heard: boolean }

/** Stages: 0 the Foot, 1 the wet hall, 2 room 305/2, 3 the golden corridor, 4 the turbine hall. */
export class LastRun extends Act {
  /** Metres along the way. The light is at `front`. */
  progress = 0;
  front = -99;
  /** Pieces of the building in the air, or just down. */
  falls: Fall[] = [];
  /** Seconds left of what each stone does. */
  on = { omni: 0, ringer: 0, minute: 0 };
  private rest = { omni: 0, ringer: 0, minute: 0 };
  /** Which herds have been seen. */
  private herds = 0;
  private readonly ways = new Map<number, number>();
  private next = 1;
  /** Seconds since the yard was reached. */
  outside = -1;

  begin(stage: number): void {
    super.begin(stage);
    const { w } = this;
    this.progress = GATES[Math.min(stage, GATES.length - 1)];
    this.front = this.progress - RUN.behind - (stage ? 6 : 0);
    this.falls = [];
    this.on = { omni: 0, ringer: 0, minute: 0 };
    this.rest = { omni: 0, ringer: 0, minute: 0 };
    this.herds = HERDS.filter(([at]) => at < this.progress).length;
    this.ways.clear();
    this.outside = -1;
    // Only the first one in the corridor speaks.
    w.ghosts.forEach((g, i) => { g.met = i > 0 || stage > 3; });
    if (stage) this.split();
    this.age();
  }

  /** The wall gives way. */
  private split(): void { const { w } = this; w.door.opening = true; w.door.open = 1; w.terrain.doorShut = false; }

  get open(): boolean { return this.w.door.opening; }
  get goal(): { x: number; z: number } {
    const i = MARKS.findIndex((m) => m > this.progress + 4);
    const s = MARKS[i < 0 ? MARKS.length - 1 : i], { x, z } = along(s);
    return (this.aim = this.aim.x === x && this.aim.z === z ? this.aim : { x, z });
  }
  private aim = { x: 0, z: 0 };

  pace(): number | null { return this.on.omni > 0 ? RUN.burst : this.open ? RUN.pace : null; }
  /** How near the light is, 0 to 1. */
  get heat(): number { return this.open ? Math.max(0, Math.min(1, 1 - (this.progress - this.front) / 34)) : 0; }

  get sign(): Act['sign'] {
    if (!this.open) return null;
    const left = 58 - Math.max(0, Math.min(18, (this.progress - this.front) / 3));
    return { time: `01:23:${String(Math.floor(this.on.minute > 0 ? 58 : left)).padStart(2, '0')}`, text: this.on.minute > 0 ? 'Everything stands still' : this.on.ringer > 0 ? 'You hear what falls next' : 'The light is behind you', hot: this.heat > 0.45 };
  }

  /** Which year this place is in: 1986, now, or none. */
  private age(): void {
    const s = this.progress;
    this.dark = s > YEARS.past && s < YEARS.future ? 1 : 0;
  }

  update(dt: number, c: Controls): void {
    const { w } = this;
    this.clock += dt;
    if (this.film) { this.film.time += dt; this.show(this.film.time); return; }
    w.suit.power = 100;
    w.suit.heal(4 * dt);
    if (!this.open && this.clock > RUN.warning) { w.door.opening = true; this.cue('split', { x: 30, y: 8, z: 8 }); }
    this.stones(dt, c);
    this.measure();
    this.age();
    if (!this.open) return;
    const still = this.on.minute > 0;
    const stage = GATES.filter((g) => this.progress >= g).length - 1;
    if (stage > this.stage) this.stage = stage;
    if (!still) {
      const gap = this.progress - this.front, held = this.clock < 2.5 && this.stage > 0;
      this.front += dt * (held ? 0 : gap > 52 ? RUN.chase : gap < 16 ? RUN.front * 0.92 : RUN.front) * (this.on.omni > 0 ? 1.25 : 1);
      this.collapse(dt);
    }
    while (this.herds < HERDS.length && this.progress > HERDS[this.herds][0]) this.stampede(HERDS[this.herds++]);
    if (this.outside < 0 && w.z > 166 && w.x < -200) { this.outside = 0; this.cue('outside'); }
    if (this.outside >= 0) this.outside += dt;
    if (w.z > 240 || this.outside > 13) { this.film = { time: 0, white: 0, gold: 0, black: 0, text: '', big: '' }; this.falls = []; this.cue('film'); return; }
    if (this.front < this.progress - 1 || this.outside >= 0) return;
    w.lateBy = 'light';
    w.suit.health = 0;
  }

  /** Where the player is on the way. Only the part of it that is near counts, because the way turns back on itself. */
  private measure(): void {
    const { w } = this;
    let best = this.progress, near = Infinity;
    for (let s = Math.max(0, this.progress - 12); s < this.progress + 14; s += 0.5) {
      const p = along(s), d = Math.hypot(p.x - w.x, p.z - w.z);
      if (d < near) { near = d; best = s; }
    }
    this.progress = best;
  }

  private stones(dt: number, c: Controls): void {
    const { on, rest } = this;
    const press = { omni: this.struck(c), ringer: c.bolt, minute: c.use || c.reload };
    for (const k of ['omni', 'ringer', 'minute'] as const) {
      const was = on[k];
      on[k] = Math.max(0, on[k] - dt);
      rest[k] = Math.max(0, rest[k] - dt);
      // The Minute has to be paid for.
      if (k === 'minute' && was > 0 && !on[k]) { this.front = Math.min(this.progress - 6, this.front + RUN.minute.jump); this.cue('jump'); }
      if (!press[k] || rest[k] || !this.open) continue;
      on[k] = RUN[k].lasts;
      rest[k] = RUN[k].rest;
      this.cue(k);
    }
    this.powers = ([['fire', 'Omni-Charge', 'omni'], ['bolt', 'Deadringer', 'ringer'], ['reload', 'Minute', 'minute']] as const).map(([key, name, k]) => ({ key, name, ...k === 'minute' && { letter: 'E' }, ready: 1 - rest[k] / RUN[k].rest, on: on[k] > 0 }));
  }

  /** Pieces of the ceiling come down ahead of the player, never quite where there is no way round. */
  private collapse(dt: number): void {
    const { w } = this;
    this.next -= dt;
    if (this.next <= 0) {
      this.next = 0.55 + w.random() * 0.8;
      const heard = this.on.ringer > 0, warn = RUN.fall.warn + (heard ? RUN.heard.sooner : 0);
      // What is heard sooner is also farther away, so that it still comes down where the player will be.
      const p = along(this.progress + 5 + (heard ? RUN.heard.sooner * RUN.pace : 0) + w.random() * 8), side = (w.random() - 0.5) * 3, x = p.x - p.dz * side, z = p.z + p.dx * side, room = w.level.inside!.roomAt(x, z);
      if (room && this.falls.length < 14) {
        const y = w.terrain.floorAt(x, z);
        this.falls.push({ id: w.id(), x, z, y, from: Math.min(room.top, y + 14), time: -warn, size: 0.35 + w.random() * 0.4, warn, heard });
        this.cue(heard ? 'crackHeard' : 'crack', { x, y: room.top, z });
      }
    }
    for (const f of this.falls) {
      if (this.on.ringer > 0 && f.time < 0) f.heard = true;
      const before = f.time;
      f.time += dt;
      if (before >= 0 || f.time < 0) continue;
      const at: Point = { x: f.x, y: f.y + 0.3, z: f.z };
      this.cue('fall', at);
      if (w.distance(f) < RUN.fall.near) w.hurtPlayer(RUN.fall.hurt * (this.on.ringer > 0 ? RUN.heard.harder : 1));
    }
    this.falls = this.falls.filter((f) => f.time < 9);
  }

  /** Nobody appears before the eyes of the player: they come round the next corner, or they overtake from behind. */
  private stampede([, ahead, kinds]: (typeof HERDS)[number]): void {
    const { w } = this, hidden = (s: number) => {
      const p = along(s), y = w.terrain.floorAt(p.x, p.z, w.y + 2) + 1.4;
      return [-1.4, 0, 1.4].every((k) => !w.terrain.canSee(w.x, w.y + 1.6, w.z, p.x - p.dz * k, y, p.z + p.dx * k));
    };
    let from = -1;
    for (let s = this.progress + 9; s < this.progress + ahead + 14 && from < 0; s++) if (kinds.every((_, i) => hidden(s + i * 1.7))) from = s;
    if (from < 0) from = Math.max(1, this.front + 5, this.progress - 9 - kinds.length * 1.7);
    kinds.forEach((kind, i) => {
      const s = from + i * 1.7, p = along(s), side = ((i % 3) - 1) * 0.9;
      const m = this.bring(kind, p.x - p.dz * side, p.z + p.dx * side, w.terrain.floorAt(p.x, p.z, w.y + 2));
      m.yaw = Math.atan2(-p.dx, -p.dz);
      this.ways.set(m.id, s);
    });
    this.cue('herd', { ...along(from), y: w.y + 1 });
  }

  mind(m: Monster, d: number, dt: number): void {
    const { w } = this;
    if (this.on.minute > 0) { m.moving = false; return; }
    let s = this.ways.get(m.id) ?? 0;
    m.state = m.kind === 'khort' || m.kind === 'vodyanoy' ? 'chase' : 'idle';
    // Out of the yard, through the gap in the fence, and on over the fields.
    if (s > MARKS[MARKS.length - 1] - 5) {
      m.z += dt * 9.4;
      m.moving = true;
      this.face(m, m.x, m.z + 9, dt * 8);
      if (d > 90) this.gone(m);
      return;
    }
    const p = along(s + 4), l = Math.hypot(p.x - m.x, p.z - m.z);
    if (l < 3.4) this.ways.set(m.id, (s += 1.2));
    this.walk(m, p, m.kind === 'khort' ? 10.4 : m.kind === 'volot' ? 8.6 : 9.4, dt);
    if (s < this.front - 1 || (d > 40 && !w.terrain.canSee(w.x, w.y + 1.6, w.z, m.x, m.y + 1.2, m.z))) this.gone(m);
  }

  private gone(m: Monster): void { this.w.monsters = this.w.monsters.filter((o) => o !== m); this.ways.delete(m.id); }

  /** The player is turned round, and sees it. */
  private show(t: number): void {
    const f = this.film!;
    f.gold = rise(t, 10.5, 15);
    f.white = rise(t, 16.5, 19.5);
    // The words are the owner's own.
    f.text = t > 21 && t < 25 ? 'This was, is, and will be the end of all.' : t > 25.6 && t < 31 ? 'Choices have consequences, and selfish ones can end the world.' : t > 31.6 && t < 35.4 ? 'And you did it.' : '';
    f.big = t > 36.6 ? 'THE END' : '';
    if (t > RUN.film) this.w.left = true;
  }
}
