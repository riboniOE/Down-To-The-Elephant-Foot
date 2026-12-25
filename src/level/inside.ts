import type { LevelSource, MapData } from './city';
import type { Ghost, InsidePlan, Lamp, Prop, Room, Storey } from './rooms';
import type { Spot } from './shapes';

/**
 * The Foot, inside Block Four. Places are metres east and south of reactor four, as in the yards around it, and heights
 * are those that the plant itself uses: the turbine hall stands at 0, the long corridor and the control room at +10,
 * the hall of the reactor at +35.5, the room under the reactor at +9 and the Elephant's Foot at +6.
 *
 * What is known: those heights, the rooms 305/2, 304/3, 301/5, 301/6 and 217/2 and the way the melt took through them, the lid
 * on its edge at 15 degrees between +25 and +43, and that the Foot lies 15 metres south-east of the reactor.
 * The size and shape of most rooms, the stairs, the ladder and the flooded corridors are our own guess.
 */
const place = ([sx, sz]: Spot) => (x: number, z: number): Spot => [x + sx, z + sz];
/** Floors that lie above each other are laid out side by side; see rooms.ts. */
const SHIFT = { block: [0, 0], hall: [-90, 0], under: [0, 0], water: [66, 0] } satisfies Record<string, Spot>;
const A = place(SHIFT.block), B = place(SHIFT.hall), C = place(SHIFT.under), D = place(SHIFT.water);

const room = (x0: number, z0: number, x1: number, z1: number, y: number, top: number, wall: Room['wall'], floor: Room['floor'], more: Partial<Room> = {}): Room =>
  ({ at: [x0, z0, x1, z1], y, top, wall, floor, ...more });
const wet = (x0: number, z0: number, x1: number, z1: number, top = 8.7): Room => room(x0, z0, x1, z1, 6, top, 'bare', 'slab', { water: 0.35 });

const STOREYS: Storey[] = [
  { shift: SHIFT.block, rooms: [
    room(-36, 66, 104, 130, 0, 30, 'hall', 'slab'),
    room(94, 130, 98, 134, 0, 4, 'bare', 'slab'),
    room(40, 66, 56, 68, 0, 30, 'hall', 'steel', { stairs: { to: 10, along: 'x' } }),
    room(56, 66, 60, 68, 10, 30, 'hall', 'steel'),
    room(56, 64, 60, 66, 10, 12.8, 'paint', 'tiles'),
    // The long corridor, called golden for its metal panels.
    room(-20, 60, 86, 64, 10, 13.2, 'gold', 'tiles'),
    room(28, 58, 30, 60, 10, 12.6, 'paint', 'tiles'),
    room(8, 46, 32, 58, 10, 13.4, 'paint', 'tiles'),
    room(10, 58, 12, 60, 10, 12.6, 'paint', 'tiles'),
    room(-4, 58, -2, 60, 10, 12.6, 'paint', 'marble'),
    // Control Room 4.
    room(-24, 44, 2, 58, 10, 14.4, 'paint', 'marble'),
    room(-26, 52, -24, 54, 10, 12.8, 'bare', 'slab'),
    room(-28, 34, -26, 54, 10, 12.6, 'bare', 'slab'),
    room(-28, 32, -10, 34, 10, 12.6, 'bare', 'slab'),
    room(-10, 30, -6, 36, 10, 39.5, 'bare', 'slab'),
  ] },
  { shift: SHIFT.hall, rooms: [
    room(-10, 30, -6, 36, 35.5, 39.5, 'bare', 'slab'),
    room(-8, 26, -6, 30, 35.5, 38.2, 'burnt', 'slab'),
    room(-8, -26, 28, 26, 35.5, 62, 'burnt', 'steel'),
  ] },
  { shift: SHIFT.under, rooms: [
    room(0, -10, 20, 10, 9, 15, 'burnt', 'slab', { open: true }),
    room(20, 4, 22, 6, 9, 11.6, 'burnt', 'slab'),
    room(22, 0, 30, 10, 9, 12, 'burnt', 'slab'),
    room(26, 10, 28, 12, 9, 11.5, 'bare', 'slab'),
    room(22, 12, 42, 14, 9, 11.6, 'bare', 'slab'),
    room(40, 14, 42, 22, 9, 11.6, 'bare', 'slab'),
    room(38, 22, 44, 26, 9, 11.8, 'bare', 'slab'),
  ] },
  { shift: SHIFT.water, rooms: [
    wet(38, 20, 46, 28, 9),
    wet(22, 24, 38, 26, 8.5),
    wet(6, 16, 22, 28, 9.4),
    wet(-2, 20, 6, 22, 8.5),
    wet(-4, -14, -2, 22, 8.5),
    wet(-2, -12, 2, -10, 8.5),
    wet(2, -18, 18, -6, 9.4),
    wet(18, -10, 22, -8, 8.5),
    wet(22, -10, 24, 4, 8.5),
    // Room 217/2.
    room(16, 4, 30, 14, 6.4, 10, 'burnt', 'slab'),
    room(30, 10, 32, 12, 6.4, 9, 'bare', 'slab'),
    room(32, 10, 40, 12, 6.4, 9, 'bare', 'slab', { stairs: { to: 2.4, along: 'x' } }),
  ] },
];

