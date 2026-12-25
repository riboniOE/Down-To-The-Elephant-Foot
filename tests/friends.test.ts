import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity, type Level } from '../src/level/city';
import { DOCTOR, FRIENDS, friendOf, found, fights, MARKO, NINA, over, PAVEL, PERSON, place, recorder, TARAS, type Friend } from '../src/sim/friends';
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
  it('lasts until the player comes close, shoots, or has waited long enough', () => {
    const near = meet();
    near.w.z = near.m.z + 5;
    expect(what(run(near.w, 0.5))).toContain('roused');
    const shot = meet();
    shot.w.z = shot.m.z + 20;
    run(shot.w, 0.3, aim(shot.w, shot.m));
    run(shot.w, 0.3, { ...aim(shot.w, shot.m), fire: true });
    expect(shot.m.bond!.roused).toBeGreaterThan(0);
    const long = meet();
    long.w.z = long.m.z + 20;
    expect(what(run(long.w, 19))).toContain('roused');
  });
  it('starts again after a checkpoint, for whoever is still there', () => {
    const { w, m } = meet();
    w.z = m.z + 5;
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
    }
  });

  it('comes back to Oksana and the doctor only if Sapper has met them', () => {
    for (const [kind, chapter, id] of [['oksana', 'duga', 'after'], ['doctor', 'inside', 'foot']] as const) {
      const c = CHAPTERS.find((o) => o.id === chapter)!, plain = c.story.beats.find((b) => b.id === id)!, full = c.story.beats.find((b) => b.id === `${id}-${kind}`)!;
      expect(full.lines.length).toBeGreaterThan(plain.lines.length);
      expect(full.lines.filter((l) => !plain.lines.includes(l)).some((l) => l.who === 'VERA')).toBe(true);
      const w = new World(levels[CHAPTERS.indexOf(c)], () => 0.5);
      Object.assign(w, { time: 99, reached: 9 });
      w.marks.artefact = 1;
      expect([plain.when(w), full.when(w)]).toEqual([true, false]);
      w.laid = [kind];
      expect([plain.when(w), full.when(w)]).toEqual([false, true]);
    }
  });
});
