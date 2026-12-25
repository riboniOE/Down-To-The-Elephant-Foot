/** Chapter two: what is said in the Jupiter factory. The words are those of the script. */
import type { World } from '../sim/world';
import { did, during, objectiveOf, since } from '../sim/tasks';
import type { Beat, Story } from '../story';
import { quietSince } from '../sim/friends';
import { meeting } from './friends';

const TAPES = ['tape1', 'tape2', 'tape3'];
const hider = (w: World) => w.monsters.find((m) => m.mood === 'calm');
/** Whether somebody stands within `r` metres of a place in the basement, which is laid out 120 metres to the side. */
const near = (w: World, x: number, z: number, r: number) => w.distance({ x, z }) < r;

const JUPITER_BEATS: Beat[] = [
  {
    id: 'start',
    when: () => true,
    lines: [
      { who: 'SUIT', text: 'Gate motor: burned out. This was the way in. It is not the way out.' },
      { who: 'VERA', text: 'The pilot cannot land in that cloud. We go another way. First things first.' },
    ],
  },
  {
    id: 'windows',
    when: (w) => during(w, 'shutters') && w.z > 40,
    lines: [{ who: 'VERA', text: 'The cloud is getting in through the windows. There are shutters, with a hand crank at each. Close them, or the doors were for nothing.' }],
  },
  {
    id: 'likho',
    when: (w) => { const m = hider(w); return !!m && m.state !== 'dead' && w.distance(m) < 13 && w.terrain.canSee(w.x, w.y + 1.7, w.z, m.x, m.y + 1.6, m.z); },
    lines: [{ who: 'SUIT', text: 'Likho, twelve metres. It is not hunting. It came in for the same reason as you.' }],
  },
  {
    id: 'hiding',
    when: (w) => { const m = hider(w); return !!m && m.hp < 100; },
    lines: [{ who: 'VERA', text: 'It was only hiding, Sapper.' }],
  },
  {
    id: 'shutter',
    when: (w) => ['shutter1', 'shutter2', 'shutter3'].filter((id) => did(w, id)).length === 1,
    lines: [{ who: 'SUIT', text: 'One shutter closed. Dose falling.' }],
  },
  {
    id: 'shut',
    hush: true,
    when: (w) => did(w, 'shutters'),
    lines: [{ who: 'VERA', text: 'Good. It will hold for a while. Now you need light, and you are carrying the best battery in the world. Look for a switchboard.' }],
  },
  {
    id: 'current',
    hush: true,
    cut: true,
    when: (w) => did(w, 'current'),
    lines: [{ who: 'VERA', for: 2.6, text: 'Slowly this time. Only the one switch.' }],
  },
  { id: 'tapes', cut: true, when: (w) => since(w, 'current') > 3, lines: [{ who: 'ALL TAPES', clear: true, for: 4, text: '…test. One, two. Is it recording?' }] },
  {
    id: 'silence',
    cut: true,
    when: (w) => since(w, 'current') > 7.4,
    lines: [
      { who: 'VERA', for: 1.7, text: 'What was that?' },
      { who: 'SUIT', for: 3.4, text: 'Forty tape recorders. No tapes in them.' },
    ],
  },
  { id: 'above', when: (w) => since(w, 'current') > 9.6, lines: [{ who: 'VERA', text: 'Above you! They like the warm machines.' }] },
  {
    id: 'door',
    when: (w) => during(w, 'wing') && since(w, 'current') > 14 && (w.z < 66),
    lines: [{ who: 'VERA', text: 'Behind the canteen is the part that was not on paper. They built things for the army here. The lock wants two switches, one at each end of the corridor.' }],
  },
  { id: 'sign', when: (w) => did(w, 'wing') && near(w, -12, 59, 6), lines: [{ who: 'SUIT', text: 'Sign on the wall: no talking, no photographs, no questions.' }] },
  { id: 'dark', when: (w) => w.lampFault === 'out' && during(w, 'lift') && w.x > -13 && w.x < 27 && w.z > 53 && !!w.level.inside?.roomAt(w.x, w.z), lines: [{ who: 'SUIT', text: 'Lamp off. Cause: unknown. The switch still works.' }] },
  { id: 'lamp', hush: true, when: (w) => w.lampFault === 'passed' && during(w, 'lift') && w.x > 28.4 && w.x < 41, lines: [{ who: 'SUIT', text: 'Lamp on. You crossed three rooms without light. You touched no wall.' }] },
  {
    id: 'goods',
    when: (w) => during(w, 'lift') && w.x > 29 && w.x < 41 && w.z < 90,
    lines: [
      { who: 'VERA', text: 'The lift goes down to the laboratory. After the accident they measured everything there: soil, milk, boots. People, too.' },
      { who: 'VERA', text: 'There may be tapes down there. You do not have to listen to them.' },
    ],
  },
  {
    id: 'tape1',
    cut: true,
    hush: true,
    when: (w) => did(w, 'tape1'),
    lines: [
      { who: 'THE DOCTOR', clear: true, text: 'Day five. I am the doctor of this expedition, and I am writing down what I see, because nobody will believe it. First sign: the heart grows calm. It should race down here. It does not.' },
      { who: 'THE DOCTOR', clear: true, text: 'Second sign: the dark becomes lighter. Pavel walked through the cellar last night without a lamp. He did not notice.' },
      { who: 'SUIT', text: 'Heartbeat: calm.' },
    ],
  },
  {
    id: 'tape2',
    cut: true,
    hush: true,
    when: (w) => did(w, 'tape2'),
    lines: [
      { who: 'THE DOCTOR', clear: true, text: 'Day nine. I told Vera it cannot be stopped, only delayed. We have one suit that still seals. We agreed to draw lots for it.' },
      { who: 'THE DOCTOR', clear: true, text: 'This morning the suit was gone. So was she.' },
      { who: 'THE DOCTOR', clear: true, text: 'One thing I cannot explain. I saw her come up through the drain, in the suit, weeping. One minute later I saw her go down.' },
      { who: 'VERA', text: '…' },
      { who: 'VERA', text: 'Sapper, turn it off. Please.' },
      { who: 'VERA', text: 'I went to get help. Somebody had to go. That is what I tell myself.' },
      { who: 'SUIT', text: 'Number of the missing suit: seven. Number of this suit: seven.' },
    ],
  },
  {
    id: 'tape3',
    cut: true,
    hush: true,
    when: (w) => did(w, 'tape3'),
    lines: [
      { who: 'THE DOCTOR', clear: true, for: 13, text: 'Day. Day. It does not hurt. It is like hearing your name from another room. Tell her we are not angry. Tell her there is room.' },
      { who: 'VERA', text: 'That is not him. That was him.' },
    ],
  },
  {
    id: 'break',
    hush: true,
    cut: true,
    when: (w) => did(w, 'lab'),
    lines: [
      { who: 'SUIT', for: 3, text: 'Shutters lost. The cloud is on the stairs.' },
      { who: 'VERA', for: 6, text: 'The drain in the washroom floor. Everything they washed off went down there, and from there into the storm sewers.' },
    ],
  },
  { id: 'unheard', when: (w) => did(w, 'lab') && !TAPES.some((id) => did(w, id)), lines: [{ who: 'VERA', text: 'You did not listen to them. Thank you. No. You should have.' }] },
  {
    id: 'yard',
    when: (w) => did(w, 'lab') && w.x < 117 && quietSince(w, 2.5),
    lines: [
      { who: 'SUIT', text: 'Factory yard: full of trees, forty years old. Nothing could ever land there.' },
      { who: 'VERA', text: 'No. I never called him.' },
      { who: 'VERA', text: 'There is a way out here, that part was true. It was mine. I came up through that drain, in that suit, and I walked away. For you it is the way down.' },
    ],
  },
  { id: 'imps', when: (w) => did(w, 'lab') && w.x < 100 && quietSince(w, 3), lines: [{ who: 'VERA', text: 'They want up, you want down. Let them pass, if they let you.' }] },
  {
    id: 'drain',
    hush: true,
    when: (w) => did(w, 'lab') && near(w, 86, 75, 5.5) && quietSince(w, 1.6),
    lines: [
      { who: 'VERA', text: 'Sapper. Six jobs, and I never lied to you. I should have told you before this one. If I had, you would not have gone.' },
      { who: 'VERA', text: 'I will lose you under the concrete. Go south, with the water.' },
    ],
  },
  ...meeting('pavel', {
    found: [
      { who: 'SUIT', text: 'One creature, by the washroom. It wears a head lamp. The lamp is broken, and it does not need it.' },
      { who: 'VERA', text: 'Oh no. That is Pavel. He came in here with me. He always went first, so that the rest of us did not have to.' },
      { who: 'VERA', text: 'He knows that suit. He thinks I have come back. But he is not attacking. Try to talk to him. And if you cannot help him, end it, Sapper. Please. Do not let him walk down here for another year.' },
    ],
    fight: [{ who: 'SUIT', text: 'He is slower in the light. Keep the lamp on him.' }],
    end: [{ who: 'VERA', text: 'Is it over? Thank you. He was afraid of the dark, you know. He never told the others. He told me.' }],
    freed: [
      { who: 'SUIT', text: 'Minus twenty-five power. He has turned into light. I have no other word for it.' },
      { who: 'VERA', text: 'He always waited until the last of us was through. Thank you, Sapper. I could not have looked him in the face.' },
    ],
  }),
];

export const JUPITER_STORY: Story = {
  opening: 'The Jupiter factory. On paper it made tape recorders. The doors are shut, the city outside is burning without a flame, and somewhere in the dark a tape is running.',
  beats: JUPITER_BEATS,
  objective: objectiveOf,
  ending: 'The grating falls shut above you. The last thing you hear of the city is the siren, and the last thing you hear of Vera is a breath, as if she wanted to say one more thing.',
  artefact: { prompt: '', toast: '' },
  doorLocked: '',
  out: 'Go down through the drain',
};