const PIT = B(10, 0), HOLE = C(42, 24);
const WARM: Lamp['color'] = [1, 0.86, 0.6], COLD: Lamp['color'] = [0.8, 0.95, 1], RED: Lamp['color'] = [1, 0.16, 0.08], EMBER: Lamp['color'] = [1, 0.36, 0.08], GLOW: Lamp['color'] = [0.62, 1, 0.42], DUST: Lamp['color'] = [0.6, 0.72, 0.85];
const tube = (at: Spot, y: number, when: Lamp['when'] = 'then', color = WARM, power = 1.2, range = 9): Lamp => ({ at, y, color, power, range, when, tube: true });
const light = (at: Spot, y: number, color: Lamp['color'], power: number, range: number, when: Lamp['when'] = 'both'): Lamp => ({ at, y, color, power, range, when });
const every = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

const LAMPS: Lamp[] = [
  // The turbine hall: its roof burned that night. Later, daylight falls through the same holes.
  ...[[4, 92], [26, 112], [-22, 104]].flatMap(([x, z]) => [light(A(x, z), 25, EMBER, 4.2, 62, 'then'), light(A(x, z), 26, DUST, 4, 58, 'now')]),
  ...every(46, 98, 13).flatMap((x) => [82, 114].map((z) => tube(A(x, z), 20, 'then', WARM, 3.2, 40))),
  tube(A(96, 132), 3.8, 'both', RED, 0.9, 9), light(A(40, 71), 5, RED, 1.3, 13), light(A(57, 69), 14, RED, 1.2, 12),
  light(A(74, 106), 20, DUST, 1.9, 50, 'now'),
  ...every(-16, 80, 8).map((x) => tube(A(x, 62), 13.1, 'then')),
  ...[-12, 36, 60, 78].map((x) => tube(A(x, 62), 13.1, 'now', RED, 0.75, 9)),
  ...[13, 21, 28].map((x) => tube(A(x, 52), 13.3, 'then', COLD, 1.2, 10)), tube(A(20, 48), 13.3, 'now', COLD, 0.55, 9),
  ...[-20, -13, -6, 0].map((x) => tube(A(x, 54), 14.3, 'then', WARM, 1.3, 11)), light(A(-11, 49), 13, GLOW, 0.65, 10, 'now'), tube(A(-3, 57), 14.3, 'now', RED, 0.6, 8),
  ...[[-27, 47], [-27, 38], [-18, 33]].map(([x, z]) => tube(A(x, z), 12.5, 'then', WARM, 1, 9)), tube(A(-27, 42), 12.5, 'now', RED, 0.7, 9),
  tube(A(-8, 35), 15, 'both', RED, 0.9, 12), tube(A(-8, 35), 27, 'both', RED, 0.9, 12), tube(B(-8, 35), 39, 'both', RED, 0.9, 10),
  // What shines out of the open reactor. The shadows it throws are the places that are safe.
  light(B(10, 4.5), 39.6, [0.75, 0.92, 1.1], 3.4, 60, 'then'), light(B(10, 4.5), 52, EMBER, 0.5, 60, 'then'),
  light(B(2, 12), 60, DUST, 1.5, 46, 'now'), light(B(20, -14), 60, DUST, 1.1, 42, 'now'), light(B(10, -5), 37, EMBER, 0.7, 14, 'now'),
  // Under the reactor the melt still glows a little. In truth it has been cold for years.
  light(C(10, -7), 21, DUST, 1.5, 22), light(C(14, 7), 10.6, EMBER, 1.5, 12), light(C(3, 2), 10.6, EMBER, 1.1, 10), light(C(21, 5), 10.2, EMBER, 1.2, 9), light(C(25, 5), 11, EMBER, 1.2, 10),
  ...[[27, 13], [35, 13], [41, 17], [41, 23]].map(([x, z]) => light(C(x, z), 10, EMBER, 0.8, 7)), tube(C(32, 13), 11.5, 'both', RED, 0.5, 8),
  tube(D(42, 24), 8.9, 'both', GLOW, 0.8, 9), tube(D(30, 25), 8.4, 'both', RED, 0.7, 8), tube(D(14, 22), 9.3, 'both', GLOW, 0.8, 12), tube(D(0, 21), 8.4, 'both', RED, 0.6, 7),
  tube(D(-3, 10), 8.4, 'both', RED, 0.7, 8), tube(D(-3, -4), 8.4, 'both', GLOW, 0.5, 8), tube(D(10, -12), 9.3, 'both', GLOW, 0.8, 12), tube(D(23, -5), 8.4, 'both', RED, 0.7, 8),
  light(D(20.6, 9), 7.6, EMBER, 1.9, 13), light(D(26, 6), 9, EMBER, 0.6, 10), tube(D(33, 11), 8.9, 'both', COLD, 1.1, 10),
];

