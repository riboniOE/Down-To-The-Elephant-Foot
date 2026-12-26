import { inDome } from './level/blockFour';
import type { Friend } from './sim/friends';
import { walk } from './level/roadIn';
import { WAKE, left } from './sim/escape';
import { RULES, type World } from './sim/world';
import { meeting, remembering } from './story/friends';

export interface Line {
  who: string;
  /** One of Vera's six friends says it. Their name only stands above it once it has been told. */
  by?: Friend;
  text: string;
  /** Arrives without any static, however strong the interference. */
  clear?: boolean;
  /** What is said aloud, if that is not quite what is written. Capitals tell the actor to shout, and stay off the screen. */
  aloud?: string;
  /** Read out by the hero himself, so no radio clicks before it. */
  read?: boolean;
  /** Seconds it stays, if that is not left to its length. */
  for?: number;
  /** What Sapper can answer. He says it aloud, all but `SILENCE`. */
  asks?: string[];
}
/** The answer of somebody who would rather say nothing. */
export const SILENCE = 'Silence';
/** Sapper himself, inside his helmet. */
export const sapper = (text: string): Line => ({ who: 'SAPPER', clear: true, read: true, text });

export interface Beat { id: string; /** What to press for it, with keys and with thumbs. */ hint?: [keys: string, thumbs: string]; when: (w: World) => boolean; lines: Line[]; /** Drops lines that are still waiting. */ hush?: boolean; /** Breaks off whoever is speaking, because the moment does not wait. */ cut?: boolean; /** Comes only after everything that is still to be said. */ waits?: boolean; /** Comes only while nobody speaks and nothing waits to be said. If its moment is over by then, it does not come at all. A number is for how many seconds it has to be quiet before. */ calm?: true | number; /** Comes with a burst of static so loud that the picture shakes. */ burst?: boolean; /** Has to be heard to its end: nothing else that belongs to the story begins before that, and whoever dies in the middle hears it again. */ tells?: boolean; /** Lines that make no sense any more once this has happened. */ drops?: string[] }

/** Everything a chapter says. */
export interface Story {
  /** Shown before the chapter begins. */
  opening: string;
  beats: Beat[];
  objective: (w: World) => string;
  ending: string;
  /** In place of it, if the player had a choice at the end. */
  endings?: { give: string; keep: string };
  /** What the clock says while the night is here, if hiding is not all there is to do. */
  night?: { safe: string };
  /** Texts of the use button for the two ways to end. */
  choice?: { give: string; keep: string };
  artefact: { prompt: string; toast: string };
  doorLocked: string;
  /** What the use button says at the door, if it is not a door. */
  door?: string;
  /** What it says at the way out, if that is not a ladder to climb. */
  out?: string;
  /** Things that have to be switched on or opened first, if they are not listening posts. */
  beacon?: { prompt: string; toast: (name: string, on: number, all: number) => string };
  /** What is said at the places of the level that have something to them. */
  sights?: Record<string, Line[]>;
  /** What the menu says after a death that was not an ordinary one. */
  late?: string;
  /** Spoken while the hero is on the ladder at the beginning. */
  ladder?: Line[];
}

/**
 * Vera explains the job above the town, before the flight. She tells what she would tell a friend, and leaves out what
 * she should have told: nothing here may give away the expedition or whose suit it is.
 */
export const BRIEFING_LINES: (Line & { at: number; for: number })[] = [
  { at: 1.2, for: 9.4, who: 'VERA', text: 'Sapper, it is Vera. I’m glad you accepted the mission. You did not even ask what it pays. You never do.' },
  { at: 11, for: 6.1, who: 'VERA', text: 'Six times I have sent you somewhere bad. Six times I have brought you home.' },
  { at: 17.7, for: 8.8, who: 'VERA', text: 'That is Pripyat. Almost fifty thousand people left it in one afternoon, the day after reactor four exploded. That was forty years ago.' },
  { at: 27.2, for: 8.9, who: 'VERA', text: 'Things grow in there now... Things that should not exist. Animals that used to be something else, and even the ground is turning into something.' },
  { at: 36.8, for: 6.7, who: 'VERA', text: 'Something under the reactor hums. People call it the Elephant’s Foot. Go down there, and silence it.' },
  { at: 44.1, for: 10.1, who: 'VERA', text: 'I would go myself, but one of us has to guide you. The suit is old but will keep you alive. Please be careful, things are not what they look like there.' },
  { at: 54.7, for: 6.9, who: 'VERA', text: 'In and out, like always. Then dinner is on me. You know I would not ask anybody else, my love.' },
];

/** Spoken during the opening flight: when, and for how many seconds. */
export const INTRO_LINES: (Line & { at: number; for: number })[] = [
  { at: 0.2, for: 8.9, who: 'PILOT', text: 'Approaching Pripyat square. That light behind us is coming out of the dome. Do not look at it, it’s not natural. I never do. Never.' },
  { at: 9.3, for: 4.9, who: 'PILOT', text: 'The square. There is room beside the hotel. I will put you down like a tourist.' },
  // He sees them while he sets down, and shouts once the wheels stand.
  { at: 14.2, for: 4.7, who: 'PILOT', text: 'What is that? Those aren’t supposed to be out here, I’m losing all instruments!' },
  { at: 19, for: 2.8, who: 'PILOT', text: 'What the hell! They’re all coming at us!', aloud: 'WHAT THE HELL! They’re all coming at us!' },
  { at: 21.9, for: 5.9, who: 'PILOT', text: 'No, no, no! It hit our tail! Hold on to something! Hold on! We need to move now!', aloud: 'No, no, no! It hit our tail! Hold on to something! HOLD ON! We need to move now!' },
  { at: 27.8, for: 8.7, who: 'PILOT', text: 'I can’t go up, and I can’t stay here! There, the crossroads, by the town sign! It’s the best I can do for you!' },
  { at: 36.6, for: 6.9, who: 'PILOT', text: 'This is as low as I go! Now it is on you! The suit will take the fall! Go! Go! Go!' },
];

/** The first car lies this many metres behind before the suit calls the player back. */
const PASSED = 55;
/** The blue boxes with power cells, nearest to the start first. */
const boxes = (w: World) => {
  const [x, z] = w.level.source.start.at;
  return w.stashes.filter((s) => s.kind === 'toolbox' && s.only === 'power').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
};
/** The second of them, while the first is still closed. Whoever has opened that one knows what is in them. */
const nextBox = (w: World) => {
  const [first, second] = boxes(w);
  return first && !first.loot && !second.loot ? second : undefined;
};
/** The car with the Gvozd, for as long as nobody has taken it. */
const rifleCar = (w: World) => w.stashes.find((s) => s.only === 'gvozd' && s.loot?.length !== 0);

/** Radio lines, each played once when its moment comes. Order is priority. */
/** Whoever has just switched on post `i`, and all before it, hears where the next one is. In another order Vera does not send anybody back. */
const onward = (w: World, i: number): boolean => w.beacons.length > i + 1 && w.beacons.findIndex((b) => !b.on) === i + 1 && w.distance(w.beacons[i]) < 20;

