import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { LONG, walk } from '../src/level/roadIn';
import { IDLE, RULES, World } from '../src/sim/world';
import { voiceKey } from '../src/voiceKey';
import index from '../src/voices.json';

const INDEX = index as unknown as Record<string, { clips: Record<string, [number, number, number, number]> }>;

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
    for (const id of ['square', 'car', 'charged', 'past-car', 'cell', 'plan']) expect(beat(id).calm, id).toBeTruthy();
  });
  it('are over before somebody who walks gets to the card at the sign', () => {
    const w = new World(level), card = source.notes.find((n) => n.title.includes('at the sign'))!, far = Math.hypot(w.x - card.at[0], w.z - card.at[1]);
    // The suit and Vera finish while it still charges in the crater. Then come these two, and a second after each.
    const talk = ['square', 'charged'].flatMap((id) => beat(id).lines).reduce((sum, l) => sum + INDEX.city.clips[voiceKey(l.who, l.text)][3] + 1, 0);
    expect(far / RULES.walk).toBeGreaterThan(talk);
  });
  it('name the car only to somebody who has passed the sign', () => {
    const card = source.notes.find((n) => n.title.includes('at the sign'))!, at = (x: number, z: number) => (w: World) => { w.x = x; w.z = z; };
    expect(due(0, at(...source.start.at))).not.toContain('car');
    expect(due(0, at(...card.at))).not.toContain('car');
    // There is still time to hear it before whoever walks gets to the car.
    const s = Array.from({ length: AT }, (_, i) => i).find((i) => due(i).includes('car'))!;
    expect(AT - s).toBeGreaterThan(45);
  });
  it('send nobody to a car on the right that is behind them', () => {
    expect(due(AT - 30)).toContain('car');
    expect(due(AT - 30)).not.toContain('past-car');
    expect(due(AT + 20)).not.toContain('car');
    expect(due(AT + 80)).toContain('past-car');
  });
  it('explain the blue boxes at the second one, and only to somebody who has left the first closed', () => {
    const boxes = new World(level).stashes.filter((b) => b.kind === 'toolbox' && b.only === 'power').map((b) => Array.from({ length: LONG }, (_, s) => s).find((s) => Math.hypot(walk(s)[0] - b.x, walk(s)[1] - b.z) < 3)!).filter(Boolean).sort((a, b) => a - b);
    const open = (n: number) => (w: World) => { w.stashes.filter((b) => b.kind === 'toolbox').find((b) => Math.hypot(b.x - walk(boxes[n])[0], b.z - walk(boxes[n])[1]) < 4)!.loot = []; };
    expect(due(boxes[0] - 5)).not.toContain('cell');
    expect(due(boxes[1] - 20)).toContain('cell');
    expect(due(boxes[1] - 20, open(0))).not.toContain('cell');
    expect(due(boxes[1] - 20, open(1))).not.toContain('cell');
  });
  it('tell the plan between the second blue box and the bridge', () => {
    expect(due(AT + 80)).not.toContain('plan');
    expect(due(290)).not.toContain('plan');
    expect(due(320)).toContain('plan');
    expect(story.beats.indexOf(beat('plan'))).toBeGreaterThan(story.beats.indexOf(beat('cell')));
    // Whoever runs from the box to the bridge still hears it to the end.
    const talk = beat('plan').lines.reduce((sum, l) => sum + INDEX.city.clips[voiceKey(l.who, l.text)][3] + 1, 0);
    expect((source.slip!.from - 320) / RULES.sprint).toBeGreaterThan(talk);
  });
});

describe('the answer to Vera after the fall', () => {
  const asks = beat('start').lines[1].asks!;
  const asked = () => { const w = new World(level); w.voiced = true; w.question = { answers: asks, opens: RULES.answer[0], left: RULES.answer[1] }; return w; };
  const run = (w: World, seconds: number, c = {}) => { const seen: string[] = []; for (let t = 0; t < seconds; t += 1 / 30) { w.update(1 / 30, { ...IDLE, yaw: w.yaw, ...c }); seen.push(...w.events.map((e) => e.type)); } return seen; };

  it('can be chosen while she speaks, once she has asked', () => {
    const w = asked();
    expect(run(w, 1, { pick: 1 })).not.toContain('answer');
    run(w, 2);
    expect(w.answers).toEqual(asks);
    expect(run(w, 0.05, { pick: 4 })).toContain('answer');
    expect(w.question).toBeNull();
  });
  it('is silence for whoever does not choose', () => {
    const w = asked();
    run(w, 12);
    expect(w.answers).toHaveLength(4);
    w.voiced = false;
    expect(run(w, RULES.answer[1] + 0.2)).not.toContain('answer');
    expect(w.question).toBeNull();
  });
});
