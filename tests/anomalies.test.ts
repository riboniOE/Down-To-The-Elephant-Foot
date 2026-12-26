import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity, trapsOf } from '../src/level/city';
import { walk } from '../src/level/roadIn';
import { ANOMALIES, FLAME, SHOCK, SPRING, type Anomaly, type AnomalyKind } from '../src/sim/anomalies';
import { IDLE, World, type Controls } from '../src/sim/world';

const DT = 1 / 60;
const built = new Map(CHAPTERS.map((c) => [c.id, () => buildCity(c.map, c.source)])), city = built.get('city')!();
const run = (w: World, seconds: number, c: Partial<Controls> = {}) => {
  const seen: string[] = [];
  for (let t = 0; t < seconds; t += DT) { w.update(DT, { ...IDLE, yaw: w.yaw, pitch: w.pitch, ...c }); seen.push(...w.events.map((e) => e.type)); }
  return seen;
};
/** One anomaly on an open stretch of the central square, `away` metres ahead of the player. */
const facing = (kind: AnomalyKind, away: number) => {
  const w = new World(city, () => 0.5), x = 30, z = 60 - away;
  w.monsters.length = w.stashes.length = w.anomalies.length = 0;
  Object.assign(w, { x, z: 60, y: w.terrain.floorAt(x, 60), yaw: 0 });
  const a: Anomaly = { kind, x, z, y: w.terrain.floorAt(x, z), state: 'armed', timer: 0 };
  w.anomalies.push(a);
  return { w, a };
};

