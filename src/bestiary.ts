import type { AnomalyKind } from './sim/anomalies';
import type { Beast } from './sim/beasts';
import type { WeaponId } from './sim/weapons';

/** What the suit writes in its log the first time each of these turns up. It speaks in every chapter, with or without radio. */
export const BEAST_NOTES: Record<Beast, string> = {
  nav: 'Navs overhead. Birds without feathers. When one stops in the air and screams, it is about to dive. Shoot, or move aside.',
  kikimora: 'Kikimora. It keeps its distance and spits something radioactive. The throat glows before it does. Do not stand still.',
  volot: 'Volot. Concrete in front, open sores behind. It runs in straight lines, so let it hit a wall. Then get behind it.',
  anchutka: 'Anchutkas. Small, quick and full of gas. They burst next to you. Shoot one early and it takes its friends along.',
};
/** What it says when an anomaly is near. It can tell that there is one, but not which, until the hero has been caught by one of that kind, or has set one off with a bolt. */
export const WARNING = 'Warning: unknown anomaly detected.';
/** `name` is what it says from then on, and `note` what it has learned, right after the first time. */
export const ANOMALY_NOTES: Record<AnomalyKind, { name: string; note: string }> = {
  crush: { name: 'Warning: gravity anomaly.', note: 'Recorded: gravity anomaly. It pulls you in, and then it crushes you. A bolt sets it off. After that it sleeps for five seconds.' },
  shock: { name: 'Warning: electric anomaly.', note: 'Recorded: electric anomaly. One stroke takes half my battery. Throw a bolt, let it discharge, then cross.' },
  flame: { name: 'Warning: fire anomaly.', note: 'Recorded: fire anomaly. Whatever steps on it sets off a jet. Throw a bolt, and wait until it has burned out.' },
  spring: { name: 'Warning: springboard anomaly.', note: 'Recorded: springboard anomaly. It throws up whatever steps on it. The way up is free. The way down is not.' },
};
/** What it says about the first radio station: when it picks it up, and when it has heard it to the end. */
export const RADIO_NOTES = {
  found: 'I am receiving a radio station. In Russian. There is no transmitter, and nothing here has current. I will translate.',
  note: 'Recorded: radio anomaly. It sends a day that is long over. It cannot hurt you, but it covers the steps behind you. A bolt silences it for a while.',
};
/** What it says about its own battery. `low` is explained once in every chapter, and only called out after that. */
export const POWER_NOTES = {
  low: 'Power is low. Without it you cannot run, and wounds and radiation reach deeper. Stand still, and it comes back.',
  again: 'Power is low. Stand still for a while.',
  gone: 'Power is gone. You can walk, but not run, and I cannot protect you. Stand still, and it comes back.',
};
export const WEAPON_NOTES: Record<Exclude<WeaponId, 'eagle'>, string> = {
  gvozd: 'Gvozd, a coil rifle. Magnets drive a nail as far as you can see, and this country is full of nails. Keep the pistol for bad days.',
  kuvalda: 'Kuvalda, a scatter gun made of water pipe. Terrible within ten steps, a waste of scrap beyond that.',
  groza: 'Groza, an arc thrower. Hold the trigger. The lightning finds its own way and jumps to whatever stands near.',
  skatert: 'Unknown object. Nobody made this for a hand. It folds away whatever stands in one line, and after a while it is whole again. Name: Skatert, after the cloth that lays its own table.',
  samovar: 'Samovar. It throws an anomaly in a jar. Everything nearby is pulled in and crushed, so throw it far.',
};
