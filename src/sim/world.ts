import type { Level } from '../level/city';
import type { Line } from '../story';
import type { Act } from './act';
import { actOf } from './acts';
import { CRATER } from '../level/ground';
import type { Link } from '../level/rooms';
import { distanceTo } from '../level/shapes';
import { runForIt, seal, wakeTown, REST, type Escape } from './escape';
import { LIFT_SPEED, aloft, handy, nextStop, toured, updateDevices, viaLadder, viaLift } from './devices';
import { updateAnomalies, type Anomaly, type AnomalyKind, type Sensed } from './anomalies';
import { updateStations, type Station, type StationId } from './stations';
import { SLIP, updateSlip, type Slip } from './slip';
import { builtIn, furniture, vehicles } from './fittings';
import { boot, bury, isItem, rummage, search, stashAt, stashFor, updateBodies, type Holder, type Item, type Stash } from './loot';
import { Suit } from './suit';
import { HEAD, Terrain, type Aloft } from './terrain';
import { BEASTS, BODY, burst, hunt, isBeast, soften, updateSpits, type Beast, type Spit } from './beasts';
import { healthOf } from './health';
import { choose, errand, offer, snap, talking, unarmed, useFriend } from './talk';
import { bear, friendAlive, isFriend, mindFriend, PERSON, rouse, settleDown, summon, TARAS, updateHazards, type Bond, type Friend, type Hazard, type Wall } from './friends';
import { begin, blackout, finished, flip, goalOf, runTasks, setGates, switchAt, type Tasks } from './tasks';
import { ride, trolleyOf, updateFinds, type Trolley } from './trolley';
import { ARC, ARMS, FOLD, JAR, PELLETS, SCATTER, WEAPONS, belt, type Belt, type Jar, type Trace, type WeaponId } from './weapons';

export interface Controls {
  forward: number;
  strafe: number;
  sprint: boolean;
  jump: boolean;
  yaw: number;
  pitch: number;
  fire: boolean;
  bolt: boolean;
  reload: boolean;
  use: boolean;
  /** The other answer, where there is a choice. */
  keep?: boolean;
  /** Changes to the next weapon, or to the one with this number, counted from 1. */
  swap: boolean;
  pick: number;
  /** Switches the lamp of the suit on or off. */
  lamp?: boolean;
}

export const IDLE: Controls = {
  forward: 0, strafe: 0, sprint: false, jump: false, yaw: 0, pitch: 0, fire: false, bolt: false, reload: false, use: false, swap: false, pick: 0,
};

type Point = { x: number; y: number; z: number };

/** Things that happened this frame, for the graphics, the sound and the HUD. */
export type GameEvent =
  | { type: 'shot'; weapon: WeaponId; from: Point; traces: Trace[] }
  /** Lightning: every place it touched, from the muzzle on. `struck` is false when it found nothing to jump to. */
  | { type: 'arc'; path: Point[]; struck: boolean }
  | { type: 'lob' | 'swap' | 'lamp' }
  | { type: 'jarOpen' | 'jarCrush'; at: Point }
  | { type: 'spit' | 'splat' | 'chitter' | 'screech' | 'flap' | 'stomp' | 'roar' | 'slam' | 'fizz' | 'giggle' | 'burst' | 'clang'; at: Point }
  | { type: 'dry' | 'reload' | 'reloaded' | 'throw' | 'step' | 'hurt' | 'lunge' }
  | { type: 'clink' | 'anomalyCrush' | 'jet' | 'alert' | 'strike' | 'howl' | 'bark' | 'yelp' | 'creak' | 'wail'; at: Point }
  /** Each kind of creature has a voice of its own. */
  | { type: 'growl' | 'monsterHurt' | 'monsterDead'; kind: Monster['kind']; at: Point }
  | { type: 'pickup'; kind: Item }
  /** A medkit has been used. */
  | { type: 'healed' }
  /** Something was opened for the first time or once more, and whether nothing is in it. */
  | { type: 'search'; holder: Holder; empty: boolean }
  | { type: 'anomalyFire'; kind: AnomalyKind; at: Point }
  /** An electric anomaly lets go, at everything in reach. */
  | { type: 'discharge'; at: Point; struck: Point[] }
  /** A springboard throws up whatever is on it, `player` included or not. */
  | { type: 'launch'; at: Point; player: boolean }
  /** The suit notices an anomaly of a kind that was not near before. `again` if it has warned of another one just now. */
  | { type: 'detected'; kind: Sensed; again: boolean }
  | { type: 'undetected' }
  /** A bolt has gone through a radio station, which is quiet for a while. */
  | { type: 'silenced'; id: StationId; at: Point }
  /** An anomaly has caught the player. */
  | { type: 'caught'; kind: AnomalyKind }
  /** A bolt has set one off, and the player was near enough to see what it does. */
  | { type: 'shown'; kind: AnomalyKind }
  | { type: 'note'; index: number }
  | { type: 'checkpoint' | 'artefact' | 'doorLocked' | 'doorOpen' | 'dead' | 'won' }
  | { type: 'siren' | 'night' | 'day' | 'flash' }
  /** Off the ground, and back on it after a jump. A long fall ends with `landed` instead. */
  | { type: 'jump' | 'touchdown' }
  /** The night of the accident shows through on the bridge, or is gone again. */
  | { type: 'slip'; past: boolean }
  /** The battery of the suit is running down, or empty. */
  | { type: 'powerLow' | 'powerGone' }
  | { type: 'climb' | 'fall' | 'landed' | 'button' | 'lost' }
  /** One of the six who came in with Vera: `what` names a moment of the fight. */
  | { type: 'friend'; who: Friend; what: string; at: Point; n?: number; /** What Sapper has said, by its number in the script. */ said?: string }
  /** In a list of tasks: a switch was used, a step is done, a door opens or shuts. */
  | { type: 'switch' | 'task'; id: string }
  /** A switch was tried too early. First the lamps burn, then comes the bang. */
  | { type: 'surge'; id: string; bang: boolean }
  | { type: 'gate'; index: number; open: boolean }
  /** A listening post has been switched on. */
  | { type: 'beacon'; index: number }
  | { type: 'splash' | 'gurgle'; at: Point }
  /** The player has come past, or looked at, a place that somebody has something to say about. */
  | { type: 'sight'; id: string }
  /** Sapper has chosen what to say. */
  | { type: 'answer'; text: string }
  /** Something of `LevelSource.devices` has been used, or a lift has been given current. */
  | { type: 'device'; id: string }
  | { type: 'hoist' }
  /** The rail trolley: the player gets on or off, something holds the wheels or lets go, something was run over. */
  | { type: 'trolley'; what: 'on' | 'off' | 'gripped' | 'freed' | 'ram' }
  /** A shot of the Skatert, and what it has folded away. */
  | { type: 'fold'; from: Point; to: Point; gone: Point[] }
  /** The shaft is blocked; the switch box has current; the count to the cloud begins. */
  | { type: 'sealed' | 'box' | 'count' }
  /** From the acts of the last chapters: words, a sound or a sight by its name, and somebody else's shot. */
  | { type: 'say'; lines: Line[] }
  | { type: 'cue'; name: string; at?: Point }
  | { type: 'tracer'; from: Point; to: Point }
  /** One of the night shift speaks, for the first time or because the player asked. */
  | { type: 'talk'; index: number; asked: boolean };

export interface Monster {
  id: number;
  /**
   * A likho hunts in the open. A leshy looks like a dead tree and only moves while nobody watches it.
   * A hag is a heap of ash by day, and gets up in the returning night.
   * A khort is a wild dog. It hunts in a pack, circles, and leaps.
   * A vodyanoy lies blind under the water and swims to whatever is loud.
   * A guard is no creature: a person of today, in a white suit.
   */
  kind: 'likho' | 'leshy' | 'hag' | 'vodyanoy' | 'khort' | 'guard' | Beast | Friend;
  /** For a hag in a cellar: the height of its floor. */
  cellar?: number;
  /** A shy one watches from afar and runs from the player. A calm one has something else on its mind. */
  mood?: 'shy' | 'calm';
  /** The place a nav dives at. */
  aim?: Point;
  /** What a vodyanoy has heard: the way to it, and where it was. */
  heard?: { x: number; z: number; dist: Int16Array };
  x: number; z: number; y: number;
  yaw: number;
  hp: number;
  /** Its health when nobody has hurt it yet. No two of a kind are quite the same; see health.ts. */
  full: number;
  state: 'idle' | 'chase' | 'attack' | 'stagger' | 'dead';
  timer: number;
  cooldown: number;
  moving: boolean;
  /** Only for one of the six friends of Vera; see friends.ts. */
  bond?: Bond;
  /** What a guard still carries, and for how long the lamp stays out. */
  gear?: { lamp: boolean; radio: boolean; out?: number; /** 1 on the way down a rope, -1 on the way up. */ rope?: number };
}

export interface Bolt extends Point { id: number; vx: number; vy: number; vz: number; life: number }

