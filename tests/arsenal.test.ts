import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity, extras, type Level } from '../src/level/city';
import { ANCHUTKA, BEASTS, VOLOT } from '../src/sim/beasts';
import { HEALTH, healthOf } from '../src/sim/health';
import { ARMS, WEAPONS, type WeaponId } from '../src/sim/weapons';
import { CITY_STORY } from '../src/story';
import { IDLE, RULES, World, type Controls, type Monster } from '../src/sim/world';

const DT = 1 / 60;
const levels: Level[] = CHAPTERS.map(({ map, source }) => buildCity(map, source));
const run = (w: World, seconds: number, c: Partial<Controls> = {}) => {
  const seen: string[] = [];
  for (let t = 0; t < seconds; t += DT) {
    w.update(DT, { ...IDLE, yaw: w.yaw, pitch: w.pitch, ...c });
    seen.push(...w.events.map((e) => e.type));
  }
  return seen;
};
/** An open stretch of the central square of Pripyat, with one of each weapon in the pouches. */
const arena = (weapon: WeaponId = 'gvozd') => {
  const w = new World(levels[0], () => 0.5);
  w.monsters.length = w.anomalies.length = w.stashes.length = 0;
  w.x = 30; w.z = 60; w.yaw = 0;
  for (const id of WEAPONS) w.arms[id] = { owned: true, magazine: ARMS[id].magazine, reserve: ARMS[id].found };
  w.weapon = weapon;
  run(w, 0.3);
  return w;
};
const ahead = (w: World, kind: Monster['kind'], far: number, side = 0) => {
  const m = w.spawn(w.x + side, w.z - far, kind);
  m.yaw = Math.PI;
  return m;
};
const look = (w: World, m: Monster, up: number) => {
  w.yaw = Math.atan2(-(m.x - w.x), -(m.z - w.z));
  w.pitch = Math.atan2(m.y + up - w.y - RULES.eye, w.distance(m));
};

describe('places', () => {
  it('puts every new creature and weapon where it can be reached', () => {
    levels.forEach((level, i) => {
      // The last chapters bring their own.
      if (level.source.act) return;
      // The two long ways underground are nearly empty.
      if (level.inside?.rooms.some((r) => r.long)) return;
      const w = new World(level, () => 0.5), { source } = level;
      w.terrain.doorShut = false;
      const hoist = source.lifts?.[0].at;
      const dist = hoist ? w.terrain.distancesTo(...hoist, [], 30000, level.ground.at(...hoist)) : w.terrain.distancesTo(...(source.inside ? source.start.at : [w.x, w.z] as [number, number]));
      const spots = [...extras(source), ...BEASTS.flatMap((k) => (source.beastAmbush?.[k] ?? []).map((at) => [k, at] as const))];
      expect(spots.length).toBeGreaterThan(5);
      for (const [kind, [x, z]] of spots) {
        const what = `chapter ${i + 1}: ${kind} at ${x}, ${z}`;
        expect(w.terrain.isBlocked(x, z), `${what} is in a wall`).toBe(false);
        if (source.inside) expect(level.inside!.roomAt(x, z), `${what} is in no room`).toBeTruthy();
        else expect(w.terrain.nextStep(x, z, dist), `${what} is out of reach`).not.toBeNull();
      }
    });
  });

  it('gives every weapon somewhere, and lets later chapters start with it', () => {
    const had = new Set<WeaponId>(['eagle']);
    for (const { source } of CHAPTERS) if (source.firstCar) had.add(source.firstCar);
    for (const { source } of CHAPTERS) {
      for (const id of source.carries ?? []) expect(had.has(id), `${id} in ${source.name}`).toBe(true);
      for (const id of WEAPONS) if (id !== 'eagle' && id !== 'gvozd' && (source.finds?.some((f) => f.gives?.[0] === id) || source.arms?.[id] || source.houses?.some((h) => h.things?.some((t) => t.kind === id)))) had.add(id);
    }
    expect([...had].sort()).toEqual([...WEAPONS].sort());
  });
});

