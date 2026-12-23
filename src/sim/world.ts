import type { Level } from '../level/city';
import { Suit } from './suit';
import { Terrain } from './terrain';

export interface Controls {
  forward: number;
  strafe: number;
  sprint: boolean;
  yaw: number;
  pitch: number;
  fire: boolean;
  bolt: boolean;
  reload: boolean;
  use: boolean;
}

export const IDLE: Controls = {
  forward: 0, strafe: 0, sprint: false, yaw: 0, pitch: 0, fire: false, bolt: false, reload: false, use: false,
};

type Point = { x: number; y: number; z: number };

/** Things that happened this frame, for the graphics, the sound and the HUD. */
export type GameEvent =
  | { type: 'shot'; from: Point; to: Point; hit: 'wall' | 'monster' | 'none'; normal: Point }
  | { type: 'dry' | 'reload' | 'reloaded' | 'throw' | 'step' | 'hurt' | 'lunge' }
  | { type: 'clink' | 'anomalyFire' | 'anomalyCrush' | 'alert' | 'growl' | 'strike' | 'monsterHurt' | 'monsterDead' | 'creak' | 'wail'; at: Point }
  | { type: 'pickup'; kind: PickupKind }
  | { type: 'note'; index: number }
  | { type: 'checkpoint' | 'artefact' | 'doorLocked' | 'doorOpen' | 'dead' | 'won' }
  | { type: 'siren' | 'night' | 'day' };

export type PickupKind = 'medkit' | 'ammo' | 'iodine' | 'power';

export interface Monster {
  id: number;
  /**
   * A likho hunts in the open. A leshy looks like a dead tree and only moves while nobody watches it.
   * A hag is a heap of ash by day, and gets up in the returning night.
   */
  kind: 'likho' | 'leshy' | 'hag';
  x: number; z: number; y: number;
  yaw: number;
  hp: number;
  state: 'idle' | 'chase' | 'attack' | 'stagger' | 'dead';
  timer: number;
  cooldown: number;
  moving: boolean;
}

export interface Anomaly { x: number; z: number; state: 'armed' | 'firing' | 'dormant'; timer: number }
export interface Bolt extends Point { id: number; vx: number; vy: number; vz: number; life: number }
export interface Pickup { kind: PickupKind; x: number; z: number; y: number; taken: boolean }

export const RULES = {
  eye: 1.95,
  radius: 0.65,
  walk: 5.6,
  sprint: 8.8,
  magazine: 10,
  slugDamage: 36,
  monsterHeight: 2.4,
  monsterSpeed: 4.6,
  leshyHeight: 3.3,
  leshySpeed: 6.6,
  hagHeight: 2.7,
  hagSpeed: 5.2,
  /** Height of a hag while she is a heap of ash. */
  ashHeight: 0.8,
  /** Half the angle in which the player keeps an eye on things, in radians. */
  watch: 0.9,
  anomalyTrigger: 1.5,
  anomalyPull: 2.8,
  anomalyFuse: 0.9,
  anomalyRest: 5,
  anomalyDamage: 70,
  useRange: 3.8,
};

/** What a checkpoint remembers. */
type Saved = Pick<World, 'x' | 'z' | 'yaw' | 'magazine' | 'reserve' | 'time' | 'kills' | 'monsters' | 'notes' | 'pickups' | 'artefact' | 'reached'>
  & { health: number; power: number; rads: number };

/** The whole game without any drawing, so that tests can play it. */
export class World {
  readonly terrain: Terrain;
  readonly suit = new Suit();
  monsters: Monster[] = [];
  readonly anomalies: Anomaly[] = [];
  readonly bolts: Bolt[] = [];
  pickups: Pickup[] = [];
  notes: { x: number; z: number; read: boolean }[] = [];
  readonly door: { x: number; z: number; open: number; opening: boolean };
  artefact: { x: number; z: number; taken: boolean };
  readonly exit: { x: number; z: number };
  /** The night of the accident: what part of its round it is in, and for how many more seconds. */
  night: { phase: 'day' | 'siren' | 'dark'; timer: number; count: number } | null = null;
  /** Something solid stands between the player and the open reactor. */
  shaded = true;