/** What the suit says when it meets these for the first time. */
const LESHY: Beat = {
  id: 'leshy',
  when: (w) => w.monsters.some((m) => m.kind === 'leshy' && m.state !== 'idle' && m.state !== 'dead' && w.distance(m) < 26),
  lines: [
    { who: 'SUIT', text: 'Tree count has changed. One of them is a Leshy. It holds still while you watch it.' },
    { who: 'SUIT', text: 'Keep it in view and shoot. If you hear wood creak behind you, turn round.' },
  ],
};
const HAG: Beat = {
  id: 'hag',
  when: (w) => w.monsters.some((m) => m.kind === 'hag' && m.state !== 'idle' && m.state !== 'dead' && w.distance(m) < 30),
  lines: [{ who: 'SUIT', text: 'Nochnitsa, the night hag. By day she is a heap of ash. Shoot the ash before she gets up.' }],
};

const CITY_BEATS: Beat[] = [
  {
    id: 'start',
    when: () => true,
    lines: [
      { who: 'SUIT', clear: true, text: 'The fall took almost all of my power. Please wait for a moment. While you stand still, I charge.' },
      { who: 'VERA', asks: ['All good, no harm done.', 'Just a little fall, ready to go.', 'It’s time to stretch my legs.', SILENCE], text: 'Sapper? Are you there? Say something. The road has a new hole in it and your suit is still sending signals, so I will call that a happy landing.' },
    ],
  },
  // Whatever Sapper has answered, and also if he has not, Vera goes on with this.
  {
    id: 'square',
    calm: true,
    when: (w) => !w.awake && w.z > walk(100)[1],
    lines: [
      { who: 'VERA', text: 'He was meant to set you down on the square. Never mind. Better than nothing, you will walk in by the front door, like everybody did.' },
    ],
  },
  // The first weapon of this country waits in the first car. The suit names it before anything else on the road, because the player soon walks past it.
  {
    id: 'car',
    calm: true,
    // Only once the sign is behind the player, who can read the card there in peace. And it is "on the right" only for whoever still walks towards it.
    when: (w) => !w.awake && !!rifleCar(w) && w.z < w.level.source.stele!.at[1] && w.z > rifleCar(w)!.z,
    lines: [{ who: 'SUIT', clear: true, text: 'You brought your own pistol, cowboy. But you have only a few bullets. I’m registering something in the car on the right. That should help.' }],
  },
  // The road into the town teaches what power is for. Whoever runs gets to all of this within seconds, so one thing waits for the other.
  {
    id: 'charged',
    calm: true,
    when: (w) => !w.flat && !w.awake,
    hint: ['Hold Shift to run', 'Push the left thumb far up to run'],
    lines: [{ who: 'SUIT', clear: true, text: 'Now you can run. Running costs power, and walking does not. When it runs low, stop again.' }],
  },
  {
    id: 'past-car',
    calm: true,
    when: (w) => !w.awake && !!rifleCar(w) && w.z < rifleCar(w)!.z - PASSED,
    lines: [{ who: 'SUIT', clear: true, text: 'The car is behind you, and so is what lies in its trunk. Two magazines will not take you far. I would go back.' }],
  },
  {
    id: 'cell',
    calm: true,
    when: (w) => !w.awake && !!nextBox(w) && w.distance(nextBox(w)!) < 45,
    lines: [{ who: 'SUIT', clear: true, text: 'The blue boxes hold what was left behind, maybe power cells, maybe other things. Open one and take it, you will need it.' }],
  },
  // The job itself. Between the second blue box and the bridge there is time for all of it, even for whoever runs.
  {
    id: 'plan',
    calm: 3,
    when: (w) => w.awake || w.z < (boxes(w)[1]?.z ?? -Infinity) - 5,
    lines: [
      { who: 'VERA', text: 'Forty years since the reactor opened up, and the Zone still hums one note. It comes from under Block Four. From the Foot. We left seven...' },
      { who: 'VERA', text: 'Nobody can reach it from the surface. You need to go down. There is a storm drain right under the big wheel, and its lid hangs on a dead motor. So first we need power.' },
      { who: 'VERA', text: 'An Omni-Charge would do. It is one of the lost artifacts that escaped from the blast. This one sleeps beside that same wheel, folded out of sight. The expedition left seven listening posts around town. Switch them all on and it will open.' },
      { who: 'VERA', text: 'We need two other artifacts, but we will talk about that when the time comes. Focus on this one, my love.' },
    ],
  },
  // On the bridge over the railway that night shows through, and then Vera explains what an anomaly is.
  {
    id: 'slip',
    hush: true,
    cut: true,
    when: (w) => !!w.slip && w.slip.clock > 1,
    lines: [
      { who: 'SUIT', clear: true, text: 'My clock has jumped. 26 April 1986, half past one at night. The light is the power plant.' },
      { who: 'CHILD ON THE BRIDGE', clear: true, text: 'Mama, look! It is snowing!' },
      { who: 'WOMAN ON THE BRIDGE', clear: true, text: 'In April? Come here, to the railing. Look at the colours.' },
      { who: 'SUIT', clear: true, text: 'It is not snow. It is ash. It falls through my hand.' },
    ],
  },
  {
    id: 'slipped',
    hush: true,
    cut: true,
    when: (w) => 'slipped' in w.marks,
    lines: [
      { who: 'VERA', text: 'There you are! I lost you on the bridge, and then your suit sent me a date. 26 April 1986. You saw them, didn’t you?' },
      { who: 'VERA', text: 'That was an anomaly. A place where one rule of the world has broken. Weight, heat, current. On that bridge it was time.' },
      { who: 'VERA', text: 'There is no list of them. Anything can happen in there. But an anomaly stays where it is, and it shows itself, if you look.' },
      { who: 'VERA', text: 'So when the air looks wrong, stop. Throw a bolt, see what it does, and then go around, or through while it rests.' },
    ],
  },
  {
    id: 'sludge',
    when: (w) => w.dose > 1.5 && !w.artefact.taken,
    lines: [
      { who: 'VERA', text: 'That clicking is your Geiger counter. Do not stop in the green. Cross it and keep walking.' },
    ],
  },
  {
    id: 'monster',
    when: (w) => w.monsters.some((m) => m.kind === 'likho' && m.state === 'chase' && w.distance(m) < 34),
    lines: [{ who: 'VERA', text: 'Static on your line means a Likho is near. One eye. Aim for it.' }],
  },
  {
    id: 'khort',
    when: (w) => w.monsters.some((m) => m.kind === 'khort' && m.state === 'chase' && w.distance(m) < 34),
    lines: [
      { who: 'VERA', text: 'Green eyes, low to the ground. Khorts. Long ago, their kind were the pets this town left behind.' },
      { who: 'VERA', text: 'They hunt in packs and circle you. When one crouches it is about to leap. Shoot it then, or step aside.' },
    ],
  },
  LESHY, HAG,
  {
    id: 'post-hospital',
    hush: true,
    when: (w) => w.beacons[0]?.on,
    lines: [
      { who: 'VERA', text: 'That is one. I hear the hospital breathe. The first firemen were carried in here. Whatever is in the cellar, let it lie.' },
    ],
  },
  {
    id: 'after-hospital',
    waits: true,
    when: (w) => onward(w, 0),
    lines: [
      { who: 'VERA', text: 'Next post: the cinema, west along the river road. If you like coloured glass, the café by the harbour is on your way.' },
    ],
  },
  {
    id: 'post-cinema',
    hush: true,
    when: (w) => w.beacons[1]?.on,
    lines: [
      { who: 'VERA', text: 'Two. The Prometheus. They named it after the one who stole fire. The town was sixteen years old and liked a joke.' },
    ],
  },
  {
    id: 'after-cinema',
    waits: true,
    when: (w) => onward(w, 1),
    lines: [
      { who: 'VERA', text: 'The hotel is next. The post is on the roof. Seven floors, and the lift has been resting since 1986.' },
    ],
  },
  {
    id: 'post-hotel',
    hush: true,
    when: (w) => w.beacons[2]?.on,
    lines: [
      { who: 'VERA', text: 'Three. From that roof they steered the helicopters. Do not look at the horizon for long.' },
    ],
  },
  {
    id: 'after-hotel',
    waits: true,
    when: (w) => onward(w, 2),
    lines: [
      { who: 'VERA', text: 'Now the Palace of Culture, right beside you. The post stands on the theatre stage. Something else was left there too.' },
    ],
  },
  {
    id: 'post-palace',
    hush: true,
    when: (w) => w.beacons[3]?.on,
    lines: [
      { who: 'VERA', text: 'Four. People danced here on Friday evenings. My detector says something still does.' },
    ],
  },
  {
    id: 'after-palace',
    waits: true,
    when: (w) => onward(w, 3),
    lines: [
      { who: 'VERA', text: 'West now, to the Azure pool. Go in through the changing rooms and up the stairs.' },
    ],
  },
  {
    id: 'post-pool',
    hush: true,
    when: (w) => w.beacons[4]?.on,
    lines: [
      { who: 'VERA', text: 'Five. The water was kept warm for the clean-up crews until 1998. Nobody told it to stop.' },
    ],
  },
  {
    id: 'after-pool',
    waits: true,
    when: (w) => onward(w, 4),
    lines: [
      { who: 'VERA', text: 'School number three is next door. The post is upstairs, in the last classroom.' },
    ],
  },
  {
    id: 'post-school',
    hush: true,
    when: (w) => w.beacons[5]?.on,
    lines: [
      { who: 'VERA', text: 'Six. You saw the masks in the canteen. They were never worn. Somebody only wanted the silver in the filters.' },
    ],
  },
  {
    id: 'after-school',
    waits: true,
    when: (w) => onward(w, 5),
    lines: [
      { who: 'VERA', text: 'The last post is at the stadium, up on the stand. North, past the dormitories.' },
    ],
  },
  {
    id: 'post-last',
    hush: true,
    when: (w) => w.beacons.length > 0 && !w.hidden,
    lines: [
      { who: 'VERA', text: 'Seven. Listen. They are all in tune.' },
      { who: 'VERA', text: 'There it is. A power source at the wheel, as if it had always been there. Go and take it. Throw a bolt first.' },
    ],
  },
  {
    id: 'inside',
    when: (w) => !!w.level.houses?.length && !w.sealed && !!w.terrain.houseAt(w.x, w.z),
    lines: [{ who: 'VERA', text: 'Watch your step on the stairs. If you lose the way, small lights will show it, and every way out is marked in green.' }],
  },
  {
    id: 'cellar',
    when: (w) => w.doseAt(w.x, w.z) > 4 && !!w.level.radiation.find((r) => r.y !== undefined && Math.abs(r.y - w.y) < 2),
    lines: [{ who: 'VERA', text: 'Sapper, those are their clothes. Boots, helmets, jackets. Leave them where they lie, and come up. Please.' }],
  },
  {
    id: 'volot',
    when: (w) => w.monsters.some((m) => m.kind === 'volot' && m.state !== 'idle' && m.state !== 'dead' && w.distance(m) < 50),
    lines: [{ who: 'VERA', text: 'That is a Volot. Do not stand in front of it. Let it run into something hard, then shoot it in the back.' }],
  },
  {
    id: 'anomaly',
    when: (w) => w.anomalies.some((a) => a.kind === 'crush' && w.distance(a) < 13),
    lines: [
      { who: 'VERA', text: 'Stop. See the grit turning in the air? That will fold you in half, armour and all.' },
      { who: 'VERA', text: 'Throw a bolt into it. Once it has fired it sleeps for five seconds. Then run.' },
    ],
  },
  {
    id: 'ring',
    when: (w) => !w.artefact.taken && !w.hidden && w.distance(w.artefact) < 14,
    lines: [{ who: 'VERA', text: 'There, inside the ring. An Omni-Charge. It gives current and never runs down. We need it for the lid under the wheel.' }],
  },
  {
    id: 'taken',
    hush: true,
    when: (w) => w.artefact.taken,
    lines: [
      { who: 'VERA', text: 'It is feeding your suit. It is also poisoning you, slowly. Nothing here is a gift.' },
      { who: 'VERA', text: 'And they heard it. The drain is right there, under the wheel. Put the stone to the motor. Move.' },
    ],
  },
  {
    id: 'door',
    when: (w) => w.door.opening,
    lines: [
      { who: 'VERA', text: 'The motor turns! It is forty years of rust, so it takes its time. Stay alive until that lid is open.' },
    ],
  },
  {
    id: 'open',
    hush: true,
    when: (w) => w.sealed,
    lines: [
      { who: 'SUIT', text: 'Depth of the shaft: zero metres. Scratched into the concrete: June 1986.' },
      { who: 'VERA', text: 'No. On our plan it is open. They filled it up that summer, and nobody wrote it down.' },
      { who: 'SUIT', text: 'Dose from the stone: rising. Time you can carry it in the open: not long.' },
      { who: 'VERA', text: 'Then we stop here. Listen. The way out is at the Jupiter factory, at the western edge of town. The pilot can set down in the yard behind it.' },
      { who: 'VERA', text: 'Keep the stone. We try again another day. Go west, past the pool and the school. I will bring you home.' },
    ],
  },
  // The siren. The clock starts when the box gets its current, and every line has its second.
  at(0.4, { who: 'VERA', for: 3, text: 'No. No! The current is running through the whole town.' }),
  at(3.7, { who: 'VERA', for: 2.7, text: 'That siren was dead for forty years. What did we wake?' }),
  at(6.6, { who: 'LOUDSPEAKER', clear: true, for: 3, text: '«Внимание! Опасный уровень радиации!»' }),
  at(9.7, { who: 'LOUDSPEAKER', clear: true, for: 2.5, text: 'Attention! Dangerous level of radiation!' }),
  at(12.3, { who: 'VERA', clear: true, for: 3.2, text: 'The factory has steel doors. It is right in front of you. Run!' }),
  at(WAKE + 2, { who: 'SUIT', for: 3.6, text: 'Thirty seconds to a deadly radiation dose.' }),
  at(WAKE + 6, { who: 'LOUDSPEAKER', clear: true, for: 2.6, text: '«Немедленно в укрытие!»' }),
  at(WAKE + 9, { who: 'LOUDSPEAKER', clear: true, for: 2.8, text: 'To the shelter, at once!' }),
  at(WAKE + 13, { who: 'VERA', clear: true, for: 4, text: 'Do not shoot. Nothing out here is hunting you now. They are running too.' }),
  at(WAKE + 20, { who: 'SUIT', for: 1.8, text: 'Ten seconds.' }),
  at(WAKE + 22, { who: 'VERA', clear: true, for: 3.2, text: 'Do not look back. I did. Just run!' }),
  at(WAKE + 27, { who: 'VERA', clear: true, for: 3, text: 'The gate, Sapper! The gate!' }),
  {
    id: 'home',
    hush: true,
    cut: true,
    when: (w) => !!w.escape && w.escape.home > 1.4,
    lines: [
      { who: 'SUIT', for: 6, text: 'Door sealed. Radiation received: deadly. Heartbeat: normal. These do not agree.' },
      { who: 'VERA', clear: true, for: 3.9, text: 'You are in. Good. Good. Give me a moment, my love.' },
      { who: 'VERA', clear: true, for: 3.8, text: 'I told you to put the stone there. That was me, Sapper. Not you.' },
      { who: 'VERA', clear: true, for: 7.8, text: 'You cannot go back into town. But the way out is still in there, under the laboratory. It goes down first. Do not ask me how I know.' },
    ],
  },
];