describe('weapons', () => {
  it('are found, taken out at once, and kept through a checkpoint', () => {
    const w = new World(levels[0], () => 0.5);
    w.monsters.length = w.anomalies.length = 0;
    expect(w.nextWeapon).toBeNull();
    const p = w.stashes.find((o) => o.only === 'kuvalda')!;
    w.x = p.x; w.z = p.z; w.y = p.y;
    expect(run(w, DT, { use: true })).toContain('search');
    expect(run(w, DT, { use: true })).toEqual(expect.arrayContaining(['pickup', 'swap']));
    expect(w.weapon).toBe('kuvalda');
    expect(w.magazine).toBe(ARMS.kuvalda.magazine);
    w.x = 30; w.z = 60;
    run(w, 0.1);
    const again = new World(levels[0], () => 0.5);
    again.load(w.saved!);
    expect(again.weapon).toBe('kuvalda');
    expect(again.arms).toEqual(w.saved!.arms);
  });

  it('change with one button that skips what is empty, or with a number', () => {
    const w = arena();
    w.arms.kuvalda.magazine = w.arms.kuvalda.reserve = 0;
    run(w, DT, { swap: true });
    expect(w.weapon).toBe('groza');
    run(w, DT, { pick: 2 });
    expect(w.weapon).toBe('gvozd');
    run(w, 0.5);
    run(w, DT, { pick: 1 });
    expect(w.weapon).toBe('eagle');
    // Cannot shoot while the hands are busy.
    expect(run(w, 0.3, { fire: true })).not.toContain('shot');
    expect(run(w, 0.3, { fire: true })).toContain('shot');
  });

  it('change by themselves when the last shot is gone', () => {
    const w = arena('samovar');
    // The Skatert comes next, but only for those who have found it.
    w.arms.skatert.owned = false;
    w.reserve = w.magazine = 0;
    run(w, DT, { fire: true });
    expect(w.weapon).toBe('eagle');
    w.reserve = w.magazine = 0;
    run(w, 0.5);
    run(w, 0.5, { fire: true });
    expect(w.weapon).toBe('gvozd');
  });

  it('begin with the pistol and two magazines, and the rifle waits in the first car', () => {
    const w = new World(levels[0], () => 0.5);
    w.monsters.length = w.anomalies.length = 0;
    expect(WEAPONS.filter((id) => w.arms[id].owned)).toEqual(['eagle']);
    expect([w.weapon, w.magazine, w.reserve]).toEqual(['eagle', 7, 7]);
    const car = w.stashes.find((s) => s.kind === 'car')!, beat = (id: string) => CITY_STORY.beats.find((b) => b.id === id)!;
    expect(w.distance(car)).toBeLessThan(110);
    expect(beat('car').when(w)).toBe(false);
    w.suit.power = 100;
    run(w, 0.1);
    expect(CITY_STORY.objective(w)).toBe('Search the first car on the road');
    w.x = car.x + 8; w.z = car.z - 60;
    expect(beat('past-car').when(w)).toBe(true);
    w.x = car.x + Math.sin(car.turn); w.z = car.z + Math.cos(car.turn); w.y = w.terrain.floorAt(w.x, w.z); w.yaw = car.turn;
    expect(beat('car').when(w)).toBe(true);
    run(w, DT, { use: true });
    expect(w.open!.loot).toEqual(['gvozd']);
    run(w, DT, { use: true });
    expect([w.weapon, w.magazine, w.reserve]).toEqual(['gvozd', ARMS.gvozd.magazine, ARMS.gvozd.found]);
    expect(beat('car').when(w) || beat('past-car').when(w)).toBe(false);
    expect(CITY_STORY.objective(w)).toBe('Follow the road into town');
  });

  it('do not fill the pistol again in the next chapter', () => {
    const w = arena('eagle'), next = new World(levels[1], () => 0.5);
    w.magazine = 2; w.reserve = 0;
    next.outfit(w.arms);
    expect(next.arms.eagle).toEqual({ owned: true, magazine: 2, reserve: 0 });
    expect(next.weapon).toBe('gvozd');
  });

  it('the pistol ends a likho with two shots to the body or one to the head', () => {
    for (const [up, shots] of [[1.2, 2], [2.2, 1]]) {
      const w = arena('eagle'), m = ahead(w, 'likho', 9), dead = () => m.state === 'dead';
      m.state = 'stagger'; m.timer = 9;
      look(w, m, up);
      run(w, DT, { fire: true });
      expect(dead()).toBe(shots === 1);
      run(w, 0.5);
      if (!dead()) run(w, DT, { fire: true });
      expect(m.state).toBe('dead');
    }
  });

  it('kuvalda ends a khort at once up close, a likho with a second shot, and barely scratches one far away', () => {
    const near = arena('kuvalda'), dog = ahead(near, 'khort', 4);
    look(near, dog, 0.8);
    run(near, DT, { fire: true });
    expect(dog.state).toBe('dead');
    const twice = arena('kuvalda'), a = ahead(twice, 'likho', 4);
    look(twice, a, 1.3);
    run(twice, DT, { fire: true });
    expect(a.state).not.toBe('dead');
    run(twice, 0.85, { fire: true });
    expect(a.state).toBe('dead');
    const far = arena('kuvalda'), b = ahead(far, 'likho', 25);
    look(far, b, 1.3);
    run(far, DT, { fire: true });
    expect(b.hp).toBeGreaterThan(75);
  });

  it('groza jumps along a pack, and not through a wall', () => {
    const w = arena('groza');
    const pack = [ahead(w, 'khort', 8), ahead(w, 'khort', 10, 3), ahead(w, 'khort', 12, 6)], lone = ahead(w, 'khort', 12, -14);
    for (const m of [...pack, lone]) { m.state = 'stagger'; m.timer = 9; }
    look(w, pack[0], 0.8);
    run(w, 0.5, { fire: true });
    expect(pack[0].hp).toBeLessThan(pack[2].hp);
    expect(pack[2].hp).toBeLessThan(pack[2].full);
    expect(lone.hp).toBe(lone.full);
  });

  it('samovar pulls creatures together and crushes them, and hurts whoever stands too close', () => {
    const w = arena('samovar');
    const all = [ahead(w, 'likho', 13, -3), ahead(w, 'likho', 14, 3), ahead(w, 'likho', 17)];
    for (const m of all) { m.state = 'stagger'; m.timer = 9; }
    w.pitch = 0.02;
    const seen = run(w, 3, { fire: true });
    expect(seen).toEqual(expect.arrayContaining(['lob', 'jarOpen', 'jarCrush']));
    expect(all.every((m) => m.state === 'dead')).toBe(true);
    expect(w.suit.health).toBe(100);
    const close = arena('samovar');
    close.pitch = -1.2;
    run(close, DT, { fire: true });
    run(close, 2.2);
    expect(close.suit.health).toBeLessThan(90);
  });
});

