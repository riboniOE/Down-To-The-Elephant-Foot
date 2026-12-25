import { crumbles, peace, resumed } from './talk';
import { angleTo, apart, approach, between, face, go, settle } from './beasts';
import type { Monster, World } from './world';

interface Point { x: number; y: number; z: number }

/**
 * The six who went into the Zone with Vera. Each of them stands in one place of the whole game, and each has a way of its own
 * to fight, taken from what that person was good at. They know the number on the suit, and think that Vera has come back.
 */
export type Friend = 'pavel' | 'oksana' | 'marko' | 'taras' | 'nina' | 'doctor';
export const FRIENDS: Friend[] = ['pavel', 'oksana', 'marko', 'taras', 'nina', 'doctor'];
export const isFriend = (kind: string): kind is Friend => (FRIENDS as string[]).includes(kind);

/** Where one of them stands in a chapter. */
export interface FriendPlan {
  kind: Friend;
  at: [number, number];
  yaw: number;
  /** They are not there before this. */
  after?: (w: World) => boolean;
  /** From where they are recognised, in a place with less room. */
  reach?: number;
  /** Until then they take no notice of anybody who leaves them in peace, because something else is still being said. */
  busy?: (w: World) => boolean;
}

/** Strength, size of the target, and how much of the top counts as the head. */
export const PERSON: Record<Friend, { hp: number; height: number; radius: number; head: number }> = {
  pavel: { hp: 1100, height: 2.35, radius: 0.55, head: 0.5 },
  oksana: { hp: 1250, height: 3, radius: 0.6, head: 0.5 },
  marko: { hp: 1200, height: 2.2, radius: 0.55, head: 0.45 },
  taras: { hp: 1500, height: 3, radius: 1, head: 0 },
  nina: { hp: 1000, height: 2.4, radius: 0.55, head: 0.5 },
  doctor: { hp: 1200, height: 1.95, radius: 0.55, head: 0.4 },
};
/** No single shot may end what somebody has waited for so long: this part of the whole is the most that one can take. */
const MOST = 0.15;
/** From how far away they are recognised, outdoors and inside. After that they stand there until the player decides. */
export const MEET = { out: 20, inside: 15 };

export const PAVEL = { dark: 7.4, lit: 1.9, beam: 0.36, reach: 17, windup: 0.4, damage: 20, away: 1.7 };
export const OKSANA = { speed: 2.6, every: 3.2, still: 0.9, warn: 0.8, r: 1.25, damage: 17, windup: 0.65, sweep: 22, stems: 8 };
export const MARKO = { speed: 2.6, beat: 0.32, beats: 10, wave: 15, reach: 24, damage: 20, drain: 18, rest: 2.2, over: 0.3 };
export const TARAS = { speed: 2.4, build: 1, wall: 0.95, room: 3.4, stands: 8, windup: 0.9, charge: 12.5, run: 1.5, stun: 2.6, tired: 1.4, damage: 34, brick: 0.5, sore: 1.5 };
export const NINA = { speed: 1.1, aim: 1.15, pause: 1.7, look: 0.95, blind: 1.8, far: 16, close: 3.4, windup: 0.55, damage: 26, flinch: 140 };
export const DOCTOR = { speed: 2.3, angry: 4.2, voice: 16, slow: 0.58, drain: 5, tape: 150, silent: 2.4, damage: 15, rads: 6, windup: 0.6, heals: 2, below: 0.5, kneel: 2.8, gain: 260, flinch: 120 };

