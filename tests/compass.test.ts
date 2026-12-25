import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { Compass } from '../src/sim/compass';
import { IDLE, World } from '../src/sim/world';

const DT = 1 / 60, { map, source } = CHAPTERS.find((c) => c.id === 'city')!, city = buildCity(map, source);
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function makeWorld(x: number, z: number): World {
  const w = new World(city, () => 0.5);
  w.stashes.length = w.anomalies.length = w.monsters.length = 0;
  [w.x, w.z] = [x, z];
  w.y = w.terrain.floorAt(x, z);
  return w;
}

describe('compass', () => {
  // On these spots the farthest place in sight changes with every step to the side.
  it.each([[985, 1514], [820, 1245], [732, 1149], [689, 1084]])('keeps its dot steady while the player steps about at %i, %i', (x, z) => {
    const w = makeWorld(x, z), compass = new Compass();
    let last = compass.update(w, DT), worst = 0, turned = 0, raw = 0, rawLast = last;
    for (let t = 0; t < 6; t += DT) {
      w.update(DT, { ...IDLE, strafe: Math.sin(t * 6) > 0 ? 1 : -1 });
      const now = compass.update(w, DT), { guide } = w, plain = Math.atan2(guide.x - w.x, -(guide.z - w.z));
      worst = Math.max(worst, turn(now, last)); turned += turn(now, last); raw += turn(plain, rawLast);
      last = now; rawLast = plain;
    }
    expect(worst).toBeLessThan(0.05);
    expect(turned).toBeLessThan(raw / 2);
  });

  it('turns to a new goal within two seconds', () => {
    const w = makeWorld(300, 300), compass = new Compass();
    compass.update(w, DT);
    Object.defineProperty(w, 'goal', { value: { x: 300, z: 200 } });
    for (let t = 0; t < 2; t += DT) { w.time += DT; compass.update(w, DT); }
    const { guide } = w;
    expect(turn(compass.update(w, DT), Math.atan2(guide.x - w.x, -(guide.z - w.z)))).toBeLessThan(0.2);
  });

  it('does not jump from end to end when the way lies behind the player', () => {
    const w = makeWorld(300, 300), compass = new Compass(), behind = Math.PI - compass.update(w, DT);
    const side = Math.sign(compass.offset(behind - 0.5));
    for (const off of [-0.1, 0.1, -0.1, 0.2]) expect(Math.sign(compass.offset(behind + off))).toBe(side);
    expect(Math.sign(compass.offset(behind + 0.5))).toBe(-side);
  });
});