describe('health', () => {
  it('differs from one creature to the next, and stays inside the range of its kind', () => {
    const w = new World(levels[0]);
    for (const kind of Object.keys(HEALTH) as (keyof typeof HEALTH)[]) {
      const [least, most] = HEALTH[kind], all = Array.from({ length: 60 }, () => w.spawn(30, 60, kind));
      for (const m of all) { expect(m.hp, kind).toBeGreaterThanOrEqual(least); expect(m.hp, kind).toBeLessThanOrEqual(most); expect(m.full).toBe(m.hp); }
      if (kind !== 'guard') expect(new Set(all.map((m) => m.hp)).size, kind).toBeGreaterThan(5);
      expect([healthOf(kind, 0), healthOf(kind, 0.9999)]).toEqual([least, most]);
    }
  });

  it('is the same again after a checkpoint', () => {
    const w = new World(levels[0]), before = w.monsters.map((m) => m.full);
    w.skipTo(w.x, w.z, 0);
    const again = new World(levels[0]);
    again.load(w.saved!);
    expect(again.monsters.map((m) => m.full)).toEqual(before);
  });
});

describe('nav', () => {
  it('takes off with its flock, dives at the player and comes away again', () => {
    const w = arena(), flock = [ahead(w, 'nav', 14, -2), ahead(w, 'nav', 15), ahead(w, 'nav', 16, 2)];
    const seen = run(w, 14);
    expect(seen).toEqual(expect.arrayContaining(['flap', 'screech', 'strike']));
    expect(seen.filter((e) => e === 'strike').length).toBeLessThan(9);
    for (const m of flock) expect(m.y).toBeGreaterThan(w.terrain.floorAt(m.x, m.z) + 0.4);
  });

  it('misses someone who keeps moving', () => {
    const w = arena(), m = ahead(w, 'nav', 9);
    run(w, 3);
    let hits = 0;
    for (let i = 0; i < 5; i++) {
      Object.assign(m, { state: 'chase', cooldown: 0 });
      hits += run(w, 2.4, { strafe: i % 2 ? 1 : -1, sprint: true }).filter((e) => e === 'strike').length;
    }
    expect(hits).toBeLessThan(3);
  });
});