export const RULES = {
  /** The hero is about 1.9 metres tall in the armour. Any higher, and cars and doors look like toys. */
  eye: 1.75,
  radius: 0.65,
  walk: 5.6,
  sprint: 8.8,
  /** Metres from one footstep to the next. Long and slow, because the armour weighs as much as a car. */
  stride: { walk: 3.4, sprint: 4.3 },
  /** With the whole town's current in the stone, on the way to the factory gate. */
  flee: 10.4,
  /** Seconds to put one weapon away and take out the next. */
  swap: 0.42,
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
  /** How far a shot carries to everything that is not blind, in metres. */
  shot: 65,
  /** How far a howl calls the pack. */
  khortCall: 26,
  vodyanoyHeight: 2.1,
  vodyanoySpeed: 6.2,
  /** Height of a vodyanoy that lies in wait: only its eyes are above the water. */
  sunkHeight: 0.75,
  /** How far each noise carries to it, in metres. */
  loud: { walk: 2.6, sprint: 15, bolt: 15, crush: 22 },
  climbSpeed: 6.4,
  /** A goods lift that has not been oiled for forty years. */
  liftSpeed: 1.2,
  /** Water deeper than this slows the player down, to this part of the usual speed. */
  deep: 0.6,
  wade: 0.72,
  /** Seconds that the lid of a manhole takes to grind open, with everything in the park on its way. */
  lid: 11,
  gravity: 15,
  /** How high a jump lifts the feet. */
  jump: 1,
  /** A jump counts even if it is asked for this many seconds before the feet are down. */
  eager: 0.15,
  /** How fast the player slips off the edge of something low. */
  slip: 2.5,
  /** Anything deeper than this is a fall and not a step. */
  step: 0.8,
  /** Height of a hag while she is a heap of ash. */
  ashHeight: 0.8,
  /** Half the angle in which the player keeps an eye on things, in radians. */
  watch: 0.9,
  useRange: 3.8,
  /** How near the night shift notices the player, and how near it can be asked. */
  hail: 5,
  ask: 2.8,
  /** Seconds of standing still that it takes to look at something, and how slow that is, in metres per second. */
  gaze: 2,
  still: 1.2,
  /** Standing still charges the suit: after how many seconds, and how much in each one after that. */
  rest: 1.5,
  recharge: 5,
  /** Whoever shoots does not sprint: how long it takes to bring the weapon up, and how long it stays up after the last shot, in seconds. */
  aim: { raise: 0.14, hold: 0.5 },
  /** What sprinting costs in a second. */
  run: 2.5,
  /** How far the Deadringer hears creatures, in metres, and how much harder they hit whoever carries it. */
  hears: 45,
  harder: 1.4,
  /** The suit warns below `low`, and only warns again once it has been back above `fine`. */
  battery: { low: 20, fine: 40 },
  /** After a start with an empty battery, this much is enough to go on. */
  ready: 80,
  /** In the crater it comes back more slowly than elsewhere, so that Vera and the suit have finished when the player may leave. */
  crater: 3.5,
  /** Seconds into a question before Sapper can answer, and how long the answers stay once it has been asked. */
  answer: [2.5, 4],
  /** Seconds between two remarks about what the player looks at. */
  views: 9,
  /** How near a shy creature lets the player come, how far it runs, and how fast. */
  shy: { near: 26, far: 42, speed: 8.5 },
  /** Seconds without getting nearer to the goal, after which lights show the way. */
  lost: 15,
};

/** What a checkpoint remembers. */
type Saved = Pick<World, 'visited' | 'x' | 'z' | 'y' | 'beacons' | 'yaw' | 'arms' | 'weapon' | 'time' | 'kills' | 'monsters' | 'notes' | 'stashes' | 'artefact' | 'reached' | 'ghosts' | 'seen' | 'awake' | 'flat' | 'sealed' | 'tasks' | 'marks' | 'trolley'>
  & { shield: number; kits: number; health: number; power: number; rads: number };

/** The whole game without any drawing, so that tests can play it. */
export class World {
  readonly terrain: Terrain;
  readonly suit = new Suit();
  monsters: Monster[] = [];
  readonly anomalies: Anomaly[] = [];
  readonly bolts: Bolt[] = [];
  /** Radio stations without a transmitter. */
  readonly stations: Station[];
  readonly jars: Jar[] = [];
  spits: Spit[] = [];
  /** What the friends of Vera do to the ground: roots, rings and low walls. */
  hazards: Hazard[] = [];
  walls: Wall[] = [];
  private readonly standing = new Map<number, object>();
  /** Seconds that the player still sees nothing but white, and the part of the usual speed that is left under the doctor's voice. */
  blinded = 0;
  burden = 1;
  /** Which of the six have been laid to rest in a fight, in this chapter or an earlier one. */
  laid: Friend[] = [];
  /** Somebody is telling the player something that nobody should interrupt. */
  listening = false;
  /** Somebody is speaking, or about to. */
  voiced = false;
  /** What Sapper can answer just now, the seconds until he can, and those that are left. */
  question: { answers: string[]; opens: number; left: number } | null = null;
  /** Which of them the player has helped. */
  helped: Friend[] = [];
  /** Everything that can be searched, and the one that is open. */
  stashes: Stash[] = [];
  open: Stash | null = null;
  notes: { x: number; z: number; y: number; read: boolean }[] = [];
  /** Listening posts that have to be switched on, in any order. */
  beacons: { x: number; z: number; y: number; on: boolean }[] = [];
  /** Camps and buildings where the player has been. */
  visited: number[] = [];
  /** Flashes of the night that have been seen, and for how much longer the present one lasts. */
  flashes = 0;
  private flashing = 0;
  /** Seconds since the hag that knows the player got up. */
  known = 0;
  /** For how long the light of the reactor has shone on the player without a break, and whether that ended well once. */
  private lit = 0;
  spared = false;
  /** Seconds since the player last took a step. */
  still = 0;
  /** What the suit has said about its battery since that was last in order. */
  private warned: 'nothing' | 'low' | 'gone' = 'nothing';
  /** The chapter began with the battery in the red, and it has not been charged since. */
  flat = false;
  /** The night shift: who has spoken to the player already, and when each spoke last. */
  ghosts: { x: number; z: number; met: boolean; spoke: number }[] = [];
  readonly door: { x: number; z: number; open: number; opening: boolean };
  artefact: { x: number; z: number; taken: boolean };
  readonly exit: { x: number; z: number };
  /** On the way to another floor, by ladder or through a hole: seconds so far, and where the player let go. */
  ride: { link: Link; time: number; from: Point } | null = null;
  /** What the player did with the stones, once the story is over. */
  ending: 'give' | 'keep' | null = null;
  /** The player has taken the ladder out of the chapter. */
  left = false;
  /** The night of the accident: what part of its round it is in, and for how many more seconds. */
  night: { phase: 'day' | 'siren' | 'dark'; timer: number; count: number } | null = null;
  /** Something solid stands between the player and the open reactor. */
  shaded = true;

  /** Places that somebody has spoken about already. */
  seen: string[] = [];
  /** When something was used or happened for the first time, by name; see devices.ts. */
  marks: Record<string, number> = {};
  /** For how long the player has been looking at the next one. */
  private gazing = 0;
  /** Nobody comments on the next view before this moment. */
  private quiet = 0;
  /** Whether the compass has found something to point at. It has nothing to say outside the town. */
  awake = true;
  /** The lid is open, and there is only concrete under it. */
  sealed = false;
  /** From the moment the switch box of the factory gets its current. */
  escape: Escape | null = null;
  /** While the player crosses the bridge where that night shows through. */
  slip: Slip | null = null;
  /** How far the player has come in a list of tasks. */
  tasks: Tasks | null = null;
  /** What was faster than the player. */
  lateBy: 'cloud' | 'charge' | 'light' | null = null;
  /** The trolley on the rails, where there is one. */
  trolley: Trolley | null = null;
  /** The rules of a last chapter, where the usual ones end. */
  readonly act: Act | null;

  x = 0; z = 0; y = 0;
  yaw = 0; pitch = 0;
  speed = 0;
  /** How fast the player falls. Below zero on the way up. */
  private drop = 0;
  /** In a jump or a fall. */
  airborne = false;
  /** On top of a car, a table or something else that is not part of the floor. */
  private perched = false;
  /** Height of the last real floor under the feet, and seconds for which a wish to jump still counts. */
  private floor = 0;
  private wish = 0;
  sprinting = false;
  /** Seconds until a sprint may go on after a shot, and until the weapon is up after a sprint. */
  private aiming = 0;
  private raising = 0;
  /** The trigger was pulled before the weapon was up. */
  private early = false;
  /** The lamp of the suit. It has a battery of its own, and only the player's switch has the last word on it. */
  lamp = true;
  /** It went out by itself: `out` until it comes back or the player switches it on, and what became of it after that. */
  /** The lamp was on before the short circuit, and comes back after it. */
  private stunned = false;
  lampFault: 'none' | 'out' | 'passed' | 'mended' = 'none';
  /** Everything the player carries to shoot with, and what is in hand. */
  arms: Belt;
  weapon: WeaponId = 'eagle';
  reloading = 0;
  /** Seconds until the weapon that was just taken out can shoot. */
  swapping = 0;
  /** How fast the player moves, for whoever aims at them. */
  drift = { x: 0, z: 0 };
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
  /** 0 to 1, how close the nearest anomaly is and how wild. It shakes the readouts. */
  unrest = 0;
  /** The kinds the suit has warned of since the player was last clear of all of them. */
  readonly warnedOf: Sensed[] = [];
  events: GameEvent[] = [];

  /** Thumbs aim less finely: shots may miss by this much per metre and still hit. */
  aimHelp = 0;

  private fireDelay = 0;
  /** The button that fires is down, and what it did had nothing to do with the weapon. */
  private held = false;
  private spent = false;
  private boltDelay = 0;
  /** Seconds since the Skatert last laid itself. */
  private laying = 0;
  /** Steps taken so far. The part behind the point says how far the next foot has come. */
  gait = 0;
  private nextId = 1;
  private look = 0;
  private distances: Int16Array = new Int16Array(0);
  private distancesKey = '';
  private route: Int16Array = new Int16Array(0);
  private routeKey = '';
  /** The nearest the player has come to this goal, in squares, and for how many seconds that has not improved. */
  private closest = Infinity;
  lost = 0;

  constructor(readonly level: Level, readonly random: () => number = Math.random) {
    this.terrain = Terrain.of(level);
    this.arms = belt(['eagle', ...level.source.carries ?? []]);
    if (this.arms.gvozd.owned) this.weapon = 'gvozd';
    const { start, artefact, night } = level.source;
    if (night) this.night = night.stays ? { phase: 'dark', timer: Infinity, count: 0 } : { phase: 'day', timer: night.first, count: 0 };
    [this.x, this.z] = start.at;
    this.yaw = start.yaw;
    // The story explains this one, so the usual warning stays out of it.
    if (start.power !== undefined) { this.suit.power = start.power; this.flat = true; this.warned = 'low'; }
    this.y = this.terrain.floorAt(this.x, this.z, start.y === undefined ? undefined : level.ground.at(this.x, this.z) + start.y);
    this.artefact = { x: artefact[0], z: artefact[1], taken: false };
    this.door = { x: level.door.x, z: level.door.z, open: 0, opening: false };
    this.exit = level.exit;
    this.trolley = trolleyOf(level.source.track);
    // Nothing has to be found on this stretch, and the way is open.
    if (level.source.passage) { this.artefact.taken = true; this.openLid(); this.reached = this.last; }
    if (level.source.tasks) {
      this.tasks = begin();
      setGates(this, true);
      for (const [hx, hz] of level.source.tasks.hiders ?? []) this.spawn(hx, hz).mood = 'calm';
    }
    this.ghosts = (level.inside?.plan.ghosts ?? []).map(({ at: [x, z] }) => ({ x, z, met: false, spoke: -99 }));
    this.awake = !level.source.town;
    this.beacons = level.beacons.map(({ x, z, y }) => ({ x, z, y, on: false }));
    this.stations = (level.source.stations ?? []).map(({ id, at: [x, z] }) => ({ id, x, z, y: this.terrain.floorAt(x, z), quiet: 0 }));
    for (const [x, z] of level.source.watchers ?? []) this.spawn(x, z, 'khort').mood = 'shy';
    for (const [x, z] of level.source.still ?? []) this.spawn(x, z).mood = 'calm';
    if (level.source.knows) this.spawn(...level.source.knows, 'hag').mood = 'calm';
    for (const { kind, x, z, y: at, trap, sure } of level.entities) {
      const y = at ?? this.terrain.floorAt(x, z);
      if (kind === 'monster') this.spawn(x, z, 'likho', y);
      else if (kind === 'leshy' || kind === 'hag' || kind === 'vodyanoy' || kind === 'khort' || isBeast(kind as Beast)) {
        const m = this.spawn(x, z, kind as Monster['kind'], y);
        if (kind === 'hag' && level.houses && at !== undefined) m.cellar = at;
      }
      else if (kind === 'anomaly') this.anomalies.push({ kind: trap ?? 'crush', x, z, y, state: 'armed', timer: 0 });
      else if (kind === 'note') this.notes.push({ x, z, y, read: false });
      else if (isItem(kind)) this.stashes.push(stashFor(this, kind, { x, z, y, housed: at !== undefined, sure }, this.stashes.length));
    }
    for (const { kind, x, z, turn, gives } of level.entities) if (kind === 'car') this.stashes.push(boot(this, x, z, turn, gives));
    this.stashes.push(...vehicles(this), ...builtIn(this));
    this.stashes.push(...furniture(this));
    summon(this, true);
    // What walks out of the last room sees without it.
    this.lamp = !level.source.act || level.source.act === 'end';
    this.act = level.source.act ? actOf(level.source.act, this) : null;
    this.act?.begin(0);
  }

