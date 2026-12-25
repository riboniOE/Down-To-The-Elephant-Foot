import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { middle, rimTo, inside, type Prism } from '../src/level/shapes';
import { IDLE, RULES, World, type Controls } from '../src/sim/world';

const DT = 1 / 60;
const levels = new Map(CHAPTERS.map((c) => [c.id, buildCity(c.map, c.source)]));
/** The same numbers every time, so that a failure can be repeated. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const quiet = (id: string) => { const w = new World(levels.get(id as 'city')!, dice(3)); w.monsters.length = w.anomalies.length = w.pickups.length = 0; return w; };
const put = (w: World, x: number, z: number, y?: number) => { w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z, y); };
const run = (w: World, seconds: number, c: Partial<Controls> = {}) => {
  const seen: string[] = [];
  let top = -Infinity;
  for (let t = 0; t < seconds; t += DT) {
    w.update(DT, { ...IDLE, yaw: w.yaw, ...c, jump: !!c.jump && t === 0 });
    top = Math.max(top, w.y);
    seen.push(...w.events.map((e) => e.type));
  }
  return { seen, top };
};
/** Stands `gap` metres in front of the long side of a block and looks at it. */
const face = (w: World, p: Prism, gap: number, side = 1) => {
  const [a, b] = p.outline, [mx, mz] = middle(p.outline), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / l) * side, nz = ((b[0] - a[0]) / l) * side;
  put(w, mx + nx * gap, mz + nz * gap);
  w.yaw = Math.atan2(nx, nz);
  return () => (w.x - mx) * nx + (w.z - mz) * nz;
};

