/** Talking to one of Vera's six friends, and what it takes to help each of them. The words are in story/talks.ts. */
import { angleTo, face } from './beasts';
import { friendOf, PERSON, rouse, TARAS, type Friend } from './friends';
import type { Controls, Monster, World } from './world';

type Spot = { x: number; z: number };

/** The number keys while somebody talks: three questions, and the two ways to go on. */
export const HELP = 4, FIGHT = 5;
export const TALK = {
  /** How near one has to stand to begin, and how far one may step back without breaking off. */
  reach: 3.4, leaves: 5.5,
  /** What Pavel's lamp needs. */
  power: 25,
  /** Marko's ten beats, and how far the cable reaches. */
  beat: 0.8, beats: 10, cable: 3.2,
  /** From where Nina fits into the picture, and how exactly one has to look at her. */
  picture: [3, 8] as [number, number], frame: 0.2,
  /** How long the doctor listens. */
  listens: 10,
  /** Seconds in which a friend who has been helped still speaks, before the light. */
  farewell: { pavel: 6.5, oksana: 5, marko: 4.5, taras: 3.5, nina: 1.4, doctor: 1.2 } as Record<Friend, number>,
  /** How far away the thing lies that Oksana or Taras miss, and how near one has to come to take it. */
  lies: [6.5, 5.5, 7.5, 4.5, 3.5, 2.5], take: 2,
};

/** What has to be done, one after another. `wait` is done by staying, and everything else by the use button. */
export type Step = 'power' | 'find' | 'hang' | 'plug' | 'wait' | 'brick' | 'camera' | 'picture' | 'listen' | 'stop';
export const AID: Record<Friend, Step[]> = {
  pavel: ['power'], oksana: ['find', 'hang'], marko: ['plug', 'wait'], taras: ['find', 'brick'], nina: ['camera', 'picture'], doctor: ['listen', 'stop'],
};

/** Somebody who can still be talked to. */
const calm = (w: World): Monster | undefined => { const m = friendOf(w); return m && m.state !== 'dead' && m.bond!.met >= 0 && m.bond!.roused < 0 ? m : undefined; };
const facing = (w: World, m: Monster) => Math.abs(Math.sin((Math.atan2(-(m.x - w.x), -(m.z - w.z)) - w.yaw) / 2)) * 2;
const sees = (w: World, m: Monster) => Math.abs(m.y - w.y) < 3 && w.terrain.canSee(m.x, m.y + 1.5, m.z, w.x, w.y + 1.6, w.z);
const tell = (w: World, m: Monster, what: string, n?: number, at = { x: m.x, y: m.y + PERSON[m.kind as Friend].height * 0.6, z: m.z }) => { w.events.push({ type: 'friend', who: m.kind as Friend, what, at, n }); };

/** Everything has been done, and only a few words are left. */
const parting = (m: Monster): boolean => m.bond!.aid >= AID[m.kind as Friend].length;

/** The friend whom the player is talking to right now. */
export const talking = (w: World): Monster | undefined => { const m = calm(w); return m?.bond!.talks ? m : undefined; };
/** What is to be done for the friend of this chapter, once the player has decided to help. */
export function aidOf(w: World): { kind: Friend; step: Step; n: number; left: number } | null {
  const m = calm(w), b = m?.bond;
  const kind = m?.kind as Friend, step = b && b.aid >= 0 ? AID[kind][b.aid] : undefined;
  if (!b || !step) return null;
  return { kind, step, n: b.aid, left: step === 'wait' ? TALK.beats - b.n : step === 'listen' ? Math.max(0, TALK.listens - b.clock) : 0 };
}
/** Whether the player looks through Nina's camera, and whether she fits into the picture. */
export function framing(w: World): 'far' | 'near' | 'off' | 'good' | null {
  const m = calm(w);
  if (!m || aidOf(w)?.step !== 'picture') return null;
  const d = w.distance(m), [least, most] = TALK.picture;
  return d < least ? 'near' : d > most ? 'far' : facing(w, m) > TALK.frame || !sees(w, m) ? 'off' : 'good';
}

/** What the use button does with the friend of this chapter. */
export function offer(w: World): 'talk' | 'aid' | null {
  const m = calm(w);
  if (!m || m.bond!.talks || parting(m)) return null;
  const b = m.bond!, step = aidOf(w)?.step, d = w.distance(m), at = (p: Spot | undefined, r: number) => !!p && w.distance(p) < r;
  if (step === 'find' && at(b.item, TALK.take)) return 'aid';
  if (step === 'brick' && at(b.gap, TALK.reach)) return 'aid';
  if (step === 'picture') return framing(w) === 'good' ? 'aid' : null;
  if (d > TALK.reach || !sees(w, m)) return null;
  if (step === 'power' || step === 'hang' || step === 'plug' || step === 'camera' || step === 'stop') return 'aid';
  // While somebody counts or listens, nobody talks.
  return step === 'wait' || step === 'listen' || step === 'brick' ? null : 'talk';
}

