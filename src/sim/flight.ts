/**
 * The opening: a helicopter comes in from the reactor's side and sets down on the central square. The town wakes up, the
 * tail is hit, and it flees over the avenue and the railway bridge to the junction by the town sign, where the hero has
 * to jump. Only positions and times live here, so tests can check the whole flight.
 */
import { LANDING } from '../level/city';
import { RISE, walk } from '../level/roadIn';

export interface Pose { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }
export interface Eye extends Pose { fov: number }
/** `y` is the height of the ground at the start, `floor` that of any other place. */
export interface Start { at: [number, number]; yaw: number; y: number; floor: (x: number, z: number) => number }

/** When each part begins, in seconds. The picture cuts at most of them. */
export const PART = { arrive: 0, descend: 9.2, ground: 14.1, touch: 15.7, roof: 18.7, hit: 21.8, lift: 22.4, flee: 26.4, bridge: 31.7, hover: 36.9, fall: 42.9, land: 47.3, end: 49.7 };
/** From the wheels to the point that the helicopter turns around. */
export const WHEELS = 2.5;

const HIGH = 60, STANDING = 1.75;
/** Unit vector from the city towards the reactor, and the one down Lenin Avenue. */
const FROM = { x: 0.841, z: 0.541 }, AVENUE = { x: 0.561, z: 0.828 };
/** The nose points up the avenue, as if it had come in by road. */
const NOSE = 0.6;
const WATCHER = { x: 190, y: 27, z: 300 };
/** Beside the arcade of the Palace, and out on the square opposite the hotel. */
const ARCADE = { x: 0.2, z: -5.6 }, OPEN = { x: 12, z: 53 };
/** The corner of the hotel roof that the birds drop from. */
export const ROOF = { x: 84, y: 26.5, z: -16 };

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const c = clamp(n); return c * c * (3 - 2 * c); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const part = (from: number, to: number, t: number) => clamp((t - from) / (to - from));
type Point = { x: number; y: number; z: number };
/** The turn and tilt that look from one point to another. */
export const towards = (from: Point, to: Point) => ({
  yaw: Math.atan2(-(to.x - from.x), -(to.z - from.z)),
  pitch: Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z)),
});

export function helicopterAt(t: number, start: Start): Pose {
  const pad = start.floor(LANDING.x, LANDING.z) + WHEELS;
  if (t < PART.descend) {
    const k = t / PART.descend, d = mix(150, 2, k);
    // A little to one side, so that it passes the watcher and does not hit them. The open door faces them.
    return {
      x: WATCHER.x + FROM.x * d - FROM.z * 9, y: mix(50, 30, ease(k)), z: WATCHER.z + FROM.z * d + FROM.x * 9,
      yaw: Math.atan2(FROM.x, FROM.z), pitch: -0.12, roll: Math.sin(t * 1.3) * 0.05,
    };
  }
  if (t < PART.lift) {
    // Down over the avenue with the open door ahead, turning its nose to the square at the last moment.
    const k = ease(part(PART.descend - 1.5, PART.touch, t)), back = 130 * (1 - k), shaken = t > PART.hit ? Math.exp(-(t - PART.hit) * 3) : 0;
    return {
      x: LANDING.x + AVENUE.x * back, y: pad + 44 * (1 - k * k), z: LANDING.z + AVENUE.z * back,
      yaw: NOSE + (Math.PI / 2) * (1 - ease(part(PART.ground - 1.8, PART.touch - 0.4, t))) + shaken * Math.sin(t * 30) * 0.05,
      pitch: 0.05 * (1 - k), roll: Math.sin(t * 1.7) * 0.03 * (1 - k) + shaken * 0.09,
    };
  }
  if (t < PART.flee) {
    // Up with a jump, swinging round its own tail.
    const s = t - PART.lift, k = part(PART.lift, PART.flee, t), away = 30 * k * k * k;
    return {
      x: LANDING.x + AVENUE.x * away, y: pad + 40 * ease(k * 0.9), z: LANDING.z + AVENUE.z * away,
      yaw: NOSE - Math.PI * ease(k * 1.1), pitch: -0.14 * k, roll: Math.sin(s * 5) * 0.16 * (1 - k * 0.5),
    };
  }
  if (t < PART.bridge) {
    const d = mix(-190, 160, part(PART.flee, PART.bridge, t));
    return {
      x: 216 + AVENUE.x * d + Math.sin(t * 1.9) * 2, y: 37 + Math.sin(t * 2.3) * 1.4, z: 352 + AVENUE.z * d,
      yaw: NOSE + Math.PI + Math.sin(t * 2.7) * 0.09, pitch: -0.16, roll: Math.sin(t * 2.1) * 0.13,
    };
  }
  if (t < PART.hover) {
    const s = mix(RISE + 420, RISE + 122, part(PART.bridge, PART.hover, t)), [x, z] = walk(s), [ax, az] = walk(s - 4);
    return {
      x, z, y: start.floor(...walk(RISE + 120)) + 19 + Math.sin(t * 2.3) * 1.5,
      yaw: Math.atan2(-(ax - x), -(az - z)) + Math.sin(t * 2.7) * 0.1, pitch: -0.13, roll: Math.sin(t * 2.1) * 0.15,
    };
  }
  // The right-hand door faces the way the player will face after landing.
  const gone = Math.max(0, t - PART.fall), ahead = -2.4, along = gone * gone * 0.9, yaw = start.yaw + Math.PI / 2;
  return {
    x: start.at[0] - Math.sin(start.yaw) * ahead - Math.sin(yaw) * along, y: start.y + HIGH + Math.sin(t * 1.4) * 0.4 - Math.min(18, gone * 2.2),
    z: start.at[1] - Math.cos(start.yaw) * ahead - Math.cos(yaw) * along,
    yaw: yaw + Math.sin(t * 1.3) * 0.05, pitch: -ease(gone / 3) * 0.12, roll: Math.sin(t * 1.9) * 0.05,
  };
}