describe('anomalies', () => {
  it('empty most of the battery if they are electric, and hurt more without one', () => {
    const { w } = facing('shock', 5);
    expect(run(w, 2, { forward: 1 })).toContain('discharge');
    expect(w.suit.power).toBeLessThan(100 - SHOCK.drain + 1);
    expect(w.suit.health).toBeGreaterThan(85);
    const bare = facing('shock', 5).w;
    bare.suit.power = 0;
    run(bare, 2, { forward: 1 });
    expect(bare.suit.health).toBeCloseTo(100 - SHOCK.bare);
  });

  it('burn for a while if they are fire, and cost less the quicker one gets out', () => {
    const through = facing('flame', 4).w, stays = facing('flame', 1).w;
    expect(run(through, 3, { forward: 1 })).toContain('jet');
    run(stays, 4);
    expect(through.suit.health).toBeLessThan(100);
    expect(stays.suit.health).toBeLessThan(through.suit.health - 15);
    expect(stays.suit.health).toBeGreaterThan(20);
  });

  it('throw the player metres into the air if they are springboards', () => {
    const { w } = facing('spring', 4), floor = w.y;
    let top = 0;
    for (let t = 0; t < 4; t += DT) { run(w, DT, { forward: 1 }); top = Math.max(top, w.y - floor); }
    expect(top).toBeGreaterThan(SPRING.up ** 2 / 30 - 0.6);
    expect(w.airborne).toBe(false);
    expect(w.suit.health).toBeLessThan(100);
    expect(w.suit.health).toBeGreaterThan(70);
  });

  it('are set off with a bolt and can be crossed after that, whatever their kind', () => {
    for (const kind of Object.keys(ANOMALIES) as AnomalyKind[]) {
      const { w, a } = facing(kind, 7);
      w.pitch = -0.1;
      run(w, DT, { bolt: true });
      for (let t = 0; t < 6 && a.state !== 'dormant'; t += DT) run(w, DT);
      expect(a.state, kind).toBe('dormant');
      // From where the bolt was thrown to safety on the other side, before it wakes.
      run(w, 2, { forward: 1 });
      expect(a.z - w.z, kind).toBeGreaterThan(ANOMALIES[kind].trigger);
      expect(w.suit.health, kind).toBe(100);
      run(w, ANOMALIES[kind].rest);
      expect(a.state, kind).toBe('armed');
    }
  });

  it('say whom they have caught, and nothing if it was only a bolt', () => {
    for (const kind of Object.keys(ANOMALIES) as AnomalyKind[]) {
      const inside = facing(kind, 0.5).w, { w } = facing(kind, 7);
      expect(run(inside, 1.5), kind).toContain('caught');
      w.pitch = -0.1;
      const seen = [...run(w, DT, { bolt: true }), ...run(w, 4)];
      expect(seen, kind).toContain('anomalyFire');
      expect(seen, kind).not.toContain('caught');
    }
  });

  it('teach the suit their kind when a bolt sets them off, but not when a creature does or when it is far away', () => {
    for (const kind of Object.keys(ANOMALIES) as AnomalyKind[]) {
      const { w } = facing(kind, 7), other = facing(kind, 9), far = facing(kind, 40);
      w.pitch = -0.1;
      const seen = [...run(w, DT, { bolt: true }), ...run(w, 4)];
      expect(seen.filter((e) => e === 'shown').length, kind).toBe(1);
      other.w.spawn(other.a.x, other.a.z);
      const walked = run(other.w, ANOMALIES[kind].fuse + 0.2);
      expect(walked, kind).toContain('anomalyFire');
      expect(walked, kind).not.toContain('shown');
      far.w.bolts.push({ id: 1, x: far.a.x, y: far.a.y + 1, z: far.a.z, vx: 0, vy: -1, vz: 0, life: 6 });
      const missed = run(far.w, ANOMALIES[kind].fuse + 0.2);
      expect(missed, kind).toContain('anomalyFire');
      expect(missed, kind).not.toContain('shown');
    }
  });

  it('catch creatures too', () => {
    for (const kind of ['shock', 'flame', 'spring'] as const) {
      const { w, a } = facing(kind, 9), m = w.spawn(a.x, a.z);
      run(w, ANOMALIES[kind].fuse + 0.2 + (kind === 'flame' ? FLAME.every : 0));
      expect(m.hp, kind).toBeLessThan(m.full - 45);
    }
  });

  it('are announced once on the way in, and disturb the readouts more and more', () => {
    const { w, a } = facing('shock', 25), warnings = (seen: string[]) => seen.filter((e) => e === 'detected').length;
    expect(warnings(run(w, 0.5))).toBe(0);
    expect(w.unrest).toBe(0);
    let seen = run(w, 2.9, { forward: 1 });
    const { unrest } = w;
    expect(unrest).toBeGreaterThan(0);
    seen = [...seen, ...run(w, 0.6, { forward: 1 })];
    expect(w.unrest).toBeGreaterThan(unrest);
    expect(warnings(seen)).toBe(1);
    // Another one of the same kind close by is not worth another word, one of another kind is.
    w.anomalies.push({ ...a, x: w.x + 2.5, z: w.z });
    expect(warnings(run(w, 0.5))).toBe(0);
    w.anomalies.push({ ...a, kind: 'spring', x: w.x - 2, z: w.z });
    expect(warnings(run(w, 0.5))).toBe(1);
    run(w, 5, { forward: -1 });
    expect(w.unrest).toBe(0);
    expect(warnings(run(w, 5, { forward: 1 }))).toBeGreaterThan(0);
  });

  it('are announced before the bridge where time has slipped, but not once that is over', () => {
    const { from } = city.source.slip!, near = (slipped: boolean) => {
      const w = new World(city, () => 0.5), [x, z] = walk(from - 25), [ax, az] = walk(from);
      w.monsters.length = 0;
      if (slipped) w.marks.slipped = 0;
      Object.assign(w, { x, z, y: w.terrain.floorAt(x, z), yaw: Math.atan2(x - ax, z - az) });
      return run(w, 4, { forward: 1 }).filter((e) => e === 'detected').length;
    };
    expect(near(false)).toBe(1);
    expect(near(true)).toBe(0);
  });

  it('that throw have room above them, and never throw anybody to where there is no way back', () => {
    for (const { id, source } of CHAPTERS.filter((c) => c.source.traps?.spring?.length)) {
      const level = built.get(id)!();
      for (const [kind, [x, z]] of trapsOf(source)) if (kind === 'spring') for (let i = 0; i < 8; i++) {
        const w = new World(level, () => 0.5), yaw = (i / 8) * Math.PI * 2, floor = w.terrain.floorAt(x, z);
        const back = w.terrain.distancesTo(x, z, [], 200);
        w.monsters.length = 0;
        w.anomalies.splice(0, w.anomalies.length, ...w.anomalies.filter((a) => a.x === x && a.z === z));
        Object.assign(w, { x: x + Math.sin(yaw) * 2, z: z + Math.cos(yaw) * 2, yaw });
        w.y = w.terrain.floorAt(w.x, w.z);
        if (w.terrain.isBlocked(w.x, w.z)) continue;
        let top = 0;
        for (let t = 0; t < 3; t += DT) { run(w, DT, { forward: 1, sprint: true }); top = Math.max(top, w.y - floor); }
        expect(top, `${id} ${x}, ${z}`).toBeGreaterThan(3.5);
        expect(w.terrain.nextStep(w.x, w.z, back), `${id}: thrown from ${x}, ${z} to ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).not.toBeNull();
      }
    }
  });
});
