/**
 * Five more buildings of Pripyat that can be walked into: a kindergarten, the post office, the furniture shop Rainbow,
 * the house of customer services and a dormitory. Outlines and places come from the map, the rooms are our own guess.
 *
 * A place in here is [u, v]: metres along the front and metres into the building. See houses.ts.
 */
import type { Furniture, HouseFloor, HousePlan, HouseRoom, Stairs } from './houses';
import { door, frame, gap, put, row, thing } from './planning';

type Rect = [number, number, number, number];
const Q = Math.PI / 2, BACK = Math.PI;

/** A low table with small chairs around it. */
const littleTable = (u: number, v: number, turn: number, chairs = 4): Furniture[] => [
  put('kitchentable', u, v, turn, 0.66),
  ...Array.from({ length: chairs }, (_, i) => { const a = turn + i * Q + (i % 2 ? 0.2 : -0.15), r = i % 2 ? 0.68 : 0.55; return put('smallchair', u + Math.sin(a) * r, v - Math.cos(a) * r, a + BACK + (i === 2 ? 0.5 : 0)); }),
];

/** One of the kindergartens between the blocks of flats. Real ones look like this: beds, small chairs, dolls, gas masks. */
const KINDERGARTEN: HousePlan = {
  name: 'Kindergarten', ...frame([347.5, 225.5], [0.8258, -0.564]), instead: [84141641], storey: 3.3, ceiling: 2.95, skin: 'brick', tint: [1.3, 1.26, 1.14], raise: 0.3,
  breaks: [{ floor: 1, at: [19, 16], r: 1.9 }],
  mass: [{ at: [0, 0, 12, 20], high: 6.6 }, { at: [56, 0, 68, 20], high: 6.6 }, { at: [41, 20, 55, 31], low: 3.3, high: 6.6 }],
  signs: [{ lines: ['ДИТЯЧИЙ САДОК'], at: [33.5, -0.3], y: 3.15, width: 7, height: 0.6, turn: 0, dark: true, ink: '#8c3a22' }],
  floors: [
    {
      rooms: [
        { at: [28, 0, 39, 12], wall: 'paint', floor: 'lino' }, { at: [26, 12, 41, 20], wall: 'blue', floor: 'tiles' }, { at: [12, 12, 26, 20], wall: 'wallpaper', floor: 'parquet' }, { at: [13, 20, 26, 31], wall: 'blue', floor: 'parquet' },
        { at: [41, 12, 56, 20], wall: 'rose', floor: 'parquet' }, { at: [41, 20, 48, 31], wall: 'tiles', floor: 'tiles' }, { at: [48, 20, 55, 31], wall: 'tiles', floor: 'tiles' },
      ],
      openings: [
        door(33, 0, 2.2, 2.5), ...row('v', 0, 30, 30, 1, 2), ...row('v', 0, 36.6, 36.6, 1, 2.6), ...row('u', 39, 2.5, 9.5, 3.5, 2.4), gap(33, 12, 4, 2.6), door(26, 14), door(41, 14),
        ...row('v', 12, 14.5, 24, 3.2, 2.5, 0.7), door(24, 20, 1.7), ...row('u', 13, 22.5, 28.5, 3, 2.2, 0.8), ...row('v', 31, 15.5, 23.5, 4, 2.6, 0.8), ...row('u', 26, 22.5, 28.5, 3, 2.2, 0.8),
        ...row('v', 12, 43.5, 53.5, 3.3, 2.5, 0.7), door(44, 20, 1.7), door(51, 20, 1.7), ...row('v', 31, 44.5, 44.5, 1, 2.4, 1.3), ...row('v', 31, 51.5, 51.5, 1, 3), ...row('u', 41, 23, 28, 5, 2, 1.3), ...row('u', 55, 23, 28, 5, 2.4), ...row('v', 20, 28.2, 28.2, 1, 1.8), ...row('v', 20, 39.2, 39.2, 1, 1.8),
      ],
      stairs: [{ at: [30, 17, 37, 20], up: 'u+' }],
      furniture: [
        // The cloakroom: a locker with a picture for everybody.
        ...[1.6, 4.2, 6.8, 9.4].map((v) => put('kidlockers', 28.34, v, Q)), put('coats', 37.9, 7.7, -Q + 0.1), ...[1.8, 2.5, 4].map((v, i) => put('smallchair', 38.4, v, -Q + i * 0.3)), put('doll', 34.8, 6.4, 0.6), put('papers', 32.6, 8), put('toys', 36, 10.4, 0.4), put('rubble', 38, 11, 0, 0.5),
        put('notice', 36.6, 12, 0, 1, { up: 2.1, text: 'ДІТИ, ТИХО' }), put('planter', 39.6, 12.6, BACK), put('smallchair', 28.6, 13, 0.4), put('papers', 38, 15.4), put('ball', 34.4, 15.6), put('exit', 33, 12.1, BACK, 1, { up: 2.62 }),
        // The playroom.
        ...littleTable(15, 14.4, 0.1), ...littleTable(18.6, 15.2, -0.2), ...littleTable(22, 14.2, 0.3, 3), put('mural', 17, 19.86, 0, 5, { up: 0.35 }), put('toys', 13.8, 18.2, 0), put('toys', 19.6, 18.2, 1.2), put('doll', 21.2, 18.7, 0.2), put('doll', 16.4, 18.8, -0.5), put('ball', 23.4, 17), put('duck', 18.66, 15.1, 0.8, 1, { up: 0.54 }), put('openshelf', 25.68, 17.6, -Q), put('papers', 17, 16.6), put('globelamp', 19, 16, 0, 1, { up: 1.99 }),
        // The beds stand in rows, head to head. In real life some still have their blankets.
        ...[14, 16, 18, 20, 22].flatMap((u, i) => [put('bed', u, 29.8, i % 2 ? 0 : BACK, 0.7), put('bed', u + 0.1, 26.6, 0.04 * i, 0.7)]), ...[14, 16.2, 18.4].map((u) => put('cot', u, 22.2, 0.1 * (u - 16))), put('doll', 16, 26.5, 0, 1, { up: 0.24 }), put('doll', 20, 29.6, 2.4, 1, { up: 0.24 }), put('toys', 24.4, 27.6, 2), put('papers', 21, 23.6), put('smallchair', 25.3, 25.4, -1), put('duck', 24, 24.2, 2),
        // Music and dancing.
        put('piano', 53.6, 15.4, -Q), put('smallchair', 52, 15.4, Q), ...[43, 44, 45, 46, 47, 48].map((u, i) => put('smallchair', u, 19.2 - (i % 3 === 1 ? 0.3 : 0), (i - 2) * 0.12)), put('toys', 47, 15.4, 0.8), put('masks', 49.8, 16.8, 0, 0.55), put('papers', 45, 15.6), put('ball', 50.8, 13.4), put('portraits', 54.4, 19.6, 0, 1),
        // Washroom and kitchen.
        put('sinks', 41.36, 25.6, Q, 0.8), put('sinks', 47.64, 24, -Q, 0.8), put('sinks', 47.64, 27, -Q, 0.8), put('bath', 42, 29.8, 0), put('duck', 45, 27, 1.2), put('duck', 42, 29.4, 0, 1, { up: 0.28 }), put('papers', 45.4, 22),
        put('stove', 54.5, 25.4, -Q), put('stove', 54.5, 26.02, -Q), put('kitchentable', 50.6, 26.4, 0.1), put('kettle', 50.8, 26.4, 0.5, 1, { up: 0.8 }), put('sideboard', 48.5, 28.6, Q), put('counter', 48.6, 24.2, Q, 0.7), put('rubble', 53.8, 30, 0, 0.6),
      ],
    },
    {
      rooms: [
        { at: [26, 12, 41, 20], wall: 'blue', floor: 'lino' }, { at: [12, 12, 26, 20], wall: 'rose', floor: 'parquet' }, { at: [13, 20, 26, 31], wall: 'wallpaper', floor: 'parquet' }, { at: [28, 0, 39, 12], wall: 'whitewash', floor: 'lino' }, { at: [41, 12, 56, 20], wall: 'paint', floor: 'parquet' },
      ],
      openings: [
        door(33, 12), door(26, 14), door(41, 14), door(24, 20, 1.7), ...row('v', 0, 30, 37, 3.5, 2.5), ...row('u', 39, 2.5, 9.5, 3.5, 2.4), ...row('u', 28, 2.5, 9.5, 3.5, 2.4), ...row('v', 12, 14.5, 24, 3.2, 2.5, 0.7),
        ...row('u', 13, 22.5, 28.5, 3, 2.2, 0.8), ...row('v', 31, 15.5, 23.5, 4, 2.6, 0.8), ...row('u', 26, 22.5, 28.5, 3, 2.2, 0.8), ...row('v', 12, 43.5, 53.5, 3.3, 2.5, 0.7), ...row('v', 20, 28.2, 28.2, 1, 1.8), ...row('v', 20, 39.2, 39.2, 1, 1.8),
      ],
      furniture: [
        put('tree', 18.4, 16.4, 0, 0.45), put('kitchentable', 14.4, 14.4, 0.4, 0.66), put('smallchair', 15.4, 15.2, 2), put('smallchair', 22.6, 14, 1), put('toys', 22.8, 18.4, 0.5), put('board', 15, 19.86, 0, 1, { up: 0.7 }), put('papers', 21.6, 15.4),
        ...[14, 16, 18, 20, 22].flatMap((u, i) => [put('bed', u, 29.8, BACK, 0.7), ...(i === 2 ? [] : [put('bed', u, 25.6 - (i % 2) * 0.3, i === 3 ? 0.5 : 0, 0.7)])]), put('doll', 18, 29.6, 0, 1, { up: 0.24 }), put('masks', 19, 23, 0, 0.5), put('doll', 24.6, 28.8, -Q),
        // The doctor and the head.
        put('officedesk', 31, 8.6, 0.1), put('kitchenchair', 31, 9.8, 0.3), put('cabinet', 28.6, 11.2, Q), put('cot', 37.8, 3, 0), put('cot', 36.4, 3, 0.1), put('nightstand', 38.4, 5, -Q), put('cardindex', 36.6, 11.3, 0), put('papers', 33, 6), put('globe', 31.5, 8.6, 0, 1, { up: 0.68 }),
        put('mural', 49, 19.86, 0, 5, { up: 0.3 }), put('wallbars', 55.7, 16, -Q), put('ball', 46, 15), put('ball', 52.4, 17.6), put('toys', 44, 17.8, 2), put('rubble', 54.6, 13.2, 0, 0.5), put('smallchair', 47, 13.2, 0.4), put('kidlockers', 27, 19.7, 0), put('papers', 38.6, 14),
      ],
    },
  ],
  things: [
    thing('kikimora', 0, 18, 24.4), thing('medkit', 1, 34.4, 2), thing('ammo', 0, 53, 21.6),
    thing('note', 0, 22.6, 21.4, 'Kindergarten diary', 'Saturday the 26th. Twenty-two children. We kept them inside and closed the windows. Nobody told us why. At nap time they all hummed the same note.'),
  ],
};