/** One line of the run, `clock` seconds after the box got its current. Behind the gate nobody says it any more. */
function at(clock: number, line: Line): Beat {
  return { id: `run-${clock}`, cut: true, hush: true, when: (w) => !!w.escape && w.escape.home < 0 && w.escape.clock >= clock, lines: [line] };
}

/** What there is to say about the town, for whoever takes the time to look. */
const CITY_SIGHTS: Record<string, Line[]> = {
  sign: [{ who: 'VERA', text: 'Founded in 1970. Everybody who comes here takes a picture of that sign. Go on, look at it.' }],
  bridge: [{ who: 'VERA', text: 'They say people stood on this bridge that night to watch the fire. Nobody ever proved it. I always walk a little faster here.' }],
  checkpoint: [{ who: 'VERA', text: 'You need a paper with a stamp to pass. The man with the stamp has gone home.' }],
  avenue: [{ who: 'VERA', text: 'They planted thirty-three thousand roses in this town. The average age was twenty-six. Think of that while you count the prams.' }],
  silence: [{ who: 'VERA', text: 'Birds: many. People: none. The last bus left forty years ago.' }],
  houses: [{ who: 'VERA', text: 'Your compass shows every post by its number. The first is on the top floor of the hospital. Any order will do.' }],
  hospital: [{ who: 'VERA', text: 'Medical unit 126. Four hundred and ten beds. That night they needed other things than beds.' }],
  cafe: [{ who: 'VERA', text: 'Sit down for a minute, if a chair will hold you. It was the best view in town, and it still is.' }],
  music: [{ who: 'VERA', text: 'Do not touch the piano. Fine. Touch it once.' }],
  square: [{ who: 'VERA', text: 'You could stand here at noon and hear four kinds of music. Now you can hear the leaves.' }],
  supermarket: [{ who: 'VERA', text: 'People came from the villages to shop here. It had things that Kyiv did not have.' }],
  slogan: [{ who: 'VERA', text: 'They could read that from every kitchen.' }],
  horn: [{ who: 'VERA', text: 'On 27 April it spoke once. Take your papers, some clothes, and food for a few days. The buses left at two.' }],
  cars: [{ who: 'VERA', text: 'The park was going to open on the first of May. It was five days short.' }],
  wheel: [{ who: 'VERA', text: 'Stay off the moss. It drinks up everything the wind brings, and it has been drinking for forty years.' }],
  school: [{ who: 'VERA', text: 'You did well today. I want you to know that, whatever happens.' }],
  seven: [{ who: 'SUIT', text: 'Seven Likhos. None of them is looking at you. All of them are looking behind you.' }],
  gate: [{ who: 'VERA', text: 'There it is. Behind that gate is the way out.' }],
  box: [{ who: 'VERA', text: 'The gate hangs on that box. It has no current. Put the stone to it. Only the gate, nothing else. It should only be the gate.' }],
};