  /** Rounds in the weapon in hand, and in the pouches for it. */
  get magazine(): number { return this.arms[this.weapon].magazine; }
  set magazine(n: number) { this.arms[this.weapon].magazine = n; }
  get reserve(): number { return this.arms[this.weapon].reserve; }
  set reserve(n: number) { this.arms[this.weapon].reserve = n; }

  /** The weapon after the one in hand, leaving out what is empty. */
  get nextWeapon(): WeaponId | null {
    const at = WEAPONS.indexOf(this.weapon);
    return WEAPONS.slice(1).map((_, i) => i + 1).map((i) => WEAPONS[(at + i) % WEAPONS.length]).find((id) => this.loaded(id)) ?? null;
  }
  private loaded(id: WeaponId): boolean { const { owned, magazine, reserve } = this.arms[id]; return owned && magazine + reserve > 0; }

  take(id: WeaponId): void {
    if (id === this.weapon || !this.arms[id].owned) return;
    this.weapon = id;
    this.reloading = 0;
    this.swapping = RULES.swap;
    this.events.push({ type: 'swap' });
  }

  /** A number for something new. */
  id(): number { return this.nextId++; }

  /** Remembers this moment, so that dying does not mean starting over. */
  private save(): void {
    const { x, z, y, beacons, visited, yaw, arms, weapon, time, kills, monsters, notes, stashes, artefact, reached, ghosts, seen, awake, flat, sealed, tasks, marks, trolley, suit } = this;
    this.saved = structuredClone({
      x, z, y, beacons, visited, yaw, weapon, time, kills, monsters, notes, stashes, artefact, reached, ghosts, seen, awake, flat, sealed, tasks, marks, trolley,
      // A checkpoint in hopeless shape would be a trap.
      arms: arms.gvozd.owned ? { ...arms, gvozd: { ...arms.gvozd, reserve: Math.max(30, arms.gvozd.reserve) } } : { ...arms, eagle: { ...arms.eagle, reserve: Math.max(ARMS.eagle.box, arms.eagle.reserve) } }, shield: suit.shield, kits: suit.kits, health: Math.max(60, suit.health), power: Math.max(40, suit.power), rads: Math.min(50, suit.rads),
    });
    this.events.push({ type: 'checkpoint' });
  }

  /** Makes a checkpoint of a place far inside, for those who have been there before. */
  skipTo(x: number, z: number, reached: number): void {
    Object.assign(this, { x, z, reached });
    this.y = this.terrain.floorAt(x, z);
    this.artefact.taken = true;
    this.save();
  }

  /** Puts a fresh world in the state of an earlier checkpoint. */
  load(saved: Saved): void {
    const { health, power, rads, shield, kits, ...rest } = structuredClone(saved);
    this.open = null;
    Object.assign(this, rest);
    this.y = this.terrain.floorAt(this.x, this.z, this.y);
    Object.assign(this.suit, { health: Math.min(health, 100 - rads * 0.7), power, rads, shield, kits });
    if (this.trolley) Object.assign(this.trolley, { riding: false, held: false, off: false, v: 0, grip: null });
    this.nextId = Math.max(this.nextId, ...this.monsters.map((m) => m.id + 1));
    // A new day, unless the Minute has stopped the clock.
    const plan = this.level.source.night;
    if (plan?.stays) this.night = this.restless();
    else if (plan) this.night = this.artefact.taken ? { phase: 'dark', timer: Infinity, count: 1 } : { phase: 'day', timer: plan.first, count: this.reached > (plan.waits ?? -1) ? 1 : 0 };
    if (this.night?.count) this.flashes = plan?.flashes?.length ?? 0;
    if (this.night) this.terrain.domeShut &&= !this.dark;
    // The button opens the door for good.
    if (this.level.inside && this.artefact.taken) {
      this.door.opening = true;
      this.door.open = 1;
      this.terrain.doorShut = false;
    }
    if (this.sealed) this.openLid();
    if (this.tasks) setGates(this, true);
    for (const m of this.monsters) delete m.heard;
    settleDown(this);
    // Give the player a moment before anything is close enough to strike.
    this.monsters = this.monsters.filter((m) => m.state === 'dead' || m.mood === 'calm' || m.bond || this.distance(m) > 12);
    this.saved = saved;
    this.act?.begin(this.reached);
  }

  private openLid(): void {
    this.door.opening = true;
    this.door.open = 1;
    this.terrain.doorShut = false;
  }

  /** Number of the checkpoint that comes with the artefact. */
  get last(): number { return this.beacons.length ? 90 : (this.level.source.way?.length ?? 1) + 1; }

  /** Walking distance to the player from everywhere near, worked out only when a creature asks for the way. */
  private get toPlayer(): Int16Array {
    const key = `${this.terrain.cellAt(this.x, this.z, this.y)}/${this.terrain.doors}`;
    if (key !== this.distancesKey) {
      this.distancesKey = key;
      this.distances = this.terrain.distancesTo(this.x, this.z, this.anomalies, 130, this.y, this.distances);
    }
    return this.distances;
  }

  /** How many listening posts are switched on. */
  get tuned(): number { return this.beacons.filter((b) => b.on).length; }
  /** Until all of them are, the artefact stays folded out of sight. */
  get hidden(): boolean { return !!this.tasks || this.tuned < this.beacons.length; }

  /** The posts that are still off, if the player is free to choose among them. They are numbered from 1. */
  get choices(): { n: number; x: number; z: number; y: number }[] {
    if (!this.level.source.anyOrder || this.artefact.taken) return [];
    return this.beacons.flatMap(({ x, z, y, on }, i) => on ? [] : [{ n: i + 1, x, z, y }]);
  }

  /** The time of day after a checkpoint in a chapter that began at night. */
  private restless(): World['night'] {
    if (!this.artefact.taken) return { phase: 'dark', timer: Infinity, count: 0 };
    // Under the reactor no minute comes back any more.
    return { phase: 'day', timer: this.reached > this.last + 1 ? Infinity : this.level.source.night!.first, count: 1 };
  }

  /** In a long chapter, going into a building for the first time counts, and so does reaching a camp on the way. */
  private explore(): void {
    const { camps, houses = [] } = { camps: this.level.source.camps ?? [], houses: this.level.houses };
    const note = (n: number, here: boolean) => { if (here && !this.visited.includes(n)) this.visited.push(n); };
    camps.forEach(([x, z], i) => note(i, this.distance({ x, z }) < 14));
    if (this.sealed) this.level.source.escape!.camps.forEach(([x, z], i) => note(200 + i, this.distance({ x, z }) < 12));
    houses.forEach((h, i) => { if (this.distance({ x: h.middle[0], z: h.middle[1] }) < h.reach) note(100 + i, this.terrain.houseAt(this.x, this.z, -1.5) === h); });
  }

  private checkpoints(): void {
    if (this.act) { if (this.act.stage > this.reached) { this.reached = this.act.stage; this.save(); } return; }
    if (this.beacons.length || this.tasks) this.explore();
    const { last } = this, here = this.tasks ? this.tasks.step + this.visited.length : toured(this) + (this.beacons.length && !(this.level.inside && this.artefact.taken) ? this.tuned + this.visited.length : this.level.source.stage(this.x, this.z));
    const done = this.artefact.taken ? Math.max(last, here) + (this.sealed ? 1 + this.visited.filter((n) => n >= 200).length : 0) : here;
    // There is no going back to the middle of the run, nor into a lift that has left.
    if (this.escape || this.ride) return;
    // Nobody should wake up in the light of the reactor.
    if (this.dark && !this.shaded) return;
    if (done <= this.reached || this.anomalies.some((a) => this.distance(a) < 6)) return;
    this.reached = done;
    this.save();
  }

  /** Where the story wants the player to go next. */
  get goal(): { x: number; z: number; y?: number } { return this.act ? this.act.goal : errand(this) ?? viaLift(this, this.target); }

  private get target(): { x: number; z: number; y?: number } {
    if (this.sealed) return this.refuge;
    const stretch = nextStop(this);
    if (stretch) return stretch;
    if (this.tasks) return goalOf(this);
    if (!this.artefact.taken) {
      const post = this.beacons.find((b) => !b.on);
      if (post) return post;
      const stop = this.level.source.way?.[this.reached];
      return stop ? { x: stop[0], z: stop[1] } : this.artefact;
    }
    if (!this.door.opening) return this.door;
    const stop = this.level.inside?.plan.deeper[Math.max(0, this.reached - this.last)];
    return stop ? { x: stop[0], z: stop[1] } : viaLadder(this, this.exit);
  }

  private get refuge(): { x: number; z: number } {
    const { gate, source: { escape } } = this.level;
    if (!this.escape) { const [x, z] = escape!.box.at; return (this.boxAt ??= { x, z }); }
    // As long as the gate is down the way ends in front of it.
    const far = this.terrain.gateShut && this.escape.home < 0 ? -2.4 : 4;
    return { x: gate!.x + gate!.nx * far, z: gate!.z + gate!.nz * far };
  }
  private boxAt?: { x: number; z: number };

