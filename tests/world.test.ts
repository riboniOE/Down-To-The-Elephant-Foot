import { describe, expect, it } from 'vitest';
import { LANDING, buildCity, type Level } from '../src/level/city';
import { PRIPYAT } from '../src/level/pripyat';
import { PRIPYAT_MAP as mapData } from '../src/level/pripyatMap';
import { LONG, RISE, walk } from '../src/level/roadIn';
import { distanceTo, inside } from '../src/level/shapes';
import { ANOMALIES } from '../src/sim/anomalies';
import { Suit } from '../src/sim/suit';
import { IDLE, RULES, World, type Controls } from '../src/sim/world';
import { ARMS } from '../src/sim/weapons';
import { COUNT, REST, WAKE, cloudAt, gateAt, left, onTheWay } from '../src/sim/escape';
import { PART, eyeAt, helicopterAt } from '../src/sim/flight';

const DT = 1 / 60;
const city: Level = buildCity(mapData, PRIPYAT);
const makeWorld = () => new World(city, () => 0.5);
const facing = (w: World, p: { x: number; z: number }) => Math.atan2(-(p.x - w.x), -(p.z - w.z));
const run = (w: World, seconds: number, c: Partial<Controls> = {}) => {
  const seen: string[] = [];
  for (let t = 0; t < seconds; t += DT) {
    w.update(DT, { ...IDLE, yaw: w.yaw, pitch: w.pitch, ...c });
    seen.push(...w.events.map((e) => e.type));
  }
  return seen;
};
/** An open stretch of the central square with nothing else around. */
const arena = () => {
  const w = makeWorld();
  w.monsters.length = 0;
  w.x = 30; w.z = 60; w.yaw = 0;
  w.y = w.terrain.floorAt(w.x, w.z);
  w.arms.gvozd = { owned: true, magazine: ARMS.gvozd.magazine, reserve: ARMS.gvozd.found };
  w.weapon = 'gvozd';
  return w;
};

describe('footsteps', () => {
  it('come slowly, because the armour is heavy, and a little faster in a run', () => {
    const steps = (c: Partial<Controls>) => run(arena(), 3, { forward: 1, ...c }).filter((e) => e === 'step').length / 3;
    expect(steps({})).toBeGreaterThan(1.2);
    expect(steps({})).toBeLessThan(1.8);
    expect(steps({ sprint: true })).toBeGreaterThan(steps({}));
    expect(steps({ sprint: true })).toBeLessThan(2.2);
  });

  it('stop when the hero stands still', () => {
    const w = arena();
    expect(run(w, 2)).not.toContain('step');
    expect(w.gait).toBe(0);
  });
});

