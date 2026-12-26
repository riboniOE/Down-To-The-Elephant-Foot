// @ts-expect-error The game itself has no use for the types of Node.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import options from '../options/music.json';
import music from '../src/music.json';
import { PERSON } from '../src/sim/friends';
import { HEALTH } from '../src/sim/health';
import { ARMS } from '../src/sim/weapons';
import index from '../src/sounds.json';

const clips = index.clips as unknown as Record<string, [number, number, number][]>;

describe('the recorded effects', () => {
  it('lie inside their packs, which are small enough to load while playing', () => {
    const sizes = index.packs.map((name) => { expect(existsSync(`public/sounds/${name}`), name).toBe(true); return statSync(`public/sounds/${name}`).size as number; });
    for (const size of sizes) expect(size).toBeLessThan(1_000_000);
    for (const [name, takes] of Object.entries(clips)) for (const [pack, from, size] of takes) expect(from + size, name).toBeLessThanOrEqual(sizes[pack]);
    expect(readdirSync('public/sounds').sort()).toEqual([...index.packs].sort());
  });

  it('give every weapon its own shot and its own way of being taken out', () => {
    const shot: Record<string, boolean> = { skatert: true };
    for (const id of Object.keys(ARMS)) {
      expect(!!clips[id] || shot[id], id).toBe(true);
      expect(clips[`swap_${id}`], id).toBeDefined();
    }
    for (const id of ['eagle', 'gvozd', 'kuvalda', 'groza', 'samovar']) expect(clips[`reload_${id}`], id).toBeDefined();
  });

  it('let every kind of creature be hurt and die in its own voice', () => {
    for (const kind of Object.keys(HEALTH)) {
      if (kind in PERSON) continue;
      expect(clips[kind === 'khort' ? 'yelp' : `hurt_${kind}`], kind).toBeDefined();
      expect(clips[`dead_${kind}`], kind).toBeDefined();
    }
  });
});

describe('the music', () => {
  it('is there, and nothing else is', () => {
    const files = [...Object.values(music.songs).flatMap((s) => s.files), ...Object.values(music.tones)];
    expect(readdirSync('public/music').sort()).toEqual(files.sort());
    for (const song of Object.values(options)) for (const f of song.files) expect(existsSync(`options/music/${f}`), f).toBe(true);
  });
});
