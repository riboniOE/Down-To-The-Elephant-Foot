/** Chapter four: what is said at Yaniv station. There is no radio here, so a voice without any static is not Vera's. */
import type { World } from '../sim/world';
import { did, during, objectiveOf, since } from '../sim/tasks';
import type { Beat, Line, Story } from '../story';

const suit = (text: string, more: Partial<Line> = {}): Line => ({ who: 'SUIT', text, ...more });
const horn = (text: string, more: Partial<Line> = {}): Line => ({ who: 'LOUDSPEAKER', clear: true, text, ...more });
const voice = (text: string, more: Partial<Line> = {}): Line => ({ who: 'VERA', clear: true, text, ...more });
/** Seconds since the player has crossed the platform once more, or since it should have happened anyway. */
const crossing = (w: World) => during(w, 'engine') && (since(w, 'points') > 3 && w.x > 14 && w.x < 62 || since(w, 'points') > 12);

const YANIV_BEATS: Beat[] = [
  { id: 'start', when: () => true, lines: [suit('Railway, below ground level. Radio: no carrier.')] },
  {
    id: 'wreck',
    when: (w) => during(w, 'tracks') && (w.x < -167 || w.x > -162 || w.time > 6),
    lines: [suit('Two trains, one track. No way through. The speed of both, by the damage: walking pace.'), suit('Nobody braked.')],
  },
  { id: 'round', when: (w) => during(w, 'tracks') && w.x > -150, lines: [suit('The other direction is open as far as the station.')] },
  { id: 'tea', when: (w) => w.x > -107, lines: [suit('Tea glasses on the tables. The tea is warm. Do not drink it.')] },
  { id: 'den', when: (w) => w.x > -85, lines: [suit('Khorts, under the seats. They have made this carriage their den.')] },
  { id: 'windows', hush: true, when: (w) => w.x > -6, lines: [suit('Windows passed: 48. Reflections counted: 47.')] },
  {
    id: 'platform',
    when: (w) => did(w, 'carriages') && w.x > 3,
    lines: [
      horn('«Внимание, пассажиры! Поезд Москва – Хмельницкий прибывает на первый путь.»'),
      horn('Attention, passengers! The train from Moscow to Khmelnytskyi is arriving on track one.'),
      suit('No train is arriving. The station has no current. The loudspeakers have no cable.'),
    ],
  },
  { id: 'navs', when: (w) => since(w, 'carriages') > 13.4, lines: [suit('Navs. They come when the bell rings.')] },
  { id: 'board', when: (w) => during(w, 'signal') && w.y > 3.6, lines: [suit('Last time you gave current to a building, it was a town. Recommended: one switch.')] },
  {
    id: 'current',
    hush: true,
    when: (w) => did(w, 'signal'),
    lines: [suit('Signal room has current. Two sets of points are rusted shut. They must be turned by hand, on the tracks.')],
  },
  { id: 'missing', when: (w) => did(w, 'points1') || did(w, 'points2'), lines: [horn('Attention, passengers! One passenger is missing.')] },
  {
    id: 'name',
    when: (w) => did(w, 'points1') && did(w, 'points2'),
    lines: [horn('One passenger is missing. Would Sapper please come to the platform.'), suit('You did not tell the loudspeakers your name.')],
  },
  {
    id: 'line',
    hush: true,
    when: crossing,
    lines: [
      voice('Sapper? It is me. I found a line that works.'),
      voice('You heard the tapes. You are angry. I would be.'),
      voice('Come to the front of the train, and I will take you home.'),
      suit('Warning: this voice has no static. Static is what a radio sounds like.'),
    ],
  },
  { id: 'engine', hush: true, when: (w) => did(w, 'engine'), lines: [suit('Engine running. No fuel in the tank.')] },
  { id: 'hold', when: (w) => since(w, 'engine') > 3.6, lines: [suit('They do not want to leave the train. Hold out until the track is free.')] },
  { id: 'departs', hush: true, when: (w) => did(w, 'free'), lines: [horn('The train is departing. Please stand back from the edge.')] },
  { id: 'which', when: (w) => did(w, 'free') && w.x > 150, lines: [voice('You always did walk away, Sapper. No. That was me. Which of us was that?')] },
  { id: 'mouth', when: (w) => did(w, 'free') && w.x > 196, lines: [suit('Surface ahead. The railway bridge is 900 metres east, along the rails. No radiation cloud.')] },
];

export const YANIV_STORY: Story = {
  opening: 'Yaniv, the station of Pripyat. The last train was due on 27 April 1986. Nobody told the loudspeakers.',
  beats: YANIV_BEATS,
  objective: objectiveOf,
  ending: 'Behind you the train rolls back into the dark with all its lamps on. In the last window somebody lifts a hand. It is your reflection, and you did not wave.',
  artefact: { prompt: '', toast: '' },
  doorLocked: '',
  out: 'Step out into the daylight',
};
