import { describe, expect, it } from 'vitest';
import { CLOUD, WINDOWS, alongCloud, cloudAt } from '../src/level/jupiter';
import { SURGE, blackout, did, stepOf, surging, switchAt } from '../src/sim/tasks';
import { RULES } from '../src/sim/world';
import { friendOf } from '../src/sim/friends';
import { ofHelp } from './friend';
import { DT, setUp } from './tasks';

const { level, source, story, makeWorld, run, put, quiet, play, misplaced, roam, use } = setUp('jupiter');
const walk = play();

describe('the Jupiter factory', () => {
  it('puts nothing inside a wall or out of reach', () => expect(misplaced(CLOUD)).toEqual([]));
  it('never lets the player out of the rooms', roam, 30_000);

  it('can be finished by following the compass, and every line is spoken', () => {
    const { w, t, dose, spoken, happened, goals } = walk;
    console.log('Jupiter: walk', Math.round(t), 's, highest dose', Math.round(dose));
    expect(w.status, `stuck at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}: ${goals.at(-1)}`).toBe('won');
    // The tapes are left alone, and so is the frightened Likho, by somebody in a hurry.
    expect(story.beats.map((b) => b.id).filter((id) => !spoken.has(id) && !ofHelp(id)).sort()).toEqual(['hiding', 'tape1', 'tape2', 'tape3']);
    for (const e of ['switch', 'task', 'gate', 'checkpoint', 'won']) expect(happened).toContain(e);
    expect(goals.length).toBe(6);
  });

  it('gives less radiation with every shutter that is closed', () => {
    const w = quiet(), doses: number[] = [];
    for (const o of [null, ...WINDOWS]) {
      if (o) use(w, o.id);
      put(w, -48, 78);
      doses.push(source.tasks!.dose!(w));
    }
    for (let i = 1; i < doses.length; i++) expect(doses[i]).toBeLessThan(doses[i - 1]);
    expect(doses.at(-1)).toBe(0);
  });

  it('gives light, a bang and a few dark seconds when a lever of the corridor is pulled too early', () => {
    const w = quiet(), { lit } = source.tasks!, heard: boolean[] = [], goal = story.objective(w);
    const wait = (seconds: number, lamp = false) => { for (let t = 0; t < seconds; t += DT) { run(w, DT, { lamp: lamp && t === 0 }); for (const e of w.events) if (e.type === 'surge') heard.push(e.bang); } };
    use(w, 'breaker1');
    expect(did(w, 'breaker1')).toBe(false);
    expect([surging(w), lit!(w), w.lamp]).toEqual([true, true, true]);
    wait(SURGE.bang + 0.2);
    expect(heard).toEqual([true]);
    expect([blackout(w), lit!(w), w.lamp]).toEqual([true, false, false]);
    // The button of the lamp does not help.
    wait(1, true);
    expect(w.lamp).toBe(false);
    wait(SURGE.back);
    expect([blackout(w), w.lamp, story.objective(w)]).toEqual([false, true, goal]);
    // Only the radiation that comes in through the windows has done any harm.
    expect(w.suit.health).toBeGreaterThan(99);
    // Each of them only does it once, and both still work when they are needed.
    expect(switchAt(w)).toBeNull();
    use(w, 'breaker2');
    wait(SURGE.back + 1);
    expect(heard).toEqual([true, true]);
    for (const id of ['shutter1', 'shutter2', 'shutter3', 'current', 'breaker1', 'breaker2']) { use(w, id); run(w, DT * 2); }
    expect(did(w, 'wing')).toBe(true);
  });

  it('keeps the wing locked until both switches are turned', () => {
    const w = quiet(), reach = () => w.terrain.nextStep(-8, 59, w.terrain.distancesTo(...source.start.at));
    for (const id of ['shutter1', 'shutter2', 'shutter3', 'current', 'breaker1']) { use(w, id); run(w, DT * 2); }
    expect(reach()).toBeNull();
    use(w, 'breaker2');
    run(w, DT * 2);
    expect(reach()).not.toBeNull();
  });

  it('has a Likho that does no harm until it is shot', () => {
    const w = makeWorld(), m = w.monsters.find((o) => o.mood === 'calm')!;
    w.monsters = [m];
    w.anomalies.length = 0;
    put(w, m.x + 3, m.z);
    run(w, 4);
    expect(m.mood).toBe('calm');
    // Only the radiation at the open window does something.
    expect(w.suit.health).toBeCloseTo(w.suit.maxHealth, 0);
  });

  it('takes the player down in the lift, and not up again', () => {
    const w = quiet();
    for (const id of ['shutter1', 'shutter2', 'shutter3', 'current', 'breaker1', 'breaker2']) { use(w, id); run(w, DT * 2); }
    use(w, 'lift');
    expect(w.ride).not.toBeNull();
    let before = w.y, jump = 0;
    for (let t = 0; t < 12 && w.ride; t += DT) { run(w, DT); if (w.x < 100) jump = Math.max(jump, Math.abs(w.y - before)); before = w.y; }
    expect(w.ride).toBeNull();
    expect(jump).toBeLessThan(0.1);
    expect(level.inside!.roomAt(w.x, w.z)!.storey).toBe(1);
    expect(w.y).toBeCloseTo(-6, 1);
    expect(stepOf(w)!.id).toBe('lab');
    // The doors below are open now.
    expect(w.terrain.nextStep(154, 82, w.terrain.distancesTo(w.x, w.z))).not.toBeNull();
  });

  it('lets a walking player stay ahead of the cloud, but nobody who waits', () => {
    const w = quiet();
    for (const id of ['shutter1', 'shutter2', 'shutter3', 'current', 'breaker1', 'breaker2', 'lift']) { use(w, id); run(w, DT * 2); }
    run(w, 9);
    put(w, 125, 74);
    run(w, 0.1);
    expect(did(w, 'lab')).toBe(true);
    // The cloud waits for as long as the meeting with Pavel.
    Object.assign(friendOf(w)!, { state: 'dead', timer: 0 });
    const save = w.saved;
    expect(save).not.toBeNull();
    run(w, 60);
    expect(cloudAt(w)).toBeGreaterThan(alongCloud(w.x, w.z));
    expect(w.suit.rads).toBeGreaterThan(40);
    expect(walk.dose).toBeLessThan(60);
    expect(RULES.walk).toBeGreaterThan(2.4);
  });

  it('goes on from a checkpoint with everything as it was', () => {
    const w = quiet();
    for (const id of ['shutter1', 'shutter2', 'shutter3', 'current']) { use(w, id); run(w, DT * 2); }
    run(w, 1);
    const again = makeWorld();
    again.load(w.saved!);
    expect(again.tasks!.step).toBe(w.tasks!.step);
    expect(did(again, 'current')).toBe(true);
    expect(source.tasks!.lit!(again) || again.time - again.tasks!.done.current < 1).toBe(true);
  });
});
