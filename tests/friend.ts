/** For the tests that only want to get past one of Vera's friends: the fight itself is played in friends.test.ts. */
import { FRIENDS, friendOf, rouse } from '../src/sim/friends';
import type { World } from '../src/sim/world';

/** Whether a beat belongs to a meeting, or is only said by somebody who remembers one. */
export const ofFriend = (id: string): boolean => FRIENDS.some((kind) => new RegExp(`(^${kind}-|-${kind}(-helped)?$)`).test(id));

/** What is only said if Sapper has helped somebody. The tests that play a chapter through fight instead. */
export const ofHelp = (id: string): boolean => /-freed$|-helped$|^light-|^dimmed$|^vera-six$/.test(id);

/** Lets the friend of this chapter be met, fight for some seconds, and go to rest. Call it after every step. */
export function lay(w: World): void {
  const m = friendOf(w), b = m?.bond;
  if (!m || !b || m.state === 'dead' || b.met < 0) return;
  if (b.roused < 0) { if (w.time - b.met > 1) rouse(w, m); return; }
  if (w.time - b.roused < 4) return;
  m.hp = 1;
  w.damageMonster(m, 50, false);
}
