import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { ROAD } from '../src/level/road';
import railsMap from '../src/level/rails-map.json';
import roadMap from '../src/level/road-map.json';
import { inside } from '../src/level/shapes';
import { IDLE, RULES, World, type Controls } from '../src/sim/world';
import { ofFriend } from './friend';

const DT = 1 / 60;
const { map, source, story } = CHAPTERS.find((c) => c.id === 'road')!;
const level = buildCity(map, source);
const makeWorld = () => new World(level, () => 0.5);
type Place = { x: number; z: number };
const facing = (w: World, p: Place) => Math.atan2(-(p.x - w.x), -(p.z - w.z));
const run = (w: World, seconds: number, c: Partial<Controls> = {}) => {
  const seen: string[] = [];
  for (let t = 0; t < seconds; t += DT) {
    w.update(DT, { ...IDLE, yaw: w.yaw, pitch: w.pitch, ...c });
    seen.push(...w.events.map((e) => e.type));
  }
  return seen;
};
/** The three anomalies side by side on the bridge. */
const gates = (w: World) => w.anomalies.filter((a) => Math.hypot(a.x + 201, a.z + 68) < 8);

describe('road map', () => {
  it('holds no names', () => {
    for (const map of [roadMap, railsMap]) {
      expect(map.source).toContain('OpenStreetMap');
      for (const b of map.buildings) expect(Object.keys(b).sort()).toEqual(['id', 'kind', 'levels', 'p']);
      for (const r of map.roads) expect(Object.keys(r).sort()).toEqual(['kind', 'p', 'width']);
    }
  });
});

describe('road level', () => {
  it('puts nothing inside a wall or out of reach', () => {
    const w = makeWorld();
    w.terrain.doorShut = false;
    const dist = w.terrain.distancesTo(w.x, w.z);
    const spots = [...ROAD.ambush, ...ROAD.khortAmbush!, ...ROAD.leshyAmbush!].map(([x, z]) => ({ x, z }));
    for (const p of [...w.stashes.filter((s) => !s.car && !s.fixed), ...w.notes, ...w.monsters, ...w.anomalies, w.artefact, w.exit, ...spots]) {
      expect(w.terrain.isBlocked(p.x, p.z), `${JSON.stringify(p)} is in a wall`).toBe(false);
      expect(w.terrain.nextStep(p.x, p.z, dist), `${JSON.stringify(p)} is out of reach`).not.toBeNull();
    }
  });

  it('carries the road over the railway without a step', () => {
    const w = makeWorld();
    const line = ROAD.bank!.line, a = line[1], b = line[3];
    let last = w.terrain.floorAt(...a), highest = -Infinity, over = 0;
    for (let i = 1; i <= 1200; i++) {
      // The road bends a little, so the walk follows its corners.
      const corner = line[2], half = i <= 600, k = half ? i / 600 : (i - 600) / 600, [p, q] = half ? [a, corner] : [corner, b];
      const x = p[0] + (q[0] - p[0]) * k, z = p[1] + (q[1] - p[1]) * k, y = w.terrain.floorAt(x, z);
      expect(Math.abs(y - last), `at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.35);
      last = y;
      highest = Math.max(highest, y - level.ground.land(x, z));
      over = Math.max(over, y - level.ground.at(x, z));
    }
    expect(highest).toBeGreaterThan(6);
    expect(over).toBeGreaterThan(5);
  });

  it('never lets the player off the bridge or through the wire', () => {
    for (const [x, z] of [ROAD.start.at, [-640, -30], [-256, -84], [-232, -62], [-210, -82], [-190, -50], [0, 60], [260, 200]]) {
      const w = makeWorld();
      w.monsters.length = w.anomalies.length = 0;
      w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z);
      for (let i = 0; i < 7; i++) {
        w.suit.health = w.suit.power = 100; w.suit.rads = 0;
        run(w, 4, { forward: 1, strafe: 0.4, sprint: true, yaw: i * 2.1 });
        expect(w.terrain.isBlocked(w.x, w.z)).toBe(false);
        expect(inside(ROAD.perimeter, w.x, w.z), `outside at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).toBe(true);
      }
    }
  });
});