/** The post and telephone office at the square. A painting in the hall shows how letters travelled, from the runner to the cosmonaut. */
const POST: HousePlan = {
  name: 'Post office', ...frame([-93.4, 83.5], [-0.5555, -0.8315]), instead: [84141435], storey: 4.2, ceiling: 3.8, skin: 'slots', tint: [1.25, 1.25, 1.2], raise: 0.25,
  mass: [{ at: [0, 45, 6, 58], high: 4.2 }, { at: [44, 45, 59, 58], high: 4.2 }, { at: [44, 0, 57, 45], high: 4.2 }],
  signs: [{ lines: ['ПОШТА  ТЕЛЕГРАФ  ТЕЛЕФОН'], at: [26, 44.7], y: 3.35, width: 13, height: 0.8, turn: 0, dark: true, ink: '#1f3f6a' }],
  floors: [{
    rooms: [{ at: [16, 45, 36, 58], wall: 'plaster', floor: 'stone' }, { at: [36, 45, 44, 58], wall: 'paint', floor: 'lino' }, { at: [6, 45, 16, 58], wall: 'whitewash', floor: 'lino' }],
    openings: [
      door(26, 45, 4, 2.7), ...row('v', 45, 18, 22, 3.7, 3.2, 0.4, 3.1), ...row('v', 45, 30.3, 34, 3.7, 3.2, 0.4, 3.1), door(36, 55), door(16, 55), ...row('v', 45, 38, 42, 4, 2.8, 0.9, 3), ...row('v', 58, 38, 42, 4, 2.8, 0.9, 3), ...row('v', 45, 8.5, 13.5, 5, 2.8, 0.9, 3), ...row('v', 58, 8.5, 13.5, 5, 2.8, 0.9, 3),
    ],
    furniture: [
      put('mural', 26, 57.84, 0, 4, { up: 0.75 }), ...[20.2, 24, 27.8, 31.6].map((u) => put('counter', u, 54, 0, 1.2)), put('register', 21, 54, 0, 1, { up: 1.07 }), put('register', 28.6, 54, 0.1, 1, { up: 1.07 }), put('parcel', 24.4, 54, 0.3, 1, { up: 1.07 }), put('parcel', 31.4, 54.05, -0.2, 0.8, { up: 1.07 }),
      ...['ТЕЛЕГРАМИ', 'ЛИСТИ', 'ПЕРЕКАЗИ', 'ПОСИЛКИ'].map((text, i) => put('hangsign', 20.2 + i * 3.8, 53.4, 0, 1, { up: 2.6, text })), ...[46.7, 47.8, 48.9, 50].map((v) => put('phonebooth', 35.3, v, -Q)), put('notice', 35.88, 48.4, -Q, 1.6, { up: 2.6, text: 'МІЖМІСЬКИЙ' }),
      ...[47.6, 50.1].map((v) => put('postboxes', 16.12, v, Q)), ...[21, 31].map((u) => put('column', u, 50.4)), ...littleDesk(19, 50.6, 0.1), ...littleDesk(24.4, 50.4, -0.15), ...littleDesk(28.4, 51, 0.2), put('sofa', 17, 52.6, Q), put('planter', 33.4, 46, BACK), put('clock', 33.6, 57.86, 0, 0.9, { up: 2.6 }),
      put('cardindex', 20, 57.3, 0), put('kitchenchair', 24, 55.4, 0.2), put('kitchenchair', 28, 55.6, -0.4), put('kitchenchair', 32.4, 56, 1.2), put('papers', 25, 48), put('papers', 21, 52), put('papers', 30, 48.4), put('papers', 26, 56), put('rubble', 19.4, 46.8, 0, 0.7), put('exit', 26, 45.2, BACK, 1, { up: 2.8 }),
      ...[21, 26, 31].map((u) => put('globelamp', u + 1, 48.6, 0, 1, { up: 2.84 })),
      // Parcels that were on their way.
      ...[46.6, 47.8, 49, 50.2, 51.4].map((v) => put('openshelf', 43.72, v, -Q)), ...[46.7, 47.7, 49.1, 50.3, 51.2].map((v, i) => put('parcel', 42.7 - (i % 2) * 0.3, v, i * 0.7, 0.9 + (i % 3) * 0.15)), put('parcel', 42.6, 47.3, 0.5, 0.8, { up: 0.33 }), put('parcel', 42.4, 50.7, 1.1, 0.7, { up: 0.33 }),
      put('trolley', 39.6, 48.4, 0.7), put('officedesk', 39, 51.6, 0.05), put('parcel', 39.4, 51.6, 0.3, 0.8, { up: 0.68 }), put('loungechair', 39, 52.9, 0.4), put('papers', 40.6, 54.4), put('counter', 40, 57.3, 0, 1), put('kettle', 40.8, 57.3, 0.4, 1, { up: 1.07 }),
      // The telephone exchange.
      put('rack', 9.2, 49, 0), put('rack', 12.7, 49, 0), put('rack', 9.2, 52.4, BACK), put('rack', 12.7, 52.4, BACK), put('officedesk', 10, 56.8, 0), put('loungechair', 10, 55.6, BACK + 0.3), put('papers', 13, 55), put('pipes', 11, 45.2, BACK), put('smalltv', 9.6, 56.9, 0, 1, { up: 0.68 }),
    ],
  }],
  things: [
    thing('kikimora', 0, 11, 54.4), thing('ammo', 0, 42.4, 56.6), thing('iodine', 0, 17.4, 56.8),
    thing('note', 0, 24, 47.4, 'Telegram that was not sent', 'All well here. Do not come for the holiday. Stop. Under it, in pencil: the lines were cut at noon. I kept every one of them.'),
  ],
};
/** Where people wrote their telegrams. */
function littleDesk(u: number, v: number, turn: number): Furniture[] {
  return [put('kitchentable', u, v, turn), put('kitchenchair', u + Math.sin(turn) * -0.75, v + 0.75, turn + 0.2)];
}