const EXITS: InsidePlan['exits'] = [
  { at: A(41, 66.06), y: 3.4, turn: 0, arrow: '↑' }, { at: A(58, 66.06), y: 3.2, turn: 0, arrow: '↑' },
  { at: A(29, 60.06), y: 2.88, turn: 0, arrow: '↑' }, { at: A(11, 57.94), y: 2.98, turn: Math.PI, arrow: '↑' },
  { at: A(-23.94, 53), y: 3.3, turn: Math.PI / 2, arrow: '↑' }, { at: A(-6.06, 33), y: 3.2, turn: -Math.PI / 2, arrow: '↑' },
  { at: B(-7, 30.06), y: 3.1, turn: 0, arrow: '↑' }, { at: B(6.4, -9.9), y: 2, turn: Math.PI, arrow: '↓', post: true },
  { at: C(19.94, 5), y: 3.1, turn: -Math.PI / 2, arrow: '↑' }, { at: C(27, 9.94), y: 2.7, turn: Math.PI, arrow: '↑' }, { at: C(39.8, 25.2), y: 1.9, turn: Math.PI, arrow: '↓', post: true },
  { at: D(38.06, 25), y: 2.7, turn: Math.PI / 2, arrow: '↑' }, { at: D(6.06, 21), y: 2.95, turn: Math.PI / 2, arrow: '↑' },
  { at: D(-3, -13.94), y: 1.8, turn: 0, arrow: '→' }, { at: D(39.94, 11), y: 2.7, turn: -Math.PI / 2, arrow: '↓', dark: true }, { at: D(17.94, -9), y: 2.95, turn: -Math.PI / 2, arrow: '↑' },
];
/** Height of the floor in front of a sign. */
function floorNear(x: number, z: number, turn: number): number {
  const [px, pz] = [x + Math.sin(turn) * 0.7, z + Math.cos(turn) * 0.7];
  const here = STOREYS.flatMap(({ shift: [sx, sz], rooms }) => rooms.filter(({ at: [x0, z0, x1, z1] }) => px > x0 + sx && px < x1 + sx && pz > z0 + sz && pz < z1 + sz)).at(-1);
  return here?.y ?? 0;
}
LAMPS.push(...EXITS.map(({ at: [x, z], y, turn }): Lamp => light([x + Math.sin(turn) * 0.7, z + Math.cos(turn) * 0.7], floorNear(x, z, turn) + y, [0.25, 1, 0.55], 0.8, 6)));

/** The curved wall of instruments in the control room, and the consoles in front of it. */
const arc = (kind: 'panel' | 'console', r: number, half: number, n: number): Prop[] => Array.from({ length: n }, (_, i) => {
  const a = ((i + 0.5) / n - 0.5) * 2 * half;
  return { kind, at: A(-11 + Math.sin(a) * r, 60 - Math.cos(a) * r), turn: -a, size: i };
});
const p = (kind: Prop['kind'], at: Spot, turn = 0, size = 1, up = 0): Prop => ({ kind, at, turn, size, up });

