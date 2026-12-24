/**
 * The opening: a helicopter comes in from the reactor's side, circles the central
 * square, climbs over the avenue and drops the player where the game begins.
 * Only positions and times live here, so tests can check the whole flight.
 */
export interface Pose { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }
export interface Eye extends Pose { fov: number }
/** `y` is the height of the ground at the landing place. */
export interface Start { at: [number, number]; yaw: number; y: number }

/** When each part begins, in seconds. */
export const PART = { arrive: 0, circle: 6, hover: 16, fall: 19.4, land: 25.2, end: 27.4 };
/** The place in the square that the helicopter circles. */
export const SQUARE = { x: 28, z: 62 };

const ORBIT = 25, LOW = 17, HIGH = 118, STANDING = 1.75;
/** Unit vector from the city towards the reactor. */
const FROM = { x: 0.841, z: 0.541 };
const WATCHER = { x: 190, y: 27, z: 300 };

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const c = clamp(n); return c * c * (3 - 2 * c); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** The turn and tilt that look from one point to another. */
const towards = (from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) => ({
  yaw: Math.atan2(-(to.x - from.x), -(to.z - from.z)),
  pitch: Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z)),
});

export function helicopterAt(t: number, start: Start): Pose {
  if (t < PART.circle) {
    const k = t / PART.circle, d = mix(150, 13, k);
    // A little to one side, so that it passes the watcher and does not hit them.
    return {
      x: WATCHER.x + FROM.x * d + FROM.z * 7, y: mix(50, 35, ease(k)), z: WATCHER.z + FROM.z * d - FROM.x * 7,
      yaw: Math.atan2(FROM.x, FROM.z), pitch: -0.12, roll: Math.sin(t * 1.3) * 0.05,
    };
  }
  if (t < PART.hover) {
    const s = t - PART.circle, a = 2.1 + s * 0.3;
    return {
      x: SQUARE.x + Math.cos(a) * ORBIT, y: LOW + Math.sin(s * 0.9) * 0.6, z: SQUARE.z + Math.sin(a) * ORBIT,
      yaw: Math.atan2(Math.sin(a), -Math.cos(a)), pitch: -0.04, roll: -0.2 + Math.sin(s * 1.7) * 0.03,
    };
  }
  // The right-hand door faces the way the player will face after landing.
  const gone = Math.max(0, t - PART.fall), ahead = -2.4 + gone * gone * 1.1;
  return {
    x: start.at[0] - Math.sin(start.yaw) * ahead, y: HIGH + Math.sin(t * 1.4) * 0.3 + gone * 1.5,
    z: start.at[1] - Math.cos(start.yaw) * ahead,
    yaw: start.yaw + Math.PI / 2, pitch: 0, roll: Math.sin(t * 1.9) * 0.03 - ease(gone / 3) * 0.3,
  };
}

/** Where the picture is taken from. After `land` this is the player's own eye. */
export function eyeAt(t: number, start: Start): Eye {
  const heli = helicopterAt(t, start);
  if (t < PART.circle) {
    return { ...WATCHER, ...towards(WATCHER, heli), roll: 0, fov: 46 };
  }
  if (t < PART.hover) {
    const k = (t - PART.circle) / (PART.hover - PART.circle);
    const from = { x: heli.x, y: heli.y + 0.35, z: heli.z };
    const at = { x: mix(SQUARE.x, heli.x, 0.3), y: 1.5, z: mix(SQUARE.z, heli.z, 0.3) };
    return { ...from, ...towards(from, at), roll: heli.roll * 0.15, fov: mix(64, 33, ease(k * 1.4 - 0.2)) };
  }
  const [x, z] = start.at, { yaw } = start;
  if (t < PART.fall) {
    const s = t - PART.hover, out = ease((s - 2.5) / 0.9);
    const ahead = mix(-2.6, 0, out);
    return {
      x: x - Math.sin(yaw) * ahead, y: heli.y + 0.35, z: z - Math.cos(yaw) * ahead,
      yaw, pitch: mix(-0.45, -0.95, ease(s / 2.2)), roll: 0, fov: 74,
    };
  }
  if (t < PART.land) {
    const s = t - PART.fall, k = s / (PART.land - PART.fall);
    // Down at the street, up at the helicopter, and down again for the landing.
    const up = ease((s - 0.35) / 0.9), down = ease((s - 3.9) / 1.1);
    return {
      x, z, yaw, y: mix(HIGH + 0.35, start.y + 0.8, k ** 1.7),
      pitch: mix(mix(-0.95, 1.36, up), -1.25, down), roll: Math.sin(s * 1.3) * 0.12 * (1 - down), fov: 74,
    };
  }
  const k = ease((t - PART.land - 0.5) / (PART.end - PART.land - 0.6));
  return { x, z, yaw, y: start.y + mix(0.8, STANDING, k), pitch: mix(-1.25, 0, k), roll: 0, fov: 74 };
}

export type Cue = 'alert' | 'jolt' | 'jump' | 'title' | 'land' | 'suit';
export const CUES: { at: number; cue: Cue }[] = [
  { at: PART.circle + 1.6, cue: 'alert' },
  { at: PART.circle + 4.2, cue: 'alert' },
  { at: PART.hover - 1.7, cue: 'jolt' },
  { at: PART.fall, cue: 'jump' },
  { at: PART.fall + 0.9, cue: 'title' },
  { at: PART.land, cue: 'land' },
  { at: PART.land + 0.8, cue: 'suit' },
];
