/**
 * The buildings of Pripyat that can be walked into. Their outlines and places come from the map. The rooms follow what
 * is known about the real buildings, but their sizes, the stairs and everything that lies about are our own guess.
 *
 * A place in here is [u, v]: metres along the front and metres into the building. See houses.ts.
 */
import type { Furnishing, Furniture, FurnitureKind, HousePlan, Opening, Stairs, Thing } from './houses';
import type { Prism, Spot } from './shapes';

const WHITE: Prism['tint'] = [1.4, 1.4, 1.34];

/** Windows (or other holes) in a row on one wall: `on` is the line v = at or u = at. */
const row = (on: 'u' | 'v', at: number, from: number, to: number, step: number, wide: number, low = 0.95, high = 2.6, kind: Opening['kind'] = 'window'): Opening[] => {
  const out: Opening[] = [];
  for (let c = from; c <= to + 0.01; c += step) out.push({ at: on === 'v' ? [c, at] : [at, c], wide, low, high, kind });
  return out;
};
const door = (u: number, v: number, wide = 2, high = 2.4): Opening => ({ at: [u, v], wide, high, kind: 'door' });
const gap = (u: number, v: number, wide: number, high?: number): Opening => ({ at: [u, v], wide, high, kind: 'gap' });
const put = (kind: FurnitureKind, u: number, v: number, turn = 0, size?: number, more: Partial<Furniture> = {}): Furniture => ({ kind, at: [u, v], turn, size, ...more });
/** The same thing many times over, on a grid. A few are missing or have been moved. */
const grid = (kind: FurnitureKind, us: number[], vs: number[], turn = 0, size?: number): Furniture[] =>
  us.flatMap((u, i) => vs.flatMap((v, k) => {
    const n = Math.abs(Math.sin(u * 12.9 + v * 78.2 + i * 3 + k)) * 9137 % 1;
    return n < 0.12 ? [] : [put(kind, u, v, turn + (n > 0.75 ? (n - 0.87) * 1.6 : 0), size)];
  }));
const thing = (kind: string, floor: number, u: number, v: number, title?: string, text?: string): Thing => ({ kind, floor, at: [u, v], title, text });
/** Two flights beside each other, with a landing at both ends. The first goes up along v. */
const flight = (u0: number, v0: number, wide: number, long: number, even: boolean): Stairs =>
  (even ? { at: [u0, v0, u0 + wide, v0 + long], up: 'v+' } : { at: [u0 + wide, v0, u0 + 2 * wide, v0 + long], up: 'v-' });
const frame = (corner: Spot, [ux, uz]: Spot) => ({ corner, along: [corner[0] + ux * 40, corner[1] + uz * 40] as Spot });

/** Hospital MSCh-126. Its end block held the outpatient clinic and the maternity ward. */
const HOSPITAL: HousePlan = {
  name: 'Hospital', ...frame([587.2, 116.9], [1, 0]), instead: [776890387, 783440881],
  storey: 3.4, ceiling: 3, lowest: -1, skin: 'ribs', tint: [1.3, 1.3, 1.26], parapet: 1,
  mass: [
    { at: [32, 75, 47, 110], high: 17, skin: 'office', tint: [1.2, 1.2, 1.16] },
    { at: [32, 146, 47, 178], high: 17, skin: 'office', tint: [1.2, 1.2, 1.16] },
    { at: [32, 110, 47, 146], low: 10.2, high: 17, skin: 'office', tint: [1.2, 1.2, 1.16] },
    { at: [41, 121, 47, 133], low: 17, high: 19.8, skin: 'concrete' },
  ],
  signs: [
    { lines: ['ЗДОРОВ’Я НАРОДУ — БАГАТСТВО КРАЇНИ'], at: [31.6, 128], y: 18.4, width: 60, height: 2.4, turn: -Math.PI / 2, dark: true },
    { lines: ['МЕДСАНЧАСТИНА 126'], at: [26.7, 128], y: 3.5, width: 9, height: 0.8, turn: -Math.PI / 2, dark: true },
  ],
  floors: [
    {
      // The cellar. The clothes of the first firemen really lie in one, and really are too hot to go near.
      rooms: [
        { at: [41, 122, 47, 135], wall: 'raw', floor: 'raw', dim: 0.09 },
        { at: [33, 122, 41, 135], wall: 'raw', floor: 'raw', dim: 0.09 },
        { at: [33, 111, 41, 122], wall: 'raw', floor: 'raw', dim: 0.09 },
      ],
      openings: [door(41, 124, 2, 2.6), door(37, 122, 3)],
      stairs: [flight(41, 125, 3, 7, true)],
      furniture: [
        ...grid('gear', [34.4, 35.8, 37.2, 38.6], [112.4, 113.8, 115.4], 0.4), put('gear', 39.5, 117, 1), put('pipes', 37, 134.4, 0), put('pipes', 33.6, 128, Math.PI / 2),
        put('rubble', 34.8, 132.4, 0, 0.8), put('cabinet', 40.4, 119, -Math.PI / 2), put('lamp', 44, 123.4), put('notice', 37, 122.3, Math.PI, 1, { up: 1.8, text: 'РАДІАЦІЯ' }),
      ],
    },
    {
      rooms: [
        { at: [27, 112, 32, 144], wall: 'whitewash', floor: 'tiles' },
        { at: [32, 122, 41, 134], wall: 'blue', floor: 'tiles', group: 'lobby' },
        { at: [38, 110, 41, 122], wall: 'blue', floor: 'lino', group: 'lobby' }, { at: [38, 134, 41, 146], wall: 'blue', floor: 'lino', group: 'lobby' },
        { at: [41, 122, 47, 135], wall: 'paint', floor: 'tiles' },
        { at: [32, 110, 38, 122], wall: 'whitewash', floor: 'lino' }, { at: [32, 134, 38, 146], wall: 'whitewash', floor: 'lino' },
        { at: [41, 110, 47, 122], wall: 'whitewash', floor: 'tiles' }, { at: [41, 135, 47, 146], wall: 'whitewash', floor: 'tiles' },
      ],
      openings: [
        door(27, 128, 4), ...row('u', 27, 114, 122, 4, 3.2, 0.5, 2.7), ...row('u', 27, 134, 142, 4, 3.2, 0.5, 2.7),
        gap(32, 128, 6, 2.7), gap(41, 128.5, 11, 2.7), door(38, 116), door(38, 140), door(41, 114), door(41, 140),
        ...row('u', 47, 112, 120, 4, 2.4), ...row('u', 47, 138, 144, 4, 2.4), ...row('u', 47, 124, 132, 4, 2),
      ],
      stairs: [flight(41, 125, 3, 7, false)],
      furniture: [
        put('counter', 34, 131.5, 0, 1.4), put('gurney', 38.6, 119, 0), put('gurney', 30, 118, 1.2), put('cabinet', 32.5, 112, Math.PI / 2), put('desk', 35, 118, 0), put('chair', 35, 119.4, Math.PI),
        ...grid('bed', [33.2], [136, 138.6, 141.2, 144], -Math.PI / 2), ...grid('chair', [27.9], [131, 132, 133, 135, 136], -Math.PI / 2), put('rubble', 46, 111.5, 0, 0.7), put('bath', 45.8, 144.6, 0), put('bath', 43.6, 144.6, 0),
        put('exit', 32.3, 128, -Math.PI / 2, 1, { up: 2.35 }), put('papers', 36, 126), put('papers', 40, 138), put('fallen', 45, 118.6, 0.3), put('notice', 33.6, 122.2, Math.PI, 1, { up: 1.7, text: 'РЕЄСТРАТУРА' }),
      ],
    },
    {
      rooms: [
        { at: [38, 110, 41, 146], wall: 'blue', floor: 'lino' }, { at: [41, 122, 47, 135], wall: 'paint', floor: 'tiles' },
        ...[110, 119, 128, 137].map((v) => ({ at: [32, v, 38, v + 9] as [number, number, number, number], wall: 'whitewash' as const, floor: 'lino' as const })),
        { at: [41, 110, 47, 122], wall: 'rose', floor: 'lino' }, { at: [41, 135, 47, 146], wall: 'tiles', floor: 'tiles' },
      ],
      openings: [
        gap(41, 128.5, 11, 2.7), ...[114, 124, 132, 141].map((v) => door(38, v)), door(41, 116), door(41, 140), ...row('u', 32, 112, 144, 4, 2.6), ...row('u', 47, 112, 120, 4, 2.6), ...row('u', 47, 124, 132, 4, 2), ...row('u', 47, 138, 144, 4, 2.4),
        ...row('v', 146, 39, 39, 1, 1.6), ...row('v', 110, 39, 39, 1, 1.6),
      ],
      stairs: [flight(41, 125, 3, 7, true)],
      furniture: [
        ...grid('bed', [33.2], [111.4, 113.8, 116.4, 120.6, 125.4, 129.4, 134.6, 138.4, 144.2], -Math.PI / 2), ...grid('cot', [46, 44.2], [111, 112.6, 118.6, 120.4], 0),
        put('gurney', 40.4, 121, 0), put('cabinet', 37.4, 122.2, -Math.PI / 2), put('chair', 39, 143, 0.8), put('rubble', 39.4, 112, 0, 0.6), put('bath', 45.8, 137, 0), put('papers', 39.5, 135), put('tree', 36, 144.6, 0, 0.6),
      ],
    },
    {
      rooms: [
        { at: [38, 110, 41, 146], wall: 'paint', floor: 'lino' }, { at: [41, 122, 47, 135], wall: 'paint', floor: 'tiles' },
        { at: [32, 110, 38, 124], wall: 'tiles', floor: 'tiles' }, { at: [32, 124, 38, 146], wall: 'whitewash', floor: 'lino' },
        { at: [41, 110, 47, 122], wall: 'whitewash', floor: 'lino' }, { at: [41, 135, 47, 146], wall: 'whitewash', floor: 'lino' },
      ],
      openings: [
        gap(41, 128.5, 11, 2.7), door(38, 120), door(38, 128), door(41, 114), door(41, 140), ...row('u', 32, 112, 144, 4, 2.6), ...row('u', 47, 112, 120, 4, 2.6), ...row('u', 47, 124, 132, 4, 2), ...row('u', 47, 138, 144, 4, 2.4),
        ...row('v', 146, 39, 39, 1, 1.6), ...row('v', 110, 39, 39, 1, 1.6),
      ],
      furniture: [
        // The operating theatre, with its round lamp.
        put('gurney', 35, 114.6, 0), put('lamp', 35, 114.6, 0, 2), put('cabinet', 32.6, 111.4, Math.PI / 2), put('machine', 37, 111, Math.PI), put('cabinet', 32.6, 118, Math.PI / 2),
        ...grid('bed', [33.2], [126, 128.6, 131.4, 134, 137, 140, 143], -Math.PI / 2), ...grid('desk', [45], [112, 117.4], Math.PI / 2), put('fallen', 39.5, 144.6, 0.4), put('papers', 39.5, 117), put('lockers', 44, 145.4, 0),
      ],
    },
  ],
  rays: [{ floor: 0, at: [36.6, 114], radius: 11, rate: 14 }],
  things: [
    thing('beacon', 3, 35, 121.6, 'Hospital'),
    thing('medkit', 1, 36.6, 111.4), thing('medkit', 2, 45, 144.6), thing('iodine', 1, 45.6, 136.6), thing('iodine', 0, 40, 129.6), thing('ammo', 2, 36.6, 118), thing('ammo', 3, 46, 120), thing('power', 0, 34, 118.6),
    thing('monster', 1, 39.5, 143.6), thing('monster', 2, 39.5, 113.6), thing('monster', 3, 35, 142), thing('kikimora', 3, 44, 116), thing('anchutka', 1, 44, 112.4), thing('anchutka', 1, 45.4, 113.6), thing('anchutka', 1, 43, 113), thing('scrap', 1, 46, 134),
    thing('note', 1, 30, 124, 'Night register, 26 April', 'From three in the morning they came by ambulance, and they walked in on their own feet, joking. We took off their clothes and carried them to the cellar. '
      + 'My hands were red for a month. Do not go down there. If you must, count to ten and come up.'),
    thing('note', 0, 39.4, 124, 'Chalk on the cellar wall', 'Boots, jackets, helmets. They put out the fire. Leave these where they lie.'),
  ],
};