describe('city', () => {
  it('has the real landmarks at their real distance', () => {
    const palace = mapData.buildings.find((b) => b.name?.startsWith('Palace of Culture'))!;
    const hotel = mapData.buildings.find((b) => b.name === 'Polissya')!;
    expect(Math.hypot(palace.p[0][0] - hotel.p[0][0], palace.p[0][1] - hotel.p[0][1])).toBeGreaterThan(80);
    expect(mapData.source).toContain('OpenStreetMap');
  });

  it('stands on the road at the town sign, more than two kilometres from the way out', () => {
    const [x, z] = PRIPYAT.start.at, sign = PRIPYAT.stele!.at;
    expect(Math.hypot(x - sign[0], z - sign[1])).toBeLessThan(130);
    expect(LONG).toBeGreaterThan(1600);
    const w = makeWorld(), dist = w.terrain.distancesTo(city.gate!.x + city.gate!.nx * -3, city.gate!.z + city.gate!.nz * -3, [], 60000);
    // The whole way can be walked, the fence never closes it.
    expect(w.terrain.nextStep(w.x, w.z, dist, w.y)).not.toBeNull();
    for (const s of [200, 500, RISE + 168, LONG - 2]) { const at = walk(s); expect(w.terrain.nextStep(at[0], at[1], dist), `${s} m along the road`).not.toBeNull(); }
  });

  it('puts nothing inside a wall or out of reach', () => {
    const w = makeWorld();
    w.terrain.doorShut = false;
    const dist = w.terrain.distancesTo(w.x, w.z, [], 60000);
    const things = [...w.stashes.filter((s) => !s.car && !s.fixed), ...w.notes, ...w.monsters.filter((m) => m.mood !== 'shy'), ...w.anomalies, ...w.beacons, w.artefact, w.exit,
      ...[...PRIPYAT.ambush, ...PRIPYAT.khortAmbush!].map(([x, z]) => ({ x, z }))];
    for (const p of things as { x: number; z: number; y?: number }[]) {
      expect(w.terrain.isBlocked(p.x, p.z, p.y), `${JSON.stringify(p)} is in a wall`).toBe(false);
      const next = w.terrain.nextStep(p.x, p.z, dist, p.y);
      expect(next, `${JSON.stringify(p)} is out of reach`).not.toBeNull();
    }
  });

  it('hides only concrete under the lid of the drain', () => {
    const w = makeWorld();
    w.monsters.length = 0;
    w.artefact.taken = true;
    for (const b of w.beacons) b.on = true;
    [w.x, w.z] = [w.exit.x, w.exit.z];
    run(w, 1);
    expect(w.status).toBe('playing');
    const seen = run(w, DT, { use: true });
    expect(seen).toContain('doorOpen');
    run(w, RULES.lid - 1);
    expect(w.status).toBe('playing');
    expect(run(w, 1.2)).toContain('sealed');
    expect(w.status).toBe('playing');
    expect(w.sealed).toBe(true);
    // The compass leads to the switch box now.
    expect(w.goal).toMatchObject({ x: PRIPYAT.escape!.box.at[0], z: PRIPYAT.escape!.box.at[1] });
  });
});

describe('visit', () => {
  it('has a compass that sleeps on the road and wakes in the town', () => {
    const w = makeWorld();
    w.monsters.length = 0;
    run(w, DT * 2);
    expect(w.awake).toBe(false);
    [w.x, w.z] = [300, 300];
    run(w, DT * 2);
    expect(w.awake).toBe(true);
  });

  it('speaks once about a place that the player looks at', () => {
    const w = makeWorld(), place = city.sights.find((s) => s.y !== undefined && s.id === 'square')!;
    w.monsters.length = 0;
    [w.x, w.z] = [place.at[0] + 12, place.at[1]];
    const base = w.terrain.floorAt(w.x, w.z);
    w.y = base;
    w.yaw = facing(w, { x: place.at[0], z: place.at[1] });
    expect(run(w, 5).filter((e) => e === 'sight')).toHaveLength(1);
    expect(w.seen).toContain('square');
    expect(run(w, 3)).not.toContain('sight');
  });

  it('is watched by shy creatures that run away and never bite', () => {
    const w = makeWorld(), shy = w.monsters.filter((m) => m.mood === 'shy');
    expect(shy).toHaveLength(PRIPYAT.watchers!.length);
    const m = shy[0];
    w.monsters = [m];
    [w.x, w.z] = [m.x + 8, m.z];
    const seen = run(w, 5);
    expect(w.distance(m)).toBeGreaterThan(20);
    expect(w.suit.health).toBe(100);
    expect(seen).not.toContain('strike');
  });
});

