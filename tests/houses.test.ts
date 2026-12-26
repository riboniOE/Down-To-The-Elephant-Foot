import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { roomOn, within } from '../src/level/houses';
import { inside } from '../src/level/shapes';
import { RULES, World } from '../src/sim/world';

const [city] = CHAPTERS, level = buildCity(city.map, city.source), world = new World(level), houses = level.houses!;

describe('the buildings of Pripyat', () => {
  it('has sixteen that can be walked into', () => {
    expect(houses.map((h) => h.plan.name)).toEqual(['Hospital', 'Café Pripyat', 'Prometheus', 'Music school', 'Hotel Polissya', 'Palace of Culture', 'Azure pool', 'School No. 3', 'Supermarket', 'Jupiter factory', 'Block of flats', 'Kindergarten', 'Post office', 'Rainbow shop', 'Services house', 'Dormitory No. 16']);
  });

  it.each(houses.map((h) => [h.plan.name, h] as const))('%s: every room can be reached from the start and left again', (_, h) => {
    const { start } = level, { terrain } = world;
    terrain.gateShut = false;
    const way = terrain.distancesTo(start.at[0], start.at[1], [], 60000);
    h.plan.floors.forEach((f, n) => f.rooms.forEach((r) => {
      if (r.hole) return;
      // Somewhere in the room there is a place to stand from which the start can be reached.
      let free = 0;
      for (let u = r.at[0] + 1; u < r.at[2]; u++) for (let v = r.at[1] + 1; v < r.at[3]; v++) {
        if (roomOn(h, n, u, v) !== r) continue;
        const [x, z] = h.place(u, v), y = h.floors[n].y;
        if (world.terrain.nextStep(x, z, way, y)) free++;
      }
      expect(free, `${h.plan.name}, floor ${n}, room at ${r.at}`).toBeGreaterThan(0);
    }));
  });

  // The search for a way above only looks at the ground, and does not see a lintel that is too low.
  it.each(houses.map((h) => [h.plan.name, h] as const))('%s: the armour fits through every door', (_, h) => h.plan.floors.forEach((f, n) => {
    for (const { kind, at: [u, v] } of f.openings) {
      // Doors to the outside upstairs may have nothing behind them.
      if (kind !== 'door' || (n && [[u - 1, v], [u + 1, v], [u, v - 1], [u, v + 1]].some(([a, b]) => !roomOn(h, n, a, b)))) continue;
      const along = f.rooms.some((r) => (r.at[0] === u || r.at[2] === u) && v > r.at[1] && v < r.at[3]);
      for (const side of [-1, 1]) {
        // A little to the left or right will do, because some doors open beside a stairwell.
        const left = [-0.4, 0, 0.4].map((off) => {
          const spot = (d: number) => (along ? h.place(u + d * side, v + off) : h.place(u + off, v + d * side)), [x0, z0] = spot(-0.9), [x1, z1] = spot(0.9);
          const { x, z } = world.terrain.move(x0, z0, x1 - x0, z1 - z0, RULES.radius, h.floors[n].y);
          return Math.hypot(x - x1, z - z1);
        });
        expect(Math.min(...left), `floor ${n}, door at ${u}, ${v}`).toBeLessThan(0.7);
      }
    }
  }));

  it('keeps everything inside on the floor of its own storey', () => {
    for (const e of level.entities) {
      const h = houses.find((o) => within(o, ...o.local(e.x, e.z)));
      if (!h || e.y === undefined) continue;
      expect(Math.abs(world.terrain.floorAt(e.x, e.z, e.y) - e.y), `${e.kind} in ${h.plan.name}`).toBeLessThan(0.3);
    }
  });

  it('has something to search in every room of the flats', () => {
    const h = houses.find((o) => o.plan.name === 'Block of flats')!, found = world.stashes.map((s) => h.local(s.x, s.z)).filter(([u, v]) => within(h, u, v)).map(([u, v]) => roomOn(h, 0, u, v));
    for (const r of h.plan.floors[0].rooms.filter((o) => o.holds?.length)) expect(found, `room at ${r.at}`).toContain(r);
  });

  it('puts a listening post in six buildings and one at the stadium', () => {
    expect(level.beacons.map((b) => houses.find((h) => within(h, ...h.local(b.x, b.z)))?.plan.name ?? b.name))
      .toEqual(['Hospital', 'Prometheus', 'Hotel Polissya', 'Palace of Culture', 'Azure pool', 'School No. 3', 'Stadium']);
  });

  it('leaves no ground lying in a cellar', () => {
    for (const h of houses) for (const f of h.plan.floors) for (const r of f.rooms) {
      const [x, z] = h.place((r.at[0] + r.at[2]) / 2, (r.at[1] + r.at[3]) / 2);
      if (within(h, ...h.local(x, z))) expect(level.ground.under(x, z)).toBe(true);
    }
  });
});