describe('kikimora', () => {
  it('keeps its distance and spits', () => {
    const w = arena(), m = ahead(w, 'kikimora', 12);
    const seen = run(w, 8);
    expect(seen).toEqual(expect.arrayContaining(['spit', 'splat']));
    expect(w.distance(m)).toBeGreaterThan(5);
    expect(w.suit.rads).toBeGreaterThan(1);
  });
});

describe('volot', () => {
  it('shrugs off shots from the front and is sore behind', () => {
    const [front, back] = [Math.PI, 0].map((yaw) => {
      const w = arena(), m = ahead(w, 'volot', 10);
      m.state = 'stagger'; m.timer = 1; m.yaw = yaw;
      if (yaw) m.state = 'chase', m.cooldown = 9;
      look(w, m, 1.6);
      run(w, DT, { fire: true });
      return m.full - m.hp;
    });
    expect(front).toBeCloseTo(ARMS.gvozd.damage * VOLOT.plate);
    expect(back).toBeCloseTo(ARMS.gvozd.damage * VOLOT.sore);
  });

  it('leaves ammunition and a medkit behind', () => {
    const w = arena(), m = ahead(w, 'volot', 10);
    w.damageMonster(m, 999, false);
    w.x = m.x; w.z = m.z + 1;
    run(w, DT, { use: true });
    expect(w.open!.kind).toBe('volot');
    expect(w.open!.loot).toEqual(expect.arrayContaining(['ammo', 'medkit', 'scrap']));
  });

  it('runs down someone who stands still, and past someone who steps aside', () => {
    const still = arena();
    ahead(still, 'volot', 12);
    expect(run(still, 5)).toEqual(expect.arrayContaining(['stomp', 'strike']));
    const quick = arena(), m = ahead(quick, 'volot', 12);
    Object.assign(m, { state: 'chase', cooldown: 0 });
    run(quick, 1.15);
    expect(run(quick, 1.2, { strafe: 1, sprint: true })).not.toContain('strike');
  });
});

describe('anchutka', () => {
  it('runs up and bursts', () => {
    const w = arena(), m = ahead(w, 'anchutka', 10);
    expect(run(w, 5)).toEqual(expect.arrayContaining(['fizz', 'burst', 'hurt']));
    expect(m.state).toBe('dead');
    expect(w.suit.health).toBeGreaterThan(100 - ANCHUTKA.damage);
  });

  it('sets off its friends when it is shot', () => {
    const w = arena(), all = [ahead(w, 'anchutka', 12), ahead(w, 'anchutka', 13, 1), ahead(w, 'anchutka', 14, 2)];
    look(w, all[0], 0.5);
    run(w, DT, { fire: true });
    expect(all.every((m) => m.state === 'dead')).toBe(true);
    expect(w.suit.health).toBe(100);
  });
});
