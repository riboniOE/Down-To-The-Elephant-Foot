/** Lists everything that is said aloud, chapter by chapter. Used by `npm run voice-lines` and the tests, never by the game itself. */
import { ANOMALY_NOTES, BEAST_NOTES, POWER_NOTES, RADIO_NOTES, WARNING, WEAPON_NOTES } from './bestiary';
import { CHAPTERS } from './chapters';
import { buildCity } from './level/city';
import { BRIEFING_LINES, INTRO_LINES, SILENCE, sapper, type Line } from './story';
import { talkLines } from './story/talks';
import { voiceKey } from './voiceKey';

export interface Spoken { key: string; chapter: string; who: string; text: string; clear: boolean; /** Seconds there are for it, if its moment is fixed. */ room?: number }

/** What the acts of the last chapters say is written inside their code, so it is read from there. */
const ACTS: Record<string, string[]> = { defence: ['defence'], dome: ['domeWork'], end: ['lastRun'] };

export function spoken(sources: Record<string, string>): Spoken[] {
  const all: Spoken[] = [];
  for (const { id, story, source, map } of CHAPTERS) {
    const found = new Map<string, Spoken>();
    const add = (line: Line, room = line.for) => {
      const text = line.aloud ?? line.text;
      if (!/\p{L}/u.test(text) || text.startsWith('(')) return;
      const key = voiceKey(line.who, text), old = found.get(key);
      const least = Math.min(room ?? Infinity, old?.room ?? Infinity);
      found.set(key, { key, chapter: id, who: line.who, text, clear: !!line.clear, ...Number.isFinite(least) && { room: +least.toFixed(2) } });
    };
    if (id === 'city') for (const lines of [BRIEFING_LINES, INTRO_LINES]) lines.forEach((l, i) => add(l, (lines[i + 1]?.at ?? l.at + l.for + 0.6) - l.at - 0.1));
    for (const l of story.ladder ?? []) add(l, 3.3);
    for (const b of story.beats) for (const l of b.lines) { add(l); for (const text of l.asks ?? []) if (text !== SILENCE) add(sapper(text)); }
    if (source.friend) for (const l of talkLines(source.friend.kind)) add(l);
    for (const lines of Object.values(story.sights ?? {})) lines.forEach((l) => add(l));
    const level = buildCity(map, source);
    for (const n of level.notes) add({ who: n.title.toUpperCase(), text: n.text });
    for (const g of level.inside?.plan.ghosts ?? []) for (const text of [g.hail, g.hint, g.after?.hint]) if (text) add({ who: 'NIGHT SHIFT', clear: true, text });
    for (const file of ACTS[id] ?? []) {
      for (const [, who, rest, text] of sources[file].matchAll(/\{ who: '([^']+)',([^}`]*?) text: '((?:[^'\\]|\\.)*)'/g)) add({ who, clear: rest.includes('clear'), text });
    }
    if (id === 'defence') add({ who: 'THE VOICE', clear: true, text: 'Three of three.' });
    all.push(...found.values());
  }
  for (const text of [...Object.values(BEAST_NOTES), ...Object.values(WEAPON_NOTES), ...Object.values(POWER_NOTES), ...Object.values(RADIO_NOTES), WARNING, ...Object.values(ANOMALY_NOTES).flatMap(({ name, note }) => [name, note])]) all.push({ key: voiceKey('SUIT', text), chapter: 'common', who: 'SUIT', text, clear: true });
  return all;
}
