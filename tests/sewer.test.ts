import { describe, expect, it } from 'vitest';
import { CHAPTERS, after, remembered } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { SEWER, SEWER_PLAN as PLAN } from '../src/level/sewer';
import { CLIMB_CUES, DOWN, RIM, UP, climbDown, climbUp, lidAt, manhole } from '../src/sim/climb';
import { IDLE, RULES, World, type Controls } from '../src/sim/world';

const DT = 1 / 60;
const { map, source, story } = CHAPTERS.find((c) => c.id === 'sewer')!;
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

describe('the sewers', () => {
  it('put nothing inside a wall or out of reach', () => {
    const w = makeWorld(), bad: string[] = [];
    w.terrain.doorShut = false;
    const dist = w.terrain.distancesTo(...source.start.at);
    const spots = [...SEWER.camps!, ...PLAN.deeper, PLAN.out!, ...SEWER.ambush, ...SEWER.beastAmbush!.anchutka!].map(at);
    for (const p of [...w.beacons, ...w.pickups, ...w.notes, ...w.monsters, ...w.anomalies, w.artefact, ...spots]) {
      const name = `${(p as { kind?: string }).kind ?? ''} ${p.x}, ${p.z}`;
      if (!level.inside!.roomAt(p.x, p.z)) bad.push(`${name} is in no room`);
      if (w.terrain.isBlocked(p.x, p.z) || level.posts.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.2)) bad.push(`${name} is in a wall`);
      if (!w.terrain.nextStep(p.x, p.z, dist)) bad.push(`${name} is out of reach`);
    }
    expect(bad).toEqual([]);
  });

  it('do not let the player past the gate before the sluice has turned', () => {
    const w = makeWorld();
    expect(w.terrain.nextStep(110, 120, w.terrain.distancesTo(...source.start.at))).toBeNull();
    put(w, w.artefact.x, w.artefact.z);
    run(w, DT, { use: true });
    expect(w.artefact.taken).toBe(false);
  });

  it('never let the player out of the rooms', () => {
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
  }, 30_000);

  it('are deep and slow until the water has run off', () => {
    const w = quiet();
    put(w, 52, 88);
    expect(w.depth).toBeGreaterThan(RULES.deep);
    const from = w.x;
    run(w, 1, { forward: 1, yaw: -Math.PI / 2 });
    const slow = w.x - from;
    w.door.open = 1;
    expect(w.depth).toBeLessThan(RULES.deep);
    put(w, 52, 88);
    run(w, 1, { forward: 1, yaw: -Math.PI / 2 });
    expect(slow).toBeLessThan((w.x - 52) * 0.9);
  });

  it('can be finished by following the compass, and every line is spoken', () => {
    const w = makeWorld(), spoken = new Set<string>(), happened = new Set<string>(), goals = new Set<string>();
    w.pickups.length = w.anomalies.length = 0;
    let t = 0;
    for (; t < 900 && w.status === 'playing'; t += DT) {
      w.monsters.length = 0;
      w.suit.health = w.suit.power = 100;
      w.suit.rads = 0;
      w.update(DT, { ...IDLE, yaw: facing(w, w.guide), forward: 1, use: ['artefact', 'beacon', 'out'].includes(w.usable!) });
      for (const e of w.events) happened.add(e.type);
      for (const b of story.beats) if (b.when(w)) spoken.add(b.id);
      goals.add(story.objective(w).replace(/\d of/, ''));
    }
    expect(w.status, `stuck at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`).toBe('won');
    expect(w.suit.dead).toBe(false);
    // With nothing alive down there, nothing brushes past either.
    expect([...spoken, 'touch'].sort()).toEqual(story.beats.map((b) => b.id).sort());
    for (const e of ['button', 'beacon', 'checkpoint', 'won']) expect(happened).toContain(e);
    expect(goals.size).toBe(9);
    // As long as the real way: 1.4 km, about four minutes on foot.
    expect(PLAN.out![0] + PLAN.out![1]).toBeGreaterThan(1300);
    console.log('walk', Math.round(t), 's, dose', Math.round(w.suit.rads));
  }, 30_000);

  it('say something when the blind one takes the player for a wall', () => {
    const w = quiet(), beat = story.beats.find((b) => b.id === 'touch')!;
    put(w, 41, 86);
    expect(beat.when(w)).toBe(false);
    w.spawn(43, 88, 'vodyanoy');
    expect(beat.when(w)).toBe(true);
  });

  it('go on from a checkpoint behind the gate with the gate open', () => {
    const w = quiet();
    for (const b of w.beacons) { put(w, b.x, b.z); run(w, DT, { use: true }); }
    put(w, w.artefact.x, w.artefact.z);
    run(w, DT, { use: true });
    run(w, 3);
    put(w, 116, 147);
    w.monsters.length = 0;
    run(w, 0.5);
    expect(w.reached).toBe(92);
    const again = makeWorld();
    again.load(w.saved!);
    expect([again.artefact.taken, again.door.open, again.reached, again.tuned]).toEqual([true, 1, 92, 2]);
    expect(Math.hypot(again.x - w.x, again.z - w.z)).toBeLessThan(3);
    expect(again.depth).toBeLessThan(RULES.deep);
  });
});

