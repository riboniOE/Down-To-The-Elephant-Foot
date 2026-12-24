/** The rail trolley on the two long ways underground, what stops it, and what only those who walk will find. */
import type { Beast } from './beasts';
import type { Spot } from '../level/shapes';
import { mark, type Use } from './devices';
import type { Controls, World } from './world';

/** Where creatures get hold of the wheels, and who comes: how many metres ahead (or behind, below zero) and how far beside the rail. */
export interface Raid { z: number; from: [kind: 'likho' | 'khort' | Beast, ahead: number, side: number][] }
/** Something beside the way. Whoever comes by rail is heard from far off, and finds only what was left behind. */
export interface Find { id: string; at: Spot; gives?: ['skatert' | 'shield', Spot] }
export interface Track {
  line: Spot[];
  /** Places where it goes slowly: bends, and somebody who should not be woken. */
  slow: { z: number; r: number; v: number }[];
  raids: Raid[];
}

export interface Trolley {
  /** Metres along the line, and metres per second. */
  s: number; v: number;
  x: number; z: number; yaw: number;
  riding: boolean;
  /** The brake is on; the player wants to get off as soon as it stands. */
  held: boolean; off: boolean;
  /** Metres that have been ridden so far. */
  rode: number;
  /** Raids that are over or on, and the creatures of the one that is on. */
  raids: number;
  grip: { ids: number[]; since: number } | null;
}

export const TROLLEY = {
  cruise: 30, pull: 5, brake: 8,
  /** While something hangs on the wheels, and for how many seconds at most. */
  dragged: 3.2, patience: 45,
  deck: 0.36, reach: 2.4,
  /** A few metres are no ride. */
  few: 120,
  /** From how far off a rider is heard, or a walker is not. */
  hears: 45,
};

const LONG = new WeakMap<Track, number[]>();
/** Metres along the line up to each of its corners. */
function corners(t: Track): number[] {
  let list = LONG.get(t);
  if (!list) { list = [0]; for (let i = 1; i < t.line.length; i++) list.push(list[i - 1] + Math.hypot(t.line[i][0] - t.line[i - 1][0], t.line[i][1] - t.line[i - 1][1])); LONG.set(t, list); }
  return list;
}
export const lengthOf = (t: Track): number => corners(t).at(-1)!;

function place(t: Track, o: Trolley): void {
  const c = corners(t), i = Math.max(1, Math.min(c.length - 1, c.findIndex((l) => l >= o.s))), [a, b] = [t.line[i - 1], t.line[i]], l = c[i] - c[i - 1], k = (o.s - c[i - 1]) / l;
  o.x = a[0] + (b[0] - a[0]) * k;
  o.z = a[1] + (b[1] - a[1]) * k;
  o.yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
}

export function trolleyOf(t: Track | undefined): Trolley | null {
  if (!t) return null;
  const o: Trolley = { s: 0, v: 0, x: 0, z: 0, yaw: 0, riding: false, held: false, off: false, rode: 0, raids: 0, grip: null };
  place(t, o);
  return o;
}

/** Getting on and off with the use key. */
export function boarding(w: World): Use | null {
  const o = w.trolley, t = w.level.source.track;
  if (!o || !t) return null;
  if (o.riding) return o.off ? null : { prompt: o.v > 2 ? 'Brake and get off' : 'Get off', run: () => { o.off = o.held = true; } };
  if (w.distance(o) > TROLLEY.reach || o.s >= lengthOf(t) - 0.1 || w.airborne) return null;
  return { prompt: 'Ride the trolley', run: () => { o.riding = true; o.held = o.off = false; o.v = 0; mark(w, 'rides'); w.events.push({ type: 'trolley', what: 'on' }); } };
}

/** Moves the trolley and whoever stands on it. */
export function ride(w: World, dt: number, c: Controls): void {
  const o = w.trolley!, t = w.level.source.track!, end = lengthOf(t), dir = Math.sign(t.line.at(-1)![1] - t.line[0][1]);
  if (o.off && o.v < 0.3) { getOff(w); return; }
  if (!o.off) { if (c.forward < -0.3) o.held = true; else if (c.forward > 0.3) o.held = false; }

  // A raid begins, and ends with the last of them, or when they have been dragged for long enough.
  const next = t.raids[o.raids];
  if (next && (o.z - next.z) * dir >= 0) {
    o.raids++;
    const ids = next.from.map(([kind, ahead, side]) => {
      const m = w.spawn(o.x + side, o.z + ahead * dir, kind);
      w.wake(m);
      return m.id;
    });
    o.grip = { ids, since: w.time };
    w.events.push({ type: 'trolley', what: 'gripped' });
  }
  if (o.grip && (w.time - o.grip.since > TROLLEY.patience || !w.monsters.some((m) => m.state !== 'dead' && o.grip!.ids.includes(m.id)))) {
    o.grip = null;
    w.events.push({ type: 'trolley', what: 'freed' });
  }

  let most = o.held ? 0 : o.grip ? TROLLEY.dragged : TROLLEY.cruise;
  // Slow enough to stop at the end, and to take what lies ahead at its own pace.
  most = Math.min(most, Math.sqrt(2 * 6 * Math.max(0, end - o.s)) + 0.15);
  for (const { z, r, v } of t.slow) { const ahead = (z - o.z) * dir; if (ahead > -r) most = Math.min(most, Math.sqrt(v * v + 2 * 6 * Math.max(0, ahead - r))); }
  o.v = o.v < most ? Math.min(most, o.v + TROLLEY.pull * dt) : Math.max(most, o.v - (o.grip && !o.held ? 26 : TROLLEY.brake) * dt);
  const before = o.s;
  o.s = Math.min(end, o.s + o.v * dt);
  o.rode += o.s - before;
  place(t, o);
  w.carry(o.x, o.z, TROLLEY.deck);

  // Whatever stands on the rail when it comes fast.
  if (o.v > 7) for (const m of w.monsters) {
    if (m.state === 'dead' || m.mood === 'calm' || Math.abs(m.z - o.z) > 1.7 || Math.abs(m.x - o.x) > 1.1) continue;
    w.damageMonster(m, o.v * 12, true);
    o.v *= 0.72;
    w.events.push({ type: 'trolley', what: 'ram' });
  }
  if (o.s >= end - 0.05) getOff(w);
}

function getOff(w: World): void {
  const o = w.trolley!;
  Object.assign(o, { riding: false, off: false, held: false, v: 0, grip: null });
  w.events.push({ type: 'trolley', what: 'off' });
}

/** Whether a find is still there: `id` in the marks for those who walk, `id` with "Gone" for the others. */
export function updateFinds(w: World): void {
  for (const { id, at: [x, z], gives } of w.level.source.finds ?? []) {
    if (id in w.marks || `${id}Gone` in w.marks || w.distance({ x, z }) > TROLLEY.hears) continue;
    if (w.trolley && w.trolley.rode > TROLLEY.few) {
      mark(w, `${id}Gone`);
      for (const n of w.notes) if (Math.hypot(n.x - x, n.z - z) < 9) n.read = true;
      continue;
    }
    mark(w, id);
    if (gives) { const [gx, gz] = gives[1]; w.pickups.push({ kind: gives[0], x: gx, z: gz, y: w.terrain.floorAt(gx, gz), taken: false }); }
  }
}
