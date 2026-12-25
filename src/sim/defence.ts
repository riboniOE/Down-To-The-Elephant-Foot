import { CHARGES, D, EXPEDITION, HOLE, LADDER, LIGHT, MIRROR, ROPES } from '../level/defence';
import type { Spot } from '../level/shapes';
import { Act, type Point } from './act';
import type { Controls, Monster } from './world';

/** Rules of the last defence. Nobody has to die here: a man without lamp and radio runs away. */
export const TEAM = {
  /** Men in each wave. */
  waves: [4, 5, 6],
  walk: 2.6, run: 6.4, slide: 6, climb: 3.6,
  /** How far a lamp shines, and how far a man sees without one. */
  sight: 19, blind: 5,
  /** Whoever moves this little for this long is overlooked. */
  still: 0.4, calm: 0.7,
  /** Seconds between two shots, and what a hit does. */
  pause: 1.25, hit: 4,
  /** So many may still hold out while the charge is torn off. */
  few: 1,
  leap: { reach: 1.9, rest: 1.5 },
  /** Both break what the two nearest men carry, and the scream blinds all the others for a while. */
  scream: { reach: 10, rest: 9, breaks: 2, blinds: 3.5 }, static: { reach: 12, rest: 11, breaks: 2 },
  /** Seconds that it takes to tear off a charge, and seconds until the last one goes off. */
  tear: 2.4, fuse: 60,
};

export interface Man { lamp: boolean; radio: boolean; flees: boolean; /** Seconds for which he has seen the player. */ sure: number; next: number; post: Spot; /** For how long he does not see, and for how long his lamp stays out. */ dazed: number; out: number; /** 1 on the way down the rope, -1 on the way up. */ rope: number; /** One of the six puts out his lamp as soon as he is down. */ dims?: boolean }

const spot = ([x, z]: Spot) => ({ x, z });

/**
 * Stages: 0 at the Foot, 1 after the water, 2 up the ladder where Vera calls, 3 to 5 one for each wave, 6 when the roof has
 * been torn open.
 */
export class Defence extends Act {
  readonly changed = true;
  readonly men = new Map<number, Man>();
  /** Charges that hang, and how many have been torn off. */
  torn = 0;
  set = false;
  /** 0 to 1 while the player tears at a charge. */
  tearing = 0;
  fuse = TEAM.fuse;
  /** Whether Vera has been answered, and how long ago. */
  answered = -1;
  /** Seconds since the rocket flew, or -1, and seconds until somebody fires it. */
  opened = -1;
  private lull = 0;
  /** For how long the player has been standing still. */
  private rest = 0;
  private leaping = 0;
  private waits = { fire: 0, bolt: 0, reload: 0 };
  private hidden = 0;
  /** Seconds that the picture in the water has been in sight. */
  mirrored = 0;
  /** Seconds since the chapter began, and since Vera called. She waits until everything else has been said. */
  private told = 0;
  called = -1;
  /** Each creature on Sapper's side strikes only now and then. */
  private readonly blows = new Map<number, number>();
  /** One of the team has seen the number on the suit. */
  seven = false;

  begin(stage: number): void {
    super.begin(stage);
    this.men.clear();
    this.blows.clear();
    this.torn = Math.max(0, Math.min(3, stage - 3));
    this.set = false;
    this.tearing = this.leaping = this.rest = this.hidden = this.lull = 0;
    this.fuse = TEAM.fuse;
    this.answered = stage > 2 ? 0 : -1;
    this.opened = stage > 5 ? 9 : -1;
    this.mirrored = this.told = stage ? 99 : 0;
    this.called = stage > 2 ? 99 : -1;
    if (stage < 6) EXPEDITION.forEach(({ at }) => this.bring('likho', ...at));
    if (stage >= 2) this.gather(stage < 4 ? HOLE : D(6, 24));
  }

  /** The others who come to help. They wait where the player will need them. */
  private gather([x, z]: Spot): void {
    const under = z === HOLE[1] && x === HOLE[0], w = this.w;
    const at: [Monster['kind'], Spot][] = under ? [['likho', [x - 2.8, z + 0.8]], ['likho', [x - 11, z - 11]], ['khort', [x - 16, z - 11]], ['khort', [x - 17, z - 18]]] : [['khort', [x + 10, z - 3]], ['khort', [x + 4, z]]];
    for (const [kind, [mx, mz]] of at) if (w.level.inside!.roomAt(mx, mz) && !w.terrain.isBlocked(mx, mz)) this.bring(kind, mx, mz);
  }

