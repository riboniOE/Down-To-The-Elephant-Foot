// @ts-expect-error The game itself has no use for the types of Node.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CHAPTERS } from '../src/chapters';
import { FRIENDS, type Friend } from '../src/sim/friends';
import { spoken } from '../src/spoken';
import { SEEN, speaker, told } from '../src/story/names';
import { AIMS, options, TALKS, type Open, type Steps } from '../src/story/talks';
import { PATHS } from '../src/sim/talk';
import type { Line } from '../src/story';

const NAME = /Pavel|Oksana|Marko|Taras|Nina/i;
const sources = Object.fromEntries(['defence', 'domeWork', 'lastRun'].map((n) => [n, readFileSync(`src/sim/${n}.ts`, 'utf8')]));

test('nobody but the friends says a name, and Vera only once she answers Marko', () => {
  const named = spoken(sources).filter((l) => NAME.test(l.text)).map((l) => `${l.who}: ${l.text}`);
  expect(named.sort()).toEqual([
    'MARKO: Marko here. Expedition calling. Expedition calling. Do you read me? Nobody reads me.',
    'NINA: Nina. I am missing from almost every picture. Somebody has to hold the camera.',
    'OKSANA: Oksana. Yes. That is me. I had a garden, and six good friends.',
    'PAVEL: Pavel. I came in here with Vera. We were seven, and all friends.',
    'SUIT: This one is not a plant. It says: Oksana. Hang it back on her branch.',
    'TARAS: Taras. Night watch. Nobody gets in. They are asleep behind me.',
    'VERA: Marko? This is Vera. I hear you. I heard you every time.',
  ]);
  for (const { story, source } of CHAPTERS) expect(JSON.stringify([story.opening, story.ending, story.sights, source.notes])).not.toMatch(/Pavel|Oksana|Marko|Taras|Nina/);
});

test('goals, options and buttons give no name away', () => {
  for (const kind of FRIENDS) {
    const all = Object.values(PATHS[kind]?.next ?? {}).flat();
    for (const text of [...options(kind, all).map((o) => o.option), ...Object.values(TALKS[kind].use)]) expect(text).not.toMatch(NAME);
  }
  for (const aim of Object.values(AIMS)) expect(aim(1, null as never)).not.toMatch(NAME);
});

test('the name stands above a line only after it has been told', () => {
  const known = new Set<Friend>(), above = (l: Line) => { const who = speaker(l, known); for (const kind of told(l)) known.add(kind); return who; };
  const of = (kind: Friend) => (TALKS[kind] as Open).asks;
  const [who, ahead] = of('taras');
  expect(above(ahead.lines[0])).toBe('THE WALL THAT BREATHES');
  expect(above(who.lines[0])).toBe('THE WALL THAT BREATHES');
  expect(above(ahead.lines[0])).toBe('TARAS');
  expect(above(of('doctor')[1].lines[0])).toBe('MAN IN A WHITE COAT');
  above(of('doctor')[0].lines[0]);
  expect(above(of('doctor')[1].lines[0])).toBe('THE DOCTOR');
  const birch = TALKS.oksana as Steps, by = SEEN.oksana.toUpperCase();
  for (const { lines } of Object.values(birch.says)) for (const l of lines) if (l.by) expect(above(l)).toBe(by);
  above(birch.done.find![0]);
  expect(above(birch.done.hang![0])).toBe('OKSANA');
});

test('every line of a friend knows whose it is', () => {
  for (const { id, story, source } of CHAPTERS) if (id !== 'jupiter' || source.friend?.kind !== 'pavel') for (const l of story.beats.flatMap((b) => b.lines)) if (NAME.test(l.who) || l.who === 'THE DOCTOR') expect(l.by, l.text).toBeTruthy();
});
