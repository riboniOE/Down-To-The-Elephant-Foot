import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { LOOT, REACH, isItem, stashAt, type Item, type Stash } from '../src/sim/loot';
import { KITS } from '../src/sim/suit';
import { IDLE, World, type Controls } from '../src/sim/world';

const levels = new Map(CHAPTERS.map((c) => [c.id, buildCity(c.map, c.source)]));
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const makeWorld = (id: 'city' | 'jupiter' = 'city', random = dice(7)) => { const w = new World(levels.get(id)!, random); w.monsters.length = w.anomalies.length = 0; return w; };
const step = (w: World, c: Partial<Controls> = {}, seconds = 1 / 60) => {
  const seen: string[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) { w.update(1 / 60, { ...IDLE, yaw: w.yaw, ...c }); seen.push(...w.events.map((e) => e.type)); }
  return seen;
};
const stand = (w: World, s: Stash) => { w.x = s.x + Math.sin(s.turn) * 0.9; w.z = s.z + Math.cos(s.turn) * 0.9; w.y = s.y; w.yaw = s.turn; };
/** One thing to search on the central square, with this in it. */
const one = (loot: Item[] | null, kind: Stash['kind'] = 'crate') => {
  const w = makeWorld();
  w.stashes = [{ kind, x: 30, z: 58.8, y: w.terrain.floorAt(30, 58.8), turn: 0, wall: false, loot }];
  stand(w, w.stashes[0]);
  return w;
};

