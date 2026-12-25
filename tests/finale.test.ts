// @ts-expect-error The game itself has no use for the types of Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCity, type LevelSource } from '../src/level/city';
import { CHARGES, DEFENCE } from '../src/level/defence';
import { DOME, LAST, SLOTS } from '../src/level/dome';
import { END } from '../src/level/end';
import { NO_MAP } from '../src/level/inside';
import { TEAM, type Defence } from '../src/sim/defence';
import type { DomeWork } from '../src/sim/domeWork';
import { IDLE, World, type Controls } from '../src/sim/world';
import { RUN, type LastRun } from '../src/sim/lastRun';
import { ofHelp } from './friend';
import { seeded } from '../src/random';
import type { Story } from '../src/story';
import { DEFENCE_STORY } from '../src/story/defence';
import { DOME_STORY } from '../src/story/dome';
import { END_STORY } from '../src/story/end';

const DT = 1 / 30;

/** Plays by the compass alone: walks where it points, uses what can be used, and presses every button. */
function play(w: World, story: Story, limit: number, more: (w: World) => Partial<Controls> = () => ({})) {
  const said: string[] = [], beats = new Set<string>(), cues = new Set<string>();
  let deaths = 0;
  for (let t = 0; t < limit && w.status !== 'won'; t += DT) {
    const { goal, guide } = w, d = w.distance(goal), use = w.usable === 'act' || (w.usable === 'climb' && Math.abs((goal as { y?: number }).y ?? 0) >= 0 && d < 2);
    w.update(DT, { ...IDLE, yaw: Math.atan2(-(guide.x - w.x), -(guide.z - w.z)), forward: d > 0.6 ? 1 : 0, sprint: true, use, ...more(w) });
    for (const e of w.events) { if (e.type === 'say') said.push(...e.lines.map((l) => l.text)); if (e.type === 'cue') cues.add(e.name); }
    for (const b of story.beats) if (!beats.has(b.id) && b.when(w)) { beats.add(b.id); said.push(...b.lines.map((l) => l.text)); }
    if (w.status === 'dead') {
      if (++deaths > 6) break;
      const saved = w.saved, late = w.lateBy;
      if (!saved) throw new Error(`died before the first checkpoint (${late}) at ${w.x},${w.z}`);
      const again = new World(w.level, w.random);
      again.load(saved);
      Object.assign(w, { status: 'playing', lateBy: null });
      w.load(saved);
    }
  }
  return { said, beats, cues, deaths };
}
const make = (source: LevelSource, seed = 5) => new World(buildCity(NO_MAP, source), seeded(seed));

describe.each([['defence', DEFENCE], ['dome', DOME], ['end', END]] as const)('the level of %s', (_, source) => {
  const w = make(source), { inside } = w.level;
  it('puts nothing into a wall or out of reach', () => {
    for (const n of w.level.entities) expect(inside!.roomAt(n.x, n.z), `${n.kind} at ${n.x},${n.z}`).toBeTruthy();
    for (const m of w.monsters) expect(w.terrain.isBlocked(m.x, m.z), `${m.kind} at ${m.x},${m.z}`).toBe(false);
    expect(w.terrain.isBlocked(w.x, w.z)).toBe(false);
  });
});

