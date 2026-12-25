import type { Monster, World } from './world';

/** The newer creatures of the Zone. Each has a method of its own here; the older ones live in world.ts. */
export type Beast = 'nav' | 'kikimora' | 'volot' | 'anchutka';
export const BEASTS: Beast[] = ['nav', 'kikimora', 'volot', 'anchutka'];
export const isBeast = (kind: Monster['kind']): kind is Beast => (BEASTS as string[]).includes(kind);

/** Strength, and the size of the target. `head` is how much of the top counts as the head. */
export const BODY: Record<Beast, { hp: number; height: number; radius: number; head: number }> = {
  nav: { hp: 40, height: 1.1, radius: 0.75, head: 0 },
  kikimora: { hp: 84, height: 1.75, radius: 0.6, head: 0.5 },
  volot: { hp: 480, height: 3.3, radius: 1.05, head: 0 },
  anchutka: { hp: 26, height: 0.95, radius: 0.42, head: 0 },
};

export const NAV = { speed: 9, dive: 15, ring: 10, high: 6.5, windup: 0.55, dash: 1.5, damage: 13 };
export const KIKIMORA = { speed: 5.4, near: 7, far: 15, windup: 0.65, spit: 15, damage: 13, rads: 5 };
export const VOLOT = { speed: 3.1, charge: 13, windup: 1, run: 1.7, stun: 2.6, damage: 40, plate: 0.5, sore: 1.7 };
export const ANCHUTKA = { speed: 7.8, fuse: 0.55, blast: 3, damage: 24 };

/** Something a kikimora has spat. */
export interface Spit { id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }

export const angleTo = (m: Monster, x: number, z: number) => Math.atan2(-(x - m.x), -(z - m.z));
export const between = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const face = (m: Monster, to: number, most: number) => { m.yaw += Math.max(-most, Math.min(most, between(to, m.yaw))); };

/** Walks along the ground. Returns how much of the step was possible, 0 to 1. */
export function go(w: World, m: Monster, x: number, z: number, step: number, r = 0.5): number {
  const to = w.terrain.move(m.x, m.z, x * step, z * step, r, m.y), moved = Math.hypot(to.x - m.x, to.z - m.z);
  if (w.level.inside?.isPit(to.x, to.z)) return 0;
  m.x = to.x; m.z = to.z;
  return moved / (step || 1);
}
export const settle = (w: World, m: Monster, dt: number) => { m.y += (w.terrain.floorAt(m.x, m.z, m.y) - m.y) * Math.min(1, dt * 12); };

/** Keeps a group from standing in one place. */
export function apart(w: World, m: Monster, dir: [number, number], room: number): [number, number] {
  let [x, z] = dir;
  for (const o of w.monsters) {
    const ox = m.x - o.x, oz = m.z - o.z, d = Math.hypot(ox, oz);
    if (o !== m && o.state !== 'dead' && d < room && d > 0.01) { x += (ox / d) * 0.8; z += (oz / d) * 0.8; }
  }
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}

