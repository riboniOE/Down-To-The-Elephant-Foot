import type { Defence } from '../sim/defence';
import type { Friend } from '../sim/friends';
import type { World } from '../sim/world';
import type { Story } from '../story';

const act = (w: World) => w.act as Defence;

/** Those whom Sapper has helped say something on the way up. The others only stand there. */
const LIGHTS: [kind: Friend, who: string, text: string][] = [
  ['pavel', 'PAVEL', 'All clear. Go on.'],
  ['oksana', 'OKSANA', 'There are young birches up there. Real ones.'],
  ['marko', 'MARKO', 'I read you, Sapper. Loud and clear.'],
  ['taras', 'TARAS', 'Good walls down here. We will hold them.'],
  ['nina', 'NINA', 'Come closer, Sapper. I want all of us in one picture.'],
  ['doctor', 'THE DOCTOR', 'I did not want to be the one who tells you.'],
];
/** When Sapper sees the six. */
const met = (w: World) => act(w).stage === 1 && act(w).mirrored > 6 && w.monsters.some((m) => m.kind === 'likho' && w.distance(m) < 8);

/** Chapter ten, if the stones went back. The people who come are of today, and they mean well. */
export const DEFENCE_STORY: Story = {
  opening: 'You put the stones where they came from: the Omni-Charge, the Deadringer and the Minute. The clock on the wall moves. 01:24. Above you, one after another, the people of the night shift put down what they are holding, and go home.',
  ending: 'You have won. The Foot is quiet, and the people are gone. But the wind is blowing in, and something else is blowing out. High above you, where the sky should not be, there is sky.',
  late: 'The last charge went off. That night came back, a hundred times larger.',
  artefact: { prompt: '', toast: '' },
  doorLocked: '',
  objective: (w) => {
    const a = act(w);
    if (a.stage < 2) return 'Climb up from the Foot';
    if (a.stage === 2) return a.answered >= 0 ? 'Defend the Foot' : a.called > 0 ? 'Answer Vera' : 'Look for the way up';
    if (a.stage >= 6) return 'Follow the light on the stairs';
    if (a.torn === 3) return 'Drive the invaders out of the plant';
    return a.set ? `Tear off the charges: ${a.torn} of 3` : a.stage === 3 ? 'Defend the Foot' : 'Go back down. Defend the Foot';
  },
  beats: [
    { id: 'start', when: (w) => act(w).stage === 0, lines: [
      { who: 'NIGHT SHIFT', clear: true, text: '01:24. Shift over.' },
      { who: 'NIGHT SHIFT', clear: true, text: 'Good night. Thank you. Good night.' },
      { who: 'NIGHT SHIFT', clear: true, text: 'And the one who wore your suit before you: tell her that her shift is over, too.' },
      { who: 'THE VOICE', clear: true, text: 'It is today. And I am not humming. For the first time, I am not humming.' },
      { who: 'THE VOICE', clear: true, text: 'You do not need the lamp any more. You see well without it.' },
    ] },
    { id: 'walk', when: (w) => act(w).stage < 2 && act(w).clock > 5 && w.speed > 1, lines: [{ who: 'THE VOICE', clear: true, text: 'You are walking. Listen. There are no steps.' }] },
    { id: 'mirror', when: (w) => act(w).stage === 1, lines: [
      { who: 'THE VOICE', clear: true, text: 'Look. A Likho, one metre away.' },
      { who: 'THE VOICE', clear: true, text: 'No. That is your reflection.' },
      { who: 'THE VOICE', clear: true, text: 'You never asked, so I did not say. The seal of your armour broke when you landed at the crossroads.' },
      { who: 'THE VOICE', clear: true, text: 'The dose was deadly from the first day. Your heart has not beaten since Reactor Five.' },
      { who: 'THE VOICE', clear: true, text: 'Now you know why I could talk to you. I cannot talk to people.' },
      { who: 'THE VOICE', clear: true, text: 'I did not do it to be cruel. I called, and you came, and coming takes time.' },
    ] },
    { id: 'five', when: met, lines: [{ who: 'THE VOICE', clear: true, text: 'And six people made of light. The expedition. They are not angry.' }] },
    ...LIGHTS.map(([kind, who, text]) => ({ id: `light-${kind}`, waits: true, when: (w: World) => w.helped.includes(kind) && met(w), lines: [{ who, by: kind, clear: true, text }] })),
    { id: 'vera', when: (w) => act(w).called >= 0 && act(w).stage === 2, lines: [
      { who: 'VERA', text: 'Sapper! The hum has stopped. You did it. We are on the roof, we are coming in through the hole.' },
      { who: 'VERA', text: 'I brought people this time, and enough explosives to bury that thing for ever. Say something!' },
    ] },
    { id: 'static', when: (w) => act(w).answered > 1.2 && act(w).stage < 4, hush: true, lines: [
      { who: 'VERA', text: 'There is only static. Something is very near Sapper.' },
      { who: 'VERA', text: 'Listen, everybody. Static means that one of them is close. If you see it, shoot.' },
      { who: 'THE VOICE', clear: true, text: 'If they burn me, everything that sleeps in me wakes up at once. It would be that night again, and a hundred times larger.' },
      { who: 'THE VOICE', clear: true, text: 'That is the truth. I was there the first time.' },
    ] },
    { id: 'wave1', when: (w) => act(w).stage === 3 && act(w).set, lines: [
      { who: 'TEAM LEADER', text: 'Movement. Two o’clock. God, how many are there?' },
      { who: 'THE VOICE', clear: true, text: 'Take their lamps and their radios. A man without either runs away. Stand still, and they overlook you.' },
    ] },
    { id: 'dimmed', waits: true, when: (w) => [...act(w).men.values()].some((m) => m.dims && !m.lamp && !m.rope), lines: [{ who: 'THE VOICE', clear: true, text: 'A lamp has gone out, and nobody has touched it. That was a friend.' }] },
    { id: 'one', when: (w) => act(w).torn === 1, hush: true, lines: [{ who: 'THE VOICE', clear: true, text: 'One of three. It was set to ten minutes.' }] },
    { id: 'two', when: (w) => act(w).torn === 2, hush: true, lines: [{ who: 'THE VOICE', clear: true, text: 'Two of three.' }] },
    { id: 'wave3', when: (w) => act(w).stage === 5 && act(w).set, hush: true, lines: [{ who: 'TEAM LEADER', text: 'Last charge is on the thing. One minute. Everybody out!' }] },
    { id: 'rocket', when: (w) => act(w).opened > 1.5, hush: true, lines: [
      { who: 'TEAM LEADER', text: 'We have torn it open! It is coming out, it is all coming out!' },
      { who: 'THE VOICE', clear: true, text: 'The hole in the dome was two metres wide. Now it is twenty.' },
      { who: 'VERA', text: 'What have I done. What have I done again.' },
    ] },
  ],
};