describe('the last defence', () => {
  it('can be won by following the compass, and says all of its lines', () => {
    const w = make(DEFENCE), act = w.act as Defence;
    const { beats, said, deaths } = play(w, DEFENCE_STORY, 600, () => {
      // Goes for the nearest man, and for the charge once there is nobody left to mind.
      const men = w.monsters.filter((m) => act.men.get(m.id)?.flees === false).sort((a, b) => w.distance(a) - w.distance(b)), at = act.set && act.holding > 1 && men[0];
      const near = at && w.distance(at) < 9 && w.terrain.clear(w.x, w.z, at.x, at.z, w.y);
      return { ...(near ? { yaw: Math.atan2(-(at.x - w.x), -(at.z - w.z)), forward: 1 } : {}), fire: Math.floor(w.time * 6) % 2 === 0 && !!near && w.distance(at) < 5.5, bolt: !!near, reload: !!near };
    });
    expect(w.status).toBe('won');
    expect(deaths).toBe(0);
    expect(DEFENCE_STORY.beats.filter((b) => !beats.has(b.id) && !ofHelp(b.id)).map((b) => b.id)).toEqual([]);
    expect(said.some((l) => l.startsWith('Three of three.'))).toBe(true);
  });
});
describe('how the last chapters behave', () => {
  it('lets the men come and go by rope, and never appear or vanish in the room', () => {
    const w = make(DEFENCE), act = w.act as Defence;
    act.begin(3);
    const [x, z] = CHARGES[0], room = w.level.inside!.roomAt(x, z)!;
    Object.assign(w, { x: x + 3, z: z + 1, y: w.terrain.floorAt(x, z, room.y + 1) });
    const last = new Map<number, number>();
    let came = 0, went = 0;
    for (let t = 0; t < 40; t += DT) {
      w.suit.health = 100;
      w.update(DT, IDLE);
      const men = w.monsters.filter((m) => m.kind === 'guard');
      for (const m of men) if (!last.has(m.id)) { came++; expect(m.y).toBeGreaterThan(room.top); }
      for (const [id, y] of last) if (!men.some((m) => m.id === id)) { went++; last.delete(id); expect(y).toBeGreaterThan(room.top); }
      for (const m of men) last.set(m.id, m.y);
      if (t > 15) for (const man of act.men.values()) Object.assign(man, { lamp: false, radio: false, flees: true });
    }
    expect([came, went]).toEqual([TEAM.waves[0], TEAM.waves[0]]);
  });
  it('brings no herd in before the eyes of whoever runs', () => {
    const w = make(END), known = new Set<number>(), seen: string[] = [];
    play(w, END_STORY, 500, () => {
      const yaw = Math.atan2(-(w.guide.x - w.x), -(w.guide.z - w.z));
      for (const m of w.monsters) {
        if (known.has(m.id)) continue;
        known.add(m.id);
        if (Math.cos(Math.atan2(-(m.x - w.x), -(m.z - w.z)) - yaw) > 0.7 && w.terrain.canSee(w.x, w.y + 1.6, w.z, m.x, m.y + 1.2, m.z)) seen.push(`${m.kind} at ${m.x | 0},${m.z | 0}`);
      }
      return {};
    });
    expect(known.size).toBeGreaterThan(15);
    expect(seen).toEqual([]);
  });
});
describe('the dome', () => {
  it('can be closed by following the compass', () => {
    const w = make(DOME), { beats, deaths } = play(w, DOME_STORY, 700);
    expect(w.status).toBe('won');
    expect(deaths).toBe(0);
    expect(DOME_STORY.beats.filter((b) => !beats.has(b.id) && !ofHelp(b.id)).map((b) => b.id)).toEqual([]);
  });
});
describe('the last question', () => {
  it('is answered with a single knock, and only then the last plate can be closed', () => {
    const w = make(DOME), act = w.act as DomeWork, seen: string[] = [], said: string[] = [], cues: string[] = [];
    act.begin(5);
    const [x, z] = SLOTS[LAST];
    Object.assign(w, { x, z: z + 3, y: 78 });
    const run = (seconds: number, use = false) => { for (let t = 0; t < seconds; t += DT) {
      w.update(DT, { ...IDLE, use });
      if (act.prompt && seen.at(-1) !== act.prompt) seen.push(act.prompt);
      for (const e of w.events) { if (e.type === 'say') said.push(...e.lines.map((l) => l.text)); if (e.type === 'cue') cues.push(e.name); }
    } };
    run(100);
    run(DT, true);
    run(5);
    expect(act.prompt).toBe('');
    run(60);
    expect(act.stage).toBe(5);
    expect(said.at(-1)).toContain('Knock once');
    run(DT, true);
    run(12);
    expect(seen.slice(0, 2)).toEqual(['Knock on the steel', 'Knock once']);
    expect(cues.filter((c) => c.startsWith('knock'))).toEqual(['knock', 'knockOnce']);
    expect(act.stage).toBe(6);
    expect(DOME_STORY.objective(w)).toBe('Close the last plate');
  });
});
describe('Sapper as one of the creatures', () => {
  it('hears nothing from the armour any more', () => {
    expect([make(DEFENCE), make(DOME), make(END)].map((w) => w.act!.changed)).toEqual([true, true, false]);
    for (const story of [DEFENCE_STORY, DOME_STORY]) expect(story.beats.flatMap((b) => b.lines).filter((l) => l.who === 'SUIT')).toEqual([]);
    for (const file of ['defence', 'domeWork']) expect(readFileSync(`src/sim/${file}.ts`, 'utf8')).not.toContain("'SUIT'");
  });
});
describe('the end of the world', () => {
  it('can be outrun by following the compass', () => {
    const w = make(END), { beats, deaths } = play(w, END_STORY, 500);
    expect(w.status).toBe('won');
    expect(deaths).toBe(0);
    expect(END_STORY.beats.filter((b) => !beats.has(b.id)).map((b) => b.id)).toEqual([]);
  });
  it.each([3, 5, 8, 13])('can also be outrun by whoever uses the Deadringer all the time (%i)', (seed) => {
    const w = make(END, seed), { deaths } = play(w, END_STORY, 500, () => ({ bolt: true }));
    expect(w.status).toBe('won');
    expect(deaths).toBe(0);
  });
  it('uses the stones with the mouse, Q and E', () => {
    const w = make(END), act = w.act as LastRun, on = (c: Partial<Controls>) => { act.begin(1); w.update(DT, IDLE); w.update(DT, { ...IDLE, ...c }); return Object.entries(act.on).filter(([, left]) => left > 0).map(([k]) => k); };
    expect([on({ fire: true }), on({ bolt: true }), on({ use: true })]).toEqual([['omni'], ['ringer'], ['minute']]);
    expect(act.powers.map((p) => p.letter)).toEqual([undefined, undefined, 'E']);
  });
  it('shows with the Deadringer where the ceiling breaks next, and lets it hit harder', () => {
    const w = make(END), act = w.act as LastRun, lands = (bolt: boolean) => {
      act.begin(1);
      const seen: { warn: number; heard: boolean }[] = [];
      for (let t = 0; t < 4; t += DT) { w.suit.health = 100; act.front = act.progress - 40; w.update(DT, { ...IDLE, bolt }); for (const f of act.falls) if (!seen.includes(f)) seen.push(f); }
      // One right above the player.
      act.falls = [{ id: 1, x: w.x, z: w.z, y: w.y, from: w.y + 4, time: -0.01, size: 0.5, warn: 1, heard: false }];
      w.suit.health = 100;
      w.update(DT, IDLE);
      return { seen, lost: 100 - w.suit.health };
    };
    const without = lands(false), given = lands(true);
    expect(without.seen.length).toBeGreaterThan(1);
    expect(without.seen.some((f) => f.heard)).toBe(false);
    expect(given.seen.length).toBeGreaterThan(1);
    expect(given.seen.every((f) => f.heard && f.warn > RUN.fall.warn)).toBe(true);
    expect(given.lost).toBeCloseTo(without.lost * RUN.heard.harder, 0);
    expect(given.lost).toBeLessThan(30);
  });
  it('catches whoever stands still, and begins again at the last checkpoint', () => {
    const w = make(END);
    for (let t = 0; t < 60 && w.status === 'playing'; t += DT) w.update(DT, IDLE);
    expect(w.status).toBe('dead');
    expect(w.lateBy).toBe('light');
  });
});