/** Which way to turn to see it. */
function towards(w: World): string {
  const [x, z] = w.level.source.reactor, to = Math.atan2(-(x - w.x), -(z - w.z)) - w.yaw, off = Math.atan2(Math.sin(to), Math.cos(to));
  return Math.abs(off) < 0.5 ? '' : Math.abs(off) > 2.6 ? ', behind you' : off < 0 ? ', to your right' : ', to your left';
}

function cityObjective(w: World): string {
  if (w.escape) {
    const count = left(w.escape);
    return w.escape.home >= 0 ? 'Wait for Vera' : count === null ? 'Get to the factory gate' : 'Run to the factory gate';
  }
  if (w.sealed) return w.usable === 'box' ? 'Give the gate current' : 'Reach the way out, at the Jupiter factory';
  if (w.slip) return `Look at the power plant${towards(w)}`;
  if (!w.awake) return w.flat ? `Stand still to charge the suit: ${Math.floor(w.suit.power)} of ${RULES.ready}` : rifleCar(w) ? 'Search the first car on the road' : 'Follow the road into town';
  if (w.hidden) { const next = w.beacons.findIndex((b) => !b.on); return `Listening posts on: ${w.tuned} of ${w.beacons.length}, in any order. Next: ${next + 1}, ${w.level.beacons[next].name}`; }
  if (!w.artefact.taken) return 'Take the Omni-Charge, by the big wheel in the park';
  if (!w.door.opening) return 'Open the drain under the Ferris wheel with the Omni-Charge';
  return `Hold out until the lid is open: ${Math.floor(w.door.open * 100)}%`;
}

const CITY_ENDING = 'Behind the steel, the siren goes on telling an empty town to save itself. In front of you, somewhere in the dark, '
  + 'a tape machine switches itself on.';

export const CITY_STORY: Story = {
  opening: 'Pripyat, forty years after the explosion. Vera is your oldest friend. She has sent you on six jobs, and you came home from all of them. This is the seventh.',
  beats: CITY_BEATS,
  objective: cityObjective,
  ending: CITY_ENDING,
  artefact: { prompt: 'Take the Omni-Charge', toast: 'Omni-Charge: power even while you move, and radiation too' },
  doorLocked: 'No current. The motor of the lid needs a power source',
  door: 'Give current to the lid',
  sights: CITY_SIGHTS,
  late: 'The cloud is warm, and very quiet.',
};

