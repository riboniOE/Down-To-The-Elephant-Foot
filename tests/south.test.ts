import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { MASTS, beside } from '../src/level/duga';
import { handy } from '../src/sim/devices';
import { IDLE, type World } from '../src/sim/world';
import { friendOf } from '../src/sim/friends';
import { ofHelp } from './friend';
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
    expect(p.silent.filter((id) => !ofHelp(id)).sort()).toEqual(['after-oksana', 'imps', 'volot']);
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
    expect(handy(w)!.prompt).toBe('Put the Omni-Charge to the lift');
    handy(w)!.run();
    handy(w)!.run();
    run(w, 7);
    expect(w.y - ground).toBeCloseTo(30, 0);
    w.beacons[0].on = true;
    run(w, 0.1);
    expect(w.monsters.filter((m) => m.kind === 'nav').length).toBe(4);
  });
  it('keeps the way out shut until everything has been said and Marko is at rest', () => {
    const w = s.makeWorld();
    w.monsters.length = 0;
    put(w, ...beside(0, 14));
    w.artefact.taken = true;
    run(w, 20);
    expect(w.door.opening).toBe(false);
    run(w, 8);
    expect(w.door.opening).toBe(false);
    Object.assign(friendOf(w)!, { state: 'dead', timer: 0 });
    run(w, 2);
    expect(w.door.opening).toBe(true);
  });
});

describe('the walk to Block Four', () => {
  const s = setUp('walk');
  it('puts nothing inside a wall or out of reach', () => expect(s.misplaced()).toEqual([]));
  it('leads from the roof to the place where the next chapter begins', () => {
    const p = s.play(500), four = CHAPTERS.find((c) => c.id === 'plant')!.source;
    expect(p.w.status, `stuck at ${p.w.x.toFixed(1)}, ${p.w.z.toFixed(1)}`).toBe('won');
    expect(p.silent.filter((id) => !ofHelp(id))).toEqual([]);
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