describe('siren', () => {
  const [bx, bz] = PRIPYAT.escape!.box.at, gate = city.gate!;
  const sealed = () => {
    const w = makeWorld();
    w.artefact.taken = true;
    for (const b of w.beacons) b.on = true;
    [w.x, w.z] = [w.exit.x, w.exit.z];
    w.y = w.terrain.floorAt(w.x, w.z);
    run(w, DT, { use: true });
    run(w, RULES.lid + 0.3);
    expect(w.sealed).toBe(true);
    return w;
  };
  const atBox = () => {
    const w = sealed();
    [w.x, w.z] = [bx + 1, bz - 1];
    w.y = w.terrain.floorAt(w.x, w.z);
    run(w, 0.5);
    expect(run(w, DT, { use: true })).toContain('box');
    return w;
  };
  const inHall = { x: gate.x + gate.nx * 5, z: gate.z + gate.nz * 5 };
  const flee = (w: World, sprint: boolean) => {
    const dist = w.terrain.distancesTo(inHall.x, inHall.z, [], 30000), seen: string[] = [];
    while (w.status === 'playing' && w.escape!.home < 0 && w.escape!.clock < WAKE + COUNT + 5) {
      const to = w.terrain.nextStep(w.x, w.z, dist, w.y) ?? inHall;
      w.update(DT, { ...IDLE, yaw: facing(w, to), forward: 1, sprint });
      seen.push(...w.events.map((e) => e.type));
    }
    return seen;
  };

  it('makes every creature turn away from the player once the way down is blocked', () => {
    const w = sealed(), m = w.monsters.find((o) => o.state !== 'dead')!;
    expect(w.monsters.every((o) => o.mood || o.state === 'dead')).toBe(true);
    [w.x, w.z] = [m.x + 2, m.z];
    w.y = w.terrain.floorAt(w.x, w.z);
    expect(run(w, 4)).not.toContain('strike');
  });

  it('lets whoever runs reach the hall with time to spare, and ends behind the gate', () => {
    const w = atBox();
    run(w, WAKE - 6);
    const seen = flee(w, true);
    expect(w.status).toBe('playing');
    expect(w.escape!.home).toBeGreaterThanOrEqual(0);
    expect(left({ ...w.escape!, home: -1 })!).toBeGreaterThan(4);
    expect(seen).toContain('count');
    expect(run(w, 3)).toContain('slam');
    expect(w.terrain.gateShut).toBe(true);
    run(w, REST);
    expect(w.status).toBe('won');
    console.log('to the hall', w.escape!.clock - w.escape!.home, 's after the box, health', Math.round(w.suit.health));
  }, 20_000);

  it('takes whoever stays outside', () => {
    const w = atBox();
    run(w, WAKE + COUNT + 1);
    expect(w.status).toBe('dead');
    expect(w.lateBy).toBe('cloud');
    const again = makeWorld();
    again.load(w.saved!);
    expect(again.status).toBe('playing');
    expect(again.sealed).toBe(true);
    expect(again.escape).toBeNull();
  });

  it('reaches the gate with its cloud just when the count is over', () => {
    const reach = onTheWay(city, gate.x, gate.z);
    expect(gateAt(0)).toBe(0);
    expect(gateAt(WAKE + 15)).toBe(1);
    expect(gateAt(WAKE + COUNT + 2)).toBe(0);
    expect(cloudAt(WAKE + COUNT)).toBeGreaterThan(reach - 40);
    expect(cloudAt(WAKE)).toBeLessThan(-60);
  });
});

describe('palace', () => {
  const { left, right } = PRIPYAT.palace!;
  const long = Math.hypot(right[0] - left[0], right[1] - left[1]);
  const u = [(right[0] - left[0]) / long, (right[1] - left[1]) / long];
  /** Metres along the front and out from it. */
  const at = (a: number, o: number) => ({ x: left[0] + u[0] * a - u[1] * o, z: left[1] + u[1] * a + u[0] * o });

  it('can be walked up to, under its balcony, by the steps in the middle', () => {
    const w = makeWorld(), from = at(25, 14), to = at(25, -1);
    w.monsters.length = 0;
    w.x = from.x; w.z = from.z;
    const low = w.terrain.floorAt(w.x, w.z);
    run(w, 6, { forward: 1, yaw: facing(w, to) });
    expect((w.x - from.x) * u[1] - (w.z - from.z) * u[0]).toBeGreaterThan(14);
    expect(w.terrain.floorAt(w.x, w.z)).toBeGreaterThan(low + 0.4);
  });

  it('keeps people off the terrace wall, but lets nobody get stuck behind it', () => {
    const w = makeWorld(), out = w.terrain.distancesTo(w.x, w.z), wall = at(10, 7.1), behind = at(10, 3);
    expect(w.terrain.isBlocked(wall.x, wall.z)).toBe(true);
    expect(w.terrain.nextStep(behind.x, behind.z, out)).not.toBeNull();
  });
});

