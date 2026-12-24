import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { IDLE, World } from '../src/sim/world';
import { DT, setUp } from './tasks';

const press = (w: World) => w.update(DT, { ...IDLE, yaw: w.yaw, lamp: true });

describe('the lamp of the suit', () => {
  it('can be switched in every chapter, also with an empty battery', () => {
    for (const { id, map, source } of CHAPTERS) {
      const w = new World(buildCity(map, source), () => 0.5), before = w.lamp;
      w.suit.power = 0;
      w.update(DT, { ...IDLE, yaw: w.yaw });
      expect(w.lamp, id).toBe(before);
      press(w);
      expect(w.lamp, id).toBe(!before);
      expect(w.events.map((e) => e.type), id).toContain('lamp');
      press(w);
      expect(w.lamp, id).toBe(before);
    }
  }, 60_000);

  describe('in the three rooms where it goes out', () => {
    const { quiet, put, run, use, story } = setUp('jupiter');
    const says = (w: World, id: string) => story.beats.find((b) => b.id === id)!.when(w);
    const enter = (off = false) => {
      const w = quiet();
      if (off) press(w);
      for (const id of ['shutter1', 'shutter2', 'shutter3', 'current', 'breaker1', 'breaker2']) { use(w, id); run(w, DT * 2); }
      put(w, -8, 59);
      return w;
    };

    it('comes back by itself behind them', () => {
      const w = enter();
      run(w, DT * 2);
      expect(w.lamp).toBe(false);
      expect(says(w, 'dark')).toBe(true);
      put(w, 34, 80);
      run(w, DT * 2);
      expect(w.lamp).toBe(true);
      expect(says(w, 'lamp')).toBe(true);
    });

    it('stays on once the player has switched it on again', () => {
      const w = enter();
      run(w, DT * 2);
      press(w);
      run(w, 1);
      expect(w.lamp).toBe(true);
      put(w, 34, 80);
      run(w, DT * 2);
      expect(w.lamp).toBe(true);
      // Nobody has crossed the rooms without light.
      expect(says(w, 'lamp')).toBe(false);
    });

    it('stays off if the player had switched it off before', () => {
      const w = enter(true);
      expect(w.lamp).toBe(false);
      run(w, DT * 2);
      put(w, 34, 80);
      run(w, DT * 2);
      expect(w.lamp).toBe(false);
    });
  });
});