const PROPS: Prop[] = [
  // Two turbines belonged to each reactor. These are numbers seven and eight.
  p('turbine', A(66, 98), 0.02), p('turbine', A(8, 92), -0.02),
  ...[[-26, 80], [-12, 112], [2, 114], [18, 108], [32, 118], [30, 78], [-6, 78], [44, 104], [86, 112], [82, 78], [92, 92], [54, 118]].map(([x, z], i) => p('rubble', A(x, z), i, 0.9 + (i % 3) * 0.45)),
  ...[[24, 84, 0.4], [38, 110, 1.2], [78, 118, 0.2], [52, 80, 0.9], [-18, 96, 1.4]].map(([x, z, t]) => p('slab', A(x, z), t)),
  ...every(-24, 96, 24).flatMap((x) => [p('pillar', A(x, 74)), p('pillar', A(x, 124))]),
  p('truss', A(14, 104), 0.5), p('truss', A(-14, 88), -0.7), p('truss', A(36, 92), 1.9), p('cables', A(50, 90)), p('cables', A(20, 100)),
  p('fire', A(2, 104)), p('fire', A(24, 118)), p('fire', A(-24, 92)),
  // The ceiling of the corridor has come down here, so the way leads through the computer room.
  p('slab', A(20, 61), 0.25), p('slab', A(20.5, 63), -0.3), p('slab', A(23, 62), 1.4), p('rubble', A(17.6, 62.4), 0, 0.8), p('rubble', A(25.6, 61.6), 0, 0.9),
  p('cables', A(24, 62)), p('cables', A(44, 62)), p('cables', A(4, 62)), p('rubble', A(68, 61.4), 1, 0.6), p('rubble', A(48, 63.2), 2, 0.45), p('rubble', A(-10, 63.2), 2, 0.5),
  ...[12, 15, 18, 21, 24].flatMap((x) => [p('cabinet', A(x, 47.2)), ...(x === 12 ? [] : [p('cabinet', A(x + 1, 52.6))])]), p('desk', A(28, 50), 1.57),
  ...arc('panel', 15, 0.8, 11), ...arc('console', 11.6, 0.62, 7), p('desk', A(-14, 54.4)), p('desk', A(-8.6, 54.4)), p('button', A(-11, 49)),
  p('ladder', A(-6.4, 33), Math.PI), p('ladder', B(-6.4, 33), Math.PI),
  // The hall of the reactor. Everything heavy that lies here throws a shadow.
  p('lid', B(10, -0.4)), p('crane', B(-5, 4), 0.1),
  p('slab', B(-3.4, 19), 0.1, 1.1), p('slab', B(3, 16), -0.3, 1.1), p('slab', B(-5.6, 12), 0.2, 1.15), p('slab', B(16, 18), 0.4, 1.1), p('slab', B(23, 9), 1.2, 1.1), p('slab', B(24, -4), 1.5, 1.1),
  p('rubble', B(10, 21), 0, 1.2), p('rubble', B(24, 22), 1, 1.4), p('rubble', B(-4, -14), 2, 1.3), p('rubble', B(18, -20), 3, 1.5), p('rubble', B(4, -22), 1, 1), p('rubble', B(25, -14), 0, 1.1),
  p('truss', B(18, 20), 0.6), p('truss', B(2, -18), 2.4), p('truss', B(22, 0), 1.5), p('cables', B(4, 8)), p('cables', B(20, -10)),
  // Room 305/2: the bottom plate of the reactor has sunk four metres and lies here, tilted, in what flowed past it.
  p('plate', C(9.6, 2.2)), p('lava', C(16.6, 7.4), 0, 1.3), p('lava', C(2, 6.4), 1, 1.1), p('lava', C(17.4, 1), 2, 0.8), p('rubble', C(2.4, -7.6), 1, 0.8), p('rubble', C(17.6, -7.4), 2, 0.9), p('cables', C(10, -2)),
  p('stream', C(20, 5), 0, 1.4), p('stream', C(24, 6), -0.4, 1.6), p('lava', C(29, 1.2), 0, 1), p('lava', C(23, 9), 1, 0.7), p('rubble', C(28.8, 8.8), 1, 0.6),
  p('stream', C(27, 11), 1.57, 1), p('stream', C(31, 13), 0, 1), p('stream', C(37, 13), 0, 1), p('stream', C(41, 17), 1.57, 1), p('stream', C(41, 22), 1.4, 1),
  p('cables', C(34, 13)), p('cables', C(41, 19)),
  // Steam corridors: rows of pipes that led the steam down into the pool.
  p('lava', D(44.8, 21.2), 0, 0.8), p('stream', D(42, 21), 0.3, 0.8),
  ...[[10, 18.6], [18, 18.6], [10, 22.6], [18, 27]].map(([x, z]) => p('pipes', D(x, z))), p('valve', D(14, 18.6)), p('valve', D(21, 17)), p('valve', D(20.6, 21.6)),
  ...[[6, -15], [15, -15], [10, -8.6]].map(([x, z]) => p('pipes', D(x, z))), p('valve', D(8.6, -13)), p('valve', D(6, -7)),
  p('cables', D(30, 25)), p('cables', D(-3, 4)), p('cables', D(23, -4)),
  // The Foot, in the corner, 15 metres from the reactor. More of it hangs from the cable holes above.
  p('foot', D(18.6, 11.4)), p('lava', D(24.6, 13), 0, 0.8), p('lava', D(17, 5.4), 1, 0.7), p('cables', D(24, 8)),
];