describe('ground', () => {
  const { ground } = city;

  it('rises and falls like the real land, without steps too high to walk', () => {
    let low = Infinity, high = -Infinity, steepest = 0;
    for (let x = city.bounds.x0; x < city.bounds.x1; x += 1.7) for (let z = city.bounds.z0; z < city.bounds.z1; z += 1.7) {
      if (!inside(PRIPYAT.perimeter, x, z) || ground.distance('wall', x, z) < 1 || ground.basins.some((b) => distanceTo(b.outline, x, z) < 2) || distanceTo(PRIPYAT.bank!.line, x, z) < 14) continue;
      const y = ground.at(x, z);
      low = Math.min(low, y); high = Math.max(high, y);
      steepest = Math.max(steepest, Math.abs(ground.at(x + 0.5, z) - y), Math.abs(ground.at(x, z + 0.5) - y));
    }
    expect(high - low).toBeGreaterThan(4);
    expect(steepest).toBeLessThan(0.5);
  }, 20_000);

  it('carries everything that lies on it', () => {
    const w = makeWorld();
    for (const p of [...w.stashes.filter((s) => !s.car && !s.fixed), ...w.monsters]) {
      expect(p.y).toBeCloseTo(w.terrain.floorAt(p.x, p.z, p.y));
      const hit = w.terrain.raycast(p.x, p.y + 1.8, p.z, 0, -1, 0, 5);
      expect(hit!.y).toBeCloseTo(p.y, 1);
    }
  });

  it('stops shots and looks at a mound', () => {
    const w = makeWorld(), m = ground.mounds[0], side = m.r + 1;
    const y = Math.max(ground.at(m.x - side, m.z), ground.at(m.x + side, m.z)) + 0.4;
    expect(w.terrain.canSee(m.x - side, y, m.z, m.x + side, y, m.z)).toBe(false);
    expect(w.terrain.canSee(m.x - side, y + 6, m.z, m.x + side, y + 6, m.z)).toBe(true);
  });

  it('is level around the drain, which lies under the wheel', () => {
    const w = makeWorld(), { x, z } = w.exit;
    for (let i = 0; i < 8; i++) expect(w.terrain.floorAt(x + Math.cos(i) * 2, z + Math.sin(i) * 2)).toBeCloseTo(city.door.base, 1);
    expect(Math.hypot(x - PRIPYAT.wheel!.at[0], z - PRIPYAT.wheel!.at[1])).toBeLessThan(6);
  });
});

describe('map', () => {
  it('holds outlines and kinds of small things, and no texts about them', () => {
    for (const d of mapData.details) expect(['kind', 'p', 'levels']).toEqual(expect.arrayContaining(Object.keys(d)));
  });
});

describe('walking', () => {
  it('never lets the player through walls or over the fence', () => {
    for (const [x, z] of [[176, 288], [30, 60], [-40, -120], [-20, 170]]) {
      const w = makeWorld();
      w.monsters.length = 0;
      w.x = x; w.z = z;
      for (let i = 0; i < 7; i++) {
        w.suit.health = w.suit.power = 100; w.suit.rads = 0;
        run(w, 4, { forward: 1, strafe: 0.4, sprint: true, yaw: i * 2.1 });
        expect(w.terrain.isBlocked(w.x, w.z)).toBe(false);
        expect(inside(PRIPYAT.perimeter, w.x, w.z)).toBe(true);
      }
    }
  });
});

describe('suit', () => {
  it('shields the wearer while it has power', () => {
    const on = new Suit(), off = new Suit();
    off.power = 0;
    on.hurt(20); off.hurt(20);
    on.irradiate(10, 1); off.irradiate(10, 1);
    expect(on.health).toBeGreaterThan(off.health);
    expect(on.rads).toBeLessThan(off.rads);
  });

  it('caps health by absorbed radiation, and iodine lifts the cap', () => {
    const s = new Suit();
    s.power = 0;
    s.irradiate(50, 1);
    expect(s.health).toBe(65);
    s.heal(100);
    expect(s.health).toBe(65);
    s.decontaminate(50);
    s.heal(100);
    expect(s.health).toBe(100);
  });

  it('dies of a full dose', () => {
    const w = arena();
    w.suit.rads = 100;
    expect(run(w, 0.1)).toContain('dead');
    expect(w.status).toBe('dead');
  });
});

