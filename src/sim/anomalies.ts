import { slipAhead } from './slip';
import type { Point } from './weapons';
import type { Monster, World } from './world';

/** What an anomaly does to whoever steps in: crushes, empties the battery, burns, or throws into the air. */
export type AnomalyKind = 'crush' | 'shock' | 'flame' | 'spring';
/** The suit also notices the place where time has slipped; see slip.ts. */
export type Sensed = AnomalyKind | 'slip';
/** `burning` is only for a jet of fire, which goes on for a while. */
export interface Anomaly { kind: AnomalyKind; x: number; z: number; y: number; state: 'armed' | 'firing' | 'burning' | 'dormant'; timer: number; /** A bolt set it off this time. */ probed?: boolean }

/** How near something has to come, seconds until it goes off, how far it reaches then, and seconds of rest after that. */
export const ANOMALIES: Record<AnomalyKind, { trigger: number; fuse: number; reach: number; rest: number }> = {
  crush: { trigger: 1.5, fuse: 0.9, reach: 2, rest: 5 },
  shock: { trigger: 1.8, fuse: 0.45, reach: 3.4, rest: 6 },
  flame: { trigger: 1.4, fuse: 0.3, reach: 1.7, rest: 4.5 },
  spring: { trigger: 1.4, fuse: 0.08, reach: 1.9, rest: 3 },
};
/** How far and how hard the crushing one pulls, and what it does in the end. */
export const CRUSH = { pull: 2.8, damage: 70 };
/** `bare` is the damage without a battery that takes the worst of it. */
export const SHOCK = { drain: 45, damage: 14, bare: 40 };
/** Seconds that a jet burns, seconds between two burns, the damage of each, and how high it goes. */
export const FLAME = { burn: 2.6, every: 0.4, damage: 13, high: 5 };
/** Metres per second, upwards and in the direction the player was walking. A jump of the suit begins with 5.5. */
export const SPRING = { up: 12.6, on: 9, damage: 60 };
/** The suit warns this near to one, and again only after it has been this far away from all of them. The HUD suffers within `noise`. */
export const SENSE = { near: 14, far: 20, noise: 13, height: 4 };
/** From how far away the suit can learn what a kind does, when a bolt sets one off. */
const WATCHED = 30;

type Place = { x: number; z: number; y: number };
const near = (a: Anomaly, p: Place, r: number) => Math.hypot(a.x - p.x, a.z - p.z) < r && Math.abs(a.y - p.y) < 3;
const above = ({ x, y, z }: Place, up: number): Point => ({ x, y: y + up, z });

export function updateAnomalies(w: World, dt: number): void {
  const walks = (m: Monster) => m.state !== 'dead' && !w.flies(m);
  for (const a of w.anomalies) {
    const { trigger, fuse, reach, rest } = ANOMALIES[a.kind], before = a.timer;
    a.timer -= dt;
    if (a.state === 'dormant') { if (a.timer <= 0) a.state = 'armed'; continue; }
    if (a.state === 'armed') {
      // A bolt lying on the ground no longer counts: only movement wakes it.
      const probed = w.bolts.some((b) => (b.vx || b.vy || b.vz) && near(a, b, trigger));
      const touched = probed || near(a, w, trigger)
        || w.jars.some((j) => !j.open && near(a, j, trigger))
        || w.monsters.some((m) => walks(m) && near(a, m, trigger));
      if (!touched) continue;
      a.state = 'firing';
      a.probed = probed;
      a.timer = fuse;
      w.events.push({ type: 'anomalyFire', kind: a.kind, at: above(a, 1) });
      continue;
    }
    if (a.state === 'burning') {
      // Every so often whatever stands in the fire is burnt once more.
      if (Math.floor(before / FLAME.every) !== Math.floor(a.timer / FLAME.every)) burn(w, a, reach);
      if (a.timer > 0) continue;
    } else {
      if (a.kind === 'crush') pull(w, a, dt);
      if (a.timer > 0) continue;
      goOff(w, a, reach);
      if (a.kind === 'flame') { a.state = 'burning'; a.timer = FLAME.burn; continue; }
    }
    a.state = 'dormant';
    a.timer = rest;
  }
  sense(w);
}