/** Café Pripyat above the river port, known for its wall of coloured glass. */
const CAFE: HousePlan = {
  name: 'Café Pripyat', ...frame([545.2, -149.8], [0.9498, 0.313]), instead: [209878496], storey: 4.4, ceiling: 4, skin: 'ribs', tint: [1.3, 1.24, 1.12], raise: 0.35, breaks: [{ floor: 0, at: [10, 8], r: 1.9 }],
  mass: [{ at: [0, 10, 3, 18], high: 3.4, skin: 'brick' }],
  signs: [
    { lines: ['КАФЕ ПРИП’ЯТЬ'], at: [10.5, -0.3], y: 4.9, width: 10, height: 1, turn: 0, dark: true, italic: true },
  ],
  floors: [{
    rooms: [{ at: [3, 0, 18, 17], wall: 'plaster', floor: 'stone' }, { at: [3, 17, 11, 26], wall: 'tiles', floor: 'tiles' }, { at: [11, 17, 18, 26], wall: 'plaster', floor: 'stone' }],
    openings: [door(10, 0, 4, 2.8), ...row('v', 0, 5, 5, 1, 3, 0.4, 3.4), ...row('v', 0, 15, 15, 1, 3, 0.4, 3.4), ...row('u', 18, 2, 14, 3, 2.6, 0.3, 3.7), door(7, 17), door(15, 17, 3), ...row('v', 26, 14.5, 14.5, 1, 5, 0.3, 3.6), ...row('u', 18, 19, 25, 3, 2.6, 0.3, 3.6), ...row('u', 3, 21, 24, 3, 2, 1.2, 2.6), door(3, 5, 2)],
    furniture: [
      ...[2, 5, 8, 11, 14].map((v, i) => put('glasswork', 18, v, Math.PI / 2, i, { up: 0.3 })), put('counter', 5.5, 13.6, 0, 1.2), ...grid('table', [7, 12, 15.4], [4, 8.6, 12], 0.2), ...grid('chair', [8.6, 13.4], [4, 8.6, 12], 1.3),
      put('column', 10.5, 5.5), put('column', 10.5, 12.4), put('machine', 3.8, 9.4, Math.PI / 2), put('rubble', 16.4, 24.4, 0, 0.8), put('shelf', 4, 25.4, 0, 0.7), put('counter', 8.6, 22.6, 0, 0.8), put('papers', 12, 7),
    ],
  }],
  things: [
    thing('medkit', 0, 4.4, 15.8), thing('ammo', 0, 16.6, 19), thing('monster', 0, 14, 22.6),
    thing('note', 0, 13.8, 2, 'Menu of the river café', 'Someone has written on the back: the coloured glass still sings when the wind comes off the water. Same note as the posts. Same note as everything.'),
  ],
};

