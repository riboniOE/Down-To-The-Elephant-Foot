/** Talking to one of Vera's six friends, and what it takes to help each of them. The words are in story/talks.ts. */
import { angleTo, face } from './beasts';
import { DOCTOR, friendOf, MARKO, PERSON, rouse, TARAS, type Bond, type Friend } from './friends';
import type { Controls, Monster, World } from './world';

type Spot = { x: number; z: number };

/** How a talk goes, step by step. Each thing Sapper can say is known by its number in the script, and opens the next ones. */
export interface Path {
  /** What can be said after what. It begins after an empty string. */
  next: Record<string, string[]>;
  /** The fight starts as soon as this has been answered. */
  fights: string[];
  /** From here on Sapper helps. */
  helps: string;
  /** Sapper says nothing, and that is a threat. */
  silent: string[];
  /** They only speak to somebody who stands still. */
  still?: boolean;
  /** They tap, and only listen in the pauses. This is what it means to let one go by. */
  missed?: Record<string, string>;
  /** They take pictures, and only listen while the flash is bright. */
  flashes?: boolean;
}
export const PATHS: Record<Friend, Path> = {
  pavel: {
    next: {
      '': ['P2a', 'P2b', 'P2c'], P2a: ['P3a', 'P3e', 'P3d'], P2b: ['P3b', 'P3f', 'P3g'], P2c: ['P2a', 'P2b', 'P3c'],
      P3a: ['P4'], P3b: ['P4'], P3e: ['P4'], P3f: ['P4'], P4: ['P5a', 'P5b'], P5a: ['P6a'],
    },
    fights: ['P3c', 'P3d', 'P3g', 'P5b'], helps: 'P6a', silent: ['P2c'],
  },
  oksana: {
    next: {
      '': ['O2a', 'O2b', 'O2c'], O2a: ['O3a', 'O3e', 'O3d'], O2b: ['O3b', 'O3f', 'O3g'], O2c: ['O2a', 'O2b', 'O3c'],
      O3a: ['O4'], O3b: ['O4'], O3e: ['O4'], O3f: ['O4'], O4: ['O5a', 'O5b'], O5a: ['O6a'],
    },
    fights: ['O3c', 'O3d', 'O3g', 'O5b'], helps: 'O6a', silent: ['O2c'], still: true,
  },
  marko: {
    next: {
      '': ['M2a', 'M2b'], M2a: ['M3a', 'M3e', 'M3d'], M2b: ['M3b', 'M3f', 'M3g'], M2c: ['M2a', 'M2b'],
      M3a: ['M4'], M3b: ['M4'], M3e: ['M4'], M3f: ['M4'], M4: ['M5a', 'M5b'], M5a: ['M6a'],
    },
    fights: ['M3c', 'M3d', 'M3g', 'M5b'], helps: 'M6a', silent: ['M2c'], missed: { '': 'M2c', M2c: 'M3c' },
  },
  taras: {
    next: {
      '': ['T2a', 'T2b', 'T2c'], T2a: ['T3a', 'T3e', 'T3d'], T2b: ['T3b', 'T3f', 'T3g'], T2c: ['T2a', 'T2b', 'T3c'],
      T3a: ['T4'], T3b: ['T4'], T3e: ['T4'], T3f: ['T4'], T4: ['T5a', 'T5b'], T5a: ['T6a'],
    },
    fights: ['T3c', 'T3d', 'T3g', 'T5b'], helps: 'T6a', silent: ['T2c'],
  },
  nina: {
    next: {
      '': ['N2a', 'N2b', 'N2c'], N2a: ['N3a', 'N3e', 'N3d'], N2b: ['N3b', 'N3f', 'N3g'], N2c: ['N2a', 'N2b', 'N3c'],
      N3a: ['N4'], N3b: ['N4'], N3e: ['N4'], N3f: ['N4'], N4: ['N5a', 'N5b'], N5a: ['N6a'],
    },
    fights: ['N3c', 'N3d', 'N3g', 'N5b'], helps: 'N6a', silent: ['N2c'], flashes: true,
  },
  doctor: {
    next: {
      '': ['D2a', 'D2b', 'D2c'], D2a: ['D3a', 'D3e', 'D3d'], D2b: ['D3b', 'D3f', 'D3g'], D2c: ['D2a', 'D2b', 'D3c'],
      D3a: ['D4'], D3b: ['D4'], D3e: ['D4'], D3f: ['D4'], D4: ['D5a', 'D5b'], D5a: ['D6a'],
    },
    fights: ['D3c', 'D3d', 'D3g', 'D5b'], helps: 'D6a', silent: ['D2c'],
  },
};
export const TALK = {
  /** How near one has to stand to begin, and how far one may step back without breaking off. */
  reach: 3.4, leaves: 5.5,
  /** Who talks step by step hears steps from here, and speaks first. */
  hears: 4.4,
  /** Seconds of standing still until a birch takes somebody for a tree, and until she goes on when they have moved. */
  stands: [1.2, 0.35] as [number, number],
  /** The answer before a fight is heard to its end, but takes at least and at most this long. */
  last: [1.2, 9] as [number, number],
  /** What Pavel's lamp needs. */
  power: 25,
  /** Marko's ten beats, and how far the cable reaches. */
  beat: 0.8, beats: 10, cable: 3.2,
  /** From where Nina fits into the picture, and how exactly one has to look at her. */
  picture: [3, 8] as [number, number], frame: 0.2,
  /** Further away than this, Sapper has the weapon in his hands again. */
  sinks: 16,
  /** How long the doctor listens, and for how long his voice makes somebody slow who steps back. */
  listens: 10, numb: 6,
  /** Seconds in which a friend who has been helped still speaks, before the light. */
  farewell: { pavel: 6.5, oksana: 5, marko: 4.5, taras: 3.5, nina: 1.4, doctor: 1.2 } as Record<Friend, number>,
  /** How far Taras comes when somebody knocks on him. */
  step: 0.9,
  /** Seconds between Marko's beats when nobody fights, and how long he listens after ten of them. Whoever is speaking does not use that up. */
  taps: 0.36, pause: 8,
  /** How long a flash of Nina stays bright, and how long it is dark after it. Whoever is speaking does not use that up. */
  flash: [7, 1.8] as [number, number],
  /** How far Nina comes with a flash when somebody has spoiled her picture, and where she stops. */
  nearer: [1.4, 1.9] as [number, number],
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
const tell = (w: World, m: Monster, what: string, n?: number | string, at = { x: m.x, y: m.y + PERSON[m.kind as Friend].height * 0.6, z: m.z }) => { w.events.push({ type: 'friend', who: m.kind as Friend, what, at, ...typeof n === 'string' ? { said: n } : { n } }); };
const pathOf = (m: Monster): Path => PATHS[m.kind as Friend];
/** The last answer has been given, and the fight is next. */
const doomed = (m: Monster): boolean => pathOf(m).fights.includes(m.bond!.said);
/** What Sapper can say now. */
export const choices = (m: Monster): string[] => pathOf(m).next[m.bond!.said] ?? [];
/** The same, as long as it can be said at all. */
export const offered = (w: World, m: Monster): string[] => { const p = pathOf(m); return (p.still && w.still < TALK.stands[1]) || (p.missed && m.bond!.act !== 'pause') || (p.flashes && m.bond!.act !== 'bright') ? [] : choices(m); };
/** 1 to 0: how much is left of the pause, or of the flash, in which something can be said. */
export const patience = (m: Monster): number => (pathOf(m).missed && m.bond!.act === 'pause' ? m.bond!.clock / TALK.pause : flashed(m));
/** 1 to 0 while a flash of Nina goes out, in a talk. */
export const flashed = (m: Monster): number => (m.bond?.talks && m.bond.act === 'bright' ? Math.max(0, m.bond.clock / TALK.flash[0]) : 0);
/** Nina waits in the dark for the next flash, or has just taken a picture. */
export const posing = (w: World): boolean => { const m = talking(w); return !!m && !!pathOf(m).flashes; };
/** Sapper has provoked the friend, who warns him: Pavel stands up to his full height, the leaves of the birch stop moving, Marko makes the floor shake, Taras comes one step closer, Nina does so with the next flash, and the voice of the doctor makes Sapper slow. */
export const looms = (m: Monster): boolean => !!PATHS[m.kind as Friend]?.silent.includes(m.bond!.said);
/** Whether they have turned round to Sapper. */
export const turned = ({ bond: b }: Monster): boolean => !!b && (b.aid >= 0 || !!b.said);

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
/** Whether the player looks through Nina's camera, and whether she fits into the picture. Whoever walks away from her lets it sink. */
export function framing(w: World): 'far' | 'near' | 'off' | 'good' | null {
  const m = calm(w);
  if (!m || aidOf(w)?.step !== 'picture') return null;
  const d = w.distance(m), [least, most] = TALK.picture;
  if (d > TALK.sinks) return null;
  return d < least ? 'near' : d > most ? 'far' : facing(w, m) > TALK.frame || !sees(w, m) ? 'off' : 'good';
}

/** The player holds Nina's camera, or she still says goodbye: no weapon is in the hands. */
export const unarmed = (w: World): boolean => { const m = calm(w); return !!framing(w) || (m?.kind === 'nina' && parting(m)); };
/** The first thing that anybody tries with a camera is the button that fires. */
export function snap(w: World): void {
  const m = calm(w);
  if (framing(w) === 'good') useFriend(w); else if (m && framing(w)) tell(w, m, 'missed');
}

/** What the use button does with the friend of this chapter. */
export function offer(w: World): 'talk' | 'aid' | null {
  const m = calm(w);
  if (!m || m.bond!.talks || parting(m) || doomed(m)) return null;
  const b = m.bond!, step = aidOf(w)?.step, d = w.distance(m), at = (p: Spot | undefined, r: number) => !!p && w.distance(p) < r;
  if (step === 'find' && at(b.item, TALK.take)) return 'aid';
  if (step === 'brick' && at(b.gap, TALK.reach)) return 'aid';
  if (step === 'picture') return framing(w) === 'good' ? 'aid' : null;
  if (d > TALK.reach || !sees(w, m)) return null;
  if (step === 'power' || step === 'hang' || step === 'plug' || step === 'camera' || step === 'stop') return 'aid';
  // A talk that has come to its end does not begin again.
  return step ? null : 'talk';
}

export function useFriend(w: World): void {
  const m = calm(w), what = offer(w);
  if (!m || !what) return;
  const b = m.bond!;
  if (what === 'talk') { greet(w, m); return; }
  const step = AID[m.kind as Friend][b.aid];
  if (step === 'power') {
    if (w.suit.power < TALK.power) { tell(w, m, 'weak'); return; }
    w.suit.drain(TALK.power);
  }
  if (step === 'brick') for (const wall of w.walls) if (wall.keeps) wall.whole = true;
  if (step === 'find') { tell(w, m, 'taken', b.aid, { ...b.item!, y: b.item!.y + 0.3 }); delete b.item; } else tell(w, m, step, b.aid);
  onward(m);
}

function greet(w: World, m: Monster): void { const b = m.bond!; b.talks = b.greeted = true; if (pathOf(m).missed) listen(b); if (pathOf(m).flashes) light(w, m); tell(w, m, b.said ? 'again' : 'hello'); }

const listen = (b: Bond): void => { b.act = 'pause'; b.clock = TALK.pause; };
/** Ten beats, and then a pause. The first one waits until everything has been said. Says whether the time runs. */
function rhythm(w: World, m: Monster, path: Path, near: boolean): boolean {
  const b = m.bond!, beat = () => { b.act = 'beat'; b.n = 0; b.clock = TALK.taps * 2; };
  if (!b.talks && (b.greeted || !near)) { b.act = ''; return false; }
  if (b.act === '') { beat(); return false; }
  if (w.voiced && b.talks && (b.act === 'pause' || !b.n)) return false;
  if (b.clock > 0) return true;
  if (b.act === 'pause') { const id = b.talks && path.missed![b.said]; beat(); if (id) say(w, m, path, id); return false; }
  if (b.n < MARKO.beats) { b.n++; b.clock = TALK.taps; tell(w, m, 'tap'); return false; }
  if (!b.greeted && !w.voiced) greet(w, m); else listen(b);
  return false;
}

/** A flash goes off. In the dark before it, Nina may have come nearer. */
function light(w: World, m: Monster): void {
  const b = m.bond!, d = w.distance(m), go = looms(m) && !b.near ? Math.min(TALK.nearer[0], d - TALK.nearer[1]) : 0;
  for (let i = 0; i < 8 && go > 0; i++) Object.assign(m, w.terrain.move(m.x, m.z, ((w.x - m.x) / d) * (go / 8), ((w.z - m.z) / d) * (go / 8), PERSON.nina.radius, m.y));
  Object.assign(b, { act: 'bright', clock: TALK.flash[0], n: b.n + 1, near: looms(m) });
  tell(w, m, 'lit');
}
/** Bright, dark, and bright again, until somebody walks away. */
function blink(w: World, m: Monster, dt: number): void {
  const b = m.bond!;
  if (!b.talks) { b.act = ''; return; }
  if (w.voiced || (b.clock -= dt) > 0) return;
  if (b.act === 'dark') light(w, m); else { b.act = 'dark'; b.clock = TALK.flash[1]; }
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
  const n = c.pick, path = pathOf(m);
  if (n) say(w, m, path, offered(w, m)[n - 1]);
}

/** From here on there is something to do. */
function assist(w: World, m: Monster): void {
  const b = m.bond!;
  b.talks = false;
  b.act = '';
  if (b.aid >= 0) return;
  b.aid = b.n = b.clock = 0;
  if (AID[m.kind as Friend][0] === 'find') lose(w, m);
}

function say(w: World, m: Monster, path: Path, id: string | undefined): void {
  if (!id) return;
  const b = m.bond!;
  b.said = id;
  // Only what is answered counts as asked.
  const first = !b.asked.length && !path.silent.includes(id) && !path.fights.includes(id);
  tell(w, m, first ? 'replies' : path.silent.includes(id) ? 'looms' : 'says', id);
  if (first) b.asked.push(1);
  if (id === 'D2c') b.clock = TALK.numb;
  // The lamp may have been off.
  if (id === 'N3g') w.lamp = true;
  // A root of the birch lifts the ground between the two, and hurts nobody.
  if (m.kind === 'oksana' && looms(m)) {
    const d = Math.max(1, w.distance(m)), x = m.x + ((w.x - m.x) / d) * 1.3, z = m.z + ((w.z - m.z) / d) * 1.3;
    w.hazards.push({ id: w.id(), kind: 'root', x, z, y: w.terrain.floorAt(x, z, m.y), age: 0, at: 0.8, done: true });
  }
  if (id === path.helps) assist(w, m);
  else if (doomed(m)) { b.talks = false; b.act = ''; b.clock = 0; }
  else if (path.missed) { b.act = 'beat'; b.n = 0; b.clock = 0.8; }
  else if (path.flashes) { b.act = 'dark'; b.clock = TALK.flash[1]; }
}

/** Where a talk goes on after a checkpoint. */
export function resumed(kind: Friend, said: string): string {
  const path = PATHS[kind];
  if (path.fights.includes(said)) return '';
  return said === path.helps ? Object.keys(path.next).find((id) => path.next[id].includes(said))! : said;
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
  if (turned(m)) face(m, angleTo(m, w.x, w.z), 2.2 * dt);
  if (doomed(m)) {
    b.clock += dt;
    if (b.clock > TALK.last[1] || (b.clock > TALK.last[0] && !w.voiced)) rouse(w, m, true);
    return;
  }
  if (m.kind === 'taras' && looms(m) && d > 2.4 && Math.hypot(m.x - b.home.x, m.z - b.home.z) < TALK.step) {
    Object.assign(m, w.terrain.move(m.x, m.z, ((w.x - m.x) / d) * dt, ((w.z - m.z) / d) * dt, PERSON.taras.radius, m.y), { moving: true });
  }
  // His voice wears off after a while.
  if (m.kind === 'doctor' && looms(m) && b.clock > 0) { b.clock -= dt; w.burden = DOCTOR.slow; }
  const path = pathOf(m);
  if (path.missed && b.aid < 0) { if (rhythm(w, m, path, d < TALK.hears && sees(w, m))) b.clock -= dt; return; }
  if (path.flashes && b.aid < 0) blink(w, m, dt);
  // Whoever speaks first does it once, and lets the others finish.
  if (b.aid < 0 && !b.greeted && !w.voiced && d < TALK.hears && (!path.still || w.still > TALK.stands[0]) && sees(w, m)) greet(w, m);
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
