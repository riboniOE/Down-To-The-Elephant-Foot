import type { Level } from '../level/city';
import type { Link } from '../level/rooms';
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
  | { type: 'clink' | 'anomalyFire' | 'anomalyCrush' | 'alert' | 'growl' | 'strike' | 'monsterHurt' | 'monsterDead' | 'howl' | 'bark' | 'yelp' | 'creak' | 'wail'; at: Point }
  | { type: 'pickup'; kind: PickupKind }
  | { type: 'note'; index: number }
  | { type: 'checkpoint' | 'artefact' | 'doorLocked' | 'doorOpen' | 'dead' | 'won' }
  | { type: 'siren' | 'night' | 'day' }
  | { type: 'climb' | 'fall' | 'landed' | 'button' | 'lost' }
  /** A listening post has been switched on. */
  | { type: 'beacon'; index: number }
  | { type: 'splash' | 'gurgle'; at: Point }
  /** One of the night shift speaks, for the first time or because the player asked. */
  | { type: 'talk'; index: number; asked: boolean };

export type PickupKind = 'medkit' | 'ammo' | 'iodine' | 'power';

export interface Monster {
  id: number;
  /**
   * A likho hunts in the open. A leshy looks like a dead tree and only moves while nobody watches it.
   * A hag is a heap of ash by day, and gets up in the returning night.
   * A khort is a wild dog. It hunts in a pack, circles, and leaps.
   * A vodyanoy lies blind under the water and swims to whatever is loud.
   */
  kind: 'likho' | 'leshy' | 'hag' | 'vodyanoy' | 'khort';
  /** What a vodyanoy has heard: the way to it, and where it was. */
  heard?: { x: number; z: number; dist: Int16Array };
  x: number; z: number; y: number;
  yaw: number;
  hp: number;
  state: 'idle' | 'chase' | 'attack' | 'stagger' | 'dead';
  timer: number;
  cooldown: number;
  moving: boolean;
}

export interface Anomaly { x: number; z: number; y: number; state: 'armed' | 'firing' | 'dormant'; timer: number }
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
  khortSpeed: 7.4,
  /** How near a khort has to be to leap, how fast it flies, and how far away it circles between bites. */
  khortLeap: 4.4,
  khortFlight: 10.5,
  khortRing: 5.5,
  /** How far a howl calls the pack. */
  khortCall: 26,
  vodyanoyHeight: 2.1,
  vodyanoySpeed: 6.2,
  /** Height of a vodyanoy that lies in wait: only its eyes are above the water. */
  sunkHeight: 0.75,
  /** How far each noise carries to it, in metres. */
  loud: { walk: 2.6, sprint: 15, shot: 26, bolt: 15, crush: 22 },
  climbSpeed: 6.4,
  gravity: 15,
  /** Anything deeper than this is a fall and not a step. */
  step: 0.8,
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
  /** How near the night shift notices the player, and how near it can be asked. */
  hail: 5,
  ask: 2.8,
  /** Seconds without getting nearer to the goal, after which lights show the way. */
  lost: 15,
};

/** What a checkpoint remembers. */
type Saved = Pick<World, 'x' | 'z' | 'y' | 'beacons' | 'yaw' | 'magazine' | 'reserve' | 'time' | 'kills' | 'monsters' | 'notes' | 'pickups' | 'artefact' | 'reached' | 'ghosts'>
  & { health: number; power: number; rads: number };

/** The whole game without any drawing, so that tests can play it. */
export class World {
  readonly terrain: Terrain;
  readonly suit = new Suit();
  monsters: Monster[] = [];
  readonly anomalies: Anomaly[] = [];
  readonly bolts: Bolt[] = [];
  pickups: Pickup[] = [];
  notes: { x: number; z: number; y: number; read: boolean }[] = [];
  /** Listening posts that have to be switched on, in any order. */
  beacons: { x: number; z: number; y: number; on: boolean }[] = [];
  /** The night shift: who has spoken to the player already, and when each spoke last. */
  ghosts: { x: number; z: number; met: boolean; spoke: number }[] = [];
  readonly door: { x: number; z: number; open: number; opening: boolean };
  artefact: { x: number; z: number; taken: boolean };
  readonly exit: { x: number; z: number };
  /** On the way to another floor, by ladder or through a hole: seconds so far, and where the player let go. */
  ride: { link: Link; time: number; from: Point } | null = null;
  /** What the player did with the stones, once the story is over. */
  ending: 'give' | 'keep' | null = null;
  /** The night of the accident: what part of its round it is in, and for how many more seconds. */
  night: { phase: 'day' | 'siren' | 'dark'; timer: number; count: number } | null = null;
  /** Something solid stands between the player and the open reactor. */
  shaded = true;

  x = 0; z = 0; y = 0;
  yaw = 0; pitch = 0;
  speed = 0;
  /** How fast the player falls. */
  private drop = 0;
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
  private route: Int16Array = new Int16Array(0);
  private routeKey = '';
  /** The nearest the player has come to this goal, in squares, and for how many seconds that has not improved. */
  private closest = Infinity;
  lost = 0;

