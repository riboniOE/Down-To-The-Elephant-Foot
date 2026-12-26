/** Buttons of a test version that begin chapter one farther on, or just before one of Vera's friends or a part of her secret. The published game does not contain them. */
import { CHAPTERS, type Chapter } from './chapters';
import type { Game } from './game';
import { LONG, RAILINGS, walk } from './level/roadIn';
import { LAST, SLOTS } from './level/dome';
import { INSIDE } from './level/inside';
import type { Spot } from './level/shapes';
import { seal } from './sim/escape';
import { mark } from './sim/devices';
import { friendOf, type Friend } from './sim/friends';
import type { StationId } from './sim/stations';
import { ARMS } from './sim/weapons';
import type { World } from './sim/world';

/** Rooms with real 3D models: the kindergarten, the shops, the dormitory, the flats, and the last classrooms of the school, upstairs. The second classroom has the furniture made by code. */
const ROOMS: { name: string; house: string; floor: number; at: Spot; face: Spot }[] = [
  { name: 'Kindergarten, playroom', house: 'Kindergarten', floor: 0, at: [24.6, 13.2], face: [16.4, 18] },
  { name: 'Kindergarten, the beds', house: 'Kindergarten', floor: 0, at: [24.8, 21.4], face: [17, 28.6] },
  { name: 'Post office', house: 'Post office', floor: 0, at: [26, 46.6], face: [26, 57] },
  { name: 'Rainbow furniture shop', house: 'Rainbow shop', floor: 0, at: [20, 2], face: [17, 14] },
  { name: 'Rainbow shop, television sets', house: 'Rainbow shop', floor: 0, at: [33, 9.6], face: [40, 14] },
  { name: 'Services house, hairdresser', house: 'Services house', floor: 0, at: [17.2, 3.6], face: [23, 5.4] },
  { name: 'Services house, tailors upstairs', house: 'Services house', floor: 1, at: [17.6, 3.4], face: [22, 10] },
  { name: 'Dormitory 16, first floor', house: 'Dormitory No. 16', floor: 1, at: [27, 4.2], face: [28, 0.6] },
  { name: 'Flat 38, the doormat', house: 'Block of flats', floor: 0, at: [34, 6], face: [37, 6] },
  { name: 'Flat 38, real 3D furniture', house: 'Block of flats', floor: 0, at: [39.4, 4.2], face: [42.5, 2] },
  { name: 'Block of flats, at the entrance', house: 'Block of flats', floor: 0, at: [35, -9], face: [35, 0] },
  { name: 'Classroom, real 3D desks', house: 'School No. 3', floor: 1, at: [2.6, 25.6], face: [9, 21.6] },
  { name: 'Classroom next door, as before', house: 'School No. 3', floor: 1, at: [17.2, 25.6], face: [24.4, 21.6] },
];
/** Puts the player inside one of them. */
export function sitDown(game: Game, name: string): void {
  const { world: w } = game, { house, floor, at, face } = ROOMS.find((c) => c.name === name)!, h = w.level.houses!.find((o) => o.plan.name === house)!, [x, z] = h.place(...at), [fx, fz] = h.place(...face);
  Object.assign(w, { x, z, y: w.terrain.floorAt(x, z, h.floors[floor].y), yaw: Math.atan2(x - fx, z - fz) });
  game.input.yaw = w.yaw;
  w.suit.power = 100;
  armed(w);
  w.monsters = w.monsters.filter((m) => Math.hypot(m.x - x, m.z - z) > 45);
  game.skipLanding();
}

const STARTS: { name: string; at: Spot; set?: (w: World) => void }[] = [
  { name: 'Bridge', at: walk(RAILINGS[0] - 40) },
  { name: 'Checkpoint', at: walk(LONG - 40) },
  { name: 'Central square', at: [14, 58] },
  { name: 'Springboard and electric anomaly', at: [44, 26] },
  { name: 'Fire anomaly', at: [-92, -122] },
  { name: 'Wheel, all posts on', at: [-70, -150], set: tuned },
  { name: 'Factory box, siren', at: [-790, 178], set: (w) => { tuned(w); w.artefact.taken = true; w.sealed = true; w.door.open = 1; seal(w); } },
];
/** What the player would have by then: the rifle from the first car. */
function armed(w: World): void { w.arms.gvozd = { owned: true, magazine: ARMS.gvozd.magazine, reserve: ARMS.gvozd.found }; w.weapon = 'gvozd'; for (const s of w.stashes) if (s.only === 'gvozd') s.loot = []; }
function tuned(w: World): void { for (const b of w.beacons) b.on = true; }

