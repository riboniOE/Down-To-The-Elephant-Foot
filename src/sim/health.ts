import type { Friend } from './friends';
import type { Monster } from './world';

/**
 * How much a creature can take: the least and the most of its kind. Each one gets its own number between them when it appears,
 * and all numbers are equally likely. The six friends of Vera are people, not a kind, so theirs are fixed; see PERSON in friends.ts.
 * The same ranges, to read and to change, are at https://claude.ai/artifact/PLBZonnx1gaq4EA67Tn9y1
 */
export const HEALTH: Record<Exclude<Monster['kind'], Friend>, readonly [least: number, most: number]> = {
  anchutka: [20, 32],
  nav: [30, 55],
  khort: [45, 100],
  hag: [55, 100],
  kikimora: [65, 130],
  likho: [80, 160],
  vodyanoy: [90, 150],
  leshy: [200, 350],
  volot: [420, 620],
  guard: [100, 100],
};

/** The health of a new one. `luck` is from 0 up to 1. */
export function healthOf(kind: keyof typeof HEALTH, luck: number): number {
  const [least, most] = HEALTH[kind];
  return least + Math.floor(luck * (most - least + 1));
}
