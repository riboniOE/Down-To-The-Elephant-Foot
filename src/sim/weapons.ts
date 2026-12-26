/** What the player can carry, in the order of the number keys. */
export type WeaponId = 'eagle' | 'gvozd' | 'kuvalda' | 'groza' | 'samovar' | 'skatert';
export const WEAPONS: WeaponId[] = ['eagle', 'gvozd', 'kuvalda', 'groza', 'samovar', 'skatert'];

export interface Weapon {
  name: string;
  /** What it shoots, for messages. */
  ammo: string;
  magazine: number;
  /** Seconds between shots, and for a reload. */
  delay: number;
  reload: number;
  /** For each slug, pellet or spark. */
  damage: number;
  /** How far the noise carries, in metres. */
  loud: number;
  /** Shots that lie beside the weapon, that come in one box, and that fit in the pouches. */
  found: number;
  box: number;
  most: number;
}

export const ARMS: Record<WeaponId, Weapon> = {
  /** The hero's own pistol, brought from home in America. It hits hard, and there is next to nothing here to load it with: `found` is the one spare magazine. */
  eagle: { name: 'Desert Eagle', ammo: 'pistol rounds', magazine: 7, delay: 0.45, reload: 1.6, damage: 80, loud: 34, found: 7, box: 7, most: 21 },
  /** Drives nails with magnets. Exact at any distance. */
  gvozd: { name: 'Gvozd coil rifle', ammo: 'nails', magazine: 10, delay: 0.34, reload: 1.5, damage: 36, loud: 26, found: 60, box: 24, most: 300 },
  /** Two pipes full of scrap metal. Up close it ends the small ones at once and the bigger ones with a second shot. Useless far away. */
  kuvalda: { name: 'Kuvalda scatter gun', ammo: 'scrap shells', magazine: 4, delay: 0.8, reload: 1.9, damage: 11, loud: 30, found: 12, box: 8, most: 48 },
  /** Lightning that looks for its own way, and jumps from one creature to the next. */
  groza: { name: 'Groza arc thrower', ammo: 'charge', magazine: 45, delay: 0.11, reload: 2.1, damage: 11, loud: 16, found: 90, box: 60, most: 270 },
  /** Throws an anomaly in a jar. The strongest of all, because jars are rare. */
  samovar: { name: 'Samovar jar thrower', ammo: 'jars', magazine: 1, delay: 0.5, reload: 1.5, damage: 450, loud: 14, found: 3, box: 2, most: 8 },
  /** Left behind by somebody who is not from here. It needs nothing, and lays itself again, so it hits less hard than a jar. */
  skatert: { name: 'Skatert', ammo: 'folds', magazine: 3, delay: 0.95, reload: 1, damage: 170, loud: 0, found: 0, box: 0, most: 0 },
};

export const PELLETS = 9;
/** How far a pellet strays, and between which distances it loses its force. */
export const SCATTER = { angle: 0.075, near: 7, far: 26 };
/** How far the lightning reaches, how far beside the sights, and how it jumps on. */
export const ARC = { reach: 15, angle: 0.24, jump: 6.5, jumps: 3, loss: 0.65 };
/** The anomaly from a jar: how long it stays open, how far it pulls, and how far it crushes. */
export const JAR = { speed: 19, open: 1.15, pull: 7, strength: 8.5, crush: 3.4, self: 45 };

/** The Skatert folds away whatever stands in one line: how far, how wide, and seconds until it has laid itself once more. */
export const FOLD = { reach: 60, wide: 0.35, again: 9 };

/** Something that flew, and where it ended. */
export type Point = { x: number; y: number; z: number };
export interface Trace { to: Point; hit: 'wall' | 'monster' | 'none'; normal: Point }

/** A jar in the air, or the anomaly that came out of it. */
export interface Jar extends Point { id: number; vx: number; vy: number; vz: number; open: boolean; timer: number }

export type Belt = Record<WeaponId, { owned: boolean; magazine: number; reserve: number }>;
export function belt(owned: readonly WeaponId[]): Belt {
  return Object.fromEntries(WEAPONS.map((id) => {
    const has = owned.includes(id), { magazine, found } = ARMS[id];
    return [id, { owned: has, magazine: has ? magazine : 0, reserve: has ? found : 0 }];
  })) as Belt;
}