describe('leshy', () => {
  /** An open stretch of the avenue, with one leshy ten metres ahead. */
  const meet = () => {
    const w = makeWorld();
    w.monsters.length = 0;
    const [x, z] = [-1060, -14];
    w.x = x; w.z = z; w.y = w.terrain.floorAt(w.x, w.z);
    const m = w.spawn(w.x + 5.6, w.z + 8.3, 'leshy');
    m.state = 'chase';
    w.yaw = facing(w, m);
    return { w, m };
  };

  it('stands still while it is watched, and can be shot', () => {
    const { w, m } = meet(), { x, z } = m;
    run(w, 3);
    expect(Math.hypot(m.x - x, m.z - z)).toBeLessThan(0.01);
    w.pitch = -0.04;
    run(w, 3, { fire: true });
    expect(m.state).toBe('dead');
    expect(w.suit.health).toBeGreaterThan(95);
  });

  it('comes closer behind the back of the player, and strikes', () => {
    const { w } = meet();
    const seen = run(w, 6, { yaw: w.yaw + Math.PI });
    expect(seen).toContain('strike');
    expect(seen).not.toContain('alert');
  });

  it('is said to wait as well when nobody moves', () => {
    const { w } = meet(), beat = story.beats.find((b) => b.id === 'waiting')!;
    run(w, 9);
    expect(beat.when(w)).toBe(false);
    run(w, 1.5);
    expect(beat.when(w)).toBe(true);
  });

  it('stops as soon as the player turns round', () => {
    const { w, m } = meet(), yaw = w.yaw;
    run(w, 0.8, { yaw: yaw + Math.PI });
    const { x, z } = m;
    run(w, 3, { yaw: facing(w, m) });
    expect(Math.hypot(m.x - x, m.z - z)).toBeLessThan(0.2);
    expect(w.suit.health).toBeGreaterThan(95);
  });
});