/** The sewers. Vera is lost after the first minute, and something else begins to listen. */
const SEWER_BEATS: Beat[] = [
  {
    id: 'start',
    when: () => true,
    lines: [
      { who: 'VERA', text: 'Sapper? I hardly hear you. This is the storm drain. It runs south-east, under the edge of town, to the railway. Stay with the…' },
      { who: 'SUIT', text: 'Radio: no carrier. Omni-Charge sealed in lead. Height: minus six metres.' },
    ],
  },
  {
    id: 'quiet',
    when: (w) => w.x > 16,
    lines: [{ who: 'SUIT', text: 'The cloud has not followed. Nothing has followed. It is quiet.' }],
  },
  {
    id: 'camp',
    when: (w) => w.visited.includes(0) || w.tuned > 0,
    lines: [
      { who: 'SUIT', text: 'Camp of the expedition. No bodies. Their log stands beside the bedroll.' },
      { who: 'SUIT', text: 'Seven places to sleep. Six have been used until the end. One is rolled up and tied, very neatly.' },
    ],
  },
  {
    id: 'tank',
    when: (w) => w.visited.includes(1) && !w.artefact.taken,
    lines: [
      { who: 'SUIT', text: 'Settling tank ahead. Vodyanoy in the water. It is blind, and hunts by ear. Do not sprint and do not shoot.' },
      { who: 'SUIT', text: 'It goes to the loudest thing. Throw a bolt far away, let it pass, and walk.' },
    ],
  },
  {
    id: 'deep',
    when: (w) => w.depth > 0.8,
    lines: [{ who: 'SUIT', text: 'Water up to the waist. Moving slowly. The joints will hold.' }],
  },
  {
    id: 'touch',
    when: (w) => w.depth > 0 && w.monsters.some((m) => m.kind === 'vodyanoy' && (m.state === 'idle' || m.state === 'chase') && w.distance(m) < 4.5),
    lines: [{ who: 'SUIT', text: 'It touched your leg and went on. It does that with walls. And with its own kind.' }],
  },
  {
    id: 'valve',
    when: (w) => w.tuned === 1,
    lines: [{ who: 'SUIT', text: 'One valve open. Pressure in the main is rising. The sluice needs both.' }],
  },
  {
    id: 'valves',
    hush: true,
    when: (w) => w.tuned === 2 && !w.artefact.taken,
    lines: [{ who: 'SUIT', text: 'Both valves open. Full pressure at the great sluice. It is in the pump hall, east of the tank.' }],
  },
  {
    id: 'opened',
    hush: true,
    when: (w) => w.artefact.taken,
    lines: [
      { who: 'SUIT', text: 'Sluice open. The water is running off, and that was loud. Movement behind you.' },
      { who: 'SUIT', text: 'The way south is free: through the gate, and down.' },
    ],
  },
  {
    id: 'hum',
    when: (w) => w.reached >= 91,
    lines: [
      { who: 'SUIT', text: 'There is a voice in the pipes. Direction: none. Source: none.' },
      { who: 'THE VOICE', clear: true, text: 'Down, down. How nicely you walk.' },
    ],
  },
  {
    id: 'others',
    when: (w) => w.reached >= 92 && w.x > 330,
    lines: [{ who: 'THE VOICE', clear: true, text: 'The others stamped. You are already so quiet.' }],
  },
  {
    id: 'steps',
    when: (w) => w.reached >= 92 && w.x > 1086,
    lines: [
      { who: 'SUIT', text: 'Distance since the factory: 1,400 metres. The name on the wall is that of the railway station. These agree. Steps counted: twice as many as you took.' },
      { who: 'SUIT', text: 'Somebody is walking in step with you. Advice: do not turn round to look.' },
    ],
  },
  {
    id: 'cave',
    when: (w) => w.reached >= 95,
    lines: [{ who: 'SUIT', text: 'The collector has fallen in. There is no way to the plant down here. Daylight, and stairs on the far side.' }],
  },
  {
    id: 'out',
    hush: true,
    when: (w) => w.reached >= 96,
    lines: [{ who: 'SUIT', text: 'Fresh air ahead. Iron dust and old oil. A ladder, and a hatch above it. The railway.' }],
  },
];

export const SEWER_STORY: Story = {
  opening: 'Under the factory begins the storm drain that once kept the town dry. It leads south below the streets, to the railway. Forty years of rain stand in it, and something has moved in.',
  beats: SEWER_BEATS,
  objective: (w) => {
    if (!w.artefact.taken) return !w.tuned && !w.visited.length ? 'Follow the factory drain to the camp' : w.hidden ? `Open the valves: ${w.tuned} of ${w.beacons.length}. Next: ${w.level.beacons[w.beacons.findIndex((b) => !b.on)].name}` : 'Turn the great sluice, on the platform in the pump hall';
    return ['Go through the gate and down the steps', 'Follow the tunnel south, then the main collector east', 'Follow the main collector east', 'Follow the main collector east', 'Follow the main collector east', 'Get past the cave-in, to the stairs', 'Climb out to the railway'][Math.max(0, Math.min(6, w.reached - w.last))];
  },
  ending: 'You set your shoulder against the iron and count the rungs back. There are fewer than there should be. Above you a station bell is ringing, for a train that left in 1986.',
  artefact: { prompt: 'Turn the sluice', toast: 'The sluice is open: the water runs off' },
  beacon: { prompt: 'Open the valve', toast: (name, on, all) => `${name.split(',')[0]} open: ${on} of ${all}` },
  doorLocked: 'The gate holds the water back. Turn the great sluice first',
  ladder: [{ who: 'VERA', text: 'I still have you. Mind the last rung. There is not one.' }],
};