  /**
   * Where the compass points. Indoors the goal is often behind three walls, so this is the farthest
   * point on the way there that can be walked to in a straight line.
   */
  get guide(): { x: number; z: number } {
    const { goal } = this;
    if ((!this.level.inside && !this.level.houses?.length && !this.level.source.south) || aloft(this)) return goal;
    const key = `${goal.x},${goal.z},${this.terrain.doors}`;
    if (key !== this.routeKey) { this.routeKey = key; const { door } = this.level;
      // The door of the station is shut, so the way ends in front of it.
      const [gx, gz] = goal === this.door && !this.level.inside && !this.level.source.drain ? [door.x + Math.sin(door.turn) * 3, door.z + Math.cos(door.turn) * 3] : [goal.x, goal.z];
      this.route = this.terrain.distancesTo(gx, gz, [], 30000, goal.y, this.route); this.closest = Infinity; this.guided.until = 0; }
    // Outdoors the way is long, so it is not worked out again for every picture.
    if (this.guided.until > this.time && this.guided.until < this.time + 1) return this.guided.at;
    const near = !this.level.inside && this.distance(goal) < 12 && Math.abs((goal.y ?? this.y) - this.y) < 2 && this.terrain.clear(this.x, this.z, goal.x, goal.z, this.y);
    const at = near ? goal : this.level.inside ? this.follow(goal) : (this.terrain.nextStep(this.x, this.z, this.route, this.y) && this.follow(goal)) || goal;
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

  /** How many squares are left to the goal from a place on the way, or less than 0 if no way is known. */
  wayLeft(p: { x: number; z: number; y?: number }): number { return this.route[this.terrain.cellAt(p.x, p.z, p.y)] ?? -1; }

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
    return this.status === 'playing' && !this.ride && !this.fighting && !this.act;
  }

  private get fighting(): boolean {
    return this.monsters.some((m) => !m.mood && (m.state === 'chase' || m.state === 'attack') && this.risen(m) && this.distance(m) < 14);
  }

  /** The nearest place in sight that nobody has spoken about yet. */
  private get sight(): Level['sights'][number] | null {
    if (this.escape) return null;
    let best: Level['sights'][number] | null = null, near = Infinity;
    for (const s of this.level.sights) {
      const d = this.distance({ x: s.at[0], z: s.at[1] });
      if (d > s.reach || d >= near || !!s.late !== this.sealed || (s.aside && (this.voiced || this.time < 1)) || this.seen.includes(s.id) || (s.y !== undefined && !this.beholds(s, d))) continue;
      best = s; near = d;
    }
    return best;
  }

  /** Whether the player stands still and has the place in the middle of the picture. */
  private beholds({ at: [x, z], y = 0, wide = 4 }: Level['sights'][number], d: number): boolean {
    if (this.speed > RULES.still || this.fighting || this.time < this.quiet) return false;
    if (d < wide / 2) return true;
    const off = Math.atan2(-(x - this.x), -(z - this.z)) - this.yaw, foot = this.level.ground.at(x, z) - this.y - RULES.eye;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < Math.atan2(wide / 2, d) + 0.16
      && this.pitch > Math.atan2(foot, d) - 0.2 && this.pitch < Math.atan2(foot + y * 1.5, d) + 0.2;
  }

  /** While the player takes something in, the compass keeps quiet. */
  get gaze(): boolean { return this.gazing > 0.25; }

  private lookAround(dt: number): void {
    const { town } = this.level.source;
    if (!this.awake && town && distanceTo(town, this.x, this.z) === 0) this.awake = true;
    const s = this.sight;
    this.gazing = s?.y === undefined ? 0 : this.gazing + dt;
    if (!s || (s.y !== undefined && this.gazing < RULES.gaze)) return;
    this.gazing = 0;
    if (s.y !== undefined) this.quiet = this.time + RULES.views;
    this.seen.push(s.id);
    this.events.push({ type: 'sight', id: s.id });
  }

  /** Notices a player who does not get any nearer to the goal. */
  private wander(dt: number): void {
    if ((!this.level.inside && !this.level.houses?.length && !this.level.source.south) || aloft(this) || !this.guide) return;
    // Whoever has been asked to stop, or to look at something, is not lost.
    if ((this.flat && !this.awake) || this.slip) { this.lost = 0; return; }
    const here = this.route[this.terrain.cellAt(this.x, this.z, this.y)] ?? -1;
    if (here >= 0 && here < this.closest - 1) { this.closest = here; this.lost = 0; return; }
    const before = this.lost;
    this.lost += dt;
    if (before < RULES.lost && this.lost >= RULES.lost) this.events.push({ type: 'lost' });
  }

  /** What the use key would do right now. */
  get usable(): 'artefact' | 'door' | 'note' | 'climb' | 'give' | 'talk' | 'beacon' | 'out' | 'box' | 'switch' | 'device' | 'act' | 'friend' | 'stash' | null {
    if (this.ride || this.act?.film || talking(this)) return null;
    if (this.open) return 'stash';
    if (this.trolley?.riding) return handy(this) && 'device';
    const near = (p: { x: number; z: number; y?: number }) => this.distance(p) < RULES.useRange && this.sameFloor(p);
    if (this.act) return this.act.prompt ? 'act' : this.ladder ? 'climb' : this.notes.some((n) => !n.read && near(n)) ? 'note' : null;
    if (this.sealed && !this.escape) { const [x, z] = this.level.source.escape!.box.at; if (this.distance({ x, z }) < 2.6) return 'box'; }
    if (offer(this)) return 'friend';
    if (switchAt(this)) return 'switch';
    if (!this.artefact.taken && !this.hidden && this.distance(this.artefact) < 2.2) return 'artefact';
    if (this.beacons.some((b) => !b.on && near(b))) return 'beacon';
    if (!this.tasks && !this.door.opening && !this.level.source.settling && near(this.door)) return 'door';
    const plan = this.level.inside?.plan;
    if (plan) {
      const at = ([x, z]: [number, number], r: number) => this.distance({ x, z }) < r;
      if (this.ladder) return 'climb';
      if (plan.finale && at(plan.finale.give, 1.9)) return 'give';
      if (plan.out && !this.level.source.tasks?.holds?.(this) && (this.door.opening || finished(this)) && at(plan.out, 1.9)) return 'out';
    }
    if (handy(this)) return 'device';
    // A note beside a box: whatever is nearer comes first.
    const stash = stashAt(this), beside = stash ? this.distance(stash) : Infinity;
    if (this.notes.some((n) => !n.read && near(n) && this.distance(n) <= beside)) return 'note';
    if (stash) return 'stash';
    if (this.asked >= 0) return 'talk';
    return null;
  }

  private get ladder(): Link | undefined { return this.level.inside?.plan.links.find((l) => l.kind === 'climb' && this.distance({ x: l.at[0], z: l.at[1] }) < l.r); }

  /** The one of the night shift that stands near enough to be asked, or -1. */
  private get asked(): number { return this.nearest(RULES.ask); }

  private nearest(reach: number, when: (g: World['ghosts'][number]) => boolean = () => true): number {
    let best = -1, near = reach;
    this.ghosts.forEach((g, i) => { const d = this.distance(g); if (d < near && when(g)) { near = d; best = i; } });
    return best;
  }