describe('jumping', () => {
  it('lifts the player by a set height and lets them down again', () => {
    const w = quiet('city');
    put(w, 30, 60);
    const from = w.y, { seen, top } = run(w, 1.2, { jump: true });
    expect(top - from).toBeGreaterThan(RULES.jump - 0.1);
    expect(top - from).toBeLessThan(RULES.jump + 0.05);
    expect(w.airborne).toBe(false);
    expect(w.y).toBeCloseTo(w.terrain.floorAt(w.x, w.z), 1);
    expect(seen.filter((e) => e === 'jump' || e === 'touchdown' || e === 'landed')).toEqual(['jump', 'touchdown']);
    expect(w.suit.health).toBe(100);
  });

  it('cannot be done again in the air', () => {
    const w = quiet('city');
    put(w, 30, 60);
    run(w, 0.3, { jump: true });
    expect(run(w, 0.1, { jump: true }).seen).not.toContain('jump');
  });

  /** The low body of the car whose middle is at `at`, and its cabin. */
  const parts = (w: World, at: number[]) => w.level.prisms.filter((p) => p.hop && p.unseen && inside(p.outline, at[0], at[1]));

  it('leads onto the bonnet of a car, from there onto its roof, and down on the other side', () => {
    const w = quiet('road'), at = w.level.source.cars[1], { turn } = w.level.entities.find((e) => e.kind === 'car' && e.x === at[0] && e.z === at[1])!;
    const [body, cabin] = parts(w, at), nose = [-Math.sin(turn), -Math.cos(turn)], along = () => (w.x - at[0]) * nose[0] + (w.z - at[1]) * nose[1];
    put(w, at[0] + nose[0] * 5, at[1] + nose[1] * 5);
    w.yaw = turn + Math.PI;
    run(w, 1, { forward: 1 });
    expect(along()).toBeGreaterThan(3);
    run(w, 0.3, { forward: 1, jump: true });
    run(w, 0.8);
    expect(w.y).toBeCloseTo(body.y1, 1);
    // The cabin cannot be walked onto.
    run(w, 0.6, { forward: 1 });
    expect(w.y).toBeCloseTo(body.y1, 1);
    run(w, 0.35, { forward: 1, jump: true });
    run(w, 1);
    expect(w.y).toBeCloseTo(cabin.y1, 1);
    run(w, 1.2, { forward: 1 });
    expect(along()).toBeLessThan(-3);
    expect(w.y).toBeLessThan(body.y1 - 0.5);
  });

  it('never clears a car in one go', () => {
    for (const id of ['road', 'city', 'duga', 'plant', 'walk']) {
      const w = quiet(id);
      for (const at of w.level.source.cars) {
        const [body, cabin] = parts(w, at);
        for (const side of [-1, 1]) for (const sprint of [false, true]) for (const gap of [1.7, 2.1, 2.5, 3, 3.5, 4]) {
          const off = face(w, cabin, gap, side);
          if (w.terrain.isBlocked(w.x, w.z) || Math.abs(w.y - body.base) > 0.3) continue;
          w.suit.health = w.suit.power = 100;
          w.suit.rads = 0;
          run(w, 0.85, { forward: 1, sprint, jump: true });
          expect(off(), `${id}: over the car at ${at.map((v) => v.toFixed(1))} from ${gap}`).toBeGreaterThan(1.5);
        }
      }
    }
  });

  it('never leads over the fence around a chapter, a railing of the bridge or a shut door', () => {
    for (const [id, pick] of [['road', (p: Prism) => p.open && p.y1 - p.base > 2], ['road', (p: Prism) => p.open && p.y1 - p.base < 1.5], ['plant', (p: Prism) => p.open], ['city', (p: Prism) => p.side === 'gable' && p.y1 - p.base < 3.2 && p.y1 - p.base > 2.6]] as [string, (p: Prism) => boolean | undefined][]) {
      const w = quiet(id), { perimeter } = w.level.source, all = w.level.prisms.filter(pick);
      expect(all.length).toBeGreaterThan(20);
      for (const p of all.filter((_, i) => i % 7 === 0)) for (const side of [-1, 1]) for (const gap of [1.2, 3]) {
        face(w, p, gap, side);
        if (!inside(perimeter, w.x, w.z) || w.terrain.isBlocked(w.x, w.z)) continue;
        w.suit.health = w.suit.power = 100;
        w.suit.rads = 0;
        run(w, 1.1, { forward: 1, sprint: true, jump: true });
        expect(inside(perimeter, w.x, w.z), `${id}: over the fence at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).toBe(true);
      }
    }
    for (const id of ['sewer', 'inside']) {
      const w = quiet(id), door = { ...w.level.door };
      for (const side of [-1, 1]) {
        const off = face(w, door, 1.5, side);
        if (!w.level.inside!.roomAt(w.x, w.z)) continue;
        for (let i = 0; i < 4; i++) run(w, 1, { forward: 1, sprint: true, jump: true });
        expect(off(), `${id}: through the door`).toBeGreaterThan(0.5);
      }
    }
  });

  it('does not put the head through a ceiling', () => {
    const w = quiet('sewer');
    put(w, 3, 80);
    const room = w.level.inside!.roomAt(w.x, w.z)!;
    expect(run(w, 1, { jump: true }).top + RULES.eye).toBeLessThan(room.top - 0.1);
  });

  it.each(CHAPTERS.map((c) => c.id))('keeps somebody who jumps about at random inside the chapter: %s', (id) => {
    const w = quiet(id), rnd = dice(11), { level, terrain } = w, { perimeter } = level.source, hoist = level.source.lifts?.[0].at;
    // Where a chapter begins on a roof, most of it lies at the foot of the lift.
    const walk = hoist ? terrain.distancesTo(...hoist, [], 30000, level.ground.at(...hoist)) : terrain.distancesTo(w.x, w.z, [], 30000, w.y);
    const spots: [number, number, number][] = [], look = (x: number, z: number, y?: number) => {
      const f = terrain.floorAt(x, z, y);
      if (walk[terrain.cellAt(x, z, f)] >= 0 && !terrain.isBlocked(x, z, f) && (level.inside || (inside(perimeter, x, z) && rimTo(perimeter, x, z) > 0.8))) spots.push([x, z, f]);
    };
    for (const p of level.prisms) if (p.hop) { const a = rnd() * 6.28; look(p.outline[0][0] + Math.cos(a) * 1.8, p.outline[0][1] + Math.sin(a) * 1.8, p.house ? p.y0 + 0.1 : undefined); }
    const { x0, z0, x1, z1 } = level.bounds;
    // Slopes along the edge are where a jump gets highest.
    for (const [ax, az] of perimeter) for (let i = 0; i < 6; i++) look(ax + (rnd() - 0.5) * 24, az + (rnd() - 0.5) * 24);
    for (let i = 0; i < 1500; i++) look(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0));
    const bad: string[] = [], n = 60;
    for (let i = 0; i < n; i++) {
      // A new player each time, because a ride down a shaft would otherwise go on.
      const p = quiet(id), [x, z, y] = spots[Math.floor((i * spots.length) / n)];
      Object.assign(p, { x, z, y });
      let yaw = 0;
      for (let t = 0; t < 300 && !p.ride; t++) {
        if (t % 50 === 0) yaw = rnd() * 6.28;
        p.suit.health = p.suit.power = 100;
        p.suit.rads = 0;
        p.update(DT, { ...IDLE, yaw, forward: 1, sprint: i % 2 === 0, jump: rnd() < 0.2 });
        if (level.inside ? level.inside.roomAt(p.x, p.z) : inside(perimeter, p.x, p.z)) continue;
        bad.push(`from ${[x, z].map((v) => v.toFixed(1))} to ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
        break;
      }
    }
    expect(bad).toEqual([]);
  }, 60000);
});
