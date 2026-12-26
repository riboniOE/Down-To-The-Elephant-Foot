/** Things to use that are no listening posts, no notes and no relics: lifts, a counter to put down, a button that does nothing. */
import type { Spot } from '../level/shapes';
import { over } from './friends';
import { thank, type Gift } from './loot';
import { boarding } from './trolley';
import type { World } from './world';

/** Something that is used once. What it means is up to the story, which finds the moment under its name in `World.marks`. */
export interface Device { id: string; at: Spot; prompt: string; reach?: number; /** Height above the ground there. */ y?: number; /** Only there once this has happened. */ needs?: string; /** The player rests at it. */ rests?: boolean; /** Dust that comes off there: so much less dose. */ sheds?: number; /** What somebody leaves for it nearby, on the same floor. */ gift?: Gift }

/** A platform that carries the player between heights. It has no current until the Omni-Charge is put to it. */
export interface Lift {
  id: string; at: Spot;
  /** Where it stops, in metres above the ground at `at`, from the lowest up. */
  stops: number[];
  /** It has current from the start. */
  ready?: boolean;
  /** What the use button says. */
  power: string; up: string; down: string;
}

/** How many places of the long way the player has come to; whoever takes a short cut has passed the ones before as well. */
export function toured(w: World): number {
  const { tour = [] } = w.level.source;
  for (let i = tour.length; i > 0; i--) if (`stop${i}` in w.marks) return i;
  return 0;
}
/** The next of them, until something else is to be done. */
export function nextStop(w: World): { x: number; z: number } | null {
  const { tour = [], devices = [] } = w.level.source, counter = devices.find((d) => d.id === 'counter')?.at;
  if (w.tuned || w.sealed) return null;
  // The counter has to be put down, and fetched again once it has fallen silent.
  const stop = tour[toured(w)] ?? (counter && ('counter' in w.marks ? 'silent' in w.marks && !('back' in w.marks) : true) ? counter : undefined);
  return stop ? { x: stop[0], z: stop[1] } : null;
}

/** The foot of the ladder that leads towards a place on another storey, or the place itself. */
export function viaLadder<T extends { x: number; z: number }>(w: World, goal: T): T | { x: number; z: number } {
  const { inside } = w.level;
  if (!inside || !w.level.source.south) return goal;
  const storey = (x: number, z: number) => inside.roomAt(x, z)?.storey, here = storey(w.x, w.z), there = storey(goal.x, goal.z);
  const up = here === there ? undefined : inside.plan.links.find((l) => l.kind === 'climb' && storey(...l.at) === here && storey(...l.to) === there);
  return up ? { x: up.at[0], z: up.at[1] } : goal;
}

/** Metres that a lift moves in a second. */
export const LIFT_SPEED = 7;
/** How near the player has to stand, to a lift and to anything else. */
const ON = 1.9, NEAR = 2.4;

/** Whether the player has passed a moment, and that many seconds since. */
export const after = (w: World, id: string, seconds = 0): boolean => id in w.marks && w.time - w.marks[id] >= seconds;
export function mark(w: World, id: string): void { if (!(id in w.marks)) w.marks[id] = w.time; }

export interface Use { prompt: string; run: () => void }

const groundOf = (w: World, l: Lift) => w.level.ground.at(...l.at);

