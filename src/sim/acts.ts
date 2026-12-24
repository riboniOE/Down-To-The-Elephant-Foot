import type { Act, ActKind } from './act';
import { Defence } from './defence';
import { DomeWork } from './domeWork';
import { LastRun } from './lastRun';
import type { World } from './world';

/** The rules of a last chapter. */
export const actOf = (kind: ActKind, w: World): Act => (kind === 'defence' ? new Defence(w) : kind === 'dome' ? new DomeWork(w) : new LastRun(w));