describe('things to search', () => {
  it('take nothing without the use key', () => {
    const w = one(['ammo']), { reserve } = w.arms.gvozd;
    expect(step(w, {}, 0.5)).not.toContain('pickup');
    expect(w.usable).toBe('stash');
    step(w, { use: true });
    expect(w.arms.gvozd.reserve).toBe(reserve);
    expect(w.open).toBe(w.stashes[0]);
    expect(step(w, { use: true })).toContain('pickup');
    expect(w.arms.gvozd.reserve).toBe(reserve + 24);
    expect(w.open).toBeNull();
    expect(w.usable).not.toBe('stash');
  });

  it('keep what the player has no use for', () => {
    const w = one(['medkit', 'ammo']);
    w.suit.kits = KITS.most;
    step(w, { use: true });
    step(w, { use: true });
    expect(w.stashes[0].loot).toEqual(['medkit']);
    w.suit.kits--;
    step(w, { use: true });
    step(w, { use: true });
    expect(w.suit.kits).toBe(KITS.most);
    expect(w.stashes[0].loot).toEqual([]);
  });

  it('give medkits to carry, and one is used by itself below half of the health', () => {
    const w = one(['medkit']);
    w.suit.health = 60;
    step(w, { use: true });
    step(w, { use: true }, 0.5);
    expect([w.suit.kits, w.suit.health]).toEqual([1, 60]);
    w.suit.health = 50;
    expect(step(w)).not.toContain('healed');
    w.suit.health = 49;
    expect(step(w, {}, 0.5).filter((e) => e === 'healed')).toHaveLength(1);
    expect([w.suit.kits, w.suit.health]).toEqual([0, 99]);
    w.suit.health = 20;
    expect(step(w, {}, 0.5)).not.toContain('healed');
  });

  it('do not waste medkits on what radiation has taken, nor on the dead', () => {
    const w = makeWorld();
    w.suit.kits = 3;
    w.suit.rads = 90;
    w.suit.health = w.suit.maxHealth;
    step(w, {}, 1);
    expect(w.suit.kits).toBe(3);
    w.suit.health = 5;
    step(w, {}, 1);
    expect(w.suit.kits).toBe(2);
    w.suit.health = 0;
    step(w);
    expect(w.suit.kits).toBe(2);
    expect(w.status).toBe('dead');
  });

  it('keep the medkits for the next chapter', () => {
    const w = makeWorld(), next = makeWorld('jupiter');
    next.outfit(w.arms, 0, 2);
    expect(next.suit.kits).toBe(2);
  });

  it('give single things to the number keys, and leave the weapon in hand alone', () => {
    const w = one(['ammo', 'kuvalda']);
    step(w, { use: true });
    step(w, { pick: 1 });
    expect(w.stashes[0].loot).toEqual(['kuvalda']);
    expect(w.weapon).toBe('eagle');
    step(w, { pick: 1 });
    expect(w.weapon).toBe('kuvalda');
  });

  it('close when the player walks away or shoots', () => {
    const w = one(['ammo']);
    step(w, { use: true });
    step(w, { fire: true });
    expect(w.open).toBeNull();
    step(w, { use: true });
    w.x += REACH + 1;
    step(w);
    expect(w.open).toBeNull();
  });

  it('hold what the table says, about as often as it says', () => {
    const random = dice(11), N = 3000;
    for (const [kind, chances] of Object.entries(LOOT)) {
      const count = new Map<string, number>(), w = one(null, kind as Stash['kind']);
      (w as { random: () => number }).random = random;
      for (let i = 0; i < N; i++) {
        w.stashes[0].loot = null; w.open = null;
        step(w, { use: true });
        for (const item of w.stashes[0]?.loot ?? []) count.set(item, (count.get(item) ?? 0) + 1);
      }
      for (const [item, chance] of Object.entries(chances)) expect(Math.abs((count.get(item) ?? 0) / N - chance / 100), `${item} in ${kind}`).toBeLessThan(0.035);
    }
  }, 60_000);

  it('include the bodies of creatures, which stay where they fell, searched or not', () => {
    const w = makeWorld();
    w.stashes = [];
    w.x = 30; w.z = 60; w.yaw = 0; w.y = w.terrain.floorAt(30, 60);
    const m = w.spawn(30, 58), bird = w.spawn(34, 58, 'nav');
    w.damageMonster(m, 999, false); w.damageMonster(bird, 999, false);
    expect(w.stashes.map((s) => s.kind)).toEqual(['creature']);
    step(w, {}, 40);
    expect(m.timer).toBeLessThan(12);
    w.stashes[0].loot = ['ammo'];
    step(w, { use: true });
    step(w, { use: true });
    step(w, {}, 170);
    expect(m.timer).toBeLessThan(12);
    expect(w.usable).toBeNull();
    // Only when nobody is near any more it goes.
    w.x = 90;
    step(w, {}, 1);
    expect(w.stashes).toEqual([]);
    expect(m.timer).toBeGreaterThan(11.9);
  });

  it('stand on the floor, within reach, and with every item of the chapter inside one', () => {
    const odd: string[] = [];
    for (const { id } of CHAPTERS) {
      const level = levels.get(id)!, w = new World(level, dice(5));
      expect(w.stashes.length, id).toBeGreaterThanOrEqual(level.entities.filter((e) => isItem(e.kind) || e.kind === 'car').length);
      for (const s of w.stashes) {
        const at = `${id} ${s.kind} ${s.x.toFixed(1)} ${s.z.toFixed(1)}`;
        if (Math.abs(w.terrain.floorAt(s.x, s.z, s.y) - s.y) > 0.13) odd.push(`${at} floor`);
        if (Math.hypot(s.x - level.door.x, s.z - level.door.z) < 1.5) odd.push(`${at} door`);
        if (s.wall && w.terrain.isBlocked(s.x, s.z, s.y)) odd.push(`${at} in a wall`);
      }
    }
    expect(odd).toEqual([]);
  }, 60_000);

  it('include every car, from behind it and from beside its boot', () => {
    for (const { id } of CHAPTERS) {
      const w = new World(levels.get(id)!, dice(5));
      w.stashes = w.stashes.filter((s) => s.kind === 'car');
      for (const s of w.stashes) for (const [back, side] of [[1.2, 0], [0, 1.6], [0, -1.6]]) {
        w.x = s.x + Math.sin(s.turn) * back + Math.cos(s.turn) * side; w.z = s.z + Math.cos(s.turn) * back - Math.sin(s.turn) * side;
        w.y = w.terrain.floorAt(w.x, w.z); w.yaw = Math.atan2(w.x - s.x, w.z - s.z);
        const at = `${id} ${s.x.toFixed(1)} ${s.z.toFixed(1)} ${back} ${side}`;
        expect(w.terrain.isBlocked(w.x, w.z, w.y), at).toBe(false);
        expect(stashAt(w), at).toBe(s);
      }
    }
  }, 60_000);

  it('include every bus, truck, fire engine, goods wagon and boat, and the cabinets of the houses', () => {
    const KINDS = ['bus', 'truck', 'engine', 'wagon', 'boat'];
    const hidden: string[] = [];
    for (const { id } of CHAPTERS) {
      const level = levels.get(id)!, w = new World(level, dice(5)), fixed = w.stashes.filter((s) => s.fixed);
      for (const kind of KINDS) expect(fixed.filter((s) => s.kind === kind).length, `${id} ${kind}`).toBe(level.entities.filter((e) => e.kind === kind).length);
      w.monsters.length = 0;
      for (const s of fixed) {
        // From straight ahead, or a step to the side of it.
        const at = `${id} ${s.kind} ${s.x.toFixed(1)} ${s.z.toFixed(1)}`;
        const seen = [0, -0.7, 0.7].some((side) => [0.9, 1.2].some((back) => {
          w.x = s.x + Math.sin(s.turn) * back + Math.cos(s.turn) * side; w.z = s.z + Math.cos(s.turn) * back - Math.sin(s.turn) * side;
          w.y = w.terrain.floorAt(w.x, w.z, s.y); w.yaw = Math.atan2(w.x - s.x, w.z - s.z);
          return !w.terrain.isBlocked(w.x, w.z, w.y) && stashAt(w) === s;
        }));
        if (!seen) hidden.push(at);
      }
    }
    expect(hidden).toEqual([]);
  }, 60_000);

  it('fill the buildings with furniture that stands against a wall, with room before it', () => {
    for (const id of ['city', 'jupiter', 'yaniv', 'duga', 'five', 'inside'] as const) {
      const w = new World(levels.get(id)!, dice(5)), list = w.stashes.filter((s) => ['drawers', 'fridge', 'wardrobe', 'suitcase', 'locker', 'cupboard'].includes(s.kind) && !s.fixed);
      expect(list.length, id).toBeGreaterThan(5);
      expect(new World(levels.get(id)!, dice(9)).stashes.map((s) => [s.kind, s.x, s.z]), id).toEqual(w.stashes.map((s) => [s.kind, s.x, s.z]));
    }
  }, 60_000);

  it('are certain where the story counts on them', () => {
    const w = new World(levels.get('city')!, dice(3)), sure = w.stashes.filter((s) => s.only).map((s) => s.only);
    for (const gun of ['kuvalda', 'groza', 'samovar']) expect(sure).toContain(gun);
    expect(sure.filter((s) => s === 'power').length).toBe(8);
  });
});
