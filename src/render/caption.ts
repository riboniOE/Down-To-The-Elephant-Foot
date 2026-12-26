import type { Line } from '../story';

const $ = (id: string) => document.getElementById(id)!;

/** Shows what is said in an opening, letter by letter like the messages in the game. `since` is how long the line has run, `lasts` how long it stays, both in seconds. */
export function caption(line: Line | undefined, since = 0, lasts = 0): void {
  $('introLine').classList.toggle('on', !!line);
  // The last words stay while the box fades.
  if (!line) return;
  $('introWho').textContent = line.who;
  $('introText').textContent = line.text.slice(0, Math.floor(since * Math.max(42, line.text.length / (lasts * 0.55))));
}