/** The cinema Prometheus. */
const CINEMA: HousePlan = {
  name: 'Prometheus', ...frame([299.6, -119.9], [0.8266, -0.5628]), instead: [84141486], storey: 4.4, ceiling: 4, skin: 'ribs', tint: WHITE, raise: 0.3,
  mass: [{ at: [9, 0, 40, 8], low: 4.4, high: 5.6, skin: 'ribs', tint: WHITE }],
  signs: [
    { lines: ['КІНОТЕАТР ПРОМЕТЕЙ'], at: [24, -0.4], y: 6.5, width: 20, height: 1.7, turn: 0, dark: true, ink: '#7c2418' },
  ],
  floors: [{
    rooms: [
      { at: [9, 0, 40, 8], wall: 'stone', floor: 'stone' },
      { at: [0, 8, 30, 26], wall: 'wood', floor: 'wood', high: 8.4, floorAt: [-1.8, 0, 'u'], dim: 0.2 },
      { at: [30, 8, 40, 26], wall: 'plaster', floor: 'stone' }, { at: [30, 26, 40, 38], wall: 'paint', floor: 'lino' },
    ],
    openings: [
      ...[14, 20, 26, 32].map((u) => door(u, 0, 3, 2.8)), ...row('v', 0, 17, 29, 6, 2.4, 0.4, 3.4), ...row('v', 0, 36.6, 36.6, 1, 4, 0.4, 3.4), ...row('u', 40, 3, 23, 5, 3.4, 0.5, 3.2),
      door(27, 8, 3), gap(35, 8, 6, 3.2), door(30, 20, 3), door(35, 26), door(0, 22), ...row('u', 40, 29, 35, 3, 2, 1, 2.8),
    ],
    furniture: [
      put('screen', 0.5, 17, -Math.PI / 2, 1, { up: 1 }), ...[5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25].flatMap((u) => [put('seats', u, 13.4, Math.PI / 2), ...(u === 13 || u === 19 ? [] : [put('seats', u, 20.4, Math.PI / 2)])]),
      put('counter', 12, 6.6, 0, 1.2), put('column', 18, 4), put('column', 24, 4), put('column', 30, 4), put('chair', 33, 24, 0.4), put('chair', 34.4, 24.2, -0.5), put('machine', 39, 28, Math.PI / 2), put('table', 36, 35, 0.3), put('lockers', 32, 37.4, 0),
      put('rubble', 38.4, 15, 0, 0.9), put('fallen', 3, 10.4, 0.4), put('notice', 15, 7.8, 0, 1.4, { up: 1.9, text: 'ПРОМЕТЕЙ' }), put('papers', 22, 5), put('exit', 1, 22, -Math.PI / 2, 1, { up: 3.2 }), put('planter', 38, 2),
    ],
  }],
  things: [
    thing('beacon', 0, 2.4, 17, 'Prometheus'), thing('ammo', 0, 38.6, 36), thing('medkit', 0, 31.4, 25), thing('power', 0, 10.4, 1.4), thing('monster', 0, 8, 17), thing('monster', 0, 36, 31), thing('anchutka', 0, 12, 17), thing('anchutka', 0, 14, 16.6), thing('anchutka', 0, 16, 17.4), thing('anchutka', 0, 10, 16.4), thing('scrap', 0, 28.6, 24.6),
    thing('note', 0, 28.6, 9.6, 'Ticket stub, 27 April 1986', 'Film cancelled. Buses instead. On the back, in another hand and much newer: the screen shows something when all seven posts hum. Do not wait to see what.'),
  ],
};

/** The music school. A mosaic covers its front, and a grand piano still stands on its stage. */
const MUSIC: HousePlan = {
  name: 'Music school', ...frame([260.4, -101.2], [0.8219, -0.5697]), instead: [84141772], storey: 3.8, ceiling: 3.4, skin: 'concrete', tint: [1.25, 1.2, 1.1], raise: 0.25,
  mass: [{ at: [13, 0, 38, 20], low: 3.8, high: 7.6, skin: 'office', tint: [1.2, 1.18, 1.1] }],
  signs: [
    { lines: ['МУЗИЧНА ШКОЛА'], at: [25.5, -0.4], y: 3.5, width: 8, height: 0.7, turn: 0, dark: true },
  ],
  floors: [{
    rooms: [
      { at: [13, 0, 38, 9], wall: 'stone', floor: 'stone' }, { at: [13, 9, 23, 20], wall: 'plaster', floor: 'parquet' }, { at: [23, 9, 30, 20], wall: 'rose', floor: 'parquet' }, { at: [30, 9, 38, 20], wall: 'blue', floor: 'parquet' },
      { at: [16, 20, 21, 26], wall: 'plaster', floor: 'parquet' }, { at: [0, 26, 24, 46], wall: 'wood', floor: 'parquet', high: 7 },
    ],
    openings: [door(25, 0, 4, 2.8), ...row('v', 0, 16, 16, 1, 3), ...row('v', 0, 35, 35, 1, 3), door(18, 9, 3), door(26, 9), door(34, 9), door(18, 20, 3), door(18, 26, 3), ...row('u', 38, 3, 17, 4, 2.6), ...row('u', 13, 3, 17, 5, 2.4),
      ...row('v', 20, 26, 35, 4.5, 2.4), ...row('u', 0, 29, 44, 5, 3, 1, 5), ...row('u', 24, 29, 44, 5, 3, 1, 5), door(12, 46, 3)],
    furniture: [
      put('piano', 12, 41, 0.5, 1.2), put('chair', 13, 39.2, 0.4), ...[30, 32, 34].flatMap((v) => [put('seats', 6.5, v, Math.PI), put('seats', 18, v, Math.PI)]), put('piano', 28, 12, 1.6), put('cabinet', 37.4, 18, -Math.PI / 2), put('chair', 35, 13, 0.4), put('chair', 33, 15, 2),
      put('papers', 12, 37), put('papers', 20, 14), put('rubble', 22, 44.4, 0, 0.8), put('shelf', 14, 19.4, 0, 0.7), put('column', 19, 4.5), put('column', 31, 4.5),
      put('mural', 25.5, -0.24, 0, 2, { up: 3.9 }),
    ],
  }],
  things: [
    thing('medkit', 0, 36, 18.6), thing('ammo', 0, 1.6, 44), thing('monster', 0, 6, 38), thing('iodine', 0, 24.4, 18.6),
    thing('note', 0, 10, 43.4, 'Sheet music', 'All the notes are crossed out except one, which is written again and again to the end of the last page.'),
  ],
};

