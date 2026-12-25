/**
 * The end of chapter one: the way down is blocked, the switch box of the factory gate wakes the whole town, and a cloud
 * comes. Everything here depends only on the seconds since the box got its current, so tests and graphics agree on it.
 */
import type { Level } from '../level/city';
import type { Monster, World } from './world';

/** Seconds from the box to the moment when the count begins, and how long the count is. */
export const WAKE = 13.5, COUNT = 30;
/** How far up the gate has to be for a body to fit, as a part of its height. */
export const DUCK = 0.44;
/** Metres per second at which the front of the cloud comes, before and after it has reached the box. */
const FAR = 12, NEAR = 10;
/** The count shows this when the cloud passes the box. */
const PASSES = 22;
/** What the cloud does to somebody inside it, per second and before shielding. */
const DOSE = 60;
/** Seconds that somebody has behind the gate before the chapter ends: time for four lines. */
export const REST = 22.4;

export interface Escape {
  /** Seconds since the box got its current. */
  clock: number;
  /** Seconds since the player reached the hall behind the gate, or -1. */
  home: number;
  /** How far the gate is up, 0 to 1. */
  open: number;
}

const between = (from: number, to: number, a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, (t - from) / (to - from)));

/** How far up the gate hangs. It takes its time, stands open for a while, and comes down again. */
export function gateAt(clock: number): number {
  const end = WAKE + COUNT;
  if (clock < WAKE) return between(3, WAKE - 0.6, 0, DUCK, clock);
  if (clock < end - 10) return between(WAKE, WAKE + 8, DUCK + 0.01, 1, clock);
  return clock < end ? between(end - 10, end, 1, DUCK + 0.01, clock) : between(end, end + 1.2, DUCK, 0, clock);
}

/** Where the front of the cloud is: metres from the box on the straight line to the gate, below zero while it is behind the box. */
export function cloudAt(clock: number): number {
  const passes = WAKE + COUNT - PASSES;
  return (clock - passes) * (clock < passes ? FAR : NEAR);
}

/** Seconds left on the count, or null before it has begun. */
export const left = ({ clock, home }: Escape): number | null => (clock < WAKE || home >= 0 ? null : Math.max(0, WAKE + COUNT - clock));

/** How far a place is on the way from the box to the gate, measured like the front of the cloud. */
export function onTheWay({ source, gate }: Level, x: number, z: number): number {
  const [bx, bz] = source.escape!.box.at, dx = gate!.x - bx, dz = gate!.z - bz, l = Math.hypot(dx, dz);
  return ((x - bx) * dx + (z - bz) * dz) / l;
}

/** The shaft is full of concrete. From now on nothing in the town cares about the player. */
export function seal(w: World): void {
  for (const m of w.monsters) if (m.state !== 'dead') calm(m);
  for (const { kind, at: [x, z] } of w.level.source.escape!.onlookers) calm(w.spawn(x, z, kind));
  w.events.push({ type: 'sealed' });
}

function calm(m: Monster): void {
  m.mood = 'calm';
  m.state = 'idle';
  delete m.aim;
}

/** The box gets its current. */
export function wakeTown(w: World): void {
  w.escape = { clock: 0, home: -1, open: 0 };
  w.suit.power = 100;
  w.events.push({ type: 'box' });
}

/** Moves the gate and the cloud, and notices who gets home and who does not. Returns the dose of the cloud. */
export function runForIt(w: World, dt: number): number {
  const e = w.escape!, gate = w.level.gate!, before = left(e);
  e.clock += dt;
  if (e.home >= 0) {
    e.home += dt;
    const was = e.open;
    e.open = Math.max(0, e.open - dt * 1.8);
    if (was > 0 && e.open === 0) w.events.push({ type: 'slam', at: { x: gate.x, y: gate.sill, z: gate.z } });
    w.terrain.gateShut = true;
    return 0;
  }
  e.open = gateAt(e.clock);
  w.terrain.gateShut = e.open < DUCK;
  const count = left(e);
  if (before === null && count !== null) w.events.push({ type: 'count' });
  // Far enough in that the gate can come down behind the player.
  if ((w.x - gate.x) * gate.nx + (w.z - gate.z) * gate.nz > 1.6 && w.terrain.houseAt(w.x, w.z)?.plan.name === w.level.source.escape!.gate.house) {
    e.home = 0;
    return 0;
  }
  const deep = cloudAt(e.clock) - onTheWay(w.level, w.x, w.z);
  if (count === 0) { w.lateBy = 'cloud'; w.suit.health = 0; }
  if (deep <= 0) return 0;
  w.lateBy = 'cloud';
  return DOSE * Math.min(1, 0.25 + deep / 14);
}