/** What a friend is doing besides the usual states of a creature. Plain values, so that a checkpoint can keep them. */
export interface Bond {
  home: Point & { yaw: number };
  /** When Sapper recognised them, and when they began to fight. Below zero before that. */
  met: number;
  roused: number;
  act: string;
  /** Seconds left of it. */
  clock: number;
  /** A count that belongs to it: beats, flashes, things healed. */
  n: number;
  /** What has been done to them during it. */
  hurt: number;
  /** They have no cover right now. */
  open: boolean;
  /** 0 to 1: Pavel in the light, or the charge in Nina's flash. */
  glare: number;
  /** What the tape recorder still holds out. */
  tape: number;
  /** The player is talking to them, and has asked these questions. */
  talks: boolean;
  /** What Sapper said last, and whether they have spoken first. */
  said: string;
  greeted?: boolean;
  /** Nina has already come nearer because of a spoiled picture. */
  near?: boolean;
  asked: number[];
  /** How far the player has come in helping them, or below zero; see talk.ts. */
  aid: number;
  /** What they miss, and the hole in the wall that it belongs to. */
  item?: Point;
  gap?: Point;
  /** They were helped, and are not dead but gone. */
  freed: boolean;
  way?: number;
}

/** Something a friend does to a place: a root that breaks out of it, or a ring that runs outwards from it. */
export interface Hazard extends Point { id: number; kind: 'root' | 'ring'; age: number; /** Seconds until it does harm, or how far it goes. */ at: number; done: boolean }
/** A low wall that Taras has thrown up. */
export interface Wall { id: number; x: number; z: number; y: number; turn: number; long: number; age: number; /** It stands until somebody tears it down, and one brick is missing in it. */ keeps?: boolean; /** The last brick is in it. */ whole?: boolean }

const bondOf = (m: Monster, yaw: number): Bond => ({ home: { x: m.x, y: m.y, z: m.z, yaw }, met: -1, roused: -1, act: '', clock: 0, n: 0, hurt: 0, open: false, glare: 0, tape: DOCTOR.tape, talks: false, said: '', asked: [], aid: -1, freed: false });

/** The friend of this chapter, once they are there. */
export const friendOf = (w: World): Monster | undefined => w.monsters.find((m) => m.bond);
/** For the story: whether they have been recognised, whether they are fighting, and whether it is over. */
export const found = (w: World): boolean => (friendOf(w)?.bond!.met ?? -1) >= 0;
export const fights = (w: World): boolean => { const m = friendOf(w); return !!m && m.state !== 'dead' && m.bond!.roused >= 0 && w.time - m.bond!.roused > 3.5; };
/** The friend of this chapter has been dead for more than some seconds. */
export const quietSince = (w: World, seconds: number): boolean => { const m = friendOf(w); return m?.state === 'dead' && m.timer > seconds; };
export const over = (w: World): boolean => quietSince(w, 1.4);

/** One of the six is fighting right now. */
export const friendAlive = (w: World): boolean => { const m = friendOf(w); return !!m && m.state !== 'dead' && m.bond!.roused >= 0; };

/** Lets the friend of this chapter come, if they are not there from the start. */
export function summon(w: World, begin = false): void {
  const plan = w.level.source.friend;
  if (!plan || friendOf(w) || (begin ? plan.after : !plan.after || !plan.after(w))) return;
  place(w, plan.kind, ...plan.at, plan.yaw);
}

export function place(w: World, kind: Friend, x: number, z: number, yaw: number): Monster {
  const m = w.spawn(x, z, kind);
  m.yaw = yaw;
  m.bond = bondOf(m, yaw);
  return m;
}

/** After a checkpoint whoever is still there stands in their old place, unhurt, and remembers what was said. */
export function settleDown(w: World): void {
  const m = friendOf(w);
  if (!m || m.state === 'dead') return;
  const { home, met, asked, said } = m.bond!;
  Object.assign(m, { x: home.x, y: home.y, z: home.z, yaw: home.yaw, hp: PERSON[m.kind as Friend].hp, state: 'idle', timer: 0, cooldown: 0 });
  m.bond = { ...bondOf(m, home.yaw), home, met: met < 0 ? -1 : w.time, asked, said: resumed(m.kind as Friend, said) };
}