  constructor(readonly level: Level, private readonly random: () => number = Math.random) {
    this.terrain = new Terrain(level);
    const { start, artefact, night } = level.source;
    if (night) this.night = night.stays ? { phase: 'dark', timer: Infinity, count: 0 } : { phase: 'day', timer: night.first, count: 0 };
    [this.x, this.z] = start.at;
    this.yaw = start.yaw;
    this.y = this.terrain.floorAt(this.x, this.z);
    this.artefact = { x: artefact[0], z: artefact[1], taken: false };
    this.door = { x: level.door.x, z: level.door.z, open: 0, opening: false };
    this.exit = level.exit;
    this.ghosts = (level.inside?.plan.ghosts ?? []).map(({ at: [x, z] }) => ({ x, z, met: false, spoke: -99 }));
    this.beacons = level.beacons.map(({ x, z, y }) => ({ x, z, y, on: false }));
    for (const { kind, x, z, y: at } of level.entities) {
      const y = at ?? this.terrain.floorAt(x, z);
      if (kind === 'monster') this.spawn(x, z, 'likho', y);
      else if (kind === 'leshy' || kind === 'hag' || kind === 'vodyanoy' || kind === 'khort') this.spawn(x, z, kind, y);
      else if (kind === 'anomaly') this.anomalies.push({ x, z, y, state: 'armed', timer: 0 });
      else if (kind === 'note') this.notes.push({ x, z, y, read: false });
      else if (kind === 'medkit' || kind === 'ammo' || kind === 'iodine' || kind === 'power') {
        this.pickups.push({ kind, x, z, y, taken: false });
      }
    }
  }

  /** Remembers this moment, so that dying does not mean starting over. */
  private save(): void {
    const { x, z, y, beacons, yaw, magazine, reserve, time, kills, monsters, notes, pickups, artefact, reached, ghosts, suit } = this;
    this.saved = structuredClone({
      x, z, y, beacons, yaw, magazine, time, kills, monsters, notes, pickups, artefact, reached, ghosts,
      // A checkpoint in hopeless shape would be a trap.
      reserve: Math.max(30, reserve), health: Math.max(60, suit.health), power: Math.max(40, suit.power), rads: Math.min(50, suit.rads),
    });
    this.events.push({ type: 'checkpoint' });
  }

  /** Puts a fresh world in the state of an earlier checkpoint. */
  load(saved: Saved): void {
    const { health, power, rads, ...rest } = structuredClone(saved);
    Object.assign(this, rest);
    this.y = this.terrain.floorAt(this.x, this.z, this.y);
    Object.assign(this.suit, { health: Math.min(health, 100 - rads * 0.7), power, rads });
    this.nextId = Math.max(this.nextId, ...this.monsters.map((m) => m.id + 1));
    // A new day, unless the Minute has stopped the clock.
    const plan = this.level.source.night;
    if (plan?.stays) this.night = this.restless();
    else if (plan) this.night = this.artefact.taken ? { phase: 'dark', timer: Infinity, count: 1 } : { phase: 'day', timer: plan.first, count: 1 };
    // The button opens the door for good.
    if (this.level.inside && this.artefact.taken) {
      this.door.opening = true;
      this.door.open = 1;
      this.terrain.doorShut = false;
    }
    for (const m of this.monsters) delete m.heard;
    // Give the player a moment before anything is close enough to strike.
    this.monsters = this.monsters.filter((m) => m.state === 'dead' || this.distance(m) > 12);
    this.saved = saved;
  }

  /** Number of the checkpoint that comes with the artefact. */
  private get last(): number { return this.beacons.length ? this.beacons.length + 1 : (this.level.source.way?.length ?? 1) + 1; }

  /** How many listening posts are switched on. */
  get tuned(): number { return this.beacons.filter((b) => b.on).length; }
  /** Until all of them are, the artefact stays folded out of sight. */
  get hidden(): boolean { return this.tuned < this.beacons.length; }

  /** The time of day after a checkpoint in a chapter that began at night. */
  private restless(): World['night'] {
    if (!this.artefact.taken) return { phase: 'dark', timer: Infinity, count: 0 };
    // Under the reactor no minute comes back any more.
    return { phase: 'day', timer: this.reached > this.last + 1 ? Infinity : this.level.source.night!.first, count: 1 };
  }

  private checkpoints(): void {
    const { last } = this, here = this.beacons.length ? this.tuned : this.level.source.stage(this.x, this.z);
    const done = this.artefact.taken ? Math.max(last, here) : here;
    // Nobody should wake up in the light of the reactor.
    if (this.dark && !this.shaded) return;
    if (done <= this.reached || this.anomalies.some((a) => this.distance(a) < 6)) return;
    this.reached = done;
    this.save();
  }

  /** Where the story wants the player to go next. */
  get goal(): { x: number; z: number; y?: number } {
    if (!this.artefact.taken) {
      const post = this.beacons.find((b) => !b.on);
      if (post) return post;
      const stop = this.level.source.way?.[this.reached];
      return stop ? { x: stop[0], z: stop[1] } : this.artefact;
    }
    if (!this.door.opening) return this.door;
    const stop = this.level.inside?.plan.deeper[Math.max(0, this.reached - this.last)];
    return stop ? { x: stop[0], z: stop[1] } : this.exit;
  }