  x = 0; z = 0; y = 0;
  yaw = 0; pitch = 0;
  speed = 0;
  sprinting = false;
  magazine = RULES.magazine;
  reserve = 60;
  reloading = 0;
  time = 0;
  /** How many checkpoints have been passed. */
  reached = 0;
  saved: Saved | null = null;
  kills = 0;
  status: 'playing' | 'dead' | 'won' = 'playing';
  /** Radiation at the player's position, per second and before shielding. */
  dose = 0;
  /** 0 to 1, how badly the Zone disturbs the suit's electronics. */
  interference = 0;
  events: GameEvent[] = [];

  /** Thumbs aim less finely: shots may miss by this much per metre and still hit. */
  aimHelp = 0;

  private fireDelay = 0;
  private boltDelay = 0;
  private stride = 0;
  private nextId = 1;
  private look = 0;
  private distances: Int16Array = new Int16Array(0);
  private distancesKey = '';

  constructor(readonly level: Level, private readonly random: () => number = Math.random) {
    this.terrain = new Terrain(level);
    const { start, artefact, night } = level.source;
    if (night) this.night = { phase: 'day', timer: night.first, count: 0 };
    [this.x, this.z] = start.at;
    this.yaw = start.yaw;
    this.y = this.terrain.floorAt(this.x, this.z);
    this.artefact = { x: artefact[0], z: artefact[1], taken: false };
    this.door = { x: level.door.x, z: level.door.z, open: 0, opening: false };
    this.exit = level.exit;
    for (const { kind, x, z } of level.entities) {
      if (kind === 'monster') this.spawn(x, z);
      else if (kind === 'leshy' || kind === 'hag') this.spawn(x, z, kind);
      else if (kind === 'anomaly') this.anomalies.push({ x, z, state: 'armed', timer: 0 });
      else if (kind === 'note') this.notes.push({ x, z, read: false });
      else if (kind === 'medkit' || kind === 'ammo' || kind === 'iodine' || kind === 'power') {
        this.pickups.push({ kind, x, z, y: this.terrain.floorAt(x, z), taken: false });
      }
    }
  }

  /** Remembers this moment, so that dying does not mean starting over. */
  private save(): void {
    const { x, z, yaw, magazine, reserve, time, kills, monsters, notes, pickups, artefact, reached, suit } = this;
    this.saved = structuredClone({
      x, z, yaw, magazine, time, kills, monsters, notes, pickups, artefact, reached,
      // A checkpoint in hopeless shape would be a trap.
      reserve: Math.max(30, reserve), health: Math.max(60, suit.health), power: Math.max(40, suit.power), rads: Math.min(50, suit.rads),
    });
    this.events.push({ type: 'checkpoint' });
  }

  /** Puts a fresh world in the state of an earlier checkpoint. */
  load(saved: Saved): void {
    const { health, power, rads, ...rest } = structuredClone(saved);
    Object.assign(this, rest);
    this.y = this.terrain.floorAt(this.x, this.z);
    Object.assign(this.suit, { health: Math.min(health, 100 - rads * 0.7), power, rads });
    this.nextId = Math.max(this.nextId, ...this.monsters.map((m) => m.id + 1));
    // A new day, unless the Minute has stopped the clock.
    const plan = this.level.source.night;
    if (plan) this.night = this.artefact.taken ? { phase: 'dark', timer: Infinity, count: 1 } : { phase: 'day', timer: plan.first, count: 1 };
    // Give the player a moment before anything is close enough to strike.
    this.monsters = this.monsters.filter((m) => m.state === 'dead' || this.distance(m) > 12);
    this.saved = saved;
  }

  private checkpoints(): void {
    const last = (this.level.source.way?.length ?? 1) + 1;
    const done = this.artefact.taken ? last : this.level.source.stage(this.x, this.z);
    // Nobody should wake up in the light of the reactor.
    if (this.dark && !this.shaded) return;
    if (done <= this.reached || this.anomalies.some((a) => this.distance(a) < 6)) return;
    this.reached = done;
    this.save();
  }

  /** Where the story wants the player to go next. */
  get goal(): { x: number; z: number } {
    if (!this.artefact.taken) {
      const stop = this.level.source.way?.[this.reached];
      return stop ? { x: stop[0], z: stop[1] } : this.artefact;
    }
    return this.door.opening ? this.exit : this.door;
  }