/** `told`: they have said why, and nothing more needs to be said. */
export function rouse(w: World, m: Monster, told = false): void {
  const b = m.bond!;
  if (b.roused >= 0 || m.state === 'dead') return;
  if (b.met < 0) b.met = w.time;
  b.roused = w.time;
  b.talks = false;
  b.act = '';
  b.n = b.clock = 0;
  m.state = 'chase';
  m.cooldown = 1;
  w.events.push({ type: 'friend', what: 'roused', who: m.kind as Friend, at: chest(m), n: +told });
}

const chest = (m: Monster): Point => ({ x: m.x, y: m.y + PERSON[m.kind as Friend].height * 0.6, z: m.z });
const start = (m: Monster, act: string, clock: number) => { const b = m.bond!; b.act = act; b.clock = clock; b.hurt = 0; };
const tell = (w: World, m: Monster, what: string, at: Point = chest(m)) => { w.events.push({ type: 'friend', what, who: m.kind as Friend, at }); };

/** One step of a friend who is not dead. */
export function mindFriend(w: World, m: Monster, d: number, dt: number): void {
  const b = m.bond!, plan = w.level.source.friend, near = Math.abs(m.y - w.y) < 5;
  const sees = d < 34 && near && w.terrain.canSee(m.x, m.y + 1.7, m.z, w.x, w.y + 1.6, w.z);
  settle(w, m, dt);
  if (b.roused < 0) {
    if (b.met < 0 && sees && !plan?.busy?.(w) && d < (plan?.reach ?? (w.level.inside ? MEET.inside : MEET.out))) { b.met = w.time; tell(w, m, 'found'); }
    if (b.met >= 0) peace(w, m, d, dt);
    return;
  }
  b.clock -= dt;
  b.open = false;
  // Whoever runs away is not followed through the whole Zone.
  if (!sees && d > 45) { m.moving = false; b.act = ''; m.state = 'chase'; return; }
  if (m.kind === 'pavel') pavel(w, m, b, d, sees, dt);
  else if (m.kind === 'oksana') oksana(w, m, b, d, sees, dt);
  else if (m.kind === 'marko') marko(w, m, b, d, sees, dt);
  else if (m.kind === 'taras') taras(w, m, b, d, sees, dt);
  else if (m.kind === 'nina') nina(w, m, b, d, sees, dt);
  else doctor(w, m, b, d, sees, dt);
}

/** Walks towards the player, or away with a speed below zero. Returns how much of the step was possible. */
function walk(w: World, m: Monster, sees: boolean, speed: number, dt: number, side = 0): number {
  const to = approach(w, m, sees);
  if (!to) return 0;
  const k = Math.sign(speed) || 1, [x, z] = apart(w, m, [to[0] * k - to[1] * side, to[1] * k + to[0] * side], 1.6);
  const got = go(w, m, x, z, Math.abs(speed) * dt);
  m.moving = got > 0.1;
  face(m, sees ? angleTo(m, w.x, w.z) : Math.atan2(-x, -z), 6 * dt);
  return got;
}

/** A blow after a moment of drawing back. True while it lasts. */
function blow(w: World, m: Monster, b: Bond, d: number, dt: number, reach: number, windup: number, damage: number, after: () => void): boolean {
  if (b.act === 'blow') {
    face(m, angleTo(m, w.x, w.z), 5 * dt);
    if (b.clock > 0) return true;
    b.act = '';
    m.state = 'chase';
    if (d < reach + 0.7 && Math.abs(between(angleTo(m, w.x, w.z), m.yaw)) < 1.2) { w.strike(m, damage, 1.4); after(); }
    else m.cooldown = 0.7;
    return true;
  }
  if (d > reach || m.cooldown > 0) return false;
  start(m, 'blow', windup);
  m.state = 'attack';
  m.timer = windup;
  if (m.kind !== 'pavel') w.events.push({ type: 'lunge' });
  return true;
}