/** Hotel Polissya. Birches really grow on its top floor. */
const wellOf = (n: number): Stairs => flight(46, 22, 3, 7, n % 2 === 0);
const HOTEL: HousePlan = {
  name: 'Hotel Polissya', ...frame([71.6, -4.7], [0.8247, -0.5656]), instead: [357266685, 205936235], storey: 3.3, ceiling: 2.95, skin: 'ribs', tint: [1.35, 1.35, 1.3], parapet: 1.05, raise: 0.3,
  mass: [
    ...([[38, 0, 44, 51], [44, 0, 46, 18], [44, 33, 46, 51], [46, 0, 52, 18], [46, 33, 52, 51]] as [number, number, number, number][]).map((at) => ({ at, low: 3.3, high: 19.8, skin: 'office' as const, tint: [1.25, 1.25, 1.2] as Prism['tint'] })),
  ],
  floors: [
    {
      rooms: [
        { at: [0, 4, 38, 20], wall: 'stone', floor: 'stone', high: 4 }, { at: [38, 0, 52, 18], wall: 'wood', floor: 'stone' }, { at: [38, 18, 46, 33], wall: 'wood', floor: 'stone' },
        { at: [46, 18, 52, 33], wall: 'paint', floor: 'stone' }, { at: [38, 33, 52, 51], wall: 'paint', floor: 'tiles' },
      ],
      openings: [
        door(20, 4, 5, 2.8), ...row('v', 4, 3, 15, 4, 3.4, 0.3, 3.2), ...row('v', 4, 26, 34, 4, 3.4, 0.3, 3.2), gap(38, 11, 8, 2.7), gap(44, 18, 10, 2.7), gap(46, 25.5, 12, 2.7), door(42, 33, 3), ...row('v', 0, 41, 49, 4, 3, 0.4, 2.7),
        ...row('u', 52, 3, 15, 4, 2.6), ...row('u', 52, 36, 48, 4, 2.6), ...row('v', 20, 4, 34, 5, 3, 0.9, 3), ...row('u', 52, 20, 31, 5.5, 2),
      ],
      stairs: [wellOf(0)],
      furniture: [
        put('counter', 32, 17.4, 0, 1.6), ...[6, 13, 20, 27].map((u) => put('column', u, 12)), put('chair', 9, 8, 0.4), put('chair', 11, 8.4, -0.4), put('table', 10, 9.8), put('planter', 3, 18), put('planter', 25, 18.6), put('clock', 32, 19.7, 0, 1, { up: 2.2 }),
        put('rubble', 4, 6.4, 0, 0.9), put('fallen', 49, 6, 0.5), ...grid('table', [40.6, 45, 49.4], [36.4, 40.6, 45], 0.2), ...grid('chair', [42, 46.6], [36.4, 40.6, 45], 1.2), put('exit', 45.9, 25.4, Math.PI / 2, 1, { up: 2.4, text: 'СХОДИ' }), put('papers', 30, 14), put('tree', 23, 17.8, 0, 0.7),
      ],
    },
    ...[1, 2, 3, 4, 5].map((n) => ({
      rooms: [{ at: [46, 18, 52, 33] as [number, number, number, number], wall: (n % 2 ? 'blue' : 'paint') as 'blue' | 'paint', floor: 'lino' as const }, { at: [44, 18, 46, 33] as [number, number, number, number], wall: 'rose' as const, floor: 'lino' as const }],
      openings: [gap(46, 25.5, 12, 2.6), ...row('u', 52, 20, 31, 5.5, 2)],
      stairs: [wellOf(n)],
      furniture: [put('notice', 44.15, 25.5, -Math.PI / 2, 1, { up: 1.7, text: `${n + 1} ПОВЕРХ` }), ...(n % 2 ? [put('papers', 45, 21), put('chair', 45, 31.6, 2)] : [put('rubble', 45, 19, 0, 0.6)])],
    })),
    {
      rooms: [
        { at: [38, 0, 52, 18], wall: 'plaster', floor: 'raw' }, { at: [38, 18, 46, 33], wall: 'plaster', floor: 'raw' }, { at: [46, 18, 52, 33], wall: 'paint', floor: 'lino' },
        { at: [38, 33, 44, 51], wall: 'rose', floor: 'parquet' }, { at: [44, 33, 46, 51], wall: 'paint', floor: 'lino' }, { at: [46, 33, 52, 42], wall: 'blue', floor: 'parquet' }, { at: [46, 42, 52, 51], wall: 'rose', floor: 'parquet' },
      ],
      openings: [
        gap(42, 18, 7), gap(46, 25.5, 12, 2.6), door(45, 33, 1.7), door(44, 38), door(46, 39), door(46, 45), ...row('v', 0, 40, 50, 3.3, 2.8, 0.7, 2.7), ...row('u', 38, 2, 30, 4, 3, 0.7, 2.7), ...row('u', 52, 2, 14, 4, 3, 0.7, 2.7), ...row('u', 52, 20, 31, 5.5, 2),
        ...row('u', 38, 36, 48, 4, 2.6), ...row('u', 52, 36, 48, 4, 2.6), ...row('v', 51, 41, 49, 4, 2.2),
      ],
      stairs: [wellOf(6)],
      furniture: [
        put('tree', 41, 5, 0, 0.75), put('tree', 48.6, 8.4, 1, 0.65), put('tree', 41.6, 13.4, 2, 0.7), put('tree', 40, 22, 2, 0.6), put('rubble', 49.6, 14.6, 0, 1), put('rubble', 40, 29.4, 0, 0.8), put('column', 45, 6), put('column', 45, 13),
        put('bed', 39.2, 35.4, -Math.PI / 2), put('bed', 39.2, 41, -Math.PI / 2), put('bed', 50.8, 35, Math.PI / 2), put('bed', 50.8, 48, Math.PI / 2), put('cabinet', 43.4, 46, -Math.PI / 2), put('chair', 48, 47, 0.5), put('papers', 45, 47), put('fallen', 41, 48.6, 0.3),
      ],
    },
    {
      rooms: [{ at: [38, 0, 52, 18], sky: true, floor: 'raw' }, { at: [38, 18, 46, 33], sky: true, floor: 'raw' }, { at: [46, 18, 52, 33], wall: 'raw', floor: 'raw' }, { at: [38, 33, 52, 51], sky: true, floor: 'raw' }],
      openings: [gap(38, 9, 0), door(46, 31, 2.4), gap(42, 18, 8), gap(42, 33, 8)],
      furniture: [put('tree', 49, 37, 0, 0.5), put('rubble', 40, 48, 0, 0.8), put('machine', 41, 30, 0.3), put('exit', 46.2, 31, Math.PI / 2, 1, { up: 2.45, text: 'ДАХ' })],
    },
  ],
  things: [
    thing('beacon', 7, 42, 2.6, 'Hotel Polissya'), thing('medkit', 0, 36, 19), thing('ammo', 0, 50.6, 49.6), thing('ammo', 6, 41, 45), thing('iodine', 3, 45, 32), thing('medkit', 6, 47.6, 50), thing('power', 7, 50.6, 1.6),
    thing('monster', 0, 44, 14), thing('monster', 0, 45, 48), thing('monster', 6, 44, 4), thing('kikimora', 6, 41, 26), thing('scrap', 5, 45, 20), thing('charge', 7, 50.4, 48), thing('monster', 7, 45, 44),
    thing('note', 0, 27.6, 16.4, 'Guest book of the hotel', 'April to May 1986: rooms on the top floor taken by the commission. From up there they could see into the reactor. '
      + 'Later hand: from up there it could see into them.'),
    thing('note', 7, 47.6, 4, 'Paint on the parapet', 'North, the wheel. South-east, the light. If you can hear both, you have stayed too long.'),
  ],
};

