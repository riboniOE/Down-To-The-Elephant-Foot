/** What Vera's six friends say when Sapper talks to them, and what there is to do for each. The words are those of the script. */
import type { Friend } from '../sim/friends';
import { TALK, type framing, type Step } from '../sim/talk';
import type { Line } from '../story';

export interface Talk {
  /** Said after the first answer. */
  first?: Line[];
  /** Three questions. Sapper only thinks them, and is answered. */
  asks: { option: string; lines: Line[] }[];
  help: { option: string; lines: Line[] };
  fight: { option: string; lines: Line[] };
  /** What is said when a step is done. */
  done: Partial<Record<Step, Line[]>>;
  /** What the use button says for each step. */
  use: Partial<Record<Step, string>>;
}

const suit = (text: string): Line => ({ who: 'SUIT', clear: true, text });
const vera = (text: string): Line => ({ who: 'VERA', text });
/** Somebody who stands in front of Sapper, so there is no static. */
const by = (who: string, kind: Friend) => (text: string): Line => ({ who, by: kind, clear: true, text });
const pavel = by('PAVEL', 'pavel'), oksana = by('OKSANA', 'oksana'), marko = by('MARKO', 'marko'), taras = by('TARAS', 'taras'), nina = by('NINA', 'nina'), doctor = by('THE DOCTOR', 'doctor');

