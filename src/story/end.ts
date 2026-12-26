import { MARKS, YEARS } from '../level/end';
import type { LastRun } from '../sim/lastRun';
import type { World } from '../sim/world';
import type { Story } from '../story';

const act = (w: World) => w.act as LastRun, past = (w: World, s: number) => act(w).open && !act(w).film && act(w).progress > s;

/** Chapter ten, if the stones were kept. There is only one goal. */
export const END_STORY: Story = {
  opening: 'You close your hand around the Minute. It is 01:23:58, and nobody has died yet. Then the clock moves. Not forward. In all directions.',
  ending: 'This was, is, and will be the end of all. Choices have consequences, and selfish ones can end the world. And you did it.',
  late: 'The light was faster than you.',
  artefact: { prompt: '', toast: '' },
  doorLocked: '',
  objective: () => 'Run',
  beats: [
    { id: 'start', when: (w) => !act(w).open && act(w).clock > 1.5, lines: [
      { who: 'THE VOICE', clear: true, text: 'You stay? You really stay?' },
      { who: 'THE VOICE', clear: true, text: 'Wait. That is not right. That hurts. What did you do?' },
      { who: 'VERA', text: 'Sapper! What did you do? This breaks time as we know it. All the clocks out here have stopped!' },
      { who: 'VERA', text: 'You did what I did. I told you how it starts!' },
      { who: 'VERA', text: 'Run for your life! At least for the minutes you have left!', aloud: 'RUN FOR YOUR LIFE! At least for the minutes you have left!' },
    ] },
    { id: 'split', when: (w) => act(w).open && act(w).stage === 0, hush: true, lines: [{ who: 'SUIT', clear: true, text: 'New opening. It is on no plan. Green lamps.' }] },
    { id: 'flee', when: (w) => past(w, 40) && act(w).progress < 200, lines: [{ who: 'SUIT', clear: true, text: 'They are not running from the building. They are running from you.' }] },
    { id: 'date', when: (w) => past(w, MARKS[3]) && act(w).progress < MARKS[6], lines: [{ who: 'SUIT', clear: true, text: 'Date: 1986. Date: 2026. Date: not available.' }] },
    { id: 'friend', when: (w) => past(w, MARKS[6]) && act(w).progress < MARKS[9], hush: true, lines: [{ who: 'THE VOICE', clear: true, text: 'I wanted one friend. I did not want this.' }] },
    { id: 'future', when: (w) => past(w, YEARS.future + 6), hush: true, lines: [{ who: 'SUIT', clear: true, text: 'No people. No radio. No year.' }] },
    { id: 'hall', when: (w) => past(w, MARKS[12] + 3), hush: true, lines: [{ who: 'VERA', text: 'Do not stop! The door, on the south side!' }] },
    { id: 'last', when: (w) => past(w, MARKS[15] - 6), hush: true, lines: [{ who: 'SUIT', clear: true, text: 'Recommended: do not turn round.' }] },
    { id: 'none', when: (w) => (act(w).film?.time ?? 0) > 6.6, cut: true, lines: [{ who: 'SUIT', clear: true, text: 'Distance to safety: there is none.' }] },
    { id: 'please', when: (w) => (act(w).film?.time ?? 0) > 11.4, cut: true, lines: [{ who: 'THE VOICE', clear: true, text: 'Stay with me. Please.', for: 4 }] },
  ],
};