/** The Palace of Culture "Energetik": foyer, theatre, dance hall and gym. */
const PALACE: HousePlan = {
  name: 'Palace of Culture', ...frame([-66.9, 28.3], [0.8244, -0.566]), instead: [9198635, 9198641, 9198640, 776370760, 779158615, 775740239], storey: 4.2, ceiling: 3.8, skin: 'ribs', tint: WHITE, raise: 0.75, breaks: [{ floor: 0, at: [59, 59.4], r: 2.9 }],
  mass: [
    { at: [30, 4, 85, 13], low: 8.35, high: 9.45, skin: 'concrete' }, { at: [52, 13, 85, 33], low: 8.35, high: 9.45, skin: 'concrete' }, { at: [30, 13, 52, 33], low: 8.95, high: 9.45, skin: 'concrete' },
    { at: [29.2, 0, 85.8, 33], low: 9.45, high: 12.25 },
  ],
  floors: [
    {
      rooms: [
        { at: [30, 4, 85, 13], wall: 'stone', floor: 'stone' }, { at: [1, 6, 30, 13], wall: 'paint', floor: 'wood' },
        { at: [1, 13, 21, 33], wall: 'raw', floor: 'wood', high: 15, dim: 0.24 }, { at: [21, 13, 52, 33], wall: 'wood', floor: 'wood', high: 8.6, floorAt: [-1.4, 0, 'u'], dim: 0.2 },
        { at: [52, 13, 76, 33], wall: 'plaster', floor: 'parquet' }, { at: [76, 13, 85, 33], wall: 'stone', floor: 'stone' },
        { at: [67, 33, 79, 50], wall: 'paint', floor: 'tiles' }, { at: [42, 50, 85, 70], wall: 'whitewash', floor: 'parquet', high: 8 },
      ],
      openings: [
        ...[53, 57, 61].map((u) => door(u, 4, 2.6, 2.8)), ...row('v', 4, 33, 49, 4, 3.5, 0.3, 3.3), ...row('v', 4, 66, 82, 4, 3.5, 0.3, 3.3), ...row('u', 85, 6, 11, 5, 3, 0.4, 3.3),
        door(30, 9, 2.4), door(10, 13, 2.4), gap(21, 23, 14, 7), door(48, 13, 3), gap(64, 13, 10, 3.3), gap(80.5, 13, 8, 3.3), door(52, 28, 2.4), door(76, 29, 3), door(73, 33, 4), ...row('u', 79, 36, 47, 5, 3, 0.9, 3), ...row('u', 67, 36, 47, 5, 3, 0.9, 3),
        door(73, 50, 4), ...row('v', 70, 45, 57, 3, 2.7, 1.4, 6.8), ...row('v', 70, 69, 84, 3, 2.7, 1.4, 6.8), door(63, 70, 4, 3), ...row('v', 6, 4, 28, 6, 2), ...row('u', 1, 9, 9, 1, 2), ...row('u', 85, 17, 30, 5, 2.6, 1, 3), ...row('u', 42, 54, 66, 4, 2.4, 3, 6.4),
      ],
      stairs: [{ at: [78, 15, 82, 24], up: 'v+' }],
      furniture: [
        put('mural', 44, 12.8, 0, 0, { up: 0.6 }), put('mural', 70.6, 4.3, Math.PI, 1, { up: 0.6 }), ...[36, 42, 48, 66, 72].map((u) => put('column', u, 8.4, 0, 1.2)), put('planter', 40, 5.4), put('counter', 33, 12.2, 0, 1), put('rubble', 82.6, 6, 0, 1),
        ...[3, 8.4, 14, 19.6, 25].map((u, i) => put('portraits', u, i % 2 ? 6.7 : 12.4, i % 2 ? Math.PI : 0, i)), put('props', 5, 29, 0.4), put('props', 17, 30.4, 1), put('curtain', 20.6, 14.6, Math.PI / 2), put('curtain', 20.6, 31.4, Math.PI / 2), put('piano', 8, 18, 0.6), put('lamp', 12, 23, 0, 2),
        ...[27, 30, 33, 36, 39, 42, 45].flatMap((u) => [put('seats', u, 18.4, Math.PI / 2, 1.2), ...(u === 36 ? [] : [put('seats', u, 26.6, Math.PI / 2, 1.2)])]), put('rubble', 25, 31.4, 0, 0.8), put('exit', 48, 13.3, Math.PI, 1, { up: 2.5 }),
        ...[58, 64, 70].flatMap((u) => [put('column', u, 19), put('column', u, 27)]), put('mirror', 64, 32.8, 0), put('notice', 57, 32.8, 0, 1, { up: 2, text: 'ДИСКОТЕКА' }), put('table', 74.6, 15.4), put('chair', 74, 17.4, 1),
        put('hoop', 43, 60, -Math.PI / 2), put('hoop', 84, 60, Math.PI / 2), put('wallbars', 50, 50.3, Math.PI), put('wallbars', 56, 50.3, Math.PI), put('tree', 58, 58, 0, 0.75), put('tree', 77, 64, 1, 0.6), put('rubble', 47, 66.4, 0, 0.9), put('exit', 63, 69.8, 0, 1, { up: 3.2 }), put('lanes', 63.5, 60),
        put('bath', 77.6, 40, 0), put('lockers', 68, 42, -Math.PI / 2), put('papers', 60, 10), put('papers', 72, 22), put('exit', 73, 33.2, 0, 1, { up: 2.6 }),
      ],
    },
    {
      rooms: [
        { at: [30, 4, 85, 13], wall: 'stone', floor: 'parquet' }, { at: [1, 6, 30, 13], wall: 'paint', floor: 'wood' }, { at: [52, 13, 76, 33], wall: 'plaster', floor: 'parquet' }, { at: [76, 13, 85, 33], wall: 'stone', floor: 'stone' },
      ],
      openings: [
        ...row('v', 4, 33, 81, 4, 3.6, 0.7, 3.5), door(57, 4, 2.6, 2.8), ...row('v', 6, 4, 28, 6, 2), door(30, 9, 2.4), gap(64, 13, 8, 3.2), gap(80.5, 13, 8, 3.2), door(76, 29, 3), ...row('u', 85, 6, 30, 6, 3, 0.8, 3.2), ...row('v', 33, 55, 73, 4.5, 2.6, 1, 3),
      ],
      furniture: [
        ...grid('shelf', [55, 59, 63], [18, 22, 26], 0), put('desk', 72, 16.4, 0.2), put('papers', 61, 20), put('papers', 66, 25), put('papers', 57, 24), put('rubble', 35, 6, 0, 1), put('tree', 36.4, 8, 0, 0.5), put('mural', 44, 12.8, 0, 1, { up: 0.6 }), ...[42, 50, 66, 74].map((u) => put('column', u, 8.4)),
        put('props', 6, 9.4, 0.5), put('table', 24, 11.6), put('chair', 48, 6, 0.8), put('globe', 70, 31.6),
      ],
    },
  ],
  things: [
    thing('beacon', 0, 12, 23, 'Palace of Culture'), thing('groza', 0, 14.6, 20), thing('charge', 0, 84, 65), thing('scrap', 1, 32, 11), thing('kikimora', 0, 70, 56), thing('medkit', 0, 2.4, 7.4), thing('ammo', 0, 3, 31), thing('ammo', 1, 74.6, 31.6), thing('iodine', 1, 2.4, 11.6), thing('power', 0, 83.6, 52), thing('medkit', 1, 83.4, 31.4), thing('ammo', 0, 44, 52),
    thing('monster', 0, 64, 24), thing('monster', 0, 40, 22.6), thing('monster', 1, 60, 9), thing('monster', 0, 71, 60), thing('khort', 0, 50, 58), thing('khort', 0, 53, 62), thing('khort', 0, 49, 64),
    thing('note', 0, 26.4, 8.6, 'Label on a crate behind the stage', 'Portraits for the parade on the first of May. Not collected.'),
    thing('note', 1, 66, 16.6, 'Library card', 'Overdue by forty years. The librarian has added: bring it back when you are finished, we are open.'),
  ],
};

