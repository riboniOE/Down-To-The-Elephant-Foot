import { describe, expect, it } from 'vitest';
import { buildCity } from '../src/level/city';
import { PRIPYAT } from '../src/level/pripyat';
import { PRIPYAT_MAP } from '../src/level/pripyatMap';
import { RAILINGS, walk } from '../src/level/roadIn';
import { SLIP, isPast } from '../src/sim/slip';
import { IDLE, World } from '../src/sim/world';
import { CITY_STORY } from '../src/story';

const city = buildCity(PRIPYAT_MAP, PRIPYAT), DT = 1 / 60;
const beat = (id: string) => CITY_STORY.beats.find((b) => b.id === id)!;
const at = (s: number) => { const w = new World(city, () => 0.5), [x, z] = walk(s); w.monsters.length = 0; w.suit.power = 100; w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z); return w; };
/** Follows the road to `s`, as fast as it goes. */
const go = (w: World, from: number, to: number, each = () => {}) => {
  let time = 0;
  for (let s = from; s !== to && time < 120;) {
    const [x, z] = walk(s);
    if (Math.hypot(x - w.x, z - w.z) < 1) { s += Math.sign(to - s) * Math.min(1, Math.abs(to - s)); continue; }
    w.update(DT, { ...IDLE, yaw: Math.atan2(-(x - w.x), -(z - w.z)), forward: 1, sprint: true });
    time += DT;
    each();
  }
  return time;
};

describe('the anomaly on the bridge', () => {
  it('shows that night in flashes that grow longer, and never flickers fast', () => {
    const long = SLIP.flashes.map(([a, b]) => b - a);
    expect([...long].sort((a, b) => a - b)).toEqual(long);
    let changes = 0, was = false;
    for (let t = 0; t < 40; t += DT) if (isPast(t) !== was) { was = !was; changes++; }
    expect(changes / 40).toBeLessThan(1);
  });

  it('begins on the bridge, slows everybody down, and is over behind it, once', () => {
    const w = at(RAILINGS[0] - 20);
    let past = 0, ran = 0;
    const time = go(w, RAILINGS[0] - 20, RAILINGS[1] + 6, () => { if (w.slip?.past) past += DT; if (w.slip && w.slip.clock > DT * 1.5 && w.sprinting) ran++; });
    expect(time).toBeLessThan(60);
    expect(past).toBeGreaterThan(12);
    expect(ran).toBe(0);
    expect(w.slip).toBeNull();
    expect(beat('slipped').when(w)).toBe(true);
    go(w, RAILINGS[1] + 6, RAILINGS[1] - 30);
    expect(w.slip).toBeNull();
  });

  it('waits for whoever turns back at once', () => {
    const w = at(RAILINGS[0] - 5);
    go(w, RAILINGS[0] - 5, RAILINGS[0] + 4);
    expect(w.slip).not.toBeNull();
    go(w, RAILINGS[0] + 4, RAILINGS[0] - 5);
    expect(w.slip).toBeNull();
    expect(beat('slipped').when(w)).toBe(false);
  });

  it('comes after what Vera says about the bridge', () => {
    const { at: [x, z], reach } = PRIPYAT.sights!.find((s) => s.id === 'bridge')!, [bx, bz] = walk(RAILINGS[0]);
    // Seven seconds at a run.
    expect(Math.hypot(x - bx, z - bz) + reach).toBeGreaterThan(8.8 * 7);
  });
});