  /**
   * Where the compass points. Indoors the goal is often behind three walls, so this is the farthest
   * point on the way there that can be walked to in a straight line.
   */
  get guide(): { x: number; z: number } {
    const { goal } = this;
    if (!this.level.inside && !this.level.houses?.length) return goal;
    const key = `${goal.x},${goal.z},${this.terrain.doorShut}`;
    if (key !== this.routeKey) { this.routeKey = key; this.route = this.terrain.distancesTo(goal.x, goal.z, [], 30000, goal.y); this.closest = Infinity; this.guided.until = 0; }
    // Outdoors the way is long, so it is not worked out again for every picture.
    if (this.guided.until > this.time && this.guided.until < this.time + 1) return this.guided.at;
    const at = this.level.inside ? this.follow(goal) : (this.terrain.nextStep(this.x, this.z, this.route, this.y) && this.follow(goal)) || goal;
    if (!this.level.inside) this.guided = { at, until: this.time + 0.25 };
    return at;
  }
  private guided: { at: { x: number; z: number }; until: number } = { at: { x: 0, z: 0 }, until: 0 };

  private follow(goal: { x: number; z: number }): { x: number; z: number } {
    let at: { x: number; z: number; y?: number } = this, seen: { x: number; z: number; y?: number } | null = null;
    for (let i = 0; i < 14; i++) {
      const next = this.terrain.nextStep(at.x, at.z, this.route, at.y);
      if (!next || (seen && !this.terrain.clear(this.x, this.z, next.x, next.z, this.y))) break;
      at = seen = next;
      if (Math.hypot(goal.x - at.x, goal.z - at.z) < 2) return goal;
    }
    return seen ?? this.terrain.nextStep(this.x, this.z, this.route, this.y) ?? goal;
  }

  /** The next 40 metres or so of the way to the goal, starting at the player. */
  way(): [number, number, number?][] {
    const path: [number, number, number?][] = [[this.x, this.z, this.y]], { goal, guide } = this;
    if (!guide) return path;
    for (let i = 0, long = 0; i < 40 && long < 40; i++) {
      const [x, z, y] = path[path.length - 1], next = this.terrain.nextStep(x, z, this.route, y);
      if (!next || (next.x === x && next.z === z)) break;
      long += Math.hypot(next.x - x, next.z - z);
      path.push([next.x, next.z, next.y]);
      if (Math.hypot(goal.x - next.x, goal.z - next.z) < 1.5 && Math.abs((goal.y ?? next.y ?? 0) - (next.y ?? 0)) < 2) { path.push([goal.x, goal.z, goal.y ?? next.y]); break; }
    }
    return path;
  }

  /** Whether one of the night shift walks ahead. It steps aside in a fight. */
  get led(): boolean {
    return this.status === 'playing' && !this.ride && !this.fighting;
  }

  private get fighting(): boolean {
    return this.monsters.some((m) => (m.state === 'chase' || m.state === 'attack') && (m.kind !== 'hag' || this.dark) && this.distance(m) < 14);
  }

  /** Notices a player who does not get any nearer to the goal. */
  private wander(dt: number): void {
    if ((!this.level.inside && !this.level.houses?.length) || !this.guide) return;
    const here = this.route[this.terrain.cellAt(this.x, this.z, this.y)] ?? -1;
    if (here >= 0 && here < this.closest - 1) { this.closest = here; this.lost = 0; return; }
    const before = this.lost;
    this.lost += dt;
    if (before < RULES.lost && this.lost >= RULES.lost) this.events.push({ type: 'lost' });
  }

  /** What the use key would do right now. */
  get usable(): 'artefact' | 'door' | 'note' | 'climb' | 'give' | 'keep' | 'talk' | 'beacon' | null {
    if (this.ride) return null;
    const near = (p: { x: number; z: number; y?: number }) => this.distance(p) < RULES.useRange && this.sameFloor(p);
    if (!this.artefact.taken && !this.hidden && this.distance(this.artefact) < 2.2) return 'artefact';
    if (this.beacons.some((b) => !b.on && near(b))) return 'beacon';
    if (!this.door.opening && near(this.door)) return 'door';
    const plan = this.level.inside?.plan;
    if (plan) {
      const at = ([x, z]: [number, number], r: number) => this.distance({ x, z }) < r;
      if (plan.links.some((l) => l.kind === 'climb' && at(l.at, l.r))) return 'climb';
      if (at(plan.finale.give, 1.9)) return 'give';
      if (at(plan.finale.keep, 2.8)) return 'keep';
    }
    if (this.notes.some((n) => !n.read && near(n))) return 'note';
    if (this.asked >= 0) return 'talk';
    return null;
  }

  /** The one of the night shift that stands near enough to be asked, or -1. */
  private get asked(): number { return this.nearest(RULES.ask); }