/** The furniture shop Rainbow, under the White House at the square. */
const RAINBOW: HousePlan = {
  name: 'Rainbow shop', ...frame([145.3, 82], [-0.82, 0.5723]), instead: [209650390], storey: 4.6, ceiling: 4.1, skin: 'dark', tint: [1.05, 1.02, 0.98], raise: 0.2,
  mass: [{ at: [0, 0, 8, 15], high: 4.45 }, { at: [50, 0, 58, 8], high: 4.45 }, { at: [50, 24, 67, 35], high: 4.45 }],
  signs: [{ lines: ['РАЙДУГА'], at: [28, -0.3], y: 4.85, width: 9, height: 1.3, turn: 0, dark: true, ink: '#b0472a' }, { lines: ['МЕБЛІ'], at: [12, -0.3], y: 3.9, width: 3.4, height: 0.6, turn: 0, dark: true }, { lines: ['ТЕЛЕВІЗОРИ'], at: [41, -0.3], y: 3.9, width: 5.4, height: 0.6, turn: 0, dark: true }],
  breaks: [{ floor: 0, at: [41, 6], r: 1.8 }],
  floors: [{
    rooms: [{ at: [8, 0, 32, 15], wall: 'plaster', floor: 'stone' }, { at: [32, 0, 50, 15], wall: 'rose', floor: 'stone' }, { at: [50, 8, 67, 24], wall: 'raw', floor: 'raw', dim: 0.12 }],
    openings: [
      door(20, 0, 4, 2.8), ...row('v', 0, 10.4, 14.6, 4.2, 3.6, 0.3, 3.4), ...row('v', 0, 25.4, 29.6, 4.2, 3.6, 0.3, 3.4), ...row('v', 0, 34.6, 47.4, 4.25, 3.6, 0.3, 3.4), gap(32, 7, 8, 3.3), door(50, 12), ...row('u', 67, 11, 21, 5, 2, 2, 3.2), ...row('v', 8, 62, 62, 1, 3, 2, 3.2),
    ],
    furniture: [
      // Rooms as people wanted them, each on its own piece of the floor.
      put('sofa', 12.2, 13.9, 0), put('loungechair', 10.4, 11.2, Q + 0.3), put('loungechair', 14, 11.6, -Q - 0.2), put('kitchentable', 12.3, 12, 0, 0.7), put('globelamp', 12.4, 12, 0, 1, { up: 3.14 }),
      put('wallunit', 15.4, 14.5, 0), put('wallunit', 16.56, 14.5, 0), put('wallunit', 17.72, 14.5, 0), put('smalltv', 16.56, 14.5, 0, 1, { up: 1.05 }), put('armchair', 16.6, 12.4, BACK),
      put('sideboard', 20.4, 14.5, 0), put('sideboard', 21.6, 14.5, 0), put('kitchentable', 21, 11.6, 0.05), put('kitchenchair', 20.3, 11.5, Q), put('kitchenchair', 21.8, 11.8, -Q - 0.3), put('kitchenchair', 21.2, 12.5, 0.1), put('globelamp', 21, 11.6, 0, 1, { up: 3.14 }), put('kettle', 21.1, 11.6, 1, 1, { up: 0.8 }),
      put('daybed', 25.4, 14.3, 0), put('nightstand', 26.9, 14.5, 0), put('bed', 28.6, 13.8, 0), put('nightstand', 29.7, 14.5, 0), put('armchair', 30.6, 12, -Q),
      put('sofa', 9, 5, Q), put('loungechair', 11, 3, 0.4), put('sideboard', 8.5, 8.4, Q), put('sofa', 26.6, 4.4, BACK + 0.15), put('armchair', 29.4, 3.4, 2.4), put('kitchentable', 27, 6, 0.3, 0.7), put('counter', 16.4, 6.6, 0.1, 0.9), put('register', 16.8, 6.6, 0.1, 1, { up: 1.07 }), ...[14, 26].map((u) => put('column', u, 9)),
      put('papers', 19, 5), put('papers', 24, 9), put('parcel', 13.4, 7, 0.4), put('rubble', 24, 2, 0, 0.7), put('wallunit', 31.6, 13.6, -Q), put('hangsign', 11.4, 10, 0, 1, { up: 2.8, text: 'ВІТАЛЬНІ' }), put('hangsign', 21, 10, 0, 1, { up: 2.8, text: 'КУХНІ' }), put('hangsign', 28, 10, 0, 1, { up: 2.8, text: 'СПАЛЬНІ' }),
      // Television sets, all of them off.
      ...[35, 38, 41].map((u) => put('shelf', u, 14.5, 0, 1.15)), ...[34.1, 34.9, 35.8, 37.2, 38, 38.8, 40.2, 41, 41.9].flatMap((u, i) => [put(i % 3 === 1 ? 'tv' : 'smalltv', u, 14.5, (i % 4 - 1.5) * 0.06, 1, { up: 0.76 }), ...(i % 4 === 2 ? [] : [put('smalltv', u, 14.5, (i % 3 - 1) * 0.08, 1, { up: 1.31 })])]),
      put('counter', 35.4, 5, 0.05, 0.9), put('tv', 34.8, 5, 0.1, 1, { up: 1.07 }), put('smalltv', 36, 5, -0.2, 1, { up: 1.07 }), put('smalltv', 38.4, 8.6, 1.1), put('tv', 37.6, 9.2, 2.6), put('parcel', 39.4, 9, 0.6, 1.2), put('column', 44.4, 9), put('counter', 46.6, 12, 0, 0.9), put('register', 46.2, 12, 0, 1, { up: 1.07 }),
      put('piano', 46.4, 5.4, 0.5), put('smallchair', 46, 7, 0.4, 1.4), ...[8.4, 9.02, 9.64].map((v) => put('stove', 49.5, v, -Q)), put('papers', 42, 11), put('papers', 36, 8), put('hangsign', 38, 11.6, 0, 1, { up: 2.8, text: 'ТЕЛЕВІЗОРИ' }), put('hangsign', 46.6, 10.6, 0, 1, { up: 2.8, text: 'КАСА' }),
      // The store behind.
      ...[53, 57, 61].map((u) => put('shelf', u, 23.4, 0, 1.4)), ...[52.4, 53.4, 56.4, 57.5, 60.4, 61.7].map((u, i) => put('parcel', u, 23.4, i * 0.5, 1, { up: i % 2 ? 0.75 : 0.2 })), ...[[55, 18], [55.5, 18.5], [59, 16], [63, 12], [63.4, 12.7], [62.7, 12.5]].map(([u, v], i) => put('parcel', u, v, i * 0.9, 1.3)), put('parcel', 63.1, 12.4, 0.3, 1.1, { up: 0.44 }),
      put('daybed', 65.9, 17, -Q), put('wallunit', 54, 8.5, BACK), put('wallunit', 55.2, 8.5, BACK), put('sofa', 58, 19.8, 0.4), put('trolley', 61.4, 18.4, 1.2), put('rubble', 65.6, 22.6, 0, 0.9), put('lamp', 58.6, 14, 0), put('kitchentable', 52, 16.6, Q), put('kitchentable', 52, 16.6, Q + 0.2, 1, { up: 0.8 }),
    ],
  }],
  things: [
    thing('kikimora', 0, 57, 14), thing('ammo', 0, 64.8, 9.6), thing('power', 0, 28.4, 9.6), thing('scrap', 0, 52, 21),
    thing('note', 0, 18, 7.6, 'Order slip of the furniture shop', 'One wall unit, walnut, paid in full. Delivery on Monday the 28th, after two. Please be at home.'),
  ],
};