function goOff(w: World, a: Anomaly, reach: number): void {
  const hit = near(a, w, reach), prey = w.monsters.filter((m) => m.state !== 'dead' && !w.flies(m) && near(a, m, reach));
  w.noise(a, 22);
  if (a.probed && w.distance(a) < WATCHED) w.events.push({ type: 'shown', kind: a.kind });
  // Fire says so itself, because one can also walk into it later.
  if (hit && a.kind !== 'flame') w.events.push({ type: 'caught', kind: a.kind });
  if (a.kind === 'crush') {
    w.events.push({ type: 'anomalyCrush', at: above(a, 1.2) });
    if (hit) w.hurtPlayer(CRUSH.damage);
    for (const m of prey) w.damageMonster(m, 200, false);
    for (let i = w.bolts.length; i--;) if (near(a, w.bolts[i], reach)) w.bolts.splice(i, 1);
  } else if (a.kind === 'shock') {
    w.events.push({ type: 'discharge', at: above(a, 0.9), struck: [...hit ? [above(w, 1)] : [], ...prey.map((m) => above(m, 1.2))] });
    if (hit) {
      w.hurtPlayer(w.suit.powered ? SHOCK.damage : SHOCK.bare);
      w.suit.drain(SHOCK.drain);
    }
    for (const m of prey) w.damageMonster(m, 90, true);
  } else if (a.kind === 'flame') {
    w.events.push({ type: 'jet', at: above(a, 0.3) });
    burn(w, a, reach);
  } else {
    w.events.push({ type: 'launch', at: above(a, 0.2), player: hit });
    if (hit) w.launch(SPRING.up, SPRING.on);
    for (const b of w.bolts) if (near(a, b, reach)) b.vy = SPRING.up * 1.2;
    for (const j of w.jars) if (!j.open && near(a, j, reach)) j.vy = SPRING.up;
    for (const m of prey) w.damageMonster(m, SPRING.damage, true);
  }
}

function burn(w: World, a: Anomaly, reach: number): void {
  if (Math.hypot(a.x - w.x, a.z - w.z) < reach && w.y > a.y - 1 && w.y < a.y + FLAME.high) { w.hurtPlayer(FLAME.damage); w.events.push({ type: 'caught', kind: a.kind }); }
  for (const m of w.monsters) if (m.state !== 'dead' && !w.flies(m) && near(a, m, reach)) w.damageMonster(m, 30, true);
}

function pull(w: World, a: Anomaly, dt: number): void {
  const drag = (p: Place, strength: number, move: (dx: number, dz: number) => { x: number; z: number }) => {
    const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz);
    if (d > CRUSH.pull || d < 0.1 || Math.abs(a.y - p.y) > 3) return;
    const step = Math.min(d, strength * dt), to = move((dx / d) * step, (dz / d) * step);
    p.x = to.x; p.z = to.z;
  };
  drag(w, 3.4, (dx, dz) => w.glide(dx, dz));
  for (const m of w.monsters) if (m.state !== 'dead' && !w.flies(m)) drag(m, 5, (dx, dz) => w.terrain.move(m.x, m.z, dx, dz, 0.5, m.y));
  for (const b of w.bolts) if (near(a, b, CRUSH.pull)) { b.vx = b.vz = 0; b.vy = 3; b.x = a.x; b.z = a.z; }
}

/** What the suit notices of them. */
function sense(w: World): void {
  let kind: Sensed | null = null, far = Infinity, loud = 0;
  for (const a of w.anomalies) {
    const d = Math.abs(a.y - w.y) < SENSE.height ? w.distance(a) : Infinity;
    if (d < far) { far = d; kind = a.kind; loud = { armed: 0.7, firing: 1, burning: 0.85, dormant: 0.4 }[a.state]; }
  }
  const d = slipAhead(w);
  if (d < far) { far = d; kind = 'slip'; loud = 0.5; }
  w.unrest = kind ? loud * Math.max(0, 1 - far / SENSE.noise) : 0;
  if (kind && far < SENSE.near) {
    if (!w.warnedOf.includes(kind)) {
      w.events.push({ type: 'detected', kind, again: w.warnedOf.length > 0 });
      w.warnedOf.push(kind);
    }
  } else if (w.warnedOf.length && (!kind || far > SENSE.far)) {
    w.warnedOf.length = 0;
    w.events.push({ type: 'undetected' });
  }
}
