import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { PRIPYAT } from '../src/level/pripyat';
import { PRIPYAT_MAP } from '../src/level/pripyatMap';
import { LONG, walk } from '../src/level/roadIn';
import { IDLE, RULES, World } from '../src/sim/world';
import { CITY_STORY } from '../src/story';
import { setUp } from './tasks';

const city = buildCity(PRIPYAT_MAP, PRIPYAT), rail = setUp('pipe'), { run } = rail;
/** An open stretch of the central square with nothing else around. */
const quiet = () => { const w = new World(city, () => 0.5); w.monsters.length = w.anomalies.length = 0; rail.put(w, 30, 60); w.yaw = 0; return w; };
const suited = (power: number) => { const w = quiet(); w.awake = true; w.suit.power = 100; run(w, 0.1, { forward: 1 }); w.suit.power = power; return w; };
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

  it('comes back on the move with the Omni-Charge, and running costs no more than it gives', () => {
    const w = suited(50);
    w.artefact.taken = true;
    run(w, 4, { forward: 1 });
    expect(w.charging).toBe(true);
    expect(w.suit.power).toBeCloseTo(60, 0);
    run(w, 4, { forward: 1, sprint: true });
    expect(w.sprinting).toBe(true);
    expect(w.suit.power).toBeCloseTo(60, 0);
  });

  it('gets current from the Omni-Charge in every later chapter, and less of it', () => {
    const later = CHAPTERS.slice(CHAPTERS.findIndex((c) => c.id === 'city') + 1).filter((c) => !['defence', 'dome', 'end'].includes(c.id));
    for (const c of later) { expect(c.source.carried?.power, c.id).toBeGreaterThan(1); expect(c.source.carried!.power, c.id).toBeLessThan(2.5); }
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

describe('shooting at a run', () => {
  const running = () => { const w = suited(100), arm = w.arms[w.weapon]; run(w, 1, { forward: 1, sprint: true }); expect(w.sprinting).toBe(true); return { w, arm, full: arm.magazine }; };

  it('ends the sprint at once, and the shot waits until the weapon is up', () => {
    const { w } = running(), go = { forward: 1, sprint: true, fire: true };
    expect(count(run(w, RULES.aim.raise / 2, go), 'shot')).toBe(0);
    expect(w.sprinting).toBe(false);
    expect(count(run(w, RULES.aim.raise, go), 'shot')).toBe(1);
    run(w, 1, go);
    expect(w.sprinting).toBe(false);
    expect(w.speed).toBeCloseTo(RULES.walk, 0);
  });

  it('does not lose a short press, and fires only once for it', () => {
    const { w, arm, full } = running();
    run(w, 1 / 60, { forward: 1, sprint: true, fire: true });
    expect(arm.magazine).toBe(full);
    expect(count(run(w, RULES.aim.raise + 0.1, { forward: 1, sprint: true }), 'shot')).toBe(1);
    expect(arm.magazine).toBe(full - 1);
    run(w, RULES.aim.hold + 0.2, { forward: 1, sprint: true });
    expect(w.sprinting).toBe(true);
    expect(arm.magazine).toBe(full - 1);
  });

  it('does not slow down a shot from a walk', () => {
    const w = suited(100);
    run(w, 1, { forward: 1 });
    expect(count(run(w, 1 / 60, { forward: 1, fire: true }), 'shot')).toBe(1);
  });
});

describe('the long road, which teaches this', () => {
  const beat = (id: string) => CITY_STORY.beats.find((b) => b.id === id)!;
  const landed = () => new World(city, () => 0.5);

  it('begins in the red, and asks the player to stop until there is enough to run', () => {
    const w = landed();
    expect(w.suit.power).toBeLessThan(RULES.battery.low);
    // The story says it, so the warning does not say it too.
    expect(run(w, 1)).not.toContain('powerLow');
    expect(CITY_STORY.objective(w)).toMatch(/^Stand still/);
    expect(beat('charged').when(w)).toBe(false);
    run(w, 23);
    expect(w.suit.power).toBeGreaterThanOrEqual(RULES.ready);
    expect(CITY_STORY.objective(w)).toBe('Search the first car on the road');
    expect(beat('charged').when(w)).toBe(true);
  });

  it('lets nobody out of the crater before that, however hard they push', () => {
    const w = landed(), { x, z } = w;
    run(w, 10, { forward: 1, sprint: true, jump: true });
    expect(Math.hypot(w.x - x, w.z - z)).toBeLessThan(0.1);
    expect(w.grounded).toBe(true);
    run(w, 14, { forward: 1 });
    expect(w.grounded).toBe(false);
    expect(Math.hypot(w.x - x, w.z - z)).toBeGreaterThan(3);
  });

  it('charges for running, and has cells that carry a runner a long way', () => {
    const w = landed();
    w.monsters.length = 0;
    run(w, 23);
    const before = w.suit.power, cells = w.stashes.filter((p) => p.only === 'power' && Array.from({ length: LONG }, (_, s) => walk(s)).some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 6));
    expect(cells.length).toBe(8);
    let ran = 0, all = 0;
    // From box to box. What is seen from one of them is the next.
    for (const c of cells) {
      while (w.distance(c) > 1.2 && all < 60 * 400) {
        w.update(1 / 60, { ...IDLE, yaw: Math.atan2(-(c.x - w.x), -(c.z - w.z)), forward: 1, sprint: true });
        // Nobody runs through what is on the bridge.
        if (!w.slip) { all++; if (w.sprinting) ran++; }
        if (all === 120) expect(w.suit.power).toBeLessThan(before - 4);
      }
      w.update(1 / 60, { ...IDLE, yaw: w.yaw, use: true });
      w.update(1 / 60, { ...IDLE, yaw: w.yaw, use: true });
      expect(c.loot).toEqual([]);
    }
    expect(ran / all).toBeGreaterThan(0.8);
  });
});
