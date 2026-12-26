/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { buildCity } from '../src/level/city';
import { PROGRAMMES } from '../src/radio';
import { RADIO, reception, updateStations } from '../src/sim/stations';
import { World } from '../src/sim/world';

const RECORDED = Object.keys(import.meta.glob('../public/stations/*.mp3')).map((p) => p.split('/').at(-1));
const world = (id: string) => { const c = CHAPTERS.find((o) => o.id === id)!; return new World(buildCity(c.map, c.source), () => 0.5); };
const put = (w: World, metres: number) => { const [s] = w.stations; Object.assign(w, { x: s.x + metres, z: s.z, y: s.y }); };

describe('radio stations', () => {
  it('every station is on the air once, and has a recording whose words fit into it', () => {
    const placed = CHAPTERS.flatMap((c) => c.source.stations ?? []).map((s) => s.id);
    expect([...placed].sort()).toEqual(Object.keys(PROGRAMMES).sort());
    for (const { file, seconds, cues } of Object.values(PROGRAMMES)) {
      expect(RECORDED).toContain(file);
      expect(cues.length).toBeGreaterThan(3);
      cues.forEach((c, i) => { expect(c.from).toBeGreaterThanOrEqual(cues[i - 1]?.to ?? 0); expect(c.to).toBeGreaterThan(c.from); expect(c.en && c.ru).toBeTruthy(); });
      expect(cues.at(-1)!.to).toBeLessThanOrEqual(seconds);
    }
  });

  it.each(CHAPTERS.filter((c) => c.source.stations).map((c) => c.id))('those of %s stand on level ground, and can be walked up to from every side', (id) => {
    const w = world(id);
    for (const s of w.stations) for (let i = 0; i < 24; i++) {
      const r = 1.5 + (i % 3) * 1.2, x = s.x + Math.cos(i * 0.262) * r, z = s.z + Math.sin(i * 0.262) * r;
      expect(w.terrain.isBlocked(x, z, s.y), s.id).toBe(false);
      expect(Math.abs(w.terrain.floorAt(x, z) - s.y), s.id).toBeLessThan(0.3);
    }
  });

  it('comes in better the nearer the player is, and not at all from far away', () => {
    const w = world('road');
    const at = (metres: number) => { put(w, metres); return reception(w)?.strength ?? 0; };
    expect(at(RADIO.far + 1)).toBe(0);
    expect(at(30)).toBeGreaterThan(0);
    expect(at(15)).toBeGreaterThan(at(30));
    expect(at(RADIO.clear - 1)).toBe(1);
  });

  it('is silenced by a bolt for a while, and then goes on', () => {
    const w = world('road'), [s] = w.stations, bolt = { id: 1, x: s.x, y: s.y + RADIO.height, z: s.z, vx: 5, vy: 0, vz: 0, life: 3 };
    w.bolts.push(bolt);
    updateStations(w, 0.05);
    expect(w.events.map((e) => e.type)).toContain('silenced');
    expect(s.quiet).toBe(RADIO.rest);
    bolt.vx = 0;
    for (let t = 0; t < RADIO.rest + 0.1; t += 0.05) updateStations(w, 0.05);
    expect(s.quiet).toBe(0);
    expect(w.events.filter((e) => e.type === 'silenced')).toHaveLength(1);
  });
});
