/** Chapter six: ten kilometres underground, and the antenna at the end of them. The words are those of the script. */
import { after, toured } from '../sim/devices';
import { ARMOUR, PICNIC } from '../level/pipe';
import type { World } from '../sim/world';
import type { Beat, Line, Story } from '../story';
import { meeting, remembering } from './friends';

const suit = (text: string): Line => ({ who: 'SUIT', clear: true, text });
const vera = (text: string): Line => ({ who: 'VERA', text });
const voice = (text: string): Line => ({ who: 'THE VOICE', clear: true, text });

/** Near one of the places beside the way, as it was found. */
const beside = (w: World, id: string, r: number) => id in w.marks && w.distance({ x: 14, z: id.startsWith('armour') ? ARMOUR : PICNIC }) < r;

/** The first leg: the heating main from the Red Forest. */
export const PIPE_STORY: Story = {
  opening: 'Almost ten kilometres of pipe. At the end of it stands a wall of steel, higher than any house in Pripyat. For years it knocked on every radio in the world, and nobody opened.',
  beats: [
    { id: 'start', when: () => true, lines: [suit('Hatch one of five. Distance to the end of the pipe: 9,700 metres.')] },
    { id: 'rides', when: (w) => 'rides' in w.marks, lines: [suit('Rail trolley. It takes the Omni-Charge without asking. Noise: considerable. Everything in this pipe knows that you are coming.')] },
    { id: 'armour', when: (w) => beside(w, 'armour', 9), lines: [suit('Two suits of power armour, older than this one. Both broken. One of them is still holding up the other.'), suit('A field coil is running between them. It has been protecting nobody.')] },
    { id: 'armourGone', when: (w) => beside(w, 'armourGone', 9), lines: [suit('Two broken suits of power armour. There was a field coil between them. The wheels have shaken it to pieces.')] },
    { id: 'picnic', when: (w) => beside(w, 'picnic', 9), lines: [suit('Somebody has sat here and eaten. The grass is pressed flat from above. There are no tracks that lead here, and none that lead away.'), suit('What they left behind is not rubbish. Or it is, but not to us.')] },
    { id: 'picnicGone', when: (w) => beside(w, 'picnicGone', 10), lines: [suit('Pressed grass, still getting up again. Somebody was here, heard the wheels, and packed.')] },
  ],
  sights: {
    hatch2: [suit('Something is standing above the trees. It is too straight to be a hill.')],
    hatch3: [voice('They built it to listen for the end of the world. It heard me instead.')],
    hatch4: [suit('You have walked for seven kilometres. You are not tired. That is not in the manual of this suit.')],
    hatch5: [suit('Tapping on all frequencies. Ten beats a second.'), voice('Do you hear it knock? I learned to knock from that.')],
  },
  objective: (w) => (w.z < 9690 ? `Follow the heating main south: ${Math.max(0, Math.ceil((9700 - w.z) / 10) * 10).toLocaleString('en')} m` : 'Climb out of the pipe'),
  ending: 'The last hatch is stiff. Behind it are birches, and a road that no map admits to.',
  artefact: { prompt: '', toast: '' },
  doorLocked: '',
};

