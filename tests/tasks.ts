/** What the tests of the chapters with ordered steps have in common. */
import { expect } from 'vitest';
import { CHAPTERS, type Chapter } from '../src/chapters';
import { buildCity } from '../src/level/city';
import type { Spot } from '../src/level/shapes';
import { switchAt } from '../src/sim/tasks';
import { IDLE, World, type Controls } from '../src/sim/world';
import { lay } from './friend';

export const DT = 1 / 60;
type Place = { x: number; z: number };

export function setUp(id: Chapter['id']) {
  const { map, source, story } = CHAPTERS.find((c) => c.id === id)!, level = buildCity(map, source), plan = level.inside!.plan;
  const makeWorld = () => new World(level, () => 0.5);
  const run = (w: World, seconds: number, c: Partial<Controls> = {}) => {
    const seen: string[] = [];
    for (let t = 0; t < seconds; t += DT) { w.update(DT, { ...IDLE, yaw: w.yaw, pitch: w.pitch, ...c }); seen.push(...w.events.map((e) => e.type)); }
    return seen;
  };
  const put = (w: World, x: number, z: number) => { w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z); };
  const quiet = () => { const w = makeWorld(); w.monsters.length = w.anomalies.length = 0; return w; };
  const facing = (w: World, p: Place) => Math.atan2(-(p.x - w.x), -(p.z - w.z));

  /** Follows the compass to the end. Keeps the world of every step for the tests that want to start in the middle. */
  const play = (more: { fight?: boolean; before?: (w: World) => void } = {}) => {
    const w = makeWorld(), spoken = new Set<string>(), happened = new Set<string>(), goals: string[] = [], used: string[] = [];
    w.stashes.length = w.anomalies.length = 0;
    let t = 0, dose = 0;
    for (; t < 700 && w.status === 'playing'; t += DT) {
      if (!more.fight) w.monsters = w.monsters.filter((m) => m.mood === 'calm' || m.bond);
      dose = Math.max(dose, w.suit.rads);
      w.suit.health = 100;
      more.before?.(w);
      const near = w.distance(w.guide) < 0.5;
      w.update(DT, { ...IDLE, yaw: facing(w, w.guide), forward: near ? 0 : 1, use: w.usable === 'switch' || w.usable === 'out' });
      lay(w);
      for (const e of w.events) { happened.add(e.type); if (e.type === 'switch') used.push(e.id); }
      for (const b of story.beats) if (!spoken.has(b.id) && b.when(w)) spoken.add(b.id);
      const goal = story.objective(w).replace(/:? ?\d.*/, '');
      if (goals.at(-1) !== goal) goals.push(goal);
    }
    return { w, t, dose, spoken, happened, goals, used };
  };

  /** Everything in the level that somebody has to get to. */
  const misplaced = (extra: Spot[]) => {
    const w = makeWorld(), bad: string[] = [], { tasks } = source;
    w.terrain.barred.fill(false);
    // Whatever lies beyond a lift is measured from there.
    const from = [source.start.at, ...plan.links.map((l) => l.to)].map((at) => w.terrain.distancesTo(...at));
    const spots: Place[] = [...(source.camps ?? []), plan.out!, ...extra, ...tasks!.steps.flatMap((s) => [...(s.calls ?? []).flatMap((c) => c.at), ...(s.reach ? [s.reach.at] : [])])].map(([x, z]) => ({ x, z }));
    for (const p of [...w.stashes, ...w.notes, ...w.monsters, ...w.anomalies, ...spots]) {
      const name = `${(p as { kind?: string }).kind ?? (p as { title?: string }).title ?? ''} ${p.x}, ${p.z}`;
      if (!level.inside!.roomAt(p.x, p.z)) bad.push(`${name} is in no room`);
      if (w.terrain.isBlocked(p.x, p.z) || level.posts.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.2)) bad.push(`${name} is in a wall`);
      if (!from.some((dist) => w.terrain.nextStep(p.x, p.z, dist))) bad.push(`${name} is out of reach`);
    }
    return bad;
  };

  /** Runs about in every room, and must always find the way back. */
  const roam = () => {
    level.inside!.rooms.forEach((r, n) => {
      const w = quiet(), [x, z] = [(r.at[0] + r.at[2]) / 2, (r.at[1] + r.at[3]) / 2];
      if (w.terrain.isBlocked(x, z)) return;
      put(w, x, z);
      const back = w.terrain.distancesTo(x, z);
      for (let i = 0; i < 6; i++) {
        w.suit.health = w.suit.power = 100; w.suit.rads = 0;
        run(w, 1.4, { forward: 1, strafe: 0.4, sprint: true, yaw: i * 2.4 + n });
        expect(level.inside!.roomAt(w.x, w.z), `outside at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).not.toBeNull();
        expect(w.terrain.nextStep(w.x, w.z, back), `stuck at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).not.toBeNull();
      }
    });
  };
  /** Goes to a switch and uses it. */
  const use = (w: World, id: string) => {
    const s = source.tasks!.switches.find((o) => o.id === id)!;
    for (const [dx, dz] of [[0, -1.5], [0, 1.5], [1.5, 0], [-1.5, 0]]) {
      const [x, z] = [s.at[0] + dx, s.at[1] + dz];
      if (!level.inside!.roomAt(x, z) || w.terrain.isBlocked(x, z)) continue;
      put(w, x, z);
      if (switchAt(w)?.id === id) return run(w, DT, { use: true });
    }
    throw new Error(`${id} cannot be used`);
  };
  return { level, source, story, plan, makeWorld, run, put, quiet, facing, play, misplaced, roam, use };
}