/** The Azure swimming pool, which stayed in use for years after the city was empty. */
const POOL: HousePlan = {
  name: 'Azure pool', ...frame([-524.8, 15], [0.8092, -0.5875]), instead: [84141808], storey: 3.9, ceiling: 3.5, skin: 'ribs', tint: WHITE, raise: 0.25,
  mass: [
    { at: [0, 21, 20, 26], high: 3.6 }, { at: [0, 26, 3, 51], high: 3.6 }, { at: [15, 26, 20, 51], high: 3.6 }, { at: [0, 51, 20, 56], high: 3.6 }, { at: [3, 26, 15, 51], high: 0.45 },
  ],
  signs: [
    { lines: ['ПЛАВАЛЬНИЙ БАСЕЙН «ЛАЗУРНИЙ»'], at: [35, -0.4], y: 4.6, width: 13, height: 0.9, turn: 0, dark: true, ink: '#1c4a5c' },
  ],
  floors: [
    {
      rooms: [{ at: [29, 0, 41, 7], wall: 'stone', floor: 'tiles' }, { at: [23, 0, 29, 21], wall: 'blue', floor: 'tiles' }, { at: [20, 21, 34, 34], wall: 'blue', floor: 'tiles' }, { at: [20, 34, 27, 56], wall: 'pool', floor: 'pool' }, { at: [27, 34, 34, 56], wall: 'pool', floor: 'pool' }],
      openings: [
        door(35, 0, 4, 2.8), ...row('v', 0, 31, 31, 1, 2.6, 0.5, 2.9), ...row('v', 0, 39, 39, 1, 2.6, 0.5, 2.9), door(29, 4, 3), ...row('u', 23, 4, 18, 5, 2.6), ...row('u', 29, 10, 18, 4, 2.6), door(26, 21, 4), door(23.4, 34, 2), door(30, 34), ...row('u', 34, 24, 54, 5, 2.4), door(27, 50), ...row('u', 41, 3.4, 3.4, 1, 3),
      ],
      stairs: [{ at: [20, 24, 23, 32], up: 'v+' }],
      furniture: [
        put('counter', 39, 5.4, 0, 0.9), put('chair', 32, 5.6, 0.2), ...grid('lockers', [30.4, 33], [22, 28], 0), ...grid('lockers', [21.2, 25.8], [38, 42, 46], 0), ...grid('bath', [28.2, 32.6], [40, 44, 48], 0), put('rubble', 32, 54.4, 0, 0.8), put('papers', 26, 12), put('fallen', 24.6, 8, 1.2),
        put('exit', 26, 20.8, 0, 1, { up: 2.45 }), put('notice', 36, 6.8, 0, 1.2, { up: 1.9, text: 'ЛАЗУРНИЙ' }), put('tree', 28, 32.6, 0, 0.5),
      ],
    },
    {
      rooms: [
        { at: [0, 21, 20, 26], wall: 'pool', floor: 'pool', high: 8.4, group: 'bath' }, { at: [0, 26, 3, 51], wall: 'pool', floor: 'pool', high: 8.4, group: 'bath' }, { at: [15, 26, 20, 51], wall: 'pool', floor: 'pool', high: 8.4, group: 'bath' }, { at: [0, 51, 20, 56], wall: 'pool', floor: 'pool', high: 8.4, group: 'bath' },
        { at: [3, 26, 15, 51], wall: 'pool', floor: 'pool', high: 8.4, group: 'bath', floorAt: [-0.5, -3.2, 'v'] },
        { at: [20, 21, 34, 56], wall: 'whitewash', floor: 'parquet', high: 7 },
      ],
      openings: [
        ...row('u', 0, 24, 54, 3, 2.7, 0.4, 7.6), ...row('v', 21, 3, 18, 3, 2.6, 2.4, 7.4), ...row('v', 56, 3, 18, 3, 2.6, 0.4, 7.6), door(20, 24, 3, 2.7), door(20, 53, 3, 2.7), ...row('u', 34, 24, 54, 4, 3, 1.4, 5.6), ...row('v', 21, 24, 31, 3.5, 2.4, 1.4, 5.6),
      ],
      furniture: [
        put('lanes', 9, 38.5, 0, 2), put('towers', 9, 53.9, 0), put('clock', 19.8, 38.5, Math.PI / 2, 2, { up: 5 }), put('hoop', 27, 55.4, 0), put('hoop', 27, 21.8, Math.PI), put('wallbars', 33.6, 40, Math.PI / 2), put('tree', 29, 44, 0, 0.7), put('rubble', 32, 23, 0, 0.8), put('rubble', 5, 48.6, 0, 0.9), put('trolley', 11, 45, 0.7), put('chair', 17.6, 30, 0.7),
        put('papers', 26, 36), put('fallen', 18, 45, 0.2),
      ],
    },
  ],
  things: [
    thing('beacon', 1, 17.4, 54, 'Azure pool'), thing('medkit', 0, 33, 55), thing('ammo', 1, 33, 54.6), thing('ammo', 1, 9, 49.4), thing('iodine', 0, 21, 55), thing('power', 1, 1.4, 54.6),
    thing('monster', 0, 25, 30), thing('kikimora', 1, 30, 50), thing('charge', 1, 33, 30), thing('scrap', 0, 21, 48), thing('monster', 1, 9, 42), thing('khort', 1, 6, 34), thing('khort', 1, 12, 36),
    thing('note', 1, 17, 23, 'Swimming timetable', 'Lane four, seven in the evening, every evening until 1998. Nobody is written down for lane four. The water was always moving.'),
  ],
};