const DUGA_BEATS: Beat[] = [
  { id: 'gate', when: (w) => toured(w) >= 1, lines: [suit('On the map this road ends at a holiday camp for children. That was a lie for spies.')] },
  { id: 'imps', when: (w) => w.monsters.some((m) => m.kind === 'anchutka' && m.state !== 'dead' && w.distance(m) < 24) && toured(w) < 4, lines: [suit('Anchutkas, in the classroom. They are sitting at the desks.')] },
  { id: 'street', when: (w) => toured(w) >= 5, lines: [suit('The hum of the stones and the tapping of the antenna have the same beat.')] },
  { id: 'under', when: (w) => toured(w) >= 7, lines: [suit('Height: 150 metres. Length: 500 metres. It has had no current for almost forty years. It is transmitting.')] },
  { id: 'lift', hush: true, when: (w) => toured(w) >= 8, lines: [suit('The lift takes the Omni-Charge. Recommended: do not look down.')] },
  { id: 'line1', hush: true, when: (w) => w.tuned >= 1, lines: [suit('One feed line down. The tapping has lost a beat.'), suit('Navs, from above. They were sleeping in the noise. You are taking it away.')] },
  { id: 'line2', hush: true, when: (w) => w.tuned >= 2, lines: [voice('What are you doing, up there? You will fall.')] },
  { id: 'top', when: (w) => !w.ride && w.y > w.level.ground.at(w.x, w.z) + 110, lines: [suit('From here: the city, the forest, the dome. You have walked all of that.')] },
  { id: 'line3', hush: true, when: (w) => w.tuned >= 3, lines: [suit('Three of three. The antenna still has a pulse. It comes from the hall below.')] },
  { id: 'hall', hush: true, when: (w) => w.terrain.houseAt(w.x, w.z)?.plan.name === 'Computer hall', lines: [suit('They took the computers away in 1989. Something is still counting in here.')] },
  { id: 'volot', cut: true, when: (w) => w.monsters.some((m) => m.kind === 'volot' && (m.state === 'chase' || m.state === 'attack') && w.distance(m) < 40), lines: [suit('Volot. It is wearing the cabinets. The back is open.')] },
  { id: 'plea', when: (w) => !w.hidden && !w.artefact.taken && w.distance(w.artefact) < 9, lines: [voice('If you pull that, you will be alone. I know what alone is. Please do not.')] },
  // For five seconds after the switch there is no sound at all, and nobody speaks.
  ...remembering('oksana', {
    id: 'after', when: (w) => after(w, 'artefact', 6.5), lines: [
      vera('…apper? Sapper! The line is terrible. It is wonderful. I can hear you breathe.'),
      vera('You found the antenna. You switched it off. Then it is over, it cannot talk to you any more.'),
      voice('Can I not?'),
      vera('Sapper? Why did you stop walking?'),
      suit('She did not hear that.'),
      suit('Radio: switched off for a test. Listening.'),
      voice('I was never in the radio.'),
      suit('Source found. It is inside the armour.'),
      vera('There is a cable tunnel, from the days when the plant fed that monster. It comes out by the reactors. Whatever you just heard, do not answer it.'),
    ],
  }, 1, [
    vera('Your suit has sent me its log. You found Oksana. She knew the name of every flower in that forest. I told her I would be back by supper.'),
    vera('Thank you for not leaving her there. I did.'),
  ], [
    vera('Your suit has sent me its log. You found Oksana, and you gave her back her name. I told her I would be back by supper.'),
    vera('She waited. Of course she waited. Thank you, Sapper.'),
  ]),
  ...meeting('marko', {
    found: [
      suit('Figure at the tunnel door. Headphones. He is tapping on the steel. Ten beats, then a pause.'),
      vera('That is Marko, our radio man. He could find any voice in the world. He never found me again.'),
      vera('He is still calling, Sapper. Nobody will ever answer him. Please make it stop.'),
    ],
    fight: [suit('He strikes on the eleventh beat. Count.')],
    end: [vera('I heard him, back then. He called me every night. I switched my radio off.')],
    freed: [suit('Eleventh beat: none.'), vera('I should have said that when it could still save him. Thank you for making me say it.')],
  }, true),
];

/** The second leg: the town, the antenna and the hall. */
export const DUGA_STORY: Story = {
  opening: 'A gate with a painted bear, who still smiles. Behind it stands a town that was not on the map.',
  beats: DUGA_BEATS,
  sights: { kindergarten: [suit('Twenty small beds. Twenty small gas masks, in the right sizes.')] },
  objective: (w) => (w.artefact.taken ? 'Take the cable tunnel to the power plant'
    : !w.hidden ? 'Pull the main switch in the computer hall'
      : w.tuned || 'current' in w.marks ? `Cut the three feed lines: ${w.tuned} of 3`
        : toured(w) < 1 ? 'Find the gate' : toured(w) < 7 ? 'Go through the town to the antenna' : 'Give current to the lift under the antenna'),
  ending: 'The tunnel begins behind the warm cabinet. It is nine kilometres long, as straight as a ruler, and it leads back to where you were going all the time. You count your heartbeats on the way. There are not many.',
  artefact: { prompt: 'Pull the main switch', toast: 'The tapping has stopped' },
  doorLocked: 'The tunnel door hangs on the main switch',
  door: 'Open the cable tunnel',
  beacon: { prompt: 'Cut the feed line', toast: (name, on, all) => `${name} cut: ${on} of ${all}` },
};
