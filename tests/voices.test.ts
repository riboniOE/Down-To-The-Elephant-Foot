// @ts-expect-error The game itself has no use for the types of Node.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { spoken } from '../src/spoken';
import { talkLines } from '../src/story/talks';
import { ofFriend, ofHelp } from './friend';
import { voiceKey } from '../src/voiceKey';
import { untagged } from '../src/voices';
import index from '../src/voices.json';

type Index = Record<string, { packs: string[]; clips: Record<string, [number, number, number, number]> }>;
const INDEX = index as unknown as Index;
const sources = Object.fromEntries(['defence', 'domeWork', 'lastRun'].map((n) => [n, readFileSync(`src/sim/${n}.ts`, 'utf8')]));
const lines = spoken(sources);

describe('the voices', () => {
  it('have a recording for nearly every line', () => {
    const silent = lines.filter((l) => !INDEX[l.chapter]?.clips[l.key]);
    // A few changed lines must not stop the game from being published. They are written, but not said.
    if (silent.length) console.warn(`Not recorded:\n${silent.map((l) => `  ${l.chapter}, ${l.who}: ${l.text}`).join('\n')}`);
    expect(new Set(lines.map((l) => l.chapter)).size).toBe(CHAPTERS.length + 1);
    // What Vera's friends bring with them is recorded once the words are final. Take this out then.
    const later = new Set(CHAPTERS.flatMap(({ source, story }) => [...source.friend ? talkLines(source.friend.kind) : [], ...story.beats.filter((b) => ofFriend(b.id) || ofHelp(b.id)).flatMap((b) => b.lines)]).map((l) => voiceKey(l.who, l.text)));
    expect(silent.filter((l) => !later.has(l.key)).length / lines.length).toBeLessThan(0.1);
  });

  it('lie inside their packs, which are small enough to load while playing', () => {
    for (const [id, { packs, clips }] of Object.entries(INDEX)) {
      const sizes = packs.map((name) => { expect(existsSync(`public/voices/${name}`), name).toBe(true); return statSync(`public/voices/${name}`).size; });
      for (const size of sizes) expect(size, id).toBeLessThan(1_000_000);
      for (const [pack, from, size, seconds] of Object.values(clips)) {
        expect(from + size).toBeLessThanOrEqual(sizes[pack]);
        expect(seconds).toBeGreaterThan(0.2);
      }
    }
  });

  it('are found again when somebody has written a tag in front of a pack', () => {
    const plain = new Uint8Array(readFileSync(`public/voices/${INDEX.walk.packs[0]}`)), size = 5812;
    const tagged = new Uint8Array(10 + size + plain.length);
    tagged.set([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, size >> 7, size & 127]);
    tagged.set(plain, 10 + size);
    expect(new Uint8Array(untagged(tagged.buffer))).toEqual(plain);
    expect(untagged(plain.buffer)).toBe(plain.buffer);
  });

  it('are done in time where the next moment does not wait', () => {
    for (const l of lines) if (l.room && INDEX[l.chapter]?.clips[l.key]) expect(INDEX[l.chapter].clips[l.key][3], l.text).toBeLessThan(l.room + 0.35);
  });
});
