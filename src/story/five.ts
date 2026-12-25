/** Chapter seven: the tunnel, the reactor where nothing happened, and the walk to the other one. The words are those of the script. */
import { after, toured } from '../sim/devices';
import { FIRE } from '../level/five';
import type { World } from '../sim/world';
import type { Beat, Line, Story } from '../story';
import { meeting } from './friends';

const suit = (text: string): Line => ({ who: 'SUIT', clear: true, text });
const vera = (text: string): Line => ({ who: 'VERA', text });
const voice = (text: string): Line => ({ who: 'THE VOICE', clear: true, text });

const quiet = (w: World) => w.monsters.filter((m) => m.mood === 'calm' && m.state !== 'dead');
const near = (w: World, x: number, z: number, r: number) => w.distance({ x, z }) < r;
/** On the floor of the building, and no longer in the tunnel. */
const arrived = (w: World) => w.z < 26;

const FIVE_BEATS: Beat[] = [
  { id: 'start', when: () => true, lines: [vera('I have you, with a lot of noise. Keep talking to me. Or breathe loudly.')] },
  { id: 'rides', when: (w) => 'rides' in w.marks, lines: [vera('What is that noise? Are you on a train?'), suit('Rail trolley. Speed: against the regulations.')] },
  { id: 'campfire', when: (w) => 'campfire' in w.marks && near(w, -4, FIRE, 7), lines: [suit('A fire, still warm. One guitar, in tune. Six tins, and seven spoons.')] },
  { id: 'campfireGone', when: (w) => 'campfireGone' in w.marks && near(w, 0, FIRE, 8), lines: [suit('Ashes. They poured water on them a minute ago. Nobody waits for a train here.')] },
  { id: 'guitar', cut: true, when: (w) => after(w, 'guitar', 7), lines: [suit('Heart rate: lower. I have no entry for this.'), vera('Was that you? Play that again when you are up here.')] },
  { id: 'halfway', when: (w) => quiet(w).length === 11 && w.z < 4722 && w.z > 4600, lines: [suit('Contacts on both sides. Eleven. None of them is moving. Weapon ready.')] },
  { id: 'passed', when: (w) => quiet(w).length === 11 && w.z < 4604, lines: [suit('Contacts behind you: eleven. None of them has moved.')] },
  { id: 'hum', when: (w) => w.z < 90, lines: [suit('The hum has stopped.')] },
  { id: 'hall', hush: true, when: arrived, lines: [
    suit('Turbine hall. Control room. Reactor shaft. The plan is Block Four. The contents are missing.'),
    vera('That is Five. Oh, you came out in Five. They were still building it.'),
    vera('You are safe there. Nothing ever happened in that building.'),
    suit('Geiger counter: active.'),
    vera('It cannot be. There has never been any fuel in there.'),
    suit('Wall: clean. Floor: clean. Air: clean. The counter goes on.'),
  ] },
  { id: 'door1', when: (w) => 'first' in w.marks, lines: [suit('No door. The plan shows one here. It was to be delivered in May 1986.')] },
  { id: 'door2', when: (w) => 'second' in w.marks, lines: [suit('No door. The bricks were laid from the inside.')] },
  { id: 'control', when: (w) => arrived(w) && w.x > 52 && w.z < -18, lines: [vera('Remember this room. You will see it again, and it will not be empty.')] },
  { id: 'button', when: (w) => near(w, 64, -31.4, 3), lines: [suit('Emergency stop. Not connected to anything.')] },
  { id: 'pressed', cut: true, when: (w) => 'stop' in w.marks, lines: [suit('Nothing happened. That is what it was for.'), vera('Leave it, Sapper. That is the only button here that never hurt anybody.')] },
  { id: 'counter', cut: true, when: (w) => 'counter' in w.marks, lines: [suit('Counter on the floor. Step back, please.')] },
  { id: 'slower', cut: true, when: (w) => 'slower' in w.marks, lines: [suit('Slower.')] },
  { id: 'silent', cut: true, when: (w) => 'silent' in w.marks, lines: [suit('Silent.')] },
  { id: 'back', cut: true, when: (w) => 'back' in w.marks, lines: [
    suit('Active.'),
    vera('What did it say? Sapper, what does it say?'),
    suit('It is not measuring the room.'),
    vera('Then hurry. Please. Put the stones back and come up, and we will wash it off. We will wash it all off.'),
  ] },
  { id: 'slab', when: (w) => arrived(w) && !w.artefact.taken && w.z < -62, lines: [suit('Roof slab, 49 tonnes. It fell in February 1985. Nobody was under it.')] },
  { id: 'current', hush: true, when: (w) => w.tuned > 0, lines: [suit('Crane has current. Last inspection: tomorrow.')] },
  { id: 'lifted', when: (w) => after(w, 'artefact', 3), lines: [suit('The shaft is open. There is a ladder up to daylight.')] },
  { id: 'stove', when: (w) => w.artefact.taken && w.x > 150, lines: [voice('Such a quiet house. Nobody ever lit the stove.'), voice('I could have been born here, and nobody would have died of it.')] },
];

