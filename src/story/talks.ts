/** What Vera's six friends say when Sapper talks to them, and what there is to do for each. The words are those of the script. */
import type { Friend } from '../sim/friends';
import { TALK, type framing, type Step } from '../sim/talk';
import type { Line } from '../story';

interface Said { option: string; lines: Line[] }
interface Deeds {
  /** Said after the first answer. */
  first?: Line[];
  /** What is said when a step is done. */
  done: Partial<Record<Step, Line[]>>;
  /** What the use button says for each step. */
  use: Partial<Record<Step, string>>;
}
/** Everything can be said from the start. */
export interface Open extends Deeds {
  /** Three questions. Sapper only thinks them, and is answered. */
  asks: Said[];
  help: Said;
  fight: Said;
}
/** One thing leads to the next. The order is in sim/talk.ts, under the same numbers. */
export interface Steps extends Deeds {
  /** They speak first. */
  hello: Line[];
  says: Record<string, Said & { /** The button is marked as the way to help, or to the fight. */ helps?: boolean; fights?: boolean }>;
  /** Sapper has shot instead of talking. */
  shot: Line[];
}
export type Talk = Open | Steps;

const suit = (text: string): Line => ({ who: 'SUIT', clear: true, text });
const vera = (text: string): Line => ({ who: 'VERA', text });
/** Somebody who stands in front of Sapper, so there is no static. */
const by = (who: string, kind: Friend) => (text: string): Line => ({ who, by: kind, clear: true, text });
const pavel = by('PAVEL', 'pavel'), oksana = by('OKSANA', 'oksana'), marko = by('MARKO', 'marko'), taras = by('TARAS', 'taras'), nina = by('NINA', 'nina'), doctor = by('THE DOCTOR', 'doctor');

export const TALKS: Record<Friend, Talk> = {
  pavel: {
    hello: [pavel('Vera? Is that you?')],
    first: [suit('He answered you. You did not say anything.')],
    says: {
      P2a: { option: 'Yes.', lines: [pavel('Then say my name.')] },
      P2b: { option: 'No. I am Sapper.', lines: [pavel('But that is her suit. I can hear her in it.')] },
      P2c: { option: '(say nothing)', lines: [] },
      P3a: { option: 'I have forgotten it.', lines: [pavel('You gave me this lamp. And you have forgotten me?')] },
      P3e: { option: 'Sorry. To be honest, I don’t know your name.', lines: [pavel('Vera would know it. But thank you for not lying to me.')] },
      P3d: { option: 'Your name is Alex.', lines: [pavel('No. That is not my name. You already forgot me.')] },
      P3b: { option: 'Yes. She sent me here.', lines: [pavel('Then listen. Water ahead, and a blind one in it. Stand still, count to seven. It forgets you.')] },
      P3f: { option: 'How do you know her?', lines: [pavel('She gave me this lamp. She knows that I hate the dark.')] },
      P3g: { option: 'That is not your business.', lines: [pavel('She is my friend. And you took her suit.')] },
      P3c: { option: '(say nothing again)', lines: [pavel('You are not her.')] },
      P4: { option: 'Who are you?', lines: [pavel('Pavel. I came in here with Vera. We were seven, and all friends.'), vera('He is ill, Sapper. He mixes things up.')] },
      P5a: { option: 'How can I help you?', lines: [pavel('Give me light. I held the lamp for Vera when she walked past me in that suit. She said: wait here. So I waited, until the lamp died.')] },
      P5b: { option: 'Sorry, friend. I need to do this.', fights: true, lines: [pavel('She said that, too.')] },
      P6a: { option: 'Help, give him light', helps: true, lines: [suit('There is a socket on his lamp. It fits our cable.')] },
    },
    shot: [pavel('Then you go first. I am tired of it.')],
    done: { power: [pavel('Light. So small, and so warm.'), pavel('All clear. Tell her that I waited.')] },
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
/** What is written on the buttons. `can` is what a talk that goes step by step has come to. */
export const options = (kind: Friend, can: string[]): { option: string; helps?: boolean; fights?: boolean }[] => {
  const t = TALKS[kind];
  return 'says' in t ? can.map((id) => t.says[id]) : [...t.asks, { ...t.help, helps: true }, { ...t.fight, fights: true }];
};
/** What is said when something happens in a talk. `n` counts the questions, and `said` is a number of the script. */
export function reply(kind: Friend, what: string, n = 0, said = ''): Line[] | undefined {
  const t = TALKS[kind], { first = [] } = t;
  if ('says' in t) {
    if (what === 'hello') return t.hello;
    if (what === 'roused' && !n) return t.shot;
    if (said) return [...t.says[said].lines, ...what === 'replies' ? first : []];
  } else if (what === 'asked' || what === 'answers') return [...t.asks[n - 1].lines, ...what === 'answers' ? first : []];
  else if (what === 'help') return t.help.lines;
  else if (what === 'fight') return t.fight.lines;
  return t.done[what === 'taken' ? 'find' : what as Step];
}
/** Everything that is said in a talk, for the list of recordings. */
export const talkLines = (kind: Friend): Line[] => {
  const t = TALKS[kind], said = 'says' in t ? [...t.hello, ...Object.values(t.says).flatMap((s) => s.lines), ...t.shot] : [...t.asks.flatMap((a) => a.lines), ...t.help.lines, ...t.fight.lines];
  return [...said, ...t.first ?? [], ...Object.values(t.done).flat()];
};
