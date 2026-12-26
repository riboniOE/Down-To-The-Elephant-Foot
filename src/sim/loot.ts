import { ARMS, WEAPONS, type WeaponId } from './weapons';
import { KITS } from './suit';
import type { Controls, Monster, World } from './world';

/**
 * Nothing lies about in the open. Whatever can be found is inside something that has to be opened, or on a body.
 * What is in there is decided by chance, at the moment it is opened for the first time.
 */

/** Ammunition for the weapons that do not shoot nails. `rounds` is a magazine for the pistol. */
export type Refill = 'rounds' | 'scrap' | 'charge' | 'jars';
export type Item = 'medkit' | 'iodine' | 'power' | 'ammo' | Refill | 'shield' | Exclude<WeaponId, 'eagle'>;
const FILLS: Record<'ammo' | Refill, WeaponId> = { rounds: 'eagle', ammo: 'gvozd', scrap: 'kuvalda', charge: 'groza', jars: 'samovar' };
const ITEMS: string[] = ['medkit', 'iodine', 'power', ...Object.keys(FILLS), ...WEAPONS.slice(1)];
export const isItem = (kind: string): kind is Item => ITEMS.includes(kind);
const isGun = (item: Item): item is Exclude<WeaponId, 'eagle'> => (WEAPONS as string[]).includes(item);

/** What can be searched. The first nine are furniture, then come vehicles and three kinds of bodies, and the last four always hold the same. */
export type Holder = 'chest' | 'crate' | 'toolbox' | 'cupboard' | 'locker' | 'drawers' | 'fridge' | 'wardrobe' | 'suitcase' | 'car' | 'bus' | 'truck' | 'engine' | 'wagon' | 'boat' | 'person' | 'creature' | 'volot' | 'case' | 'armour' | 'picnic' | 'tin';

/**
 * How likely each item is, in percent, when something is opened. Every item is rolled on its own. The same table, to read and
 * to change, is at https://claude.ai/artifact/3ZDN5KmbprGZaVzsutCa7x
 */
export const LOOT: Record<Exclude<Holder, 'case' | 'armour' | 'picnic' | 'tin'>, Partial<Record<Item, number>>> = {
  chest: { medkit: 70, iodine: 40, power: 10, rounds: 3, ammo: 5 },
  crate: { medkit: 5, rounds: 3, ammo: 50, scrap: 25, charge: 18, jars: 5, kuvalda: 2, groza: 1, samovar: 1 },
  toolbox: { medkit: 5, power: 60, ammo: 20, scrap: 15, charge: 20 },
  cupboard: { medkit: 25, iodine: 20, power: 15, ammo: 35, scrap: 15, charge: 5, jars: 2, kuvalda: 1 },
  locker: { medkit: 20, iodine: 15, power: 40, rounds: 2, ammo: 35, scrap: 20, charge: 20, jars: 3, kuvalda: 1, groza: 1 },
  drawers: { medkit: 10, iodine: 10, power: 5, rounds: 6, ammo: 20, scrap: 5, charge: 1, jars: 1 },
  fridge: { medkit: 5, iodine: 15, power: 5, jars: 5 },
  wardrobe: { medkit: 10, rounds: 12, ammo: 20, scrap: 10, kuvalda: 1 },
  suitcase: { medkit: 30, iodine: 15, rounds: 2, ammo: 5, charge: 1, jars: 1, groza: 1, samovar: 1 },
  car: { medkit: 15, iodine: 25, power: 20, rounds: 10, ammo: 30, scrap: 10, charge: 5, jars: 5, kuvalda: 2, groza: 1, samovar: 1 },
  bus: { medkit: 25, iodine: 10, power: 10, rounds: 1, ammo: 10, scrap: 5, charge: 5, jars: 2 },
  truck: { medkit: 20, iodine: 15, power: 15, rounds: 5, ammo: 40, scrap: 25, charge: 15, jars: 5, kuvalda: 2, groza: 1 },
  engine: { medkit: 40, iodine: 30, power: 25, rounds: 10, ammo: 5, scrap: 5, groza: 1, samovar: 1 },
  wagon: { medkit: 5, power: 20, ammo: 25, scrap: 25, charge: 20, jars: 5 },
  boat: { medkit: 5, power: 5, ammo: 25, scrap: 15 },
  person: { medkit: 20, iodine: 10, power: 15, rounds: 5, ammo: 40, scrap: 15, charge: 10, jars: 4, kuvalda: 4, groza: 2, samovar: 1 },
  creature: { medkit: 5, iodine: 3, power: 3, rounds: 1, ammo: 10, scrap: 6, charge: 3, jars: 1 },
  volot: { medkit: 100, iodine: 20, power: 30, rounds: 10, ammo: 100, scrap: 100, charge: 40, jars: 25, kuvalda: 15, groza: 13, samovar: 12 },
};
/** Every so many places it is a fallen person, and not a box. */
const FALLEN = 5;
/** What leaves nothing behind that could be searched: birds, imps that burst, ash, and people. */
const BARE: Monster['kind'][] = ['nav', 'anchutka', 'hag', 'guard'];

