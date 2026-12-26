# Sapper's Loop: Down To The Elephant's Foot

Chapter 7 of Sapper's Loop: Vera has sent the hero on six jobs before this one. The game itself is told in parts.

A first-person shooter that runs in the browser, set in Pripyat and Chernobyl forty years after the explosion.
The first part leads along the real road, past the town sign, through the real city and into its buildings, and ends behind the gate of the Jupiter
factory. The second goes through that factory and down into its laboratory, the third through the sewers below, and the fourth through Yaniv,
the railway station of the town. The fifth follows the real railway to the bridge and the Red Forest, and the sixth goes
ten kilometres south to the Duga radar. The seventh comes back underground to the unfinished Reactor Five and walks on to the plant. The eighth leads under the steel dome
and around reactor four itself. The city, the road, the antenna and the plant are at true scale. The ninth goes inside the plant, down to the Elephant's Foot.
You wear salvaged power armour, cross zones that break the laws of physics, and follow the hum of the artefacts
down to the Elephant's Foot under reactor four.

![Pripyat](docs/screenshot.jpg)

![The power armour, from inside](docs/power-armour.jpg)

![The settling tank, under the wheel](docs/sewers.jpg)

![The Red Forest](docs/red-forest.jpg)

![Block Four, on the night that comes back](docs/block-four.jpg)