  /** The night shift speaks first, one at a time, and not in the middle of a fight. */
  private hail(): void {
    if (this.listening || !this.ghosts.length || this.ghosts.some((g) => this.time - g.spoke < 9)) return;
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

  /** Whether the player carries the Deadringer: creatures are louder, show on the compass and hit harder. */
  get ringing(): boolean { const { ringer } = this.level.source; return ringer === 'carried' || (ringer === 'here' && this.artefact.taken); }

  /** What the Deadringer hears: creatures nearby, the nearest first, even those that lie in wait. A heap of ash is no creature yet. */
  get contacts(): Monster[] {
    if (!this.ringing) return [];
    const far = (m: Monster) => Math.hypot(m.x - this.x, m.y - this.y, m.z - this.z);
    return this.monsters.filter((m) => m.state !== 'dead' && m.kind !== 'guard' && this.risen(m) && (!this.level.inside || Math.abs(m.y - this.y) < 6) && far(m) < RULES.hears)
      .sort((a, b) => far(a) - far(b));
  }

  /** Whether it is the night of the accident. */
  get dark(): boolean { return this.night?.phase === 'dark'; }
  /** False for a hag who is only a heap of ash. One in a cellar gets up by day as well, when somebody comes near, but not in the light upstairs. */
  risen(m: Monster): boolean { return m.kind !== 'hag' || this.dark || (m.cellar !== undefined && m.state !== 'idle' && m.y < m.cellar + 2); }

  /** Height above the floor of the turbine hall, as the signs in the plant count it. */
  get mark(): number { const r = this.ride; return r?.link.kind === 'lift' ? r.from.y + (r.link.down - r.from.y) * Math.min(1, r.time / this.span(r)) : this.y; }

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
    const yaw = this.random() * 6.28, full = isFriend(kind) ? PERSON[kind].hp : healthOf(kind, this.random());
    const m: Monster = {
      id: this.nextId++, kind, x, z, y, yaw, hp: full, full, state: 'idle', timer: 0, cooldown: 0, moving: false,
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
    this.updateLamp(c);
    if (this.ride) { this.still = 0; this.travel(dt); this.updateSuit(dt); return; }
    if (this.act?.film) {
      this.speed = 0;
      this.act.update(dt, c);
      this.updateMonsters(dt);
      if (this.left) { this.status = 'won'; this.events.push({ type: 'won' }); }
      return;
    }
    if (this.grounded) c = { ...c, forward: 0, strafe: 0, sprint: false, jump: false };
    const { x, z } = this;
    if (this.trolley?.riding) ride(this, dt, c); else this.movePlayer(dt, c);
    this.drift = { x: (this.x - x) / dt, z: (this.z - z) / dt };
    this.fallIn();
    if (this.ride) return;
    this.updateNight(dt);
    updateSlip(this, dt);
    // With a camera in the hands, a click takes a picture. The weapon only fires again after the button has been let go.
    const clicked = c.fire && !this.held;
    this.held = c.fire;
    if (unarmed(this)) {
      if (clicked) snap(this);
      this.spent = true;
      c = { ...c, fire: false, bolt: false, reload: false, swap: false, pick: 0 };
    } else if (this.spent) { this.spent = c.fire; c = { ...c, fire: false }; }
    // The number keys choose what to say, and a shot is an answer too.
    const partner = talking(this);
    if (partner) { this.open = null; choose(this, c); c = { ...c, bolt: false, reload: false, swap: false, keep: false, use: false, pick: 0 }; }
    c = this.reply(dt, c);
    c = rummage(this, c);
    if (c.use) this.use();
    else if (c.keep && this.usable === 'give') this.ending = 'keep';
    if (this.act) this.act.update(dt, c); else this.updateWeapon(dt, c);
    this.updateBolts(dt);
    this.updateJars(dt);
    updateAnomalies(this, dt);
    updateStations(this, dt);
    summon(this);
    this.updateMonsters(dt);
    updateSpits(this, dt);
    updateHazards(this, dt);
    this.slide(dt);
    updateBodies(this);
    this.hail();
    this.lookAround(dt);
    this.wander(dt);
    if (this.tasks) runTasks(this, dt);
    const cloud = this.escape ? runForIt(this, dt) : this.level.source.tasks?.dose?.(this) ?? 0;
    this.updateSuit(dt, cloud);
    updateDevices(this);
    updateFinds(this);
    this.checkpoints();

    if (this.door.opening && this.door.open < 1) {
      this.door.open = Math.min(1, this.door.open + dt / (this.level.source.drain ? RULES.lid : 2.2));
      if (this.door.open >= 0.8) this.terrain.doorShut = false;
      if (this.door.open >= 1 && this.level.source.escape) { this.sealed = true; seal(this); }
    }
    if (this.suit.dead) {
      this.status = 'dead';
      this.events.push({ type: 'dead' });
    } else if (this.ending || this.left || (this.escape && this.escape.home > REST) || (!this.level.inside && !this.level.source.escape && this.distance(this.exit) < (this.level.source.arrive ? 9 : 1.6) && (!this.level.source.drain || this.door.open >= 1))) {
      this.status = 'won';
      this.events.push({ type: 'won' });
    }
  }

  /** The answers that can be chosen now. */
  get answers(): string[] { return this.question && this.question.opens <= 0 ? this.question.answers : []; }

  /** Whoever says nothing has answered too, after a while. */
  private reply(dt: number, c: Controls): Controls {
    const q = this.question;
    if (!q) return c;
    if (q.opens > 0) { q.opens -= dt; return c; }
    if (!this.voiced) q.left -= dt;
    const chosen = c.pick > 0 ? q.answers[c.pick - 1] : undefined;
    if (chosen) this.events.push({ type: 'answer', text: chosen });
    if (chosen || q.left <= 0) this.question = null;
    return { ...c, pick: 0 };
  }

  private updateLamp(c: Controls): void {
    // Right after a short circuit the lamp of the suit is dead, too, and no button helps.
    if (this.tasks && blackout(this)) { this.stunned ||= this.lamp; this.lamp = false; return; }
    if (this.stunned) { this.stunned = false; this.lamp = true; }
    const fails = !!this.level.source.tasks?.lampFails?.(this);
    // Once the player has switched it back on, it does not fail again.
    if (fails && this.lamp && this.lampFault !== 'mended') { this.lamp = false; this.lampFault = 'out'; }
    else if (!fails && this.lampFault === 'out') { this.lamp = true; this.lampFault = 'passed'; }
    if (!c.lamp) return;
    this.lamp = !this.lamp;
    if (this.lampFault === 'out') this.lampFault = 'mended';
    this.events.push({ type: 'lamp' });
  }

  private movePlayer(dt: number, c: Controls): void {
    const length = Math.max(1, Math.hypot(c.forward, c.strafe));
    const f = c.forward / length, s = c.strafe / length;
    // The weapon cannot be aimed at a run. In an act and with a camera the fire button means something else.
    this.aiming = c.fire && !this.act && !unarmed(this) ? RULES.aim.hold : Math.max(0, this.aiming - dt);
    this.sprinting = c.sprint && f > 0 && this.suit.powered && !this.slip && !this.aiming;
    this.raising = this.sprinting ? RULES.aim.raise : Math.max(0, this.raising - dt);
    const speed = (this.act?.pace(c) ?? (this.sprinting ? (this.escape ? RULES.flee : RULES.sprint) : RULES.walk)) * (this.depth > RULES.deep ? RULES.wade : 1) * (this.slip ? SLIP.pace : 1) * this.burden;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const dx = (-sin * f + cos * s) * speed * dt;
    const dz = (-cos * f - sin * s) * speed * dt;
    const from = { x: this.x, z: this.z };
    this.leap(dt, c.jump);
    const to = this.glide(dx, dz);
    this.x = to.x;
    this.z = to.z;
    const moved = Math.hypot(to.x - from.x, to.z - from.z);
    this.speed = moved / dt;
    if (this.burning) this.lit += dt;
    else { if (this.lit > 3) this.spared = true; this.lit = 0; }
    this.still = this.speed < 0.2 ? this.still + dt : 0;
    this.stand(dt);
    // The town pays for the way out.
    if (this.sprinting && moved > 0 && !this.escape) this.suit.drain(RULES.run * dt);
    if (this.airborne) return;
    const before = Math.floor(this.gait);
    this.gait += moved / (this.sprinting ? RULES.stride.sprint : RULES.stride.walk);
    if (Math.floor(this.gait) > before) {
      this.events.push({ type: 'step' });
      this.noise(this, this.sprinting ? RULES.loud.sprint : RULES.loud.walk);
    }
  }

  /** Takes the player along on something that moves, `up` metres above the floor. */
  carry(x: number, z: number, up: number): void {
    this.x = x;
    this.z = z;
    this.floor = this.terrain.floorAt(x, z, this.y);
    this.y += Math.max(-0.1, Math.min(0.1, this.floor + up - this.y));
    this.speed = this.drop = this.wish = this.still = 0;
    this.sprinting = this.airborne = this.perched = false;
    this.push = { x: 0, z: 0 };
  }

  /** Depth of the water the player stands in. Opening the sluice lets most of it out. */
  get depth(): number {
    const room = this.level.inside?.roomAt(this.x, this.z);
    return (room?.water ?? 0) + (room?.flood ?? 0) * (1 - this.door.open);
  }

  /** Takes over what was carried in the chapter before, wherever that is more. The rounds of the pistol are rare, so a new chapter brings none. */
  outfit(arms: Belt, shield = 0, kits = 0): void {
    this.suit.kits = Math.max(this.suit.kits, kits);
    this.suit.shield = Math.max(this.suit.shield, shield);
    for (const id of WEAPONS) {
      const mine = this.arms[id], had = arms[id];
      if (!had.owned) continue;
      if (id === 'eagle') { Object.assign(mine, had); continue; }
      Object.assign(mine, { owned: true, magazine: mine.owned ? Math.max(mine.magazine, had.magazine) : had.magazine, reserve: Math.max(mine.reserve, had.reserve) });
    }
  }

  /** Thrown into the air by the player's own legs, `up` metres per second. */
  spring(up: number): void {
    if (this.airborne) return;
    if (!this.perched) this.floor = this.terrain.floorAt(this.x, this.z, this.y);
    this.airborne = true;
    this.drop = -up;
    this.events.push({ type: 'jump' });
  }

  /** Thrown up by something else, even out of a jump, and on in the direction of the last steps. */
  launch(up: number, on: number): void {
    if (this.trolley?.riding || this.ride) return;
    if (!this.airborne && !this.perched) this.floor = this.terrain.floorAt(this.x, this.z, this.y);
    this.airborne = true;
    this.perched = false;
    this.drop = -up;
    const { x, z } = this.drift, v = Math.hypot(x, z);
    if (v > 0.5) this.shove(x / v, z / v, on);
  }

  private leap(dt: number, wanted: boolean): void {
    this.wish = wanted ? RULES.eager : Math.max(0, this.wish - dt);
    if (!this.wish || this.airborne) return;
    this.wish = 0;
    if (!this.perched) this.floor = this.terrain.floorAt(this.x, this.z, this.y);
    this.airborne = true;
    this.drop = -Math.sqrt(2 * RULES.gravity * RULES.jump);
    this.events.push({ type: 'jump' });
  }

  /** The floor that walls are measured from. A jump does not raise it, so what cannot be walked over cannot be jumped over. */
  private get footing(): number { return Math.min(this.y, Math.max(this.floor, this.terrain.floorAt(this.x, this.z, this.y))); }
  private get aloft(): Aloft { return { y: this.y, last: this.floor, below: this.terrain.floorAt(this.x, this.z, this.y), most: this.terrain.ceilingAt(this.x, this.z, RULES.radius, this.footing) - HEAD }; }

  /** Where a step takes the player, on foot or in the air. */
  glide(dx: number, dz: number): { x: number; z: number } {
    const up = this.airborne || this.perched;
    return this.terrain.move(this.x, this.z, dx, dz, RULES.radius, up ? this.footing : this.y, up ? this.aloft : undefined);
  }

  /** Follows the floor up and down, falls where it ends, and lands on it or on something low. */
  private stand(dt: number): void {
    const ground = this.terrain.floorAt(this.x, this.z, this.y), aloft = this.airborne || this.perched ? this.aloft : null;
    const perch = aloft && this.terrain.perchAt(this.x, this.z, RULES.radius, aloft), on = perch && perch.y > ground ? perch : null;
    const floor = on?.y ?? ground;
    if (!this.airborne && floor > this.y - RULES.step) {
      this.y += (floor - this.y) * Math.min(1, dt * 12);
      this.perched = !!on;
      if (!on) this.floor = ground;
      if (on?.off) ({ x: this.x, z: this.z } = this.glide(on.off[0] * RULES.slip * dt, on.off[1] * RULES.slip * dt));
      return;
    }
    this.airborne = true;
    this.perched = false;
    const before = this.y;
    this.drop += RULES.gravity * dt;
    this.y -= this.drop * dt;
    if (this.drop < 0) {
      if (aloft && this.y > aloft.most) { this.y = Math.max(ground, Math.min(before, aloft.most)); this.drop = 0; }
      this.y = Math.max(this.y, ground);
      return;
    }
    if (this.y > floor) return;
    // The last bit up onto a ledge is a step, not a jolt.
    if (!on || before >= floor) this.y = floor;
    const hard = this.drop;
    this.drop = 0;
    this.airborne = false;
    this.perched = !!on;
    if (!on) this.floor = ground;
    if (hard > 6.5) this.events.push({ type: 'landed' });
    else if (hard > 2) this.events.push({ type: 'touchdown' });
    if (hard > 2) this.noise(this, RULES.loud.sprint);
    // The suit takes a fall of one storey. More than that hurts.
    if (hard > 10.5) { this.suit.hurt((hard - 10.5) * 9); this.events.push({ type: 'hurt' }); }
  }

  /** Steps over the edge of a hole. */
  private fallIn(): void {
    const link = this.level.inside?.plan.links.find((l) => l.kind === 'drop' && this.distance({ x: l.at[0], z: l.at[1] }) < l.r - 0.15);
    if (link) this.leave(link);
  }

  /** Rides a hoist to another height. */
  board([x, z]: [number, number], to: number): void { this.leave({ kind: 'hoist', at: [x, z], r: 0, to: [x, z], from: this.y, down: to }); }

  leave(link: Link): void {
    this.ride = { link, time: 0, from: { x: this.x, y: this.y, z: this.z } };
    this.speed = this.drop = this.wish = 0;
    this.sprinting = this.airborne = this.perched = false;
    if (link.kind !== 'lift') this.events.push({ type: link.kind === 'climb' ? 'climb' : link.kind === 'hoist' ? 'hoist' : 'fall' });
  }

  /** Stands on a hoist that moves, slowly at first and at the end. */
  private rise(dt: number): void {
    const { link: { at, down }, from } = this.ride!, all = Math.abs(down - from.y) / LIFT_SPEED + 1, k = Math.min(1, (this.ride!.time += dt) / all), near = Math.min(1, this.ride!.time * 2);
    this.y = from.y + (down - from.y) * k * k * (3 - 2 * k);
    this.x = from.x + (at[0] - from.x) * near;
    this.z = from.z + (at[1] - from.z) * near;
    if (k < 1) return;
    this.y = down;
    this.ride = null;
  }

  /** Seconds that a lift is on its way. */
  private span({ link, from }: NonNullable<World['ride']>): number { return Math.abs(link.down - from.y) / RULES.liftSpeed; }

  /** Climbs, falls or rides to another floor. */
  private travel(dt: number): void {
    if (this.ride!.link.kind === 'lift') { this.descend(dt); return; }
    if (this.ride!.link.kind === 'hoist') { this.rise(dt); return; }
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

  /** In a lift nothing seems to move. Half way down one cabin takes the place of the other. */
  private descend(dt: number): void {
    const ride = this.ride!, { link: { at, to, down }, from } = ride, all = this.span(ride);
    ride.time += dt;
    if (ride.time > all / 2 && this.y !== down) { this.x = from.x + to[0] - at[0]; this.z = from.z + to[1] - at[1]; this.y = down; }
    if (ride.time < all) return;
    this.ride = null;
    setGates(this);
    this.checkpoints();
  }

  /** Tells the blind ones where something was loud. */
  noise(p: { x: number; z: number }, reach: number): void {
    // Nothing that lives in the water comes near the doctor.
    if (friendAlive(this)) return;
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
    if (this.reached >= (plan.waits ?? 0)) night.timer -= dt;
    this.flashing = Math.max(0, this.flashing - dt);
    if (night.phase === 'dark' && night.count === 0 && !plan.stays && !this.flashing) { night.phase = 'day'; night.timer = plan.first * 0.6; }
    else if (night.timer <= 0 && night.phase === 'day' && !night.count && this.flashes < (plan.flashes?.length ?? 0)) {
      // The night shows through for a moment, before it comes for the first time.
      this.flashing = night.timer = plan.flashes![this.flashes++];
      night.phase = 'dark';
      this.look = 0;
      this.events.push({ type: 'flash' });
    } else if (night.timer <= 0) {
      if (night.phase === 'day') { night.phase = 'siren'; night.timer = plan.siren; this.events.push({ type: 'siren' }); }
      else if (night.phase === 'siren') this.fallDark(plan.dark);
      else { night.phase = 'day'; night.timer = plan.day; this.events.push({ type: 'day' }); }
    }
    this.look -= dt;
    if (this.level.source.plant) this.terrain.domeShut = !this.dark;
    if (this.look > 0) return;
    this.look = 0.1;
    const { x, z } = this, { domeShut } = this.terrain;
    // The dome throws no shadow on a night when it was not built yet.
    this.terrain.domeShut = false;
    this.shaded = !this.terrain.canSee(x, this.y + 1.2, z, plan.at[0], this.level.ground.at(...plan.at) + plan.y, plan.at[1]);
    this.terrain.domeShut = domeShut;
  }

  private fallDark(seconds: number): void {
    this.terrain.domeShut = false;
    this.night = { phase: 'dark', timer: seconds, count: this.night!.count + 1 };
    this.look = 0;
    this.events.push({ type: 'night' });
  }

  private use(): void {
    const target = this.usable;
    if (target === 'act') this.act!.use();
    else if (target === 'friend') useFriend(this);
    else if (target === 'stash') search(this);
    else if (target === 'switch') flip(this);
    else if (target === 'box') wakeTown(this);
    else if (target === 'artefact') {
      this.artefact.taken = true;
      this.events.push({ type: this.level.source.button ? 'button' : 'artefact' });
      if (this.level.source.button && !this.level.source.settling) { this.door.opening = true; this.events.push({ type: 'doorOpen' }); }
      for (const [x, z] of this.level.source.ambush) this.spawn(x, z).state = 'chase';
      for (const [x, z] of this.level.source.khortAmbush ?? []) this.spawn(x, z, 'khort').state = 'chase';
      for (const [x, z] of this.level.source.leshyAmbush ?? []) this.spawn(x, z, 'leshy').state = 'chase';
      for (const [x, z] of this.level.source.hagAmbush ?? []) this.spawn(x, z, 'hag').state = 'chase';
      for (const kind of BEASTS) for (const [x, z] of this.level.source.beastAmbush?.[kind] ?? []) this.spawn(x, z, kind).state = 'chase';
      // The Minute holds the night, which then no longer ends.
      const plan = this.level.source.night;
      if (plan) this.fallDark(plan.stays ? plan.dark : Infinity);
    } else if (target === 'climb') {
      this.leave(this.ladder!);
    } else if (target === 'give') {
      this.ending = 'give';
    } else if (target === 'out') {
      this.left = true;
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
    } else if (target === 'device') {
      handy(this)!.run();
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
    this.swapping = Math.max(0, this.swapping - dt);
    const cloth = this.arms.skatert;
    if (cloth.owned && cloth.magazine < ARMS.skatert.magazine && (this.laying += dt) >= FOLD.again) { this.laying = 0; cloth.magazine++; }
    if (c.pick) { const id = WEAPONS[c.pick - 1]; if (id) this.take(id); } else if (c.swap && this.nextWeapon) this.take(this.nextWeapon);
    const arm = ARMS[this.weapon];
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        this.reloading = 0;
        const n = Math.min(arm.magazine - this.magazine, this.reserve);
        this.magazine += n;
        this.reserve -= n;
        this.events.push({ type: 'reloaded' });
      }
    }
    // A short press while the weapon comes up still counts, as soon as it is up.
    const pulled = c.fire || this.early, fire = pulled && this.raising <= 0;
    this.early = pulled && !fire && !this.reloading && !this.swapping;
    const wantsReload = c.reload || (fire && this.magazine === 0);
    if (wantsReload && !this.reloading && !this.swapping && this.magazine < arm.magazine && this.reserve > 0) {
      this.reloading = arm.reload;
      this.events.push({ type: 'reload' });
    }
    if (fire && this.fireDelay <= 0 && !this.reloading && !this.swapping) {
      this.fireDelay = arm.delay;
      if (this.magazine > 0) this.shoot();
      else {
        this.fireDelay = 0.34;
        this.events.push({ type: 'dry' });
        // Nothing left for this one, so the hand goes to the next.
        if (this.nextWeapon) this.take(this.nextWeapon);
      }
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
    const { weapon, aim: d } = this, arm = ARMS[weapon], from = { x: this.x, y: this.y + RULES.eye, z: this.z };
    if (weapon === 'gvozd' || weapon === 'eagle') {
      const { trace, victim, head } = this.trace(from, d);
      this.events.push({ type: 'shot', weapon, from, traces: [trace] });
      if (victim) this.wound(victim, arm.damage * (head ? 2 : 1), trace.to);
    } else if (weapon === 'kuvalda') this.scatter(from, d);
    else if (weapon === 'groza') this.arc(from, d);
    else if (weapon === 'skatert') this.fold(from, d);
    else {
      const id = this.nextId++, { speed } = JAR;
      this.jars.push({ id, x: from.x + d.x * 0.5, y: from.y - 0.25, z: from.z + d.z * 0.5, vx: d.x * speed, vy: d.y * speed + 3, vz: d.z * speed, open: false, timer: 5 });
      this.events.push({ type: 'lob' });
    }
    this.noise(this, arm.loud);
    for (const m of this.monsters) if (m.kind !== 'vodyanoy' && !m.bond && m.state === 'idle' && !m.mood && this.hears(m)) this.wake(m);
  }

  /** Follows a shot to the first thing in its way. */
  private trace(from: Point, d: Point, max = 120, wide = 0, except?: Set<Monster>): { trace: Trace; victim: Monster | null; head: boolean; range: number } {
    const wall = this.terrain.raycast(from.x, from.y, from.z, d.x, d.y, d.z, max);
    let range = wall ? wall.t : max, victim: Monster | null = null, head = false;
    for (const m of this.monsters) {
      if (m.state === 'dead' || except?.has(m)) continue;
      const help = wide + this.aimHelp * Math.min(40, this.distance(m));
      if (m.kind === 'khort') {
        const hit = rayKhort(from, d, m, help);
        if (hit && hit.t < range) { range = hit.t; victim = m; head = hit.head; }
        continue;
      }
      const t = rayCylinder(from, d, m, (isFriend(m.kind) ? PERSON[m.kind].radius : isBeast(m.kind) ? BODY[m.kind].radius : m.kind === 'vodyanoy' ? 0.7 : 0.55) + help, heightOf(m, this.risen(m)));
      if (t !== null && t < range) { range = t; victim = m; }
    }
    const to = { x: from.x + d.x * range, y: from.y + d.y * range, z: from.z + d.z * range };
    if (victim && victim.kind !== 'khort') {
      const top = isFriend(victim.kind) ? PERSON[victim.kind].head : isBeast(victim.kind) ? BODY[victim.kind].head : !this.risen(victim) ? 0 : 0.55;
      head = to.y - victim.y > heightOf(victim, this.risen(victim)) - top;
    }
    const normal = wall && !victim ? { x: wall.nx, y: wall.ny, z: wall.nz } : { x: -d.x, y: -d.y, z: -d.z };
    return { trace: { to, hit: victim ? 'monster' : wall ? 'wall' : 'none', normal }, victim, head, range };
  }

  /** Hurts a creature with something shot at it. */
  private wound(m: Monster, amount: number, at: Point, stagger = true): void {
    const k = soften(m, this);
    if (k < 1) this.events.push({ type: 'clang', at });
    this.damageMonster(m, amount * k, stagger, false, at);
  }

  private scatter(from: Point, d: Point): void {
    const traces: Trace[] = [], hurt = new Map<Monster, { amount: number; at: Point }>();
    // Across and up, seen from the shooter.
    const across = { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) }, sp = Math.sin(this.pitch), up = { x: Math.sin(this.yaw) * sp, y: Math.cos(this.pitch), z: Math.cos(this.yaw) * sp };
    for (let i = 0; i < PELLETS; i++) {
      // One straight on and the rest in a ring, so that luck does not decide a fight.
      const a = i * 2.4 + this.random(), r = Math.sqrt(i / (PELLETS - 1)) * SCATTER.angle, u = Math.cos(a) * r, v = Math.sin(a) * r;
      const x = d.x + across.x * u + up.x * v, y = d.y + up.y * v, z = d.z + across.z * u + up.z * v, l = Math.hypot(x, y, z);
      const { trace, victim, head, range } = this.trace(from, { x: x / l, y: y / l, z: z / l }, 60);
      traces.push(trace);
      if (!victim) continue;
      const force = Math.max(0.15, 1 - Math.max(0, range - SCATTER.near) / (SCATTER.far - SCATTER.near));
      const sum = hurt.get(victim) ?? { amount: 0, at: trace.to };
      sum.amount += ARMS.kuvalda.damage * force * (head ? 1.5 : 1);
      hurt.set(victim, sum);
    }
    this.events.push({ type: 'shot', weapon: 'kuvalda', from, traces });
    for (const [m, { amount, at }] of hurt) {
      this.wound(m, amount, at);
      // The blow throws light creatures back.
      const push = m.kind === 'taras' || m.kind === 'oksana' || m.kind === 'volot' || m.kind === 'leshy' || m.kind === 'vodyanoy' ? 0 : Math.min(1.6, amount / 45), l = this.distance(m) || 1;
      const to = this.terrain.move(m.x, m.z, ((m.x - this.x) / l) * push, ((m.z - this.z) / l) * push, 0.5, m.y);
      if (push && !this.level.inside?.isPit(to.x, to.z)) { m.x = to.x; m.z = to.z; }
    }
  }

  /** Takes away a line of the world, and whatever stands in it. Neither concrete skin nor another body stops it; a wall does. */
  private fold(from: Point, d: Point): void {
    const gone: Point[] = [], done = new Set<Monster>();
    for (;;) {
      const { trace, victim } = this.trace(from, d, FOLD.reach, FOLD.wide, done);
      if (!victim) { this.events.push({ type: 'fold', from, to: trace.to, gone }); break; }
      done.add(victim);
      gone.push({ x: victim.x, y: victim.y + heightOf(victim, this.risen(victim)) * 0.5, z: victim.z });
      this.damageMonster(victim, ARMS.skatert.damage, true);
    }
  }

  private arc(from: Point, d: Point): void {
    const middle = (m: Monster): Point => ({ x: m.x, y: m.y + heightOf(m, this.risen(m)) * 0.6, z: m.z });
    const path: Point[] = [{ x: from.x, y: from.y, z: from.z }], done = new Set<Monster>();
    let damage = ARMS.groza.damage;
    for (let i = 0; i <= ARC.jumps; i++) {
      const at = path[path.length - 1];
      let best: Monster | null = null, least = Infinity;
      for (const m of this.monsters) {
        if (m.state === 'dead' || done.has(m) || !this.risen(m)) continue;
        const p = middle(m), dx = p.x - at.x, dy = p.y - at.y, dz = p.z - at.z, l = Math.hypot(dx, dy, dz) || 1;
        // The first jump needs aim, the others only something near.
        const off = i ? 0 : Math.acos(Math.min(1, (dx * d.x + dy * d.y + dz * d.z) / l));
        if (l > (i ? ARC.jump : ARC.reach) || off > ARC.angle + 0.6 / l) continue;
        const cost = l * (1 + off * 6);
        if (cost < least && this.terrain.canSee(at.x, at.y, at.z, p.x, p.y, p.z)) { least = cost; best = m; }
      }
      if (!best) break;
      done.add(best);
      path.push(middle(best));
      // Water carries it.
      const wet = best.kind === 'vodyanoy' ? 2.2 : 1;
      this.damageMonster(best, damage * wet, false, true);
      damage *= ARC.loss;
    }
    if (!done.size) {
      const { trace } = this.trace(from, d, ARC.reach * 0.6);
      path.push(trace.to);
    }
    this.events.push({ type: 'arc', path, struck: done.size > 0 });
  }

  /** Jars fly in a bow, and open where they land. */
  private updateJars(dt: number): void {
    for (const j of this.jars) {
      j.timer -= dt;
      if (!j.open) {
        j.vy -= 14 * dt;
        const v = Math.hypot(j.vx, j.vy, j.vz), d = { x: j.vx / v, y: j.vy / v, z: j.vz / v };
        const { trace, victim, range } = this.trace(j, d, v * dt);
        if (!victim && trace.hit === 'none') { j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt; if (j.timer > 0) continue; }
        else { const k = Math.max(0, range - 0.3); j.x += d.x * k; j.z += d.z * k; j.y += d.y * k; }
        j.open = true;
        j.timer = JAR.open;
        this.events.push({ type: 'jarOpen', at: { x: j.x, y: j.y, z: j.z } });
        continue;
      }
      const reach = (p: { x: number; y: number; z: number }) => (Math.abs(p.y - j.y) > 9 ? Infinity : Math.hypot(p.x - j.x, p.z - j.z));
      for (const m of this.monsters) {
        const d = reach(m);
        if (m.state === 'dead' || d > JAR.pull || d < 0.2) continue;
        const step = Math.min(d, JAR.strength * (m.kind === 'volot' || m.kind === 'leshy' ? 0.35 : m.kind === 'taras' || m.kind === 'oksana' ? 0.15 : 1) * dt);
        const to = this.terrain.move(m.x, m.z, ((j.x - m.x) / d) * step, ((j.z - m.z) / d) * step, 0.4, m.y);
        if (!this.level.inside?.isPit(to.x, to.z)) { m.x = to.x; m.z = to.z; }
        if (m.kind === 'nav') m.y += Math.max(-step, Math.min(step, j.y - m.y));
      }
      if (j.timer > 0) continue;
      const at = { x: j.x, y: j.y, z: j.z };
      this.events.push({ type: 'jarCrush', at });
      this.noise(j, RULES.loud.crush);
      for (const m of this.monsters) if (m.state !== 'dead' && reach(m) < JAR.crush) this.damageMonster(m, ARMS.samovar.damage, true);
      if (reach(this) < JAR.crush) this.hurtPlayer(JAR.self);
    }
    remove(this.jars, (j) => j.open && j.timer <= 0);
  }

  /** A shot wakes whatever can get here, behind walls and on other floors too. */
  private hears(m: Monster): boolean { return this.distance(m) < RULES.shot && (this.distance(m) < 24 || !!this.wayFrom(m)); }

  wake(m: Monster): void {
    if (m.bond) { rouse(this, m); return; }
    m.state = 'chase';
    if (m.kind === 'khort') {
      // One howls, and the whole pack comes.
      this.events.push({ type: 'howl', at: { x: m.x, y: m.y + 1, z: m.z } });
      for (const o of this.monsters) {
        if (o.kind !== 'khort' || o.state !== 'idle' || o.mood || Math.hypot(o.x - m.x, o.z - m.z) > RULES.khortCall || Math.abs(o.y - m.y) > 6) continue;
        o.state = 'chase';
        o.cooldown = 0.4 + this.random() * 1.4;
      }
    }
    if (m.kind === 'hag') this.events.push({ type: 'wail', at: { x: m.x, y: m.y + 2, z: m.z } });
    if (m.kind === 'nav') {
      // They all take off together.
      for (const o of this.monsters) if (o.kind === 'nav' && (o === m || (o.state === 'idle' && Math.hypot(o.x - m.x, o.z - m.z) < 20))) { o.state = 'chase'; o.cooldown = 1.6 + this.random() * 3; }
      this.events.push({ type: 'flap', at: { x: m.x, y: m.y + 1, z: m.z } });
    }
    if (m.kind === 'kikimora') this.events.push({ type: 'chitter', at: { x: m.x, y: m.y + 1, z: m.z } });
    if (m.kind === 'anchutka') this.events.push({ type: 'giggle', at: { x: m.x, y: m.y + 0.6, z: m.z } });
    if (m.kind === 'volot') { m.cooldown = 1; this.events.push({ type: 'roar', at: { x: m.x, y: m.y + 2, z: m.z } }); }
    // A leshy gives no sign that it has noticed anyone.
    if (m.kind === 'likho') this.events.push({ type: 'alert', at: { x: m.x, y: m.y + 2, z: m.z } });
  }

  /** `steady` damage comes many times a second, so the creature cries out only now and then. */
  damageMonster(m: Monster, amount: number, stagger: boolean, steady = false, hit?: Point): void {
    if (m.state === 'dead') return;
    if (m.bond) {
      const left = bear(this, m, amount, hit);
      if (hit && m.kind === 'taras' && left < amount * 0.8) this.events.push({ type: 'clang', at: hit });
      amount = left;
      stagger = false;
    }
    m.hp -= amount;
    const at = { x: m.x, y: m.y + 1.4, z: m.z };
    if (m.hp <= 0) {
      m.state = 'dead';
      m.timer = 0;
      m.moving = false;
      this.kills++;
      if (!isFriend(m.kind)) this.events.push({ type: 'monsterDead', kind: m.kind, at });
      if (isFriend(m.kind)) {
        const { kind } = m;
        this.hazards = [];
        for (const wall of [...this.walls]) this.raze(wall);
        if (!this.laid.includes(kind)) this.laid.push(kind);
        this.events.push({ type: 'friend', who: kind, what: 'rest', at });
      }
      if (m.kind === 'anchutka') burst(this, m);
      bury(this, m);
    } else {
      if (stagger && m.kind !== 'leshy' && m.kind !== 'volot' && !(m.kind === 'anchutka' && m.state === 'attack')) { m.state = 'stagger'; m.timer = 0.28; }
      if (!steady || this.random() < 0.12) this.events.push(m.kind === 'khort' ? { type: 'yelp', at } : { type: 'monsterHurt', kind: m.kind, at });
    }
  }

  /** Hurts the player, whatever did it. */
  hurtPlayer(amount: number): void {
    this.suit.hurt(amount);
    this.events.push({ type: 'hurt' });
  }

  /** A blow from a creature. */
  strike(m: Monster, damage: number, up = 1): void {
    this.hurtPlayer(damage * (this.ringing ? RULES.harder : 1));
    this.events.push({ type: 'strike', at: { x: m.x, y: m.y + up, z: m.z } });
  }

  private push = { x: 0, z: 0 };
  /** Throws the player back, `speed` in metres per second. */
  shove(x: number, z: number, speed: number): void { this.push = { x: x * speed, z: z * speed }; }
  private slide(dt: number): void {
    const { push } = this;
    if (Math.hypot(push.x, push.z) < 0.3) return;
    const to = this.glide(push.x * dt, push.z * dt);
    if (!this.level.inside?.isPit(to.x, to.z)) { this.x = to.x; this.z = to.z; }
    const k = Math.exp(-5 * dt);
    this.push = { x: push.x * k, z: push.z * k };
  }

  /** Taras puts up a low wall, and it falls down again. */
  raise(wall: Wall): void {
    this.walls.push(wall);
    this.standing.set(wall.id, this.terrain.throwUp(wall.x, wall.z, wall.y, wall.turn, wall.long, TARAS.wall));
  }
  raze(wall: Wall): void {
    const { thrown } = this.terrain, at = thrown.findIndex((s) => s === this.standing.get(wall.id));
    if (at >= 0) thrown.splice(at, 1);
    this.standing.delete(wall.id);
    this.walls = this.walls.filter((o) => o !== wall);
    this.events.push({ type: 'friend', who: 'taras', what: 'rubble', at: { x: wall.x, y: wall.y + 0.4, z: wall.z } });
  }

  /** The next place on a creature's way to the player. */
  wayFrom(m: Monster): { x: number; z: number } | null { return this.terrain.nextStep(m.x, m.z, this.toPlayer, m.y); }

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

  /** High enough to pass over an anomaly. */
  flies(m: Monster): boolean { return m.kind === 'nav' && m.y > this.terrain.floorAt(m.x, m.z, m.y) + 3; }

  private updateMonsters(dt: number): void {
    this.burden = 1;
    const parley = !!talking(this);
    this.blinded = Math.max(0, this.blinded - dt);
    for (const m of this.monsters) {
      m.timer += m.state === 'dead' ? dt : -dt;
      if (m.state === 'dead') {
        if (m.kind === 'nav') m.y = Math.max(this.terrain.floorAt(m.x, m.z, m.y), m.y - 10 * m.timer * dt);
        continue;
      }
      m.moving = false;
      m.cooldown -= dt;
      const d = this.distance(m);
      if (this.act) { this.act.mind(m, d, dt); continue; }
      if (m.bond) { mindFriend(this, m, d, dt); continue; }
      // Everything else waits while two people talk.
      if (parley) continue;
      if (m.mood) { this.linger(m, d, dt); continue; }
      if (!this.risen(m) && !(m.cellar !== undefined && m.state === 'idle')) {
        if (m.state === 'attack') m.state = 'chase';
        continue;
      }
      if (m.kind === 'vodyanoy') { this.swim(m, d, dt); continue; }
      const eye = m.y + (m.kind === 'khort' ? 1.1 : m.kind === 'volot' ? 2.4 : isBeast(m.kind) ? 0.8 : 2);
      const sees = d < 32 && this.terrain.canSee(m.x, eye, m.z, this.x, this.y + 1.6, this.z);

      if (m.state === 'idle') {
        if (sees && d < (m.cellar === undefined ? 24 : 9)) this.wake(m);
        continue;
      }
      if (m.state === 'stagger') {
        if (m.timer <= 0) m.state = 'chase';
        continue;
      }
      if (isBeast(m.kind)) { hunt(this, m, d, sees, dt); continue; }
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
          if (d < 2.7 && sees) this.strike(m, 18, eye - m.y);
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
      const target = sees ? this : this.terrain.nextStep(m.x, m.z, this.toPlayer, m.y);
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
      } else if (this.random() < dt * 0.22) this.events.push({ type: 'growl', kind: m.kind, at: { x: m.x, y: eye, z: m.z } });
    }
  }

