import { describe, expect, it } from 'vitest';
import { buildCity } from '../src/level/city';
import { PRIPYAT } from '../src/level/pripyat';
import { PRIPYAT_MAP } from '../src/level/pripyatMap';
import { inside } from '../src/level/shapes';
import { SHOT, briefingEye, briefingHelicopter, circling } from '../src/sim/briefing';
import { BRIEFING_LINES, CITY_STORY } from '../src/story';

const city = buildCity(PRIPYAT_MAP, PRIPYAT);
/** Height of what stands or lies at a place. */
const top = (x: number, z: number) => Math.max(city.ground.at(x, z), ...city.prisms.filter((b) => !b.unseen && inside(b.outline, x, z)).map((b) => b.y1));

describe('the briefing above the town', () => {
  it('circles high above every roof, with the open door towards the square', () => {
    for (let clock = 0; clock < 150; clock += 3) {
      const h = circling(clock), eye = briefingEye(0, clock);
      expect(h.y - top(h.x, h.z)).toBeGreaterThan(35);
      // The middle of the picture hits the ground in the town, and not behind the circle.
      const far = eye.y / Math.tan(-eye.pitch), x = eye.x - Math.sin(eye.yaw) * far, z = eye.z - Math.cos(eye.yaw) * far;
      expect(Math.hypot(x, z), `after ${clock} s`).toBeLessThan(260);
    }
  });

  it('keeps the camera out of houses and trees', () => {
    for (let t = 0; t < SHOT.end; t += 0.1) for (const p of [briefingEye(t, t), briefingHelicopter(t, t)]) expect(p.y - top(p.x, p.z), `at ${t.toFixed(1)} s`).toBeGreaterThan(5);
  });

  it('goes on from the picture behind the menu without a jump', () => {
    const a = briefingEye(0, 40), b = briefingEye(0.02, 40.02);
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.3);
    expect(Math.abs(a.yaw - b.yaw)).toBeLessThan(0.01);
  });

  it('says one line after the other, and none across the end', () => {
    BRIEFING_LINES.forEach((l, i) => expect(l.at + l.for).toBeLessThan(BRIEFING_LINES[i + 1]?.at ?? SHOT.end));
  });

  it('does not give away what the player finds out later', () => {
    const said = [CITY_STORY.opening, ...BRIEFING_LINES.map((l) => l.text)].join(' ');
    expect(said).toMatch(/friend/);
    expect(said).not.toMatch(/expedition|stole|sixth|seven\b|lots|left them|I have been|voice/i);
  });
});
