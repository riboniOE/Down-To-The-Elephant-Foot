import { expect, test } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { block, type Spot } from '../src/level/shapes';
import { PROUD, grown, stepsOut } from '../src/level/walls';

const box = (x0: number, z0: number, x1: number, z1: number): Spot[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

test('a wall moves out in every direction, whichever way round its corners are listed', () => {
  for (const outline of [box(0, 0, 10, 6), box(0, 0, 10, 6).reverse()]) {
    const xs = grown(outline, 0.5).map((p) => p[0]), zs = grown(outline, 0.5).map((p) => p[1]);
    [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)].forEach((v, i) => expect(v).toBeCloseTo([-0.5, 10.5, -0.5, 6.5][i]));
  }
});

test('only walls that lie in the same place are drawn in front of each other', () => {
  const whole = block(box(0, 0, 10, 6), 0, 9, 'panel'), band = block(box(0, 0, 10, 6), 7, 10, 'brick');
  const neighbour = block(box(10, 0, 20, 5), 0, 9, 'brick'), above = block(box(0, 0, 10, 6), 12, 14, 'brick'), wing = block(box(4, 0, 8, 6).reverse(), 0, 4, 'brick');
  const steps = stepsOut([whole, band, neighbour, above, wing]);
  expect(steps.get(whole)).toBeUndefined();
  expect(steps.get(band)).toBe(1);
  expect(steps.get(above)).toBeUndefined();
  expect(steps.get(wing)).toBe(1);
});

test('no two walls of the town flicker', () => {
  const { map, source } = CHAPTERS[0], solid = buildCity(map, source).prisms.filter((b) => !b.unseen && !b.open), steps = stepsOut(solid);
  expect(steps.size).toBeGreaterThan(5);
  expect(stepsOut(solid.map((b) => (steps.has(b) ? { ...b, outline: grown(b.outline, steps.get(b)! * PROUD) } : b))).size).toBe(0);
});