  private get under(): boolean { return this.w.level.inside!.roomAt(this.w.x, this.w.z)?.storey === 0; }
  /** The wave that is on, 0 to 2, or -1. */
  get wave(): number { return this.stage >= 3 && this.stage <= 5 ? this.stage - 3 : -1; }
  get overlooked(): boolean { return this.rest > TEAM.calm; }
  /** Men who still hold out. */
  get holding(): number { return [...this.men.values()].filter((m) => !m.flees).length; }

  get goal(): { x: number; z: number; y?: number } {
    const { under } = this, up = spot(LADDER), down = spot(HOLE);
    if (this.stage < 2) return up;
    if (this.stage === 2) return spot(CHARGES[0]);
    if (this.stage >= 6) return under ? down : spot(LIGHT);
    return this.wave === 0 ? (under ? spot(CHARGES[0]) : up) : under ? down : spot(CHARGES[this.wave]);
  }

  get sign(): Act['sign'] {
    if (this.wave < 0 || !this.set) return null;
    const last = this.wave === 2, { holding } = this;
    if (this.tearing > 0) return { time: `${Math.round(this.tearing * 100)}%`, text: 'Tearing off the charge. Stay close', hot: false };
    const text = holding > TEAM.few ? `${holding} men guard the charge` : 'Tear off the charge';
    return last ? { time: `0:${String(Math.ceil(this.fuse)).padStart(2, '0')}`, text, hot: this.fuse < 20 } : { time: this.overlooked && holding ? 'Overlooked' : `${this.torn + 1} of 3`, text, hot: false };
  }

  update(dt: number, c: Controls): void {
    const { w } = this;
    this.clock += dt;
    w.suit.power = 100;
    this.rest = w.speed < TEAM.still && !w.airborne ? this.rest + dt : 0;
    // The dark is good to Sapper now.
    this.hidden += dt;
    if (this.hidden > 3.5) w.suit.heal(7 * dt);
    this.act(dt, c);
    this.advance(dt);
    if (this.set) this.charge(dt);
    const near = this.set && this.holding <= TEAM.few && w.distance(spot(CHARGES[this.wave])) < 2.9;
    this.prompt = this.answered < 0 && this.called > 9 ? 'Answer Vera' : near && !this.tearing ? 'Tear off the charge' : '';
  }

  private advance(dt: number): void {
    const { w } = this;
    if (this.answered >= 0) this.answered += dt;
    if (this.stage === 0 && w.x > MIRROR.from[0] && w.x < MIRROR.to[0] && w.z > MIRROR.from[1] && w.z < MIRROR.to[1]) {
      this.stage = 1;
      this.clock = 0;
    }
    this.told += dt;
    if (this.stage >= 1) this.mirrored += dt;
    if (this.called >= 0) this.called += dt;
    if (this.stage === 2 && this.called < 0 && this.told > 50) this.called = 0;
    if (this.stage < 2 && this.under) { this.stage = 2; this.clock = 0; this.gather(HOLE); this.cue('bang', { x: ROPES[0][0], y: 15, z: ROPES[0][1] }); }
    if (this.stage === 2 && this.answered > 17) { this.stage = 3; this.clock = 0; }
    // They are there when the player is near enough to see them come.
    if (this.wave >= 0 && !this.set && this.torn === this.wave && w.distance(spot(CHARGES[this.wave])) < [40, 17, 15][this.wave] && this.under === (this.wave === 0)) this.land();
    if (this.lull > 0 && (this.lull -= dt) <= 0) { this.opened = 0; this.stage = 6; this.cue('rocket'); }
    if (this.opened >= 0) {
      this.opened += dt;
      if (this.opened > 3 && w.distance(spot(LIGHT)) < 1.7) w.left = true;
    }
  }

