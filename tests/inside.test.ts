import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { INSIDE, PLAN } from '../src/level/inside';
import { IDLE, RULES, World, type Controls } from '../src/sim/world';
import { ofFriend } from './friend';

const DT = 1 / 60;
const { map, source, story } = CHAPTERS.find((c) => c.id === 'inside')!;
const level = buildCity(map, source);
const makeWorld = () => new World(level, () => 0.5);
type Place = { x: number; z: number };
const at = ([x, z]: [number, number]): Place => ({ x, z });
const facing = (w: World, p: Place) => Math.atan2(-(p.x - w.x), -(p.z - w.z));
const run = (w: World, seconds: number, c: Partial<Controls> = {}) => {
  const seen: string[] = [];
  for (let t = 0; t < seconds; t += DT) {
    w.update(DT, { ...IDLE, yaw: w.yaw, pitch: w.pitch, ...c });
    seen.push(...w.events.map((e) => e.type));
  }
  return seen;
};
const put = (w: World, x: number, z: number) => { w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z); };
const quiet = () => { const w = makeWorld(); w.monsters.length = w.anomalies.length = 0; return w; };
/** Presses the button and walks through the open door, without the walk. */
const broken = () => { const w = quiet(); put(w, w.artefact.x, w.artefact.z); run(w, DT, { use: true }); w.monsters.length = 0; return w; };