/** Whether the lamp of the suit shines on a creature. */
export function inBeam(w: World, m: Monster, d: number): boolean {
  if (!w.lamp || d > PAVEL.reach) return false;
  return Math.abs(between(Math.atan2(-(m.x - w.x), -(m.z - w.z)), w.yaw)) < PAVEL.beam + 0.5 / Math.max(1, d);
}

/** Pavel always went first in the dark. There he is fast and makes no sound; in the light he hardly moves. */
function pavel(w: World, m: Monster, b: Bond, d: number, sees: boolean, dt: number): void {
  const lit = sees && inBeam(w, m, d);
  b.glare += ((lit ? 1 : 0) - b.glare) * Math.min(1, dt * (lit ? 7 : 3));
  b.open = b.glare > 0.5;
  const speed = PAVEL.dark + (PAVEL.lit - PAVEL.dark) * b.glare;
  if (b.act === 'away') {
    // Back into the dark, for the next run.
    walk(w, m, sees, -speed, dt, m.id % 2 ? 0.7 : -0.7);
    if (b.clock <= 0) b.act = '';
    return;
  }
  // When he has been hurt badly, he puts out the light.
  const left = m.hp / PERSON.pavel.hp;
  if (b.n < 3 && left < [0.76, 0.5, 0.25][b.n]) { b.n++; if (w.lamp) { w.lamp = false; tell(w, m, 'dark'); } start(m, 'away', PAVEL.away); return; }
  if (blow(w, m, b, d, dt, 2.1, PAVEL.windup * (1 + b.glare), PAVEL.damage, () => {
    if (w.lamp) { w.lamp = false; tell(w, m, 'dark'); }
    start(m, 'away', PAVEL.away);
    m.cooldown = PAVEL.away;
  })) return;
  walk(w, m, sees, speed, dt, sees && d > 5 ? (m.id % 2 ? 0.8 : -0.8) : 0);
}

/** Oksana has grown roots. They break out under whoever stands still, and run through the ground in a line. */
function oksana(w: World, m: Monster, b: Bond, d: number, sees: boolean, dt: number): void {
  const root = (x: number, z: number, wait: number) => w.hazards.push({ id: w.id(), kind: 'root', x, z, y: w.terrain.floorAt(x, z, w.y), age: 0, at: wait, done: false });
  if (w.still > OKSANA.still && d < 26 && !w.hazards.some((h) => h.kind === 'root' && Math.hypot(h.x - w.x, h.z - w.z) < 1.5)) {
    root(w.x, w.z, OKSANA.warn);
    tell(w, m, 'roots', { x: w.x, y: w.y, z: w.z });
  }
  if (b.act === 'send') {
    b.open = true;
    if (b.clock <= 0) b.act = '';
    return;
  }
  if (blow(w, m, b, d, dt, 3.1, OKSANA.windup, OKSANA.sweep, () => { w.shove(-Math.sin(m.yaw), -Math.cos(m.yaw), 9); m.cooldown = 1.6; })) return;
  if (sees && d < 24 && w.time - b.glare > OKSANA.every) {
    // One row of roots on the player, and later one on each side of it.
    b.glare = w.time;
    start(m, 'send', 1);
    const rows = m.hp < PERSON.oksana.hp * 0.5 ? [-0.3, 0, 0.3] : [0], a = Math.atan2(w.z + w.drift.z * 0.7 - m.z, w.x + w.drift.x * 0.7 - m.x);
    for (const off of rows) for (let i = 1; i <= OKSANA.stems; i++) {
      const r = 1.6 + i * Math.max(1.7, (d - 1) / 6), x = m.x + Math.cos(a + off) * r, z = m.z + Math.sin(a + off) * r;
      if (!w.terrain.isBlocked(x, z)) root(x, z, OKSANA.warn + i * 0.07);
    }
    tell(w, m, 'roots');
    return;
  }
  walk(w, m, sees, OKSANA.speed, dt);
}

