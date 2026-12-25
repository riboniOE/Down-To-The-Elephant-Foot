import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { within } from '../src/level/houses';
import { inside, rimTo } from '../src/level/shapes';
import { World } from '../src/sim/world';

const [city] = CHAPTERS, level = buildCity(city.map, city.source), houses = level.houses!, broken = level.prisms.filter((b) => b.breaks);

describe('the roofs of Pripyat', () => {
  it('have fallen in on many houses, but not on all', () => {
    expect(broken.length).toBeGreaterThan(30);
    expect(level.prisms.filter((b) => b.floors && !b.breaks).length).toBeGreaterThan(30);
  });

  it('keep every hole, and the room below it, between the walls of its house', () => {
    for (const b of broken) for (const o of b.breaks!) {
      for (const p of [...o.ring, ...o.room]) expect(inside(b.outline, ...p) && rimTo(b.outline, ...p) > 0.4).toBe(true);
      for (const p of o.ring) expect(inside(o.room, ...p)).toBe(true);
      const below = level.prisms.filter((p) => p.opened?.includes(o.room));
      expect(b.y1 - o.depth).toBeGreaterThan(Math.min(b.y0, ...below.map((p) => p.y0)));
      // No other roof runs through the room.
      for (const p of level.prisms) if (!p.unseen && !below.includes(p) && p !== b && p.y1 < b.y1 && p.y1 > b.y1 - o.depth) expect(inside(p.outline, ...o.at)).toBe(false);
      for (const q of b.breaks!) if (q !== o) for (const p of q.ring) expect(inside(o.ring, ...p)).toBe(false);
    }
  });

  it('carry young birches that stand on something', () => {
    const { sprouts = [] } = level;
    expect(sprouts.length).toBeGreaterThan(150);
    // Every one of them has to be drawn on a phone too.
    expect(sprouts.length).toBeLessThan(700);
    for (const s of sprouts) {
      const roof = level.prisms.some((b) => inside(b.outline, s.x, s.z) && (Math.abs(b.y1 - s.y!) < 0.01 || b.breaks?.some((o) => inside(o.room, s.x, s.z) && Math.abs(b.y1 - o.depth - s.y!) < 0.01)));
      const climbed = houses.some((h) => within(h, ...h.local(s.x, s.z)) && h.floors.some((f) => Math.abs(f.y - s.y!) < 0.01));
      expect(roof || climbed, `${s.kind} at ${s.x}, ${s.y}, ${s.z}`).toBe(true);
    }
  });

  it('have no hole where somebody can stand', () => {
    const { terrain } = new World(level);
    for (const h of houses) for (const s of h.slabs) if (s.hole) {
      const [u, v] = s.hole[0], [x, z] = h.place(u, v);
      // From the floor below, the roof is out of reach. From above, nobody comes.
      expect(terrain.floorAt(x, z, 99)).toBeLessThan(s.y0 - 2);
    }
    for (const h of houses) for (const f of h.plan.floors) for (const r of f.rooms) if (r.sky) {
      const [x, z] = h.place((r.at[0] + r.at[2]) / 2, (r.at[1] + r.at[3]) / 2);
      expect(broken.some((b) => b.breaks!.some((o) => inside(o.room, x, z)))).toBe(false);
    }
    expect(houses.flatMap((h) => h.slabs.filter((s) => s.hole)).length).toBe(houses.reduce((n, h) => n + (h.plan.breaks?.length ?? 0), 0));
  });

  it('are whole in every other chapter', () => {
    for (const c of CHAPTERS.slice(1)) { const l = buildCity(c.map, c.source); expect(l.sprouts ?? []).toEqual([]); expect(l.prisms.some((b) => b.breaks)).toBe(false); }
  });
});