/** The Red Forest. Vera cannot reach the player here, so a voice without any static is not hers. */
const ROAD_BEATS: Beat[] = [
  {
    id: 'start',
    when: () => true,
    lines: [
      { who: 'SUIT', text: 'Surface. Yaniv station is behind you. Radio: no carrier.' },
      { who: 'SUIT', text: 'Omni-Charge sealed in lead. It still charges you. The dose is lower now, but not gone.' },
    ],
  },
  {
    id: 'cloud',
    when: (w) => w.reached === 1,
    lines: [{ who: 'SUIT', text: 'The cloud is standing over the city. It has not crossed the railway. It has stopped there, as if somebody had drawn a line.' }],
  },
  {
    id: 'below',
    when: (w) => w.reached === 2,
    lines: [{ who: 'SUIT', text: 'You have been here before. Your footprints are up there on the road. Beside them there is a second pair.' }],
  },
  {
    id: 'bridge',
    when: (w) => w.reached === 3 && w.terrain.floorAt(w.x, w.z) > 7 && w.z > -110 && !w.artefact.taken,
    lines: [
      { who: 'VERA', clear: true, text: 'Sapper. There you are. The line is so clear now. I can see you on the bridge.' },
      { who: 'VERA', clear: true, text: 'The railway, the red trees, the reactor behind them. Do not stop. Throw your bolts and come across.' },
      { who: 'SUIT', text: 'She said “throw your bolts”. Vera has always said “throw a bolt”.' },
    ],
  },
  {
    id: 'forest',
    when: (w) => w.reached >= 4 && !w.artefact.taken,
    lines: [
      { who: 'VERA', clear: true, text: 'Leave the road. Among the trees there is a second stone, the Deadringer. The valve house only opens for two.' },
      { who: 'SUIT', text: 'Warning: that signal has no source. Radio: no carrier.' },
    ],
  },
  LESHY,
  {
    id: 'waiting',
    when: (w) => w.still > 10 && w.monsters.some((m) => m.kind === 'leshy' && m.state !== 'idle' && m.state !== 'dead' && w.distance(m) < 40),
    lines: [{ who: 'SUIT', text: 'The Leshy is standing still as well. It is waiting for you to do something first.' }],
  },
  {
    id: 'vera',
    burst: true,
    hush: true,
    when: (w) => w.reached >= 4 && !w.artefact.taken && w.distance(w.artefact) < 95,
    lines: [
      { who: 'VERA', text: 'Sapper, can you hear this? I have not spoken since you went under the factory. Whoever is talking to you, it is not me.' },
      { who: 'VERA', text: 'It did this to us as well. It uses the voice you want to…' },
      { who: 'VERA', clear: true, text: 'Do not listen to her. She left them, you know.' },
    ],
  },
  {
    id: 'ring',
    when: (w) => !w.artefact.taken && w.distance(w.artefact) < 14,
    lines: [{ who: 'THE VOICE', clear: true, text: 'She is so loud. Take the stone out of the ring, and you will hear who else is here.' }],
  },
  {
    id: 'taken',
    hush: true,
    when: (w) => w.artefact.taken,
    lines: [
      { who: 'SUIT', text: 'The Deadringer makes every creature louder. Now I can hear where they are, and I mark them in red on your compass. But up close, they will hurt you more.' },
      { who: 'THE VOICE', clear: true, text: 'Better. Now the valve house, inside the wire. I am at the other end of the pipe.' },
    ],
  },
  {
    id: 'door',
    when: (w) => w.door.opening,
    lines: [{ who: 'THE VOICE', clear: true, text: 'Two notes. That is all a lock is. Come down, Sapper. I have been humming for forty years.' }],
  },
  {
    id: 'fork',
    when: (w) => w.door.open > 0.6,
    lines: [
      { who: 'SUIT', text: 'East, to the power plant: fallen in. South: open.' },
      { who: 'THE VOICE', clear: true, text: 'Oh. That is the long way. Never mind. I have time.' },
    ],
  },
  // Vera cannot hear any of this. She learns of it in the next chapter.
  ...meeting('oksana', {
    found: [
      { who: 'SUIT', text: 'Red dot, twenty metres. I see only a birch. The birch is wearing a wristwatch.' },
      { who: 'THE VOICE', clear: true, text: 'That one waited for Vera longer than the others. Look, she has grown roots.' },
      { who: 'SUIT', text: 'There are labels on her branches. Names of plants, in neat writing. The last label says: me.' },
    ],
    fight: [{ who: 'SUIT', text: 'Roots under you. Do not stand still.' }],
    end: [{ who: 'SUIT', text: 'The watch has stopped. I will tell Vera, when she can hear us.' }],
    freed: [
      { who: 'SUIT', text: 'It is only a birch now. The watch is still running.' },
      { who: 'THE VOICE', clear: true, text: 'Where did she go? She was with me. Why did you do that?' },
    ],
  }),
];

export const ROAD_STORY: Story = {
  opening: 'You come out of the ground at the station of Pripyat. The rails lead east, to the bridge that you have already crossed once. South of it stand the trees that were buried. Some of them did not stay down.',
  beats: ROAD_BEATS,
  objective: (w) => {
    if (!w.artefact.taken) return w.reached < 2 ? 'Follow the rails to the bridge' : w.reached < 3 ? 'Climb the bank to the avenue' : 'Find the Deadringer among the dead trees of the Red Forest';
    return w.door.opening ? 'Go down into the heating main' : 'Take both stones to the valve house, inside the wire';
  },
  ending: 'The pipe is just wide enough for the armour. It does not run to Block Four. It runs south, away from everything, for almost ten kilometres. '
    + 'You cannot hear your own steps. You can hear the voice.',
  artefact: { prompt: 'Take the Deadringer', toast: 'Deadringer: creatures show on your compass, but they hit harder up close' },
  doorLocked: 'Two sockets. You carry one stone',
};

/** Block Four. The voices of the night shift belong to the night of the accident, and nobody can answer them. */
const PLANT_BEATS: Beat[] = [
  {
    id: 'siren',
    when: (w) => w.night?.phase === 'siren',
    hush: true,
    lines: [
      { who: 'VERA', text: 'A siren? Get something solid between you and the reactor. A wall, a wagon, anything. Now!' },
      { who: 'SUIT', text: 'Clock reads 01:23:40. No siren here has had power for forty years.' },
    ],
  },
  {
    id: 'night',
    when: (w) => w.dark && w.night!.count > 0,
    lines: [{ who: 'SUIT', text: 'Date: 26 April 1986. The reactor is open. Where its light falls on you, it burns. Stay in the shadow.' }],
  },
  {
    id: 'dome',
    when: (w) => w.x < 612 || w.reached > 0,
    lines: [{ who: 'VERA', text: 'They pushed that over the ruin in 2016. It was built somewhere else and moved here on rails. The largest thing people have ever moved.' }],
  },
  {
    id: 'hole',
    when: (w) => w.reached >= 1 && (w.z < -140 || w.flashes > 0),
    lines: [
      { who: 'SUIT', text: 'Opening in the dome, north side, 80 metres up. Not on the plan.' },
      { who: 'VERA', text: 'So that is where it gets out. All of it. The Likhos, the anomalies, the cloud. Through one little hole.' },
    ],
  },
  {
    id: 'closed',
    when: (w) => w.reached >= 1 && (inDome(w.x, w.z, 12) || w.flashes > 0),
    lines: [
      { who: 'SUIT', text: 'Wall of the dome: closed. Gate: closed. Doors: welded. Ways in: none.' },
      { who: 'THE VOICE', clear: true, text: 'You came. The way down begins in the turbine hall, on my other side. Walk round me, Sapper.' },
    ],
  },
  {
    id: 'flash',
    cut: true,
    when: (w) => w.flashes === 1,
    lines: [{ who: 'SUIT', text: 'Clock error. For one second it was 1986.' }],
  },
  {
    id: 'flash-two',
    cut: true,
    when: (w) => w.flashes === 2,
    lines: [
      { who: 'SUIT', text: 'Three seconds. The wall of the dome was not there.' },
      { who: 'VERA', text: 'Then that is the way in. You have to go through while it has not been built yet.' },
    ],
  },
  {
    id: 'knows',
    when: (w) => w.known > 6,
    lines: [{ who: 'SUIT', text: 'No attack. Reason: unknown.' }],
  },
  {
    id: 'day',
    when: (w) => !!w.night && w.night.count > 0 && w.night.phase === 'day',
    lines: [
      { who: 'VERA', text: 'It repeats. The same minute for forty years, and now you are in it. Move by day. Hide when you hear the siren.' },
    ],
  },
  HAG,
  {
    id: 'engines',
    when: (w) => w.reached >= 3 && !w.artefact.taken,
    lines: [
      { who: 'NIGHT SHIFT', clear: true, text: 'This is the plant. The roof of the turbine hall is on fire. Block Three as well. Send everyone.' },
      { who: 'VERA', text: 'That call is forty years old. They came, all of them. Those are their engines. Leave them be.' },
    ],
  },
  {
    id: 'south',
    when: (w) => w.reached >= 4 && !w.artefact.taken,
    lines: [
      { who: 'VERA', text: 'The door by the transformers was welded shut that summer. It is only open on the night itself.' },
      { who: 'THE VOICE', clear: true, text: 'Then make the night stay. By the pump house lies a stone that holds one minute still.' },
    ],
  },
  {
    id: 'ring',
    when: (w) => !w.artefact.taken && w.distance(w.artefact) < 14,
    lines: [{ who: 'VERA', text: 'That is the Minute. Take it, and the night does not end again. Look for your next shadow before you touch it.' }],
  },
  {
    id: 'taken',
    hush: true,
    when: (w) => w.artefact.taken,
    lines: [
      { who: 'SUIT', text: 'Clock stopped at 01:23:58. The night is holding. The hags are up, and they will not lie down again.' },
      { who: 'SUIT', text: 'Mark on the stone: the print of a glove. It fits yours.' },
      { who: 'THE VOICE', clear: true, text: 'Now the door remembers that it was open. Come in.' },
    ],
  },
  {
    id: 'door',
    when: (w) => w.door.opening,
    lines: [{ who: 'VERA', text: 'I can hear them on your radio, Sapper. The whole night shift. They are still trying to save it.' }, { who: 'VERA', text: 'I stood at that door once. In my time it was only a wall. I was so glad that it was a wall.' }],
  },
  ...meeting('nina', {
    found: [
      { who: 'SUIT', text: 'One of the hags has a camera around her neck. The flash still works.' },
      { who: 'VERA', text: 'I have seen that camera before.' },
      { who: 'VERA', text: 'She was twenty-two. She took pictures of everything.' },
      { who: 'VERA', text: 'Whatever you do, Sapper, do it quickly. She never liked to wait.' },
    ],
    fight: [{ who: 'SUIT', text: 'With every flash she is closer. Move when it flashes.' }],
    end: [
      { who: 'SUIT', text: 'One picture is left in the camera. Seven people around a fire. All of them are smiling.' },
      { who: 'VERA', text: 'Leave it with her. Please.' },
    ],
    freed: [
      { who: 'SUIT', text: 'Picture taken. It does not show a night hag. It shows a young woman, and she is laughing.' },
      { who: 'VERA', text: 'Keep that picture, Sapper. Please. Do not let it get wet.' },
    ],
  }),
];

