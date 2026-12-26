import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { walk } from '../src/level/roadIn';
import { World } from '../src/sim/world';

const { map, source, story } = CHAPTERS[0], level = buildCity(map, source);
const beat = (id: string) => story.beats.find((b) => b.id === id)!;
/** Which of the lines of the road would come at this place. */
function due(s: number, set: (w: World) => void = () => {}): string[] {
  const w = new World(level);
  [w.x, w.z] = walk(s);
  w.flat = false;
  set(w);
  return story.beats.filter((b) => b.calm && b.when(w)).map((b) => b.id);
}
const car = new World(level).stashes.find((s) => s.only === 'gvozd')!;
/** Metres along the road to the first car. */
const AT = Array.from({ length: 300 }, (_, s) => s).reduce((a, b) => (Math.hypot(walk(b)[0] - car.x, walk(b)[1] - car.z) < Math.hypot(walk(a)[0] - car.x, walk(a)[1] - car.z) ? b : a));

describe('the words on the first metres of the road', () => {
  it('wait for each other', () => {
    for (const id of ['car', 'walks-on', 'charged', 'pistol', 'past-car', 'cell', 'square', 'plan']) expect(beat(id).calm, id).toBe(true);
  });
  it('send nobody to a car on the right that is behind them', () => {
    expect(due(AT - 30)).toContain('car');
    expect(due(AT - 30)).not.toContain('past-car');
    expect(due(AT + 20)).not.toContain('car');
    expect(due(AT + 80)).toContain('past-car');
  });
  it('keep the plan until the car is searched or left behind', () => {
    expect(due(AT + 20)).not.toContain('plan');
    expect(due(AT + 20, (w) => { w.stashes.find((s) => s.only === 'gvozd')!.loot = []; })).toContain('plan');
    expect(due(AT + 80)).toContain('plan');
    expect(story.beats.indexOf(beat('plan'))).toBeGreaterThan(story.beats.indexOf(beat('past-car')));
  });
});