/** Marko taps ten beats. On the eleventh a wave runs over the ground, and only a jump or a wall helps. */
function marko(w: World, m: Monster, b: Bond, d: number, sees: boolean, dt: number): void {
  if (b.act === 'rest') {
    b.open = true;
    if (b.clock <= 0) { start(m, 'tap', MARKO.beat * 2); b.n = 0; }
    return;
  }
  if (b.act !== 'tap' && b.act !== 'again') { start(m, 'tap', MARKO.beat * 2); b.n = 0; }
  if (b.clock <= 0) {
    if (b.act === 'tap' && b.n < MARKO.beats) { b.n++; b.clock = MARKO.beat; tell(w, m, 'tap'); }
    else {
      w.hazards.push({ id: w.id(), kind: 'ring', x: m.x, z: m.z, y: m.y, age: 0, at: MARKO.reach, done: false });
      tell(w, m, 'pulse');
      // Later there is an echo.
      if (b.act === 'tap' && m.hp < PERSON.marko.hp * 0.5) start(m, 'again', 0.95); else start(m, 'rest', MARKO.rest);
      return;
    }
  }
  // He wants to be heard, so he comes near, but not too near.
  walk(w, m, sees, d > 9 || !sees ? MARKO.speed : d < 5 ? -MARKO.speed : MARKO.speed * 0.4, dt, sees && d < 11 ? 0.6 : 0);
}

/** Taras builds low walls around the player, and then runs through them. */
function taras(w: World, m: Monster, b: Bond, d: number, sees: boolean, dt: number): void {
  const to = angleTo(m, w.x, w.z);
  if (b.act === 'stun') { b.open = true; m.state = 'stagger'; if (b.clock <= 0) { b.act = ''; m.state = 'chase'; m.cooldown = 1; } return; }
  if (b.act === 'build') {
    face(m, to, 4 * dt);
    if (b.clock > 0) return;
    // Behind the player and on both sides. Later there is one in front as well.
    const y = (x: number, z: number) => w.terrain.floorAt(x, z, w.y), all = m.hp < PERSON.taras.hp * 0.5 ? 4 : 3;
    for (let i = 0; i < all; i++) {
      const a = m.yaw + [0, Math.PI / 2, -Math.PI / 2, Math.PI][i], x = w.x - Math.sin(a) * TARAS.room, z = w.z - Math.cos(a) * TARAS.room;
      if (w.terrain.canSee(w.x, w.y + 1, w.z, x, y(x, z) + 1, z)) w.raise({ id: w.id(), x, z, y: y(x, z), turn: a, long: TARAS.room * 2 - 0.3, age: 0 });
    }
    tell(w, m, 'wall', { x: w.x, y: w.y, z: w.z });
    start(m, 'brace', TARAS.windup);
    m.state = 'attack';
    return;
  }
  if (b.act === 'brace') {
    face(m, to, 3 * dt);
    if (b.clock > 0) return;
    start(m, 'charge', TARAS.run);
    w.events.push({ type: 'roar', at: chest(m) });
  }
  if (b.act === 'charge') {
    face(m, to, 0.3 * dt);
    m.moving = true;
    // His own walls are nothing to him.
    for (const wall of [...w.walls]) if (Math.hypot(wall.x - m.x, wall.z - m.z) < wall.long / 2 + 1.2 && offWall(wall, m) < 1.5) w.raze(wall);
    const got = go(w, m, -Math.sin(m.yaw), -Math.cos(m.yaw), TARAS.charge * dt, 0.8);
    if (d < 2.3 && Math.abs(between(to, m.yaw)) < 1.1) {
      w.strike(m, TARAS.damage, 1.8);
      w.shove(-Math.sin(m.yaw), -Math.cos(m.yaw), 10);
      start(m, 'stun', TARAS.tired * 0.6);
    } else if (got < 0.35) { w.events.push({ type: 'slam', at: chest(m) }); start(m, 'stun', TARAS.stun); }
    else if (b.clock <= 0) start(m, 'stun', TARAS.tired);
    return;
  }
  if (sees && d < 22 && m.cooldown <= 0) { start(m, 'build', TARAS.build); tell(w, m, 'trowel'); return; }
  if (d > 4 || !sees) walk(w, m, sees, TARAS.speed, dt); else face(m, to, 3 * dt);
}
/** How far something is from the middle line of a wall. */
const offWall = ({ x, z, turn }: Wall, p: { x: number; z: number }) => Math.abs((p.x - x) * -Math.sin(turn) + (p.z - z) * -Math.cos(turn));

