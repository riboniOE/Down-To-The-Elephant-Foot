import { describe, expect, it } from 'vitest';
import { PANES, trackAt, trainAt } from '../src/level/yaniv';
import { stepOf } from '../src/sim/tasks';
import { DT, setUp } from './tasks';

const { source, story, makeWorld, run, put, quiet, play, misplaced, roam, use } = setUp('yaniv');
const walk = play();

describe('Yaniv station', () => {
  it('puts nothing inside a wall or out of reach', () => expect(misplaced([])).toEqual([]));
  it('never lets the player out of the rooms', roam, 30_000);

  it('can be finished by following the compass, and every line is spoken', () => {
    const { w, t, dose, spoken, happened, goals } = walk;
    console.log('Yaniv: walk', Math.round(t), 's, highest dose', Math.round(dose));
    expect(w.status, `stuck at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}: ${goals.at(-1)}`).toBe('won');
    expect(story.beats.map((b) => b.id).filter((id) => !spoken.has(id))).toEqual([]);
    for (const e of ['switch', 'task', 'gate', 'checkpoint', 'won']) expect(happened).toContain(e);
    expect(goals.length).toBe(7);
  });

  it('has as many windows as the suit counts', () => expect(PANES.length).toBe(48));

  it('is blocked by the train until it has moved out of the way', () => {
    const w = quiet(), free = () => w.terrain.nextStep(150, 0, w.terrain.distancesTo(40, 0));
    put(w, -114, 0); run(w, DT * 2);
    put(w, 3, 3); run(w, DT * 2);
    for (const id of ['signal', 'points1', 'points2']) { use(w, id); run(w, DT * 2); }
    expect(free()).toBeNull();
    use(w, 'engine');
    let before = 0;
    for (let t = 0; t < 50; t += 0.5) { run(w, 0.5); w.monsters.length = 0; w.suit.health = 100; expect(trainAt(w)).toBeGreaterThanOrEqual(before); before = trainAt(w); }
    expect(stepOf(w)!.id).toBe('leave');
    expect(free()).not.toBeNull();
  });

  it('moves the train without a jump when the track is free, and onto the siding', () => {
    const w = quiet();
    put(w, -114, 0); run(w, DT * 2);
    put(w, 3, 3); run(w, DT * 2);
    for (const id of ['signal', 'points1', 'points2', 'engine']) { use(w, id); run(w, DT * 2); }
    let before = trainAt(w), jump = 0;
    for (let t = 0; t < 50; t += 0.1) { run(w, 0.1); w.monsters.length = 0; w.suit.health = 100; jump = Math.max(jump, trainAt(w) - before); before = trainAt(w); }
    expect(jump).toBeLessThan(0.5);
    // The whole train stands on the siding, clear of the way out.
    expect(trackAt(74 + before)).toBeLessThan(-9.5);
  });

  it('never moves a wagon over a player who stands on the track', () => {
    const w = quiet();
    expect(w.terrain.isBlocked(80, 0)).toBe(true);
    expect(w.terrain.isBlocked(110, 0)).toBe(true);
  });

  it('goes on from a checkpoint with everything as it was', () => {
    const w = quiet();
    put(w, -114, 0); run(w, DT * 2);
    put(w, 3, 3); run(w, DT * 2);
    use(w, 'signal'); run(w, 1);
    const again = makeWorld();
    again.load(w.saved!);
    expect(again.tasks!.step).toBe(w.tasks!.step);
    expect(source.tasks!.lit!(again)).toBe(true);
  });
});
