/**
 * What comes before the opening flight. The helicopter circles above Pripyat, and that is the picture behind the menu.
 * When the player begins, the same picture goes on while Vera explains the job over the radio. Only positions and times
 * live here, so tests can check them.
 */
import { towards, type Eye, type Pose } from './flight';

/** When each shot begins, in seconds after the player has begun. */
export const SHOT = { door: 0, avenue: 11.9, wheel: 21.4, plant: 29.5, cabin: 36.9, away: 44.9, end: 51.4 };
/** Seconds for which the picture goes black at the end. The flight begins out of black. */
export const FADE = 1.1;

/** The circle above the town: its middle, which lies between the square and the wheel, how wide and how high, and seconds for one turn. */
const CIRCLE = { x: -20, z: -10, r: 215, y: 104, turn: 150 };
/** Where on the circle the page begins: the square in front, and the plant behind the town. */
const FIRST = 3.75;
/** The big wheel, and the plant as seen from the town. */
const WHEEL = { x: -85.7, y: 13, z: -199.2 }, PLANT = { x: 2000, y: 40, z: 1290 };

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (n: number) => { const c = clamp(n); return c * c * (3 - 2 * c); };
const part = (from: number, to: number, t: number) => clamp((t - from) / (to - from));

/** The helicopter on its circle, `clock` seconds after the page was opened. The open door on its right faces the town. */
export function circling(clock: number): Pose {
  const a = FIRST + (clock / CIRCLE.turn) * Math.PI * 2;
  return {
    x: CIRCLE.x + Math.cos(a) * CIRCLE.r, y: CIRCLE.y + Math.sin(clock * 0.7) * 0.8, z: CIRCLE.z + Math.sin(a) * CIRCLE.r,
    yaw: Math.PI - a, pitch: -0.03, roll: -0.05 + Math.sin(clock * 0.9) * 0.012,
  };
}

/** The helicopter, `t` seconds after the player has begun. */
export function briefingHelicopter(t: number, clock: number): Pose {
  if (t < SHOT.away) return circling(clock);
  // It leaves the circle and dives for the town, away from the plant.
  const k = part(SHOT.away, SHOT.end, t), x = mix(420, 215, k), z = mix(300, 168, k);
  return { x, y: mix(92, 62, ease(k)), z, yaw: Math.atan2(420 - 215, 300 - 168), pitch: -0.12, roll: Math.sin(t * 1.3) * 0.05 };
}

/** Where the picture is taken from. Before the player begins, `t` is 0. */
export function briefingEye(t: number, clock: number): Eye {
  const heli = briefingHelicopter(t, clock);
  if (t < SHOT.avenue || (t >= SHOT.cabin && t < SHOT.away)) {
    // Out of the open door, from the bench on the other side.
    const c = Math.cos(heli.yaw), s = Math.sin(heli.yaw), from = { x: heli.x - 0.55 * c, y: heli.y + 0.42, z: heli.z + 0.55 * s };
    return { ...from, yaw: heli.yaw - Math.PI / 2 + Math.sin(clock * 0.21) * 0.03, pitch: -0.3 + Math.sin(clock * 0.33) * 0.012, roll: heli.roll * 0.2, fov: 62 };
  }
  if (t < SHOT.wheel) {
    // Low over the roofs, up the avenue to the square.
    const k = part(SHOT.avenue, SHOT.wheel, t), from = { x: mix(196, 78, k), y: mix(58, 44, k), z: mix(292, 118, k) };
    return { ...from, ...towards(from, { x: 8, y: 8, z: -14 }), roll: 0, fov: 54 };
  }
  if (t < SHOT.plant) {
    const k = part(SHOT.wheel, SHOT.plant, t), a = mix(0.9, 1.75, k), from = { x: WHEEL.x + Math.cos(a) * 58, y: mix(30, 22, k), z: WHEEL.z + Math.sin(a) * 58 };
    return { ...from, ...towards(from, WHEEL), roll: 0, fov: 50 };
  }
  if (t < SHOT.cabin) {
    // Over the last roofs, and closer and closer to what stands behind them.
    const k = part(SHOT.plant, SHOT.cabin, t), from = { x: mix(40, 120, k), y: 66, z: mix(60, 112, k) };
    return { ...from, ...towards(from, PLANT), roll: 0, fov: mix(44, 24, ease(k)) };
  }
  const from = { x: 236, y: 74, z: 128 };
  return { ...from, ...towards(from, heli), roll: 0, fov: 46 };
}