  /** A creature that does not hunt: a shy one keeps its distance, a calm one looks east until it has to run. */
  private linger(m: Monster, d: number, dt: number): void {
    if (m.state === 'stagger' && m.timer > 0) return;
    m.state = 'idle';
    const floor = this.terrain.floorAt(m.x, m.z, m.y), [rx, rz] = this.level.source.reactor;
    m.y += Math.max(-9 * dt, Math.min(9 * dt, floor - m.y));
    let dx = 0, dz = 0, speed = 0;
    if (m.mood === 'shy') {
      // It goes on running for a while, or it would tremble at the edge of its distance.
      if (d < RULES.shy.near || m.hp < m.full) m.timer = 2.4;
      if (m.timer > 0 && d < RULES.shy.far) { dx = (m.x - this.x) / (d || 1); dz = (m.z - this.z) / (d || 1); ({ speed } = RULES.shy); }
    } else if (m.kind !== 'hag' && this.escape && this.escape.home < 0 && this.escape.clock > 9 + (m.id % 5)) {
      dx = m.x - rx; dz = m.z - rz;
      const l = Math.hypot(dx, dz) || 1, veer = ((m.id % 7) - 3) * 0.12;
      [dx, dz] = [dx / l - (dz / l) * veer, dz / l + (dx / l) * veer];
      speed = m.kind === 'khort' ? RULES.khortSpeed : RULES.monsterSpeed + 1;
    }
    if (speed) {
      const to = this.terrain.move(m.x, m.z, dx * speed * dt, dz * speed * dt, 0.5, m.y);
      m.x = to.x; m.z = to.z;
      m.moving = true;
      m.yaw = turn(m.yaw, Math.atan2(-dx, -dz), 8 * dt);
    } else if (m.kind === 'hag') {
      if (this.known || (d < 13 && this.terrain.canSee(m.x, m.y + 1.5, m.z, this.x, this.y + 1.6, this.z))) this.known += dt;
      if (this.known) m.yaw = turn(m.yaw, Math.atan2(-(this.x - m.x), -(this.z - m.z)), 3 * dt);
    } else if (m.mood === 'calm') m.yaw = turn(m.yaw, Math.atan2(-(rx - m.x), -(rz - m.z)), 1.6 * dt);
    else if (d < 70) m.yaw = turn(m.yaw, Math.atan2(-(this.x - m.x), -(this.z - m.z)), 3 * dt);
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
      if (d < 1.9 && off < 0.8 && sees) this.strike(m, 12);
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
    if (this.random() < dt * 0.5) this.events.push({ type: 'growl', kind: m.kind, at: { x: m.x, y: m.y + 1, z: m.z } });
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
      if (d < 2.6 && touches) this.strike(m, 24, at.y - m.y);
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

  /** After the fall nobody climbs out of the crater before the suit has enough power. */
  get grounded(): boolean {
    const { crater, at } = this.level.source.start;
    return this.flat && !!crater && Math.hypot(this.x - at[0], this.z - at[1]) < CRATER.r;
  }
  /** Whether the suit gets its power back because the player stands still. */
  get resting(): boolean { return this.still > RULES.rest && this.suit.power < 100; }

  /** Whether the Omni-Charge was taken in this very chapter, and is not in its lead box yet. */
  private get stone(): boolean { return this.artefact.taken && !this.level.source.carried; }
  /** What the Omni-Charge gives the suit in a second, standing or moving. */
  private get stream(): number {
    return this.level.source.carried?.power ?? (this.stone ? 2.5 : 0);
  }
  /** Whether the power goes up at the moment, for whatever reason. */
  get charging(): boolean { return this.resting || (this.suit.power < 100 && this.stream > (this.sprinting ? RULES.run : 0)); }

  /** Notices when the battery runs down. */
  private watchBattery(): void {
    const { power } = this.suit;
    if (power >= RULES.ready) this.flat = false;
    if (power >= RULES.battery.fine) this.warned = 'nothing';
    else if (power <= 0 && this.warned !== 'gone') { this.warned = 'gone'; this.events.push({ type: 'powerGone' }); }
    else if (power > 0 && power < RULES.battery.low && this.warned === 'nothing') { this.warned = 'low'; this.events.push({ type: 'powerLow' }); }
  }

  private updateSuit(dt: number, cloud = 0): void {
    this.watchBattery();
    if (this.resting) this.suit.charge((this.grounded ? RULES.crater : RULES.recharge) * dt);
    this.dose = this.doseAt(this.x, this.z) + cloud;
    // The artefact feeds the suit, and slowly poisons whoever wears it.
    const { carried, night } = this.level.source;
    if (night && this.burning) this.dose += this.artefact.taken ? night.held : night.rate;
    this.suit.charge(this.stream * dt);
    if (carried) this.dose += carried.dose;
    // Whoever has to carry it all the way to the factory gets no worse a day than somebody who climbs down at once.
    if (this.stone) this.dose += this.sealed ? 0.25 : 0.5;
    this.suit.irradiate(this.dose, dt);
    if (!this.act?.changed && this.suit.treat()) this.events.push({ type: 'healed' });

    let noise = Math.max(this.slip?.past ? 0.45 : 0, Math.min(0.75, this.dose / 8));
    for (const m of this.monsters) {
      if (m.state === 'dead' || m.mood || m.kind === 'leshy' || !this.risen(m) || Math.abs(m.y - this.y) > (this.level.inside ? 6 : 4)) continue;
      noise = Math.max(noise, 0.7 * (1 - this.distance(m) / 13));
    }
    noise = Math.max(noise, this.unrest * 0.8);
    this.interference += (noise - this.interference) * Math.min(1, dt * 4);
  }
}

const heightOf = (m: Monster, risen: boolean) =>
  (isFriend(m.kind) ? PERSON[m.kind].height : isBeast(m.kind) ? BODY[m.kind].height : m.kind === 'vodyanoy' ? (m.state === 'idle' ? RULES.sunkHeight : RULES.vodyanoyHeight) : m.kind === 'leshy' ? RULES.leshyHeight : m.kind === 'hag' ? (risen ? RULES.hagHeight : RULES.ashHeight) : RULES.monsterHeight);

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
