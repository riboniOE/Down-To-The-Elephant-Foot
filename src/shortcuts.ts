/** Buttons of a test version that begin chapter one farther on, or just before one of Vera's friends. The published game does not contain them. */
import { CHAPTERS, type Chapter } from './chapters';
import type { Game } from './game';
import { LONG, RAILINGS, walk } from './level/roadIn';
import type { Spot } from './level/shapes';
import { seal } from './sim/escape';
import { mark } from './sim/devices';
import { friendOf, type Friend } from './sim/friends';
import type { World } from './sim/world';

const STARTS: { name: string; at: Spot; set?: (w: World) => void }[] = [
  { name: 'Bridge', at: walk(RAILINGS[0] - 40) },
  { name: 'Checkpoint', at: walk(LONG - 40) },
  { name: 'Central square', at: [14, 58] },
  { name: 'Springboard and electric anomaly', at: [44, 26] },
  { name: 'Fire anomaly', at: [-92, -122] },
  { name: 'Wheel, all posts on', at: [-70, -150], set: tuned },
  { name: 'Factory box, siren', at: [-790, 178], set: (w) => { tuned(w); w.artefact.taken = true; w.sealed = true; w.door.open = 1; seal(w); } },
];
function tuned(w: World): void { for (const b of w.beacons) b.on = true; }

/** Where to stand to see each of the six, and what has to have happened before. */
export const MEETINGS: { name: string; chapter: Chapter['id']; kind: Friend; at: Spot; set?: (w: World) => void }[] = [
  { name: 'Pavel, washroom', chapter: 'jupiter', kind: 'pavel', at: [116.5, 73.6], set: (w) => { const { steps } = w.level.source.tasks!; w.tasks!.step = steps.findIndex((s) => s.id === 'lab'); for (const s of steps.slice(0, w.tasks!.step)) for (const id of [s.id, ...s.switches ?? []]) w.tasks!.done[id] = 0; w.time = 60; w.lamp = true; } },
  { name: 'Oksana, Red Forest', chapter: 'road', kind: 'oksana', at: [181, 152], set: found },
  { name: 'Marko, tunnel door', chapter: 'duga', kind: 'marko', at: [0, 0], set: (w) => { found(w); w.time = 60; mark(w, 'artefact'); w.marks.artefact = 5; } },
  { name: 'Taras, Reactor Five', chapter: 'walk', kind: 'taras', at: [511, 232] },
  { name: 'Nina, turbine hall', chapter: 'plant', kind: 'nina', at: [112, 187], set: (w) => { found(w); w.reached = 5; w.flashes = 3; w.night = { phase: 'dark', timer: Infinity, count: 1 }; } },
  { name: 'The doctor, before the Foot', chapter: 'inside', kind: 'doctor', at: [0, 0], set: (w) => { found(w); w.door.opening = true; w.door.open = 1; w.reached = 7; } },
];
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

/** Adds the buttons. `begin` starts a chapter from its beginning, without the flight. */
export function addShortcuts(box: HTMLElement, game: () => Game, begin: (chapter?: Chapter['id']) => void): void {
  const label = document.createElement('p');
  label.textContent = 'Test version. Start chapter one at:';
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
      set?.(w);
    });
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
}
