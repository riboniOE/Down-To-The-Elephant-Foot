import type { LevelSource } from './city';
import { INSIDE, PLAN } from './inside';
import type { InsidePlan, Lamp, Prop, Room, Storey } from './rooms';
import type { Spot } from './shapes';

/**
 * The last defence: the rooms under the reactor from chapter "The Foot", on the day of today. The lamps of 1986 are out.
 * Places are written as in inside.ts; `C` is the floor under the reactor, `D` the one with the water and the Foot.
 */
const [, , UNDER, WATER] = PLAN.storeys;
const place = ([sx, sz]: Spot) => (x: number, z: number): Spot => [x + sx, z + sz];
export const C = place(UNDER.shift), D = place(WATER.shift);
/** Everything on these two floors. The rest of the building lies farther south, or farther west. */
const here = ([x, z]: Spot) => z < 29.5 && x > -20;

/** The passage behind the Foot, where stairs lead up now, to where the sky will be. */
const STAIRS: Room = { at: [32, 10, 40, 12], y: 6.4, top: 15, wall: 'burnt', floor: 'slab', stairs: { to: 11.2, along: 'x' } };
/** The corridor in front of the Foot is a little higher here, so that a helmet fits through on the way out as well. */
const water: Storey = { shift: WATER.shift, rooms: [...WATER.rooms.filter((r) => !(r.stairs && r.at[0] === 32)).map((r) => (r.at[0] === 22 && r.at[1] === -10 ? { ...r, top: 9.2 } : r)), STAIRS] };

const COLD: Lamp['color'] = [0.62, 0.86, 1], RED: Lamp['color'] = [1, 0.16, 0.08], PALE: Lamp['color'] = [0.62, 0.72, 0.78];
const lamp = (at: Spot, y: number, color: Lamp['color'], power: number, range: number, tube = false): Lamp => ({ at, y, color, power, range, when: 'both', tube });
/** What shines without current: emergency lamps of the dome above, and a rest of warmth in the melt. */
const LAMPS: Lamp[] = [
  // The green signs are out, like everything else that hung on the plant's own current.
  ...PLAN.lamps.filter((l) => here(l.at) && l.when !== 'then' && !(l.color[0] === 0.25 && l.color[1] === 1)).map((l): Lamp => ({ ...l, power: l.power * (l.tube ? 0.22 : 0.62) })),
  lamp(C(10, -4), 24, COLD, 2.6, 26), lamp(C(26, 6), 11.6, PALE, 0.8, 10), lamp(C(33, 13), 11.4, PALE, 0.7, 9), lamp(C(41, 23), 11.5, PALE, 0.8, 8),
  // A crack in the ceiling of the northern hall lets the light of the dome in.
  lamp(D(10, -12), 9.2, COLD, 1.9, 13), lamp(D(-3, 4), 8.4, PALE, 0.6, 9), lamp(D(-3, 15), 8.4, PALE, 0.6, 9), lamp(D(14, 22), 9.2, PALE, 1.1, 13), lamp(D(30, 25), 8.4, PALE, 0.7, 9),
  lamp(D(42, 24), 8.9, COLD, 1.1, 9), lamp(D(23, -3), 8.4, PALE, 0.7, 9), lamp(D(23, 8), 9.6, PALE, 1.4, 12), lamp(D(38, 11), 14, PALE, 0.7, 9), lamp(D(31, 11), 8.8, RED, 0.5, 6),
];

const p = (kind: Prop['kind'], at: Spot, turn = 0, size = 1): Prop => ({ kind, at, turn, size });
/** Things a man of the team can stand behind, and Sapper too. */
const PROPS: Prop[] = [
  ...PLAN.props.filter((o) => here(o.at)),
  p('rungs', D(45.6, 27), 1.571, 0.4), p('crates', C(17.4, -3), 0.4), p('crates', C(3, -6), 1.2), p('crates', D(5, -10), 0.2), p('crates', D(28.6, 5.4), 0.9), p('bedroll', D(20.6, 18), 0.3), p('bedroll', D(20.6, 19.6), 0.1),
];

/** Where the charges hang, one for each wave: under the reactor, in the steam corridors, and on the Foot. */
export const CHARGES: Spot[] = [C(13.6, -6), D(12, -12), D(21.6, 9.6)];
/** Where the people of the team come from, and where they run to when they have had enough. */
export const ROPES: Spot[] = [C(10, -8), D(16.6, -14), D(33, 11)];
/** The hall whose still water shows Sapper to themself. */
export const MIRROR = { from: D(2, -18), to: D(18, -6), at: D(10, -12) };
/** Where three of the expedition wait, and where they step to so that Sapper can pass. */
export const EXPEDITION: { at: Spot; aside: Spot }[] = [
  { at: D(8, 21), aside: D(8, 25.4) }, { at: D(13, 20.4), aside: D(12, 25.4) }, { at: D(18.6, 24), aside: D(18.4, 20.6) },
];
/** Where the six friends of Vera stand, made of light: on both sides of the corridor behind the flooded hall, and at the end on the stairs. */
export const SIX: Spot[] = [24.4, 26.4, 28.4, 30.4, 32.4, 34.4].map((x, i) => D(x, i % 2 ? 25.55 : 24.45));
export const ON_STAIRS: Spot[] = [32.8, 33.9, 35, 36.1, 37.2, 38.3].map((x, i) => D(x, i % 2 ? 11.65 : 10.35));
export const LADDER = D(45, 27), HOLE = C(42, 24), LIGHT = D(39, 11);

export const DEFENCE_PLAN: InsidePlan = {
  storeys: [UNDER, water], lamps: LAMPS, props: PROPS, ghosts: [], exits: [],
  links: [{ kind: 'climb', at: LADDER, r: 1.9, to: C(39.4, 24.6), from: 6, down: 9 }, { kind: 'drop', at: HOLE, r: 1.1, to: D(42, 24), from: 9, down: 6 }],
  deeper: [], out: LIGHT,
};

export const DEFENCE: LevelSource = {
  name: 'The Last Defence',
  act: 'defence',
  start: { at: D(23.4, 9.4), yaw: 0 },
  reactor: [10, 0], haze: 0x07090b, inside: DEFENCE_PLAN,
  perimeter: [], fences: [], plazas: [], sludge: [], cars: [], barrels: [],
  stage: () => 0, artefact: D(24, 6), button: true, carried: { power: 6, dose: 0 },
  // The wall behind the Foot. Nothing opens there.
  station: { corner: D(16, 6), along: D(16, 8) },
  anomalies: [], monsters: [], ambush: [], radiation: [], medkits: [], ammo: [], iodine: [], power: [],
  notes: [
    { at: C(28, 8.4), title: 'A lost pack of the team', text: 'Order: find the missing person. Second order: destroy the source. Signed: V.' },
    { at: D(20.4, 26.6), title: 'Scratched into the wall', text: 'Seven places to sleep. We kept yours.' },
  ],
  signs: INSIDE.signs.filter((s) => here(s.at)),
};