/** Nina takes a picture. Whoever looks into the flash is blind for a moment, and she is nearer. */
function nina(w: World, m: Monster, b: Bond, d: number, sees: boolean, dt: number): void {
  const to = angleTo(m, w.x, w.z);
  b.glare = b.act === 'aim' ? 1 - Math.max(0, b.clock) / NINA.aim : Math.max(0, b.glare - dt * 5);
  if (b.act === 'aim') {
    face(m, to, 6 * dt);
    // A hard hit spoils the picture.
    if (b.hurt > NINA.flinch) { start(m, 'pause', NINA.pause); b.open = true; m.state = 'stagger'; m.timer = 0.6; tell(w, m, 'spoilt'); return; }
    if (b.clock > 0) return;
    tell(w, m, 'flash');
    const facing = Math.abs(between(Math.atan2(-(m.x - w.x), -(m.z - w.z)), w.yaw)) < NINA.look;
    if (sees && facing) w.blinded = NINA.blind;
    step(w, m, Math.max(2.4, d * 0.52), 0.7);
    b.n++;
    start(m, 'pause', NINA.pause);
    return;
  }
  if (b.act === 'pause') { b.open = true; face(m, to, 4 * dt); if (m.state === 'stagger' && m.timer <= 0) m.state = 'chase'; if (b.clock <= 0) b.act = ''; if (d > NINA.close || m.cooldown > 0) return; }
  if (blow(w, m, b, d, dt, NINA.close, NINA.windup, NINA.damage, () => { w.shove(-Math.sin(m.yaw), -Math.cos(m.yaw), 6); })) {
    // Hit or not, she is gone afterwards.
    if (b.act === '') { tell(w, m, 'gone'); step(w, m, NINA.far, 2.4); m.cooldown = 1; start(m, 'pause', 0.8); }
    return;
  }
  if (sees && d < 30) { start(m, 'aim', NINA.aim); tell(w, m, 'aim'); return; }
  walk(w, m, sees, sees ? NINA.speed : 5, dt);
}

/** Puts her somewhere `far` metres from the player, in sight of them and where there is room. */
function step(w: World, m: Monster, far: number, spread: number): void {
  const from = Math.atan2(m.z - w.z, m.x - w.x);
  for (let i = 0; i < 14; i++) {
    const a = from + (w.random() - 0.5) * spread * (1 + i * 0.3), r = far * (1 - i * 0.03), x = w.x + Math.cos(a) * r, z = w.z + Math.sin(a) * r;
    if (w.terrain.isBlocked(x, z) || !w.terrain.clear(w.x, w.z, x, z, w.y)) continue;
    const y = w.terrain.floorAt(x, z, w.y);
    Object.assign(m, { x, z, y });
    m.yaw = angleTo(m, w.x, w.z);
    return;
  }
}

/** Where the doctor holds the recorder. */
export const recorder = (m: Monster): Point => ({ x: m.x - Math.sin(m.yaw) * 0.38 - Math.cos(m.yaw) * 0.3, y: m.y + 1.12, z: m.z - Math.cos(m.yaw) * 0.38 + Math.sin(m.yaw) * 0.3 });

