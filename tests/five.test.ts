import { describe, expect, it } from 'vitest';
import { TUNNEL } from '../src/level/five';
import { clicking, handy } from '../src/sim/devices';
import { IDLE, type World } from '../src/sim/world';
import { setUp } from './south';

const run = (w: World, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) w.update(1 / 30, { ...IDLE, yaw: w.yaw }); };
const put = (w: World, x: number, z: number) => { w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z); };

describe('Reactor Five', () => {
  const s = setUp('five');
  it('puts nothing inside a wall or out of reach', () => expect(s.misplaced()).toEqual([]));
  it('can be finished by following the compass, through the whole tunnel', () => {
    const p = s.play(1500);
    expect(p.w.status, `stuck at ${p.w.x.toFixed(1)}, ${p.w.z.toFixed(1)}: ${p.goals.at(-1)}`).toBe('won');
    // The red button does nothing, and nobody has to press it.
    // The rest is for those who take the trolley, or sit down by the fire.
    expect(p.silent.filter((b) => b !== 'button').sort()).toEqual(['campfireGone', 'guitar', 'pressed', 'rides']);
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
    (w as unknown as { save(): void }).save();
    next.load(JSON.parse(JSON.stringify(w.saved)));
    expect('counter' in next.marks).toBe(true);
  });
});