  /** What the use key would do right now. */
  get usable(): 'artefact' | 'door' | 'note' | null {
    const near = (p: { x: number; z: number }) => this.distance(p) < RULES.useRange;
    if (!this.artefact.taken && this.distance(this.artefact) < 2.2) return 'artefact';
    if (!this.door.opening && near(this.door)) return 'door';
    if (this.notes.some((n) => !n.read && near(n))) return 'note';
    return null;
  }

  /** Whether the player wears the Hush, which hides every warning. */
  get hushed(): boolean { return this.artefact.taken && !!this.level.source.hush; }

  /** Whether it is the night of the accident. */
  get dark(): boolean { return this.night?.phase === 'dark'; }

  /** Whether the open reactor shines on the player. */
  get burning(): boolean { return this.dark && !this.shaded; }

  distance(p: { x: number; z: number }): number { return Math.hypot(p.x - this.x, p.z - this.z); }

  doseAt(x: number, z: number): number {
    let dose = 0;
    for (const zone of this.level.source.radiation) {
      const d = Math.hypot(x - zone.at[0], z - zone.at[1]);
      dose += zone.rate * Math.max(0, 1 - d / zone.radius);
    }
    return dose;
  }

  spawn(x: number, z: number, kind: Monster['kind'] = 'likho'): Monster {
    const m: Monster = {
      id: this.nextId++, kind, x, z, y: this.terrain.floorAt(x, z), yaw: this.random() * 6.28,
      hp: kind === 'leshy' ? 150 : kind === 'hag' ? 72 : 100, state: 'idle', timer: 0, cooldown: 0, moving: false,
    };
    this.monsters.push(m);
    return m;
  }

  update(dt: number, c: Controls): void {
    this.events = [];
    if (this.status !== 'playing') return;
    this.time += dt;
    this.yaw = c.yaw;
    this.pitch = c.pitch;
    this.movePlayer(dt, c);
    this.updateNight(dt);
    if (c.use) this.use();
    this.updateWeapon(dt, c);
    this.updateBolts(dt);
    this.updateAnomalies(dt);
    this.updateMonsters(dt);
    this.collect();
    this.updateSuit(dt);
    this.checkpoints();

    if (this.door.opening && this.door.open < 1) {
      this.door.open = Math.min(1, this.door.open + dt / 2.2);
      if (this.door.open >= 0.8) this.terrain.doorShut = false;
    }
    if (this.suit.dead) {
      this.status = 'dead';
      this.events.push({ type: 'dead' });
    } else if (this.distance(this.exit) < 1.6) {
      this.status = 'won';
      this.events.push({ type: 'won' });
    }
  }

  private movePlayer(dt: number, c: Controls): void {
    const length = Math.max(1, Math.hypot(c.forward, c.strafe));
    const f = c.forward / length, s = c.strafe / length;
    this.sprinting = c.sprint && f > 0 && this.suit.powered;
    const speed = this.sprinting ? RULES.sprint : RULES.walk;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const dx = (-sin * f + cos * s) * speed * dt;
    const dz = (-cos * f - sin * s) * speed * dt;
    const from = { x: this.x, z: this.z };
    const to = this.terrain.move(this.x, this.z, dx, dz, RULES.radius, this.y);
    this.x = to.x;
    this.z = to.z;
    const moved = Math.hypot(to.x - from.x, to.z - from.z);
    this.speed = moved / dt;
    this.y += (this.terrain.floorAt(this.x, this.z) - this.y) * Math.min(1, dt * 12);
    if (this.sprinting && moved > 0) this.suit.drain(2.5 * dt);
    this.stride += moved;
    if (this.stride > 2.6) {
      this.stride = 0;
      this.events.push({ type: 'step' });
    }
  }

