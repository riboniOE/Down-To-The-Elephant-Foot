/** What is said when Sapper meets one of the six who went in with Vera. The words are those of the script. */
import { fights, found, friendOf, over, type Friend } from '../sim/friends';
import type { World } from '../sim/world';
import type { Beat, Line } from '../story';

/** Whether this friend has been laid to rest, in this chapter or an earlier one. */
export const atRest = (w: World, kind: Friend): boolean => w.laid.includes(kind);
/** Whether Sapper has helped this friend. */
export const helped = (w: World, kind: Friend): boolean => w.helped.includes(kind);

/** Four moments: Sapper sees who it is, the fight, the end of it, and the other end, if Sapper has helped. `waits` lets what was being said before be finished first. */
export function meeting(kind: Friend, lines: { found: Line[]; fight: Line[]; end: Line[]; freed: Line[] }, waits = false): Beat[] {
  return [
    { id: `${kind}-found`, waits, when: (w) => found(w) && friendOf(w)!.state !== 'dead', lines: lines.found },
    { id: `${kind}-fight`, when: fights, lines: lines.fight },
    { id: `${kind}-end`, cut: true, hush: !waits, when: (w) => over(w) && !friendOf(w)!.bond!.freed, lines: lines.end },
    { id: `${kind}-freed`, cut: true, hush: !waits, when: (w) => over(w) && friendOf(w)!.bond!.freed, lines: lines.freed },
  ];
}

/** One beat in three versions. Vera only speaks of a friend whom Sapper has met, and she knows what became of them. */
export function remembering(kind: Friend, beat: Beat, after: number, killed: Line[], freed: Line[]): Beat[] {
  const other = (more: Line[]) => [...beat.lines.slice(0, after), ...more, ...beat.lines.slice(after)];
  return [
    { ...beat, when: (w) => !atRest(w, kind) && !helped(w, kind) && beat.when(w) },
    { ...beat, id: `${beat.id}-${kind}`, when: (w) => atRest(w, kind) && beat.when(w), lines: other(killed) },
    { ...beat, id: `${beat.id}-${kind}-helped`, when: (w) => helped(w, kind) && beat.when(w), lines: other(freed) },
  ];
}
