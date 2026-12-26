/**
 * Chapters in which one thing has to be done after another: shutters to close, a board to give current, a lift to take.
 * A chapter lists its steps in a TaskPlan. This file knows the rules and nothing about any one place.
 */
import type { Prism, Spot } from '../level/shapes';
import type { Monster, World } from './world';

/** From how far away a switch can be used, in metres. */
const REACH = 2.6;

/** What a switch looks like. The graphics know what each one does when it is used. */
export type SwitchLook = 'crank' | 'board' | 'breaker' | 'lift' | 'tape' | 'levers' | 'points' | 'engine';

/** Something to use, once. */
export interface Switch {
  id: string;
  at: Spot;
  turn?: number;
  look: SwitchLook;
  /** On the use button, and the message once it is done. */
  prompt: string;
  toast?: string;
  /** Nobody has to use it. It can be used from this step on. */
  from?: string;
  /** Starts a ride on the link with this number. */
  ride?: number;
  /** Before the step that needs it, it can be tried once: the lamps burn for a moment, until the old cables give way. */
  early?: { prompt: string; toast: string };
}

/** What follows after a switch was tried too early, in seconds: the lamps burn until the bang, and from there on nothing does. */
export const SURGE = { bang: 2.6, back: 7.6 };

/** Creatures that arrive some seconds after a step has begun. */
export interface Call { after: number; kind: Monster['kind']; at: Spot[]; /** Height above the floor. */ up?: number }

/** A step is done when all its switches are, when the player gets to a place, or after so many seconds. The last one ends at the way out. */
export interface Step {
  id: string;
  goal: string;
  switches?: string[];
  reach?: { at: Spot; r: number };
  wait?: number;
  calls?: Call[];
}

export type GateLook = 'steel' | 'lift' | 'hatch' | 'none';
/** A wall that is there only as long as `open` says no. */
export interface Gate { id: string; corner: Spot; along: Spot; thick?: number; high: number; look: GateLook; open: (w: World) => boolean }

export interface TaskPlan {
  steps: Step[];
  switches: Switch[];
  gates: Gate[];
  /** While this is so, the clock of the step stands still, and nobody is called. */
  holds?: (w: World) => boolean;
  /** Creatures that want nothing from anybody. */
  hiders?: Spot[];
  /** Radiation that comes and goes, per second, at the place of the player. */
  dose?: (w: World) => number;
  /** Whether the lamp of the suit goes out by itself here. The player can switch it on again. */
  lampFails?: (w: World) => boolean;
  /** How well the player sees without it, 0 to 1. */
  sight?: (w: World) => number;
  /** Whether the lamps of the building have current. */
  lit?: (w: World) => boolean;
}

/** What has been done so far. Plain values, so that a checkpoint can keep them. */
export interface Tasks {
  step: number;
  /** Seconds since this step began. */
  clock: number;
  /** When each switch was used and each step was done, by its id. */
  done: Record<string, number>;
  /** Calls of this step that have been answered. */
  called: number[];
}
export const begin = (): Tasks => ({ step: 0, clock: 0, done: {}, called: [] });

/** Seconds since a switch was used or a step was done, or -1. */
export const since = (w: World, id: string): number => { const t = w.tasks?.done[id]; return t === undefined ? -1 : w.time - t; };
export const did = (w: World, id: string): boolean => w.tasks?.done[id] !== undefined;
/** Whether this step is the current one. */
export const during = (w: World, id: string): boolean => stepOf(w)?.id === id;

const tried = (id: string) => `tried ${id}`;
/** The lamps burn, although nobody has given current to the building yet. */
export const surging = (w: World): boolean => { const t = since(w, 'surge'); return t >= 0 && t < SURGE.bang; };
/** Every lamp is out, that of the suit too. */
export const blackout = (w: World): boolean => { const t = since(w, 'surge'); return t >= SURGE.bang && t < SURGE.back; };
/** Seconds since this switch was tried too early, or -1. */
export const triedFor = (w: World, id: string): number => since(w, tried(id));

export function stepOf(w: World): Step | null { return w.tasks ? w.level.source.tasks!.steps[w.tasks.step] : null; }
/** Everything is done, and the way out is open. */
export const finished = (w: World): boolean => !!w.tasks && w.tasks.step === w.level.source.tasks!.steps.length - 1;

/** The switches that still wait in this step. */
function waiting(w: World): Switch[] {
  const { switches } = w.level.source.tasks!, step = stepOf(w)!;
  return (step.switches ?? []).filter((id) => !did(w, id)).map((id) => switches.find((s) => s.id === id)!);
}