/** From how far away something is opened, and how far to the side of the view it may be, in radians. */
export const REACH = 2.7, ASIDE = 1.05;
/** For how many seconds a body that nobody has searched stays where it is, and when it begins to sink. */
const LIES = 150, SINKS = 11.9, LEFT = 30;

export interface Stash {
  kind: Holder;
  x: number; z: number; y: number; turn: number;
  /** Stands or sits against a wall. */
  wall: boolean;
  /** What is in it, or null until it has been opened. */
  loot: Item[] | null;
  /** Holds this for certain, and nothing else. */
  only?: Item;
  /** The same for more than one thing. */
  gifts?: Item[];
  /** The number of the creature, if this is its body, and since when it has been dead. */
  body?: number; since?: number;
  /** Where the car stands, if this is the boot of one. */
  car?: { x: number; z: number };
  /** Part of something solid that stands there anyway: a vehicle, or a cabinet that the plan of the house knows. */
  fixed?: boolean;
}

/** What kind of thing holds an item that a chapter puts somewhere. `n` is its number among all of them. */
function holderOf(item: Item, n: number, wall: boolean, place: 'house' | 'works' | 'open'): Holder {
  if (isGun(item)) return 'case';
  if (n % FALLEN === FALLEN - 1) return 'person';
  if (item === 'medkit' || item === 'iodine') return 'chest';
  if (wall && place === 'house' && (item === 'power' || n % 2)) return 'cupboard';
  if (wall && place === 'works' && (item === 'power' || n % 2)) return 'locker';
  return item === 'power' ? 'toolbox' : 'crate';
}

/** Half as wide as the widest thing that stands against a wall, and how much room it takes. */
const HALF = 0.55, DEEP = 0.3;

/** The nearest piece of wall that is flat, high and wide enough to put something in front of it. */
function wallNear({ terrain: t, level }: World, x: number, z: number, y: number): { x: number; z: number; turn: number } | null {
  let best: { x: number; z: number; turn: number } | null = null, near = 2.6;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, first = t.raycast(x, y + 1.7, z, Math.sin(a), 0, Math.cos(a), near);
    if (!first || Math.abs(first.ny) > 0.1) continue;
    const { nx, nz } = first, straight = t.raycast(x, y + 1.7, z, -nx, 0, -nz, near);
    if (!straight || straight.t < 0.35) continue;
    const flat = [0.3, 1, 1.7].every((h) => [-HALF, HALF].every((s) => {
      const hit = t.raycast(x - nz * s, y + h, z + nx * s, -nx, 0, -nz, near + 0.2);
      return hit && Math.abs(hit.t - straight.t) < 0.06;
    }));
    const d = straight.t - DEEP, at = { x: x - nx * d, z: z - nz * d, turn: Math.atan2(nx, nz) };
    // Nothing stands in the way of a door.
    const doors = [level.door, level.exit, ...(level.bars ?? []).map(({ outline: [p, q] }) => ({ x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2 }))];
    if (!flat || doors.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < 2.6) || Math.abs(t.floorAt(at.x, at.z, y) - y) > 0.12) continue;
    best = at;
    near = straight.t;
  }
  return best;
}

/** Puts something to open where a chapter wants an item to be found. */
export function stashFor(w: World, item: Item, { x, z, y, housed, sure }: { x: number; z: number; y: number; housed: boolean; sure?: boolean }, n: number): Stash {
  const wall = wallNear(w, x, z, y), place = housed ? 'house' : w.level.source.lockers ? 'works' : 'open', kind = sure ? holderOf(item, 0, false, 'open') : holderOf(item, n, !!wall, place);
  const at = wall ?? { x, z, turn: (n * 2.4) % 6.283 };
  return {
    kind, ...at, y: w.terrain.floorAt(at.x, at.z, y), wall: !!wall, loot: null,
    ...(sure || kind === 'case') && { only: item },
  };
}

/** How far behind the middle of a car its boot is. */
const BOOT = 2;
/** The boot of a car that stands at `x`, `z`. The nose points to minus z, so the boot opens the way it is turned. `only` is what the story has put in there. */
export function boot(w: World, x: number, z: number, turn: number, only?: Item): Stash {
  const at = { x: x + Math.sin(turn) * BOOT, z: z + Math.cos(turn) * BOOT };
  return { kind: 'car', ...at, y: w.terrain.floorAt(at.x, at.z), turn, wall: false, loot: null, car: { x, z }, ...only && { only } };
}

/** The body of something that has just died. */
export function bury(w: World, m: Monster): void {
  if (m.bond || BARE.includes(m.kind)) return;
  w.stashes.push({ kind: m.kind === 'volot' ? 'volot' : 'creature', x: m.x, z: m.z, y: m.y, turn: 0, wall: false, loot: null, body: m.id, since: w.time });
}