describe('the third chapter', () => {
  it('hears creatures once the Deadringer is taken, and warns as before', () => {
    const w = makeWorld();
    w.monsters.length = 0;
    w.x = 60; w.z = 90;
    run(w, 1);
    const { dose, interference } = w;
    expect(interference).toBeGreaterThan(0.1);
    w.spawn(w.x, w.z - 30, 'leshy'); w.spawn(w.x, w.z - 20); w.spawn(w.x, w.z - 18, 'hag'); w.spawn(w.x, w.z - 60);
    expect(w.contacts).toHaveLength(0);
    w.artefact.taken = true;
    // The far one is out of reach, and a hag is only ash by day.
    expect(w.contacts.map((m) => m.kind)).toEqual(['likho', 'leshy']);
    w.contacts[0].state = 'dead';
    expect(w.contacts.map((m) => m.kind)).toEqual(['leshy']);
    w.monsters.length = 0;
    run(w, 1);
    expect(w.dose).toBeCloseTo(dose, 1);
    expect(w.interference).toBeGreaterThan(0.1);
  });

  it('is hurt more by a blow, and by nothing else, with the Deadringer', () => {
    const w = makeWorld(), m = w.spawn(w.x, w.z - 2), lost = (hit: () => void) => { w.suit.health = 100; w.suit.power = 0; hit(); return 100 - w.suit.health; };
    expect(lost(() => w.strike(m, 10))).toBeCloseTo(10);
    w.artefact.taken = true;
    expect(lost(() => w.strike(m, 10))).toBeCloseTo(10 * RULES.harder);
    expect(lost(() => w.hurtPlayer(10))).toBeCloseTo(10);
  });

  it('keeps the Deadringer to the end, and has it in no chapter before', () => {
    const at = CHAPTERS.findIndex((c) => c.id === 'road');
    // Whoever gives the stones back goes on without it.
    for (const [i, c] of CHAPTERS.entries()) expect(c.source.ringer, c.id).toBe(i < at || c.id === 'defence' || c.id === 'dome' ? undefined : i === at ? 'here' : 'carried');
  });

  it('can be finished from start to exit, and every line is spoken', () => {
    const w = makeWorld();
    w.monsters.length = w.stashes.length = 0;
    const spoken = new Set<string>();
    const listen = () => { for (const b of story.beats) if (b.when(w)) spoken.add(b.id); };
    const steer = (to: Place) => {
      w.monsters.length = 0;
      w.update(DT, { ...IDLE, yaw: facing(w, to), forward: 1 });
      listen();
    };
    const walkTo = (goal: Place, near: number) => {
      const dist = w.terrain.distancesTo(goal.x, goal.z, w.anomalies);
      for (let i = 0; i < 60 * 300 && w.status === 'playing' && w.distance(goal) > near; i++) {
        steer(w.distance(goal) < 3 ? goal : w.terrain.nextStep(w.x, w.z, dist) ?? goal);
      }
      if (w.status === 'playing') expect(w.distance(goal), `stuck at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).toBeLessThan(near + 0.1);
    };
    const cross = (a: Place & { state: string }, from: Place, to: Place) => {
      walkTo(from, 0.3);
      run(w, DT, { yaw: facing(w, a), pitch: -0.4, bolt: true });
      for (let i = 0; i < 180 && a.state !== 'dormant'; i++) run(w, DT);
      expect(a.state).toBe('dormant');
      while (w.distance(a) > 0.3) steer(a);
      while (w.distance(to) > 0.4) steer(to);
      expect(w.suit.health).toBeGreaterThan(60);
    };
    // A walker who takes the straight way does not look out for the loose anomalies in the forest, so only the ones that bar the way stay.
    for (let i = w.anomalies.length - 1; i >= 0; i--) if (!gates(w).includes(w.anomalies[i]) && i < w.anomalies.length - 8) w.anomalies.splice(i, 1);
    // Out of the tunnel, 900 metres along the rails, and up the bank to the road.
    for (const [i, [x, z]] of ROAD.way!.slice(0, 3).entries()) { walkTo({ x, z }, 1); run(w, 0.1); expect(w.reached).toBe(i + 1); w.suit.rads = Math.min(w.suit.rads, 20); }
    const middle = gates(w)[1];
    expect(gates(w)).toHaveLength(3);
    // Nobody gets past the bridge without waking one of them.
    expect(w.terrain.nextStep(w.x, w.z, w.terrain.distancesTo(0, 60, w.anomalies))).toBeNull();
    cross(middle, { x: middle.x - 3.4, z: middle.z - 5 }, { x: middle.x + 3.4, z: middle.z + 5 });
    walkTo({ x: -140, z: 20 }, 1);
    expect(w.reached).toBe(4);
    const south = w.anomalies.filter((a) => w.artefact && Math.hypot(a.x - w.artefact.x, a.z - w.artefact.z) < 4).reduce((a, b) => (b.z > a.z ? b : a));
    const clearing = { x: south.x, z: south.z + 3.5 };
    // The straight stretches of a path may brush an anomaly, so this one keeps its distance.
    walkTo({ x: 125, z: 100 }, 1);
    walkTo({ x: south.x, z: south.z + 12 }, 1);
    cross(south, clearing, w.artefact);
    run(w, DT, { use: true });
    expect(w.artefact.taken).toBe(true);
    cross(south, w.artefact, clearing);
    walkTo({ x: w.door.x, z: w.door.z - 2.4 }, 0.5);
    run(w, DT, { use: true });
    expect(w.door.opening).toBe(true);
    listen();
    run(w, 2.5);
    walkTo(w.exit, 0.5);
    expect(w.status).toBe('won');
    expect(w.suit.rads).toBeGreaterThan(12);
    expect(w.suit.rads).toBeLessThan(90);
    expect([...spoken].sort()).toEqual(story.beats.map((b) => b.id).filter((id) => id !== 'leshy' && id !== 'waiting' && !ofFriend(id)).sort());
    console.log('walk', Math.round(w.time), 's, dose', Math.round(w.suit.rads), 'health', Math.round(w.suit.health), 'speed', RULES.walk);
  }, 30_000);
});
