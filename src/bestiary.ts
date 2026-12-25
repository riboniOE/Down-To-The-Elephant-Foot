import type { Trap } from './level/city';
import type { Beast } from './sim/beasts';
import type { WeaponId } from './sim/weapons';

/** What the suit writes in its log the first time each of these turns up. It speaks in every chapter, with or without radio. */
export const BEAST_NOTES: Record<Beast, string> = {
  nav: 'Navs overhead. Birds without feathers. When one stops in the air and screams, it is about to dive. Shoot, or move aside.',
  kikimora: 'Kikimora. It keeps its distance and spits something radioactive. The throat glows before it does. Do not stand still.',
  volot: 'Volot. Concrete in front, open sores behind. It runs in straight lines, so let it hit a wall. Then get behind it.',
  anchutka: 'Anchutkas. Small, quick and full of gas. They burst next to you. Shoot one early and it takes its friends along.',
};
/** What it says as soon as any anomaly is near, and about each new kind the first time. Vera explains the crushing one. */
export const WARNING = 'Warning: anomaly detected.';
export const ANOMALY_NOTES: Record<Trap, string> = {
  shock: 'This one is electric. One stroke takes half my battery. Throw a bolt, let it discharge, then cross.',
  flame: 'This one is fire. Whatever steps on it sets off a jet. Throw a bolt, and wait until it has burned out.',
  spring: 'This one is a springboard. It throws up whatever steps on it. The way up is free. The way down is not.',
};
/** What it says about its own battery. `low` is explained once in every chapter, and only called out after that. */
export const POWER_NOTES = {
  low: 'Power is low. Without it you cannot run, and wounds and radiation reach deeper. Stand still, and it comes back.',
  again: 'Power is low. Stand still for a while.',
  gone: 'Power is gone. You can walk, but not run, and I cannot protect you. Stand still, and it comes back.',
};
export const WEAPON_NOTES: Record<Exclude<WeaponId, 'gvozd'>, string> = {
  kuvalda: 'Kuvalda, a scatter gun made of water pipe. Terrible within ten steps, a waste of scrap beyond that.',
  groza: 'Groza, an arc thrower. Hold the trigger. The lightning finds its own way and jumps to whatever stands near.',
  skatert: 'Unknown object. Nobody made this for a hand. It folds away whatever stands in one line, and after a while it is whole again. Name: Skatert, after the cloth that lays its own table.',
  samovar: 'Samovar. It throws an anomaly in a jar. Everything nearby is pulled in and crushed, so throw it far.',
};
