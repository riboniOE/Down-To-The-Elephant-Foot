import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity, type Level } from '../src/level/city';
import { DOCTOR, FRIENDS, friendOf, found, fights, MARKO, NINA, over, PAVEL, PERSON, place, recorder, TARAS, type Friend } from '../src/sim/friends';
import type { Defence } from '../src/sim/defence';
import { AID, aidOf, choices, errand, framing, looms, offer, offered, PATHS, TALK, talking } from '../src/sim/talk';
import { options, reply, TALKS } from '../src/story/talks';
import { ARMS, WEAPONS, type WeaponId } from '../src/sim/weapons';
import { IDLE, RULES, World, type Controls, type GameEvent, type Monster } from '../src/sim/world';

const DT = 1 / 60;
const levels: Level[] = CHAPTERS.map(({ map, source }) => buildCity(map, source));
const chapterOf = (kind: Friend) => levels.find((l) => l.source.friend?.kind === kind)!;
const run = (w: World, seconds: number, c: Partial<Controls> | (() => Partial<Controls>) = {}, until: () => boolean = () => false) => {
  const seen: GameEvent[] = [];
  for (let t = 0; t < seconds && !until(); t += DT) {
    const now = typeof c === 'function' ? c() : c;
    w.update(DT, { ...IDLE, yaw: w.yaw, pitch: w.pitch, ...now });
    seen.push(...w.events);
  }
  return seen;
};
const what = (list: GameEvent[]) => list.flatMap((e) => (e.type === 'friend' ? [e.what] : []));
/** An open stretch of the central square of Pripyat, with somebody 12 metres ahead who has noticed the player. */
const arena = (kind: Friend, far = 12, weapon: WeaponId = 'gvozd') => {
  let seed = 7;
  const w = new World(levels[0], () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  w.monsters.length = w.anomalies.length = w.pickups.length = 0;
  w.x = 30; w.z = 60; w.yaw = 0;
  for (const id of WEAPONS) w.arms[id] = { owned: true, magazine: ARMS[id].magazine, reserve: ARMS[id].found * 4 };
  w.weapon = weapon;
  run(w, 0.3);
  const m = place(w, kind, w.x, w.z - far, Math.PI);
  w.wake(m);
  return { w, m };
};
const aim = (w: World, m: Monster, up = PERSON[m.kind as Friend].height * 0.55) => ({ yaw: Math.atan2(-(m.x - w.x), -(m.z - w.z)), pitch: Math.atan2(m.y + up - w.y - RULES.eye, w.distance(m)) });
const lose = (w: World, seconds: number, c: Parameters<typeof run>[2] = {}) => { const { health } = w.suit; run(w, seconds, c); return health - w.suit.health; };

describe('where they stand', () => {
  it('is one place for each of them, where the player can walk up to them', () => {
    expect(CHAPTERS.flatMap(({ source }) => source.friend?.kind ?? []).sort()).toEqual([...FRIENDS].sort());
    for (const kind of FRIENDS) {
      const level = chapterOf(kind), w = new World(level, () => 0.5), { at } = level.source.friend!;
      w.terrain.doorShut = false;
      expect(w.terrain.isBlocked(...at), `${kind} is in a wall`).toBe(false);
      const held = w.terrain.move(...at, 0.001, 0, PERSON[kind].radius, w.terrain.floorAt(...at));
      expect(Math.hypot(held.x - at[0], held.z - at[1]), `${kind} has no room`).toBeLessThan(0.3);
      if (level.inside) expect(level.inside.roomAt(...at)).toBeTruthy();
      for (const [x, z] of level.source.anomalies) expect(Math.hypot(x - at[0], z - at[1]), `${kind} stands in an anomaly`).toBeGreaterThan(5);
    }
  });

  it('is empty until their moment has come', () => {
    for (const kind of FRIENDS) {
      const { friend } = chapterOf(kind).source, w = new World(chapterOf(kind), () => 0.5);
      expect(!!friendOf(w), kind).toBe(!friend!.after);
    }
    const w = new World(chapterOf('oksana'), () => 0.5);
    w.artefact.taken = true;
    run(w, 0.1);
    run(w, 0.1);
    expect(w.monsters.filter((m) => m.kind === 'oksana')).toHaveLength(1);
  });
});

describe('the meeting', () => {
  const meet = () => {
    const w = new World(chapterOf('taras'), () => 0.5), m = friendOf(w)!;
    w.monsters = [m];
    Object.assign(w, { x: m.x, z: m.z + 30, y: w.terrain.floorAt(m.x, m.z + 30) });
    return { w, m };
  };
  it('begins with a moment in which nobody fights', () => {
    const { w, m } = meet();
    run(w, 0.5);
    expect(found(w)).toBe(false);
    w.z = m.z + 20;
    expect(what(run(w, 1))).toEqual(['found']);
    expect(found(w)).toBe(true);
    expect(m.state).toBe('idle');
    expect(fights(w)).toBe(false);
  });
  it('lasts until the player shoots at them, however near and however long', () => {
    const near = meet();
    near.w.z = near.m.z + 3;
    expect(what(run(near.w, 40))).not.toContain('roused');
    const shot = meet();
    shot.w.z = shot.m.z + 20;
    run(shot.w, 0.3, aim(shot.w, shot.m));
    // A shot that goes somewhere else is no reason to fight.
    run(shot.w, 0.3, { yaw: aim(shot.w, shot.m).yaw + 2, fire: true });
    expect(shot.m.bond!.roused).toBe(-1);
    run(shot.w, 0.6);
    run(shot.w, 0.3, { ...aim(shot.w, shot.m), fire: true });
    expect(shot.m.bond!.roused).toBeGreaterThan(0);
  });
  it('starts again after a checkpoint, for whoever is still there', () => {
    const { w, m } = meet();
    w.z = m.z + 5;
    run(w, 1);
    w.wake(m);
    run(w, 3);
    m.hp = 100;
    const { x, z } = m;
    (w as unknown as { save(): void }).save();
    const again = new World(chapterOf('taras'), () => 0.5);
    again.load(w.saved!);
    const back = friendOf(again)!;
    expect(back.hp).toBe(PERSON.taras.hp);
    expect(back.state).toBe('idle');
    expect([back.x, back.z]).toEqual(chapterOf('taras').source.friend!.at);
    expect([back.x, back.z]).not.toEqual([x, z]);
    m.hp = 50;
    w.damageMonster(m, 200, false);
    (w as unknown as { save(): void }).save();
    const after = new World(chapterOf('taras'), () => 0.5);
    after.load(w.saved!);
    expect(after.monsters.filter((o) => o.kind === 'taras')).toHaveLength(1);
    expect(friendOf(after)!.state).toBe('dead');
  });
});

/** In front of one of the six, in their own chapter, once they have recognised Sapper. */
const visit = (kind: Friend) => {
  const w = new World(chapterOf(kind), () => 0.5), { at, yaw } = w.level.source.friend!;
  w.time = 100;
  w.monsters.length = 0;
  w.terrain.doorShut = false;
  const m = friendOf(w) ?? place(w, kind, ...at, yaw);
  stand(w, m, 2.6);
  m.bond!.met = w.time;
  run(w, 0.1, () => aim(w, m));
  return { w, m };
};
/** Puts the player on free ground this far from somebody. */
const stand = (w: World, m: { x: number; z: number; y: number }, r: number) => {
  for (let a = 0; a < 6.3; a += 0.1) {
    const x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r;
    if (w.terrain.isBlocked(x, z) || !w.terrain.clear(m.x, m.z, x, z, m.y) || !w.terrain.canSee(m.x, m.y + 1.5, m.z, x, m.y + 1.6, z)) continue;
    Object.assign(w, { x, z, y: w.terrain.floorAt(x, z, m.y) });
    return;
  }
  throw new Error(`No room ${r} m away`);
};
const press = (w: World, m: Monster, c: Partial<Controls>) => what(run(w, DT, { ...aim(w, m), ...c }));
/** Says these things, one after another. */
const say = (w: World, m: Monster, ...ids: string[]) => ids.flatMap((id) => { run(w, 9, () => aim(w, m), () => offered(w, m).length > 0); expect(offered(w, m)).toContain(id); return press(w, m, { pick: choices(m).indexOf(id) + 1 }); });

describe('a talk', () => {
  it('is a pause for everything else, and ends when the player walks away', () => {
    const { w, m } = visit('taras'), dog = w.spawn(w.x + 6, w.z, 'khort');
    press(w, m, { use: true });
    dog.state = 'chase';
    const { x, z } = dog;
    run(w, 2, () => aim(w, m));
    expect([dog.x, dog.z]).toEqual([x, z]);
    stand(w, m, TALK.leaves + 1);
    expect(what(run(w, DT))).toContain('left');
    expect(talking(w)).toBeUndefined();
    run(w, 1);
    expect([dog.x, dog.z]).not.toEqual([x, z]);
    expect(m.bond!.roused).toBe(-1);
  });
});

/** Stands in front of somebody who speaks first, until they have. */
const greeted = (kind: Friend) => { const v = visit(kind); run(v.w, 9, () => aim(v.w, v.m), () => !!talking(v.w)); expect(talking(v.w)).toBe(v.m); return v; };

describe('a talk with Oksana', () => {
  it('only goes on while the player stands still', () => {
    const { w, m } = visit('oksana');
    const pace = () => ({ ...aim(w, m), strafe: Math.sin(w.time * 5) > 0 ? 1 : -1 });
    run(w, 3, pace);
    expect(talking(w)).toBeUndefined();
    expect(what(run(w, 2, () => aim(w, m)))).toContain('hello');
    expect(offered(w, m)).toEqual(['O2a', 'O2b', 'O2c']);
    run(w, 0.2, pace);
    expect(offered(w, m)).toEqual([]);
    expect(press(w, m, { pick: 1 })).toEqual([]);
    run(w, 1, () => aim(w, m));
    expect(say(w, m, 'O2b')).toContain('replies');
  });
  it('answers a hand on her labels with a root that hurts nobody', () => {
    const { w, m } = greeted('oksana'), { health } = w.suit;
    expect(say(w, m, 'O2c')).toContain('looms');
    expect(w.hazards).toHaveLength(1);
    run(w, 3, () => aim(w, m));
    // The place itself does a little harm.
    expect(w.suit.health).toBeGreaterThan(health - 1);
    expect([w.hazards.length, m.bond!.roused]).toEqual([0, -1]);
  });
});

describe('a talk with Taras', () => {
  it('brings him one step closer when somebody knocks, and no further', () => {
    const { w, m } = greeted('taras');
    stand(w, m, 4);
    expect(say(w, m, 'T2c')).toContain('looms');
    run(w, 6, () => aim(w, m));
    expect(w.distance(m)).toBeGreaterThan(2.9);
    expect(w.distance(m)).toBeLessThan(3.3);
    expect(m.bond!.roused).toBe(-1);
  });
});

describe('a talk with Nina', () => {
  it('goes on only while her flash is bright, and leaves time to read', () => {
    const { w, m } = greeted('nina');
    expect(offered(w, m)).toEqual(['N2a', 'N2b', 'N2c']);
    w.voiced = true;
    run(w, 20, () => aim(w, m));
    expect(offered(w, m)).toHaveLength(3);
    w.voiced = false;
    run(w, TALK.flash[0] + 0.2, () => aim(w, m));
    expect(offered(w, m)).toEqual([]);
    expect(press(w, m, { pick: 1 })).toEqual([]);
    // Nothing is lost: the next flash brings the same choices back, as often as it takes.
    expect(what(run(w, 60, () => aim(w, m))).filter((e) => e === 'lit').length).toBeGreaterThan(5);
    expect(m.bond!.roused).toBe(-1);
    expect(say(w, m, 'N2b')).toContain('replies');
    expect(offered(w, m)).toEqual([]);
  });
  it('brings her nearer with the next flash after a spoiled picture, once', () => {
    const { w, m } = greeted('nina');
    stand(w, m, 4);
    say(w, m, 'N2c');
    expect(w.distance(m)).toBeCloseTo(4, 1);
    run(w, 3, () => aim(w, m));
    const near = w.distance(m);
    expect(near).toBeLessThan(2.8);
    run(w, 30, () => aim(w, m));
    expect(w.distance(m)).toBeCloseTo(near, 1);
    expect(m.bond!.roused).toBe(-1);
  });
  it('does not take the lamp of the suit for a threat, only the choice to shine it at her', () => {
    const { w, m } = greeted('nina');
    w.lamp = true;
    run(w, 20, () => aim(w, m));
    expect(m.bond!.roused).toBe(-1);
    w.lamp = false;
    say(w, m, 'N2b', 'N3g');
    expect(w.lamp).toBe(true);
    expect(what(run(w, 3, () => aim(w, m)))).toContain('roused');
  });
});

describe('a talk with the doctor', () => {
  it('makes somebody slow who steps back, for a few seconds', () => {
    const { w, m } = greeted('doctor');
    expect(say(w, m, 'D2c')).toContain('looms');
    run(w, 1, () => aim(w, m));
    expect(w.burden).toBeLessThan(0.7);
    run(w, TALK.numb, () => aim(w, m));
    expect(w.burden).toBeGreaterThan(0.7);
    expect(m.bond!.roused).toBe(-1);
  });
});

describe('a talk with Marko', () => {
  it('begins after ten beats, and goes on in the pauses between them', () => {
    const { w, m } = visit('marko');
    expect(what(run(w, 9, () => aim(w, m), () => !!talking(w))).filter((e) => e !== 'found')).toEqual([...Array(10).fill('tap'), 'hello']);
    expect(offered(w, m)).toEqual(['M2a', 'M2b']);
    expect(say(w, m, 'M2b')).toContain('replies');
    expect(offered(w, m)).toEqual([]);
    // He finishes what he is saying, and then taps ten times again.
    w.voiced = true;
    expect(what(run(w, 5, () => aim(w, m)))).toEqual([]);
    w.voiced = false;
    expect(what(run(w, 9, () => aim(w, m), () => offered(w, m).length > 0))).toEqual(Array(10).fill('tap'));
    expect(offered(w, m)).toEqual(['M3b', 'M3f', 'M3g']);
  });
  it('warns whoever lets one pause go by, and starts the fight after the second', () => {
    const { w, m } = greeted('marko');
    w.voiced = true;
    expect(what(run(w, 20, () => aim(w, m)))).toEqual([]);
    w.voiced = false;
    expect(what(run(w, TALK.pause + 0.2, () => aim(w, m)))).toContain('looms');
    expect(m.bond!.roused).toBe(-1);
    run(w, 9, () => aim(w, m), () => offered(w, m).length > 0);
    expect(offered(w, m)).toEqual(['M2a', 'M2b']);
    expect(what(run(w, TALK.pause + 2, () => aim(w, m)))).toContain('roused');
  });
  it('waits for ever once somebody has answered', () => {
    const { w, m } = greeted('marko');
    say(w, m, 'M2a', 'M3a');
    run(w, 60, () => aim(w, m));
    expect(m.bond!.roused).toBe(-1);
    expect(talking(w)).toBe(m);
  });
});

describe('a talk with Pavel', () => {
  const begin = () => greeted('pavel');
  it('is begun by him, once, when nobody else is speaking', () => {
    const w = new World(chapterOf('pavel'), () => 0.5), { at, yaw } = w.level.source.friend!;
    w.monsters.length = 0;
    const m = place(w, 'pavel', ...at, yaw);
    stand(w, m, 3);
    m.bond!.met = 0;
    w.voiced = true;
    expect(what(run(w, 1))).not.toContain('hello');
    // The use button does not wait for the others.
    expect(offer(w)).toBe('talk');
    w.voiced = false;
    expect(what(run(w, 1)).filter((e) => e === 'hello')).toHaveLength(1);
    stand(w, m, TALK.leaves + 1);
    run(w, 0.1);
    stand(w, m, 3);
    run(w, 1);
    expect(talking(w)).toBeUndefined();
    press(w, m, { use: true });
    expect(talking(w)).toBe(m);
  });
  it('only offers what the last answer has opened', () => {
    const { w, m } = begin(), texts = () => options('pavel', choices(m)).map((o) => o.option);
    expect(texts()).toEqual(['Yes.', 'No. I am Sapper.', '(say nothing)']);
    expect(press(w, m, { pick: 5 })).toEqual([]);
    expect(say(w, m, 'P2b')).toContain('replies');
    expect(texts()).toEqual(['Yes. She sent me here.', 'How do you know her?', 'That is not your business.']);
    expect(say(w, m, 'P3b')).toContain('says');
    expect(texts()).toEqual(['Who are you?']);
    say(w, m, 'P4');
    expect(texts()).toEqual(['How can I help you?', 'Sorry, friend. I need to do this.']);
    say(w, m, 'P5a');
    expect(texts()).toEqual(['Help, give him light']);
    expect(say(w, m, 'P6a')).toContain('says');
    expect(aidOf(w)?.step).toBe('power');
    expect(talking(w)).toBeUndefined();
  });
  it('has words for every step, and every step can be reached', () => {
    for (const kind of FRIENDS) check(kind);
  });
  const check = (kind: Friend) => {
    const { next, helps, fights, silent, missed = {} } = PATHS[kind], { says } = TALKS[kind], all = new Set([...Object.values(next).flat(), ...Object.values(missed)]);
    expect([...all].sort()).toEqual(Object.keys(says).sort());
    for (const id of all) expect(!!next[id] || id === helps || fights.includes(id), id).toBe(true);
    for (const id of all) expect(says[id].lines.length > 0 || silent.includes(id), id).toBe(true);
  };
  it('takes silence for a threat, and only the second time for an answer', () => {
    const { w, m } = begin();
    expect(say(w, m, 'P2c')).toContain('looms');
    expect(looms(m)).toBe(true);
    run(w, 5, () => aim(w, m));
    expect(m.bond!.roused).toBe(-1);
    // The suit is astonished about the first answer, and there has been none yet.
    expect(say(w, m, 'P2a')).toContain('replies');
    expect(looms(m)).toBe(false);
  });
  it('leads to the fight as soon as he has answered', () => {
    for (const way of [['P2c', 'P3c'], ['P2a', 'P3d'], ['P2b', 'P3g'], ['P2a', 'P3e', 'P4', 'P5b']]) {
      const { w, m } = begin();
      say(w, m, ...way);
      w.voiced = true;
      run(w, 3, () => aim(w, m));
      expect(m.bond!.roused, way.join()).toBe(-1);
      expect(offer(w)).toBe(null);
      w.voiced = false;
      const seen = run(w, 0.1, () => aim(w, m));
      expect(what(seen)).toContain('roused');
      // He has already said why.
      expect(seen.flatMap((e) => (e.type === 'friend' ? reply(e.who, e.what, e.n, e.said) ?? [] : []))).toEqual([]);
    }
  });
  it('is broken off by a shot at him, and he has something to say about that', () => {
    const { w, m } = begin();
    say(w, m, 'P2a');
    const seen = run(w, 0.4, () => ({ ...aim(w, m), fire: true }));
    expect(m.bond!.roused).toBeGreaterThan(0);
    expect(seen.flatMap((e) => (e.type === 'friend' && e.what === 'roused' ? reply(e.who, e.what, e.n, e.said)! : [])).map((l) => l.text)).toEqual(['No. Not in the dark again.']);
  });
  it('goes on after a checkpoint where it was, but not in the middle of a fight', () => {
    const after = (...way: string[]) => { const { w, m } = begin(); say(w, m, ...way); (w as unknown as { save(): void }).save(); const again = new World(chapterOf('pavel'), () => 0.5); again.load(w.saved!); return friendOf(again)!.bond!.said; };
    expect(after('P2a', 'P3a')).toBe('P3a');
    expect(after('P2b', 'P3b', 'P4', 'P5a', 'P6a')).toBe('P5a');
    expect(after('P2a', 'P3d')).toBe('');
  });
});

describe('help', () => {
  const start = (kind: Friend) => { const v = visit(kind); run(v.w, 9, () => aim(v.w, v.m), () => !!talking(v.w)); const c = kind[0].toUpperCase(); say(v.w, v.m, ...['2a', '3a', '4', '5a', '6a'].map((n) => c + n)); return v; };
  /** Whoever does what the goal on the screen says. */
  const help = (kind: Friend) => {
    const { w, m } = start(kind);
    for (let i = 0; i < 400 && m.state !== 'dead'; i++) {
      const step = aidOf(w)?.step, goal = errand(w);
      if (step === 'find') { stand(w, { ...goal!, y: goal!.y }, 1); }
      else if (step === 'brick') stand(w, goal!, 1.5);
      else if (step === 'picture') stand(w, m, 5);
      else if (step) stand(w, m, 2.6);
      if (offer(w) === 'aid') press(w, m, { use: true }); else run(w, 0.4, () => aim(w, m));
    }
    return { w, m };
  };
  it('turns each of them into light, and hurts nobody', () => {
    for (const kind of FRIENDS) {
      const { w, m } = help(kind);
      expect(m.bond!.freed, kind).toBe(true);
      expect(w.helped).toEqual([kind]);
      expect(w.laid).toEqual([]);
      expect(w.kills).toBe(0);
      run(w, 2);
      // For the way on it is the same as the end of the fight.
      expect(over(w), kind).toBe(true);
    }
  });
  it('lays what is missing where one can walk to it', () => {
    for (const kind of ['oksana', 'taras'] as const) {
      const { w, m } = start(kind), { x, z } = m.bond!.item!;
      expect(w.terrain.isBlocked(x, z)).toBe(false);
      expect(Math.hypot(x - m.x, z - m.z)).toBeGreaterThan(2);
      expect(w.terrain.clear(m.x, m.z, x, z, m.y)).toBe(true);
    }
  });
  it('leaves nothing to talk about while Oksana or Taras miss something', () => {
    for (const kind of ['oksana', 'taras'] as const) { const { w, m } = start(kind); run(w, 2, () => aim(w, m)); expect(offer(w), kind).toBe(null); }
  });
  it('costs power at Pavel, and waits until there is enough', () => {
    const { w, m } = start('pavel');
    w.suit.power = 10;
    expect(press(w, m, { use: true })).toContain('weak');
    w.suit.power = 60;
    expect(press(w, m, { use: true })).toContain('power');
    expect(w.suit.power).toBeLessThan(36);
  });
  it('begins the count again when the player leaves Marko', () => {
    const { w, m } = start('marko');
    press(w, m, { use: true });
    run(w, TALK.beat * 4.5, () => aim(w, m));
    expect(m.bond!.n).toBe(4);
    stand(w, m, TALK.cable + 0.6);
    expect(what(run(w, 0.1))).toContain('lost');
    expect(m.bond!.n).toBe(0);
  });
  it('needs all of Nina in the picture', () => {
    const { w, m } = start('nina');
    press(w, m, { use: true });
    expect(framing(w)).toBe('near');
    stand(w, m, 5);
    run(w, DT, { yaw: aim(w, m).yaw + 1 });
    expect(framing(w)).toBe('off');
    expect(offer(w)).toBe(null);
    run(w, DT, aim(w, m));
    expect(offer(w)).toBe('aid');
  });
  it('takes the picture with the button that fires, and never shoots with the camera in the hands', () => {
    const { w, m } = start('nina');
    press(w, m, { use: true });
    const click = () => { const seen = [...press(w, m, { fire: true }), ...press(w, m, {})]; return seen; }, { magazine } = w;
    // Too near: the goal on the screen says what is wrong.
    expect(click()).toEqual(['missed']);
    expect(what(run(w, 2, () => ({ ...aim(w, m), fire: true }))).filter((e) => e === 'missed')).toHaveLength(1);
    press(w, m, {});
    stand(w, m, 5);
    // Whoever keeps the button down, or clicks again and again, does not hit her as she says goodbye.
    expect(press(w, m, { fire: true })).toContain('picture');
    run(w, 0.5, () => ({ ...aim(w, m), fire: true }));
    for (let i = 0; i < 6; i++) click();
    run(w, 2, () => ({ ...aim(w, m), fire: true }));
    expect(m.bond!.freed).toBe(true);
    expect(w.magazine).toBe(magazine);
    press(w, m, {});
    press(w, m, { fire: true });
    expect(w.magazine).toBe(magazine - 1);
  });
  it('gives the weapon back to whoever walks away from Nina with the camera', () => {
    const { w, m } = start('nina');
    press(w, m, { use: true });
    stand(w, m, TALK.sinks + 1);
    expect(framing(w)).toBe(null);
    press(w, m, {});
    const { magazine } = w;
    run(w, 0.3, { yaw: aim(w, m).yaw + 2, fire: true });
    expect(w.magazine).toBeLessThan(magazine);
  });
  it('is over as soon as somebody shoots', () => {
    const { w, m } = start('doctor');
    run(w, 3, () => aim(w, m));
    w.damageMonster(m, 30, true);
    expect(aidOf(w)).toBe(null);
    expect(m.bond!.roused).toBeGreaterThan(0);
    m.hp = 1;
    w.damageMonster(m, 50, true);
    expect([w.laid, w.helped]).toEqual([['doctor'], []]);
  });
});

describe('those who were helped', () => {
  it('put out one lamp each in chapter ten: four in the first wave, and the rest in the second', () => {
    const level = levels[CHAPTERS.findIndex((c) => c.id === 'defence')];
    for (const n of [0, 2, 4, 6]) for (const wave of [0, 1]) {
      const w = new World(level, () => 0.5), act = w.act as Defence;
      act.begin(3 + wave);
      w.helped = FRIENDS.slice(0, n);
      (act as unknown as { land(): void }).land();
      expect([...act.men.values()].filter((o) => o.dims)).toHaveLength(wave ? Math.max(0, n - 4) : Math.min(4, n));
    }
  });
});

describe('nobody of them', () => {
  it('falls to a single shot, not even of the Skatert', () => {
    for (const kind of FRIENDS) {
      const { w, m } = arena(kind, 8);
      w.damageMonster(m, 9999, true);
      expect(m.hp, kind).toBeGreaterThan(PERSON[kind].hp * 0.7);
      for (let i = 0; i < 6; i++) w.damageMonster(m, 9999, true);
      expect(m.state, kind).toBe('dead');
      expect(w.laid).toEqual([kind]);
      run(w, 2);
    }
  });
});

describe('Pavel', () => {
  it('is fast in the dark, and slow in the lamp', () => {
    const go = (lamp: boolean) => { const { w, m } = arena('pavel', 14); w.lamp = lamp; run(w, 0.8, () => aim(w, m)); const d = w.distance(m); run(w, 0.8, () => aim(w, m)); return d - w.distance(m); };
    expect(go(false)).toBeGreaterThan(3);
    expect(go(true)).toBeLessThan(1.6);
  });
  it('puts out the lamp when he strikes, and it can be switched on again', () => {
    const { w } = arena('pavel', 4);
    w.lamp = true;
    expect(what(run(w, 3, { yaw: Math.PI }))).toContain('dark');
    expect(w.lamp).toBe(false);
    run(w, DT, { lamp: true });
    expect(w.lamp).toBe(true);
    expect(PAVEL.damage).toBeLessThan(35);
  });
  it('holds back the cloud until he is dead', () => {
    const w = new World(chapterOf('pavel'), () => 0.5), { steps } = w.level.source.tasks!;
    w.tasks!.step = steps.length - 1;
    w.tasks!.done.lab = 0;
    w.monsters = [];
    place(w, 'pavel', ...w.level.source.friend!.at, 0);
    Object.assign(w, { x: 125, z: 74, y: -6 });
    run(w, 3);
    expect(w.tasks!.clock).toBe(0);
    Object.assign(friendOf(w)!, { state: 'dead', timer: 0 });
    run(w, 6);
    expect(w.tasks!.clock).toBeGreaterThan(1);
  });
});

describe('Oksana', () => {
  it('sends roots under whoever stands still, and not under whoever walks', () => {
    const still = arena('oksana', 14);
    expect(lose(still.w, 5)).toBeGreaterThan(10);
    const { w, m } = arena('oksana', 14);
    expect(lose(w, 5, () => ({ ...aim(w, m), strafe: 1 }))).toBe(0);
  });
});

describe('Marko', () => {
  it('taps ten beats, and strikes on the eleventh', () => {
    const { w } = arena('marko');
    const list = what(run(w, 0.64 + MARKO.beat * 11.5));
    expect(list.filter((o) => o === 'tap')).toHaveLength(10);
    expect(list.at(-1)).toBe('pulse');
  });
  const hit = (jump: boolean) => {
    const { w } = arena('marko');
    run(w, 9, {}, () => w.hazards.length > 0);
    const [ring] = w.hazards, { health } = w.suit, d = Math.hypot(ring.x - w.x, ring.z - w.z);
    run(w, Math.max(0, d / MARKO.wave - 0.3));
    if (jump) run(w, DT, { jump: true });
    run(w, 0.7);
    return health - w.suit.health;
  };
  it('hits everybody on the ground, and nobody in the air', () => {
    expect(hit(false)).toBeGreaterThan(10);
    expect(hit(true)).toBe(0);
  });
});

describe('Taras', () => {
  it('walls the player in, and a jump leads out', () => {
    const { w } = arena('taras', 10);
    run(w, 6, {}, () => w.walls.length > 0);
    expect(w.walls).toHaveLength(3);
    expect(w.terrain.thrown).toHaveLength(3);
    const from = { x: w.x, z: w.z };
    // Away from him stands a wall.
    run(w, 0.7, { yaw: Math.PI, forward: 1 });
    const walked = Math.hypot(w.x - from.x, w.z - from.z);
    expect(walked).toBeLessThan(TARAS.room);
    run(w, 1, { yaw: Math.PI, forward: 1, jump: true });
    expect(Math.hypot(w.x - from.x, w.z - from.z)).toBeGreaterThan(TARAS.room + 0.8);
    run(w, TARAS.stands + 9, () => ({ yaw: Math.PI, forward: 1, sprint: true }), () => !w.walls.length);
    expect(w.terrain.thrown).toHaveLength(w.walls.length);
  });
  it('is hard in front and sore behind', () => {
    const hurt = (yaw: number) => { const { w, m } = arena('taras', 8); m.yaw = yaw; const { hp } = m; w.damageMonster(m, 40, true); return hp - m.hp; };
    expect(hurt(Math.PI)).toBe(20);
    expect(hurt(0)).toBe(60);
  });
});

describe('Nina', () => {
  it('blinds whoever looks into the flash, and is nearer afterwards', () => {
    const { w, m } = arena('nina', 16);
    const before = w.distance(m);
    run(w, 3, () => aim(w, m), () => w.events.some((e) => e.type === 'friend' && e.what === 'flash'));
    expect(w.blinded).toBeGreaterThan(1);
    expect(w.distance(m)).toBeLessThan(before * 0.7);
    const other = arena('nina', 16);
    run(other.w, 3, () => ({ yaw: aim(other.w, other.m).yaw + Math.PI }), () => other.w.events.some((e) => e.type === 'friend' && e.what === 'flash'));
    expect(other.w.blinded).toBe(0);
  });
  it('loses the picture when she is hit hard', () => {
    const { w, m } = arena('nina', 16);
    run(w, 1, {}, () => m.bond!.act === 'aim');
    w.damageMonster(m, NINA.flinch + 5, true);
    expect(what(run(w, 1.5))).toContain('spoilt');
  });
});

describe('The doctor', () => {
  it('slows the player down until the recorder is shot', () => {
    const { w, m } = arena('doctor', 9);
    const pace = () => { run(w, 0.4, { strafe: 1 }); return w.speed; };
    expect(pace()).toBeLessThan(RULES.walk * 0.7);
    const seen = what(run(w, 6, () => { const r = recorder(m); return { yaw: Math.atan2(-(r.x - w.x), -(r.z - w.z)), pitch: Math.atan2(r.y - w.y - RULES.eye, Math.hypot(r.x - w.x, r.z - w.z)), fire: true, forward: w.distance(m) < 6 ? -1 : 0 }; }, () => m.bond!.tape <= 0));
    expect(seen).toContain('crackle');
    expect(m.bond!.tape).toBeLessThanOrEqual(0);
    run(w, 0.1);
    expect(pace()).toBeGreaterThan(RULES.walk * 0.9);
  });
  it('treats himself, but only twice, and not under fire', () => {
    const { w, m } = arena('doctor', 14);
    m.hp = 400;
    expect(what(run(w, DOCTOR.kneel + 0.5, { forward: -1 }))).toContain('bag');
    expect(m.hp).toBeGreaterThan(550);
    m.hp = 300;
    run(w, 1, { forward: -1 }, () => m.bond!.act === 'heal');
    w.damageMonster(m, 160, true);
    expect(what(run(w, 0.2))).toContain('spilt');
    m.hp = 200;
    expect(what(run(w, 3, { forward: -1 }))).not.toContain('bag');
  });
});

/** Somebody who aims well, keeps walking, jumps and looks away in time. It shows how long a fight is, and that it can be won. */
export function fight(kind: Friend, weapon: WeaponId, clever = true) {
  const { w, m } = arena(kind, 13, weapon);
  w.lamp = true;
  let side = 1, t = 0;
  for (; t < 180 && w.status === 'playing' && m.state !== 'dead'; t += DT) {
    const d = w.distance(m), a = aim(w, m), b = m.bond!;
    if (Math.floor(t / 2.7) % 2 !== Math.floor((t - DT) / 2.7) % 2) side = -side;
    const ring = w.hazards.find((h) => h.kind === 'ring' && !h.done);
    const jump = clever && (kind === 'taras' ? b.act === 'brace' || b.act === 'charge' : !!ring && (Math.hypot(ring.x - w.x, ring.z - w.z) - ring.age * MARKO.wave) / MARKO.wave < 0.3);
    const away = clever && kind === 'nina' && b.act === 'aim' && b.clock < 0.3;
    const turn = 0.09, yaw = away ? a.yaw + 2 : w.yaw + Math.max(-turn, Math.min(turn, Math.atan2(Math.sin(a.yaw - w.yaw), Math.cos(a.yaw - w.yaw))));
    w.update(DT, { ...IDLE, yaw, pitch: a.pitch, fire: Math.abs(Math.sin(a.yaw - w.yaw)) < 0.06, strafe: side, forward: d < 7 ? -1 : d > 15 ? 1 : 0, jump, lamp: !w.lamp && Math.floor(t) !== Math.floor(t - DT) });
  }
  return { kind, weapon, seconds: Math.round(t), health: Math.round(w.suit.health), won: over(w) || m.state === 'dead' };
}
describe('every fight', () => {
  it('can be won with the first weapon, and takes a while', () => {
    for (const kind of FRIENDS) {
      const { won, seconds, health } = fight(kind, 'gvozd');
      expect(won, `${kind}: ${seconds} s, ${health} left`).toBe(true);
      expect(seconds, kind).toBeGreaterThan(7);
      expect(seconds, kind).toBeLessThan(90);
    }
  });
});

describe('what is said', () => {
  const beatsOf = (kind: Friend) => CHAPTERS.find((c) => c.source.friend?.kind === kind)!.story.beats;
  it('names the friend, warns of the fight, and ends it, in this order', () => {
    for (const kind of FRIENDS) {
      const level = chapterOf(kind), w = new World(level, () => 0.5), order: string[] = [], [x, z] = level.source.friend!.at;
      w.monsters.length = 0;
      w.time = 100;
      const m = place(w, kind, x, z, 0), now = () => { for (const b of beatsOf(kind)) if (b.id.startsWith(`${kind}-`) && !order.includes(b.id) && b.when(w)) order.push(b.id); };
      now();
      expect(order, kind).toEqual([]);
      m.bond!.met = w.time;
      now();
      m.bond!.roused = w.time - 4;
      now();
      Object.assign(m, { state: 'dead', timer: 2 });
      now();
      expect(order, kind).toEqual([`${kind}-found`, `${kind}-fight`, `${kind}-end`]);
      order.length = 0;
      Object.assign(m.bond!, { roused: -1, freed: true });
      now();
      expect(order, kind).toEqual([`${kind}-freed`]);
    }
  });

  it('has short options, and a text for every step that needs the use button', () => {
    for (const kind of FRIENDS) {
      const t = TALKS[kind], { use } = t;
      for (const { option } of options(kind, Object.keys(t.says))) expect(option.length).toBeLessThan(50);
      expect(Object.keys(use).sort()).toEqual(AID[kind].filter((s) => s !== 'wait' && s !== 'listen').sort());
    }
  });

  it('comes back to Oksana and the doctor only if Sapper has met them', () => {
    for (const [kind, chapter, id] of [['oksana', 'duga', 'after'], ['doctor', 'inside', 'foot']] as const) {
      const c = CHAPTERS.find((o) => o.id === chapter)!, plain = c.story.beats.find((b) => b.id === id)!, full = c.story.beats.find((b) => b.id === `${id}-${kind}`)!;
      expect(full.lines.length).toBeGreaterThan(plain.lines.length);
      expect(full.lines.filter((l) => !plain.lines.includes(l)).some((l) => l.who === 'VERA')).toBe(true);
      const freed = c.story.beats.find((b) => b.id === `${id}-${kind}-helped`)!;
      expect(freed.lines).not.toEqual(full.lines);
      const w = new World(levels[CHAPTERS.indexOf(c)], () => 0.5);
      Object.assign(w, { time: 99, reached: 9 });
      w.marks.artefact = 1;
      expect([plain.when(w), full.when(w)]).toEqual([true, false]);
      w.laid = [kind];
      expect([plain.when(w), full.when(w), freed.when(w)]).toEqual([false, true, false]);
      w.laid = [];
      w.helped = [kind];
      expect([plain.when(w), full.when(w), freed.when(w)]).toEqual([false, false, true]);
    }
  });
});
