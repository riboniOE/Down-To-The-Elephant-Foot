import { describe, expect, it } from 'vitest';
import { LONG } from '../src/level/pipe';
import { IDLE, type World } from '../src/sim/world';
import { setUp } from './south';

const put = (w: World, x: number, z: number) => { w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z); };

describe('the ten kilometres of pipe', () => {
  const s = setUp('pipe');
  it('can be walked from end to end, and every line is spoken', () => {
    expect(s.misplaced()).toEqual([]);
    const p = s.play(1500);
    expect(p.w.status, `stuck at ${p.w.x.toFixed(1)}, ${p.w.z.toFixed(1)}`).toBe('won');
    // The rest is only for those who take the trolley.
    expect(p.silent.sort()).toEqual(['armourGone', 'picnicGone', 'rides']);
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
