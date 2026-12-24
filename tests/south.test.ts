import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { MASTS, beside } from '../src/level/duga';
import { TUNNEL } from '../src/level/five';
import { LONG } from '../src/level/pipe';
import { clicking, handy } from '../src/sim/devices';
import { IDLE, type World } from '../src/sim/world';
import { setUp } from './south';

const run = (w: World, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) w.update(1 / 30, { ...IDLE, yaw: w.yaw }); };
const put = (w: World, x: number, z: number) => { w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z); };

describe('the town and the antenna', () => {
  const s = setUp('duga');
  it('puts nothing inside a wall or out of reach', () => expect(s.misplaced()).toEqual([]));
  it('can be finished by following the compass, on foot and with the lift', () => {
    const p = s.play(600);
    expect(p.w.status, `stuck at ${p.w.x.toFixed(1)}, ${p.w.z.toFixed(1)}: ${p.goals.at(-1)}`).toBe('won');
    // Nobody lives there in this test, so nobody can be spoken about.
    expect(p.silent.sort()).toEqual(['imps', 'volot']);
    expect(p.goals.length).toBe(8);
    expect(p.metres).toBeGreaterThan(1400);
  });
  it('has an antenna as long as the real one', () => {
    const [a, b] = [MASTS[0], MASTS.at(-1)!];
    expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeGreaterThan(480);
    expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeLessThan(530);
  });
  it('wakes the Navs with the first line, and needs current for the lift', () => {
    const w = s.makeWorld(), [x, z] = s.source.lifts![0].at;
    w.monsters.length = w.anomalies.length = 0;
    put(w, x, z);
    const ground = w.y;
    expect(handy(w)!.prompt).toBe('Put the Everember to the lift');
    handy(w)!.run();
    handy(w)!.run();
    run(w, 7);
    expect(w.y - ground).toBeCloseTo(30, 0);
    w.beacons[0].on = true;
    run(w, 0.1);
    expect(w.monsters.filter((m) => m.kind === 'nav').length).toBe(4);
  });
  it('keeps the way out shut until everything has been said', () => {
    const w = s.makeWorld();
    w.monsters.length = 0;
    put(w, ...beside(0, 14));
    w.artefact.taken = true;
    run(w, 20);
    expect(w.door.opening).toBe(false);
    run(w, 8);
    expect(w.door.opening).toBe(true);
  });
});

describe('Reactor Five', () => {
  const s = setUp('five');
  it('puts nothing inside a wall or out of reach', () => expect(s.misplaced()).toEqual([]));
  it('can be finished by following the compass, through the whole tunnel', () => {
    const p = s.play(1500);
    expect(p.w.status, `stuck at ${p.w.x.toFixed(1)}, ${p.w.z.toFixed(1)}: ${p.goals.at(-1)}`).toBe('won');
    // The red button does nothing, and nobody has to press it.
    expect(p.silent.filter((b) => b !== 'button')).toEqual(['pressed']);
    expect(p.metres).toBeGreaterThan(TUNNEL);
  }, 60_000);
  it('has a counter that falls silent when Sapper steps away from it', () => {
    const w = s.makeWorld();
    put(w, 58, 8);
    expect(clicking(w)).toBe(1);
    handy(w)!.run();
    put(w, 70, 8);
    run(w, 0.1);
    expect(clicking(w)).toBe(0);
    expect('silent' in w.marks).toBe(true);
    put(w, 58, 8);
    run(w, 0.1);
    expect(clicking(w)).toBe(1);
  });
  it('has eleven creatures in the tunnel that let Sapper pass', () => {
    const w = s.makeWorld();
    w.anomalies.length = 0;
    put(w, 2, 4690);
    for (let t = 0; t < 14; t += 1 / 30) w.update(1 / 30, { ...IDLE, yaw: 0, forward: 1 });
    expect(w.z).toBeLessThan(4620);
    expect(w.monsters.filter((m) => m.mood === 'calm').length).toBe(11);
    expect(w.suit.health).toBe(w.suit.maxHealth);
  });
  it('keeps the counter and the way that was walked in a saved game', () => {
    const w = s.makeWorld();
    put(w, 58, 8);
    handy(w)!.run();
    const next = s.makeWorld();
    next.load(JSON.parse(JSON.stringify(w.save())));
    expect('counter' in next.marks).toBe(true);
  });
});

describe('the ten kilometres of pipe', () => {
  const s = setUp('pipe');
  it('can be walked from end to end, and every line is spoken', () => {
    expect(s.misplaced()).toEqual([]);
    const p = s.play(1500);
    expect(p.w.status, `stuck at ${p.w.x.toFixed(1)}, ${p.w.z.toFixed(1)}`).toBe('won');
    expect(p.silent).toEqual([]);
    expect(p.metres).toBeGreaterThan(LONG);
  }, 60_000);
  it('has five hatches to look out of', () => {
    for (const { id, at: [x, z] } of s.source.sights!) {
      const w = s.makeWorld();
      w.monsters.length = 0;
      put(w, x, z);
      const seen: string[] = [];
      for (let t = 0; t < 1; t += 1 / 30) { w.update(1 / 30, IDLE); for (const e of w.events) if (e.type === 'sight') seen.push(e.id); }
      expect(seen).toEqual([id]);
    }
  });
});

describe('the walk to Block Four', () => {
  const s = setUp('walk');
  it('puts nothing inside a wall or out of reach', () => expect(s.misplaced()).toEqual([]));
  it('leads from the roof to the place where the next chapter begins', () => {
    const p = s.play(500), four = CHAPTERS.find((c) => c.id === 'plant')!.source;
    expect(p.w.status, `stuck at ${p.w.x.toFixed(1)}, ${p.w.z.toFixed(1)}`).toBe('won');
    expect(p.silent).toEqual([]);
    expect(p.metres).toBeGreaterThan(1600);
    // Both places, counted from reactor four.
    const [x, z] = four.start.at, [rx, rz] = s.source.reactor;
    expect(Math.hypot(p.w.x - rx - x, p.w.z - rz - z)).toBeLessThan(20);
  });
});

it('gives two legs of a chapter the same number', () => {
  const number = (id: string) => CHAPTERS.find((c) => c.id === id)!.title.split(':')[0];
  expect(number('pipe')).toBe(number('duga'));
  expect(number('five')).toBe(number('walk'));
  expect(number('duga')).not.toBe(number('five'));
});