/** The device or lift that the player could use right now. */
export function handy(w: World): Use | null {
  const trolley = boarding(w);
  if (trolley) return trolley;
  const { devices = [], lifts = [] } = w.level.source, near = ([x, z]: Spot) => w.distance({ x, z });
  for (const l of lifts) {
    if (near(l.at) > ON) continue;
    const base = groundOf(w, l), n = l.stops.findIndex((y) => Math.abs(base + y - w.y) < 1.5);
    if (n < 0) continue;
    if (!l.ready && !(l.id in w.marks)) return { prompt: l.power, run: () => { mark(w, l.id); w.events.push({ type: 'device', id: l.id }); } };
    // From the top it goes all the way back down.
    const next = n + 1 < l.stops.length ? n + 1 : 0;
    return { prompt: next ? l.up : l.down, run: () => w.board(l.at, base + l.stops[next]) };
  }
  for (const d of devices) {
    if (d.id in w.marks || (d.needs && !(d.needs in w.marks)) || near(d.at) > (d.reach ?? NEAR)) continue;
    if (Math.abs(w.level.ground.at(...d.at) + (d.y ?? 0) - w.y) > 2) continue;
    return { prompt: d.prompt, run: () => { mark(w, d.id); if (d.rests) { w.suit.decontaminate(30); w.suit.heal(100); } if (d.sheds) w.suit.decontaminate(d.sheds); if (d.gift) thank(w, d.gift); w.events.push({ type: 'device', id: d.id }); } };
  }
  return null;
}

/** Whether the player stands on something high that only a lift leads to. */
export const aloft = (w: World): boolean => !!w.level.source.lifts && w.y > w.level.ground.at(w.x, w.z) + 3;

/** The way to another height begins at the lift. */
export function viaLift<T extends { x: number; z: number; y?: number }>(w: World, goal: T): T | { x: number; z: number; y?: number } {
  const { lifts } = w.level.source;
  if (!lifts) return goal;
  const y = goal.y ?? w.level.ground.at(goal.x, goal.z);
  if (Math.abs(y - w.y) < 3) return goal;
  const l = lifts.reduce((a, b) => (Math.hypot(a.at[0] - goal.x, a.at[1] - goal.z) < Math.hypot(b.at[0] - goal.x, b.at[1] - goal.z) ? a : b)), base = groundOf(w, l);
  // Only when one of the two is up there. A hill or a cellar is no reason for a lift.
  if (!aloft(w) && !l.stops.some((s, i) => i > 0 && Math.abs(base + s - y) < 3)) return goal;
  return { x: l.at[0], z: l.at[1], y: aloft(w) ? w.y : base };
}

/** Where the counter was put down: how the player walks away from it and comes back. */
export function updateDevices(w: World): void {
  if (w.artefact.taken && !w.level.source.passage) mark(w, 'artefact');
  w.level.source.tour?.forEach(([x, z], i) => { if (i >= toured(w) && w.distance({ x, z }) < (w.level.inside ? 5 : 14)) mark(w, `stop${i + 1}`); });
  for (const f of w.level.source.flocks ?? []) if (w.tuned >= f.after && !(`flock${f.after}` in w.marks)) {
    mark(w, `flock${f.after}`);
    for (const [x, z] of f.at) { const m = w.spawn(x, z, f.kind); m.y += f.up; m.state = 'chase'; }
    w.events.push({ type: 'screech', at: { x: f.at[0][0], y: w.y + 12, z: f.at[0][1] } });
  }
  const { settling } = w.level.source;
  if (settling && !w.door.opening && (!w.level.source.friend || over(w)) && after(w, 'artefact', settling)) { w.door.opening = true; w.events.push({ type: 'doorOpen' }); }
  w.level.source.frames?.forEach(([x, z], i) => {
    if (`frame${i}` in w.marks || w.distance({ x, z }) > 9) return;
    mark(w, `frame${i}`);
    mark(w, 'first' in w.marks ? 'second' : 'first');
  });
  const at = w.level.source.devices?.find((d) => d.id === 'counter')?.at;
  if (!at || !('counter' in w.marks)) return;
  const d = w.distance({ x: at[0], z: at[1] });
  if (d > 3) mark(w, 'slower');
  if (d > 10) mark(w, 'silent');
  if ('silent' in w.marks && d < 2) mark(w, 'back');
}

/** How fast the counter clicks for the one who carries it, 0 to 1. On the floor it only hears who stands near. */
export function clicking(w: World): number {
  const c = w.level.source.devices?.find((d) => d.id === 'counter');
  if (!c) return 0;
  if (!('counter' in w.marks) || 'back' in w.marks) return 1;
  return Math.max(0, 1 - w.distance({ x: c.at[0], z: c.at[1] }) / 10) ** 1.5;
}