describe('the inside of the plant', () => {
  it('puts nothing inside a wall or out of reach', () => {
    const w = makeWorld(), bad: string[] = [];
    w.terrain.doorShut = false;
    // Each floor is reached from where the ladder or the hole ends.
    const ways = [at(source.start.at), ...PLAN.links.map((l) => at(l.to))].map((p) => w.terrain.distancesTo(p.x, p.z));
    const spots = [...INSIDE.hagAmbush!, ...INSIDE.way!, ...PLAN.links.map((l) => l.to), PLAN.finale!.give, PLAN.deeper[1]].map(at);
    for (const p of [...w.stashes, ...w.notes, ...w.ghosts, ...w.monsters, ...w.anomalies, w.artefact, ...spots]) {
      const name = `${(p as { kind?: string }).kind ?? ''} ${p.x}, ${p.z}`;
      if (!level.inside!.roomAt(p.x, p.z)) bad.push(`${name} is in no room`);
      if (w.terrain.isBlocked(p.x, p.z) || level.posts.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.2)) bad.push(`${name} is in a wall`);
      if (!ways.some((d) => w.terrain.nextStep(p.x, p.z, d))) bad.push(`${name} is out of reach`);
    }
    expect(bad).toEqual([]);
  });

  it('keeps every floor of the plan at its real height', () => {
    const g = level.ground;
    expect([g.at(...source.start.at), g.at(...INSIDE.artefact), g.at(...PLAN.links[0].to), g.at(...PLAN.links[1].to)]).toEqual([0, 10, 35.5, 9]);
    expect(g.at(...PLAN.finale!.give)).toBeCloseTo(6.4);
  });

  it('never lets the player out of the rooms', () => {
    for (const p of [source.start.at, [40, 62], [-10, 55], [-86, 20], [10, -7], [32, 13], [100, 25], [80, 22], [63, 4], [86, 9]] as [number, number][]) {
      const w = quiet();
      put(w, ...p);
      for (let i = 0; i < 7; i++) {
        w.suit.health = w.suit.power = 100; w.suit.rads = 0;
        run(w, 1.6, { forward: 1, strafe: 0.4, sprint: true, yaw: i * 2.1 });
        expect(level.inside!.roomAt(w.x, w.z), `outside at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).not.toBeNull();
      }
    }
  });
});

describe('the minute that breaks', () => {
  it('holds the night until the button is pressed, and then lets night and day take turns', () => {
    const w = quiet();
    run(w, 60);
    expect(w.dark).toBe(true);
    expect(w.saved).toBeNull();
    const b = broken(), seen = run(b, 40);
    expect(seen).toContain('day');
    expect(seen).toContain('siren');
    expect(b.suit.dead).toBe(false);
  });

  it('burns in the hall of the reactor, but not behind its lid', () => {
    const w = broken(), north = quiet();
    put(w, -80, 14);
    run(w, 0.3);
    expect(w.burning).toBe(true);
    const before = w.suit.rads;
    run(w, 1);
    expect(w.suit.rads - before).toBeGreaterThan(3);
    put(w, -80, -11);
    run(w, 0.3);
    expect(w.dark && w.shaded).toBe(true);
    expect(north.status).toBe('playing');
  });

  it('remarks on somebody who came out of the light alive', () => {
    const w = broken(), beat = story.beats.find((b) => b.id === 'light')!;
    put(w, -80, 14);
    run(w, 4);
    w.reached = 5;
    expect(beat.when(w)).toBe(false);
    put(w, -80, -11);
    run(w, 0.5);
    expect(beat.when(w)).toBe(true);
  });

  it('has a shadow close to every place on the way round the shaft', () => {
    const w = broken(), n = INSIDE.night!, top = level.ground.at(...n.at) + n.y;
    const safe = (x: number, z: number) => level.inside!.roomAt(x, z)?.y === 35.5 && !w.terrain.isBlocked(x, z) && !w.terrain.canSee(x, 36.7, z, n.at[0], top, n.at[1]);
    const [gx, gz] = PLAN.deeper[1], dist = w.terrain.distancesTo(gx, gz);
    put(w, ...PLAN.links[0].to);
    for (let i = 0; i < 200 && w.distance({ x: gx, z: gz }) > 2; i++) {
      const next = w.terrain.nextStep(w.x, w.z, dist)!;
      put(w, next.x, next.z);
      let near = 99;
      for (let r = 0; r < 20 && near > r; r += 1) for (let a = 0; a < 6.28; a += r ? 1 / r : 7) if (safe(w.x + Math.cos(a) * r, w.z + Math.sin(a) * r)) near = r;
      expect(near, `no shadow near ${w.x.toFixed(0)}, ${w.z.toFixed(0)}`).toBeLessThan(12);
    }
    expect(w.distance({ x: gx, z: gz })).toBeLessThan(2.1);
  });
});

describe('the vodyanoy', () => {
  const pool = () => { const w = quiet(); put(w, 90, 25); return { w, m: w.spawn(98, 25, 'vodyanoy') }; };
  it('does not notice someone who walks', () => {
    const { w, m } = pool();
    run(w, 0.8, { forward: 1, yaw: -Math.PI / 2 });
    expect(m.state).toBe('idle');
  });
  it('comes for someone who sprints or shoots', () => {
    const { w, m } = pool();
    const seen = run(w, 3, { forward: 1, sprint: true, yaw: Math.PI / 2 });
    expect(seen).toContain('gurgle');
    expect(m.x).toBeLessThan(92);
    const b = pool();
    run(b.w, DT, { fire: true, yaw: Math.PI / 2 });
    expect(run(b.w, 4)).toContain('strike');
  });
  it('goes to a thrown bolt instead', () => {
    const { w, m } = pool();
    put(w, 102, 25);
    run(w, DT, { bolt: true, yaw: Math.PI / 2, pitch: 0.1 });
    const seen = run(w, 5);
    expect(seen).toContain('gurgle');
    expect(seen).not.toContain('strike');
    expect(m.x).toBeLessThan(96);
  });
  it('goes back to sleep when nothing is there', () => {
    const { w, m } = pool();
    run(w, DT, { fire: true, yaw: Math.PI / 2 });
    put(w, -10, 50);
    run(w, 12);
    expect(m.state).toBe('idle');
  });
});

describe('the night shift', () => {
  const beside = () => { const w = quiet(), g = w.ghosts[0]; put(w, g.x + 2, g.z + 1); return w; };
  it('speaks once by itself, and again whenever it is asked', () => {
    const w = beside();
    expect(run(w, 20).filter((e) => e === 'talk')).toHaveLength(1);
    expect(w.usable).toBe('talk');
    expect(run(w, DT, { use: true })).toContain('talk');
    run(w, 3);
    expect(run(w, DT, { use: true })).toContain('talk');
  });
  it('does not interrupt somebody who is telling something', () => {
    const w = beside();
    w.listening = true;
    expect(run(w, 20)).not.toContain('talk');
    expect(run(w, DT, { use: true })).toContain('talk');
  });
  it('knows the suit before the button is pressed, and hears the truth after it', () => {
    const w = quiet(), beat = (id: string) => story.beats.find((b) => b.id === id)!, [x, z] = INSIDE.artefact;
    put(w, x + 9, z);
    expect(beat('button').when(w)).toBe(false);
    put(w, x + 4.5, z);
    run(w, DT);
    expect(beat('button').when(w)).toBe(true);
    expect(beat('pressed').when(w)).toBe(false);
    put(w, x + 2, z);
    run(w, DT);
    run(w, DT, { use: true });
    expect(beat('button').when(w)).toBe(false);
    expect(beat('pressed').when(w)).toBe(true);
    // What only makes sense before the button is said by one of the two moments before it.
    const before = [...beat('control').lines, ...beat('button').lines].map((l) => l.text);
    for (const text of beat('pressed').drops!) expect(before).toContain(text);
  });
  it('remembers whom it has met after a checkpoint', () => {
    const w = beside();
    run(w, 1);
    const [x, z] = INSIDE.way![0];
    put(w, x, z + 3);
    run(w, 1);
    put(w, 50, 63);
    run(w, 1);
    const again = makeWorld();
    again.load(w.saved!);
    expect(again.ghosts[0].met).toBe(true);
  });
  it('shows lights to someone who does not find the way', () => {
    const w = quiet();
    expect(run(w, 14)).not.toContain('lost');
    expect(run(w, 3)).toContain('lost');
    expect(w.way().length).toBeGreaterThan(3);
  });
});

describe('every room', () => {
  it('can be left by walking where the compass points, with the use button alone', () => {
    // As a thumb on a phone would play it: forward, look, and one button.
    const w = makeWorld();
    w.monsters.length = w.anomalies.length = 0;
    const been = new Set<string>();
    let t = 0;
    for (; t < 600 && w.reached < 8; t += DT) {
      w.monsters.length = 0;
      w.suit.rads = 0;
      const { guide } = w, pit = PLAN.links.find((l) => l.kind === 'drop' && w.distance(at(l.at)) < l.r + 2.2 && w.distance(w.goal) < 2.6), to = pit ? at(pit.at) : guide;
      w.update(DT, { ...IDLE, yaw: facing(w, to), forward: 1, use: w.usable === 'artefact' || w.usable === 'climb' });
      const r = level.inside!.roomAt(w.x, w.z);
      if (r) been.add(r.at.join());
    }
    expect(w.reached, `stuck at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).toBe(8);
    expect(been.size).toBeGreaterThan(28);
  }, 30_000);
  it('has a way on from wherever the player wanders', () => {
    const bad: string[] = [], ways = [...INSIDE.way!, INSIDE.artefact, ...PLAN.deeper, PLAN.finale!.give].map(([x, z]) => makeWorld().terrain.distancesTo(x, z));
    level.inside!.rooms.forEach((r, n) => {
      const [x, z] = [(r.at[0] + r.at[2]) / 2, (r.at[1] + r.at[3]) / 2], w = broken();
      run(w, 3);
      if (w.terrain.isBlocked(x, z) || level.inside!.isPit(x, z)) return;
      put(w, x, z);
      for (let i = 0; i < 12 && !w.ride; i++) {
        w.suit.health = w.suit.power = 100; w.suit.rads = 0;
        run(w, 1.5, { forward: 1, yaw: (i * 2.4 + n) % 6.28 });
        if (!w.ride && !ways.some((d) => w.terrain.nextStep(w.x, w.z, d))) bad.push(`${w.x.toFixed(1)}, ${w.z.toFixed(1)}`);
      }
    });
    expect(bad).toEqual([]);
  }, 30_000);
});

describe('the fifth chapter', () => {
  const play = (ending: 'give' | 'keep') => {
    const w = makeWorld();
    w.monsters.length = w.stashes.length = w.anomalies.length = 0;
    const spoken = new Set<string>(), happened = new Set<string>();
    const tick = (c: Partial<Controls>) => {
      w.monsters.length = 0;
      w.update(DT, { ...IDLE, yaw: w.yaw, ...c });
      for (const e of w.events) happened.add(e.type);
      for (const b of story.beats) if (b.when(w)) spoken.add(b.id);
    };
    const walkTo = (goal: Place, near: number) => {
      const dist = w.terrain.distancesTo(goal.x, goal.z);
      for (let i = 0; i < 60 * 120 && w.status === 'playing' && !w.ride && w.distance(goal) > near; i++) tick({ yaw: facing(w, w.distance(goal) < 2.5 ? goal : w.terrain.nextStep(w.x, w.z, dist) ?? goal), forward: 1 });
      if (!w.ride) expect(w.distance(goal), `stuck at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).toBeLessThan(near + 0.1);
      expect(w.suit.rads).toBeLessThan(95);
      w.suit.rads = 0;
    };
    const ride = () => { expect(w.ride).not.toBeNull(); for (let i = 0; i < 600 && w.ride; i++) tick({}); expect(w.ride).toBeNull(); };
    for (const stop of INSIDE.way!) walkTo(at(stop), 1);
    walkTo(w.artefact, 0.8);
    tick({ use: true });
    expect(w.door.opening).toBe(true);
    for (let i = 0; i < 150; i++) tick({});
    walkTo(at(PLAN.deeper[0]), 0.8);
    expect(w.usable).toBe('climb');
    tick({ use: true });
    ride();
    expect(w.y).toBe(35.5);
    walkTo(at(PLAN.deeper[1]), 0.6);
    walkTo(at(PLAN.links[1].at), 0.1);
    ride();
    expect(w.y).toBe(9);
    walkTo(at(PLAN.links[2].at), 0.1);
    ride();
    expect(w.y).toBe(6);
    walkTo(at(PLAN.finale!.give), 0.8);
    expect(w.usable).toBe('give');
    const again = makeWorld();
    again.load(w.saved!);
    expect(again.dark).toBe(false);
    expect(again.door.opening).toBe(true);
    tick(ending === 'give' ? { use: true } : { keep: true });
    expect(w.status).toBe('won');
    expect(w.ending).toBe(ending);
    expect(story.endings![ending].length).toBeGreaterThan(100);
    return { spoken, happened, time: w.time };
  };
  it('can be finished in both ways, and every line is spoken', () => {
    const { spoken, happened, time } = play('give');
    spoken.delete('light');
    expect([...spoken].sort()).toEqual(story.beats.map((b) => b.id).filter((id) => id !== 'light' && !ofFriend(id)).sort());
    for (const e of ['button', 'climb', 'fall', 'landed', 'checkpoint']) expect(happened).toContain(e);
    play('keep');
    console.log('walk', Math.round(time), 's');
  }, 30_000);

  it('gives the player room to walk past a listening vodyanoy', () => {
    expect(RULES.loud.walk).toBeLessThan(RULES.loud.bolt);
  });
});
