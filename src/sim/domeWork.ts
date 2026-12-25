import { FRIENDS } from './friends';
import { CRANE, LAST, MEN, SLOTS, STACK, roofAt } from '../level/dome';
import type { Spot } from '../level/shapes';
import { Act, rise } from './act';
import type { Controls, Monster } from './world';

/** The work on the roof, in seconds and metres. */
export const WORK = {
  /** Plates that the hook takes at once, and how long one of them takes to rivet. */
  load: 2, rivet: 1.1, reach: 2.7,
  /** The light breathes: how often, how long its warning is, and how near a gap it throws. */
  breath: 7.5, warn: 1.4, near: 3.1, push: 17, hurt: 14,
  crane: 4.5,
  /** When the leshy, the last of them, has gone by. */
  stream: 36, film: 34,
  /** When the closing film goes from the dome to the town, and from there to the sign. */
  cuts: [11, 18],
};
/** Who comes home, and when. Near the end the six friends pass, made of light, and then the leshy. */
const HOME: [at: number, kind: Monster['kind']][] = [
  [0, 'nav'], [0.7, 'nav'], [1.6, 'khort'], [2.4, 'khort'], [3.2, 'likho'], [4.4, 'nav'], [5.2, 'kikimora'], [6.2, 'khort'], [7.2, 'likho'], [8.4, 'hag'], [9.6, 'anchutka'], [10.3, 'anchutka'],
  [11.4, 'vodyanoy'], [12.6, 'nav'], [13.4, 'khort'], [14.4, 'likho'], [15.6, 'kikimora'], [16.8, 'volot'], [18.6, 'nav'],
  [31.5, 'leshy'],
];
/** When the first of the six comes down through the gap, how long after each other they come, and how long the last one stays beside Sapper. */
const SIX = { count: 6, from: 20, every: 1.15, stays: 3.2 };
const KNOCK_AFTER = 46;
/** Seconds after the three knocks until Vera has asked her last question, and after the one knock until she has said what follows. */
const ASKED = 12.5, ANSWERED = 8;

const spot = ([x, z]: Spot) => ({ x, z });

/** Stages: 0 the climb, 1 the crane, 2 to 4 the plates, 5 one gap is left, 6 the last plate. */
export class DomeWork extends Act {
  readonly changed = true;
  /** Which gaps have been closed. */
  closed: boolean[] = SLOTS.map(() => false);
  carrying = 0;
  /** 0 to 1 while the crane rides up, and -1 before. */
  crane = -1;
  /** The gap that is being riveted, and how far that is. */
  riveting = -1;
  rivet = 0;
  /** Seconds to the next breath of light; below `warn` it can be seen coming. */
  breath = WORK.breath;
  /** Seconds since the last one. */
  burst = 9;
  /** Seconds since eleven plates are in place, or -1. */
  homing = -1;
  /** Seconds since the leshy has gone, since the knock, and since the last bolt. */
  confessing = -1;
  /** Vera has one more thing to say if all six of her friends were helped. */
  private get heard(): boolean { return this.confessing > KNOCK_AFTER + (this.w.helped.length === FRIENDS.length ? 7 : 0); }
  knocked = -1;
  /** Seconds since the single knock that answers for the night shift, or -1. */
  told = -1;
  /** Nothing more is to be said, and the last plate can be closed. */
  get answered(): boolean { return this.told > ANSWERED; }
  done = -1;
  bolts = 0;
  /** Their number in the list, and where each is on its way. */
  readonly guests = new Map<number, { n: number; t: number; /** Metres per second upwards, once it has leapt over the rail. */ fall?: number }>();
  /** The six, on their way past. `reach` is how far the last one holds out a hand. */
  spirits: { x: number; y: number; z: number; yaw: number; t: number; power: number; reach: number; moving: boolean }[] = [];
  private came = 0;
  private shots = 2;

  get plates(): number { return this.closed.filter(Boolean).length; }

