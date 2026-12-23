import { describe, expect, it } from 'vitest';
import { CELL, parseLevel } from '../src/level/format';
import { PRIPYAT } from '../src/level/pripyat';
import { Suit } from '../src/sim/suit';
import { IDLE, RULES, World, type Controls } from '../src/sim/world';

const DT = 1 / 60;
const makeWorld = () => new World(parseLevel(structuredClone(PRIPYAT)), () => 0.5);
const facing = (w: World, p: { x: number; z: number }) => Math.atan2(-(p.x - w.x), -(p.z - w.z));
const run = (w: World, seconds: number, c: Partial<Controls> = {}) => {
  const seen: string[] = [];
  for (let t = 0; t < seconds; t += DT) {
    w.update(DT, { ...IDLE, yaw: w.yaw, pitch: w.pitch, ...c });
    seen.push(...w.events.map((e) => e.type));
  }
  return seen;
};
/** An open stretch of paving with nothing else around. */
const arena = () => {
  const w = makeWorld();
  w.monsters.length = 0;
  w.x = 17.5 * CELL; w.z = 16.5 * CELL; w.yaw = 0;
  return w;
};

describe('level', () => {
  it('has a note text for every note, and nothing placed out of reach', () => {
    const w = makeWorld();
    expect(w.notes).toHaveLength(PRIPYAT.notes.length);
    w.grid.closedDoor = -1;
    const dist = w.grid.distancesTo(w.x, w.z);
    for (const p of [...w.pickups, ...w.notes, ...w.monsters, w.artefact, w.exit]) {
      expect(dist[w.grid.cellIndexAt(p.x, p.z)]).toBeGreaterThan(0);
    }
  });

  it('keeps the way down shut until the door opens', () => {
    const w = makeWorld();
    expect(w.grid.distancesTo(w.x, w.z)[w.grid.cellIndexAt(w.exit.x, w.exit.z)]).toBe(-1);
  });
});

describe('walking', () => {
  it('never lets the player through walls', () => {
    const w = makeWorld();
    w.monsters.length = 0;
    for (let i = 0; i < 12; i++) {
      run(w, 1.5, { forward: 1, strafe: 0.4, sprint: true, yaw: i * 0.9 });
      const cell = w.level.cells[w.grid.cellIndexAt(w.x, w.z)];
      expect(cell.solid).toBe(false);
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
  it('kills a creature in front of the player and not one behind a wall', () => {
    const w = arena();
    const target = w.spawn(w.x, w.z - 8);
    const hidden = w.spawn(8.5 * CELL, 13.5 * CELL);
    w.pitch = -0.08;
    run(w, 1.4, { fire: true });
    expect(target.state).toBe('dead');
    w.yaw = facing(w, hidden);
    run(w, 1, { fire: true });
    expect(hidden.hp).toBe(100);
  });

  it('reloads from the reserve without inventing ammunition', () => {
    const w = arena();
    w.reserve = 30;
    w.magazine = 3;
    run(w, 2, { reload: true });
    expect(w.magazine).toBe(RULES.magazine);
    expect(w.reserve).toBe(23);
  });
});

describe('creature', () => {
  it('hunts the player around corners and hurts them', () => {
    const w = arena();
    const m = w.spawn(2.5 * CELL, 9.5 * CELL);
    m.state = 'chase';
    const seen = run(w, 30);
    expect(seen).toContain('strike');
    expect(w.suit.health).toBeLessThan(100);
  });
});

describe('anomaly', () => {
  const approach = () => {
    const w = makeWorld();
    w.monsters.length = 0;
    const gate = w.anomalies.reduce((a, b) => (a.x < b.x ? a : b));
    w.x = gate.x - 7; w.z = gate.z; w.yaw = facing(w, gate);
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
    run(w, 2.4, { forward: 1 });
    expect(w.x).toBeGreaterThan(gate.x + RULES.anomalyTrigger);
    expect(w.suit.health).toBe(100);
    run(w, 5);
    expect(gate.state).toBe('armed');
  });
});

describe('story', () => {
  it('refuses the door without the artefact', () => {
    const w = arena();
    w.x = w.door.x; w.z = w.door.z + 2.5;
    expect(run(w, DT, { use: true })).toContain('doorLocked');
    expect(w.door.opening).toBe(false);
  });

  it('can be finished from start to exit, on foot and with bolts', () => {
    const w = makeWorld();
    w.monsters.length = 0;
    w.level.source.ambush.length = 0;
    w.pickups.length = 0;
    const walkTo = (goal: { x: number; z: number }, near: number) => {
      const dist = w.grid.distancesTo(goal.x, goal.z);
      for (let i = 0; i < 60 * 90 && w.status === 'playing' && w.distance(goal) > near; i++) {
        const next = w.grid.nextStep(w.x, w.z, dist) ?? goal;
        const yaw = facing(w, next);
        const cell = w.grid.cellIndexAt(next.x, next.z);
        const here = w.grid.cellIndexAt(w.x, w.z);
        const danger = w.anomalies.find((a) => a.cell === cell && a.cell !== here);
        const wait = danger && (danger.state !== 'dormant' || danger.timer < 2.5);
        const throwNow = danger?.state === 'armed' && w.bolts.length === 0;
        w.update(DT, {
          ...IDLE, yaw, pitch: throwNow ? -0.5 : 0, 
          // Lean away from the pull, as a person would.
          forward: !wait ? 1 : danger.state === 'firing' && w.distance(danger) < 3 ? -1 : 0, bolt: throwNow,
        });
      }
      expect(w.status).not.toBe('dead');
    };
    walkTo(w.artefact, 1);
    run(w, DT, { use: true });
    expect(w.artefact.taken).toBe(true);
    walkTo({ x: w.door.x, z: w.door.z + CELL }, 0.1);
    run(w, DT, { use: true });
    expect(w.door.opening).toBe(true);
    run(w, 2.5);
    walkTo(w.exit, 0.5);
    expect(w.status).toBe('won');
    // The radiation has to be felt, but not decide the run on its own.
    expect(w.suit.rads).toBeGreaterThan(12);
    expect(w.suit.rads).toBeLessThan(60);
  });
});