describe('weapon', () => {
  it('kills a creature in front of the player and not one behind a building', () => {
    const w = arena();
    const target = w.spawn(w.x, w.z - 8);
    // On the far side of the hotel.
    const hidden = w.spawn(120, -70);
    w.pitch = -0.08;
    run(w, 1.4, { fire: true });
    expect(target.state).toBe('dead');
    hidden.state = 'idle';
    w.yaw = facing(w, hidden);
    w.pitch = 0;
    run(w, 1, { fire: true });
    expect(hidden.hp).toBe(hidden.full);
  });

  it('forgives a near miss only when aiming with thumbs', () => {
    for (const help of [0, 0.022]) {
      const w = arena();
      const m = w.spawn(w.x + 0.8, w.z - 18);
      w.aimHelp = help;
      w.y = w.terrain.floorAt(w.x, w.z);
      w.pitch = Math.atan2(m.y + 1.4 - w.y - RULES.eye, 18);
      run(w, DT, { fire: true });
      expect(m.hp < m.full).toBe(help > 0);
    }
  });

  it('reloads from the reserve without inventing ammunition', () => {
    const w = arena();
    w.reserve = 30;
    w.magazine = 3;
    run(w, 2, { reload: true });
    expect(w.magazine).toBe(ARMS.gvozd.magazine);
    expect(w.reserve).toBe(23);
  });
});

describe('creature', () => {
  it('hunts the player around a building and hurts them', () => {
    const w = arena();
    // Behind the Palace of Culture.
    const m = w.spawn(-45, -85);
    m.state = 'chase';
    expect(run(w, 60)).toContain('strike');
    expect(w.suit.health).toBeLessThan(100);
  });
});

