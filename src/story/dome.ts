import type { DomeWork } from '../sim/domeWork';
import type { World } from '../sim/world';
import type { Line, Story } from '../story';
import { FRIENDS } from '../sim/friends';

const act = (w: World) => w.act as DomeWork;

const confesses = (w: World) => act(w).confessing > 4 && act(w).knocked < 0;
const CONFESSION: Line[] = [
  { who: 'VERA', text: 'Sapper. That is you. It was you the whole time.' },
  { who: 'VERA', text: 'I was the seventh. I took the only suit and I left six friends there. I told myself that I was going for help.' },
  { who: 'VERA', text: 'And when I came back from that night, I told nobody what I had done. Not them. Not you.' },
  { who: 'VERA', text: 'And when I had to go back, I sent you. My oldest friend, who never asks. I knew what it does. I knew it on the day you landed.' },
  { who: 'VERA', text: 'I called you my love. I knew you would go if I said it.' },
  { who: 'VERA', text: 'It was the easy way for me. You paid for it. I am not asking you to forgive me.' },
  { who: 'VERA', text: 'If you can hear me, do something. Anything.' },
];

/** Chapter eleven: the last of the good ending. */
export const DOME_STORY: Story = {
  opening: 'The hole is twenty metres wide. A human could work up there for less than two minutes. You have all the time in the world.',
  ending: 'The dome is closed. The wind smells of pines. In spring somebody counts the storks over Pripyat, and there are more than last year. You saved the world.',
  artefact: { prompt: '', toast: '' },
  doorLocked: '',
  objective: (w) => {
    const a = act(w);
    if (a.done >= 0) return 'Rest';
    if (a.homing >= 0) return a.answered ? 'Close the last plate' : a.confessing >= 0 ? 'Listen' : 'Let them in';
    if (a.stage < 1) return 'Climb to the roof of the dome';
    if (a.stage < 2) return a.crane < 0 ? 'Bring the crane to the upper walkway' : 'Go up to the upper walkway';
    return `Close the hole: ${a.plates} of 12 plates`;
  },
  beats: [
    { id: 'start', when: (w) => act(w).stage === 0, lines: [{ who: 'THE VOICE', clear: true, text: 'Up on the roof, a human is dead after 110 seconds. You are not on that list.' }] },
    { id: 'half', when: (w) => act(w).stage < 2 && w.y > 36, lines: [
      { who: 'VERA', text: 'All teams, get away from there. North wind. It will be in the villages tonight, and in the cities tomorrow.' },
      { who: 'VERA', text: 'Nobody can go up there. Two minutes, and you are dead. Nobody can close it.' },
    ] },
    { id: 'top', when: (w) => w.y > 77 && act(w).stage < 3, lines: [{ who: 'THE VOICE', clear: true, text: 'She is right. Nobody can.' }] },
    { id: 'p1', when: (w) => act(w).plates >= 1 && act(w).plates < 3, lines: [{ who: 'THE VOICE', clear: true, text: 'One of twelve. The crane takes its current from you.' }] },
    { id: 'p3', when: (w) => act(w).plates >= 3 && act(w).plates < 5, lines: [{ who: 'TEAM LEADER', text: 'One of them is up there on the roof. It is… what is it doing?' }] },
    { id: 'p5', when: (w) => act(w).plates >= 5 && act(w).plates < 8, lines: [{ who: 'TEAM LEADER', text: 'Vera, it is closing the hole.' }] },
    { id: 'p6', when: (w) => act(w).plates >= 6 && act(w).plates < 9, lines: [{ who: 'VERA', text: 'Stop shooting.' }, { who: 'VERA', text: 'Stop shooting! All of you!' }] },
    { id: 'p8', when: (w) => act(w).plates >= 8 && act(w).stage < 6, lines: [
      { who: 'VERA', text: 'Which suit does it wear? Tell me the number.' }, { who: 'TEAM MEMBER', text: 'Seven.' }, { who: 'VERA', text: '…' },
    ] },
    { id: 'home', when: (w) => act(w).homing > 6 && act(w).stage === 5, lines: [{ who: 'THE VOICE', clear: true, text: 'Likhos. Khorts. Navs. The one-eyed, the blind and the loud. They want to go home.' }] },
    { id: 'leshy', when: (w) => act(w).homing > 38 && act(w).stage === 5, lines: [
      { who: 'THE VOICE', clear: true, text: 'All the trees are back. I have counted them.' }, { who: 'THE VOICE', clear: true, text: 'The last plate has its bolts on the inside.' },
    ] },
    { id: 'vera', when: (w) => confesses(w) && w.helped.length < FRIENDS.length, lines: CONFESSION },
    { id: 'vera-six', when: (w) => confesses(w) && w.helped.length === FRIENDS.length, lines: [...CONFESSION.slice(0, 4), { who: 'VERA', text: 'Your suit has sent me its log. You talked to them, all six. I did not even dare to say their names.' }, ...CONFESSION.slice(4)] },
    { id: 'closed', when: (w) => act(w).done > 2.5, hush: true, lines: [
      { who: 'THE VOICE', clear: true, text: 'Twelve of twelve. Outside, the air is clean.' },
      { who: 'THE VOICE', clear: true, text: 'Are you staying?' },
      { who: 'THE VOICE', clear: true, text: 'Then I am not alone any more. Neither are you.' },
    ] },
  ],
};