/** The house of customer services: hairdresser, photographer, tailor, and people who could mend things. */
const SERVICES: HousePlan = {
  name: 'Services house', ...frame([300.4, -23.9], [0.5684, 0.8227]), instead: [84141575, 775759476], storey: 3.6, ceiling: 3.2, skin: 'ribs', tint: [1.35, 1.32, 1.24], raise: 0.25, parapet: 0.8,
  mass: [{ at: [0, 23, 12, 26], high: 4.2 }],
  signs: [{ lines: ['БУДИНОК ПОБУТУ'], at: [12, -0.3], y: 7.3, width: 11, height: 1, turn: 0, dark: true, ink: '#24505c' }, { lines: ['ПЕРУКАРНЯ'], at: [20, -0.3], y: 3.1, width: 4, height: 0.5, turn: 0, dark: true }, { lines: ['ФОТО'], at: [4, -0.3], y: 3.1, width: 2, height: 0.5, turn: 0, dark: true }],
  floors: [
    {
      rooms: [
        { at: [8, 0, 16, 23], wall: 'plaster', floor: 'stone' }, { at: [0, 0, 8, 10], wall: 'rose', floor: 'parquet' }, { at: [0, 10, 8, 16], wall: 'paint', floor: 'lino', dim: 0.06 }, { at: [0, 16, 8, 23], wall: 'paint', floor: 'lino' },
        { at: [16, 0, 24, 10], wall: 'tiles', floor: 'tiles' }, { at: [16, 10, 24, 23], wall: 'whitewash', floor: 'tiles' },
      ],
      openings: [
        door(12, 0, 3, 2.6), ...row('v', 0, 9.2, 9.2, 1, 1.4, 0.4, 2.7), ...row('v', 0, 14.8, 14.8, 1, 1.4, 0.4, 2.7), door(8, 4, 1.7), door(6, 10, 1.7), door(8, 20, 1.7), door(16, 4, 1.7), door(16, 12, 1.7),
        ...row('v', 0, 2.2, 5.8, 3.6, 2.6, 0.5, 2.7), ...row('u', 0, 18, 21.4, 3.4, 2.2), ...row('v', 0, 18.2, 21.8, 3.6, 2.6, 0.5, 2.7), ...row('u', 24, 12.5, 21, 4, 2.6), ...row('v', 23, 14, 14, 1, 2.4), ...row('v', 23, 20, 20, 1, 3),
      ],
      stairs: [{ at: [13, 13, 16, 20], up: 'v+' }],
      furniture: [
        put('sofa', 9, 9, Q), put('sofa', 9, 12, Q), put('kitchentable', 10.4, 10.6, 0.1, 0.7), put('planter', 15, 1, BACK), put('notice', 8.02, 6.6, Q, 1, { up: 2, text: 'ФОТОГРАФІЯ' }), put('notice', 15.98, 6.6, -Q, 1, { up: 2, text: 'ПЕРУКАРНЯ' }), put('counter', 10.4, 17, Q, 0.9), put('register', 10.4, 17.4, Q, 1, { up: 1.07 }), put('papers', 12, 6), put('papers', 11, 14.6), put('rubble', 9, 22, 0, 0.6), put('globelamp', 12, 5, 0, 1, { up: 2.24 }), put('globelamp', 11, 11, 0, 1, { up: 2.24 }),
        // The hairdresser.
        ...[2, 4.6, 7.2].flatMap((v, i) => [put('vanity', 23.72, v, -Q), put('barberchair', 22.4, v, Q + (i === 1 ? -0.7 : 0.1))]), put('dryer', 17, 9.4, 0), put('dryer', 18.2, 9.4, 0.1), put('dryer', 19.4, 9.4, -0.1), put('sinks', 16.4, 7.2, Q, 0.8), ...[17.4, 18.2, 19].map((u) => put('kitchenchair', u, 0.8, BACK + (u - 18) * 0.2)), put('papers', 19.6, 5), put('coats', 22.4, 9.6, 0, 0.7),
        // The photographer.
        put('photoscreen', 2.6, 8.8, 0), put('kitchenchair', 2.6, 7.5, 0.2), put('camera', 2.9, 4.4, BACK), put('officedesk', 6.6, 7, -Q), put('sideboard', 0.5, 2, Q), put('portraits', 3, 0.9, BACK, 2), put('papers', 4.6, 5.6), put('openshelf', 7.68, 1.6, -Q),
        put('sinks', 0.4, 12.6, Q, 0.8), put('kitchentable', 3, 15.4, 0), put('papers', 4, 13), put('openshelf', 7.7, 13.6, -Q), put('papers', 3, 15.4, 0, 1, { up: 0.79 }),
        // Shoes and watches.
        put('counter', 4.6, 18.2, 0, 0.8), put('openshelf', 1, 22.7, 0), put('openshelf', 2.1, 22.7, 0), put('openshelf', 3.2, 22.7, 0), put('sewing', 6.4, 22.4, 0), put('clock', 0.14, 19.7, Q, 0.7, { up: 1.8 }), put('clock', 5, 22.86, 0, 0.5, { up: 1.9 }), put('clock', 5.8, 22.86, 0, 0.6, { up: 2.1 }), put('papers', 4, 20.6),
        // Dry cleaning.
        put('counter', 19, 14.6, Q, 0.8), ...[12.6, 15, 17.4].map((v) => put('coats', 22, v, 0.1 * (v - 15))), put('bath', 23.2, 21.6, 0), put('bath', 21.8, 21.6, 0), put('machine', 17, 22.3, 0), put('machine', 18.2, 22.3, 0), put('rubble', 22.6, 19.4, 0, 0.5), put('papers', 18, 18),
      ],
    },
    {
      rooms: [{ at: [8, 0, 16, 23], wall: 'plaster', floor: 'lino' }, { at: [16, 0, 24, 23], wall: 'blue', floor: 'parquet' }, { at: [0, 0, 8, 12], wall: 'paint', floor: 'lino' }, { at: [0, 12, 8, 23], wall: 'wallpaper', floor: 'parquet' }],
      openings: [
        door(16, 5), door(8, 5), door(8, 17), ...row('v', 0, 9.8, 14.2, 2.2, 1.9), ...row('v', 0, 18, 22, 4, 2.8), ...row('v', 0, 2, 6, 4, 2.8), ...row('u', 24, 2.5, 21, 3.7, 2.6), ...row('u', 0, 2.5, 21, 3.7, 2.4), ...row('v', 23, 10, 14, 4, 2.4), ...row('v', 23, 20, 20, 1, 3), ...row('v', 23, 4, 4, 1, 2.8),
      ],
      furniture: [
        put('sofa', 9, 11, Q), put('planter', 12, 1, BACK), put('papers', 11, 8), put('papers', 10.6, 18), put('notice', 15.98, 7.8, -Q, 1, { up: 2, text: 'АТЕЛЬЄ' }), put('notice', 8.02, 7.8, Q, 1, { up: 2, text: 'РЕМОНТ' }), put('notice', 8.02, 14.8, Q, 1, { up: 2, text: 'ДИРЕКТОР' }), put('coats', 9, 21.6, 0.2),
        // The tailors.
        ...[2.4, 5, 7.6, 10.2].flatMap((v, i) => [put('sewing', 22.6, v, -Q), put('kitchenchair', 21.7, v + 0.1, Q + (i % 2 ? 0.7 : -0.1))]), put('table', 19.4, 13.4, Q), put('table', 19.4, 14.9, Q), put('coats', 18, 21, 0), put('coats', 20.6, 20.4, 0.4), put('coats', 17, 10, Q), put('mirror', 16.14, 16, Q), put('papers', 19.6, 9), put('papers', 20, 17), put('rubble', 22.6, 21.6, 0, 0.6), put('globelamp', 20, 6, 0, 1, { up: 2.24 }), put('globelamp', 20, 14, 0, 1, { up: 2.24 }),
        // Television sets to be mended.
        put('kitchentable', 1, 3.4, Q), put('kitchentable', 1, 5.4, Q), put('tv', 0.9, 3.2, Q, 1, { up: 0.8 }), put('smalltv', 0.9, 5, Q + 0.5, 1, { up: 0.8 }), put('smalltv', 0.8, 5.8, Q, 1, { up: 0.8 }), put('kitchenchair', 2, 4, -Q), put('shelf', 4, 11.5, 0, 1.2), ...[3, 3.8, 4.8].map((u, i) => put('smalltv', u, 11.5, i * 0.2 - 0.2, 1, { up: i === 1 ? 1.31 : 0.76 })), put('tv', 5.6, 1.6, 2), put('parcel', 6.8, 2, 0.4), put('papers', 4.4, 6.6),
        put('officedesk', 3.6, 18.6, 0.05), put('loungechair', 3.6, 20, 0), put('kettle', 4.2, 18.5, 0, 1, { up: 0.68 }), put('cardindex', 1.4, 13, BACK), put('wallunit', 5.4, 12.5, BACK), put('portraits', 6.6, 22.6, 0, 3), put('papers', 5, 16), put('armchair', 6.4, 20.6, -0.9),
      ],
    },
  ],
  things: [
    thing('kikimora', 1, 19.4, 7), thing('medkit', 0, 19.6, 20.8), thing('ammo', 1, 5.8, 9.8), thing('scrap', 1, 13, 22),
    thing('note', 0, 5.4, 3.6, 'Envelope from the photographer', 'Wedding, 26 April. Two prints, never collected. Everybody on them has a white shadow. Below, the photographer: the film was good. It was the air.'),
  ],
};