  begin(stage: number): void {
    super.begin(stage);
    const n = [0, 0, 0, 4, 8, 11, 11][stage];
    let left = n;
    this.closed = SLOTS.map((_, i) => i !== LAST && left-- > 0);
    // The one that waits for the end is not counted, so one more of the others is closed.
    while (this.plates < n) this.closed[this.closed.findIndex((c, i) => !c && i !== LAST)] = true;
    this.carrying = this.bolts = this.rivet = this.came = 0;
    this.riveting = -1;
    this.crane = stage > 1 ? 1 : -1;
    this.breath = WORK.breath;
    this.burst = 9;
    this.homing = stage > 4 ? (stage > 5 ? WORK.stream : 0) : -1;
    if (stage > 5) this.came = HOME.length;
    this.confessing = stage > 5 ? KNOCK_AFTER : -1;
    this.knocked = this.told = stage > 5 ? 20 : -1;
    this.done = -1;
    this.dark = 1;
    this.guests.clear();
    this.spirits = [];
    this.beside = 0;
    for (const at of MEN) this.bring('guard', ...at).gear = { lamp: true, radio: true };
  }

  /** The gap to go to next: the nearest one, but not the last before its time. */
  get slot(): number {
    if (this.plates === 11) return LAST;
    let best = -1, near = Infinity;
    SLOTS.forEach(([x, z], i) => { const d = this.w.distance({ x, z }); if (!this.closed[i] && i !== LAST && d < near) { near = d; best = i; } });
    return best;
  }

  private readonly deck = { x: 13, z: -67 };
  get goal(): { x: number; z: number } {
    if (this.stage < 2 && this.crane < 0) return spot(CRANE);
    if (this.w.y < 77) return this.deck;
    if (this.homing >= 0 && !this.answered) return spot(SLOTS[LAST]);
    return this.carrying ? spot(SLOTS[Math.max(0, this.slot)]) : spot(STACK);
  }

  get sign(): Act['sign'] {
    if (this.riveting >= 0) return { time: `${Math.round(this.rivet * 100)}%`, text: 'Riveting. Stay close', hot: false };
    if (this.stage >= 2 && this.stage < 5 && this.breath < WORK.warn) return { time: 'Light', text: 'Step back from the gaps', hot: true };
    return null;
  }

  update(dt: number, c: Controls): void {
    const { w } = this;
    this.clock += dt;
    this.struck(c);
    w.suit.power = 100;
    w.suit.heal(5 * dt);
    if (this.film) { this.film.time += dt; this.show(this.film.time); return; }
    this.burst += dt;
    if (this.stage === 0 && w.y > 69) this.stage = 1;
    if (this.crane >= 0 && this.crane < 1) { this.crane = Math.min(1, this.crane + dt / WORK.crane); if (this.crane === 1) { this.stage = Math.max(this.stage, 2); this.cue('hook'); } }
    this.work(dt);
    if (this.stage >= 2 && this.stage < 5) { this.breathe(dt); this.fire(dt); }
    if (this.homing >= 0) this.welcome(dt);
    if (this.done >= 0) {
      this.done += dt;
      this.dark = Math.max(0, 1 - this.done / 2.5);
      if (this.done > 17) { this.film = { time: 0, white: 0, gold: 0, black: 1, text: '', big: '' }; w.monsters = []; this.cue('film'); }
    }
    this.prompt = this.offer();
  }

  private at([x, z]: Spot, r: number): boolean { return this.w.distance({ x, z }) < r; }

  private offer(): string {
    const { w } = this;
    if (this.done >= 0 || this.riveting >= 0) return '';
    if (this.crane < 0) return w.y > 69 && this.at(CRANE, 2.6) ? 'Give the crane your current' : '';
    if (w.y < 77 || this.crane < 1) return '';
    if (this.homing >= 0 && this.knocked < 0) return this.heard ? 'Knock on the steel' : '';
    if (this.homing >= 0 && this.told < 0) return this.knocked > ASKED ? 'Knock once' : '';
    if (this.homing >= 0 && !this.answered) return '';
    if (!this.carrying) return this.at(STACK, 3) ? (this.plates === 11 ? 'Take the last plate' : 'Hook two plates') : '';
    const { slot } = this;
    if (slot < 0 || !this.at(SLOTS[slot], WORK.reach)) return '';
    return slot === LAST ? `Turn the bolt (${this.bolts + 1} of 4)` : 'Rivet the plate';
  }