/** School number three. The gas masks on the floor of its canteen are in every photograph of the city. */
const SCHOOL: HousePlan = {
  name: 'School No. 3', ...frame([-441.1, 29.4], [0.8266, -0.5628]), instead: [2815251], storey: 3.6, ceiling: 3.2, skin: 'concrete', tint: [1.3, 1.28, 1.2], raise: 0.2, parapet: 0.8, breaks: [{ floor: 0, at: [72.5, 9], r: 2.5 }, { floor: 1, at: [24.5, 22.4], r: 1.8 }],
  mass: [
    { at: [0, 31, 10, 79], high: 7.2, skin: 'office', tint: [1.15, 1.13, 1.05] }, { at: [10, 69, 52, 79], high: 7.2, skin: 'office', tint: [1.15, 1.13, 1.05] }, { at: [47, 31, 60, 69], high: 7.2, skin: 'office', tint: [1.15, 1.13, 1.05] },
    { at: [52, 69, 97, 113], high: 7.6, skin: 'office', tint: [1.15, 1.13, 1.05] },
  ],
  signs: [
    { lines: ['СЕРЕДНЯ ШКОЛА № 3'], at: [30, 17.5], y: 7.9, width: 12, height: 1, turn: 0, dark: true },
  ],
  floors: [
    {
      rooms: [
        { at: [0, 27, 60, 31], wall: 'paint', floor: 'lino', group: 'way' }, { at: [24, 18, 36, 27], wall: 'paint', floor: 'tiles', group: 'way' }, { at: [0, 18, 12, 27], wall: 'blue', floor: 'parquet' }, { at: [12, 18, 24, 27], wall: 'whitewash', floor: 'parquet' },
        { at: [36, 18, 50, 27], wall: 'rose', floor: 'parquet' }, { at: [50, 18, 60, 27], wall: 'paint', floor: 'tiles' }, { at: [60, 0, 85, 27], wall: 'whitewash', floor: 'tiles', high: 5 },
      ],
      openings: [
        door(30, 18, 4, 2.6), ...row('v', 18, 26, 26, 1, 2), ...row('v', 18, 34, 34, 1, 2), ...row('v', 18, 2.5, 21, 3.6, 2.8), ...row('v', 18, 38, 48, 3.4, 2.6), door(6, 27), door(18, 27), door(43, 27), gap(55, 27, 8, 2.8), door(60, 29, 2), door(60, 22, 3), ...row('v', 31, 14, 44, 4, 2.6), ...row('v', 0, 63, 83, 4, 3, 0.8, 3.8), ...row('u', 85, 3, 24, 4, 3, 0.8, 3.8), ...row('u', 60, 3, 15, 4, 2.6, 0.8, 3.4),
        door(72, 27, 3), ...row('u', 0, 29, 29, 1, 2),
      ].filter((o) => !(o.at[0] === 60 && o.at[1] === 29)),
      stairs: [{ at: [51, 20, 54, 26], up: 'v+' }],
      furniture: [
        ...grid('desk', [2.4, 5, 7.6], [20, 22, 24], -Math.PI / 2), ...grid('desk', [14.4, 17, 19.6], [20, 22, 24], -Math.PI / 2), ...grid('desk', [38.6, 41.6, 44.6], [20, 22, 24], -Math.PI / 2), put('board', 11.8, 22.5, -Math.PI / 2, 1, { up: 0.9 }), put('board', 23.8, 22.5, -Math.PI / 2, 1, { up: 0.9 }), put('board', 49.8, 22.5, -Math.PI / 2, 1, { up: 0.9 }),
        put('masks', 70, 10, 0, 1.3), put('masks', 76, 14, 1, 1.2), put('masks', 66.6, 16, 2, 1), ...grid('table', [64, 70, 76, 82], [4, 21], 0.1), put('counter', 80, 25, 0, 1.4), put('column', 68, 13), put('column', 77, 8), put('papers', 40, 29), put('papers', 20, 29), put('papers', 30, 23), put('globe', 1.2, 26),
        put('mural', 33, 30.8, 0, 3, { up: 0.5 }), put('lockers', 34.6, 26.4, 0), put('rubble', 58.8, 25.6, 0, 0.7), put('papers', 10, 29.4), put('exit', 55, 27.2, 0, 1, { up: 2.5, text: 'СХОДИ' }), put('notice', 60.2, 24.6, -Math.PI / 2, 1, { up: 2, text: 'ЇДАЛЬНЯ' }), put('tree', 83, 3, 0, 0.6),
      ],
    },
    {
      rooms: [
        { at: [0, 27, 60, 31], wall: 'blue', floor: 'lino' }, { at: [0, 18, 16, 27], wall: 'whitewash', floor: 'parquet' }, { at: [16, 18, 33, 27], wall: 'rose', floor: 'parquet' }, { at: [33, 18, 50, 27], wall: 'paint', floor: 'parquet' }, { at: [50, 18, 60, 27], wall: 'paint', floor: 'tiles' },
      ],
      openings: [...row('v', 18, 2.5, 48, 3.6, 2.8), door(8, 27), door(24, 27), door(42, 27), gap(55, 27, 8, 2.8), ...row('v', 31, 14, 44, 4, 2.6), ...row('u', 60, 20, 24, 4, 2.2, 1.6, 2.8), ...row('u', 0, 21, 29, 4, 2.2)],
      furniture: [
        ...grid('desk', [5, 8.2, 11.4], [20, 22, 24], -Math.PI / 2), ...grid('desk', [19, 22, 25, 28], [20, 22, 24], -Math.PI / 2), ...grid('desk', [36, 39, 42, 45], [20, 22, 24], -Math.PI / 2), put('board', 15.8, 22.5, -Math.PI / 2, 1, { up: 0.9 }), put('board', 32.8, 22.5, -Math.PI / 2, 1, { up: 0.9 }), put('board', 49.8, 22.5, -Math.PI / 2, 1, { up: 0.9 }),
        put('cabinet', 0.6, 24, Math.PI / 2), put('globe', 14, 26), put('masks', 20, 29, 0, 0.7), put('papers', 30, 29), put('papers', 8, 21), put('rubble', 1.6, 30, 0, 0.6), put('shelf', 36, 26.4, 0, 0.8), put('chair', 48, 29.8, 1),
      ],
    },
  ],
  things: [
    thing('beacon', 1, 1.6, 19.6, 'School No. 3'), thing('medkit', 0, 83.6, 26), thing('ammo', 0, 61.4, 1.6), thing('ammo', 1, 48.6, 26), thing('iodine', 1, 31.6, 19.4), thing('medkit', 1, 58.6, 25.4),
    thing('monster', 0, 74, 18), thing('anchutka', 0, 68, 21), thing('anchutka', 0, 73, 22), thing('anchutka', 0, 79, 18), thing('anchutka', 0, 76, 23), thing('scrap', 0, 48, 29), thing('monster', 0, 4, 29), thing('monster', 1, 12, 29), thing('monster', 1, 44, 29),
    thing('note', 0, 29, 25, 'Class register', 'Twenty-nine names, all ticked present on Saturday the 26th. Nobody told us to close the windows.'),
    thing('note', 1, 34.6, 21, 'Exercise book', 'Essay: What I want to be. "I want to build the sixth reactor."'),
  ],
};

/** The supermarket under the restaurant, with its signs still hanging from the ceiling. */
const SHOPS: HousePlan = {
  name: 'Supermarket', ...frame([-73, 164.1], [0.8272, -0.562]), instead: [4122139], storey: 4.2, ceiling: 3.8, skin: 'dark', tint: [1, 1, 1], raise: 0.2,
  mass: [
    { at: [9, 0, 43, 6], high: 4.2 }, { at: [9, 42, 48, 60], high: 4.2 }, { at: [17, 60, 65, 91], high: 4.2 },
    { at: [-1.7, 4.3, 49.8, 61.6], low: 4.2, high: 8.4, skin: 'slots', tint: [1.3, 1.3, 1.24] }, { at: [7.6, -1.7, 44.6, 4.3], low: 4.2, high: 8.4, skin: 'slots', tint: [1.3, 1.3, 1.24] }, { at: [15.4, 61.6, 66.4, 92.4], low: 4.2, high: 8.4, skin: 'slots', tint: [1.3, 1.3, 1.24] },
    { at: [-1.75, 4.25, 49.85, 61.6], low: 8.4, high: 9.3, skin: 'concrete', tint: WHITE }, { at: [7.55, -1.75, 44.65, 4.25], low: 8.4, high: 9.3, skin: 'concrete', tint: WHITE }, { at: [15.35, 61.6, 66.45, 92.45], low: 8.4, high: 9.3, skin: 'concrete', tint: WHITE },
  ],
  signs: [
    { lines: ['УНІВЕРСАМ'], at: [50.1, 33], y: 8.9, width: 12, height: 1.6, turn: Math.PI / 2, dark: true },
  ],
  floors: [{
    rooms: [{ at: [0, 6, 34, 42], wall: 'plaster', floor: 'tiles' }, { at: [34, 6, 48, 24], wall: 'tiles', floor: 'tiles', dim: 0.2 }, { at: [34, 24, 48, 42], wall: 'plaster', floor: 'tiles' }],
    openings: [
      ...row('u', 48, 27, 39, 4, 3.6, 0.3, 3.3), door(48, 33, 4, 2.8), gap(34, 33, 12, 3.4), door(34, 14, 3), ...row('u', 0, 9, 39, 5, 4.4, 0.3, 3.3), door(0, 24, 4, 2.8), door(41, 24, 3), ...row('u', 48, 9, 21, 4, 2.4, 1.4, 2.8),
    ].filter((o, _, all) => o.kind === 'door' || !all.some((d) => d.kind === 'door' && d.at[0] === o.at[0] && Math.abs(d.at[1] - o.at[1]) < (d.wide + o.wide) / 2 && (d.at[0] === 48 || d.at[0] === 0))),
    furniture: [
      ...grid('shelf', [6, 12, 18, 24], [11, 15.5, 31, 36], 0, 1.4), ...[8, 16, 24].flatMap((u) => [put('column', u, 13.2), put('column', u, 23.5), put('column', u, 33.5)]), ...grid('counter', [31], [27, 30.5, 36, 39.5], Math.PI / 2, 0.7),
      put('trolley', 27, 24, 0.4), put('trolley', 28.4, 26, 1.4), put('trolley', 14, 21, 2.4), put('trolley', 39, 30, 0.9), put('trolley', 40.4, 38, 2), ...['ОВОЧІ', "М'ЯСО", 'МОЛОКО', 'ХЛІБ'].map((text, i) => put('hangsign', 6 + i * 6, 25.6, 0, 1, { up: 2.75, text })),
      put('machine', 46.8, 25.4, -Math.PI / 2), put('machine', 46.8, 40.6, -Math.PI / 2), put('counter', 40, 9, 0, 1.4), put('rubble', 3, 39, 0, 1), put('rubble', 29, 9, 0, 0.8), put('fallen', 20, 27.4, 0.3), put('papers', 36, 34), put('papers', 11, 26),
    ],
  }],
  things: [
    thing('ammo', 0, 46, 8), thing('medkit', 0, 36, 22), thing('power', 0, 2, 8), thing('iodine', 0, 22, 39.6), thing('monster', 0, 15, 27.6), thing('jars', 0, 45, 11), thing('scrap', 0, 9, 40), thing('monster', 0, 41, 16),
    thing('note', 0, 37.4, 27, 'Shopping list', 'Bread, milk, candles, something nice for the first of May.'),
  ],
};