/** A dormitory with one staircase from the street up to the last floor. The two floors in between are shut. */
const climb = (n: number): Stairs => ({ at: n % 2 ? [24, 10, 30, 12] : [24, 8, 30, 10], up: n % 2 ? 'u-' : 'u+' });
const WELL: HouseRoom = { at: [21, 7, 33, 12], wall: 'paint', floor: 'tiles', holds: [] };
const wellLight = row('v', 12, 22.4, 31.6, 9.2, 1.6);
/** A room for two or three people. `v` is the wall with the door, and `out` says on which side of it the room lies. */
const lodging = (u: number, back: boolean, i: number): Furniture[] => {
  const near = back ? 1 : -1, v = back ? 7 : 5, far = v + near * 3.85, head = back ? 0 : BACK;
  return [
    put('bed', u - 1.9, far, head), ...(i % 3 === 1 ? [] : [put('bed', u + 1.9, far, head)]), put('nightstand', u - 1.05, v + near * 4.6, head), put(i % 2 ? 'kitchentable' : 'sideboard', u + 1.75, v + near * 1.45, -Q, 1),
    ...(i % 2 ? [put('kettle', u + 1.75, v + near * 1.3, i, 1, { up: 0.8 }), put('kitchenchair', u + 0.9, v + near * 1.6, Q + 0.4)] : [put('smalltv', u + 1.8, v + near * 1.45, -Q, 1, { up: 1.09 })]), put('papers', u - 0.4, v + near * 2.6),
  ];
};
const PAPER = ['wallpaper', 'blue', 'rose', 'wallpaper', 'paint'] as const;
/** A floor with rooms on both sides of the corridor. */
const lived = (n: number, more: Furniture[], keep: (i: number) => boolean = () => true): HouseFloor => ({
  rooms: [
    ...([[14, 0, 20, 5], [20, 0, 25, 5], [25, 0, 30, 5], [30, 0, 35, 5], [35, 0, 40, 5]] as Rect[]).map((at, i) => ({ at, wall: PAPER[(i + n) % 5], floor: 'parquet' as const })),
    { at: [14, 5, 40, 7], wall: 'paint', floor: 'lino', holds: [] }, WELL, { at: [33, 7, 40, 12], wall: 'tiles', floor: 'tiles', holds: ['fridge', 'cupboard'] }, { at: [14, 7, 21, 12], wall: PAPER[n % 5], floor: 'parquet' },
  ],
  openings: [...[17, 22, 27, 32, 37].map((u) => door(u, 5, 1.7, 2.15)), gap(27, 7, 10, 2.4), door(37, 7, 1.7, 2.15), door(17, 7, 1.7, 2.15), ...row('v', 0, 17, 17, 1, 2.4), ...row('v', 0, 22.5, 37.5, 5, 2.2), ...wellLight, ...row('v', 12, 17, 17, 1, 2.6), ...row('v', 12, 35.2, 35.2, 1, 2.4)],
  stairs: n < 4 ? [climb(n)] : undefined,
  furniture: [
    ...[17, 22, 27, 32, 37].flatMap((u, i) => (keep(i) ? lodging(u, false, i + n) : [])), ...lodging(17, true, n),
    ...[8.6, 9.22].map((v) => put('stove', 39.5, v, -Q)), put('sinks', 38, 11.62, 0, 0.8), put('kitchentable', 34.6, 10.6, 0.1), put('kettle', 34.8, 10.6, 0, 1, { up: 0.8 }), put('kitchenchair', 35.6, 10.4, -Q),
    put('notice', 21.02, 9, Q, 0.8, { up: 1.7, text: `${n + 1} ПОВЕРХ` }), put('papers', 19, 6), put('papers', 34, 6), ...more,
  ],
});
const shut = (n: number): HouseFloor => ({
  rooms: [WELL], openings: wellLight, stairs: [climb(n)],
  furniture: [put('notice', 21.02, 9, Q, 0.8, { up: 1.7, text: `${n + 1} ПОВЕРХ` }), put('notice', 27, 7.02, BACK, 0.9, { up: 1.6, text: 'ЗАКРИТО' }), ...(n % 2 ? [put('papers', 31.6, 9.4), put('kitchenchair', 32.2, 11.2, -0.6)] : [put('parcel', 21.6, 11.4, 0.5), put('papers', 32, 10)])],
});
const DORMITORY: HousePlan = {
  name: 'Dormitory No. 16', ...frame([-253.1, -182.6], [0.8105, -0.5858]), instead: [84141319], storey: 3, ceiling: 2.6, skin: 'concrete', tint: [1.2, 1.18, 1.1], raise: 0.3, parapet: 0.8,
  mass: [{ at: [0, 0, 14, 12], high: 14.95, skin: 'office' }, { at: [40, 0, 58, 12], high: 14.95, skin: 'office' }, ...([[14, 0, 40, 7], [14, 7, 21, 12], [33, 7, 40, 12]] as Rect[]).map((at) => ({ at, low: 6, high: 12, skin: 'office' as const }))],
  breaks: [{ floor: 4, at: [37.5, 2.5], r: 1.6 }],
  signs: [{ lines: ['ГУРТОЖИТОК № 16'], at: [27, -0.3], y: 2.75, width: 5, height: 0.5, turn: 0, dark: true }],
  floors: [
    {
      rooms: [
        { at: [24, 0, 30, 5], wall: 'paint', floor: 'tiles' }, { at: [20, 0, 24, 5], wall: 'wallpaper', floor: 'lino' }, { at: [30, 0, 40, 5], wall: 'rose', floor: 'parquet' }, { at: [14, 0, 20, 5], wall: 'wallpaper', floor: 'parquet' }, { at: [14, 5, 40, 7], wall: 'paint', floor: 'lino', holds: [] },
        WELL, { at: [33, 7, 40, 12], wall: 'tiles', floor: 'tiles', holds: ['fridge', 'cupboard'] }, { at: [14, 7, 21, 12], wall: 'blue', floor: 'parquet' },
      ],
      openings: [
        door(27, 0, 2.2, 2.4), gap(27, 5, 4, 2.4), door(24, 2, 1.7, 2.15), door(35, 5, 1.7, 2.15), door(17, 5, 1.7, 2.15), gap(27, 7, 10, 2.4), door(37, 7, 1.7, 2.15), door(17, 7, 1.7, 2.15),
        ...row('v', 0, 17, 22, 5, 2.2), ...row('v', 0, 32.5, 37.5, 5, 2.4), ...wellLight, ...row('v', 12, 17, 17, 1, 2.6), ...row('v', 12, 35.2, 35.2, 1, 2.4),
      ],
      stairs: [climb(0)],
      furniture: [
        ...lodging(17, false, 0), ...lodging(17, true, 1), put('officedesk', 21.6, 4.4, 0), put('loungechair', 21.4, 3, BACK), put('smalltv', 21, 4.5, 0.3, 1, { up: 0.68 }), put('notice', 23.98, 3.7, -Q, 0.7, { up: 1.7, text: 'КОМЕНДАНТ' }), put('postboxes', 29.88, 2.2, -Q), put('papers', 27, 3), put('exit', 27, 0.2, BACK, 1, { up: 2.34 }),
        // The room where everybody watched television.
        put('kitchentable', 39.4, 2.6, -Q), put('tv', 39.4, 2.6, -Q, 1, { up: 0.8 }), put('sofa', 35.4, 1.7, Q), put('sofa', 33.2, 3, Q), ...[36.8, 37.2].map((u, i) => put('kitchenchair', u, 1.4 + i * 2.4, Q + i * 0.4)), put('armchair', 31, 4.2, 0.6), put('papers', 35, 3.8), put('openshelf', 31, 0.32, BACK), put('globelamp', 35, 2.5, 0, 1, { up: 1.64 }),
        ...[8.6, 9.22].map((v) => put('stove', 39.5, v, -Q)), put('sinks', 38, 11.62, 0, 0.8), put('kitchentable', 34.6, 10.6, 0.1), put('kitchenchair', 35.6, 10.4, -Q), put('papers', 20, 6), put('rubble', 38.8, 6, 0, 0.4), put('notice', 21.02, 9, Q, 0.8, { up: 1.7, text: '1 ПОВЕРХ' }),
      ],
    },
    lived(1, [put('ball', 25, 5.7), put('doll', 32.8, 2, 0.4)]), shut(2), shut(3),
    lived(4, [put('tree', 37.4, 2.4, 0, 0.42), put('papers', 36, 3.4), put('bed', 39.2, 1.2, 0.2), put('parcel', 28.8, 6.3, 0.5)], (i) => i !== 4),
  ],
  things: [
    thing('monster', 1, 27, 6), thing('monster', 4, 34, 6), thing('ammo', 1, 32.4, 3.4), thing('medkit', 4, 15.4, 8.4), thing('charge', 4, 38.8, 4),
    thing('note', 0, 22.6, 1.2, 'Book of the night porter', 'Room fifty-two did not come back from the night shift. Room fifty-three went to look for him. After that I stopped writing down the rooms.'),
  ],
};


export const NEW_HOUSES: HousePlan[] = [KINDERGARTEN, POST, RAINBOW, SERVICES, DORMITORY];