  /** A wave comes in, and the charge hangs. */
  private land(): void {
    const { w, wave } = this, charge = CHARGES[wave], n = TEAM.waves[wave];
    this.set = true;
    this.fuse = TEAM.fuse;
    this.cue('land', { x: charge[0], y: w.y + 1, z: charge[1] });
    for (let i = 0; i < n; i++) {
      // A ring around the charge, leaving out the places that are not free.
      for (let k = 0; k < 24; k++) {
        const a = (i / n) * Math.PI * 2 + k * 0.7, r = 2.4 + (k % 4) * 1.2, x = charge[0] + Math.cos(a) * r, z = charge[1] + Math.sin(a) * r;
        if (w.level.inside!.roomAt(x, z)?.storey !== (wave ? 1 : 0) || w.terrain.isBlocked(x, z) || w.level.posts.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.7) || !w.terrain.clear(charge[0], charge[1], x, z, w.y) || [...this.men.values()].some((o) => Math.hypot(o.post[0] - x, o.post[1] - z) < 1) || w.monsters.some((m) => Math.hypot(m.x - x, m.z - z) < 1)) continue;
        // They come down a rope, one after the other, and then each goes to a place of their own.
        const [rx, rz] = ROPES[wave], m = this.bring('guard', rx, rz, w.level.inside!.roomAt(rx, rz)!.top + 0.3 + i * 3.4);
        const man: Man = { lamp: true, radio: true, flees: false, sure: 0, next: 1 + i * 0.3, post: [x, z], dazed: 0, out: 0, rope: 1, dims: i < this.dimmed(wave) };
        this.men.set(m.id, man);
        m.gear = man;
        break;
      }
    }
  }

  /** Everybody whom Sapper has helped puts out one lamp: as many as there are men in the first wave, and the rest in the second. */
  private dimmed(wave: number): number {
    const { length } = this.w.helped, [first] = TEAM.waves;
    return wave === 0 ? Math.min(first, length) : wave === 1 ? Math.max(0, length - first) : 0;
  }

  private charge(dt: number): void {
    const { w, wave } = this, at = spot(CHARGES[wave]);
    if (this.tearing > 0) {
      this.tearing = w.distance(at) < 3.2 ? this.tearing + dt / TEAM.tear : 0;
      if (this.tearing >= 1) return this.tearOff();
    }
    if (wave !== 2) return;
    this.fuse -= dt;
    if (this.fuse > 0) return;
    w.lateBy = 'charge';
    w.suit.health = 0;
    this.cue('blast');
  }

  private tearOff(): void {
    const { wave } = this, left = Math.max(1, Math.round(this.fuse));
    this.torn++;
    this.set = false;
    this.tearing = 0;
    this.cue('torn', { x: CHARGES[wave][0], y: this.w.y + 1, z: CHARGES[wave][1] });
    // Without the charge there is nothing left to stay for.
    for (const man of this.men.values()) man.flees = true;
    if (wave === 2) {
      this.say({ who: 'THE VOICE', clear: true, aloud: 'Three of three.', text: `Three of three. ${left === 1 ? 'One second' : `${left} seconds`} left.` }, { who: 'THE VOICE', clear: true, text: 'You stayed. Nobody has ever stayed.' });
      this.lull = 7;
    } else { this.stage++; this.clock = 0; if (this.stage === 4) this.gather(D(6, 24)); }
  }

  /** Nobody hurries on the way up. In front of the water Sapper almost stands still. */
  pace(): number | null { return this.stage === 1 && this.mirrored < 9 ? 1.9 : this.stage < 2 ? 4.4 : null; }

  use(): void {
    if (this.stage === 2 && this.answered < 0) { this.answered = 0; this.cue('answer'); }
    else if (this.set) { this.tearing = 0.01; this.cue('tear'); }
  }

  private act(dt: number, c: Controls): void {
    const { w, waits } = this;
    for (const k of ['fire', 'bolt', 'reload'] as const) waits[k] = Math.max(0, waits[k] - dt);
    this.leaping = Math.max(0, this.leaping - dt);
    if (this.struck(c) && !waits.fire) {
      waits.fire = TEAM.leap.rest;
      this.leaping = 0.75;
      w.spring(4.6);
      w.shove(-Math.sin(w.yaw), -Math.cos(w.yaw), 27);
      this.cue('leap');
    }
    const caught = this.leaping ? this.around(TEAM.leap.reach)[0] : undefined;
    if (caught) { this.leaping = 0; this.rob(caught, true); }
    if (c.bolt && !waits.bolt) {
      waits.bolt = TEAM.scream.rest;
      this.cue('scream');
      const near = this.around(TEAM.scream.reach);
      near.filter((m) => this.men.get(m.id)!.lamp).slice(0, TEAM.scream.breaks).forEach((m) => { this.men.get(m.id)!.lamp = false; this.startle(m); });
      for (const m of near) this.men.get(m.id)!.out = TEAM.scream.blinds;
    }
    if (c.reload && !waits.reload) {
      waits.reload = TEAM.static.rest;
      this.cue('static');
      this.around(TEAM.static.reach).filter((m) => this.men.get(m.id)!.radio).slice(0, TEAM.static.breaks).forEach((m) => { this.men.get(m.id)!.radio = false; this.startle(m); });
    }
    const ready = (k: keyof typeof waits, all: number) => 1 - waits[k] / all;
    this.powers = [
      { key: 'fire', name: 'Leap', ready: ready('fire', TEAM.leap.rest), on: this.leaping > 0 },
      { key: 'bolt', name: 'Scream', ready: ready('bolt', TEAM.scream.rest), on: false },
      { key: 'reload', name: 'Static', ready: ready('reload', TEAM.static.rest), on: false },
    ];
  }

  /** Men who hold out near the player, the nearest first. */
  private around(reach: number): Monster[] {
    const { w } = this;
    return w.monsters.filter((m) => this.men.get(m.id)?.flees === false && !this.men.get(m.id)!.rope && w.distance(m) < reach && Math.abs(m.y - w.y) < 4).sort((a, b) => w.distance(a) - w.distance(b));
  }

  /** Somebody loses the lamp, or else the radio. */
  private rob(m: Monster, byPlayer: boolean): void {
    const man = this.men.get(m.id)!, at: Point = { x: m.x, y: m.y + 1.4, z: m.z };
    if (byPlayer && !this.seven && this.wave === 1) {
      this.seven = true;
      this.say({ who: 'TEAM', text: 'It is wearing one of our suits. Vera, it has a seven on its chest!' }, { who: 'VERA', text: 'Then it took the suit from Sapper. Shoot.' });
    }
    if (man.lamp) man.lamp = false; else man.radio = false;
    this.cue('robbed', at);
    this.startle(m);
  }

  private startle(m: Monster): void {
    const man = this.men.get(m.id)!;
    man.dazed = 1.1;
    man.sure = 0;
    if (!man.lamp && !man.radio && !man.flees) { man.flees = true; this.cue('panic', { x: m.x, y: m.y + 1.6, z: m.z }); }
  }

  mind(m: Monster, d: number, dt: number): void {
    const man = this.men.get(m.id);
    m.state = 'idle';
    if (man) this.team(m, man, d, dt); else this.friend(m, d, dt);
  }

  private team(m: Monster, man: Man, d: number, dt: number): void {
    const { w } = this;
    man.dazed = Math.max(0, man.dazed - dt);
    man.out = Math.max(0, man.out - dt);
    if (man.rope) {
      const room = w.level.inside!.roomAt(m.x, m.z)!, floor = w.terrain.floorAt(m.x, m.z, room.y + 1);
      if (man.flees) man.rope = -1;
      m.y = man.rope > 0 ? Math.max(floor, m.y - TEAM.slide * dt) : m.y + TEAM.climb * dt;
      if (man.rope > 0 && m.y <= floor) { man.rope = 0; if (man.dims) { man.lamp = false; this.cue('dimmed', { x: m.x, y: m.y + 1.4, z: m.z }); this.startle(m); } }
      // Only when he is out of sight he is gone.
      if (m.y > room.top + 0.2 && man.rope < 0) { w.monsters = w.monsters.filter((o) => o !== m); this.men.delete(m.id); this.cue('gone', { x: m.x, y: m.y, z: m.z }); }
      return;
    }
    if (man.flees) {
      const storey = w.level.inside!.roomAt(m.x, m.z)?.storey, out = spot(storey === 0 ? ROPES[0] : m.x > D(16, 0)[0] && m.z > 3 ? ROPES[2] : ROPES[1]), left = Math.hypot(out.x - m.x, out.z - m.z), to = this.towards(m, out);
      // The last steps lead straight to the rope, whoever else stands there.
      if (left < 2.4 && w.terrain.clear(m.x, m.z, out.x, out.z, m.y)) { const k = Math.min(1, (TEAM.run * dt) / left); m.x += (out.x - m.x) * k; m.z += (out.z - m.z) * k; this.face(m, out.x, out.z, dt * 8); m.moving = true; }
      else if (to) this.walk(m, to, TEAM.run, dt);
      if (Math.hypot(out.x - m.x, out.z - m.z) < 0.9) { man.rope = -1; m.x = out.x; m.z = out.z; }
      // Whoever finds no way to a rope takes another one.
      else if (!to) this.walk(m, out, TEAM.run, dt);
      return;
    }
    if (man.dazed) return;
    const off = Math.atan2(-(w.x - m.x), -(w.z - m.z)) - m.yaw, ahead = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 1.1;
    const far = this.overlooked && !this.tearing ? 1.4 : man.lamp && !man.out ? (ahead ? TEAM.sight : 4) : TEAM.blind;
    const sees = d < far && Math.abs(m.y - w.y) < 3 && w.terrain.canSee(m.x, m.y + 1.6, m.z, w.x, w.y + 1.4, w.z);
    man.sure = sees ? man.sure + dt : Math.max(0, man.sure - dt * 0.7);
    man.next -= dt;
    if (sees) {
      m.state = 'chase';
      this.face(m, w.x, w.z, dt * 4);
      if (man.sure < 0.9 || man.next > 0) return;
      man.next = TEAM.pause * (0.8 + w.random() * 0.5);
      const hit = w.random() < 0.62 * (w.speed > 4 ? 0.62 : 1) * (d > 11 ? 0.65 : 1), miss = hit ? 0 : 0.9;
      const from = { x: m.x - Math.sin(m.yaw) * 0.7, y: m.y + 1.35, z: m.z - Math.cos(m.yaw) * 0.7 };
      w.events.push({ type: 'tracer', from, to: { x: w.x + (w.random() - 0.5) * miss * 2, y: w.y + 1.2 + miss * w.random(), z: w.z + (w.random() - 0.5) * miss * 2 } });
      if (hit) { this.hidden = 0; w.hurtPlayer(TEAM.hit); }
      return;
    }
    // Back to the post, and round about it with the lamp.
    if (Math.hypot(man.post[0] - m.x, man.post[1] - m.z) > 0.8) {
      const near = w.terrain.clear(m.x, m.z, ...man.post, m.y), to = near ? spot(man.post) : this.towards(m, spot(CHARGES[Math.max(0, this.wave)]));
      if (to) this.walk(m, to, near ? TEAM.walk : TEAM.walk * 1.5, dt);
      return;
    }
    m.yaw += Math.sin(this.clock * 0.7 + m.id * 1.9) * dt * 0.9;
  }

  private friend(m: Monster, d: number, dt: number): void {
    const { w } = this, run = m.kind === 'khort' ? 7 : 4.8;
    if (this.stage < 2) {
      // They have been waiting. They make room.
      const i = w.monsters.filter((o) => o.kind === 'likho').indexOf(m), way = EXPEDITION[i]?.aside;
      if (way && (d < 9 || m.timer < -900) && Math.hypot(way[0] - m.x, way[1] - m.z) > 0.4) { m.timer = -999; this.walk(m, spot(way), 1.9, dt); return; }
      if (d < 14) this.face(m, w.x, w.z, dt * 2.5);
      return;
    }
    const storey = w.level.inside!.roomAt(m.x, m.z)?.storey, mine = w.level.inside!.roomAt(w.x, w.z)?.storey;
    if (storey !== mine) return;
    let prey: Monster | null = null, near = 26;
    for (const o of w.monsters) if (this.men.has(o.id) && !this.men.get(o.id)!.flees && !this.men.get(o.id)!.rope) {
      const l = Math.hypot(o.x - m.x, o.z - m.z);
      if (l < near && w.level.inside!.roomAt(o.x, o.z)?.storey === storey) { near = l; prey = o; }
    }
    const wait = (this.blows.get(m.id) ?? 2) - dt;
    this.blows.set(m.id, wait);
    if (prey) {
      m.state = 'chase';
      if (near < 2) {
        this.face(m, prey.x, prey.z, dt * 7);
        if (wait > 0) return;
        this.blows.set(m.id, 6 + w.random() * 3);
        m.state = 'attack';
        m.timer = 0.4;
        const man = this.men.get(prey.id)!;
        // They only frighten. The last thing a man has to lose, he loses to Sapper.
        if (man.lamp) this.rob(prey, false); else this.startle(prey);
        return;
      }
      const seen = w.terrain.clear(m.x, m.z, prey.x, prey.z, m.y), to = seen ? prey : this.towards(m, { x: CHARGES[Math.max(0, this.wave)][0], z: CHARGES[Math.max(0, this.wave)][1] });
      if (to && wait < 1.5) this.walk(m, to, run, dt);
      return;
    }
    // Otherwise they come along, a few steps behind.
    if (d < 4.5) { if (d < 1.6) this.walk(m, { x: m.x * 2 - w.x, z: m.z * 2 - w.z }, 2, dt); return; }
    const to = w.wayFrom(m);
    if (to) this.walk(m, to, d > 9 ? run : 3, dt);
  }
}