/** The words for the goal, with a count if there is more than one thing to do. */
export function objectiveOf(w: World): string {
  const step = stepOf(w)!, all = step.switches?.length ?? 0;
  if (step.wait) return `${step.goal}: ${Math.min(100, Math.floor((w.tasks!.clock / step.wait) * 100))}%`;
  return all > 1 ? `${step.goal}: ${all - waiting(w).length} of ${all}` : step.goal;
}

/** Where the compass points. */
export function goalOf(w: World): { x: number; z: number } {
  const [next] = waiting(w), at = next?.at ?? stepOf(w)!.reach?.at;
  return at ? { x: at[0], z: at[1] } : w.exit;
}

/** What the player could use here, those that have to be used first. */
export function switchAt(w: World): Switch | null {
  if (!w.tasks) return null;
  const { switches, steps } = w.level.source.tasks!, { step } = w.tasks;
  const free = switches.filter((s) => s.from && !did(w, s.id) && steps.findIndex((o) => o.id === s.from) <= step);
  const nearest = (of: Switch[]) => of.map((s) => ({ s, d: w.distance({ x: s.at[0], z: s.at[1] }) })).filter(({ d }) => d < REACH).sort((a, b) => a.d - b.d)[0]?.s;
  const now = nearest(waiting(w)) ?? nearest(free);
  if (now || surging(w) || blackout(w)) return now ?? null;
  const early = nearest(switches.filter((s) => s.early && !did(w, s.id) && !did(w, tried(s.id)) && steps.findIndex((o) => o.switches?.includes(s.id)) > step));
  return early ? { ...early, ...early.early } : null;
}

export function flip(w: World): void {
  const s = switchAt(w);
  if (!s) return;
  if (s.early && !waiting(w).some((o) => o.id === s.id)) {
    w.tasks!.done.surge = w.tasks!.done[tried(s.id)] = w.time;
    w.events.push({ type: 'surge', id: s.id, bang: false });
    return;
  }
  w.tasks!.done[s.id] = w.time;
  w.events.push({ type: 'switch', id: s.id });
  if (s.ride !== undefined) w.leave(w.level.inside!.plan.links[s.ride]);
}

/** Opens and shuts the gates. Also asked for after a checkpoint, when the picture must not see them move. */
export function setGates(w: World, quiet = false): void {
  w.level.source.tasks!.gates.forEach((g, i) => {
    const shut = !g.open(w);
    if (w.terrain.barred[i] === shut) return;
    w.terrain.barred[i] = shut;
    if (!quiet) w.events.push({ type: 'gate', index: i, open: !shut });
  });
}

export function runTasks(w: World, dt: number): void {
  const tasks = w.tasks!, { steps } = w.level.source.tasks!, step = steps[tasks.step];
  if (!w.level.source.tasks!.holds?.(w)) tasks.clock += dt;
  step.calls?.forEach(({ after, kind, at, up = 0 }, i) => {
    if (tasks.clock < after || tasks.called.includes(i)) return;
    tasks.called.push(i);
    for (const [x, z] of at) w.wake(w.spawn(x, z, kind, w.terrain.floorAt(x, z) + up));
  });
  const surge = since(w, 'surge');
  if (surge >= SURGE.bang && surge - dt < SURGE.bang) {
    const { id } = w.level.source.tasks!.switches.filter((s) => s.early).sort((a, b) => (tasks.done[tried(b.id)] ?? -1) - (tasks.done[tried(a.id)] ?? -1))[0];
    w.events.push({ type: 'surge', id, bang: true });
  }
  const { reach, wait } = step, last = tasks.step === steps.length - 1;
  const over = !last && !waiting(w).length && (!reach || w.distance({ x: reach.at[0], z: reach.at[1] }) < reach.r) && (!wait || tasks.clock >= wait);
  if (over) {
    tasks.done[step.id] = w.time;
    tasks.step++;
    tasks.clock = 0;
    tasks.called = [];
    w.events.push({ type: 'task', id: step.id });
  }
  setGates(w);
}

/** The gates of a plan as walls. */
export const gateWall = ({ corner: [ax, az], along: [bx, bz], thick = 0.4, high }: Gate, base: number): Pick<Prism, 'outline' | 'y0' | 'y1' | 'base'> => {
  const l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * (thick / 2), nz = ((bx - ax) / l) * (thick / 2);
  return { outline: [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]], y0: base, y1: base + high, base };
};