const IN_CONTROL = INSIDE.artefact;

/** Where to stand to see each of the six, and what has to have happened before. */
export const MEETINGS: { name: string; chapter: Chapter['id']; kind: Friend; at: Spot; set?: (w: World) => void }[] = [
  { name: 'Tall figure, washroom', chapter: 'jupiter', kind: 'pavel', at: [116.5, 73.6], set: (w) => { const { steps } = w.level.source.tasks!; w.tasks!.step = steps.findIndex((s) => s.id === 'lab'); for (const s of steps.slice(0, w.tasks!.step)) for (const id of [s.id, ...s.switches ?? []]) w.tasks!.done[id] = 0; w.time = 60; w.lamp = true; } },
  { name: 'Birch with a wristwatch, Red Forest', chapter: 'road', kind: 'oksana', at: [181, 152], set: found },
  { name: 'Figure with headphones, tunnel door', chapter: 'duga', kind: 'marko', at: [0, 0], set: (w) => { found(w); w.time = 60; mark(w, 'artefact'); w.marks.artefact = 5; } },
  { name: 'The wall that breathes, Reactor Five', chapter: 'walk', kind: 'taras', at: [511, 232] },
  { name: 'Night hag with a camera, turbine hall', chapter: 'plant', kind: 'nina', at: [112, 187], set: (w) => { found(w); w.reached = 5; w.flashes = 3; w.night = { phase: 'dark', timer: Infinity, count: 1 }; } },
  { name: 'Man in a white coat, before the Foot', chapter: 'inside', kind: 'doctor', at: [0, 0], set: (w) => { found(w); w.door.opening = true; w.door.open = 1; w.reached = 7; } },
];
/** Where Vera's secret is told: how far the chapter has come by then, and where to stand. `face` is what to look at. */
export const SECRETS: { name: string; chapter: Chapter['id']; at: Spot; y?: number; /** Where the player comes from, if something is said on the way that does not matter here. */ from?: Spot; face: Spot; stage?: number; set?: (w: World) => void }[] = [
  { name: 'Red button, Reactor Five', chapter: 'five', at: [64, -27], face: [64, -31.4] },
  { name: 'Red button, Control Room 4', chapter: 'inside', at: [1, 56], from: INSIDE.way![2], face: IN_CONTROL, set: (w) => { w.reached = 3; } },
  { name: 'Vera on the dome, one gap left', chapter: 'dome', at: [SLOTS[LAST][0], SLOTS[LAST][1] + 4], y: 78, face: SLOTS[LAST], stage: 5 },
  { name: 'Stones kept, before the golden corridor', chapter: 'end', at: [4, 62], face: [-2, 58], stage: 2 },
];
/** Puts the player there, with everything said that belongs before that. */
export function reveal(game: Game, name: string): void {
  const { world: w } = game, { at: [x, z], y, from, face, stage, set } = SECRETS.find((s) => s.name === name)!;
  set?.(w);
  if (stage !== undefined) w.act!.begin(w.reached = stage);
  if (from) Object.assign(w, { x: from[0], z: from[1] });
  game.skipTold();
  Object.assign(w, { x, z, y: y ?? w.terrain.floorAt(x, z), yaw: Math.atan2(x - face[0], z - face[1]) });
  game.input.yaw = w.yaw;
  w.suit.power = 100;
  if (!w.act) w.monsters = w.monsters.filter((m) => Math.hypot(m.x - x, m.z - z) > 25);
}
function found(w: World): void { w.artefact.taken = true; for (const b of w.beacons) b.on = true; }

/** Puts the player in front of one of the six, with everything said that belongs before that. */
export function meet(game: Game, kind: Friend): void {
  const { world: w } = game, { at, set } = MEETINGS.find((m) => m.kind === kind)!, { friend } = w.level.source, [fx, fz] = friend!.at;
  let [x, z] = at;
  set?.(w);
  // In a hall the best place is as far from them as the room allows.
  if (!x) for (let r = Math.min(12, (friend!.reach ?? 13) - 0.8); r > 6 && !x; r -= 0.5) for (let a = 0; a < 6.3; a += 0.2) { const px = fx + Math.cos(a) * r, pz = fz + Math.sin(a) * r, y = w.terrain.floorAt(fx, fz); if (!w.terrain.isBlocked(px, pz) && w.terrain.clear(fx, fz, px, pz, y) && w.terrain.canSee(fx, y + 1.6, fz, px, y + 1.6, pz)) { [x, z] = [px, pz]; break; } }
  Object.assign(w, { x, z, y: w.terrain.floorAt(x, z), yaw: Math.atan2(x - fx, z - fz) });
  game.input.yaw = w.yaw;
  w.suit.power = 100;
  w.monsters = w.monsters.filter((m) => m === friendOf(w) || Math.hypot(m.x - x, m.z - z) > 35);
  // Nothing else should be going on there.
  for (const a of w.anomalies) if (Math.hypot(a.x - x, a.z - z) < 14) a.x = 1e4;
  game.skipTold();
}