export const TALKS: Record<Friend, Talk> = {
  pavel: {
    first: [suit('He answered you. You did not say anything.')],
    asks: [
      { option: 'Who are you?', lines: [pavel('I am the one who goes first. I look round the corner, and then I call: all clear. I have not called for a long time.')] },
      { option: 'What is ahead?', lines: [pavel('Water, and a blind one in it. It hears everything, but it forgets. Stand still and count to seven. Then it no longer knows that you were there.')] },
      { option: 'Do you know where Vera is?', lines: [pavel('In that suit. I can hear her voice in it. But you do not walk like her. She walked fast, and she did not look back.'), vera('What is he saying? Sapper, is he talking about me?')] },
    ],
    help: { option: 'Give him light', lines: [suit('There is a socket on his lamp. It fits our cable.')] },
    fight: { option: 'Fight', lines: [pavel('Then you go first. I am tired of it.')] },
    done: { power: [pavel('Light. So small, and so warm.'), pavel('All clear, Vera. You can all come now.')] },
    use: { power: 'Put power into his lamp' },
  },
  oksana: {
    asks: [
      { option: 'Who are you?', lines: [oksana('Betula. No, that is the tree. I had a name as well. I wrote it on a label, and the wind took it.')] },
      { option: 'What is ahead?', lines: [oksana('A pipe, a very long one. My roots lie along it. Do not ride. Walk. Two empty suits sit in there, back to back, and they still protect whoever comes on foot.')] },
      { option: 'Do you know where Vera is?', lines: [oksana('She said she would be back by supper. I look at my watch every evening.')] },
    ],
    help: { option: 'Look for her name', lines: [suit('One label is missing. It must be lying in the grass near her.')] },
    fight: { option: 'Fight', lines: [oksana('Mind the small ones, please. They have only just come up.')] },
    done: { find: [suit('This one is not a plant. It says: Oksana. Hang it back on her branch.')], hang: [oksana('Oksana. Yes. That is me. How good that somebody can still read.')] },
    use: { find: 'Pick up the label', hang: 'Hang it on her branch' },
  },
  marko: {
    asks: [
      { option: 'Who are you?', lines: [marko('Marko here. Expedition calling. Expedition calling. Do you read me? Nobody reads me.')] },
      { option: 'What is ahead?', lines: [marko('The tunnel. They stand on both sides. I have counted them: eleven. Do not shoot. They will let you through.')] },
      { option: 'Did you call Vera?', lines: [marko('Every night at ten. On the last night somebody breathed. Then it clicked.'), vera('…'), vera('That was the weather, Sapper. Radios click.')] },
    ],
    help: { option: 'Let Vera answer him', lines: [suit('Plug our radio into his headphones. Then stay with him for ten beats.')] },
    fight: { option: 'Fight', lines: [marko('Interference. I know what to do with interference.')] },
    done: { plug: [vera('Marko? This is Vera. I hear you. I heard you every time.'), marko('Vera. Loud and clear.'), marko('Then I can close the station. Good night, everybody.')] },
    use: { plug: 'Plug in the radio' },
  },
  taras: {
    asks: [
      { option: 'Who are you?', lines: [taras('Taras. Night watch. Nobody gets in. They are asleep behind me.')] },
      { option: 'What is ahead?', lines: [taras('A dome without a door. I have knocked on all of it.'), taras('When the siren starts, count to eight. By then you want something thick between you and the light. A wall. A wagon. Not a fence.')] },
      { option: 'May Vera come in?', lines: [taras('Always. I left one brick out for her, so that she can call to us when she comes.'), vera('Oh, you good fool.')] },
    ],
    help: { option: 'Close the gap', lines: [suit('One gap in his wall, and one loose brick on the ground. Put it in.')] },
    fight: { option: 'Fight', lines: [taras('Nobody gets past me. I promised.')] },
    done: { brick: [suit('The wall is closed. It is a very good wall.')] },
    use: { find: 'Pick up the brick', brick: 'Close the gap' },
  },
  nina: {
    asks: [
      { option: 'Who are you?', lines: [nina('Nina. I am missing from almost every picture. Somebody has to hold the camera.')] },
      { option: 'What is ahead?', lines: [nina('The big hall with the lid. The light comes back there, like a flash that does not stop. Be behind the lid before it comes.')] },
      { option: 'Do you remember Vera?', lines: [nina('She smiled, that evening. People smile like that when they have already decided. I only saw it in the picture.'), vera('…')] },
    ],
    help: { option: 'Take a picture of her', lines: [suit('Take her camera. Step back until all of her is in the picture.')] },
    fight: { option: 'Fight', lines: [nina('Hold still. You will be blurred.')] },
    done: { camera: [nina('Of me? Wait. My hair.')] },
    use: { camera: 'Take the camera', picture: 'Take the picture' },
  },
  doctor: {
    asks: [
      { option: 'Who are you?', lines: [doctor('The doctor. I was supposed to bring everybody home healthy. Write down: not achieved.')] },
      { option: 'What is ahead?', lines: [doctor('A child that was left in a cellar. It is lonely, not evil. Give it back what it made. Do not keep anything, whatever it promises you.')] },
      { option: 'What should I tell Vera?', lines: [doctor('That I would have given her the suit. She only had to ask.')] },
    ],
    help: { option: 'Let him listen to your heart', lines: [doctor('Stand still. Breathe in. No? Well. That is all right, too.')] },
    fight: { option: 'Fight', lines: [doctor('Sit down. It does not hurt. Let me look at you.')] },
    done: { listen: [suit('He has finished. He has not told me the result.'), doctor('You do not have to be afraid down there. That is my whole report. Switch it off, please.')] },
    use: { stop: 'Stop the recorder' },
  },
};

/** The goal on the screen while Sapper helps somebody. `left` is what a count still has to go. */
export const AIMS: Record<Step, (left: number, view: ReturnType<typeof framing>) => string> = {
  power: () => 'Put power into his lamp',
  find: () => 'Look for it on the ground nearby',
  hang: () => 'Hang the label on her branch',
  plug: () => 'Plug the radio into his headphones',
  wait: (left) => `Stay with him: ${TALK.beats - left} of ${TALK.beats} beats`,
  brick: () => 'Close the gap in his wall',
  camera: () => 'Take her camera',
  picture: (_, view) => (view === 'near' ? 'Step back until all of her is in the picture' : view === 'far' ? 'Go closer' : view === 'off' ? 'Look at her' : 'Take the picture'),
  listen: (left) => `Stand still beside him: ${left} s`,
  stop: () => 'Stop the recorder',
};
/** Everything that is said in a talk, for the list of recordings. */
export const talkLines = (kind: Friend): Line[] => { const { first = [], asks, help, fight, done = {} } = TALKS[kind]; return [...asks.flatMap((a) => a.lines), ...first, ...help.lines, ...fight.lines, ...Object.values(done).flat()]; };
