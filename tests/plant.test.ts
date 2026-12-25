import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { DOME, inDome } from '../src/level/blockFour';
import { buildCity } from '../src/level/city';
import { PLANT } from '../src/level/plant';
import plantMap from '../src/level/plant-map.json';
import { inside } from '../src/level/shapes';
import { IDLE, World, type Controls } from '../src/sim/world';
import { ofFriend } from './friend';

const DT = 1 / 60;
const { map, source, story } = CHAPTERS.find((c) => c.id === 'plant')!;
const plan = PLANT.night!;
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
const put = (w: World, x: number, z: number) => { w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z); };
/** Lets the clock run through the flashes, until the night has come. */
const untilNight = (w: World) => {
  w.reached = Math.max(w.reached, 1);
  const seen: string[] = [];
  for (let i = 0; i < 100 && !seen.includes('night'); i++) seen.push(...run(w, 1));
  expect(w.dark).toBe(true);
  return seen;
};
/** Lets the clock run until the night has come. */
const nightAt = (x: number, z: number) => {
  const w = makeWorld();
  w.monsters.length = w.anomalies.length = 0;
  put(w, x, z);
  untilNight(w);
  return w;
};

describe('plant map', () => {
  it('holds no names, and leaves the dome of 2016 to the night', () => {
    expect(plantMap.source).toContain('OpenStreetMap');
    for (const b of plantMap.buildings) expect(Object.keys(b).sort()).toEqual(['id', 'kind', 'levels', 'p']);
    for (const r of plantMap.roads) expect(Object.keys(r).sort()).toEqual(['kind', 'p', 'width']);
    for (const d of plantMap.details) expect(Object.keys(d).sort()).toEqual(['kind', 'p']);
    expect(plantMap.buildings.some((b) => inside(b.p as [number, number][], -90, 60))).toBe(false);
  });
});