/** The first leg: the tunnel and the building. */
export const FIVE_STORY: Story = {
  opening: 'Reactor Five. The same plans as Block Four, the same builders, the same grey concrete. It was meant to start in November 1986. It is the only reactor here that never hurt anybody.',
  beats: FIVE_BEATS,
  objective: (w) => (w.artefact.taken ? 'Climb through the reactor to the roof'
    : w.tuned ? 'Lift the fallen slab out of the shaft'
      : !arrived(w) && toured(w) < 10 ? `Follow the cable tunnel to the plant: ${Math.max(0, Math.ceil(w.z / 10) * 10).toLocaleString('en')} m`
        : toured(w) < 13 ? 'Find a way out of Reactor Five'
          : 'counter' in w.marks && !('back' in w.marks) ? ('silent' in w.marks ? 'Go back to the counter' : 'Step back from the counter') : 'Bring current to the crane'),
  ending: 'There is a hatch in the roof, and it is not locked. Nobody ever had a reason to lock it.',
  artefact: { prompt: 'Lift the slab', toast: 'The crane takes the slab' },
  doorLocked: 'The slab lies in front of the ladder',
  door: 'Move the slab',
  beacon: { prompt: 'Put the Omni-Charge to the crane', toast: () => 'The crane has current' },
  out: 'Climb out onto the roof',
};

/** The second leg, in daylight. */
export const WALK_STORY: Story = {
  opening: 'From the roof the whole plant can be seen: four reactors in one long line, and at the far end the dome.',
  beats: [
    { id: 'start', when: () => true, lines: [vera('There it is. The dome. From here it looks almost clean.')] },
    { id: 'tower', when: (w) => toured(w) >= 1, lines: [suit('Painting on the tower. A man in a mask, with a camera. He was here before you.')] },
    { id: 'fish', when: (w) => toured(w) >= 5, lines: [suit('Large fish in the water. They are coming to the bank as you pass.')] },
    { id: 'hum', when: (w) => toured(w) >= 7, lines: [voice('There you are. You were so quiet. I thought I had lost you.')] },
    ...meeting('taras', {
      found: [
        suit('There is a wall here that is not on the plan. The wall is breathing.'),
        vera('Taras. Wherever we slept, he built us a door. In the end the others shut themselves in, and he stood guard outside.'),
        vera('He is still on guard, and there is nobody left to guard. Let him rest, Sapper.'),
      ],
      fight: [suit('He is building a wall around you. Get out before he comes through it.')],
      end: [vera('He carried my bag the whole way in. I never asked him to. Go on, Sapper. I need a moment.')],
      freed: [
        { who: 'TARAS', clear: true, text: 'Then everybody is home. Then I can sit down.' },
        vera('He thinks that I came back. Let him think it. Go on, Sapper. I need a moment.'),
      ],
    }),
  ],
  objective: (w) => (toured(w) < 1 && w.y > w.level.ground.at(w.x, w.z) + 3 ? 'Take the hoist down from the roof' : 'Walk to Block Four'),
  ending: 'Behind you stands the reactor where nothing happened. In front of you stands the other one. Between them it is a walk of five minutes, and the counter does not stop once.',
  artefact: { prompt: '', toast: '' },
  doorLocked: '',
};
