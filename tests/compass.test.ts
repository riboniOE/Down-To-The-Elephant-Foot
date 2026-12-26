import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { Compass, Posts } from '../src/sim/compass';
import { IDLE, World } from '../src/sim/world';
import { CITY_STORY } from '../src/story';

const DT = 1 / 60, { map, source } = CHAPTERS.find((c) => c.id === 'city')!, city = buildCity(map, source);
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function makeWorld(x: number, z: number): World {
  const w = new World(city, () => 0.5);
  w.stashes.length = w.anomalies.length = w.monsters.length = 0;
  [w.x, w.z] = [x, z];
  w.y = w.terrain.floorAt(x, z);
  return w;
}

describe('compass', () => {
  // On these spots the farthest place in sight changes with every step to the side.
  it.each([[985, 1514], [820, 1245], [732, 1149], [689, 1084]])('keeps its dot steady while the player steps about at %i, %i', (x, z) => {
    const w = makeWorld(x, z), compass = new Compass();
    let last = compass.update(w, DT), worst = 0, turned = 0, raw = 0, rawLast = last;
    for (let t = 0; t < 6; t += DT) {
      w.update(DT, { ...IDLE, strafe: Math.sin(t * 6) > 0 ? 1 : -1 });
      const now = compass.update(w, DT), { guide } = w, plain = Math.atan2(guide.x - w.x, -(guide.z - w.z));
      worst = Math.max(worst, turn(now, last)); turned += turn(now, last); raw += turn(plain, rawLast);
      last = now; rawLast = plain;
    }
    expect(worst).toBeLessThan(0.05);
    expect(turned).toBeLessThan(raw / 2);
  });

  it('turns to a new goal within two seconds', () => {
    const w = makeWorld(300, 300), compass = new Compass();
    compass.update(w, DT);
    Object.defineProperty(w, 'goal', { value: { x: 300, z: 200 } });
    for (let t = 0; t < 2; t += DT) { w.time += DT; compass.update(w, DT); }
    const { guide } = w;
    expect(turn(compass.update(w, DT), Math.atan2(guide.x - w.x, -(guide.z - w.z)))).toBeLessThan(0.2);
  });

  it('does not jump from end to end when the way lies behind the player', () => {
    const w = makeWorld(300, 300), compass = new Compass(), behind = Math.PI - compass.update(w, DT);
    const side = Math.sign(compass.offset(behind - 0.5));
    for (const off of [-0.1, 0.1, -0.1, 0.2]) expect(Math.sign(compass.offset(behind + off))).toBe(side);
    expect(Math.sign(compass.offset(behind + 0.5))).toBe(-side);
  });
});

describe('the numbers of the listening posts', () => {
  const SCALE = 180, bearing = (w: World, i: number) => Math.atan2(w.beacons[i].x - w.x, -(w.beacons[i].z - w.z));
  /** Every line about the posts that is said after they are switched on in this order. */
  const told = (order: number[]) => {
    const w = makeWorld(300, 300), said: string[] = [];
    for (const i of order) {
      const b = w.beacons[i];
      Object.assign(w, { x: b.x, z: b.z, y: b.y });
      b.on = true;
      for (const { id, when } of CITY_STORY.beats) if (/^(post|after)-/.test(id) && !said.includes(id) && when(w)) said.push(id);
    }
    return said;
  };

  it('show each post that is off, once, in its own direction', () => {
    const w = makeWorld(300, 300), posts = new Posts();
    w.beacons[2].on = true;
    for (let i = 0; i < 7; i++) if (i !== 2) {
      const marks = posts.update(w, -bearing(w, i), SCALE, DT), mine = marks.find((m) => m.n === i + 1)!;
      expect(marks.map((m) => m.n)).toEqual([1, 2, 4, 5, 6, 7]);
      expect(mine.side).toBe(0);
      expect(Math.abs(mine.x)).toBeLessThan(20);
    }
  });

  it('never cover each other, and none jumps while the player walks and turns', () => {
    const w = makeWorld(-300, 100), posts = new Posts();
    let last = posts.update(w, 0, SCALE, DT), worst = 0;
    for (let t = 0; t < 12; t += DT) {
      w.x += 5.5 * DT; w.z += Math.sin(t * 3) * 3 * DT;
      const now = posts.update(w, Math.sin(t / 2) * 0.8, SCALE, DT);
      for (const m of now) { const old = last.find((o) => o.n === m.n)!; if (!m.side && !old.side) worst = Math.max(worst, Math.abs(m.x - old.x)); }
      last = now;
    }
    expect(worst).toBeLessThan(6);
    // Towards the pool and the school, which lie side by side.
    for (let t = 0; t < 1.5; t += DT) last = posts.update(w, -bearing(w, 4), SCALE, DT);
    const row = last.filter((m) => !m.side).sort((a, b) => a.x - b.x);
    expect(row.length).toBeGreaterThan(1);
    for (let i = 1; i < row.length; i++) expect(row[i].x - row[i - 1].x).toBeGreaterThan(14);
  });

  it('make room for the dot once all posts are on', () => {
    const w = makeWorld(300, 300);
    for (const b of w.beacons) b.on = true;
    expect(w.choices).toEqual([]);
  });

  it('go with hints that fit the order in which the player takes them', () => {
    const usual = told([0, 1, 2, 3, 4, 5, 6]);
    expect(usual).toEqual(['post-hospital', 'after-hospital', 'post-cinema', 'after-cinema', 'post-hotel', 'after-hotel', 'post-palace', 'after-palace', 'post-pool', 'after-pool', 'post-school', 'after-school', 'post-last']);
    const other = told([6, 2, 0, 1, 3, 5, 4]);
    expect(other.filter((id) => id.startsWith('after'))).toEqual(['after-hospital', 'after-palace']);
    expect(other.at(-1)).toBe('post-last');
    expect(other.filter((id) => id === 'post-last')).toHaveLength(1);
  });
});
