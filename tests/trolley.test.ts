import { describe, expect, it } from 'vitest';
import { ARMS, FOLD } from '../src/sim/weapons';
import { handy } from '../src/sim/devices';
import { TROLLEY, lengthOf } from '../src/sim/trolley';
import { IDLE, World, type Controls } from '../src/sim/world';
import { setUp } from './south';

const put = (w: World, x: number, z: number) => { w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z); };
const run = (w: World, seconds: number, c: Partial<Controls> = {}) => { for (let t = 0; t < seconds; t += 1 / 30) w.update(1 / 30, { ...IDLE, yaw: w.yaw, ...c }); };
const on = (w: World) => { put(w, w.trolley!.x + 1, w.trolley!.z); w.update(1 / 30, { ...IDLE, use: true }); expect(w.trolley!.riding).toBe(true); };

describe.each(['pipe', 'five'] as const)('the trolley: %s', (id) => {
  const s = setUp(id), end = lengthOf(s.source.track!), dir = Math.sign(s.source.track!.line.at(-1)![1] - s.source.track!.line[0][1]);
  it('takes a few minutes, is held up by every raid, and can be shot from', () => {
    const w = s.makeWorld(), seen = new Set<string>();
    on(w);
    let t = 0, kills = 0, spoken = 0;
    const said = new Set<string>();
    for (; t < 900 && w.trolley!.riding; t += 1 / 30) {
      const o = w.trolley!, prey = o.grip && w.monsters.filter((m) => m.state !== 'dead' && o.grip!.ids.includes(m.id)).sort((a, b) => w.distance(a) - w.distance(b))[0];
      const aim = prey ? { yaw: Math.atan2(-(prey.x - w.x), -(prey.z - w.z)), pitch: Math.atan2(prey.y + 0.5 - w.y - 1.75, w.distance(prey)), fire: Math.floor(t * 30) % 12 === 0 } : { yaw: 0 };
      w.suit.power = 100;
      w.arms.gvozd.reserve = 100;
      w.update(1 / 30, { ...IDLE, ...aim });
      expect(w.status).toBe('playing');
      expect(w.terrain.isBlocked(w.x, w.z, w.y), `in a wall at ${w.x}, ${w.z}`).toBe(false);
      for (const e of w.events) if (e.type === 'trolley') { seen.add(e.what); }
      for (const b of s.story.beats) if (!said.has(b.id) && b.when(w)) { said.add(b.id); spoken++; }
      kills = w.kills;
      if (w.suit.health < 60) w.suit.heal(100);
    }
    expect(w.trolley!.s).toBeGreaterThan(end - 0.2);
    expect(t / 60).toBeGreaterThan(4);
    expect(t / 60).toBeLessThan(9);
    expect([...seen].sort()).toEqual(expect.arrayContaining(['freed', 'gripped', 'off']));
    expect(w.trolley!.raids).toBe(s.source.track!.raids.length);
    expect(kills).toBeGreaterThan(5);
    // Whoever rides finds none of what those on foot find.
    for (const f of s.source.finds!) { expect(f.id in w.marks).toBe(false); expect(said).toContain(`${f.id}Gone`); }
    expect(w.stashes.some((p) => p.kind === 'picnic' || p.kind === 'armour')).toBe(false);
  }, 60_000);
  it('brakes, waits, and lets the player get off and on again anywhere', () => {
    const w = s.makeWorld();
    w.monsters.length = 0;
    on(w);
    run(w, 10);
    expect(w.trolley!.v).toBeGreaterThan(20);
    run(w, 6, { forward: -1 });
    expect(w.trolley!.v).toBe(0);
    const { z } = w;
    run(w, 1);
    expect(w.z).toBe(z);
    run(w, 3, { forward: 1 });
    expect((w.z - z) * dir).toBeGreaterThan(8);
    handy(w)!.run();
    run(w, 5);
    expect(w.trolley!.riding).toBe(false);
    run(w, 1);
    expect(w.y).toBeCloseTo(w.terrain.floorAt(w.x, w.z), 1);
    expect(handy(w)!.prompt).toBe('Ride the trolley');
  });
  it('stands where it was left when a checkpoint is loaded', () => {
    const w = s.makeWorld();
    w.monsters.length = 0;
    on(w);
    run(w, 8);
    (w as unknown as { save(): void }).save();
    const next = s.makeWorld();
    next.load(JSON.parse(JSON.stringify(w.saved)));
    expect(next.trolley!.riding).toBe(false);
    expect(next.distance(next.trolley!)).toBeLessThan(0.1);
    expect(handy(next)!.prompt).toBe('Ride the trolley');
  });
  it('leaves the finds to those who walk', () => {
    for (const f of s.source.finds!) {
      const w = s.makeWorld();
      w.monsters.length = w.anomalies.length = 0;
      put(w, s.source.track!.line[0][0], f.at[1] - 60 * dir);
      expect(w.stashes.some((p) => p.kind === 'picnic' || p.kind === 'armour')).toBe(false);
      put(w, f.at[0], f.at[1] - 3);
      run(w, 0.2);
      expect(f.id in w.marks).toBe(true);
      expect(s.story.beats.find((b) => b.id === f.id)!.when(w)).toBe(true);
      // The room can be walked into from the way.
      const line = s.source.track!.line.find((p) => (p[1] - f.at[1]) * dir > -400)!, dist = w.terrain.distancesTo(line[0], f.at[1] - 20 * dir);
      expect(w.terrain.nextStep(f.at[0], f.at[1], dist)).not.toBeNull();
      if (f.gives) { put(w, ...f.gives[1]); run(w, 1 / 60, { use: true }); run(w, 1 / 60, { use: true }); expect(w.stashes.find((p) => p.only === f.gives![0])!.loot).toEqual([]); }
    }
  });
});

describe('what walkers find', () => {
  const s = setUp('pipe');
  it('is a field coil that is used up before the health is, and goes along into the next chapter', () => {
    const w = s.makeWorld();
    w.suit.shield = 100;
    w.suit.power = 0;
    w.suit.hurt(70);
    expect([w.suit.shield, w.suit.health]).toEqual([30, 100]);
    w.suit.hurt(50);
    expect([w.suit.shield, w.suit.health]).toEqual([0, 80]);
    const next = s.makeWorld();
    next.outfit(w.arms, 40);
    expect(next.suit.shield).toBe(40);
  });
  it('is a cloth that folds away everything in one line and lays itself again', () => {
    const w = s.makeWorld();
    w.monsters.length = w.anomalies.length = 0;
    w.arms.skatert = { owned: true, magazine: 3, reserve: 0 };
    w.take('skatert');
    put(w, 2, 40);
    const row = [6, 10, 14].map((d) => w.spawn(2, 40 + d)), beside = w.spawn(2, 24);
    for (const m of [...row, beside]) m.mood = 'calm';
    run(w, 0.6);
    w.update(1 / 30, { ...IDLE, yaw: Math.PI, fire: true, pitch: -0.05 });
    expect(row.every((m) => m.state === 'dead')).toBe(true);
    expect(beside.state).not.toBe('dead');
    expect(w.magazine).toBe(2);
    run(w, FOLD.again + 1);
    expect(w.magazine).toBe(ARMS.skatert.magazine);
  });
  it('is heard from far off by whoever waits there', () => expect(TROLLEY.hears).toBeGreaterThan(30));
});