const g = (at: Spot, turn: number, to: Spot, hail: string, hint: string, after?: Ghost['after']): Ghost => ({ at, turn, to, hail, hint, after });
const WEST = { hint: 'It is done. The west door is open now. Follow the passage behind it to the ladder.', to: A(-25, 53) };
/** They have no names here, and none of them stands for a certain person. */
const GHOSTS: Ghost[] = [
  g(A(91, 127), -2.2, A(37, 69), 'You can see me? Then listen. We are the night shift. For you it was forty years ago. For us it is always 01:23. One of us will walk ahead of you. Follow the light.',
    'Cross the hall to the far side. Steel stairs go up along the north wall. That is your way.'),
  g(A(40, 76), 2, A(41, 67), 'The machine is still running down. I have been listening to it for forty years, and it never stops.',
    'Up these stairs and through the door at the top. Then left, along the golden panels.'),
  g(A(36.5, 75), 2.5, A(41, 67), 'You are the first one who does not make us cold. We are not what hunts you here. We only work here.',
    'The stairs are right there. The control room is up on the long corridor.'),
  g(A(61.4, 61), 1.2, A(36, 62), 'I was only going to fetch something. I have been walking along this corridor ever since.',
    'West, that way. The ceiling is down further on, so go round through the computer room.'),
  g(A(26.6, 50), 1.6, A(11, 58), 'The computer wrote everything down until 01:22:30. Then something asked us what we wished for. We thought it was a joke.',
    'Out through the door in the corner. Right along the corridor, and then the first door on the right.'),
  g(A(-14.6, 51.2), 0.15, A(-11, 49), 'We wished for three things that night. Current, so that the pumps would not stop. Silence from the alarms. One more minute.',
    'The red button, in the middle of the desk. As long as nobody presses it, this minute does not end.', WEST),
  g(A(-7.6, 51.2), -0.2, A(-11, 49), 'You carry them. The current, the silence, the minute. They were made for us, and they hold us here.',
    'Press the red button first. Then take the stones down, to where they came from.', WEST),
  g(A(-18, 53), 0.6, A(-11, 49), 'Is my shift over? Nobody has come to relieve me.',
    'The west door is locked from the desk. Press the red button, and it opens.', WEST),
  g(A(-11.2, 56), 0, A(-11, 49), 'We are not dead yet, and not alive any more. It is one minute before. Can you make it go on?',
    'The red button. It is all right. It has been pressed before.', WEST),
  g(A(-7, 31.2), 2.6, A(-6.4, 33), 'We climbed up here to see what had happened. There was no roof any more. Only light.',
    'Up the ladder. When the siren sounds, stand behind something thick, and wait until it is over.'),
  g(B(-4.6, 23), 2.8, B(10, -9.8), 'I looked down into it. Only for a moment. A moment was enough.',
    'Go round the shaft to the far side. The railing is broken there, and that is the way down.'),
  g(B(13.4, -12), -0.6, B(10, -5), 'There is no other way out of here. The stairs are gone. The only way goes through it.',
    'Step over the edge, here where the railing is missing. The suit will hold. Down there, follow what flowed.'),
  g(C(14.6, -5.6), 1, C(21, 5), 'You fell just as it fell. It went through steel and concrete, and it did not hurry.',
    'Through the gap in the wall, there. Follow the black stream until it ends at a hole.'),
  g(C(39.2, 23), -1.6, HOLE, 'Under us there is water. Something sleeps in it, and it listens.',
    'Into the hole. After that be quiet. Walk, and do not run.'),
  g(D(40, 26.6), -0.8, D(30, 25), 'Quiet. It has no eyes. It hears steps, and it hears shots.',
    'Walk west, then north, then back east. If it comes, throw a bolt far away and stand still.'),
  g(D(-0.6, -11.6), 0.6, D(17, -9), 'We hear it humming, day and night. You are close now.',
    'East, through the next hall and out on the other side. Then follow the glow.'),
  g(D(26, 11), 1.2, D(21, 9.4), 'Here the way ends. There is no door behind it. What you do here is the way out, for you and for us.',
    'Go up to the Foot and give the stones back. Then our shift is over. If you keep them and take these stairs, we all stay in this minute.'),
];