  use(): void {
    if (this.crane < 0) { this.crane = 0; this.cue('crane', { x: CRANE[0], y: 71, z: CRANE[1] }); return; }
    if (this.heard && this.knocked < 0) {
      this.knocked = 0;
      this.cue('knock');
      this.say({ who: 'SAPPER', clear: true, text: '(Three knocks.)' }, { who: 'VERA', text: 'Thank you.' }, { who: 'VERA', clear: true, text: 'Thank you, Sapper.' },
        { who: 'VERA', clear: true, text: 'The night shift. Did they go home? Knock once, if they did.' });
      return;
    }
    if (this.knocked >= 0 && this.told < 0) {
      this.told = 0;
      this.cue('knockOnce');
      this.say({ who: 'SAPPER', clear: true, text: '(One knock.)' }, { who: 'VERA', clear: true, text: 'Then that night is over. After forty years, it is over.' });
      return;
    }
    if (!this.carrying) { this.carrying = this.plates === 11 ? 1 : Math.min(WORK.load, 11 - this.plates); this.cue('hook'); return; }
    if (this.slot === LAST) {
      this.bolts++;
      this.cue('bolt');
      if (this.bolts < 4) return;
      this.closed[LAST] = true;
      this.carrying = 0;
      this.done = 0;
      this.cue('closed');
      return;
    }
    this.riveting = this.slot;
    this.rivet = 0;
    this.cue('rivet');
  }

  private work(dt: number): void {
    if (this.riveting < 0) return;
    if (!this.at(SLOTS[this.riveting], WORK.reach + 0.5)) { this.riveting = -1; this.rivet = 0; return; }
    this.rivet += dt / WORK.rivet;
    if (this.rivet < 1) return;
    this.closed[this.riveting] = true;
    this.riveting = -1;
    this.rivet = 0;
    this.carrying--;
    this.cue('plate');
    const n = this.plates;
    if (n === 11) { this.stage = 5; this.homing = 0; }
    else if (n >= 8) this.stage = Math.max(this.stage, 4);
    else if (n >= 4) this.stage = Math.max(this.stage, 3);
  }

  private breathe(dt: number): void {
    const { w } = this, before = this.breath;
    this.breath -= dt;
    if (before >= WORK.warn && this.breath < WORK.warn) this.cue('inhale');
    if (this.breath > 0) return;
    // Fewer gaps, and it breathes less often.
    this.breath = WORK.breath + this.plates * 0.4;
    this.burst = 0;
    this.cue('breath');
    let near = Infinity, from: Spot | null = null;
    SLOTS.forEach(([x, z], i) => { const d = w.distance({ x, z }); if (!this.closed[i] && d < near) { near = d; from = [x, z]; } });
    if (!from || near > WORK.near || w.y < 77) return;
    const [x, z] = from as Spot, l = near || 1;
    w.shove((w.x - x) / l, (w.z - z) / l, WORK.push);
    w.hurtPlayer(WORK.hurt);
    this.riveting = -1;
    this.rivet = 0;
  }

  /** The last men of the team shoot from below, until they understand. */
  private fire(dt: number): void {
    const { w } = this;
    this.shots -= dt;
    if (this.plates >= 6 || w.y < 77 || this.shots > 0) return;
    this.shots = 1.2 + w.random() * 2;
    const [x, z] = MEN[Math.floor(w.random() * MEN.length) % MEN.length], hit = w.random() < 0.18;
    w.events.push({ type: 'tracer', from: { x, y: 67.4, z }, to: { x: w.x + (hit ? 0 : 1.6), y: w.y + (hit ? 1.2 : 2.6), z: w.z + 0.6 } });
    if (hit) w.hurtPlayer(5);
  }

  private welcome(dt: number): void {
    const { w } = this;
    this.homing += dt;
    while (this.came < HOME.length && this.homing > 5 + HOME[this.came][0]) {
      const [x, z] = SLOTS[LAST], m = this.bring(HOME[this.came][1], x, z, roofAt(z) + 1);
      this.guests.set(m.id, { n: this.came++, t: 0 });
    }
    this.pass(dt);
    if (this.confessing < 0 && this.homing > 5 + WORK.stream) this.confessing = 0;
    if (this.confessing >= 0) this.confessing += dt;
    if (this.knocked >= 0) this.knocked += dt;
    if (this.told >= 0) {
      this.told += dt;
      if (this.answered && this.stage < 6) this.stage = 6;
    }
    w.suit.health = Math.max(w.suit.health, 40);
  }