export function useFriend(w: World): void {
  const m = calm(w), what = offer(w);
  if (!m || !what) return;
  const b = m.bond!;
  if (what === 'talk') { b.talks = true; tell(w, m, 'hello'); return; }
  const step = AID[m.kind as Friend][b.aid];
  if (step === 'power') {
    if (w.suit.power < TALK.power) { tell(w, m, 'weak'); return; }
    w.suit.drain(TALK.power);
  }
  if (step === 'brick') for (const wall of w.walls) if (wall.keeps) wall.whole = true;
  if (step === 'find') { tell(w, m, 'taken', b.aid, { ...b.item!, y: b.item!.y + 0.3 }); delete b.item; } else tell(w, m, step, b.aid);
  onward(m);
}

/** The next step. After the last one they say goodbye. */
function onward(m: Monster): void {
  const b = m.bond!;
  b.aid++;
  b.n = b.clock = 0;
}

/** Helped, a friend turns into light and goes. For everything else in the chapter that is the same as if they were at rest. */
export function free(w: World, m: Monster): void {
  const b = m.bond!, kind = m.kind as Friend;
  Object.assign(b, { freed: true, talks: false, act: '' });
  Object.assign(m, { state: 'dead', timer: 0, moving: false });
  if (!w.helped.includes(kind)) w.helped.push(kind);
  tell(w, m, 'freed');
}

/** What the player chooses while somebody talks. */
export function choose(w: World, c: Controls): void {
  const m = talking(w);
  if (!m) return;
  const b = m.bond!;
  if (w.distance(m) > TALK.leaves || !sees(w, m)) { b.talks = false; tell(w, m, 'left'); return; }
  const n = c.pick;
  if (!n) return;
  if (n === FIGHT) { tell(w, m, 'fight'); rouse(w, m); return; }
  if (n === HELP) {
    b.talks = false;
    tell(w, m, 'help');
    if (b.aid < 0) { b.aid = 0; b.n = b.clock = 0; if (AID[m.kind as Friend][0] === 'find') lose(w, m); }
    return;
  }
  tell(w, m, b.asked.length ? 'asked' : 'answers', n);
  if (!b.asked.includes(n)) b.asked.push(n);
}

/** Puts what is missing on open ground nearby, on the side of the player first. */
function lose(w: World, m: Monster): void {
  const from = Math.atan2(w.z - m.z, w.x - m.x), y = m.y;
  for (const r of TALK.lies) for (let i = 0; i < 12; i++) {
    const a = from + 0.9 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.52, x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r, floor = w.terrain.floorAt(x, z, y);
    if (w.terrain.isBlocked(x, z) || Math.abs(floor - y) > 1.2 || !w.terrain.clear(m.x, m.z, x, z, y) || w.anomalies.some((o) => Math.hypot(o.x - x, o.z - z) < 5)) continue;
    m.bond!.item = { x, z, y: floor };
    return;
  }
  m.bond!.item = { x: m.x, z: m.z, y };
}

/** Whatever goes on while a friend stands there in peace. */
export function peace(w: World, m: Monster, d: number, dt: number): void {
  const b = m.bond!;
  // Whoever is spoken to turns round, and stays so.
  if (b.talks || b.asked.length || b.aid >= 0) face(m, angleTo(m, w.x, w.z), 2.2 * dt);
  // The wall that Taras has not finished stands beside him.
  if (m.kind === 'taras' && !b.gap) build(w, m);
  if (parting(m)) { if ((b.clock += dt) > TALK.farewell[m.kind as Friend]) free(w, m); return; }
  const step = aidOf(w)?.step;
  if (step === 'wait') {
    if (d > TALK.cable) { if (b.n) tell(w, m, 'lost'); b.n = b.clock = 0; return; }
    if ((b.clock += dt) < TALK.beat) return;
    b.clock = 0;
    b.n++;
    tell(w, m, 'tap');
    if (b.n >= TALK.beats) onward(m);
    return;
  }
  if (step === 'listen' && d < TALK.reach && w.still > 0.25) {
    const before = Math.floor(b.clock / 1.6);
    b.clock += dt;
    if (Math.floor(b.clock / 1.6) > before) tell(w, m, 'pulsed');
    if (b.clock >= TALK.listens) { tell(w, m, 'listen'); onward(m); }
  }
}

function build(w: World, m: Monster): void {
  for (const side of [1, -1]) for (const r of [2.7, 3.3]) {
    const a = m.yaw + side * 1.15, x = m.x - Math.sin(a) * r, z = m.z - Math.cos(a) * r;
    if (w.terrain.isBlocked(x, z)) continue;
    m.bond!.gap = { x, z, y: w.terrain.floorAt(x, z, m.y) };
    w.raise({ id: w.id(), x, z, y: m.bond!.gap.y, turn: m.yaw, long: 3, age: 0, keeps: true });
    return;
  }
  m.bond!.gap = { x: m.x, z: m.z, y: m.y };
}
/** Where the compass leads while the player helps somebody. */
export function errand(w: World): { x: number; y: number; z: number } | null {
  const aid = aidOf(w), m = friendOf(w);
  return aid && m ? (aid.step === 'find' && m.bond!.item) || (aid.step === 'brick' && m.bond!.gap) || { x: m.x, y: m.y, z: m.z } : null;
}
/** Whether a wall falls down by itself. */
export const crumbles = (wall: { age: number; keeps?: boolean }): boolean => !wall.keeps && wall.age > TARAS.stands;