describe('the mat before Flat 38', () => {
  const [boots] = city.source.devices!, h = houses.find((o) => o.plan.name === 'Block of flats')!, mat = h.plan.floors[0].furniture!.find((f) => f.kind === 'doormat')!;
  const use = { forward: 0, strafe: 0, yaw: 0, pitch: 0, use: true };
  it('lies on the landing, right before the door with the number', () => {
    const [x, z] = h.place(...mat.at), number = h.plan.floors[0].furniture!.find((f) => f.text === '38')!;
    expect(Math.hypot(x - boots.at[0], z - boots.at[1])).toBeLessThan(0.01);
    expect(Math.hypot(mat.at[0] - number.at[0], mat.at[1] - number.at[1])).toBeLessThan(1);
    expect(world.terrain.isBlocked(x, z, h.floors[0].y)).toBe(false);
  });

  it('leads to a wallpaper that no other room has', () => {
    const rooms = houses.flatMap((o) => o.plan.floors.flatMap((f) => f.rooms.map((r) => ({ r, own: o === h && r.at[0] >= 37 }))));
    expect(rooms.filter(({ r }) => r.wall === 'storks').length).toBe(4);
    expect(rooms.every(({ r, own }) => own || r.wall !== 'storks')).toBe(true);
  });

  it('cleans the boots once, and takes some of the dose with the dust', () => {
    const w = new World(level), [x, z] = boots.at;
    Object.assign(w, { x, z, y: h.floors[0].y, monsters: [] });
    w.suit.rads = 40;
    expect(w.usable).toBe('device');
    w.update(1 / 60, use as never);
    expect(w.events).toContainEqual({ type: 'device', id: 'boots' });
    expect(w.suit.rads).toBeLessThan(31);
    expect(w.usable).toBe(null);
  });

  it('is rewarded with a tin on the kitchen table, which only clean boots find', () => {
    const w = new World(level), tins = () => w.stashes.filter((s) => s.kind === 'tin');
    Object.assign(w, { x: boots.at[0], z: boots.at[1], y: h.floors[0].y, monsters: [] });
    expect(tins()).toEqual([]);
    w.update(1 / 60, use as never);
    w.update(1 / 60, use as never);
    const [tin, ...more] = tins(), table = h.plan.floors[0].furniture!.find((f) => f.kind === 'kitchentable' && roomOn(h, 0, ...f.at)?.wall === 'tiles' && f.at[0] > 37)!, [u, v] = h.local(tin.x, tin.z);
    expect(more).toEqual([]);
    expect(Math.hypot(u - table.at[0], v - table.at[1])).toBeLessThan(0.2);
    // From the door of the kitchen, walking up to it.
    const [x, z] = h.place(39.4, 10.4), kits = w.suit.kits;
    Object.assign(w, { x, z, y: h.floors[0].y });
    const c = { ...use, yaw: Math.atan2(x - tin.x, z - tin.z) } as never;
    w.update(1 / 60, c);
    expect(w.open).toBe(tin);
    w.update(1 / 60, c);
    expect([w.suit.shield, w.suit.kits]).toEqual([100, kits + 1]);
    expect(w.open).toBe(null);
  });
});

describe('cars and lorries', () => {
  it('cannot be walked through from end to end', () => {
    const [x, z] = level.source.cars[0], { turn } = level.entities.find((e) => e.kind === 'car' && e.x === x && e.z === z)!;
    // The nose of the car is 2.5 metres from its middle.
    for (const along of [-2.4, 0, 2.4]) {
      const px = x + Math.sin(turn) * along, pz = z + Math.cos(turn) * along, y = world.terrain.floorAt(px, pz) + 1;
      expect(level.prisms.some((p) => p.unseen && inside(p.outline, px, pz) && p.y1 > y)).toBe(true);
    }
  });
  it('stand in the open and not in a wall', () => {
    for (const c of CHAPTERS.filter((c) => c.source.cars.length)) {
      const { prisms, source } = buildCity(c.map, c.source);
      for (const [x, z] of source.cars) {
        const [body] = prisms.filter((p) => p.hop && p.unseen && inside(p.outline, x, z));
        const others = prisms.filter((p) => !(p.hop && p.unseen) && (p.outline.some((o) => inside(body.outline, ...o)) || body.outline.some((o) => inside(p.outline, ...o))));
        expect(others.map((p) => p.side), `${c.id}: ${x}, ${z}`).toEqual([]);
      }
    }
  });
});