/** The doctor's voice makes everything heavy, for as long as the tape runs. When he is hurt, he treats himself. */
function doctor(w: World, m: Monster, b: Bond, d: number, sees: boolean, dt: number): void {
  if (b.tape > 0 && d < DOCTOR.voice && Math.abs(m.y - w.y) < 3) { w.burden = DOCTOR.slow; w.suit.drain(DOCTOR.drain * dt); }
  if (b.act === 'silent') { b.open = true; if (b.clock <= 0) b.act = ''; return; }
  if (b.act === 'heal') {
    b.open = true;
    if (b.hurt > DOCTOR.flinch) { b.act = ''; tell(w, m, 'spilt'); m.cooldown = 1; return; }
    m.hp = Math.min(PERSON.doctor.hp, m.hp + (DOCTOR.gain / DOCTOR.kneel) * dt);
    if (b.clock <= 0) b.act = '';
    return;
  }
  if (b.n < DOCTOR.heals && m.hp < PERSON.doctor.hp * DOCTOR.below && b.act !== 'blow') { b.n++; start(m, 'heal', DOCTOR.kneel); m.state = 'chase'; tell(w, m, 'bag'); return; }
  if (blow(w, m, b, d, dt, 1.9, DOCTOR.windup, DOCTOR.damage, () => { w.suit.irradiate(DOCTOR.rads, 1); m.cooldown = 1.3; })) return;
  walk(w, m, sees, b.tape > 0 ? DOCTOR.speed : DOCTOR.angry, dt);
}

/** What is left of a hit. `at` is where it struck, if it was aimed. */
export function bear(w: World, m: Monster, amount: number, at?: Point): number {
  const b = m.bond;
  if (!b) return amount;
  if (b.roused < 0) rouse(w, m);
  if (m.kind === 'doctor' && b.tape > 0 && at) {
    const r = recorder(m);
    if (Math.hypot(at.x - r.x, at.z - r.z) < 0.46 && Math.abs(at.y - r.y) < 0.3) {
      b.tape -= amount;
      if (b.tape <= 0) { start(m, 'silent', DOCTOR.silent); m.state = 'chase'; tell(w, m, 'tape', r); } else tell(w, m, 'crackle', r);
      return amount * 0.3;
    }
  }
  if (m.kind === 'taras') {
    const off = Math.abs(between(angleTo(m, w.x, w.z), m.yaw));
    amount *= b.open || off > 1.9 ? TARAS.sore : off > 1.15 ? 1 : TARAS.brick;
  } else if (b.open) amount *= 1.25;
  amount = Math.min(amount, PERSON[m.kind as Friend].hp * MOST);
  b.hurt += amount;
  return amount;
}

/** Roots and rings on their way. */
export function updateHazards(w: World, dt: number): void {
  for (const h of w.hazards) {
    const before = h.age;
    h.age += dt;
    const d = Math.hypot(h.x - w.x, h.z - w.z), up = w.y - w.terrain.floorAt(w.x, w.z, w.y);
    if (h.kind === 'root') {
      if (h.done || h.age < h.at) continue;
      h.done = true;
      w.events.push({ type: 'friend', who: 'oksana', what: 'root', at: { x: h.x, y: h.y, z: h.z } });
      if (d < OKSANA.r && Math.abs(w.y - h.y) < 0.9) w.hurtPlayer(OKSANA.damage);
      continue;
    }
    // The ring passes under whoever is in the air, and does not go through walls.
    if (h.done || d > h.age * MARKO.wave || d < before * MARKO.wave - 0.4 || d > MARKO.reach) continue;
    if (up > MARKO.over || Math.abs(w.y - h.y) > 3 || !w.terrain.canSee(h.x, h.y + 1.1, h.z, w.x, w.y + 1.1, w.z)) { if (d <= before * MARKO.wave) h.done = true; continue; }
    h.done = true;
    w.hurtPlayer(MARKO.damage);
    w.suit.drain(MARKO.drain);
  }
  w.hazards = w.hazards.filter((h) => (h.kind === 'root' ? h.age < h.at + 1.6 : h.age * MARKO.wave < h.at));
  for (const wall of [...w.walls]) { wall.age += dt; if (crumbles(wall)) w.raze(wall); }
}