  private nearest(reach: number, when: (g: World['ghosts'][number]) => boolean = () => true): number {
    let best = -1, near = reach;
    this.ghosts.forEach((g, i) => { const d = this.distance(g); if (d < near && when(g)) { near = d; best = i; } });
    return best;
  }

  /** The night shift speaks first, one at a time, and not in the middle of a fight. */
  private hail(): void {
    if (!this.ghosts.length || this.ghosts.some((g) => this.time - g.spoke < 9)) return;
    const index = this.nearest(RULES.hail, (g) => !g.met && this.terrain.canSee(this.x, this.y + 1.6, this.z, g.x, this.terrain.floorAt(g.x, g.z) + 1.6, g.z));
    if (index < 0 || this.fighting) return;
    this.speak(index, false);
  }

  private speak(index: number, asked: boolean): void {
    const g = this.ghosts[index];
    g.met = true;
    g.spoke = this.time;
    this.events.push({ type: 'talk', index, asked });
  }

  /** Whether the player wears the Hush, which hides every warning. */
  get hushed(): boolean { return this.artefact.taken && !!this.level.source.hush; }

  /** Whether it is the night of the accident. */
  get dark(): boolean { return this.night?.phase === 'dark'; }

  /** Height above the floor of the turbine hall, as the signs in the plant count it. */
  get mark(): number { return this.y; }

  /** Whether the open reactor shines on the player. */
  get burning(): boolean { return this.dark && !this.shaded; }

  /** Not on the floor above or below. */
  private sameFloor(p: { y?: number }): boolean { return p.y === undefined || Math.abs(p.y - this.y) < 2; }

  distance(p: { x: number; z: number }): number { return Math.hypot(p.x - this.x, p.z - this.z); }

  doseAt(x: number, z: number, y = this.y): number {
    let dose = 0;
    for (const zone of this.level.radiation) {
      if (zone.y !== undefined && Math.abs(zone.y - y) > 2) continue;
      const d = Math.hypot(x - zone.at[0], z - zone.at[1]);
      dose += zone.rate * Math.max(0, 1 - d / zone.radius);
    }
    return dose;
  }