  private updateNight(dt: number): void {
    const { night } = this, plan = this.level.source.night;
    if (!night || !plan) return;
    night.timer -= dt;
    if (night.timer <= 0) {
      if (night.phase === 'day') { night.phase = 'siren'; night.timer = plan.siren; this.events.push({ type: 'siren' }); }
      else if (night.phase === 'siren') this.fallDark(plan.dark);
      else { night.phase = 'day'; night.timer = plan.day; this.events.push({ type: 'day' }); }
    }
    this.look -= dt;
    if (this.look > 0) return;
    this.look = 0.1;
    const { x, z } = this;
    this.shaded = !this.terrain.canSee(x, this.y + 1.2, z, plan.at[0], this.level.ground.at(...plan.at) + plan.y, plan.at[1]);
  }

  private fallDark(seconds: number): void {
    this.night = { phase: 'dark', timer: seconds, count: this.night!.count + 1 };
    this.look = 0;
    this.events.push({ type: 'night' });
  }

  private use(): void {
    const target = this.usable;
    if (target === 'artefact') {
      this.artefact.taken = true;
      this.events.push({ type: 'artefact' });
      for (const [x, z] of this.level.source.ambush) this.spawn(x, z).state = 'chase';
      for (const [x, z] of this.level.source.leshyAmbush ?? []) this.spawn(x, z, 'leshy').state = 'chase';
      for (const [x, z] of this.level.source.hagAmbush ?? []) this.spawn(x, z, 'hag').state = 'chase';
      // The Minute holds the night, which then no longer ends.
      if (this.night) this.fallDark(Infinity);
    } else if (target === 'door') {
      if (this.artefact.taken) {
        this.door.opening = true;
        this.events.push({ type: 'doorOpen' });
      } else this.events.push({ type: 'doorLocked' });
    } else if (target === 'note') {
      const index = this.notes.findIndex((n) => !n.read && this.distance(n) < RULES.useRange);
      this.notes[index].read = true;
      this.events.push({ type: 'note', index });
    }
  }

  private get aim(): Point {
    const cp = Math.cos(this.pitch);
    return { x: -Math.sin(this.yaw) * cp, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * cp };
  }