![Room 217/2, the Elephant's Foot](docs/foot.jpg)

## Play

Play it at <https://ribonioe.github.io/Down-To-The-Elephant-Foot/>, on a computer, a phone or a tablet. It asks for a password first.

To run it yourself you need [Node.js](https://nodejs.org). The first time, in this folder:

```bash
npm install
```

Then, every time you want to play:

```bash
npm run dev
```

The game opens in your browser. Press `Ctrl+C` in the terminal to stop it.

| Key | Action |
| --- | --- |
| W A S D | Walk |
| Mouse, or left and right arrows | Look |
| Left click | Fire |
| Right click, or Q | Throw a bolt |
| Shift | Sprint (uses power). Shooting ends a sprint |
| Space | Jump, over low walls and onto the bonnet of a car, and from there onto its roof |
| 1 to 6, or F, or the wheel | Choose a weapon, once you have found it |
| R / E | Reload / open, search, read, take |
| L | Lamp on or off, in every part |
| M / Esc | Sound / pause |
| Enter | Skip the opening of a part, or go on to the next |

Nothing lies about in the open. Medkits, ammunition and power cells are in crates, chests, cupboards, lockers, toolboxes, drawers, fridges, wardrobes and suitcases, in every vehicle, and on bodies, those of
creatures too. E opens or searches, E once more takes all of it, and the number keys take single things. What you have no use for stays inside.
What is in there is decided by chance, but the weapons that the story needs always wait in their cases, and the coil rifle in the first car on the road.

There are four kinds of anomalies. A funnel of turning dirt crushes whatever steps in. Floating scrap with sparks between it empties
the battery. Ground with glowing cracks sends up a jet of fire. Dust and stones that fall upwards throw you into the air.
A bolt sets each of them off, and then it rests for a few seconds. The suit warns you, and its readouts break up as you come near.
It cannot tell which kind it is until you have been caught by one, or have set one off with a bolt. After that it calls that kind by its name for the rest of the game.

Seven radio stations are anomalies too, and they broadcast in Russian although nothing transmits them. An army set hangs in the air there, and dust hops around it to the sound.
From about 38 metres the suit picks up static and a whistle, then a voice, and nearer by every word, which it translates on the screen. They do no harm. A bolt thrown through one silences it for seven seconds.
Three are in Pripyat, and one each by the railway to the Red Forest, at the Duga radar, on the cooling channel and at Block Four.

Power is the battery of the armour. While it lasts you can sprint, take less damage and absorb less than half of the radiation.
Sprinting and hits use it up. You can carry three medkits. One is used by itself as soon as your health is below 50, and heals 50. It comes back when you stand still, and from the power cells you find. The suit warns you when it runs low.
With the Omni-Charge, the stone of part one, it also comes back while you walk.
The jump from the helicopter leaves it in the red. You cannot leave the crater before it is back at 80, and meanwhile you can answer Vera with the number keys or a tap. Sapper says the answer aloud, unless you choose silence.

Echo shows how near the artefact of the part is, in eight bars over the last 70 metres. It stays full once you carry the artefact.

The Deadringer, the stone of part five, makes creatures louder and shows them as red dots on the compass, up to 45 metres away.
In return their blows hurt more.

Six creatures come only once. They are the friends who went into the Zone with Vera: Pavel, Oksana, Marko, Taras, Nina and the doctor.
Each waits in one part. They do not attack by themselves, and you can talk to them. Until they tell you their name, the screen only shows what you see. What you can say appears step by step: each answer
opens the next choices, and help is only offered once you know what somebody needs. Pavel asks first. Oksana talks only while you stand still,
and Marko listens only in the pause after his ten beats. Upsetting somebody twice, or a shot, starts the fight. Nina listens only while her flash is bright, and wants it dark: the lamp of the suit grows weak near her.

![What can be said to each of the six at different steps of their talks](docs/vera-friends-talk.jpg)

Helping is a small task, a different one for each friend. Whoever is helped walks away as a person of light, and comes back in part ten
to put out a lamp of the soldiers. Whoever is fought, or shot at, has a fight of their own, and the suit gives you a hint about it.
Pavel has to find rest, one way or the other, before the drain opens, and Marko before the tunnel does. You can walk past the others,
but Vera only gets the messages of Oksana and the doctor if you ended their wait.

On a phone or tablet, hold the screen sideways. The left thumb walks, and sprints when pushed far up. The right thumb
drags to look. Buttons fire, jump, switch the lamp, throw bolts, reload, change to the next weapon, and take or open things.

Android phones and iPads fill the screen by themselves. iPhones allow that only for games opened from the Home Screen:
in Safari, tap Share, then "Add to Home Screen", keep "Open as Web App" on, and open the game from its icon.

## Voices

Every line, and every note you find, is spoken. The voices are synthetic, made with the open model
[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). The pilot, Vera's six friends, and the hero who reads the notes, are acted by
[Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) (Apache 2.0). Where Vera needs a mood that Kokoro cannot act,
Qwen3-TTS acts the line and [Chatterbox](https://github.com/resemble-ai/chatterbox) (MIT) turns the reading into her voice, with `tools/mood.py`. No take of these comes out twice the same, so the chosen ones are kept in `tools/takes`. The few
Russian lines come from [Supertonic 3](https://github.com/supertone-inc/supertonic) (OpenRAIL-M, which asks to say that they are machine-made; the menu does). A line whose text has changed is only written until it is recorded again:
`npm run voice-lines` lists what is said, and `tools/voices.py` explains the rest. `npm test` names the lines without a recording.

The radio stations are acted by Qwen3-TTS as well, each by a voice of its own. Their music was written for the game and is played with the instruments of
[FluidR3](https://packages.debian.org/fluid-soundfont-gm) (MIT). `tools/stations.py` holds what they say, with the English for the screen, and makes `public/stations` and `src/stations.json`.

## Music and sound

The music was written for this game: `tools/sound/score.py` holds the notes and plays them on recorded instruments of the
[VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (CC0). The main song is played under the open sky in daylight, another one
underground and at night, and a third while something hunts you. Short tones mark a checkpoint, a finished task, a finished mission and the end of a part.
`src/music.ts` decides what is played, and the menu has a slider for it.

Weapons, creatures and the wind are put together by `tools/sound/fx.py` from the
[Free Firearm Sound Library](https://github.com/buddingmonkey/FreeFirearmsSFXLibrary) and [Freesound](https://freesound.org), all CC0. The script names every sound it uses.
`src/audio.ts` plays them. The other sounds are generated by code.

To change something, run `score.py` or `fx.py` for a folder outside the project, and then `tools/sound/pack.py`, which puts both into the game.
Its last argument names the main song: `day`, the chosen one, or one of the other options, `wheel`, `hymn` and `still`.

## Real 3D models

One classroom, the last one upstairs in School No. 3, has real models instead of furniture made by code: the
[school desk](https://mint.gg/free-3d-models/single-seat-school-desk) and the [school chair](https://mint.gg/free-3d-models/school-chair), both by Ethan Place (Poly Haven, CC0).

Flat 38, on the ground floor of a block of flats east of the central square, and the flat across the landing have more of them, all from Poly Haven and CC0:
the [wooden TV](https://mint.gg/free-3d-models/wooden-crt-tv) by Gabriel Radić, the [daybed](https://mint.gg/free-3d-models/vintage-day-bed) by Aron Łyczek,
the [armchair](https://mint.gg/free-3d-models/modern-oak-armchair) by Vibrant Nordic, the [table](https://mint.gg/free-3d-models/simple-wooden-table) by Serhii Khromov,
the [kitchen chair](https://mint.gg/free-3d-models/painted-wood-dining-chair) by Kirill Sannikov and the [electric stove](https://mint.gg/free-3d-models/electric-stove) by Kuutti Siitonen.
What can be opened there is still made by code.

The kindergarten, the post office, the furniture shop Rainbow, the services house and Dormitory No. 16 have eighteen more, again from Poly Haven and CC0:
the [barber chair](https://mint.gg/free-3d-models/barber-chair) by Fernando Quinn, the [office desk](https://mint.gg/free-3d-models/metal-office-desk) by Ulan Cabanilla,
the [wall unit](https://mint.gg/free-3d-models/modern-drawer-cabinet) by Ulan Cabanilla, the [sideboard](https://mint.gg/free-3d-models/painted-farmhouse-cabinet) by Kirill Sannikov,
the [sofa](https://mint.gg/free-3d-models/painted-wooden-sofa) by Kirill Sannikov, the [nightstand](https://mint.gg/free-3d-models/blue-painted-nightstand) by Kirill Sannikov,
the [lounge chair](https://mint.gg/free-3d-models/mid-century-lounge-chair) by Kuutti Siitonen, the [small chair](https://mint.gg/free-3d-models/white-painted-wooden-chair) by Kuutti Siitonen,
the [screen](https://mint.gg/free-3d-models/portable-projector-screen) by PeterM, the [small TV](https://mint.gg/free-3d-models/retro-crt-tv) by Benny Weimer,
the [cash register](https://mint.gg/free-3d-models/vintage-cash-register) by Joe Seabuhr, the [card index](https://mint.gg/free-3d-models/wooden-filing-cabinet) by James Ray Cock,
the [globe lamp](https://mint.gg/free-3d-models/globe-ceiling-lamp) by James Ray Cock, the [parcel](https://mint.gg/free-3d-models/worn-cardboard-box) by Rahul Chaudhary,
the [open shelf](https://mint.gg/free-3d-models/distressed-wooden-shelf) by Gabriel Radić, the [kettle](https://mint.gg/free-3d-models/vintage-electric-kettle) by SV Garip,
the [ball](https://mint.gg/free-3d-models/dirty-soccer-ball) by Rohit Seervi, the [rubber duck](https://mint.gg/free-3d-models/rubber-duck) by Plat251.

The radio stations are the [military radio transceiver](https://mint.gg/free-3d-models/military-radio-transceiver) by Mateusz Sadek (Poly Haven, CC0).

`tools/model.mjs` makes them light enough for a phone.

Vehicles, railway wagons, bumper cars, benches, some playground things, the furniture of the hospital, the schools, the cinema and the supermarket, and the crates, toolboxes and suitcases
that can be searched are real models too, all CC0 and all from the library of mint.gg. By people at Poly Haven: [galvanized metal garbage can](https://mint.gg/free-3d-models/metal-garbage-can) (GurJas Studios), [red hazard oil drum](https://mint.gg/free-3d-models/red-hazard-oil-drum) (Jorge Camacho), [metal bed frame](https://mint.gg/free-3d-models/metal-bed-frame) (Luca B), [green metal shelving rack](https://mint.gg/free-3d-models/green-metal-rack) (Luca B), [gas mask](https://mint.gg/free-3d-models/gas-mask) (Michał Wiśniewski), [folding wheelchair](https://mint.gg/free-3d-models/folding-wheelchair) (Garreth Dean), [8mm film projector](https://mint.gg/free-3d-models/8mm-film-projector) (PeterM), [wooden military crate](https://mint.gg/free-3d-models/wooden-military-crate) (Prabhjinder Singh), [vintage olive travel suitcase](https://mint.gg/free-3d-models/vintage-travel-suitcase) (Maximilian Schuster), [single-seat school desk](https://mint.gg/free-3d-models/single-seat-school-desk) (Ethan Place), [school chair](https://mint.gg/free-3d-models/school-chair) (Ethan Place).
Made by Mint with its own modeling tool: [two-door sedan](https://mint.gg/free-3d-models/two-door-sedan), [1980s boxy station wagon](https://mint.gg/free-3d-models/1980s-boxy-station-wagon), [vintage rounded bus](https://mint.gg/free-3d-models/vintage-rounded-bus), [rusty abandoned bus](https://mint.gg/free-3d-models/rusty-abandoned-bus), [military truck](https://mint.gg/free-3d-models/military-cargo-truck), [fire tanker truck](https://mint.gg/free-3d-models/fire-tanker-truck), [vintage wooden freight wagon](https://mint.gg/free-3d-models/vintage-wooden-freight-wagon), [silver tank rail car](https://mint.gg/free-3d-models/silver-tank-rail-car), [fairground bumper car](https://mint.gg/free-3d-models/fairground-bumper-car), [wooden park bench](https://mint.gg/free-3d-models/wooden-park-bench), [playground merry go round](https://mint.gg/free-3d-models/playground-merry-go-round), [playground slide](https://mint.gg/free-3d-models/playground-slide), [pediatric hospital crib](https://mint.gg/free-3d-models/pediatric-hospital-crib), [ambulance medical stretcher](https://mint.gg/free-3d-models/ambulance-medical-stretcher), [grand piano](https://mint.gg/free-3d-models/grand-piano), [lecture hall seat row](https://mint.gg/free-3d-models/lecture-hall-seat-row), [desk globe](https://mint.gg/free-3d-models/desk-globe), [metal toolbox](https://mint.gg/free-3d-models/metal-toolbox).

`tools/library.json` lists them with their size, dirt and rust, and `node tools/library.mjs` makes the files in `public/models`. The game fetches these before it starts.
What does not arrive within 12 seconds is drawn by code, as it was before.

## Put it on the web

`.github/workflows/pages.yml` tests, builds and publishes the game to GitHub Pages after every change on `main`.
It does nothing until Pages is turned on: in the repository on GitHub, open Settings, then Pages, and set the source to
"GitHub Actions". Then run "Publish the game" once from the Actions tab.

GitHub Pages works for private repositories only on a paid plan. The published game is public either way.

For any other web host, run `npm run build` and upload what is in the `dist` folder.

## The password

Only the published game asks for a password. `npm run dev` and the test version do not. A device that has opened the game once does not ask again, until the password changes.

To change it, run `npm run password`, type the new one, and put the changed `src/door.json` on `main`. The password itself is written nowhere, so nobody can look it up either.

`npm run build` encrypts the code of the game, and only the password opens it (`src/door.ts` explains how, `src/lock.ts` is the screen). The recordings, the music and the 3D models are not encrypted.
The password protects the published page, not this repository: while the repository is public, anybody can build the game from it without a password.

## Test version and published version

| | Published version | Test version |
| --- | --- | --- |
| Made with | `npm run build` | `npm run build:test` |
| Where it ends up | `dist`, and on GitHub Pages after every change on `main` | `dist-test`: one page to share privately, and the recordings and 3D models beside it |
| Password | Asked once on each device | None |
| Parts | In order. The browser remembers the part reached, and the menu can start over | A list in the menu starts any of them |

`npm run dev` shows the list too. In the code, `import.meta.env.MODE` tells the versions apart: `production` or `trial`.

## Change the game

| To change | Edit |
| --- | --- |
| Creatures, items, anomalies, radiation, fences and signs of part one | `src/level/pripyat.ts` (places are metres east and south of the central square) |
| How likely each item is in each kind of box or body | `LOOT` in `src/sim/loot.ts`. The [loot chart](https://claude.ai/artifact/3ZDN5KmbprGZaVzsutCa7x) shows the same table |
| The least and the most health of each kind of creature. Each one gets its own number in between | `HEALTH` in `src/sim/health.ts` |
| How hard each weapon hits, and how fast. The [weapon chart](https://claude.ai/artifact/11GxA6aG1Yq9dHcyovmVPK) shows the same numbers, and the health | `ARMS` in `src/sim/weapons.ts` |
| How much one box of ammunition holds | `box` and `found` in `src/sim/weapons.ts` |
| Which kind of box stands where | `holderOf` in `src/sim/loot.ts`. The lists of items in each part say where there is something to open |
| What boxes, cabinets and fallen people look like | `src/render/stash.ts`. The cars are in `src/render/car.ts` |
| Which furniture stands along the walls of which building, and where vehicles open | `src/sim/fittings.ts` |
| Where anomalies lie | `anomalies` (crushing) and `traps` (`shock`, `flame`, `spring`) in the file of each part. Springboards need open sky or a high ceiling |
| What anomalies do: reach, damage, rest, how early the suit warns | `src/sim/anomalies.ts` |
| What the radio stations say, their voices and their music | `tools/stations.py`, which also says how to record |
| Where the radio stations are | `stations` in the file of each part |
| How far a radio station reaches, and what a bolt does to it | `RADIO` in `src/sim/stations.ts` |
| How the suit tunes in: static, whistle, voice | `src/radio.ts` |
| What a radio station looks like | `src/render/stations.ts` |
| What anomalies look like, and how they bend the picture | `src/render/anomalies.ts`, `lens` in `src/render/post.ts` |
| Rooms, doors, stairs, furniture, creatures and notes inside the buildings of part one | `src/level/pripyatHouses.ts`, and `src/level/pripyatServices.ts` for the kindergarten, the post office, Rainbow, the services house and the dormitory (places are metres along the front and the side of each building) |
| The road into town, from the stone sign to the checkpoint | `src/level/roadIn.ts` |
| The night that shows through on the bridge: when, how long, and how it slows the player | `src/sim/slip.ts` |
| Its fire and its ash, and where its people stand | `src/render/slip.ts` |
| What Vera says about the places you look at | `sights` in `src/level/pripyat.ts` (where) and `CITY_SIGHTS` in `src/story.ts` (what) |
| The siren, the cloud and the factory gate: timing | `src/sim/escape.ts` |
| The people of light: how they hover, glow and fade away below the hips | `src/render/ghosts.ts` |
| Their shapes, and what each of them carries | `src/render/ghostShapes.ts` |
| What the siren run looks like | `src/render/alarm.ts` |
| The town sign, the barrier, the loudspeakers, the switch box and today's arch on the horizon | `src/render/visit.ts` |
| How those plans become walls, floors and stairs | `src/level/houses.ts` |
| What the rooms look like: daylight, broken glass, wall paint | `src/render/houses.ts`, `src/render/linings.ts` |
| The hero's power armour: gauntlets, forearms, and the body you see when you look down | `src/render/armour.ts`; how the hands hold a weapon is in `src/render/weapon.ts` |
| The rim of the helmet around the view | `src/helmet.ts` |
| The green fog around the monster’s view, in parts 10 and 11 | `src/render/post.ts` (`fog`) |
| How heavy a step is | `stride` in `RULES` in `src/sim/world.ts` (how far apart), `step` in `src/audio.ts` (sound), `stepped` in `src/game.ts` (shake and dust) |
| Furniture | `src/render/furniture.ts` |
| Furniture with real 3D models | `src/render/models.ts`. Its size for walls and shots is `SOLID` in `src/level/houses.ts` |
| Real models of vehicles, furniture and boxes | `tools/library.json` (which ones, size, dirt), `src/render/library.ts` (loading), `OF` in `src/render/houses.ts` (which furniture) |
| Playgrounds, kiosks, boats, floodlights and what lies about in the yards | `src/render/yard.ts` |
| Rooms, switches, doors, goals, creatures and notes of the Jupiter factory, part two | `src/level/jupiter.ts` (places are metres from the front corner of its gatehouse) |
| The same for Yaniv station, part four, and how the train moves | `src/level/yaniv.ts` (places are metres from the west end of the platform) |
| What is said in those two parts | `src/story/jupiter.ts`, `src/story/yaniv.ts` |
| How goals that follow one another, switches and doors work | `src/sim/tasks.ts` |
| Furniture of those two parts, and what moves there | `src/level/works.ts` (size), `src/render/works.ts` (shape), `src/render/tasks.ts` (doors, cloud, train, reflections) |
| Tunnels, valves, water, lamps, creatures and notes of the sewers, part three | `src/level/sewer.ts` (places are metres from the shaft under the wheel) |
| Creatures, items, anomalies, radiation, fences and signs of part five | `src/level/road.ts` (places are metres from the middle of that part, or along the avenue) |
| The two halves of part six, the pipe and the Duga radar | `src/level/pipe.ts`, `src/level/duga.ts` (places are metres from the hatch in the Red Forest, and from a point 940 m east and 11,200 m south of the central square) |
| The two halves of part seven, the tunnel with Reactor Five and the walk | `src/level/five.ts`, `src/level/walk.ts` |
| What is said in those two parts | `src/story/duga.ts`, `src/story/five.ts` |
| Lifts, the crane, the counter and the stops on the way | `src/sim/devices.ts` |
| How steady the dot in the compass is, and how the numbers of the listening posts are shown | `src/sim/compass.ts` (`COMPASS`, `POSTS`) |
| The trolley on the two long ways: speed, creatures that stop it, and what only walkers find | `src/sim/trolley.ts` (`TROLLEY`), its line and its `finds` in `src/level/pipe.ts` and `src/level/five.ts` |
| What the trolley, the meal, the campfire and the broken armour look like | `src/render/finds.ts` |
| What only those two parts show | `src/render/south.ts`, `src/render/antenna.ts`, `src/render/longWay.ts` (pipe and tunnel), `src/render/lookout.ts` (what a hatch shows), `src/render/five.ts` (what the builders left) |
| The same for part eight, and how often the night comes back | `src/level/plant.ts` (places are metres from reactor four) |
| Rooms, stairs, lamps, wreckage, creatures and items of part nine | `src/level/inside.ts` |
| What the night shift says, and the exit signs | `GHOSTS` and `EXITS` in `src/level/inside.ts` |
| How that plan, and those of the factory, the sewers and the station, become walls and floors | `src/level/rooms.ts` |
| What the inside of the plant and the sewers look like | `src/render/inside.ts`, `src/render/insideTextures.ts` |
| Rooms and lamps of the last parts, ten and eleven | `src/level/defence.ts`, `src/level/dome.ts`, `src/level/end.ts` |
| Their rules: rescue team, plates, the run | `src/sim/defence.ts`, `src/sim/domeWork.ts`, `src/sim/lastRun.ts` (timing in `TEAM`, `WORK` and `RUN`) |
| What is said in them | `src/story/defence.ts`, `src/story/dome.ts`, `src/story/end.ts` |
| What only they show, and the two closing films | `src/render/finale.ts`, `src/render/guard.ts`, `src/render/outside.ts` |
| Which parts there are, and their order | `src/chapters.ts` |
| How map data becomes a city | `src/level/city.ts` |
| Hills, ditches, potholes, mounds and puddles | `src/level/ground.ts` |
| The railway bridge | `src/level/bridge.ts` |
| The palace, the colonnade, the hotel, the city hall, the post office, the shops and the bumper cars | `src/level/landmarks.ts` |
| The turbine hall, block three and the shelter over reactor four | `src/level/blockFour.ts` |
| The open reactor, the stack and the pipes | `src/render/plant.ts` |
| Kerbs, road paint and what the ground looks like | `src/render/groundMesh.ts` |
| Trees | `src/render/trees.ts` (shapes and colours), `src/render/twigs.ts` (leaves, needles and bark), `src/render/farWoods.ts` (the forest up to the horizon) |
| The land beyond the streets, and how the haze melts into the sky | `src/render/farLand.ts`, `src/render/haze.ts` |
| The car | `src/render/car.ts` (shape), `CAR` and `SIZE` in `src/level/city.ts` (size) |
| Buses, wagons, pylons, the heating main and the plant on the horizon | `src/render/scenery.ts` |
| Speed, damage and timing | `RULES` in `src/sim/world.ts` |
| What can be jumped over or onto | `hop` on the block, in `src/level/`. Without it a block stops every jump, however low it is |
| Damage, magazines and reach of each weapon | `src/sim/weapons.ts` |
| How the bird, the spitter, the giant and the imp behave | `src/sim/beasts.ts` |
| What the suit says about them, and about its battery | `src/bestiary.ts` |
| Radio lines and objectives | `src/story.ts` |
| How long the player stays in the crater, and how long the answers to Vera stay | `ready`, `crater` and `answer` in `RULES` in `src/sim/world.ts`, and `asks` on a line in `src/story.ts` |
| Which lines wait until nobody speaks, as on the road into town | `calm` on a beat in `src/story.ts`, and `aside` on a place in `src/level/pripyat.ts` |
| The climb down into the sewers and out of them | `src/sim/climb.ts` (path and timing), `src/render/climb.ts` |
| What the helicopter looks like, inside and out | `src/render/helicopter.ts` |
| The view from the helicopter behind the menu, and Vera's briefing | `src/sim/briefing.ts` (path and timing), `BRIEFING_LINES` in `src/story.ts` (what she says), `src/render/briefing.ts` |
| The opening flight and the drop | `src/sim/flight.ts` (path and timing), `src/render/intro.ts` |
| Textures | `src/render/textures.ts` |
| How creatures move, and anomalies | `src/render/actors.ts` |
| The shape, colours, fur and teeth of each creature | `src/render/creatures.ts` |
| Vera's six friends: how each of them fights and how strong they are | `src/sim/friends.ts` (`PERSON`, and a list of numbers for each one) |
| What they ask for when you help them, and how the talk works | `src/sim/talk.ts`, and `src/render/aid.ts` for what you see |
| What they say in the talk | `src/story/talks.ts` |
| What stands on the screen until they have told their name | `src/story/names.ts` |
| Where each of the six stands | the `friend` line of the part in `src/level/` |
| Their bodies, what they carry, and how they move | `src/render/friendShapes.ts`, `src/render/friendActors.ts` |
| Their words, and the lines of Vera that only come if Sapper has met them | the story of the part, with the helpers in `src/story/friends.ts` |
| Vera's secret, told at the red button of Control Room 4, and which lines nothing may interrupt | `INSIDE_BEATS` in `src/story.ts`, and `tells` on a beat |
| Her last question on the dome, and the knock that answers it | `src/sim/domeWork.ts` |
| The same for the bird, the spitter, the giant and the imp | `src/render/beastActors.ts` (movement), `src/render/beastShapes.ts` (shape) |
| What the weapons look like | `src/render/weapon.ts` (coil rifle and gauntlets), `src/render/arsenal.ts` (the others) |
| The clay all creatures are made of | `src/render/sculpt.ts` |
| Sounds | `src/audio.ts` |
| Music, weapons, creatures and wind | See [Music and sound](#music-and-sound). How loud each is: `LOUD` in `src/music.ts`, `GUN`, `BEAST` and `WIND` in `src/audio.ts` |
| Voices: who sounds like what, pronunciation, radio and other effects | `tools/voices.py`, which also says how to record, and `tools/actors.py` for the pilot, the hero and the six friends. `src/voices.ts` plays them |
| Touch controls | `src/touch.ts` and the end of `src/style.css` |

The rules of the game live in `src/sim/` and know nothing about graphics. That lets the tests play the whole level
without a screen. All pictures are generated by code, except for the models in `src/render/models` and `public/models`. The voices, the music, the radio stations and many sounds are files in `public`.

The story plan is in [docs/STORY.md](docs/STORY.md).

## The map

The buildings and streets come from [OpenStreetMap](https://www.openstreetmap.org/#map=16/51.4066/30.0570).
`src/level/pripyat-map.json` holds the part the game uses. To fetch it again:

```bash
npm run import-map
```

`src/level/outskirts-map.json` holds the road into the town and its west with the factory, also for part one. `src/level/road-map.json` holds the road to the power plant and
`src/level/rails-map.json` the railway that leads there from the station, both for part five, `src/level/duga-map.json` the closed town and
the antenna for part six, `src/level/walk-map.json` the way from Reactor Five for part seven, and `src/level/plant-map.json` the plant itself,
for part eight. These are OpenStreetMap data too, read from the
[Overture Maps](https://docs.overturemaps.org/) releases. To fetch it again you need [Python](https://www.python.org):

```bash
pip install pyarrow shapely numpy pillow
```

```bash
python tools/import-land.py road
python tools/import-land.py rails
python tools/import-land.py plant
python tools/import-land.py duga
python tools/import-land.py walk
python tools/import-outskirts.py
```

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Overture Maps Foundation](https://overturemaps.org),
available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). The credit on the start screen has to stay.
The map gives outlines, floor counts, tree rows, pools, lawns, ditches, crossings and small things such as phone booths.
Building fronts, ruins, fences, single trees, potholes and burial mounds are invented. So are the small hills, which are
rougher than the real, gentle land.

In part one you start at the stone sign on the road from the plant, where the map has it, and walk about 1.6 km over the railway bridge to the checkpoint.
The Jupiter factory is where the map has it too, at the western edge of the town. Its gate, the switch box and the lamps along the footpath are invented.
The arch that has covered reactor four since 2016 stands on the horizon in its true direction and size.

Sixteen buildings of part one can be walked into: the hospital, Café Pripyat, the Prometheus cinema, the music school, Hotel Polissya, the Palace
of Culture, the Azure pool, School No. 3, the supermarket, the gatehouse of the Jupiter factory, a block of flats,
a kindergarten, the post office, the furniture shop Rainbow, the services house and a dormitory. Where they stand and roughly how large they are comes from the map. The rooms are our own
plans after published descriptions: which halls there are is mostly real, but their size, order, stairs and furniture are guessed. The seven listening posts,
the goals and floodlights at the stadium, the wrecks and everything else that lies about are invented.

In part two, the gatehouse, the link behind it, the office block and the outer walls of the shop floor lie where the map has them, and every room
upstairs lies within those outlines. The rooms, the locked wing, the lift, the basement and the drain are invented.

In part four, the number of tracks, the space between them, their direction and the side on which the station stands follow the map, and so does the distance
to the railway bridge. The real station lies under the open sky: the covered cutting, the crash, the trains and the signal room are invented.

Part three, the sewers, is invented from the first shaft to the last, because no open map shows them. The two ends are about as far
apart as on the map, 1.4 km.

In part five the avenue, the bridge, the 900 metres of railway from the station, the railway lines, the woods' outline and the buildings are where the map has them. The height of the
bridge and its bank, the vehicles, the wagons, the trenches, the tunnel mouth and the last stretch of the heating main are invented. The valve house stands on
a small fenced square that is on the map. Most of the real red pines were buried after the accident; in the game many still stand. The dome on the horizon
stands in its true direction and size. The green cloud over the city is invented.

In part six the streets and buildings of the town and the place, length and height of the antenna follow the map and published figures. The pipe is as long as the distance
on the map. The pipe itself, the gate, the rooms, the lift and the platforms are invented. So are the rails and the trolley, here and in the tunnel of part seven.

In part seven the tunnel has the real distance and direction too, but nobody can walk through it in truth. Where Reactor Five, the cooling towers, the channel, the bridge and the roads
lie comes from the map. The inside of the building is our own plan after that of Block Four.

In part eight the outlines of the buildings, the railway lines, the pipes, the tanks and the cooling channel are where the map has them.
The steel dome that has covered reactor four since 2016 has its real length, width and height, and by day the older shelter stands inside it.
The small hole in the dome is invented. The exact shape of both, the west end of the turbine hall, the vehicles, the concrete slabs and the open reactor are our own work.

Part nine uses no map, because no open map shows the inside of the plant. The heights of the floors, the order of the rooms, the way the melt took
and the place of the Foot follow published descriptions. The size and shape of most rooms, the stairs, the ladder and the flooded corridors
are our own guess. [docs/STORY.md](docs/STORY.md) lists which is which.

The parts after it are invented. Only the size of the dome (108 metres high, 162 long, 257 wide) and the two cranes under its roof are true.

Land heights come from [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), made from SRTM data courtesy of the
U.S. Geological Survey.

## Check a change

```bash
npm test
```

```bash
npm run build
```

`npx vite build --mode trial` makes a test version whose menu can start part one farther on.