/** The radio stations, in the order of the story. */
const STATIONS: { name: string; chapter: Chapter['id']; id: StationId }[] = [
  { name: 'Morning programme, Pripyat', chapter: 'city', id: 'morning' },
  { name: 'Numbers, Pripyat', chapter: 'city', id: 'numbers' },
  { name: 'Morning exercises, stadium', chapter: 'city', id: 'exercise' },
  { name: 'Music at your request, railway', chapter: 'road', id: 'requests' },
  { name: 'Post seven, Duga', chapter: 'duga', id: 'listener' },
  { name: 'River levels, cooling channel', chapter: 'walk', id: 'rivers' },
  { name: 'Moscow time, Block Four', chapter: 'plant', id: 'time' },
];
/** Puts the player where a station is only static yet, with nobody about, looking at it. */
export function tuneIn(game: Game, id: StationId): void {
  const { world: w } = game, s = w.stations.find((o) => o.id === id)!, way = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2);
  game.skipTold();
  game.skipLanding();
  for (let r = 34; r > 5; r -= 2) {
    const a = way.find((o) => { const x = s.x + Math.cos(o) * r, z = s.z + Math.sin(o) * r; return !w.terrain.isBlocked(x, z) && w.terrain.clear(x, z, s.x, s.z, w.terrain.floorAt(x, z)); });
    if (a === undefined) continue;
    const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
    Object.assign(w, { x, z, y: w.terrain.floorAt(x, z), yaw: Math.atan2(x - s.x, z - s.z) });
    break;
  }
  game.input.yaw = w.yaw;
  w.suit.power = 100;
  armed(w);
  w.monsters = w.monsters.filter((m) => Math.hypot(m.x - s.x, m.z - s.z) > 60);
}

/** Adds the buttons. `begin` starts a chapter from its beginning, without the flight. */
export function addShortcuts(box: HTMLElement, game: () => Game, begin: (chapter?: Chapter['id']) => void): void {
  const label = document.createElement('p');
  label.textContent = 'Test version. Start part one at:';
  label.style.cssText = 'flex-basis:100%;margin:4px 0 -2px';
  box.append(label);
  for (const { name, at: [x, z], set } of STARTS) {
    const b = document.createElement('button');
    b.textContent = name;
    b.addEventListener('click', () => {
      begin();
      const { world: w } = game();
      w.suit.power = 100;
      w.x = x; w.z = z; w.y = w.terrain.floorAt(x, z);
      game().skipLanding();
      armed(w);
      set?.(w);
    });
    box.append(b);
  }
  for (const { name } of ROOMS) {
    const b = document.createElement('button');
    b.textContent = name;
    b.addEventListener('click', () => { begin(); sitDown(game(), name); });
    box.append(b);
  }
  const six = label.cloneNode() as HTMLElement;
  six.textContent = 'Meet one of Vera’s six friends:';
  box.append(six);
  for (const { name, chapter, kind } of MEETINGS) {
    const b = document.createElement('button');
    b.textContent = name;
    b.title = CHAPTERS.find((c) => c.id === chapter)!.title;
    b.addEventListener('click', () => { begin(chapter); meet(game(), kind); });
    box.append(b);
  }
  const air = label.cloneNode() as HTMLElement;
  air.textContent = 'Russian radio stations (walk towards the floating set):';
  box.append(air);
  for (const { name, chapter, id } of STATIONS) {
    const b = document.createElement('button');
    b.textContent = name;
    b.title = CHAPTERS.find((c) => c.id === chapter)!.title;
    b.addEventListener('click', () => { begin(chapter); tuneIn(game(), id); });
    box.append(b);
  }
  const secret = label.cloneNode() as HTMLElement;
  secret.textContent = 'Vera’s secret:';
  box.append(secret);
  for (const { name, chapter } of SECRETS) {
    const b = document.createElement('button');
    b.textContent = name;
    b.title = CHAPTERS.find((c) => c.id === chapter)!.title;
    b.addEventListener('click', () => { begin(chapter); reveal(game(), name); });
    box.append(b);
  }
}
