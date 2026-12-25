/** Buttons of a test version that begin chapter one farther on. The published game does not contain them. */
import type { Game } from './game';
import { LONG, RAILINGS, walk } from './level/roadIn';
import type { Spot } from './level/shapes';
import { seal } from './sim/escape';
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

/** Adds the buttons. `begin` starts chapter one from its beginning, without the flight. */
export function addShortcuts(box: HTMLElement, game: () => Game, begin: () => void): void {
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
}