/** The front building of the Jupiter factory. Only the entrance hall behind the gate can be walked into. */
const FACTORY: HousePlan = {
  name: 'Jupiter factory', ...frame([-912.6, 377.1], [-0.788, -0.6157]), instead: [5015], storey: 8, ceiling: 7.4, skin: 'slots', tint: [1.2, 1.18, 1.1], raise: 0.12, parapet: 0.7,
  mass: [{ at: [30, 0, 93.5, 21], high: 8.6, skin: 'office', tint: [1.2, 1.18, 1.1] }],
  floors: [{
    rooms: [
      { at: [0, 0, 22, 13], wall: 'tiles', floor: 'stone', high: 7.4, dim: 0.16 }, { at: [22, 0, 30, 13], wall: 'blue', floor: 'lino', high: 3.2, dim: 0.1 },
      { at: [0, 13, 30, 21], wall: 'raw', floor: 'raw', high: 7.4, dim: 0.06 },
    ],
    openings: [gap(8, 0, 6, 4.6), ...row('v', 0, 14, 20, 3, 2, 3.4, 6.4), door(22, 7, 2, 2.6), gap(8, 13, 5, 4.6), gap(18, 13, 3, 3)],
    furniture: [
      put('column', 3, 7), put('column', 14, 7), put('counter', 17.6, 5, 0, 1), put('clock', 11, 12.8, 0, 1, { up: 5.2 }), put('lamp', 8, 6), put('lamp', 8, 17), put('papers', 12, 9), put('papers', 5, 10), put('lockers', 25, 12.6),
      put('desk', 27, 5, Math.PI / 2), put('chair', 25.8, 5, 1.4), put('notice', 13.4, 12.8, 0, 1.2, { up: 2.2, text: 'ПРОХІДНА' }), put('machine', 3, 19.8), put('machine', 5.4, 19.8), put('machine', 24, 19.6), put('machine', 26.4, 19.6),
      put('pipes', 14, 20.6), put('shelf', 13, 19.8), put('rubble', 27, 16, 0, 0.8), put('trolley', 11.4, 15.4, 0.6), put('portraits', 4, 12.8, 0, 1, { up: 3 }),
    ],
  }],
};

/**
 * One entrance of a block of flats with nine floors. With four flats on each landing, the second entrance begins with
 * number 37, so Flat 38 of the card at the town sign is on its ground floor. The flat across the landing is its mirror
 * image. The other two stay shut.
 */
type Rect = [number, number, number, number];
const across = (u: number) => 70 - u;
const mirrored = ([u0, v0, u1, v1]: Rect): Rect => [across(u1), v0, across(u0), v1];
const FLAT: { at: Rect; wall: 'wallpaper' | 'tiles' | 'blue'; floor: 'parquet' | 'lino'; holds: Furnishing[] }[] = [
  { at: [37, 0, 43, 5], wall: 'wallpaper', floor: 'parquet', holds: ['drawers'] }, { at: [43, 0, 47, 5], wall: 'wallpaper', floor: 'parquet', holds: ['wardrobe'] },
  { at: [37, 5, 47, 8], wall: 'wallpaper', floor: 'lino', holds: ['suitcase'] },
  { at: [37, 8, 41, 13], wall: 'tiles', floor: 'lino', holds: ['fridge'] }, { at: [41, 8, 47, 13], wall: 'blue', floor: 'parquet', holds: ['wardrobe'] },
];
const FLAT_HOLES: Opening[] = [
  // Path-finding looks at whole metres and needs 0.7 on both sides, so doors have their middle on one.
  door(37, 6, 1.7, 2.15), door(41, 5, 1.7, 2.15), door(45, 5, 1.7, 2.15), door(39, 8, 1.7, 2.15), door(44, 8, 1.7, 2.15),
  { at: [40, 0], wide: 2.6, low: 0.9, high: 2.35, kind: 'window' }, { at: [45, 0], wide: 1.8, low: 0.9, high: 2.35, kind: 'window' },
  { at: [39, 13], wide: 1.8, low: 0.9, high: 2.35, kind: 'window' }, { at: [44, 13], wide: 2.4, low: 0.9, high: 2.35, kind: 'window' },
];
const FLATS: HousePlan = {
  name: 'Block of flats', ...frame([297.4, 32.4], [0.5664, 0.8241]), instead: [84141281], storey: 3, ceiling: 2.6, skin: 'gable', tint: [1.1, 1.1, 1.06], raise: 0.3,
  mass: [
    { at: [0, 0, 23, 13], high: 27, skin: 'panel', floors: 9 }, { at: [23, 0, 47, 13], low: 3, high: 27, skin: 'panel', floors: 9 },
    { at: [33, 8, 37, 13], high: 3 }, { at: [19.5, 1, 25.5, 5], low: 27, high: 29.6, skin: 'concrete' },
  ],
  floors: [{
    rooms: [{ at: [33, 0, 37, 8], wall: 'paint', floor: 'tiles', holds: [] }, ...FLAT, ...FLAT.map((r) => ({ ...r, at: mirrored(r.at) }))],
    openings: [door(35, 0, 2, 2.35), ...FLAT_HOLES, ...FLAT_HOLES.map((o): Opening => ({ ...o, at: [across(o.at[0]), o.at[1]] }))],
    furniture: [
      put('notice', 37, 6, -Math.PI / 2, 0.5, { up: 2.36, text: '38' }), put('notice', 33, 6, Math.PI / 2, 0.5, { up: 2.36, text: '37' }),
      put('flatdoor', 34, 8, 0, 1, { text: '40' }), put('flatdoor', 36, 8, 0, 1, { text: '39' }), put('papers', 35, 3.4),
      // Flat 38. Somebody has kept it tidy.
      put('kitchentable', 42.5, 2.4, -Math.PI / 2, 0.68), put('tv', 42.5, 2.4, -Math.PI / 2, 1, { up: 0.545 }), put('daybed', 37.62, 2.3, Math.PI / 2), put('armchair', 38.1, 4.2, Math.PI / 2 + 0.35),
      put('bed', 45.7, 0.75, Math.PI / 2), put('kitchenchair', 43.7, 3.9, Math.PI / 2 - 0.4),
      put('stove', 37.55, 11.9, Math.PI / 2), put('kitchentable', 40.3, 11.7, Math.PI / 2), put('kitchenchair', 39.75, 11.4, Math.PI / 2 + 0.2),
      put('daybed', 46.4, 11.3, -Math.PI / 2), put('kitchentable', 43.4, 12.4, Math.PI), put('globe', 43.8, 12.4, 0, 1, { up: 0.8 }), put('kitchenchair', 43.3, 11.75, Math.PI - 0.3),
      // Flat 37. Whoever cleared it stopped half-way.
      put('tv', 28.4, 2.2, 0.7), put('armchair', 31.6, 3.4, -2.2), put('papers', 30, 2.4), put('daybed', 32.38, 1.4, -Math.PI / 2), put('rubble', 24.6, 1.4, 0, 0.6),
      put('stove', 32.45, 11.9, -Math.PI / 2), put('kitchenchair', 30.4, 11.6, 0.8), put('papers', 27, 6.5), put('kitchentable', 24.6, 11, Math.PI / 2 + 0.1), put('bed', 28.2, 11.8),
    ],
  }],
};

export const HOUSES: HousePlan[] = [HOSPITAL, CAFE, CINEMA, MUSIC, HOTEL, PALACE, POOL, SCHOOL, SHOPS, FACTORY, FLATS];
