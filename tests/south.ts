/** What the tests of the way south and back have in common: somebody who follows the compass. */
import { CHAPTERS, type Chapter } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { IDLE, World } from '../src/sim/world';
import { lay } from './friend';

export function setUp(id: Chapter['id']) {
  const { map, source, story } = CHAPTERS.find((c) => c.id === id)!, level = buildCity(map, source);
  const makeWorld = () => new World(level, () => 0.5);
  /** `watch` may change the world after each step. */
  const play = (limit: number, watch: (w: World) => void = () => {}, dt = 1 / 30) => {
    const w = makeWorld(), spoken = new Set<string>(), goals: string[] = [], happened = new Set<string>(), track: [number, number][] = [];
    w.stashes.length = w.anomalies.length = 0;
    let t = 0, still = 0, metres = 0, px = w.x, pz = w.z;
    for (; t < limit && still < 60 && w.status === 'playing'; t += dt) {
      w.monsters = w.monsters.filter((m) => m.mood === 'calm' || m.bond);
      Object.assign(w.suit, { health: 100, power: 100, rads: 0 });
      const { usable, goal, guide } = w, d = w.distance(guide);
      // A lift is only taken if the way leads there, and what nobody has to use is left alone.
      const lift = source.lifts?.some((l) => w.distance({ x: l.at[0], z: l.at[1] }) < 1.6) && Math.abs((goal.y ?? w.level.ground.at(goal.x, goal.z)) - w.y) < 0.1 && w.distance(goal) < 1.6 && !w.ride;
      const use = usable === 'beacon' || usable === 'artefact' || usable === 'door' || usable === 'out' || (usable === 'device' && (lift || w.distance(goal) < 1.6)) || (usable === 'climb' && w.artefact.taken && w.distance(goal) < 1.4 && w.distance(w.exit) > 20);
      w.update(dt, { ...IDLE, yaw: Math.atan2(-(guide.x - w.x), -(guide.z - w.z)), forward: d < 0.5 ? 0 : 1, sprint: d > 3, use });
      lay(w);
      const step = Math.hypot(w.x - px, w.z - pz);
      metres += step; px = w.x; pz = w.z;
      still = step > 0.01 || w.ride ? 0 : still + dt;
      if (metres > track.length * 25) track.push([Math.round(w.x), Math.round(w.z)]);
      for (const e of w.events) happened.add(e.type);
      for (const b of story.beats) if (!spoken.has(b.id) && b.when(w)) spoken.add(b.id);
      for (const e of w.events) if (e.type === 'sight') spoken.add(e.id);
      const text = story.objective(w).replace(/: [\d,]+ m$/, '');
      if (goals.at(-1) !== text) goals.push(text);
      watch(w);
    }
    return { w, t, metres, spoken, goals, happened, track, silent: story.beats.map((b) => b.id).filter((b) => !spoken.has(b)) };
  };
  /** Everything that somebody has to get to, and cannot. */
  const misplaced = () => {
    const w = makeWorld(), bad: string[] = [], [x, z] = source.start.at;
    const from = source.lifts && source.start.y ? source.lifts[0].at : [x, z], dist = w.terrain.distancesTo(from[0], from[1]);
    for (const p of [...w.stashes.filter((s) => !s.car && !s.fixed), ...w.notes, ...w.monsters, ...w.anomalies, ...(source.tour ?? []).map(([a, b]) => ({ kind: 'stop', x: a, z: b, y: undefined }))]) {
      // What lies on a platform is reached with the lift.
      if (p.y !== undefined && p.y > level.ground.at(p.x, p.z) + 6) continue;
      const name = `${'kind' in p ? p.kind : 'note'} ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`;
      if (w.terrain.isBlocked(p.x, p.z, p.y) || level.posts.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r)) bad.push(`${name} is in a wall`);
      else if (!w.terrain.nextStep(p.x, p.z, dist, p.y)) bad.push(`${name} is out of reach`);
    }
    return bad;
  };
  return { source, story, level, makeWorld, play, misplaced };
}