export const PLAN: InsidePlan = {
  storeys: STOREYS, lamps: LAMPS, props: PROPS, ghosts: GHOSTS, exits: EXITS,
  links: [
    { kind: 'climb', at: A(-8, 33), r: 2.2, to: B(-8, 32), from: 10, down: 35.5 },
    { kind: 'drop', at: PIT, r: 8.4, to: C(10, -7), from: 35.5, down: 9 },
    { kind: 'drop', at: HOLE, r: 1.1, to: D(42, 24), from: 9, down: 6 },
  ],
  shaft: { at: PIT, r: 8.4, gap: -Math.PI / 2, open: 0.36 },
  deeper: [A(-8, 33), B(10, -9.8), HOLE, D(23, 5.4), D(21, 9.4)],
  finale: { give: D(21, 9.4) },
};

/** No map shows the inside of the plant, so the land under this chapter is empty. */
export const NO_MAP: MapData = { source: 'none', buildings: [], roads: [], paving: [], details: [], heights: { from: 0, step: 1, side: 2, v: [0, 0, 0, 0] } };

export const INSIDE: LevelSource = {
  name: 'The Foot',
  lockers: true,
  start: { at: A(96, 132), yaw: 0.3 },
  reactor: [10, 0],
  haze: 0x0b0c0d,
  inside: PLAN,
  perimeter: [], fences: [], plazas: [], sludge: [], cars: [], barrels: [],
  way: [A(37, 69), A(59, 63), A(11, 61)],
  stage: (x, z) => {
    if (x < -50) return 5;
    if (z < 29.5) return x > 60 ? (x < 97 && z > 3.6 && z < 14 ? 8 : 7) : 6;
    if (z < 65.8) return x < 15 && z > 44 ? 3 : 2;
    return x < 62 ? 1 : 0;
  },
  /** The red button in the control room. Pressing it breaks the minute that the Minute held still. */
  artefact: A(-11, 50.6),
  button: true,
  carried: { power: 1.4, dose: 0.08 }, ringer: 'carried',
  night: { at: B(10, 4.5), y: 30.6, first: 16, day: 20, siren: 6, dark: 9, rate: 7, held: 7, stays: true },
  anomalies: [A(40, 88), A(76, 62), A(-19, 33), D(5, -12)],
  traps: { shock: [A(-1, 62), B(3, -14), C(33, 13)], flame: [A(70, 80), B(20, 14), D(12, 27)] },
  station: { corner: A(-25, 52), along: A(-25, 54) },
  monsters: [A(70, 88), A(-20, 118), A(20, 56), A(8, 80), A(50, 62), B(14, 18), B(24, -10), C(28, 3), C(41, 17)],
  /** They came in from the cold, through the burnt roof. */
  khorts: [A(34, 98), A(30, 100), A(37, 101)],
  hags: [A(50, 90), A(16, 118), A(52, 62), A(6, 61), A(-27, 36), B(20, 20), B(22, -8), B(0, -20)],
  ambush: [A(11, 61)], hagAmbush: [A(-1, 56), A(1, 47)],
  vodyanoys: [D(26, 25), D(14, 24), D(-3, 14), D(-3, -8), D(23, 0)],
  /** The doctor waits in the last hall before the Foot. */
  friend: { kind: 'doctor', at: D(14.6, -12), yaw: Math.PI / 2 },
  radiation: [
    { at: A(6, 104), radius: 18, rate: 2.4 }, { at: A(21, 62), radius: 6, rate: 1.6 }, { at: PIT, radius: 20, rate: 1.5 },
    { at: C(10, 2), radius: 13, rate: 1.7 }, { at: C(25, 5), radius: 8, rate: 1.4 }, { at: C(41, 18), radius: 9, rate: 1 }, { at: D(18.6, 11.4), radius: 17, rate: 3.4 },
  ],
  carries: ['gvozd', 'kuvalda', 'groza', 'samovar'],
  beasts: {
    nav: [A(60, 112), A(64, 116), A(56, 114.6), B(18, 22), B(22, 18)],
    kikimora: [A(76, 90), A(-16, 82), A(28, 54), A(-20, 50), C(26, 7), D(35, 25)],
    anchutka: [A(66, 62), A(69, 63), A(72, 61), A(-27, 40), A(-27, 43), C(14, -7), C(17, -5), C(41, 19)],
    volot: [A(20, 108)],
  },
  beastAmbush: { anchutka: [A(-3, 48), A(-20, 55)] },
  arms: { scrap: [A(84, 118), A(16, 80), A(50, 61), A(-26.8, 46), B(24, 18), C(10, -8), D(36, 24.6)], charge: [A(69, 125), A(-28, 108), A(14, 50), B(-4, 22), C(23.4, 6.6), D(18, 26)], jars: [A(-10, 122), B(26, -18)] },
  medkits: [A(90, 100), A(-30, 124), A(82, 62), A(30, 47.4), B(26, 24), C(23, 1.4), D(8, 26), D(10.6, -17)],
  ammo: [A(88, 126), A(46, 122), A(0, 122), A(80, 60.8), A(-22, 57), B(-6, -24), B(27, 14), C(18.6, -4), D(44.8, 26.8), D(11, -16)],
  iodine: [A(-32, 70), A(24, 57), A(-27, 50), B(26, -24), C(1.2, -4), C(43, 25.4), D(7, 27), D(17, -7)],
  power: [A(56, 126), A(-18, 57), B(12, 24), C(28.8, 6), D(3, -7)],
  notes: [
    { at: A(88, 122), title: 'Board of the turbine hall', text: 'Test tonight. Steam off, turbine eight runs down by itself. Question: does it make enough current to keep the pumps alive for one minute?' },
    { at: A(26, 55), title: 'Last strip of the computer', text: '01:22:30, everything printed. After that the paper is full of one line, in no letters I know. Under it someone wrote by hand: it is answering.' },
    { at: A(-20, 55.6), title: 'Notebook from the control room', text: 'What we need is little. Current that does not run down. An alarm that falls silent. One more minute.' },
    { at: B(26, 8), title: 'Chalk on a slab', text: 'Went up to look into the reactor, because somebody had to. Do not send anyone after us.' },
    { at: D(24.4, 7.4), title: 'Beside the camera', text: 'We found it. It is not evil. It is a child that has been left in a cellar. Do not leave it anything to play with. Expedition, last day' },
    { at: D(26.6, 13), title: 'Tag on a camera, December 1986', text: 'Do not stand in front of it. Push the camera round the corner on wheels, take the picture, pull it back. It has a skin like an old tree.' },
  ],
  signs: [
    { lines: ['БЛОК 4'], at: A(57, 66.06), y: 4, width: 3, height: 0.7, turn: 0, dark: true, ink: '#d8cba4' },
    { lines: ['БЩУ-4'], at: A(-3, 60.06), y: 2.9, width: 1.6, height: 0.4, turn: 0, dark: true, ink: '#e8dcb0' },
    { lines: ['305/2'], at: C(10, -9.94), y: 2.6, width: 2, height: 0.7, turn: 0, dark: true, ink: '#c23a2a' },
    { lines: ['304/3'], at: C(22.06, 2), y: 2, width: 1.5, height: 0.5, turn: 1.571, dark: true, ink: '#c23a2a' },
    { lines: ['217/2'], at: D(26, 4.06), y: 2.4, width: 2, height: 0.7, turn: 0, dark: true, ink: '#c23a2a' },
    { lines: ['017/2  ↓'], at: D(29.94, 8), y: 2, width: 2, height: 0.6, turn: -1.571, dark: true, ink: '#e8dcb0' },
  ],
};