describe('path-finding', () => {
  it('leads through gaps in a fence and never through the fence', () => {
    const w = makeWorld();
    w.anomalies.length = 0;
    // From inside the park to both ends of the avenue, and back.
    for (const [from, to] of [[w.artefact, { x: 30, z: 60 }], [{ x: 128, z: -88 }, w.artefact], [{ x: -118, z: -92 }, { x: 30, z: 60 }]]) {
      const dist = w.terrain.distancesTo(to.x, to.z);
      let { x, z } = from;
      let left = 0;
      for (let t = 0; t < 120 && Math.hypot(x - to.x, z - to.z) > 3; t += DT, left = Math.hypot(x - to.x, z - to.z)) {
        const next = w.terrain.nextStep(x, z, dist)!;
        const d = Math.hypot(next.x - x, next.z - z) || 1;
        ({ x, z } = w.terrain.move(x, z, ((next.x - x) / d) * 5 * DT, ((next.z - z) / d) * 5 * DT, RULES.radius, w.terrain.floorAt(x, z)));
      }
      expect(left, `stuck at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(3.2);
    }
  });
});

describe('anomaly', () => {
  const approach = () => {
    const w = arena();
    const gate = w.anomalies[0];
    // Outside the park, square to the gap in the fence.
    w.x = gate.x + 4; w.z = gate.z + 6; w.yaw = facing(w, gate);
    return { w, gate };
  };

  it('crushes someone who walks in', () => {
    const { w } = approach();
    expect(run(w, 2, { forward: 1 })).toContain('anomalyCrush');
    expect(w.suit.health).toBeLessThan(70);
  });

  it('can be set off with a bolt, and crossed while it rests', () => {
    const { w, gate } = approach();
    w.pitch = -0.1;
    run(w, DT, { bolt: true });
    run(w, 1.8);
    expect(gate.state).toBe('dormant');
    run(w, 2.2, { forward: 1 });
    expect(w.z).toBeLessThan(gate.z - ANOMALIES.crush.trigger);
    expect(w.suit.health).toBeGreaterThan(95);
    run(w, 5);
    expect(gate.state).toBe('armed');
  });
});

describe('story', () => {
  it('refuses the door without the artefact', () => {
    const w = arena();
    w.x = w.door.x + 2; w.z = w.door.z - 1.4;
    expect(run(w, DT, { use: true })).toContain('doorLocked');
    expect(w.door.opening).toBe(false);
  });

  it('continues from a checkpoint with everything as it was', () => {
    const w = arena();
    w.kills = 3;
    w.stashes[0].loot = [];
    expect(run(w, 0.1)).toContain('checkpoint');
    const again = makeWorld();
    again.load(w.saved!);
    expect(again.distance(w)).toBeLessThan(0.1);
    expect(again.kills).toBe(3);
    expect(again.stashes[0].loot).toEqual([]);
    expect(again.status).toBe('playing');
  });

  it('can be finished from start to exit, on foot and with bolts', () => {
    const w = makeWorld();
    w.monsters.length = 0;
    w.stashes.length = 0;
    const steer = (to: { x: number; z: number }) => {
      w.monsters.length = 0;
      w.update(DT, { ...IDLE, yaw: facing(w, to), forward: 1 });
    };
    const walkTo = (goal: { x: number; z: number; y?: number }, near: number) => {
      const dist = w.terrain.distancesTo(goal.x, goal.z, w.anomalies, 60000, goal.y);
      for (let i = 0; i < 60 * 900 && w.status === 'playing' && (w.distance(goal) > near || Math.abs((goal.y ?? w.y) - w.y) > 1); i++) {
        steer(w.distance(goal) < 3 && goal.y === undefined ? goal : w.terrain.nextStep(w.x, w.z, dist, w.y) ?? goal);
      }
      if (w.status === 'playing') expect(w.distance(goal)).toBeLessThan(near + 0.1);
    };
    /** Sets an anomaly off with a bolt from `from`, then runs over it to `to`. */
    const cross = (a: { x: number; z: number; state: string }, from: { x: number; z: number }, to: { x: number; z: number }) => {
      walkTo(from, 0.3);
      run(w, DT, { yaw: facing(w, a), pitch: -0.4, bolt: true });
      for (let i = 0; i < 180 && a.state !== 'dormant'; i++) run(w, DT);
      expect(a.state).toBe('dormant');
      while (w.distance(a) > 0.3) steer(a);
      while (w.distance(to) > 0.4) steer(to);
      expect(w.suit.health).toBeGreaterThan(60);
    };
    // All the listening posts, each on its own floor.
    w.beacons.forEach((b, i) => {
      expect(w.goal).toBe(b);
      expect(w.hidden).toBe(true);
      walkTo(b, 1.6);
      expect(run(w, DT, { use: true })).toContain('beacon');
      expect(w.tuned).toBe(i + 1);
      expect(w.suit.health, `after post ${i + 1}`).toBeGreaterThan(60);
    });
    expect(w.hidden).toBe(false);
    const gate = w.anomalies[0];
    const outside = { x: gate.x + 4, z: gate.z + 6 }, within = { x: gate.x - 3, z: gate.z - 5 };
    const south = w.anomalies.reduce((a, b) => (b.z > a.z && Math.hypot(b.x - w.artefact.x, b.z - w.artefact.z) < 4 ? b : a), { ...gate, z: -999 });
    const clearing = { x: south.x, z: south.z + 3.5 };
    cross(gate, outside, within);
    cross(south, clearing, w.artefact);
    run(w, DT, { use: true });
    expect(w.artefact.taken).toBe(true);
    // The way back out: wait for the ring to wake, then do it again.
    cross(south, w.artefact, clearing);
    cross(gate, within, outside);
    walkTo(w.door, 1.8);
    run(w, DT, { use: true });
    expect(w.door.opening).toBe(true);
    w.monsters.length = 0;
    for (let t = 0; t < RULES.lid + 0.5 && w.status === 'playing'; t += DT) { w.monsters.length = 0; w.update(DT, { ...IDLE, yaw: w.yaw }); }
    expect(w.sealed).toBe(true);
    const [bx, bz] = PRIPYAT.escape!.box.at, { gate: home } = city;
    // One of the packs of iodine on the way there.
    w.suit.decontaminate(45);
    walkTo({ x: bx, z: bz }, 1.8);
    expect(run(w, DT, { use: true })).toContain('box');
    walkTo({ x: home!.x + home!.nx * 5, z: home!.z + home!.nz * 5 }, 1);
    run(w, REST + 0.5);
    expect(w.status).toBe('won');
    // The radiation has to be felt, but not decide the run on its own.
    expect(w.suit.rads).toBeGreaterThan(12);
    expect(w.suit.rads).toBeLessThan(90);
    console.log('walk', Math.round(w.time), 's, dose', Math.round(w.suit.rads), 'health', Math.round(w.suit.health));
  }, 90_000);
});

describe('opening', () => {
  const { start, ground } = city;

  it('touches the ground of the square and gives up, and leaves the player far outside', () => {
    const down = helicopterAt(PART.touch + 0.5, start), last = helicopterAt(PART.fall, start);
    expect(Math.hypot(down.x - LANDING.x, down.z - LANDING.z)).toBeLessThan(1);
    expect(down.y - ground.at(down.x, down.z)).toBeLessThan(3);
    expect(Math.hypot(last.x - down.x, last.z - down.z)).toBeGreaterThan(2000);
  });

  it('keeps the helicopter and the camera clear of buildings and trees', () => {
    const w = makeWorld();
    const boxes = city.prisms.filter((b) => !b.unseen).map((b) => ({ b, x0: Math.min(...b.outline.map((p) => p[0])), x1: Math.max(...b.outline.map((p) => p[0])), z0: Math.min(...b.outline.map((p) => p[1])), z1: Math.max(...b.outline.map((p) => p[1])) }));
    for (let t = 0; t < PART.land; t += 0.05) {
      const h = helicopterAt(t, start), eye = eyeAt(t, start);
      expect(eye.y).toBeGreaterThan(ground.at(eye.x, eye.z) + 0.3);
      // Everything under the rotor stays at least three metres below the wheels, except where it lands.
      const under = Math.max(h.y - 5.5, ground.at(h.x, h.z) + 1.2);
      for (const { b, x0, x1, z0, z1 } of boxes) {
        const by = (p: { x: number; z: number }) => p.x > x0 - 11 && p.x < x1 + 11 && p.z > z0 - 11 && p.z < z1 + 11;
        if (b.y1 < Math.min(under, eye.y) || !(by(h) || by(eye))) continue;
        if (b.y1 >= under)
        for (const [dx, dz] of [[0, 0], [11, 0], [-11, 0], [0, 11], [0, -11]]) {
          expect(inside(b.outline, h.x + dx, h.z + dz), `at ${t.toFixed(1)} s`).toBe(false);
        }
        expect(inside(b.outline, eye.x, eye.z) && eye.y < b.y1).toBe(false);
      }
    }
    expect(w.terrain.isBlocked(...start.at)).toBe(false);
  });

  it('ends exactly where the player takes over, without jumps on the way down', () => {
    const w = makeWorld(), end = eyeAt(PART.end, start);
    expect(end.x).toBeCloseTo(w.x);
    expect(end.y).toBeCloseTo(w.y + RULES.eye);
    expect(end.z).toBeCloseTo(w.z);
    expect(end.yaw).toBeCloseTo(w.yaw);
    expect(end.pitch).toBeCloseTo(0);
    for (let t = PART.hover + 2 * DT; t < PART.end; t += DT) {
      const a = eyeAt(t - DT, start), b = eyeAt(t, start);
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `at ${t.toFixed(2)} s`).toBeLessThan(0.75);
      expect(Math.abs(a.pitch - b.pitch), `at ${t.toFixed(2)} s`).toBeLessThan(0.09);
    }
  });
});

describe('khort', () => {
  /** A pack of three, twelve metres ahead on the open square. */
  const pack = () => {
    const w = arena();
    w.anomalies.length = 0;
    const dogs = [[-3, -12], [0, -13], [3, -12]].map(([x, z]) => w.spawn(w.x + x, w.z + z, 'khort'));
    return { w, dogs };
  };

  it('calls the whole pack when one of them notices something', () => {
    const { w, dogs } = pack();
    dogs[2].x += 8; dogs[2].z -= 10;
    expect(run(w, DT * 2).filter((e) => e === 'howl')).toHaveLength(1);
    expect(dogs.every((m) => m.state === 'chase')).toBe(true);
  });

  it('circles between bites, so that a pack does not strike all at once', () => {
    const { w, dogs } = pack();
    let bites = 0, ringed = 0;
    for (let t = 0; t < 8; t += DT) {
      w.suit.health = w.suit.power = 100;
      bites += run(w, DT).filter((e) => e === 'strike').length;
      if (dogs.some((m) => m.state === 'chase' && m.cooldown > 0 && w.distance(m) > 4 && w.distance(m) < 7)) ringed++;
    }
    expect(bites).toBeGreaterThan(2);
    expect(bites).toBeLessThan(14);
    expect(ringed * DT).toBeGreaterThan(2);
  });

  it('misses a player who steps aside', () => {
    const w = arena();
    const m = w.spawn(w.x, w.z - 4, 'khort');
    m.state = 'chase';
    run(w, DT);
    expect(m.state).toBe('attack');
    run(w, 0.24);
    expect(run(w, 0.5, { strafe: 1 })).not.toContain('strike');
  });

  it('can be hit along its whole body, and a weak one dies of one shot to the head', () => {
    const aimAt = (w: World, x: number, y: number, z: number) => ({ fire: true, yaw: facing(w, { x, z }), pitch: Math.atan2(y - w.y - RULES.eye, Math.hypot(x - w.x, z - w.z)) });
    for (const [ahead, up, shots] of [[0.95, 1.08, 1], [-0.4, 0.8, 2]]) {
      const w = arena();
      // Lets the player settle on the ground.
      run(w, 0.5);
      const m = w.spawn(w.x, w.z - 8, 'khort');
      // Seen from the side.
      m.yaw = Math.PI / 2; m.state = 'stagger'; m.timer = 9; m.hp = 60;
      run(w, DT, aimAt(w, m.x - ahead, m.y + up, m.z));
      expect(m.state).toBe(shots === 1 ? 'dead' : 'stagger');
      expect(m.hp).toBeLessThan(m.full);
    }
  });
});

describe('creatures of the town', () => {
  const count = (kind: string) => makeWorld().monsters.filter((m) => m.kind === kind && !m.mood).length;

  it('are as many as the monster chart says', () => {
    const { ambush, khortAmbush, beastAmbush } = PRIPYAT;
    expect({
      anchutka: count('anchutka'), nav: count('nav'), khort: count('khort') + khortAmbush!.length, hag: count('hag'), kikimora: count('kikimora'),
      likho: count('likho') + ambush.length, leshy: count('leshy'), volot: count('volot') + beastAmbush!.volot!.length,
    }).toEqual({ anchutka: 0, nav: 10, khort: 33, hag: 1, kikimora: 16, likho: 55, leshy: 10, volot: 1 });
  });

  it('all wake when a shot is fired, except those that are far away', () => {
    const w = arena(), near = w.spawn(w.x - 24, w.z + 46), far = w.spawn(300, 300);
    run(w, DT * 2);
    expect(near.state).toBe('idle');
    run(w, DT * 2, { fire: true });
    expect(near.state).toBe('chase');
    expect(far.state).toBe('idle');
  });

  it('include a hag in the cellar of the hospital, who gets up for whoever comes near and is ash again upstairs', () => {
    const w = makeWorld(), hag = w.monsters.find((m) => m.kind === 'hag')!;
    w.monsters = [hag];
    expect(w.dark).toBe(false);
    [w.x, w.z, w.y] = [hag.x + 5, hag.z, hag.y];
    const [x, z] = [hag.x, hag.z];
    expect(w.risen(hag)).toBe(false);
    run(w, 1);
    expect(w.risen(hag)).toBe(true);
    expect(Math.hypot(hag.x - x, hag.z - z)).toBeGreaterThan(1);
    hag.y += 4;
    expect(w.risen(hag)).toBe(false);
  });
});