describe('plant level', () => {
  it('puts nothing inside a wall or out of reach', () => {
    const w = makeWorld();
    w.terrain.doorShut = false;
    const dist = w.terrain.distancesTo(w.x, w.z);
    const spots = [...PLANT.ambush, ...PLANT.khortAmbush!, ...PLANT.hagAmbush!, ...PLANT.way!].map(([x, z]) => ({ x, z }));
    const bad: string[] = [];
    for (const p of [...w.stashes.filter((s) => !s.car && !s.fixed), ...w.notes, ...w.monsters, ...w.anomalies, w.artefact, w.exit, ...spots]) {
      if (w.terrain.isBlocked(p.x, p.z)) bad.push(`${JSON.stringify(p)} is in a wall`);
      if (!w.terrain.nextStep(p.x, p.z, dist)) bad.push(`${JSON.stringify(p)} is out of reach`);
    }
    expect(bad).toEqual([]);
  });

  it('never lets the player through the wire or into Block Four', () => {
    for (const [x, z] of [PLANT.start.at, [400, -100], [20, -160], [-80, -100], [-60, 40], [0, 160], [150, 250]]) {
      const w = makeWorld();
      w.monsters.length = w.anomalies.length = 0;
      put(w, x, z);
      for (let i = 0; i < 6; i++) {
        w.suit.health = w.suit.power = 100; w.suit.rads = 0;
        run(w, 4, { forward: 1, strafe: 0.4, sprint: true, yaw: i * 2.1 });
        expect(w.terrain.isBlocked(w.x, w.z)).toBe(false);
        expect(inside(PLANT.perimeter, w.x, w.z), `outside at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).toBe(true);
        expect(w.x > -37 && w.x < 57 && w.z > -63 && w.z < 131).toBe(false);
      }
    }
  });
});

describe('the returning night', () => {
  it('announces itself, burns in the open, and ends', () => {
    const w = makeWorld();
    w.monsters.length = w.anomalies.length = 0;
    run(w, 30);
    expect(w.night!.phase).toBe('day');
    put(w, 0, -150);
    const seen = [...untilNight(w), ...run(w, plan.dark + 0.5)];
    expect(seen.filter((e) => ['flash', 'siren', 'night', 'day'].includes(e))).toEqual(['flash', 'flash', 'siren', 'night', 'day']);
    expect(w.suit.rads).toBeGreaterThan(20);
    expect(w.suit.dead).toBe(false);
    expect(w.dark).toBe(false);
  });

  it('spares whoever stands behind something solid', () => {
    const w = nightAt(-42, 90);
    expect(w.shaded).toBe(true);
    expect(w.dose).toBeLessThan(1);
  });

  it('has a shadow within a few seconds of every place on the way', () => {
    const w = makeWorld();
    w.terrain.domeShut = false;
    put(w, ...PLANT.way![0]);
    const top = level.ground.at(...plan.at) + plan.y;
    const safe = (x: number, z: number) => !w.terrain.isBlocked(x, z) && !w.terrain.canSee(x, w.terrain.floorAt(x, z) + 1.2, z, plan.at[0], top, plan.at[1]);
    const goals = [...PLANT.way!, PLANT.artefact];
    for (const [gx, gz] of goals) {
      const dist = w.terrain.distancesTo(gx, gz);
      for (let i = 0; i < 400 && w.distance({ x: gx, z: gz }) > 3; i++) {
        const next = w.terrain.nextStep(w.x, w.z, dist)!;
        put(w, next.x, next.z);
        let near = 99;
        for (let r = 0; r <= 34 && near > r; r += 1.5) for (let a = 0; a < 6.28; a += r ? 1.5 / r : 7) if (safe(w.x + Math.cos(a) * r, w.z + Math.sin(a) * r)) near = r;
        expect(near, `no shadow near ${w.x.toFixed(0)}, ${w.z.toFixed(0)}`).toBeLessThan(34);
      }
    }
  });

  it('wakes the hags, who are helpless heaps by day', () => {
    const w = makeWorld();
    w.monsters.length = w.anomalies.length = 0;
    put(w, -10, -150);
    const hag = w.spawn(-10, -140, 'hag');
    run(w, 5);
    expect([hag.x, hag.z]).toEqual([-10, -140]);
    expect(hag.state).toBe('idle');
    untilNight(w);
    run(w, 1);
    expect(hag.state).not.toBe('idle');
    expect(run(w, 5)).toContain('strike');
  });

  it('opens the wall of the dome, which nobody can pass by day', () => {
    const [x, z] = [DOME.x1 + 6, -100], w = makeWorld();
    w.monsters.length = w.anomalies.length = 0;
    put(w, x, z);
    run(w, 3, { forward: 1, yaw: Math.PI / 2 });
    expect(inDome(w.x, w.z)).toBe(false);
    untilNight(w);
    run(w, 3, { forward: 1, yaw: Math.PI / 2 });
    expect(inDome(w.x, w.z)).toBe(true);
    run(w, plan.dark + 1);
    expect(w.dark).toBe(false);
    run(w, 4, { forward: 1, yaw: -Math.PI / 2 });
    expect(inDome(w.x, w.z)).toBe(true);
  });

  it('has one hag that only looks', () => {
    const w = makeWorld(), [x, z] = PLANT.knows!, health = w.suit.health;
    w.monsters = w.monsters.filter((m) => m.mood);
    w.anomalies.length = 0;
    put(w, x - 6, z);
    run(w, 7);
    expect(w.known).toBeGreaterThan(6);
    expect(w.suit.health).toBeGreaterThan(health - 1);
  });

  it('stays once the Minute is taken, also after a checkpoint', () => {
    const w = makeWorld();
    w.monsters.length = w.anomalies.length = 0;
    put(w, w.artefact.x, w.artefact.z);
    run(w, DT, { use: true });
    expect(w.dark).toBe(true);
    w.monsters.length = 0;
    put(w, 96, 148);
    run(w, 40);
    expect(w.dark).toBe(true);
    expect(w.saved).not.toBeNull();
    const again = makeWorld();
    again.load(w.saved!);
    run(again, 1);
    expect(again.dark).toBe(true);
  });
});

describe('the fourth chapter', () => {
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
      for (let i = 0; i < 60 * 300 && w.status === 'playing' && w.distance(goal) > near; i++) steer(w.distance(goal) < 3 ? goal : w.terrain.nextStep(w.x, w.z, dist) ?? goal);
      if (w.status === 'playing') expect(w.distance(goal), `stuck at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).toBeLessThan(near + 0.1);
    };
    const cross = (a: Place & { state: string }, from: Place, to: Place) => {
      walkTo(from, 0.3);
      run(w, DT, { yaw: facing(w, a), pitch: -0.4, bolt: true });
      for (let i = 0; i < 180 && a.state !== 'dormant'; i++) run(w, DT);
      expect(a.state).toBe('dormant');
      while (w.distance(a) > 0.3) steer(a);
      while (w.distance(to) > 0.4) steer(to);
      expect(w.suit.health).toBeGreaterThan(30);
    };
    // This walker looks neither for the loose anomalies nor for shadows, so it is healed at each checkpoint.
    w.anomalies.splice(0, w.anomalies.length - 8);
    PLANT.way!.forEach(([x, z], i) => {
      // Through the walls of the dome only a night helps.
      if (i === 1 || i === 3) {
        const [ax, az] = i === 1 ? [DOME.x1 + 4, -100] : [-88, DOME.z1 - 4];
        walkTo({ x: ax, z: az }, 1);
        while (!w.dark || !w.night!.count) { run(w, DT); listen(); w.suit.rads = Math.min(w.suit.rads, 30); }
      }
      walkTo({ x, z }, 2);
      // No checkpoint counts in the light of the reactor.
      while (w.dark) { run(w, DT); listen(); }
      run(w, 0.2); expect(w.goal, `after stop ${i}`).not.toEqual({ x, z }); expect(w.suit.rads).toBeLessThan(90); w.suit.rads = 0; w.suit.health = 100;
    });
    const south = w.anomalies.reduce((a, b) => (b.z > a.z ? b : a)), clearing = { x: south.x, z: south.z + 3.5 };
    walkTo({ x: south.x, z: south.z + 9 }, 1);
    cross(south, clearing, w.artefact);
    w.suit.rads = 0;
    run(w, DT, { use: true });
    listen();
    expect(w.artefact.taken).toBe(true);
    cross(south, w.artefact, clearing);
    walkTo({ x: w.door.x, z: w.door.z + 2.4 }, 0.5);
    run(w, DT, { use: true });
    expect(w.door.opening).toBe(true);
    listen();
    run(w, 2.5);
    walkTo(w.exit, 0.5);
    expect(w.status).toBe('won');
    expect(w.suit.rads).toBeLessThan(90);
    expect([...spoken].sort()).toEqual(story.beats.map((b) => b.id).filter((id) => id !== 'hag' && id !== 'knows' && !ofFriend(id)).sort());
    console.log('walk', Math.round(w.time), 's, last dose', Math.round(w.suit.rads));
  }, 30_000);
});
