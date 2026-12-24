/**
 * The hero on a ladder, down into the sewers or up out of them. Only positions and times live here, so that tests can check them.
 */
import type { Eye, Start } from './flight';

/** When each part begins, in seconds. */
export const DOWN = { climb: 0.8, drop: 5.2, land: 5.7, turn: 6, end: 7.8 };
export const UP = { climb: 0.6, push: 3.2, rise: 5, over: 7, end: 9.4 };
/** Metres from the manhole to the place where the chapter begins. */
export const APART = 3.4;
/** Height of the concrete ring around a manhole. */
export const RIM = 0.45;

export type ClimbCue = 'rung' | 'lid' | 'splash' | 'suit' | 'title';
const every = (from: number, to: number, step: number, cue: ClimbCue) => Array.from({ length: Math.floor((to - from) / step + 1e-6) }, (_, i) => ({ at: from + i * step, cue }));
export const CLIMB_CUES: Record<'down' | 'up', { at: number; cue: ClimbCue }[]> = {
  down: [...every(DOWN.climb, DOWN.drop, 0.55, 'rung'), { at: DOWN.climb, cue: 'title' }, { at: DOWN.land, cue: 'splash' }, { at: DOWN.end - 0.9, cue: 'suit' }],
  up: [...every(UP.climb, UP.push, 0.52, 'rung'), { at: UP.climb, cue: 'title' }, { at: UP.push, cue: 'lid' }, ...every(UP.rise, UP.over, 0.6, 'rung'), { at: UP.end - 0.9, cue: 'suit' }],
};

const STANDING = 1.75;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const c = clamp(n); return c * c * (3 - 2 * c); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Goes from 0 to 1 in `n` pulls, with a short rest after each. */
const pulls = (k: number, n: number) => { const c = clamp(k) * n, i = Math.floor(c); return Math.min(1, (i + ease((c - i) * 1.35)) / n); };

/** Where the manhole is from which the chapter's start was reached. */
export const manhole = ({ at: [x, z], yaw }: { at: [number, number]; yaw: number }): [number, number] => [x + Math.sin(yaw) * APART, z + Math.cos(yaw) * APART];

/** How far the lid has been pushed aside, 0 to 1. */
export const lidAt = (t: number): number => { const k = clamp((t - UP.push) / (UP.rise - UP.push)); return 0.14 * ease(k * 4) + 0.86 * ease((k - 0.35) / 0.65); };

/** `ladder` is the turn that looks at the rungs. */
export function climbDown(t: number, start: Omit<Start, 'floor'>, ladder: number): Eye {
  const [x, z] = start.at, k = pulls((t - DOWN.climb) / (DOWN.drop - DOWN.climb), 8), high = start.y + STANDING;
  // Lets go of the last rung, lands with bent knees, and gets up.
  const fall = clamp((t - DOWN.drop) / (DOWN.land - DOWN.drop)), up = ease((t - DOWN.land) / 1.1);
  const y = t < DOWN.drop ? mix(high + 5.4, high + 0.9, k) : t < DOWN.land ? mix(high + 0.9, high - 0.75, fall * fall) : mix(high - 0.75, high, up);
  const turned = ease((t - DOWN.turn) / (DOWN.end - DOWN.turn - 0.3)), d = Math.atan2(Math.sin(start.yaw - ladder), Math.cos(start.yaw - ladder));
  return { x, z, y, yaw: ladder + d * turned, pitch: mix(mix(-0.35, -0.85, ease((t - 2) / 2)), 0, ease((t - DOWN.land + 0.3) / 1.3)), roll: Math.sin(k * 8 * Math.PI) * 0.025 * (t < DOWN.drop ? 1 : 0), fov: 74 };
}

/** `start.y` is the ground at the start, `rim` the ground at the manhole. */
export function climbUp(t: number, start: Omit<Start, 'floor'>, rim: number): Eye {
  const [hx, hz] = manhole(start), { yaw } = start;
  const low = rim - 5.2, under = rim - 0.75, out = rim + RIM + 0.75;
  const first = pulls((t - UP.climb) / (UP.push - UP.climb), 5), second = pulls((t - UP.rise) / (UP.over - UP.rise), 3), over = ease((t - UP.over) / (UP.end - UP.over - 0.2));
  // One knee on the ring, then up on both feet.
  const y = t < UP.rise ? mix(low, under, first) : t < UP.over ? mix(under, out, second) : mix(out, start.y + STANDING, over) + Math.sin(over * Math.PI) * 0.35;
  const seen = ease((t - UP.rise - 0.3) / (UP.over - UP.rise)), look = Math.sin(clamp((t - UP.rise - 0.5) / (UP.end - UP.rise - 0.8)) * Math.PI);
  return {
    x: mix(hx, start.at[0], over), z: mix(hz, start.at[1], over), y,
    // Up at the lid, and then a look along the road and across to the reactor.
    yaw: yaw + look * 0.85, pitch: mix(mix(0.9, 1.3, ease(t / 2)), 0, seen), roll: Math.sin(first * 5 * Math.PI) * 0.025 * (t < UP.push ? 1 : 0), fov: 74,
  };
}
