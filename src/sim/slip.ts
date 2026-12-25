/**
 * The anomaly on the road bridge: while the player crosses it, the night of 26 April 1986 shows through, first for moments
 * and then for longer. It happens once. Only places and times live here, so tests can check them.
 */
import { project, type Spot } from '../level/shapes';
import type { World } from './world';

/** Where it lies: metres along this line. */
export interface SlipPlan { line: Spot[]; from: number; to: number }
/** Seconds since the player has come into it, and whether the night is here at this moment. */
export interface Slip { clock: number; past: boolean }

export const SLIP = {
  /** When the night comes and goes the first few times, in seconds. After that it stays for `on` of every `every` seconds. */
  flashes: [[0.3, 0.9], [2.2, 3.1], [4.6, 6.6], [7.7, 11.7]], then: 12.6, every: 5.4, on: 4.5,
  /** Time is thick in there. Nobody runs through it. */
  pace: 0.7,
  /** How far from the middle of the road it reaches. */
  half: 9,
  /** Whoever has seen this many seconds of it has seen it, even if they turn back. */
  enough: 12,
};

/** Whether the night is here, so many seconds after the player has come in. */
export const isPast = (clock: number): boolean =>
  SLIP.flashes.some(([a, b]) => clock >= a && clock < b) || (clock >= SLIP.then && (clock - SLIP.then) % SLIP.every < SLIP.on);

/** Metres to the stretch where it lies, along the road, or Infinity where there is none or it is over. */
export function slipAhead(w: World): number {
  const plan = w.level.source.slip;
  if (!plan || 'slipped' in w.marks) return Infinity;
  const { s, far } = project(plan.line, w.x, w.z);
  return far < SLIP.half * 2 ? Math.max(0, plan.from - s, s - plan.to) : Infinity;
}

export function updateSlip(w: World, dt: number): void {
  const plan = w.level.source.slip;
  if (!plan || 'slipped' in w.marks) return;
  const { s, far } = project(plan.line, w.x, w.z), here = far < SLIP.half && s > plan.from && s < plan.to;
  if (!w.slip && here) w.slip = { clock: 0, past: false };
  if (!w.slip) return;
  w.slip.clock += dt;
  const past = here && isPast(w.slip.clock);
  if (past !== w.slip.past) { w.slip.past = past; w.events.push({ type: 'slip', past }); }
  if (here) return;
  if (s >= plan.to || w.slip.clock > SLIP.enough) w.marks.slipped = w.time;
  w.slip = null;
}
