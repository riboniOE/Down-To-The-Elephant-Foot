/** What is said when Sapper meets one of the six who went in with Vera. The words are those of the script. */
import { fights, found, friendOf, over, type Friend } from '../sim/friends';
import type { World } from '../sim/world';
import type { Beat, Line } from '../story';

/** Whether this friend has been laid to rest, in this chapter or an earlier one. */
export const atRest = (w: World, kind: Friend): boolean => w.laid.includes(kind);
/** Whether the friend of this chapter has been dead for some seconds, so that something else may be said. */
export const quietSince = (w: World, seconds: number): boolean => { const m = friendOf(w); return m?.state === 'dead' && m.timer > seconds; };

/** Three moments: Sapper sees who it is, the fight, and the end of it. `waits` lets what was being said before be finished first. */
export function meeting(kind: Friend, lines: { found: Line[]; fight: Line[]; end: Line[] }, waits = false): Beat[] {
  return [
    { id: `${kind}-found`, waits, when: (w) => found(w) && friendOf(w)!.state !== 'dead', lines: lines.found },
    { id: `${kind}-fight`, when: fights, lines: lines.fight },
    { id: `${kind}-end`, cut: true, hush: !waits, when: over, lines: lines.end },
  ];
}

/** One beat in two versions. Vera only speaks of a friend whom Sapper has met. */
export function remembering(kind: Friend, beat: Beat, after: number, lines: Line[]): Beat[] {
  return [
    { ...beat, when: (w) => !atRest(w, kind) && beat.when(w) },
    { ...beat, id: `${beat.id}-${kind}`, when: (w) => atRest(w, kind) && beat.when(w), lines: [...beat.lines.slice(0, after), ...lines, ...beat.lines.slice(after)] },
  ];
}
