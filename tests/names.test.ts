// @ts-expect-error The game itself has no use for the types of Node.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { FRIENDS, type Friend } from '../src/sim/friends';
import { spoken } from '../src/spoken';
import { SEEN, speaker, told } from '../src/story/names';
import { AIMS, TALKS } from '../src/story/talks';
import type { Line } from '../src/story';

const NAME = /Pavel|Oksana|Marko|Taras|Nina/i;
const sources = Object.fromEntries(['defence', 'domeWork', 'lastRun'].map((n) => [n, readFileSync(`src/sim/${n}.ts`, 'utf8')]));

test('nobody but the friends says a name, and Vera only once she answers Marko', () => {
  const named = spoken(sources).filter((l) => NAME.test(l.text)).map((l) => `${l.who}: ${l.text}`);
  expect(named.sort()).toEqual([
    'MARKO: Marko here. Expedition calling. Expedition calling. Do you read me? Nobody reads me.',
    'NINA: Nina. I am missing from almost every picture. Somebody has to hold the camera.',
    'OKSANA: Oksana. Yes. That is me. How good that somebody can still read.',
    'SUIT: This one is not a plant. It says: Oksana. Hang it back on her branch.',
    'TARAS: Taras. Night watch. Nobody gets in. They are asleep behind me.',
    'VERA: Marko? This is Vera. I hear you. I heard you every time.',
  ]);
  for (const { story, source } of CHAPTERS) expect(JSON.stringify([story.opening, story.ending, story.sights, source.notes])).not.toMatch(/Pavel|Oksana|Marko|Taras|Nina/);
});

test('goals, options and buttons give no name away', () => {
  for (const kind of FRIENDS) { const { asks, help, fight, use } = TALKS[kind]; for (const text of [...asks.map((a) => a.option), help.option, fight.option, ...Object.values(use)]) expect(text).not.toMatch(NAME); }
  for (const aim of Object.values(AIMS)) expect(aim(1, null as never)).not.toMatch(NAME);
});

test('the name stands above a line only after it has been told', () => {
  const known = new Set<Friend>(), above = (l: Line) => { const who = speaker(l, known); for (const kind of told(l)) known.add(kind); return who; };
  const [who, ahead] = TALKS.taras.asks;
  expect(above(ahead.lines[0])).toBe('THE WALL THAT BREATHES');
  expect(above(who.lines[0])).toBe('THE WALL THAT BREATHES');
  expect(above(ahead.lines[0])).toBe('TARAS');
  expect(above(TALKS.doctor.asks[1].lines[0])).toBe('MAN IN A WHITE COAT');
  above(TALKS.doctor.asks[0].lines[0]);
  expect(above(TALKS.doctor.asks[1].lines[0])).toBe('THE DOCTOR');
  expect(above(TALKS.oksana.asks[0].lines[0])).toBe(SEEN.oksana.toUpperCase());
});

test('every line of a friend knows whose it is', () => {
  for (const { id, story, source } of CHAPTERS) if (id !== 'jupiter' || source.friend?.kind !== 'pavel') for (const l of story.beats.flatMap((b) => b.lines)) if (NAME.test(l.who) || l.who === 'THE DOCTOR') expect(l.by, l.text).toBeTruthy();
});