/** Something that belongs to a sight beside the road, and is already drawn there. */
export function lay(w: World, kind: 'armour' | 'picnic', only: Item, x: number, z: number): void {
  w.stashes.push({ kind, x, z, y: w.terrain.floorAt(x, z), turn: 0, wall: false, loot: null, only });
}

/** A biscuit tin on a table, from somebody who is grateful. `up` is the height of the table. */
export function thank(w: World, { at: [x, z], up, turn, holds }: Gift): void {
  w.stashes.push({ kind: 'tin', x, z, y: w.y + up, turn, wall: false, loot: null, gifts: [...holds] });
}
export interface Gift { at: [x: number, z: number]; up: number; turn: number; holds: Item[] }

const empty = (s: Stash) => s.loot?.length === 0;

/** What the use key would open, or the open one that it would empty. */
export function stashAt(w: World): Stash | null {
  if (w.act || w.trolley?.riding) return null;
  if (w.open) return w.open;
  let best: Stash | null = null, near = Infinity;
  for (const s of w.stashes) {
    const d = w.distance(s);
    if (d > REACH || empty(s) || Math.abs(s.y - w.y) > 1.6) continue;
    const off = Math.atan2(-(s.x - w.x), -(s.z - w.z)) - w.yaw, side = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
    // What lies at the feet is hard to look at.
    if (d > 1.1 && side > ASIDE) continue;
    // A gift comes before the furniture around it.
    const rank = d + side - (s.gifts ? 1.5 : 0);
    if (rank < near) { near = rank; best = s; }
  }
  return best;
}

/** Whether the player has any use for it right now. */
export function wanted(w: World, item: Item): boolean {
  const { suit, arms } = w;
  if (item === 'medkit') return suit.kits < KITS.most;
  if (item === 'iodine') return suit.rads >= 5;
  if (item === 'power') return suit.power <= 95;
  if (item in FILLS) { const gun = FILLS[item as keyof typeof FILLS]; return arms[gun].reserve < ARMS[gun].most; }
  return !isGun(item) || !arms[item].owned || arms[item].reserve < ARMS[item].most;
}

function gain(w: World, item: Item): void {
  const { suit, arms } = w;
  if (item === 'medkit') suit.kits = Math.min(KITS.most, suit.kits + 1);
  else if (item === 'iodine') suit.decontaminate(45);
  else if (item === 'power') suit.charge(60);
  else if (item === 'shield') suit.shield = 100;
  else if (isGun(item)) {
    const mine = arms[item], { magazine, found, most } = ARMS[item];
    mine.reserve = Math.min(most, mine.reserve + found);
    if (!mine.owned) { mine.owned = true; mine.magazine = magazine; w.take(item); }
  } else {
    const gun = FILLS[item];
    arms[gun].reserve = Math.min(ARMS[gun].most, arms[gun].reserve + ARMS[gun].box);
  }
  w.events.push({ type: 'pickup', kind: item });
}

/** Takes one thing out of what is open, if it is of any use. */
function takeOut(w: World, i: number): void {
  const loot = w.open?.loot, item = loot?.[i];
  if (!item || !wanted(w, item)) return;
  loot.splice(i, 1);
  gain(w, item);
  if (!loot.length) w.open = null;
}

/** The use key: opens something, and then empties it. What the player has no use for stays in there. */
export function search(w: World): void {
  const s = stashAt(w);
  if (!s) return;
  if (w.open) {
    for (let i = s.loot!.length - 1; i >= 0; i--) takeOut(w, i);
    w.open = null;
    return;
  }
  if (!s.loot) {
    s.loot = s.gifts ? [...s.gifts] : s.only ? [s.only] : (Object.entries(LOOT[s.kind as keyof typeof LOOT]) as [Item, number][]).filter(([, chance]) => w.random() * 100 < chance).map(([item]) => item);
  }
  if (s.loot.length) w.open = s;
  w.events.push({ type: 'search', holder: s.kind, empty: !s.loot.length });
}

/** While something is open: the number keys take single things, and walking away or shooting closes it. */
export function rummage(w: World, c: Controls): Controls {
  const s = w.open;
  if (!s) return c;
  if (w.distance(s) > REACH + 0.6 || c.fire || c.bolt) { w.open = null; return c; }
  if (c.pick) takeOut(w, c.pick - 1);
  return { ...c, pick: 0 };
}

/** Bodies wait for whoever wants to search them, but not for ever. */
export function updateBodies(w: World): void {
  w.stashes = w.stashes.filter((s) => {
    if (s.body === undefined) return true;
    const m = w.monsters.find((o) => o.id === s.body);
    if (!m) return false;
    // Nobody should see it go: it waits until the player has left.
    if (s !== w.open && w.time - s.since! > LIES && w.distance(m) > LEFT) return false;
    Object.assign(s, { x: m.x, z: m.z, y: m.y });
    m.timer = Math.min(m.timer, SINKS);
    return true;
  });
}
