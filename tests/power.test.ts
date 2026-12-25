import { describe, expect, it } from 'vitest';
import { buildCity } from '../src/level/city';
import { PRIPYAT } from '../src/level/pripyat';
import { PRIPYAT_MAP } from '../src/level/pripyatMap';
import { RULES, World } from '../src/sim/world';
import { setUp } from './tasks';

const city = buildCity(PRIPYAT_MAP, PRIPYAT), rail = setUp('pipe'), { run } = rail;
/** An open stretch of the central square with nothing else around. */
const quiet = () => { const w = new World(city, () => 0.5); w.monsters.length = w.anomalies.length = 0; rail.put(w, 30, 60); w.yaw = 0; return w; };
/** Awake, because the long road into the town may be run for nothing. */
const suited = (power: number) => { const w = quiet(); w.awake = true; w.suit.power = power; return w; };
const count = (seen: string[], type: string) => seen.filter((e) => e === type).length;

describe('the power of the suit', () => {
  it('comes back while the player stands still, and not before a moment has passed', () => {
    const w = suited(50);
    run(w, RULES.rest - 0.1);
    expect(w.suit.power).toBe(50);
    expect(w.resting).toBe(false);
    run(w, 4.1);
    expect(w.resting).toBe(true);
    expect(w.suit.power).toBeCloseTo(50 + 4 * RULES.recharge, 0);
    run(w, 10);
    expect(w.suit.power).toBe(100);
    expect(w.resting).toBe(false);
  });

  it('does not come back on the move, and the wait begins again after a step', () => {
    const w = suited(50);
    run(w, 4, { forward: 1 });
    expect(w.suit.power).toBe(50);
    run(w, RULES.rest + 1);
    const { power } = w.suit;
    expect(power).toBeGreaterThan(50);
    run(w, 0.1, { forward: 1 });
    run(w, RULES.rest - 0.1);
    expect(w.suit.power).toBeCloseTo(power, 5);
  });

  it('does not come back on the trolley', () => {
    const w = rail.quiet(), o = w.trolley!;
    rail.put(w, o.x, o.z);
    run(w, RULES.rest + 1);
    w.suit.power = 50;
    o.riding = true;
    run(w, 3);
    expect(o.riding).toBe(true);
    expect(w.resting).toBe(false);
  });

  it('is announced once when it runs low and once when it is gone', () => {
    const w = suited(RULES.battery.low + 1), walked = { forward: 1 };
    w.suit.drain(2);
    let seen = run(w, 1, walked);
    expect([count(seen, 'powerLow'), count(seen, 'powerGone')]).toEqual([1, 0]);
    // A little more and a little less is not worth another word.
    w.suit.charge(5); run(w, 0.1, walked); w.suit.drain(5);
    expect(count(run(w, 0.5, walked), 'powerLow')).toBe(0);
    w.suit.drain(100);
    seen = run(w, 1, walked);
    expect([count(seen, 'powerLow'), count(seen, 'powerGone')]).toEqual([0, 1]);
    w.suit.charge(RULES.battery.fine); run(w, 0.1, walked); w.suit.drain(25);
    expect(count(run(w, 0.5, walked), 'powerLow')).toBe(1);
  });
});
