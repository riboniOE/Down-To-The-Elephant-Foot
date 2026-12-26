import { describe, expect, it } from 'vitest';
import { buildCity } from '../src/level/city';
import { CRATER } from '../src/level/ground';
import { PRIPYAT } from '../src/level/pripyat';
import { PRIPYAT_MAP } from '../src/level/pripyatMap';
import { IDLE, World } from '../src/sim/world';

const city = buildCity(PRIPYAT_MAP, PRIPYAT), [x0, z0] = PRIPYAT.start.at, DT = 1 / 60;

describe('the hole where the suit came down', () => {
  it('lies under the start, with its edge above the road', () => {
    const w = new World(city, () => 0.5);
    expect(Math.hypot(w.x - x0, w.z - z0)).toBeLessThan(0.1);
    expect(w.y).toBeCloseTo(city.ground.at(x0, z0), 2);
    for (let a = 0; a < 6.28; a += 0.4) {
      const edge = city.ground.at(x0 + Math.cos(a) * CRATER.r, z0 + Math.sin(a) * CRATER.r);
      expect(edge - w.y).toBeGreaterThan(0.5);
      expect(edge - w.y).toBeLessThan(1.2);
    }
  });

  it('lets the hero walk out in every direction once he may, without a jump and with an empty battery', () => {
    for (let a = 0; a < 6.28; a += Math.PI / 6) {
      const w = new World(city, () => 0.5);
      w.monsters.length = 0;
      w.suit.power = 0;
      w.flat = false;
      let time = 0;
      while (Math.hypot(w.x - x0, w.z - z0) < CRATER.reach && time < 10) { w.update(DT, { ...IDLE, yaw: a, forward: 1 }); time += DT; }
      expect(time, `towards ${a.toFixed(2)}`).toBeLessThan(4);
    }
  });
});