export const PLANT_STORY: Story = {
  opening: 'The power plant today. A steel dome stands over Block Four, and everything under it is supposed to stay there. Somewhere in its shadow a clock is about to strike the same minute again.',
  beats: PLANT_BEATS,
  objective: (w) => {
    if (w.artefact.taken) return w.door.opening ? 'Go down the stairs' : 'Reach the door of the turbine hall. Stay in the shadow';
    if (w.reached >= 4) return 'Find the Minute, by the pump house at the channel';
    if (w.reached >= 2) return 'Go south along the wall of the shelter';
    if (!w.reached) return 'Walk along the north side of the plant to the dome';
    return w.flashes >= 2 ? 'Wait for the night, and go through the wall that is not there yet' : 'Find a way into Block Four';
  },
  ending: 'The door closes behind you, and it is a door from 1986. Lamps burn on the stairs. Below, voices read numbers to each other, '
    + 'quick and calm. Under the voices something hums, and now it is close.',
  artefact: { prompt: 'Take the Minute', toast: 'The Minute: the night stays' },
  doorLocked: 'Welded shut in 1986. It was only open on the night itself',
};

/** On which of the four floors inside Block Four the player is. */
const under = (w: World) => w.reached >= 6;

/** What only makes sense as long as the button has not been pressed. */
const BEFORE = {
  where: 'Control Room 4. The red button under its cover is AZ-5, the emergency stop.',
  shout: 'Shut it down. Press it. Press it now.',
  vera: 'Press it, Sapper. Then I will tell you.',
};

