import type { World } from './sim/world';

export interface Line { who: string; text: string }

/** Spoken during the opening flight: when, and for how many seconds. */
export const INTRO_LINES: (Line & { at: number; for: number })[] = [
  { at: 1.2, for: 4.4, who: 'PILOT', text: 'Pripyat ahead. That light behind us is the reactor. I do not look at it. You should not either.' },
  { at: 6.6, for: 4, who: 'PILOT', text: 'The square. Look down, Sapper. They hear the rotor.' },
  { at: 11, for: 4.4, who: 'PILOT', text: 'One eye each, and all of them on us. My instruments are going.' },
  { at: 16.3, for: 2.9, who: 'PILOT', text: 'This is as low as I go. The suit will take the fall. Go!' },
];

/** Radio lines, each played once when its moment comes. Order is priority. */
export const BEATS: { id: string; when: (w: World) => boolean; lines: Line[] }[] = [
  {
    id: 'start',
    when: () => true,
    lines: [
      { who: 'VERA', text: 'Sapper, this is Vera. The street has a new hole in it and your suit still answers, so I will call that a landing.' },
      { who: 'VERA', text: 'Ten years since the reactor opened, and every artefact in the Zone still hums one note. It comes from under Block Four. From the Foot.' },
      { who: 'VERA', text: 'Nobody has reached it on the surface. You go down. Start with the pump station by the central square, up this avenue.' },
    ],
  },
  {
    id: 'sludge',
    when: (w) => w.dose > 1.5 && !w.artefact.taken,
    lines: [
      { who: 'VERA', text: 'That clicking is your Geiger counter. Do not stop in the green. Cross it and keep walking.' },
    ],
  },
  {
    id: 'monster',
    when: (w) => w.monsters.some((m) => m.state === 'chase'),
    lines: [{ who: 'VERA', text: 'Static on your line means a Likho is near. One eye. Aim for it.' }],
  },
  {
    id: 'square',
    when: (w) => w.z < 118 && !w.artefact.taken,
    lines: [
      { who: 'VERA', text: 'Central square. You passed the pump station at the end of the avenue. Its lock is dead.' },
      { who: 'VERA', text: 'My detector shows a power source past the Palace of Culture, in the amusement park. Look for the wheel.' },
    ],
  },
  {
    id: 'anomaly',
    when: (w) => w.anomalies.some((a) => w.distance(a) < 13),
    lines: [
      { who: 'VERA', text: 'Stop. See the grit turning in the air? That will fold you in half, armour and all.' },
      { who: 'VERA', text: 'Throw a bolt into it. Once it has fired it sleeps for five seconds. Then run.' },
    ],
  },
  {
    id: 'ring',
    when: (w) => !w.artefact.taken && w.distance(w.artefact) < 14,
    lines: [{ who: 'VERA', text: 'There, inside the ring. An Everember. It gives current and never runs down. We need it for the station door.' }],
  },
  {
    id: 'taken',
    when: (w) => w.artefact.taken,
    lines: [
      { who: 'VERA', text: 'It is feeding your suit. It is also poisoning you, slowly. Nothing here is a gift.' },
      { who: 'VERA', text: 'And they heard it. Get out of the ring and back to the pump station by the square. Move.' },
    ],
  },
  {
    id: 'door',
    when: (w) => w.door.opening,
    lines: [
      { who: 'VERA', text: 'The door is taking the current. Those stairs lead into the old service tunnels, towards the plant.' },
      { who: 'VERA', text: 'I lose you once you are under the concrete. Follow the hum, Sapper. Down.' },
    ],
  },
];

export function objective(w: World): string {
  if (!w.artefact.taken) return 'Find a power source: the Everember, by the big wheel in the park';
  if (!w.door.opening) return 'Take the Everember back to the pump station, by the square';
  return 'Go down the stairs';
}

export const ENDING = 'The stairs go on for longer than the plans allow. Far below, something hums the note your '
  + 'artefact hums. Three kilometres of tunnel lie between you and the Elephant’s Foot.';