/** Towards the player: straight on in plain sight, else along the way there. */
export function approach(w: World, m: Monster, sees: boolean): [number, number] | null {
  const to = sees ? w : w.wayFrom(m);
  if (!to) return null;
  const dx = to.x - m.x, dz = to.z - m.z, l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

/** One step of a creature that has noticed the player and is not staggered. `d` is how far away the player is. */
export function hunt(w: World, m: Monster, d: number, sees: boolean, dt: number): void {
  if (m.kind === 'nav') nav(w, m, d, sees, dt);
  else if (m.kind === 'kikimora') kikimora(w, m, d, sees, dt);
  else if (m.kind === 'volot') volot(w, m, d, sees, dt);
  else anchutka(w, m, d, sees, dt);
}

/** The Nav circles overhead, hangs in the air for a moment, and dives. */
function nav(w: World, m: Monster, d: number, sees: boolean, dt: number): void {
  const floor = w.terrain.floorAt(m.x, m.z, m.y);
  if (m.state === 'attack') {
    if (m.timer > NAV.dash) {
      // It folds its wings. That is the moment to shoot.
      face(m, angleTo(m, w.x, w.z), 7 * dt);
      m.y += dt * 1.4;
      return;
    }
    if (!m.aim) m.aim = { x: w.x, y: w.y + 1.3, z: w.z };
    const { aim } = m, dx = aim.x - m.x, dy = aim.y - m.y, dz = aim.z - m.z, l = Math.hypot(dx, dy, dz) || 1, step = NAV.dive * dt;
    go(w, m, dx / l, dz / l, step, 0.4);
    m.y = Math.max(floor + 0.6, m.y + (dy / l) * step);
    m.moving = true;
    const touched = d < 1.5 && Math.abs(m.y - w.y - 1.2) < 1.6;
    if (touched) w.strike(m, NAV.damage);
    if (touched || l < 0.7 || m.timer <= 0) {
      m.state = 'chase';
      m.cooldown = 2.2 + w.random() * 1.8;
      delete m.aim;
    }
    return;
  }
  const high = floor + NAV.high + Math.sin(w.time * 1.3 + m.id * 2) * 0.9;
  m.y += Math.max(-3 * dt, Math.min(5 * dt, high - m.y));
  const to = approach(w, m, sees);
  if (!to) return;
  let [x, z] = to;
  if (sees && d < NAV.ring + 6) {
    const way = m.id % 2 ? 1 : -1, pull = Math.max(-1, Math.min(1, (d - NAV.ring) / 4));
    [x, z] = [-to[1] * way + to[0] * pull, to[0] * way + to[1] * pull];
  }
  [x, z] = apart(w, m, [x, z], 3);
  if (go(w, m, x, z, NAV.speed * dt, 0.4) < 0.3) m.cooldown -= dt;
  m.moving = true;
  face(m, Math.atan2(-x, -z), 4 * dt);
  // One at a time, so that there is always a way out.
  if (m.cooldown <= 0 && sees && d < NAV.ring + 5 && m.y > floor + 3.5 && !w.monsters.some((o) => o.kind === 'nav' && o.state === 'attack')) {
    m.state = 'attack';
    m.timer = NAV.windup + NAV.dash;
    w.events.push({ type: 'screech', at: { x: m.x, y: m.y, z: m.z } });
  }
}

/** The Kikimora keeps away, walks sideways and spits. */
function kikimora(w: World, m: Monster, d: number, sees: boolean, dt: number): void {
  const toPlayer = angleTo(m, w.x, w.z);
  settle(w, m, dt);
  if (m.state === 'attack') {
    face(m, toPlayer, 5 * dt);
    if (m.timer > 0) return;
    m.state = 'chase';
    m.cooldown = 1.5 + w.random() * 1.2;
    // It leads the target a little, so walking on in a straight line is not enough.
    const from = { x: m.x - Math.sin(m.yaw) * 0.5, y: m.y + 1.35, z: m.z - Math.cos(m.yaw) * 0.5 };
    const flight = d / KIKIMORA.spit, tx = w.x + w.drift.x * flight * 0.6, tz = w.z + w.drift.z * flight * 0.6;
    const dx = tx - from.x, dz = tz - from.z, l = Math.hypot(dx, dz) || 1, t = l / KIKIMORA.spit;
    w.spits.push({ id: w.id(), ...from, vx: dx / t, vy: (w.y + 1.3 - from.y) / t + 4 * t, vz: dz / t, life: 4 });
    w.events.push({ type: 'spit', at: from });
    return;
  }
  const to = approach(w, m, sees);
  if (!to) return;
  if (sees && m.cooldown <= 0 && d < KIKIMORA.far + 4) {
    m.state = 'attack';
    m.timer = KIKIMORA.windup;
    w.events.push({ type: 'chitter', at: { x: m.x, y: m.y + 1, z: m.z } });
    return;
  }
  let [x, z] = to;
  if (sees && d < KIKIMORA.far) {
    const way = m.id % 2 ? 1 : -1, back = d < KIKIMORA.near ? -1.2 : 0.1;
    [x, z] = [-to[1] * way + to[0] * back, to[0] * way + to[1] * back];
  }
  [x, z] = apart(w, m, [x, z], 2.2);
  const got = go(w, m, x, z, KIKIMORA.speed * dt);
  // In a corner it tries the other way round.
  if (got < 0.25 && sees) { m.cooldown -= dt; go(w, m, -x, -z, KIKIMORA.speed * dt * 0.6); }
  m.moving = got > 0.1;
  face(m, sees ? toPlayer : Math.atan2(-x, -z), 7 * dt);
}

/** The Volot walks slowly, then lowers its head and runs in a straight line. A wall stuns it. */
function volot(w: World, m: Monster, d: number, sees: boolean, dt: number): void {
  const toPlayer = angleTo(m, w.x, w.z);
  settle(w, m, dt);
  if (m.state === 'attack') {
    if (m.timer > VOLOT.run) { face(m, toPlayer, 2.6 * dt); return; }
    const before = m.timer + dt > VOLOT.run;
    if (before) w.events.push({ type: 'roar', at: { x: m.x, y: m.y + 2, z: m.z } });
    face(m, toPlayer, 0.35 * dt);
    const got = go(w, m, -Math.sin(m.yaw), -Math.cos(m.yaw), VOLOT.charge * dt, 0.8);
    m.moving = true;
    if (d < 2.4 && Math.abs(between(toPlayer, m.yaw)) < 1.1) {
      w.strike(m, VOLOT.damage);
      w.shove(-Math.sin(m.yaw), -Math.cos(m.yaw), 9);
      m.state = 'chase';
      m.cooldown = 2.6;
    } else if (got < 0.35) {
      m.state = 'stagger';
      m.timer = VOLOT.stun;
      m.cooldown = 1.5;
      w.events.push({ type: 'slam', at: { x: m.x, y: m.y + 1, z: m.z } });
    } else if (m.timer <= 0) { m.state = 'chase'; m.cooldown = 1.8; }
    return;
  }
  if (sees && m.cooldown <= 0 && d < 24) {
    m.state = 'attack';
    m.timer = VOLOT.windup + VOLOT.run;
    w.events.push({ type: 'stomp', at: { x: m.x, y: m.y, z: m.z } });
    return;
  }
  // It does not come closer than it needs to for the next run.
  const to = approach(w, m, sees);
  if (!to) return;
  if (d > 3.5 || !sees) {
    const [x, z] = apart(w, m, to, 2.5);
    go(w, m, x, z, VOLOT.speed * dt, 0.6);
    m.moving = true;
    face(m, Math.atan2(-x, -z), 2.4 * dt);
  } else face(m, toPlayer, 2.4 * dt);
  if (w.random() < dt * 0.3) w.events.push({ type: 'growl', at: { x: m.x, y: m.y + 2, z: m.z } });
}

/** The Anchutka runs up, swells and bursts. */
function anchutka(w: World, m: Monster, d: number, sees: boolean, dt: number): void {
  settle(w, m, dt);
  if (m.state === 'attack') {
    face(m, angleTo(m, w.x, w.z), 8 * dt);
    if (m.timer <= 0) w.damageMonster(m, 999, false);
    return;
  }
  if (sees && d < 1.9) {
    m.state = 'attack';
    m.timer = ANCHUTKA.fuse;
    w.events.push({ type: 'fizz', at: { x: m.x, y: m.y + 0.5, z: m.z } });
    return;
  }
  const to = approach(w, m, sees);
  if (!to) return;
  // Never in a straight line.
  const sway = Math.sin(w.time * 5 + m.id * 1.7) * Math.min(0.8, d / 9);
  const [x, z] = apart(w, m, [to[0] - to[1] * sway, to[1] + to[0] * sway], 1.3);
  go(w, m, x, z, ANCHUTKA.speed * dt, 0.35);
  m.moving = true;
  face(m, Math.atan2(-x, -z), 10 * dt);
  if (w.random() < dt * 0.5) w.events.push({ type: 'giggle', at: { x: m.x, y: m.y + 0.6, z: m.z } });
}

/** What an anchutka does to everything around it, however it dies. */
export function burst(w: World, m: Monster): void {
  const at = { x: m.x, y: m.y + 0.5, z: m.z };
  w.events.push({ type: 'burst', at });
  const near = (p: { x: number; z: number; y: number }) => Math.abs(p.y - m.y) < 2.5 && Math.hypot(p.x - m.x, p.z - m.z) < ANCHUTKA.blast;
  if (near(w)) w.hurtPlayer(ANCHUTKA.damage * (1 - 0.6 * (w.distance(m) / ANCHUTKA.blast)));
  for (const o of w.monsters) if (o !== m && o.state !== 'dead' && near(o)) w.damageMonster(o, 60, true);
}

/** What is left of a hit. The Volot wears slabs in front, and is sore behind. */
export function soften(m: Monster, from: { x: number; z: number }): number {
  if (m.kind !== 'volot') return 1;
  const off = Math.abs(between(angleTo(m, from.x, from.z), m.yaw));
  if (off > 1.9) return VOLOT.sore;
  // With its head down after running into a wall it has no cover.
  return m.state === 'stagger' || off > 1.15 ? 1 : VOLOT.plate;
}

export function updateSpits(w: World, dt: number): void {
  for (const s of w.spits) {
    s.life -= dt;
    s.vy -= 8 * dt;
    const v = Math.hypot(s.vx, s.vy, s.vz), at = { x: s.x, y: s.y, z: s.z };
    if (Math.hypot(s.x - w.x, s.z - w.z) < 0.75 && s.y > w.y - 0.1 && s.y < w.y + 2.2) {
      s.life = 0;
      w.hurtPlayer(KIKIMORA.damage);
      w.suit.irradiate(KIKIMORA.rads, 1);
      w.events.push({ type: 'splat', at });
      continue;
    }
    const hit = w.terrain.raycast(s.x, s.y, s.z, s.vx / v, s.vy / v, s.vz / v, v * dt);
    if (hit) { s.life = 0; w.events.push({ type: 'splat', at: { x: hit.x, y: hit.y, z: hit.z } }); continue; }
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
  }
  w.spits = w.spits.filter((s) => s.life > 0);
}