const INSIDE_BEATS: Beat[] = [
  {
    id: 'start',
    when: () => true,
    lines: [
      { who: 'NIGHT SHIFT', clear: true, text: 'Turbine eight, ready for the test. Pumps on the rundown. Everybody at their places?' },
      { who: 'SUIT', text: '26 April 1986, 01:23:39. The Minute holds. Height above the hall floor: zero.' },
      { who: 'THE VOICE', clear: true, text: 'First up, then down. Take the stairs to the long corridor, Sapper. They are waiting to be let go.' },
    ],
  },
  {
    id: 'corridor',
    when: (w) => w.reached >= 2 && !w.artefact.taken,
    lines: [
      { who: 'VERA', text: 'I hear you, barely. That is the golden corridor. It runs past every reactor of the plant. The control room is at the west end.' },
      { who: 'VERA', text: 'The people of light you see are the night shift. They cannot hurt you. Do not shoot at them. They stayed.' },
    ],
  },
  {
    id: 'collapse',
    when: (w) => w.reached >= 2 && !w.artefact.taken && w.z < 65 && w.x < 35,
    lines: [{ who: 'SUIT', text: 'Ceiling down ahead. Way round: the computer room, on the right.' }],
  },
  {
    id: 'control',
    tells: true,
    when: (w) => !w.artefact.taken && w.x < 3 && w.z < 58.5 && w.z > 43,
    lines: [
      { who: 'VERA', text: BEFORE.where },
      { who: 'NIGHT SHIFT', clear: true, text: BEFORE.shout },
    ],
  },
  // Vera's secret. The way on is said first, because the rest is told while the player walks.
  {
    id: 'button',
    waits: true,
    tells: true,
    when: (w) => !w.artefact.taken && w.x < 3 && w.distance(w.artefact) < 5,
    lines: [
      { who: 'NIGHT SHIFT', clear: true, text: 'Suit seven. You came back. You pressed it the last time, too.' },
      { who: 'VERA', text: '…' },
      { who: 'VERA', text: BEFORE.vera },
    ],
  },
  {
    id: 'pressed',
    hush: true,
    waits: true,
    tells: true,
    drops: Object.values(BEFORE),
    when: (w) => w.artefact.taken,
    lines: [
      { who: 'SUIT', text: 'The Minute has a crack. Night and day will change places. The west door is open, on your left.' },
      { who: 'SUIT', text: 'This desk keeps a record. AZ-5 was pressed at 01:23:40, by a glove with a number on it. The number is seven.' },
      { who: 'VERA', text: 'It was me.' },
      { who: 'VERA', text: 'My friends were dying, and I had found the Minute. I thought: if this night never happens, nobody has to die. So I took the suit and walked in. That door was never a wall. I lied to you.' },
      { who: 'VERA', text: 'They were so calm. I was the only one who was afraid. I pressed the button before anybody could stop me. It was meant to save them. It set the reactor off.' },
      { who: 'VERA', text: 'I ran. I dropped the stone by the pump house, and I came home one minute before I had left.' },
      { who: 'SUIT', text: 'She went back because it exploded. It exploded because she went back. I can find no beginning.' },
      { who: 'VERA', text: 'The people in that room did nothing wrong. Not one of them. Remember that when you look at them.' },
      { who: 'SUIT', text: 'This is the same explosion, not a second one. You did not cause it. You let it end.' },
    ],
  },
  {
    id: 'ladder',
    when: (w) => w.artefact.taken && w.reached < 5 && w.x < -25,
    lines: [{ who: 'THE VOICE', clear: true, text: 'Climb. You have to look into it once, before you go under it. Everyone does.' }],
  },
  {
    id: 'hall',
    when: (w) => w.reached === 5 && !w.ride,
    lines: [
      { who: 'VERA', text: 'The hall of the reactor. That wall in the shaft is its lid, a thousand tons, standing on its edge.' },
      { who: 'SUIT', text: 'Height: plus thirty-five. When the night comes, the shaft burns. Stand behind the lid or a slab. The railing is broken on the north side.' },
    ],
  },
  {
    id: 'light',
    when: (w) => w.reached >= 5 && w.spared,
    lines: [{ who: 'SUIT', text: 'You are standing in the light. It should have killed you eleven seconds ago.' }],
  },
  {
    id: 'edge',
    when: (w) => w.reached === 5 && !w.ride && w.z < -8.5 && w.x < -70,
    lines: [{ who: 'THE VOICE', clear: true, text: 'Now down the rabbit hole. Let go, Sapper. The suit will take the fall.' }],
  },
  {
    id: 'under',
    hush: true,
    when: under,
    lines: [
      { who: 'SUIT', text: 'Height: plus nine. Room 305/2, under the reactor. No signal from outside.' },
      { who: 'SUIT', text: 'What you see on the floor was sand, steel and fuel. It ran like honey. Follow it: it went where you are going.' },
    ],
  },
  {
    id: 'hole',
    when: (w) => w.reached === 6 && w.x > 36 && w.z > 14,
    lines: [{ who: 'THE VOICE', clear: true, text: 'It dripped through the floor here. So must we. We were hot once, and we went down, and down.' }, { who: 'SUIT', text: 'It said “we”.' }],
  },
  {
    id: 'water',
    when: (w) => w.reached >= 7 && !w.ride,
    lines: [
      { who: 'SUIT', text: 'Height: plus six. Vodyanoy in the water. It is blind and hunts by ear. Do not sprint and do not shoot.' },
      { who: 'SUIT', text: 'It goes to the loudest thing. Throw a bolt far away, let it pass, and walk.' },
    ],
  },
  ...meeting('doctor', {
    found: [
      { who: 'SUIT', text: 'White coat. One heartbeat a minute. He is holding a tape recorder, and it is running.' },
      { who: 'THE DOCTOR', by: 'doctor', clear: true, text: 'Day. Day. Suit seven. You are late, Vera. No. You are not her.' },
    ],
    fight: [{ who: 'SUIT', text: 'His voice is slowing you down. Shoot the recorder.' }],
    end: [{ who: 'THE DOCTOR', by: 'doctor', clear: true, text: 'Good. That is good. Tell her we are not angry.' }],
    freed: [{ who: 'SUIT', text: 'Recorder stopped. The tape is full. He has turned into light.' }],
  }),
  ...remembering('doctor', {
    id: 'foot',
    hush: true,
    when: (w) => w.reached >= 8,
    lines: [
      { who: 'THE VOICE', clear: true, text: 'Here I am. That night they wished for three things. Current that does not run down. An alarm that falls silent. One more minute.' },
      { who: 'THE VOICE', clear: true, text: 'I made them all. An Omni-Charge, a Deadringer, a Minute. She took one, and dropped it. You brought me all three.' },
      { who: 'SUIT', text: 'Weak signal, through the cable of the camera. With static.' },
      { who: 'VERA', text: 'Sapper, it is the Minute that holds them there. Give the stones back, and that night can end.' },
      { who: 'VERA', text: 'Then stay where you are. I am coming to get you. I am not doing it twice.' },
      { who: 'THE VOICE', clear: true, text: 'Or keep them, and stay. Then nobody has died yet. It is always one minute before.' },
      { who: 'THE VOICE', clear: true, text: 'She had one stone and one try. You have three. You could go back, and hold her hand still.' },
      { who: 'VERA', text: 'No! One more minute, and I will put it right. That is what I told myself. That is how it started.' },
      { who: 'THE VOICE', clear: true, text: 'Forty years I have talked to a wall. You are the first who came all the way. We could be two.' },
      { who: 'THE VOICE', clear: true, text: 'She will not take you home. She has not told you why.' },
    ],
  }, 3, [
    { who: 'SUIT', text: 'Vera, I have a message from a man in a white coat. He said: tell her we are not angry.' },
    { who: 'VERA', text: '…' },
    { who: 'VERA', text: 'He was always the last one to go to sleep. He wanted to be sure that we were all right. Let him sleep now.' },
  ], [
    { who: 'SUIT', text: 'Vera, I have a message from a man in a white coat. He would have given you the suit. You only had to ask.' },
    { who: 'VERA', text: '…' },
    { who: 'VERA', text: 'That is the kindest thing anybody could say. I do not know how to carry it.' },
  ]),
];

export const INSIDE_STORY: Story = {
  opening: 'The door of the turbine hall has closed behind you. It is the night of 26 April 1986, and one minute of it does not pass. The hum comes from below. The way down begins with the way up.',
  beats: INSIDE_BEATS,
  objective: (w) => {
    if (!w.artefact.taken) return ['Cross the turbine hall to the steel stairs', 'Climb the stairs to the golden corridor', 'Go west along the corridor, to Control Room 4', 'Press AZ-5, the red button'][Math.min(3, w.reached)];
    return [w.x > -25 ? 'Leave through the open west door, under the green sign' : 'Follow the passage to the ladder', 'Go round the shaft to the gap in the railing, and jump in', 'Follow the hardened melt to the hole in the floor',
      'Find room 217/2. Walk quietly', 'Return the stones to the Foot, or keep them'][Math.max(0, Math.min(4, w.reached - 4))];
  },
  ending: '',
  endings: {
    give: 'You put the stones where they came from: the Omni-Charge, the Deadringer and the Minute. The clock on the wall moves. 01:24. Above you, one after another, '
      + 'the people of the night shift put down what they are holding, and go home.',
    keep: 'You close your hand around the Minute. It is 01:23:58, and nobody has died yet. Then the clock moves. Not forward. In all directions.',
  },
  choice: { give: 'Return the stones', keep: 'Keep the stones' },
  night: { safe: 'The hags are up' },
  artefact: { prompt: 'Press AZ-5', toast: 'AZ-5 pressed: the Minute is cracked' },
  doorLocked: 'Locked from the control desk. Press AZ-5 first',
};