/** The middle of the tail boom, where it is hit and where the smoke comes from. */
export function tailAt(t: number, start: Start): Point {
  const h = helicopterAt(t, start);
  return { x: h.x + Math.sin(h.yaw) * 10, y: h.y + 1, z: h.z + Math.cos(h.yaw) * 10 };
}

/** Where the picture is taken from. After `land` this is the player's own eye. */
export function eyeAt(t: number, start: Start): Eye {
  const heli = helicopterAt(t, start), [x, z] = start.at, { yaw, floor } = start;
  if (t < PART.descend) return { ...WATCHER, ...towards(WATCHER, heli), roll: 0, fov: 46 };
  if (t < PART.ground) {
    // Out of the open door: the square, the Palace, and the hotel on the right.
    const from = { x: heli.x, y: heli.y + 0.35, z: heli.z };
    return { ...from, ...towards(from, { x: 12, y: 2, z: -4 }), roll: heli.roll * 0.15, fov: 62 };
  }
  if (t < PART.roof) {
    const from = { ...ARCADE, y: floor(ARCADE.x, ARCADE.z) + 1.9 };
    return { ...from, ...towards(from, { ...heli, y: heli.y + 0.8 }), roll: 0, fov: 44 };
  }
  if (t < PART.flee) {
    // From the birds on the roof down to the tail, and up again with the helicopter.
    const from = { ...OPEN, y: floor(OPEN.x, OPEN.z) + 1.7 }, tail = { ...tailAt(t, start) }, k = ease(part(PART.roof + 0.5, PART.hit, t)), up = ease(part(PART.lift, PART.lift + 0.8, t));
    const aim = { x: mix(ROOF.x, mix(tail.x, heli.x, up), k), y: mix(ROOF.y - 6, mix(tail.y + 2, heli.y, up), k), z: mix(ROOF.z, mix(tail.z, heli.z, up), k) };
    return { ...from, ...towards(from, aim), roll: 0, fov: mix(48, 58, k) };
  }
  if (t < PART.bridge) {
    const from = { x: heli.x - AVENUE.x * 27 + 4, y: heli.y + 6.5, z: heli.z - AVENUE.z * 27 };
    return { ...from, ...towards(from, { x: heli.x + AVENUE.x * 30, y: heli.y - 5, z: heli.z + AVENUE.z * 30 }), roll: heli.roll * 0.2, fov: 60 };
  }
  if (t < PART.hover) {
    const [ex, ez] = walk(RISE + 92, 3), from = { x: ex, y: floor(ex, ez) + 1.7, z: ez };
    return { ...from, ...towards(from, heli), roll: 0, fov: 50 };
  }
  if (t < PART.fall) {
    const s = t - PART.hover, ahead = mix(-2.6, 0, ease((s - (PART.fall - PART.hover) + 1) / 0.9));
    return {
      x: x - Math.sin(yaw) * ahead, y: heli.y + 0.35, z: z - Math.cos(yaw) * ahead,
      yaw, pitch: mix(-0.3, -0.95, ease((s - (PART.fall - PART.hover) + 3.4) / 2.2)), roll: 0, fov: 74,
    };
  }
  if (t < PART.land) {
    const s = t - PART.fall, k = s / (PART.land - PART.fall), top = helicopterAt(PART.fall, start).y + 0.35;
    // Down at the road, up at the helicopter, and down again for the landing.
    const up = ease((s - 0.25) / 0.9), down = ease((s - 2.7) / 1.1);
    return {
      x, z, yaw, y: mix(top, start.y + 0.8, k ** 1.7),
      pitch: mix(mix(-0.95, 1.3, up), -1.25, down), roll: Math.sin(s * 1.3) * 0.12 * (1 - down), fov: 74,
    };
  }
  const k = ease((t - PART.land - 0.5) / (PART.end - PART.land - 0.6));
  return { x, z, yaw, y: start.y + mix(0.8, STANDING, k), pitch: mix(-1.25, 0, k), roll: 0, fov: 74 };
}

export type Cue = 'alert' | 'touch' | 'screech' | 'jolt' | 'jump' | 'title' | 'land' | 'suit';
export const CUES: { at: number; cue: Cue }[] = [
  { at: PART.touch, cue: 'touch' },
  { at: PART.touch + 0.5, cue: 'alert' },
  { at: PART.touch + 1.7, cue: 'alert' },
  { at: PART.roof + 0.3, cue: 'screech' },
  { at: PART.roof + 1.3, cue: 'screech' },
  { at: PART.hit, cue: 'jolt' },
  { at: PART.lift + 1.4, cue: 'alert' },
  { at: PART.fall, cue: 'jump' },
  { at: PART.fall + 0.6, cue: 'title' },
  { at: PART.land, cue: 'land' },
  { at: PART.land + 0.8, cue: 'suit' },
];