describe('the ladder', () => {
  const yaniv = CHAPTERS.find((c) => c.id === 'yaniv')!, land = buildCity(yaniv.map, yaniv.source), up = new World(land, () => 0.5), down = makeWorld();
  const start = (w: World) => ({ at: w.level.start.at, yaw: w.level.start.yaw, y: w.terrain.floorAt(...w.level.start.at) });
  const [hx, hz] = manhole(up.level.start), rim = up.terrain.floorAt(hx, hz);

  it('hands over at the eyes of the player, without a jump on the way', () => {
    for (const [w, end, pose] of [[down, DOWN.end, (t: number) => climbDown(t, start(down), 0)], [up, UP.end, (t: number) => climbUp(t, start(up), rim)]] as const) {
      const last = pose(end), s = start(w);
      expect([last.x, last.z]).toEqual([expect.closeTo(s.at[0], 2), expect.closeTo(s.at[1], 2)]);
      expect(last.y).toBeCloseTo(s.y + RULES.eye, 2);
      expect(Math.abs(Math.sin(last.yaw - s.yaw))).toBeLessThan(0.01);
      expect(last.pitch).toBeCloseTo(0, 2);
      let before = pose(0);
      for (let t = DT; t < end; t += DT) {
        const p = pose(t);
        expect(Math.hypot(p.x - before.x, p.y - before.y, p.z - before.z), `a jump at ${t.toFixed(2)}`).toBeLessThan(0.16);
        expect(Math.abs(p.yaw - before.yaw) + Math.abs(p.pitch - before.pitch), `a turn at ${t.toFixed(2)}`).toBeLessThan(0.12);
        before = p;
      }
    }
  });

  it('comes out through the ring, and only once the lid is off', () => {
    for (let t = 0; t < UP.end; t += DT) {
      const p = climbUp(t, start(up), rim), away = Math.hypot(p.x - hx, p.z - hz);
      if (p.y > rim + RIM - 0.25) expect(lidAt(t)).toBeGreaterThan(0.95);
      if (p.y < rim + RIM + 0.3) expect(away).toBeLessThan(p.y > rim + RIM ? 3.5 : 0.75);
    }
    expect([lidAt(0), lidAt(UP.end)]).toEqual([0, 1]);
    expect(up.terrain.isBlocked(...up.level.start.at)).toBe(false);
    for (const cues of Object.values(CLIMB_CUES)) expect(cues.some((c) => c.cue === 'suit')).toBe(true);
  });
});

describe('the chapters', () => {
  it('still knows what a browser remembered before the sewers were built', () => {
    const id = (a: string | null, b: string | null) => CHAPTERS[remembered(a, b)].id;
    expect([id(null, null), id(null, '0'), id(null, '1'), id(null, '2'), id(null, '3'), id(null, '9')]).toEqual(['city', 'city', 'road', 'plant', 'inside', 'city']);
    expect([id('sewer', '3'), id('nonsense', '1')]).toEqual(['sewer', 'city']);
  });

  it('are numbered in the order they are played', () => {
    expect(CHAPTERS.map((c) => c.title)).toEqual(['Chapter I: The Dead City', 'Chapter II: Jupiter Factory', 'Chapter III: Under the City', 'Chapter IV: Yaniv Station', 'Chapter V: The Red Forest', 'Chapter VI: Ten Kilometres of Pipe', 'Chapter VI: The Duga Radar', 'Chapter VII: Reactor Five', 'Chapter VII: The Walk to Block Four', 'Chapter VIII: Block Four', 'Chapter IX: The Foot', 'Chapter X: The Last Defence', 'Chapter XI: Closing the Sarcophagus', 'Chapter X: The End of the World']);
    expect(new Set(CHAPTERS.map((c) => c.id)).size).toBe(CHAPTERS.length);
  });

  it('go on after the Foot with what the player chose, and end there', () => {
    const at = (id: string) => CHAPTERS.findIndex((c) => c.id === id);
    expect(after(at('plant'), null)).toBe(at('inside'));
    expect(after(at('inside'), 'give')).toBe(at('defence'));
    expect(after(at('inside'), 'keep')).toBe(at('end'));
    expect(after(at('defence'), null)).toBe(at('dome'));
    expect([after(at('dome'), null), after(at('end'), null)]).toEqual([-1, -1]);
  });

  it('carry the weapons on, and never take any away', () => {
    const w = makeWorld(), city = new World(level, () => 0.5);
    city.arms.samovar = { owned: true, magazine: 1, reserve: 3 };
    city.arms.gvozd.reserve = 0;
    const before = w.arms.gvozd.reserve;
    w.outfit(city.arms);
    expect(w.arms.samovar).toEqual({ owned: true, magazine: 1, reserve: 3 });
    expect(w.arms.gvozd.reserve).toBe(before);
    expect(w.arms.groza.owned).toBe(true);
  });
});
