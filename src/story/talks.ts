/** What Vera's six friends say when Sapper talks to them, and what there is to do for each. The words are those of the script. */
import type { Friend } from '../sim/friends';
import { TALK, type framing, type Step } from '../sim/talk';
import type { Line } from '../story';

/** One thing leads to the next. The order is in sim/talk.ts, under the same numbers. */
export interface Talk {
  /** They speak first. */
  hello: Line[];
  /** `option` is what Sapper thinks, and `lines` is the answer. The button can be marked as the way to help, or to the fight. */
  says: Record<string, { option: string; lines: Line[]; helps?: boolean; fights?: boolean }>;
  /** Sapper has shot instead of talking. */
  shot: Line[];
  /** Said after the first answer. */
  first?: Line[];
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
    hello: [pavel('Vera? Is that you? It is so dark in here.')],
    first: [suit('He answered you. You did not say anything.')],
    says: {
      P2a: { option: 'Yes.', lines: [pavel('Then say my name. Please.')] },
      P2b: { option: 'No. I am Sapper.', lines: [pavel('But that is her suit. I can hear her in it.')] },
      P2c: { option: '(say nothing)', lines: [] },
      P3a: { option: 'I have forgotten it.', lines: [pavel('You gave me this lamp. And you have forgotten me?')] },
      P3e: { option: 'Sorry. To be honest, I don’t know your name.', lines: [pavel('Then you are not Vera. But please stay. It is so dark.')] },
      P3d: { option: 'Your name is Alex.', lines: [pavel('No. That is not my name. You already forgot me.')] },
      P3b: { option: 'Yes. She sent me here.', lines: [pavel('Then listen. In the water is a blind one. Stand still and count to seven, like me. It forgets you.')] },
      P3f: { option: 'How do you know her?', lines: [pavel('She gave me this lamp. She knows I am afraid of the dark.')] },
      P3g: { option: 'That is not your business.', lines: [pavel('She is my friend! And you took her suit.')] },
      P3c: { option: '(say nothing again)', lines: [pavel('You do not help me. You are not her.')] },
      P4: { option: 'Who are you?', lines: [pavel('Pavel. I came in here with Vera. We were seven, and all friends.'), vera('He is ill, Sapper. He mixes things up.')] },
      P5a: { option: 'How can I help you?', lines: [pavel('Give me some light. Then I can leave. Vera said: wait here, and walked past me in that suit. I waited, and then the lamp died.')] },
      P5b: { option: 'Sorry, friend. I need to do this.', fights: true, lines: [pavel('She said that, too. And then it was dark.')] },
      P6a: { option: 'Help, give him light', helps: true, lines: [suit('There is a socket on his lamp. It fits our cable.')] },
    },
    shot: [pavel('No. Not in the dark again.')],
    done: { power: [pavel('Light!'), pavel('All clear. Now I can go. Tell her that I waited.')] },
    use: { power: 'Put power into his lamp' },
  },
  oksana: {
    hello: [oksana('You stand so still. Are you a tree, too?')],
    says: {
      O2a: { option: 'Not yet.', lines: [oksana('I was not one, either. I think. I forget how it began.')] },
      O2b: { option: 'No. I am only passing.', lines: [oksana('Everybody passes. Did I know you? I forget so much.')] },
      O2c: { option: '(touch a label)', lines: [] },
      O3a: { option: 'What did you wait for?', lines: [oksana('For supper. Somebody promised to be back. I forget who.')] },
      O3e: { option: 'How long have you waited?', lines: [oksana('I look at my watch every evening. It is always today.')] },
      O3d: { option: 'Nobody is coming back.', lines: [oksana('Then nobody remembers me.')] },
      O3b: { option: 'What do your roots feel?', lines: [oksana('A long pipe. Do not ride, walk. Two empty suits in there still protect you.')] },
      O3f: { option: 'Who passed before me?', lines: [oksana('One, in a suit like yours. I knew her. I knew her name.')] },
      O3g: { option: 'You are in my way.', lines: [oksana('You do not help me, either.')] },
      O3c: { option: '(tear it off)', lines: [oksana('That was a name. I have so few.')] },
      O4: { option: 'Who are you?', lines: [oksana('Betula. No, that is the tree. I had a name as well. I wrote it on a label, and the wind took it.')] },
      O5a: { option: 'What can I do?', lines: [oksana('Look for my name in the grass. Maybe the rest comes back with it. I only know one thing: Vera said she would be back by supper.')] },
      O5b: { option: 'I have to cut you down.', fights: true, lines: [oksana('Then I will never know who I was.')] },
      O6a: { option: 'Help, look for her name', helps: true, lines: [suit('One label is missing. It must be lying in the grass near her.')] },
    },
    shot: [oksana('Mind the small ones, please. They have only just come up.')],
    done: { find: [suit('This one is not a plant. It says: Oksana. Hang it back on her branch.')], hang: [oksana('Oksana. Yes. That is me. I had a garden, and six good friends.')] },
    use: { find: 'Pick up the label', hang: 'Hang it on her branch' },
  },
  marko: {
    hello: [marko('Expedition calling. Is anybody on this line? Over.')],
    says: {
      M2a: { option: 'I read you.', lines: [marko('Voice received. Say again. Who is this? Over.')] },
      M2b: { option: '(tap ten beats back)', lines: [marko('Signal received: ten of ten. Go ahead. Over.')] },
      // Nobody chooses this. It is what happens when a pause goes by, and he calls again.
      M2c: { option: '(let the pause go by)', lines: [marko('Expedition calling. Is anybody on this line? Over.')] },
      M3a: { option: 'I am Sapper.', lines: [marko('Sapper. New station. Logged. Thank you for listening. Over.')] },
      M3e: { option: 'Somebody who listens.', lines: [marko('Listeners: one. Calls: every night, at ten. Over.')] },
      M3d: { option: 'This is Vera.', lines: [marko('Negative. Voice does not match. I know how she breathes.')] },
      M3b: { option: 'What do you hear?', lines: [marko('Tunnel. Count: eleven, on both sides. Do not shoot. They will let you through. Over.')] },
      M3f: { option: 'Where is that rhythm from?', lines: [marko('Big antenna. It called. Nobody answered. Same as me. Over.')] },
      M3g: { option: 'Stop that tapping.', lines: [marko('Negative. Silence is not permitted. Clear the line.')] },
      M3c: { option: '(let it go by again)', lines: [marko('No answer. No answer. No answer. Clear the line.')] },
      M4: { option: 'Who are you?', lines: [marko('Marko. Radio operator. Team: seven. Heard by: nobody. Over.'), vera('Please, Sapper. Do not ask him about me.')] },
      M5a: { option: 'How can I hear you?', lines: [marko('Plug in your radio. Log: Vera, called every night. No answer. Final night: one breath, one click. Over.'), vera('…'), vera('That was the weather, Sapper. Radios click.')] },
      M5b: { option: 'I have to silence you.', fights: true, lines: [marko('Silence. She chose that, too. One click.')] },
      M6a: { option: 'Help, let Vera answer him', helps: true, lines: [suit('Plug our radio into his headphones. Then stay with him for ten beats.')] },
    },
    shot: [marko('Interference. I know what to do with interference.')],
    done: { plug: [vera('Marko? This is Vera. I hear you. I heard you every time.'), marko('Vera. Loud and clear.'), marko('I am heard. Station closed. Good night, everybody.')] },
    use: { plug: 'Plug in the radio' },
  },
  taras: {
    hello: [taras('Stop. Who goes there?')],
    says: {
      T2a: { option: 'A friend.', lines: [taras('Friends know how many are asleep behind me.')] },
      T2b: { option: 'I only want to pass.', lines: [taras('Past me, yes. Not through me. Slowly, so that I can see you.')] },
      T2c: { option: '(knock on the wall)', lines: [] },
      T3a: { option: 'Five. And one is missing.', lines: [taras('Right. Five, and one who is still on her way. Come closer.')] },
      T3e: { option: 'I do not know.', lines: [taras('Good. A thief would have guessed. You can stay.')] },
      T3d: { option: 'Nobody. They are all gone.', lines: [taras('They are only asleep. Please do not shout.')] },
      T3b: { option: 'What about the dome?', lines: [taras('No door anywhere. When the siren starts, count to eight. Be behind a wall by then.')] },
      T3f: { option: 'What are you guarding?', lines: [taras('My friends. I build them a door wherever we sleep.')] },
      T3g: { option: 'Let me in.', lines: [taras('Nobody gets in. I promised.')] },
      T3c: { option: '(pull out a brick)', lines: [taras('You are letting the cold in. Now they will wake up.')] },
      T4: { option: 'Who are you?', lines: [taras('Taras. I build the walls. There are six of us, and Vera makes seven.'), vera('Go on, Sapper. Please. Do not stay with him.')] },
      T5a: { option: 'Can I help you build?', lines: [taras('One brick is still out. I left a gap for Vera, so that she can call to us when she comes. She never came, and it is cold.'), vera('Oh, you good fool.')] },
      T5b: { option: 'I have to break this wall.', fights: true, lines: [taras('Then you are not one of us.')] },
      T6a: { option: 'Help, close the gap', helps: true, lines: [suit('One gap in his wall, and one loose brick on the ground. Put it in.')] },
    },
    shot: [taras('Nobody gets past me. I promised.')],
    done: { brick: [suit('The wall is closed. It is a very good wall.')] },
    use: { find: 'Pick up the brick', brick: 'Close the gap' },
  },
  nina: {
    hello: [nina('Hold still. The dark is perfect. Ready?')],
    says: {
      N2a: { option: '(smile)', lines: [nina('Good. What shall I write under the picture?')] },
      N2b: { option: 'What are you looking for?', lines: [nina('The one picture that is still missing. I need the dark for it.')] },
      N2c: { option: '(cover your eyes)', lines: [nina('You spoiled my picture.')] },
      N3a: { option: 'Sapper.', lines: [nina('Sapper, in the dark. Now I can keep you.')] },
      N3e: { option: 'No name, please. But who else is in the picture?', lines: [nina('Here only you. In the old ones, seven friends around a fire.')] },
      N3d: { option: 'Nothing. No pictures.', lines: [nina('Then you will be blurred.')] },
      N3b: { option: 'What are you afraid of?', lines: [nina('The light in the hall with the lid. It comes back. Be behind the lid before it does.')] },
      N3f: { option: 'Are you alone here?', lines: [nina('Behind the camera you are always alone.')] },
      N3g: { option: '(shine your lamp on her)', lines: [nina('No light. Not on me.')] },
      N3c: { option: '(cover the lens)', lines: [nina('You will not take my picture.')] },
      N4: { option: 'Who are you?', lines: [nina('Nina. I am in almost none of the pictures. Somebody has to take them.'), vera('Sapper, do not let her show you the last one.')] },
      N5a: { option: 'Can I take one of you?', lines: [nina('Of me? That is the one that is missing. But look at the last one: Vera. People smile like that when they have already decided to go.'), vera('…')] },
      N5b: { option: 'I am sorry. I have to stop you.', fights: true, lines: [nina('Vera was sorry, too. I have it in a picture.')] },
      N6a: { option: 'Help, take her picture', helps: true, lines: [suit('Take her camera. Step back until all of her is in the picture.')] },
    },
    shot: [nina('Hold still. You will be blurred.')],
    done: { camera: [nina('Wait. My hair.')] },
    use: { camera: 'Take the camera', picture: 'Take the picture' },
  },
  doctor: {
    hello: [doctor('Ah, a patient. Sit down. Does anything hurt?')],
    says: {
      D2a: { option: 'No.', lines: [doctor('It never does, down here. Do you see well in the dark?')] },
      D2b: { option: 'I have a question first.', lines: [doctor('Patients always do. Ask. I am recording.')] },
      D2c: { option: '(step back)', lines: [doctor('Do not be afraid of me.')] },
      D3a: { option: 'Yes.', lines: [doctor('And your heart is calm. I thought so. I know this case.')] },
      D3e: { option: 'What is happening to me?', lines: [doctor('The same as to all of us. It does not hurt. I am with you.')] },
      D3d: { option: 'I am not your patient.', lines: [doctor('Everybody is, down here. Hold still. I only want to help.')] },
      D3b: { option: 'What is down there?', lines: [doctor('A lonely child in a cellar. Give it back what it made, and keep nothing.')] },
      D3f: { option: 'What is on that tape?', lines: [doctor('Six patients. I am the last one. The seventh ran away.')] },
      D3g: { option: 'Switch that tape off.', lines: [doctor('My report is not finished. Please do not do that.')] },
      D3c: { option: '(reach for the recorder)', lines: [doctor('Not the tape. It is all that is left of us.')] },
      D4: { option: 'Who are you?', lines: [doctor('The doctor. I was to bring all seven home healthy. Write down: not achieved.'), suit('Vera cannot hear this. I will keep it for her.')] },
      D5a: { option: 'What should I tell Vera?', lines: [doctor('That I would have given her the suit. She only had to ask. And now, please, your heart. I want to hear life one last time.')] },
      D5b: { option: 'I have to go past you.', fights: true, lines: [doctor('She did not wait for my report, either.')] },
      D6a: { option: 'Help, let him listen to your heart', helps: true, lines: [doctor('Stand still. Breathe in. No? Well. That is all right, too.')] },
    },
    shot: [doctor('Sit down. It does not hurt. Let me look at you.')],
    done: { listen: [doctor('There. A heart. How good that sounds.'), doctor('You do not have to be afraid down there. That is my whole report. Switch it off, please.')] },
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
  picture: (_, view) => (view === 'near' ? 'Step back until all of her is in the picture' : view === 'far' || !view ? 'Go closer' : view === 'off' ? 'Look at her' : 'Take the picture'),
  listen: (left) => `Stand still beside him: ${left} s`,
  stop: () => 'Stop the recorder',
};
/** What is written on the buttons. `can` is what the talk has come to. */
export const options = (kind: Friend, can: string[]): Talk['says'][string][] => can.map((id) => TALKS[kind].says[id]);
/** What is said when something happens in a talk. `said` is a number of the script, and `told` means that they have already said why they fight. */
export function reply(kind: Friend, what: string, told = 0, said = ''): Line[] | undefined {
  const { hello, says, shot, first = [], done } = TALKS[kind];
  if (what === 'hello') return hello;
  if (what === 'roused' && !told) return shot;
  if (said) return [...says[said].lines, ...what === 'replies' ? first : []];
  return done[what === 'taken' ? 'find' : what as Step];
}
/** Everything that is said in a talk, for the list of recordings. */
export const talkLines = (kind: Friend): Line[] => {
  const { hello, says, shot, first = [], done } = TALKS[kind];
  return [...hello, ...Object.values(says).flatMap((s) => s.lines), ...shot, ...first, ...Object.values(done).flat()];
};