  mind(m: Monster, _d: number, dt: number): void {
    const g = this.guests.get(m.id), { w } = this;
    m.state = ['nav', 'khort', 'vodyanoy'].includes(m.kind) ? 'chase' : 'idle';
    if (!g) { this.face(m, w.x, w.z, dt * 2); return; }
    g.t += dt;
    const sz = SLOTS[LAST][1], deck = 78, roof = roofAt(sz) + 1, flies = m.kind === 'nav';
    if (g.t < 0.9) { m.y = deck + (flies ? 3 : 0) + (roof - deck - (flies ? 3 : 0)) * (1 - (g.t / 0.9) ** 2); return; }
    // To the rail, beside the platform of the men, over it with one leap, and down into the dark, where they live.
    const side = (m.id % 2 ? 1 : -1) * (11.4 + (m.id % 3)), speed = m.kind === 'khort' ? 7 : m.kind === 'volot' || m.kind === 'leshy' ? 3.4 : 4.6;
    if (g.fall === undefined) {
      if (g.t < 1.3) return;
      this.go(m, { x: side, z: -58.7 }, speed, dt);
      if (Math.hypot(side - m.x, -58.7 - m.z) < 0.3) g.fall = flies ? 1.5 : 5.6;
      return;
    }
    m.moving = flies;
    m.z += dt * Math.max(4.4, speed * 0.8);
    this.face(m, m.x, m.z + 9, dt * 9);
    m.y += g.fall * dt;
    g.fall = Math.max(flies ? -7 : -40, g.fall - (flies ? 4 : 14) * dt);
    if (m.y < 6) { w.monsters = w.monsters.filter((o) => o !== m); this.guests.delete(m.id); }
  }
  /** How long the last of the six has stood beside Sapper. */
  private beside = 0;

  /** The six walk by, and nobody hears them. The last one lays a hand on the shoulder of Sapper, and goes after the others. */
  private pass(dt: number): void {
    const { w } = this, [sx, sz] = SLOTS[LAST], deck = 78;
    if (this.spirits.length < SIX.count && this.homing > 5 + SIX.from + this.spirits.length * SIX.every && this.homing < 5 + WORK.stream) this.spirits.push({ x: sx, y: roofAt(sz), z: sz, yaw: 0, t: 0, power: 0, reach: 0, moving: false });
    this.spirits.forEach((s, i) => {
      s.t += dt;
      s.y = deck + (roofAt(sz) - deck) * (1 - rise(s.t, 0, 1.5));
      s.moving = false;
      if (s.t < 1.5) { s.power = rise(s.t, 0, 1); return; }
      const near = Math.hypot(w.x - s.x, w.z - s.z), last = i === SIX.count - 1 && this.beside < SIX.stays, to = last ? w : { x: (i % 2 ? 1 : -1) * (6 + i), z: -56.5 };
      if (last && near < 0.95) {
        if (!this.beside) this.cue('hand');
        this.beside += dt;
        s.reach = rise(this.beside, 0, 0.7) * (1 - rise(this.beside, SIX.stays - 0.7, SIX.stays));
        s.yaw = Math.atan2(s.x - w.x, s.z - w.z);
        return;
      }
      const dx = to.x - s.x, dz = to.z - s.z, l = Math.hypot(dx, dz), k = Math.min(1, (2.3 * dt) / Math.max(l, 0.01));
      s.x += dx * k;
      s.z += dz * k;
      if (l > 0.05) s.yaw = Math.atan2(-dx, -dz);
      s.moving = l > 0.05;
      s.power = last ? 1 : Math.min(1, l / 2.5);
    });
  }

  private go(m: Monster, to: { x: number; z: number }, speed: number, dt: number): void {
    const dx = to.x - m.x, dz = to.z - m.z, l = Math.hypot(dx, dz) || 1, step = Math.min(l, speed * dt);
    m.x += (dx / l) * step;
    m.z += (dz / l) * step;
    this.face(m, to.x, to.z, dt * 7);
    m.moving = true;
  }

  /** The last picture, seen from outside. */
  private show(t: number): void {
    const f = this.film!;
    f.black = 1 - rise(t, 0.6, 4) + rise(t, WORK.film - 3, WORK.film - 0.4);
    // The picture closes for a moment where one place follows another.
    for (const cut of WORK.cuts) f.black = Math.max(f.black, 1 - Math.abs(t - cut) / 0.7);
    f.gold = 0;
    f.big = t > 20 && t < WORK.film - 1 ? 'You saved the world.' : '';
    if (t > WORK.film) this.w.left = true;
  }
}
