import type { World } from './sim/world';

export interface Line {
  who: string;
  text: string;
  /** Arrives without any static, however strong the interference. */
  clear?: boolean;
}
export interface Beat { id: string; when: (w: World) => boolean; lines: Line[]; /** Drops lines that are still waiting. */ hush?: boolean }

/** Everything a chapter says. */
export interface Story {
  /** Shown before the chapter begins. */
  opening: string;
  beats: Beat[];
  objective: (w: World) => string;
  ending: string;
  artefact: { prompt: string; toast: string };
  doorLocked: string;
}

/** Spoken during the opening flight: when, and for how many seconds. */
export const INTRO_LINES: (Line & { at: number; for: number })[] = [
  { at: 1.2, for: 4.4, who: 'PILOT', text: 'Pripyat ahead. That light behind us is the reactor. I do not look at it. You should not either.' },
  { at: 6.6, for: 4, who: 'PILOT', text: 'The square. Look down, Sapper. They hear the rotor.' },
  { at: 11, for: 4.4, who: 'PILOT', text: 'One eye each, and all of them on us. My instruments are going.' },
  { at: 16.3, for: 2.9, who: 'PILOT', text: 'This is as low as I go. The suit will take the fall. Go!' },
];

/** Radio lines, each played once when its moment comes. Order is priority. */
const CITY_BEATS: Beat[] = [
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
    hush: true,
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

function cityObjective(w: World): string {
  if (!w.artefact.taken) return 'Find a power source: the Everember, by the big wheel in the park';
  if (!w.door.opening) return 'Take the Everember back to the pump station, by the square';
  return 'Go down the stairs';
}

const CITY_ENDING = 'The stairs go on for longer than the plans allow. Far below, something hums the note your '
  + 'artefact hums. Three kilometres of tunnel lie between you and the Elephant’s Foot.';

export const CITY_STORY: Story = {
  opening: 'Pripyat, ten years after the explosion. You wear salvaged power armour. Something under the reactor is calling, and you are going down to meet it.',
  beats: CITY_BEATS,
  objective: cityObjective,
  ending: CITY_ENDING,
  artefact: { prompt: 'Take the Everember', toast: 'Everember: power restored over time, radiation too' },
  doorLocked: 'No current. The door needs a power source',
};

/** Chapter two. Vera cannot reach the player here, so a voice without any static is not hers. */
const ROAD_BEATS: Beat[] = [
  {
    id: 'start',
    when: () => true,
    lines: [
      { who: 'SUIT', text: 'Tunnel flooded. Surfaced on Tsentralnyi Avenue, south of the city. Radio: no carrier.' },
      { who: 'SUIT', text: 'Everember sealed in lead. It still charges you. The dose is lower now, but not gone.' },
    ],
  },
  {
    id: 'bridge',
    when: (w) => w.y > 7 && w.reached < 1 && !w.artefact.taken,
    lines: [
      { who: 'VERA', clear: true, text: 'Sapper. There you are. The line is so clear now. I can see you on the bridge.' },
      { who: 'VERA', clear: true, text: 'The railway, the red trees, the reactor behind them. Do not stop. Throw your bolts and come across.' },
    ],
  },
  {
    id: 'forest',
    when: (w) => w.reached >= 1 && !w.artefact.taken,
    lines: [
      { who: 'VERA', clear: true, text: 'Leave the road. Among the trees there is a second stone, the Hush. The valve house only opens for two.' },
      { who: 'SUIT', text: 'Warning: that signal has no source. Radio: no carrier.' },
    ],
  },
  {
    id: 'leshy',
    when: (w) => w.monsters.some((m) => m.kind === 'leshy' && m.state !== 'idle' && m.state !== 'dead' && w.distance(m) < 26),
    lines: [
      { who: 'SUIT', text: 'Tree count has changed. One of them is a Leshy. It holds still while you watch it.' },
      { who: 'SUIT', text: 'Keep it in view and shoot. If you hear wood creak behind you, turn round.' },
    ],
  },
  {
    id: 'vera',
    when: (w) => w.reached >= 1 && !w.artefact.taken && w.distance(w.artefact) < 95,
    lines: [{ who: 'VERA', text: 'Sapper, can you hear this? I have not spoken since the pump station. Whoever is talking to you, it is not me.' }],
  },
  {
    id: 'ring',
    when: (w) => !w.artefact.taken && w.distance(w.artefact) < 14,
    lines: [{ who: 'THE VOICE', clear: true, text: 'She is so loud. Take the stone out of the ring, and it will be quiet.' }],
  },
  {
    id: 'taken',
    hush: true,
    when: (w) => w.artefact.taken,
    lines: [
      { who: 'SUIT', text: 'The Hush swallows half of the dose. It swallows the static and their cries as well. You will get no warning.' },
      { who: 'THE VOICE', clear: true, text: 'Better. Now the valve house, inside the wire. I am at the other end of the pipe.' },
    ],
  },
  {
    id: 'door',
    when: (w) => w.door.opening,
    lines: [{ who: 'THE VOICE', clear: true, text: 'Two notes. That is all a lock is. Come down, Sapper. I have been humming for ten years.' }],
  },
];

export const ROAD_STORY: Story = {
  opening: 'The tunnel from the pump station is under water, so you have climbed out on the road to the power plant. Over the railway bridge, past the Red Forest, and no radio.',
  beats: ROAD_BEATS,
  objective: (w) => {
    if (!w.artefact.taken) return w.reached < 1 ? 'Follow the avenue over the railway bridge' : 'Find the Hush among the dead trees of the Red Forest';
    return w.door.opening ? 'Go down into the heating main' : 'Take both stones to the valve house, inside the wire';
  },
  ending: 'The pipe is just wide enough for the armour. It runs under the road, straight at Block Four, for a kilometre and a half. '
    + 'You cannot hear your own steps. You can hear the voice.',
  artefact: { prompt: 'Take the Hush', toast: 'Hush: half the radiation, and no more warnings' },
  doorLocked: 'Two sockets. You carry one stone',
};

/** Chapter three. The voices of the night shift belong to the night of the accident, and nobody can answer them. */
const PLANT_BEATS: Beat[] = [
  {
    id: 'siren',
    when: (w) => w.night?.phase === 'siren',
    hush: true,
    lines: [
      { who: 'VERA', text: 'A siren? Get something solid between you and the reactor. A wall, a wagon, anything. Now!' },
      { who: 'SUIT', text: 'Clock reads 01:23:40. No siren here has had power for ten years.' },
    ],
  },
  {
    id: 'night',
    when: (w) => w.dark,
    lines: [{ who: 'SUIT', text: 'Date: 26 April 1986. The reactor is open. Where its light falls on you, it burns. Stay in the shadow.' }],
  },
  {
    id: 'start',
    when: () => true,
    lines: [
      { who: 'SUIT', text: 'North side of the plant. Both stones are back in lead, so your warnings work again. So does the dose.' },
      { who: 'THE VOICE', clear: true, text: 'You came. The way down begins in the turbine hall, on my other side. Walk round me, Sapper.' },
    ],
  },
  {
    id: 'day',
    when: (w) => !!w.night && w.night.count > 0 && w.night.phase === 'day',
    lines: [
      { who: 'VERA', text: 'It repeats. The same minute for ten years, and now you are in it. Move by day. Hide when you hear the siren.' },
    ],
  },
  {
    id: 'hag',
    when: (w) => w.monsters.some((m) => m.kind === 'hag' && m.state !== 'idle' && m.state !== 'dead' && w.distance(m) < 30),
    lines: [{ who: 'SUIT', text: 'Nochnitsa, the night hag. By day she is a heap of ash. Shoot the ash before she gets up.' }],
  },
  {
    id: 'engines',
    when: (w) => w.reached >= 1 && !w.artefact.taken,
    lines: [
      { who: 'NIGHT SHIFT', clear: true, text: 'This is the plant. The roof of the turbine hall is on fire. Block Three as well. Send everyone.' },
      { who: 'VERA', text: 'That call is ten years old. They came, all of them. Those are their engines. Leave them be.' },
    ],
  },
  {
    id: 'south',
    when: (w) => w.reached >= 2 && !w.artefact.taken,
    lines: [
      { who: 'VERA', text: 'The door by the transformers was welded shut that summer. It is only open on the night itself.' },
      { who: 'THE VOICE', clear: true, text: 'Then make the night stay. By the pump house lies a stone that holds one minute still.' },
    ],
  },
  {
    id: 'ring',
    when: (w) => !w.artefact.taken && w.distance(w.artefact) < 14,
    lines: [{ who: 'VERA', text: 'That is the Minute. Take it, and the night does not end again. Look for your next shadow before you touch it.' }],
  },
  {
    id: 'taken',
    hush: true,
    when: (w) => w.artefact.taken,
    lines: [
      { who: 'SUIT', text: 'Clock stopped at 01:23:58. The night is holding. The hags are up, and they will not lie down again.' },
      { who: 'THE VOICE', clear: true, text: 'Now the door remembers that it was open. Come in.' },
    ],
  },
  {
    id: 'door',
    when: (w) => w.door.opening,
    lines: [{ who: 'VERA', text: 'I can hear them on your radio, Sapper. The whole night shift. They are still trying to save it.' }],
  },
];

export const PLANT_STORY: Story = {
  opening: 'The heating main has brought you to the north side of the power plant. Block Four stands between you and the way in, and somewhere a clock is about to strike the same minute again.',
  beats: PLANT_BEATS,
  objective: (w) => {
    if (w.artefact.taken) return w.door.opening ? 'Go down the stairs' : 'Reach the door of the turbine hall. Stay in the shadow';
    if (w.reached >= 2) return 'Find the Minute, by the pump house at the channel';
    return w.reached === 1 ? 'Go south along the wall of the shelter' : 'Go round Block Four, to the turbine hall';
  },
  ending: 'The door closes behind you, and it is a door from 1986. Lamps burn on the stairs. Below, voices read numbers to each other, '
    + 'quick and calm. Under the voices something hums, and now it is close.',
  artefact: { prompt: 'Take the Minute', toast: 'The Minute: the night stays' },
  doorLocked: 'Welded shut in 1986. It was only open on the night itself',
};