  spawn(x: number, z: number, kind: Monster['kind'] = 'likho', y = this.terrain.floorAt(x, z)): Monster {
    const m: Monster = {
      id: this.nextId++, kind, x, z, y, yaw: this.random() * 6.28,
      hp: kind === 'leshy' ? 150 : kind === 'hag' ? 72 : kind === 'vodyanoy' ? 105 : kind === 'khort' ? 60 : 100, state: 'idle', timer: 0, cooldown: 0, moving: false,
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
    if (this.ride) { this.travel(dt); this.updateSuit(dt); return; }
    this.movePlayer(dt, c);
    this.fallIn();
    if (this.ride) return;
    this.updateNight(dt);
    if (c.use) this.use();
    this.updateWeapon(dt, c);
    this.updateBolts(dt);
    this.updateAnomalies(dt);
    this.updateMonsters(dt);
    this.collect();
    this.hail();
    this.wander(dt);
    this.updateSuit(dt);
    this.checkpoints();

    if (this.door.opening && this.door.open < 1) {
      this.door.open = Math.min(1, this.door.open + dt / 2.2);
      if (this.door.open >= 0.8) this.terrain.doorShut = false;
    }
    if (this.suit.dead) {
      this.status = 'dead';
      this.events.push({ type: 'dead' });
    } else if (this.ending || (!this.level.inside && this.distance(this.exit) < 1.6)) {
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
    this.stand(dt);
    if (this.sprinting && moved > 0) this.suit.drain(2.5 * dt);
    this.stride += moved;
    if (this.stride > 2.6) {
      this.stride = 0;
      this.events.push({ type: 'step' });
      this.noise(this, this.sprinting ? RULES.loud.sprint : RULES.loud.walk);
    }
  }

  /** Follows the floor up and down, and falls where it ends. */
  private stand(dt: number): void {
    const floor = this.terrain.floorAt(this.x, this.z, this.y);
    if (this.drop === 0 && floor > this.y - RULES.step) { this.y += (floor - this.y) * Math.min(1, dt * 12); return; }
    this.drop += RULES.gravity * dt;
    this.y -= this.drop * dt;
    if (this.y > floor) return;
    this.y = floor;
    const hard = this.drop;
    this.drop = 0;
    if (hard > 4) this.events.push({ type: 'landed' });
    // The suit takes a fall of one storey. More than that hurts.
    if (hard > 10.5) { this.suit.hurt((hard - 10.5) * 9); this.events.push({ type: 'hurt' }); }
  }

  /** Steps over the edge of a hole. */
  private fallIn(): void {
    const link = this.level.inside?.plan.links.find((l) => l.kind === 'drop' && this.distance({ x: l.at[0], z: l.at[1] }) < l.r - 0.15);
    if (link) this.leave(link);
  }

  private leave(link: Link): void {
    this.ride = { link, time: 0, from: { x: this.x, y: this.y, z: this.z } };
    this.speed = 0;
    this.sprinting = false;
    this.events.push({ type: link.kind === 'climb' ? 'climb' : 'fall' });
  }

  /** Climbs or falls to another floor. */
  private travel(dt: number): void {
    const { link, from } = this.ride!, { kind, at, to, down } = link, high = Math.abs(down - from.y);
    const all = kind === 'climb' ? high / RULES.climbSpeed : Math.sqrt((2 * high) / RULES.gravity);
    const before = this.ride!.time, time = Math.min(all, before + dt), k = time / all;
    this.ride!.time = time;
    this.y = kind === 'climb' ? from.y + (down - from.y) * k : from.y - 0.5 * RULES.gravity * time * time;
    // Both floors have the same shaft, so nobody sees the change from one to the other.
    const [gx, gz] = kind === 'climb' ? [at[0] + 0.4, at[1]] : [at[0], at[1]], there = kind === 'climb' ? k >= 1 : k > 0.55;
    const near = Math.min(1, time * 3);
    if (kind === 'climb') {
      this.x = there ? to[0] : from.x + (gx - from.x) * near;
      this.z = there ? to[1] : from.z + (gz - from.z) * near;
      if (Math.floor(time * 2.4) !== Math.floor(before * 2.4)) this.events.push({ type: 'climb' });
    } else {
      // Drifts towards a place where nothing lies in the way. `to` is above or below `at` in the real building.
      const plan = this.level.inside!.plan, floor = (p: [number, number]) => plan.storeys[this.level.inside!.roomAt(...p)!.storey].shift;
      const [ax, az] = floor(at), [bx, bz] = floor(to), sx = bx - ax, sz = bz - az;
      this.x = from.x + (to[0] - sx - from.x) * k + (there ? sx : 0);
      this.z = from.z + (to[1] - sz - from.z) * k + (there ? sz : 0);
    }
    if (k < 1) return;
    this.y = down;
    this.ride = null;
    if (kind === 'drop') this.events.push({ type: 'landed' });
    if (this.night && this.level.inside!.plan.links.indexOf(link) > 0) this.night = { phase: 'day', timer: Infinity, count: this.night.count };
    this.checkpoints();
  }

  /** Tells the blind ones where something was loud. */
  private noise(p: { x: number; z: number }, reach: number): void {
    let dist: Int16Array | null = null;
    for (const m of this.monsters) {
      if (m.kind !== 'vodyanoy' || m.state === 'dead' || m.state === 'attack') continue;
      // Once it is awake it listens harder. Only standing still helps then.
      if (Math.hypot(m.x - p.x, m.z - p.z) > reach * (m.state === 'idle' ? 1 : 2.2)) continue;
      dist ??= this.terrain.distancesTo(p.x, p.z, [], 60, this.y);
      if (m.state === 'idle') this.events.push({ type: 'gurgle', at: { x: m.x, y: m.y, z: m.z } });
      m.heard = { x: p.x, z: p.z, dist };
      if (m.state === 'idle') m.state = 'chase';
      m.timer = 7;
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
      this.events.push({ type: this.level.source.button ? 'button' : 'artefact' });
      if (this.level.source.button) { this.door.opening = true; this.events.push({ type: 'doorOpen' }); }
      for (const [x, z] of this.level.source.ambush) this.spawn(x, z).state = 'chase';
      for (const [x, z] of this.level.source.khortAmbush ?? []) this.spawn(x, z, 'khort').state = 'chase';
      for (const [x, z] of this.level.source.leshyAmbush ?? []) this.spawn(x, z, 'leshy').state = 'chase';
      for (const [x, z] of this.level.source.hagAmbush ?? []) this.spawn(x, z, 'hag').state = 'chase';
      // The Minute holds the night, which then no longer ends.
      const plan = this.level.source.night;
      if (plan) this.fallDark(plan.stays ? plan.dark : Infinity);
    } else if (target === 'climb') {
      this.leave(this.level.inside!.plan.links.find((l) => l.kind === 'climb')!);
    } else if (target === 'give' || target === 'keep') {
      this.ending = target;
    } else if (target === 'door') {
      if (this.artefact.taken) {
        this.door.opening = true;
        this.events.push({ type: 'doorOpen' });
      } else this.events.push({ type: 'doorLocked' });
    } else if (target === 'talk') {
      const index = this.asked, g = this.ghosts[index];
      // Pressing twice does not make them say it twice.
      if (!g.met || this.time - g.spoke > 2) this.speak(index, true);
    } else if (target === 'beacon') {
      const index = this.beacons.findIndex((b) => !b.on && this.distance(b) < RULES.useRange && this.sameFloor(b));
      this.beacons[index].on = true;
      this.events.push({ type: 'beacon', index });
    } else if (target === 'note') {
      const index = this.notes.findIndex((n) => !n.read && this.distance(n) < RULES.useRange && this.sameFloor(n));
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
    let victim: Monster | null = null, head = false;
    for (const m of this.monsters) {
      if (m.state === 'dead') continue;
      const help = this.aimHelp * Math.min(40, this.distance(m));
      if (m.kind === 'khort') {
        const hit = rayKhort(from, d, m, help);
        if (hit && hit.t < range) { range = hit.t; victim = m; head = hit.head; }
        continue;
      }
      const t = rayCylinder(from, d, m, (m.kind === 'vodyanoy' ? 0.7 : 0.55) + help, heightOf(m, this.dark));
      if (t !== null && t < range) { range = t; victim = m; }
    }
    const to = { x: from.x + d.x * range, y: from.y + d.y * range, z: from.z + d.z * range };
    this.events.push({
      type: 'shot', from, to, hit: victim ? 'monster' : wall ? 'wall' : 'none',
      normal: wall && !victim ? { x: wall.nx, y: wall.ny, z: wall.nz } : { x: -d.x, y: -d.y, z: -d.z },
    });
    if (victim) {
      if (victim.kind !== 'khort') head = to.y - victim.y > heightOf(victim, this.dark) - 0.55 && !(victim.kind === 'hag' && !this.dark);
      this.damageMonster(victim, RULES.slugDamage * (head ? 2 : 1), true);
    }
    this.noise(this, RULES.loud.shot);
    for (const m of this.monsters) if (m.kind !== 'vodyanoy' && m.state === 'idle' && this.near(m)) this.wake(m);
  }

  /** Close enough to hear a shot, and not behind the walls of another floor. */
  private near(m: Monster): boolean { return this.distance(m) < (this.level.inside ? 15 : 24) && Math.abs(m.y - this.y) < (this.level.inside ? 6 : 2.5); }

  private wake(m: Monster): void {
    m.state = 'chase';
    if (m.kind === 'khort') {
      // One howls, and the whole pack comes.
      this.events.push({ type: 'howl', at: { x: m.x, y: m.y + 1, z: m.z } });
      for (const o of this.monsters) {
        if (o.kind !== 'khort' || o.state !== 'idle' || Math.hypot(o.x - m.x, o.z - m.z) > RULES.khortCall || Math.abs(o.y - m.y) > 6) continue;
        o.state = 'chase';
        o.cooldown = 0.4 + this.random() * 1.4;
      }
    }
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
      this.events.push({ type: m.kind === 'khort' ? 'yelp' : 'monsterHurt', at });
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
      if (v > 2) { this.events.push({ type: 'clink', at: { x: b.x, y: b.y, z: b.z } }); this.noise(b, RULES.loud.bolt); }
    }
    remove(this.bolts, (b) => b.life <= 0);
  }

  private updateAnomalies(dt: number): void {
    const near = (a: Anomaly, p: { x: number; z: number; y: number }, r: number) => Math.hypot(a.x - p.x, a.z - p.z) < r && Math.abs(a.y - p.y) < 3;
    for (const a of this.anomalies) {
      a.timer -= dt;
      if (a.state === 'armed') {
        // A bolt lying on the ground no longer counts: only movement wakes it.
        const touched = near(a, this, RULES.anomalyTrigger)
          || this.bolts.some((b) => (b.vx || b.vy || b.vz) && near(a, b, RULES.anomalyTrigger))
          || this.monsters.some((m) => m.state !== 'dead' && near(a, m, RULES.anomalyTrigger));
        if (!touched) continue;
        a.state = 'firing';
        a.timer = RULES.anomalyFuse;
        this.events.push({ type: 'anomalyFire', at: { x: a.x, y: a.y + 1, z: a.z } });
      } else if (a.state === 'firing') {
        const pull = (p: { x: number; z: number; y: number }, r: number, strength: number) => {
          const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
          if (d > RULES.anomalyPull || d < 0.1 || Math.abs(a.y - p.y) > 3) return;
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
        this.events.push({ type: 'anomalyCrush', at: { x: a.x, y: a.y + 1.2, z: a.z } });
        this.noise(a, RULES.loud.crush);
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
    const key = `${this.terrain.cellAt(this.x, this.z, this.y)}/${this.terrain.doorShut}`;
    if (key !== this.distancesKey) {
      this.distancesKey = key;
      this.distances = this.terrain.distancesTo(this.x, this.z, this.anomalies, this.level.houses?.length ? 90 : 130, this.y);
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
      if (m.kind === 'vodyanoy') { this.swim(m, d, dt); continue; }
      const eye = m.y + (m.kind === 'khort' ? 1.1 : 2);
      const sees = d < 32 && this.terrain.canSee(m.x, eye, m.z, this.x, this.y + 1.6, this.z);

      if (m.state === 'idle') {
        if (sees && d < 24) this.wake(m);
        continue;
      }
      if (m.state === 'stagger') {
        if (m.timer <= 0) m.state = 'chase';
        continue;
      }
      if (m.kind === 'khort' && this.prowl(m, d, sees, dt)) continue;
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
      const target = sees ? this : this.terrain.nextStep(m.x, m.z, this.distances, m.y);
      if (!target) continue;
      let dx = target.x - m.x, dz = target.z - m.z;
      const length = Math.hypot(dx, dz) || 1;
      dx /= length; dz /= length;
      for (const other of this.monsters) {
        if (other === m || other.state === 'dead') continue;
        const ox = m.x - other.x, oz = m.z - other.z, od = Math.hypot(ox, oz);
        if (od < 1.5 && od > 0.01) { dx += (ox / od) * 0.7; dz += (oz / od) * 0.7; }
      }
      const step = (m.kind === 'leshy' ? RULES.leshySpeed : m.kind === 'hag' ? RULES.hagSpeed : m.kind === 'khort' ? RULES.khortSpeed : RULES.monsterSpeed) * dt;
      const to = this.terrain.move(m.x, m.z, dx * step, dz * step, 0.5, m.y);
      // Only the player goes down the holes.
      if (!this.level.inside?.isPit(to.x, to.z)) { m.x = to.x; m.z = to.z; }
      m.y += (this.terrain.floorAt(m.x, m.z, m.y) - m.y) * Math.min(1, dt * 12);
      m.yaw = turn(m.yaw, Math.atan2(-dx, -dz), 7 * dt);
      m.moving = true;
      if (m.kind === 'leshy') {
        if (this.random() < dt * 1.6) this.events.push({ type: 'creak', at: { x: m.x, y: eye, z: m.z } });
      } else if (m.kind === 'hag') {
        if (this.random() < dt * 0.3) this.events.push({ type: 'wail', at: { x: m.x, y: eye, z: m.z } });
      } else if (m.kind === 'khort') {
        if (this.random() < dt * 0.5) this.events.push({ type: 'bark', at: { x: m.x, y: eye, z: m.z } });
      } else if (this.random() < dt * 0.22) this.events.push({ type: 'growl', at: { x: m.x, y: eye, z: m.z } });
    }
  }

  /** A khort near the player: circles until it dares, then leaps. False while it still has to get here. */
  private prowl(m: Monster, d: number, sees: boolean, dt: number): boolean {
    const dx = (this.x - m.x) / (d || 1), dz = (this.z - m.z) / (d || 1), toPlayer = Math.atan2(-dx, -dz);
    const go = (x: number, z: number, step: number) => {
      const to = this.terrain.move(m.x, m.z, x * step, z * step, 0.5, m.y), moved = Math.hypot(to.x - m.x, to.z - m.z);
      if (this.level.inside?.isPit(to.x, to.z)) return 0;
      m.x = to.x; m.z = to.z;
      m.y += (this.terrain.floorAt(m.x, m.z, m.y) - m.y) * Math.min(1, dt * 12);
      return moved;
    };
    if (m.state === 'attack') {
      // It crouches first. That is the moment to shoot or to step aside, because in the air it cannot turn much.
      const flying = m.timer < 0.36;
      m.yaw = turn(m.yaw, toPlayer, (flying ? 0.6 : 9) * dt);
      if (flying && d > 1.3) go(-Math.sin(m.yaw), -Math.cos(m.yaw), RULES.khortFlight * dt);
      if (m.timer > 0) return true;
      m.state = 'chase';
      m.cooldown = 1.3 + this.random() * 1.2;
      const off = Math.abs(Math.atan2(Math.sin(toPlayer - m.yaw), Math.cos(toPlayer - m.yaw)));
      if (d < 1.9 && off < 0.8 && sees) {
        this.suit.hurt(12);
        this.events.push({ type: 'hurt' }, { type: 'strike', at: { x: m.x, y: m.y + 1, z: m.z } });
      }
      return true;
    }
    if (!sees || d > RULES.khortRing + 2.5) return false;
    if (m.cooldown <= 0 && d < RULES.khortLeap) {
      m.state = 'attack';
      m.timer = 0.6;
      this.events.push({ type: 'lunge' }, { type: 'bark', at: { x: m.x, y: m.y + 1, z: m.z } });
      return true;
    }
    if (m.cooldown <= 0) return false;
    // Half of the pack goes round one way and half the other, so somebody is always behind the player.
    const way = m.id % 2 ? 1 : -1, pull = Math.max(-1, Math.min(1, (d - RULES.khortRing) / 1.5));
    let x = -dz * way + dx * pull, z = dx * way + dz * pull;
    for (const o of this.monsters) {
      const ox = m.x - o.x, oz = m.z - o.z, od = Math.hypot(ox, oz);
      if (o !== m && o.state !== 'dead' && od < 1.6 && od > 0.01) { x += (ox / od) * 0.7; z += (oz / od) * 0.7; }
    }
    const l = Math.hypot(x, z) || 1, step = RULES.khortSpeed * 0.62 * dt;
    // With its back to a wall it stops waiting.
    if (go(x / l, z / l, step) < step * 0.3) m.cooldown -= dt * 2;
    m.moving = true;
    m.yaw = turn(m.yaw, Math.atan2(-x, -z), 8 * dt);
    if (this.random() < dt * 0.5) this.events.push({ type: 'growl', at: { x: m.x, y: m.y + 1, z: m.z } });
    return true;
  }

  /** A vodyanoy: goes where the last noise was, and strikes at whatever it bumps into there. */
  private swim(m: Monster, d: number, dt: number): void {
    const toPlayer = Math.atan2(-(this.x - m.x), -(this.z - m.z)), at = { x: m.x, y: m.y + 1.4, z: m.z };
    const touches = d < 2.1 && this.terrain.canSee(m.x, m.y + 1.4, m.z, this.x, this.y + 1.4, this.z);
    if (m.state === 'idle') {
      // Whoever steps on one needs no noise to be noticed.
      if (d < 1.5 && touches) { m.state = 'chase'; m.timer = 3; this.events.push({ type: 'gurgle', at }); }
      return;
    }
    if (m.state === 'stagger') {
      if (m.timer <= 0) { m.state = 'chase'; m.timer = 5; }
      return;
    }
    if (m.state === 'attack') {
      m.yaw = turn(m.yaw, toPlayer, 6 * dt);
      if (m.timer > 0) return;
      m.state = 'chase';
      m.timer = 3;
      m.cooldown = 0.9;
      if (d < 2.6 && touches) {
        this.suit.hurt(24);
        this.events.push({ type: 'hurt' }, { type: 'strike', at });
      }
      return;
    }
    if (touches) {
      m.yaw = turn(m.yaw, toPlayer, 6 * dt);
      if (m.cooldown <= 0) { m.state = 'attack'; m.timer = 0.5; this.events.push({ type: 'splash', at }); }
      return;
    }
    const { heard } = m;
    if (m.timer <= 0 || !heard || Math.hypot(heard.x - m.x, heard.z - m.z) < 1.2) {
      // Nothing here. It listens for a moment and sinks again.
      m.timer = Math.min(m.timer, 1.6);
      if (m.timer <= 0) { m.state = 'idle'; delete m.heard; }
      return;
    }
    const close = Math.hypot(heard.x - m.x, heard.z - m.z) < 3, to = close ? heard : this.terrain.nextStep(m.x, m.z, heard.dist, m.y);
    if (!to) { m.timer = 0; return; }
    const dx = to.x - m.x, dz = to.z - m.z, l = Math.hypot(dx, dz) || 1, step = RULES.vodyanoySpeed * dt;
    const next = this.terrain.move(m.x, m.z, (dx / l) * step, (dz / l) * step, 0.5, m.y);
    // It never leaves the water.
    if (!this.level.inside?.roomAt(next.x, next.z)?.water) { m.timer = Math.min(m.timer, 1); return; }
    m.x = next.x; m.z = next.z;
    m.yaw = turn(m.yaw, Math.atan2(-dx, -dz), 8 * dt);
    m.moving = true;
    if (this.random() < dt * 0.8) this.events.push({ type: 'gurgle', at });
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
      if (p.taken || this.distance(p) > 1.5 || !this.sameFloor(p)) continue;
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
      else if (!night && !this.level.source.button) {
        this.suit.charge(2.5 * dt);
        this.dose += 0.5;
      }
    }
    this.suit.irradiate(this.dose, dt);

    let noise = this.hushed ? 0 : Math.min(0.75, this.dose / 8);
    if (!this.hushed) for (const m of this.monsters) {
      if (m.state === 'dead' || m.kind === 'leshy' || (m.kind === 'hag' && !this.dark) || Math.abs(m.y - this.y) > (this.level.inside ? 6 : 4)) continue;
      noise = Math.max(noise, 0.7 * (1 - this.distance(m) / 13));
    }
    if (!this.hushed) for (const a of this.anomalies) if (Math.abs(a.y - this.y) < 6) {
      noise = Math.max(noise, (a.state === 'firing' ? 0.9 : 0.35) * (1 - this.distance(a) / 7));
    }
    this.interference += (noise - this.interference) * Math.min(1, dt * 4);
  }
}

const heightOf = (m: Monster, dark: boolean) =>
  (m.kind === 'vodyanoy' ? (m.state === 'idle' ? RULES.sunkHeight : RULES.vodyanoyHeight) : m.kind === 'leshy' ? RULES.leshyHeight : m.kind === 'hag' ? (dark ? RULES.hagHeight : RULES.ashHeight) : RULES.monsterHeight);

function remove<T>(list: T[], when: (item: T) => boolean): void {
  for (let i = list.length - 1; i >= 0; i--) if (when(list[i])) list.splice(i, 1);
}

function turn(from: number, to: number, max: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-max, Math.min(max, d));
}

/** Where a ray meets the rump, the chest or the head of a khort, which is longer than it is high. */
function rayKhort(o: Point, d: Point, m: Monster, help: number): { t: number; head: boolean } | null {
  let best: { t: number; head: boolean } | null = null;
  for (const [ahead, up, r, head] of [[0.95, 1.08, 0.24, true], [0.35, 0.84, 0.4, false], [-0.35, 0.78, 0.38, false]] as const) {
    const x = o.x - (m.x - Math.sin(m.yaw) * ahead), y = o.y - (m.y + up), z = o.z - (m.z - Math.cos(m.yaw) * ahead), size = r + help;
    const b = x * d.x + y * d.y + z * d.z, disc = b * b - (x * x + y * y + z * z - size * size);
    if (disc < 0 || -b + Math.sqrt(disc) < 0) continue;
    const t = Math.max(0, -b - Math.sqrt(disc));
    if (!best || t < best.t) best = { t, head };
  }
  return best;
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