  private updateWeapon(dt: number, c: Controls): void {
    this.fireDelay -= dt;
    this.boltDelay -= dt;
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        this.reloading = 0;
        const n = Math.min(RULES.magazine - this.magazine, this.reserve);
        this.magazine += n;
        this.reserve -= n;
        this.events.push({ type: 'reloaded' });
      }
    }
    const wantsReload = c.reload || (c.fire && this.magazine === 0);
    if (wantsReload && !this.reloading && this.magazine < RULES.magazine && this.reserve > 0) {
      this.reloading = 1.5;
      this.events.push({ type: 'reload' });
    }
    if (c.fire && this.fireDelay <= 0 && !this.reloading) {
      this.fireDelay = 0.34;
      if (this.magazine > 0) this.shoot();
      else this.events.push({ type: 'dry' });
    }
    if (c.bolt && this.boltDelay <= 0) {
      this.boltDelay = 0.5;
      const d = this.aim;
      this.bolts.push({
        id: this.nextId++, x: this.x + d.x * 0.5, y: this.y + RULES.eye - 0.2, z: this.z + d.z * 0.5,
        vx: d.x * 13, vy: d.y * 13 + 2.5, vz: d.z * 13, life: 6,
      });
      this.events.push({ type: 'throw' });
    }
  }

  private shoot(): void {
    this.magazine--;
    const d = this.aim;
    const from = { x: this.x, y: this.y + RULES.eye, z: this.z };
    const wall = this.terrain.raycast(from.x, from.y, from.z, d.x, d.y, d.z, 120);
    let range = wall ? wall.t : 120;
    let victim: Monster | null = null;
    for (const m of this.monsters) {
      if (m.state === 'dead') continue;
      const t = rayCylinder(from, d, m, 0.55 + this.aimHelp * Math.min(40, this.distance(m)), heightOf(m, this.dark));
      if (t !== null && t < range) { range = t; victim = m; }
    }
    const to = { x: from.x + d.x * range, y: from.y + d.y * range, z: from.z + d.z * range };
    this.events.push({
      type: 'shot', from, to, hit: victim ? 'monster' : wall ? 'wall' : 'none',
      normal: wall && !victim ? { x: wall.nx, y: wall.ny, z: wall.nz } : { x: -d.x, y: -d.y, z: -d.z },
    });
    if (victim) {
      const head = to.y - victim.y > heightOf(victim, this.dark) - 0.55 && !(victim.kind === 'hag' && !this.dark);
      this.damageMonster(victim, RULES.slugDamage * (head ? 2 : 1), true);
    }
    for (const m of this.monsters) if (m.state === 'idle' && this.distance(m) < 24) this.wake(m);
  }

  private wake(m: Monster): void {
    m.state = 'chase';
    if (m.kind === 'hag') this.events.push({ type: 'wail', at: { x: m.x, y: m.y + 2, z: m.z } });
    // A leshy gives no sign that it has noticed anyone.
    if (m.kind === 'likho') this.events.push({ type: 'alert', at: { x: m.x, y: m.y + 2, z: m.z } });
  }

  private damageMonster(m: Monster, amount: number, stagger: boolean): void {
    if (m.state === 'dead') return;
    m.hp -= amount;
    const at = { x: m.x, y: m.y + 1.4, z: m.z };
    if (m.hp <= 0) {
      m.state = 'dead';
      m.timer = 0;
      m.moving = false;
      this.kills++;
      this.events.push({ type: 'monsterDead', at });
    } else {
      if (stagger && m.kind !== 'leshy') { m.state = 'stagger'; m.timer = 0.28; }
      this.events.push({ type: 'monsterHurt', at });
    }
  }

  private updateBolts(dt: number): void {
    for (const b of this.bolts) {
      b.life -= dt;
      const speed = Math.hypot(b.vx, b.vy, b.vz);
      if (speed < 0.3) continue;
      b.vy -= 16 * dt;
      const v = Math.hypot(b.vx, b.vy, b.vz);
      const hit = this.terrain.raycast(b.x, b.y, b.z, b.vx / v, b.vy / v, b.vz / v, v * dt);
      if (!hit) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; continue; }
      b.x = hit.x + hit.nx * 0.05; b.y = hit.y + hit.ny * 0.05; b.z = hit.z + hit.nz * 0.05;
      const into = b.vx * hit.nx + b.vy * hit.ny + b.vz * hit.nz;
      b.vx = (b.vx - 2 * into * hit.nx) * 0.4;
      b.vy = (b.vy - 2 * into * hit.ny) * 0.4;
      b.vz = (b.vz - 2 * into * hit.nz) * 0.4;
      if (hit.ny > 0 && b.vy < 1) b.vx = b.vy = b.vz = 0;
      if (v > 2) this.events.push({ type: 'clink', at: { x: b.x, y: b.y, z: b.z } });
    }
    remove(this.bolts, (b) => b.life <= 0);
  }

  private updateAnomalies(dt: number): void {
    const near = (a: Anomaly, p: { x: number; z: number }, r: number) => Math.hypot(a.x - p.x, a.z - p.z) < r;
    for (const a of this.anomalies) {
      a.timer -= dt;
      if (a.state === 'armed') {
        // A bolt lying on the ground no longer counts: only movement wakes it.
        const touched = near(a, this, RULES.anomalyTrigger)
          || this.bolts.some((b) => (b.vx || b.vy || b.vz) && b.y < this.terrain.floorAt(a.x, a.z) + 3 && near(a, b, RULES.anomalyTrigger))
          || this.monsters.some((m) => m.state !== 'dead' && near(a, m, RULES.anomalyTrigger));
        if (!touched) continue;
        a.state = 'firing';
        a.timer = RULES.anomalyFuse;
        this.events.push({ type: 'anomalyFire', at: { x: a.x, y: this.terrain.floorAt(a.x, a.z) + 1, z: a.z } });
      } else if (a.state === 'firing') {
        const pull = (p: { x: number; z: number; y: number }, r: number, strength: number) => {
          const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
          if (d > RULES.anomalyPull || d < 0.1) return;
          const step = Math.min(d, strength * dt);
          const to = this.terrain.move(p.x, p.z, (dx / d) * step, (dz / d) * step, r, p.y);
          p.x = to.x; p.z = to.z;
        };
        pull(this, RULES.radius, 3.4);
        for (const m of this.monsters) if (m.state !== 'dead') pull(m, 0.5, 5);
        for (const b of this.bolts) if (near(a, b, RULES.anomalyPull)) { b.vx = b.vz = 0; b.vy = 3; b.x = a.x; b.z = a.z; }
        if (a.timer > 0) continue;
        a.state = 'dormant';
        a.timer = RULES.anomalyRest;
        this.events.push({ type: 'anomalyCrush', at: { x: a.x, y: this.terrain.floorAt(a.x, a.z) + 1.2, z: a.z } });
        if (near(a, this, 2)) {
          this.suit.hurt(RULES.anomalyDamage);
          this.events.push({ type: 'hurt' });
        }
        for (const m of this.monsters) if (near(a, m, 2)) this.damageMonster(m, 200, false);
        remove(this.bolts, (b) => near(a, b, 2));
      } else if (a.timer <= 0) a.state = 'armed';
    }
  }

  private updateMonsters(dt: number): void {
    const key = `${this.terrain.cellAt(this.x, this.z)}/${this.terrain.doorShut}`;
    if (key !== this.distancesKey) {
      this.distancesKey = key;
      this.distances = this.terrain.distancesTo(this.x, this.z, this.anomalies, 130);
    }
    for (const m of this.monsters) {
      m.timer += m.state === 'dead' ? dt : -dt;
      if (m.state === 'dead') continue;
      m.moving = false;
      m.cooldown -= dt;
      const d = this.distance(m);
      if (m.kind === 'hag' && !this.dark) {
        if (m.state === 'attack') m.state = 'chase';
        continue;
      }
      const eye = m.y + 2;
      const sees = d < 32 && this.terrain.canSee(m.x, eye, m.z, this.x, this.y + 1.6, this.z);

      if (m.state === 'idle') {
        if (sees && d < 24) this.wake(m);
        continue;
      }
      if (m.state === 'stagger') {
        if (m.timer <= 0) m.state = 'chase';
        continue;
      }
      if (m.kind === 'leshy' && this.watches(m)) {
        if (m.state === 'attack') { m.state = 'chase'; m.cooldown = 0.5; }
        continue;
      }
      const toPlayer = Math.atan2(-(this.x - m.x), -(this.z - m.z));
      if (m.state === 'attack') {
        m.yaw = turn(m.yaw, toPlayer, 6 * dt);
        if (m.timer <= 0) {
          m.state = 'chase';
          m.cooldown = 0.8;
          if (d < 2.7 && sees) {
            this.suit.hurt(18);
            this.events.push({ type: 'hurt' });
            this.events.push({ type: 'strike', at: { x: m.x, y: eye, z: m.z } });
          }
        }
        continue;
      }
      if (d < 2.1 && sees) {
        m.yaw = turn(m.yaw, toPlayer, 6 * dt);
        if (m.cooldown <= 0) {
          m.state = 'attack';
          m.timer = 0.45;
          this.events.push({ type: 'lunge' });
        }
        continue;
      }
      // In plain sight they come straight at you, even through an anomaly.
      const target = sees ? this : this.terrain.nextStep(m.x, m.z, this.distances);
      if (!target) continue;
      let dx = target.x - m.x, dz = target.z - m.z;
      const length = Math.hypot(dx, dz) || 1;
      dx /= length; dz /= length;
      for (const other of this.monsters) {
        if (other === m || other.state === 'dead') continue;
        const ox = m.x - other.x, oz = m.z - other.z, od = Math.hypot(ox, oz);
        if (od < 1.5 && od > 0.01) { dx += (ox / od) * 0.7; dz += (oz / od) * 0.7; }
      }
      const step = (m.kind === 'leshy' ? RULES.leshySpeed : m.kind === 'hag' ? RULES.hagSpeed : RULES.monsterSpeed) * dt;
      const to = this.terrain.move(m.x, m.z, dx * step, dz * step, 0.5, m.y);
      m.x = to.x; m.z = to.z;
      m.y += (this.terrain.floorAt(m.x, m.z) - m.y) * Math.min(1, dt * 12);
      m.yaw = turn(m.yaw, Math.atan2(-dx, -dz), 7 * dt);
      m.moving = true;
      if (m.kind === 'leshy') {
        if (this.random() < dt * 1.6) this.events.push({ type: 'creak', at: { x: m.x, y: eye, z: m.z } });
      } else if (m.kind === 'hag') {
        if (this.random() < dt * 0.3) this.events.push({ type: 'wail', at: { x: m.x, y: eye, z: m.z } });
      } else if (this.random() < dt * 0.22) this.events.push({ type: 'growl', at: { x: m.x, y: eye, z: m.z } });
    }
  }

  /** Whether a creature is in the player's view, with nothing in between. */
  private watches(m: Monster): boolean {
    const d = this.distance(m);
    if (d > 60) return false;
    const off = Math.atan2(-(m.x - this.x), -(m.z - this.z)) - this.yaw;
    // Anything this close fills the view, wherever its middle is.
    if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > RULES.watch + 0.5 / Math.max(1, d)) return false;
    return [1, 2.8].some((h) => this.terrain.canSee(this.x, this.y + RULES.eye, this.z, m.x, m.y + h, m.z));
  }

  private collect(): void {
    for (const p of this.pickups) {
      if (p.taken || this.distance(p) > 1.5) continue;
      // Leave things on the ground while they would be wasted.
      if (p.kind === 'medkit' && this.suit.health >= this.suit.maxHealth - 1) continue;
      if (p.kind === 'iodine' && this.suit.rads < 5) continue;
      if (p.kind === 'power' && this.suit.power > 95) continue;
      p.taken = true;
      if (p.kind === 'medkit') this.suit.heal(50);
      if (p.kind === 'iodine') this.suit.decontaminate(45);
      if (p.kind === 'power') this.suit.charge(60);
      if (p.kind === 'ammo') this.reserve += 24;
      this.events.push({ type: 'pickup', kind: p.kind });
    }
  }

  private updateSuit(dt: number): void {
    this.dose = this.doseAt(this.x, this.z);
    // The artefact feeds the suit, and slowly poisons whoever wears it.
    const { carried, hush, night } = this.level.source;
    if (night && this.burning) this.dose += this.artefact.taken ? night.held : night.rate;
    if (carried) {
      this.suit.charge(carried.power * dt);
      this.dose += carried.dose;
    }
    if (this.artefact.taken) {
      if (hush) this.dose *= 0.5;
      else if (!night) {
        this.suit.charge(2.5 * dt);
        this.dose += 0.5;
      }
    }
    this.suit.irradiate(this.dose, dt);

    let noise = this.hushed ? 0 : Math.min(0.75, this.dose / 8);
    if (!this.hushed) for (const m of this.monsters) {
      if (m.state === 'dead' || m.kind === 'leshy' || (m.kind === 'hag' && !this.dark)) continue;
      noise = Math.max(noise, 0.7 * (1 - this.distance(m) / 13));
    }
    if (!this.hushed) for (const a of this.anomalies) {
      noise = Math.max(noise, (a.state === 'firing' ? 0.9 : 0.35) * (1 - this.distance(a) / 7));
    }
    this.interference += (noise - this.interference) * Math.min(1, dt * 4);
  }
}

const heightOf = (m: Monster, dark: boolean) =>
  (m.kind === 'leshy' ? RULES.leshyHeight : m.kind === 'hag' ? (dark ? RULES.hagHeight : RULES.ashHeight) : RULES.monsterHeight);

function remove<T>(list: T[], when: (item: T) => boolean): void {
  for (let i = list.length - 1; i >= 0; i--) if (when(list[i])) list.splice(i, 1);
}

function turn(from: number, to: number, max: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-max, Math.min(max, d));
}

/** Distance along the ray to an upright cylinder standing at `m`. */
function rayCylinder(o: Point, d: Point, m: Point, r: number, h: number): number | null {
  const ox = o.x - m.x, oz = o.z - m.z;
  const a = d.x * d.x + d.z * d.z;
  if (a < 1e-6) return null;
  const b = ox * d.x + oz * d.z;
  const c = ox * ox + oz * oz - r * r;
  const disc = b * b - a * c;
  if (disc < 0) return null;
  const t = Math.max(0, (-b - Math.sqrt(disc)) / a);
  if ((-b + Math.sqrt(disc)) / a < 0) return null;
  const y = o.y + d.y * t - m.y;
  return y >= 0 && y <= h ? t : null;
}
