import type { World } from './world';

/** Radio stations that still broadcast although nothing transmits them. What each one sends is in `src/stations.json`, made by tools/stations.py. */
export type StationId = 'morning' | 'exercise' | 'numbers' | 'requests' | 'listener' | 'rivers' | 'time';
/** `quiet` counts down the seconds for which a bolt has silenced it. */
export interface Station { id: StationId; x: number; y: number; z: number; quiet: number }

/**
 * The suit picks one up `far` metres away, first as a whistle in the static, and hears it clearly from `clear` metres on.
 * A bolt that flies through it, within `bolt` metres, silences it for `rest` seconds. The set hangs at `height`.
 */
export const RADIO = { far: 38, clear: 7, bolt: 1.7, rest: 7, height: 1.4, floor: 6 };

/** The station that comes in best at the moment, and how well: 0 is nothing, 1 is clear. One on another floor is not there. */
export function reception(w: World): { station: Station; strength: number } | null {
  let best: { station: Station; strength: number } | null = null;
  for (const station of w.stations) {
    if (Math.abs(station.y - w.y) > RADIO.floor) continue;
    const strength = Math.min(1, (RADIO.far - w.distance(station)) / (RADIO.far - RADIO.clear));
    if (strength > (best?.strength ?? 0)) best = { station, strength };
  }
  return best;
}

export function updateStations(w: World, dt: number): void {
  for (const s of w.stations) {
    s.quiet = Math.max(0, s.quiet - dt);
    const middle = s.y + RADIO.height;
    if (s.quiet || !w.bolts.some((b) => (b.vx || b.vy || b.vz) && Math.hypot(b.x - s.x, b.y - middle, b.z - s.z) < RADIO.bolt)) continue;
    s.quiet = RADIO.rest;
    w.events.push({ type: 'silenced', id: s.id, at: { x: s.x, y: middle, z: s.z } });
  }
}
