import { inDome } from './level/blockFour';
import * as THREE from 'three';
import { Sound } from './audio';
import type { Mood } from './music';
import { Voices } from './voices';
import { Radio } from './radio';
import { Hud } from './hud';
import { Input } from './input';
import type { Chapter } from './chapters';
import { LANDING, buildCity, type Level } from './level/city';
import { within } from './level/houses';
import { nearestOn } from './level/shapes';
import { beastActor, type BeastActor } from './render/beastActors';
import { AnomalyField, CrushView, LENSES } from './render/anomalies';
import { StationField } from './render/stations';
import { RingView, RootView, WallView, friendActor, type FriendActor } from './render/friendActors';
import { Hag, Khort, Leshy, Likho, Vodyanoy } from './render/actors';
import { SouthView } from './render/south';
import { Guide, Shift, buildInsideScenery, buildInsideView } from './render/inside';
import { AlarmView } from './render/alarm';
import { SlipView } from './render/slip';
import { buildCrater } from './render/crater';
import { TaskView } from './render/tasks';
import { blackout, since, surging } from './sim/tasks';
import { BAR } from './render/visit';
import { Climb } from './render/climb';
import { viewOf, type ActView } from './render/finale';
import { Guard } from './render/guard';
import { Briefing } from './render/briefing';
import { Intro, type Opening } from './render/intro';
import { Effects } from './render/effects';
import { Grass, buildCityMesh, type CityView } from './render/cityMesh';
import { nearest } from './render/depth';
import { beyond } from './render/haze';
import { Post } from './render/post';
import { RELIC, ValveView, buildArtefact, buildDoor, buildLid, buildScenery, glow, manholeOf, poseLid, PostView, type Relic, type Scenery } from './render/scenery';
import { jarModel } from './render/arsenal';
import { BodyView } from './render/armour';
import { tread } from './sim/gait';
import { WeaponView } from './render/weapon';
import { ANOMALY_NOTES, BEAST_NOTES, POWER_NOTES, RADIO_NOTES, WEAPON_NOTES, WARNING } from './bestiary';
import { ANOMALIES, type AnomalyKind } from './sim/anomalies';
import { isBeast } from './sim/beasts';
import { SILENCE, sapper } from './story';
import { reply } from './story/talks';
import { flashed, posing, unarmed } from './sim/talk';
import { AidView } from './render/aid';
import { fights, friendOf, isFriend, type Friend } from './sim/friends';
import { StashView } from './render/stash';
import type { Stash } from './sim/loot';
import { ARMS, JAR } from './sim/weapons';
import { slipAhead } from './sim/slip';
import { RULES, World, type GameEvent, type Monster } from './sim/world';
import type { Belt } from './sim/weapons';
import type { ClimbCue } from './sim/climb';
import type { Cue } from './sim/flight';

const PICKED = {
  medkit: 'Medkit packed', ammo: '+24 nails', iodine: 'Iodine: radiation reduced', power: 'Power cell: +60',
  rounds: `+${ARMS.eagle.box} pistol rounds`, scrap: `+${ARMS.kuvalda.box} scrap shells`, charge: `+${ARMS.groza.box} charge`, jars: `+${ARMS.samovar.box} jars`,
  gvozd: 'Found: Gvozd coil rifle', kuvalda: 'Found: Kuvalda scatter gun', groza: 'Found: Groza arc thrower', samovar: 'Found: Samovar jar thrower', skatert: 'Found: something that lies in the hand like a cloth', shield: 'Field coil: +100 protection, over your health',
};

type Creature = BeastActor | FriendActor | Likho | Leshy | Hag | Vodyanoy | Khort | Guard;

/** Creatures and anomalies farther away than this many metres are too small to make out, and cost a lot to draw. */
const SEEN = 130;
/** Boxes and bodies are too small to notice beyond this. */
const SMALL = 75;

/** The colours of the way out: haze, sun and cloud. */
const YELLOW = new THREE.Color(0x8a7630), SUNLIT = new THREE.Color(0xffc040), GREEN = new THREE.Color(0x55661f), NIGHT = new THREE.Color(0x140f12), MOONLIT = new THREE.Color(0x3a4a62);

/** How thick the haze is on an ordinary day. It hides whatever is too far away to be drawn. */
const HAZE = 0.0044;
/** In thinner haze the town is drawn up to this many times as far. Beyond that it is nearly all haze even from the helicopter. Phones cannot draw as much. */
const REACH = { desk: 2.65, phone: 1.9 };

/** Beyond this many metres a creature is drawn with a rougher shape. */
const FINE = 20;

/** Connects the rules in sim/ to pictures, sound and the HUD. */
export class Game {
  world!: World;
  readonly sound = new Sound();
  readonly voices = new Voices(this.sound);
  readonly radio = new Radio(this.sound);
  readonly hud = new Hud();
  readonly input: Input;
  calm = false;
  /** The opening flight, while it has not been played out. */
  intro: Opening | null = null;
  /** What comes after the briefing. */
  private flight!: Intro;
  onLanded: () => void = () => {};
  onEnd: (won: boolean) => void = () => {};

  /** Played with thumbs, probably on a phone. */
  get touch(): boolean { return this.thumbs; }
  set touch(on: boolean) { if (on !== this.thumbs) { this.thumbs = on; this.resize(); } }
  private thumbs = false;
  private slow = 0;
  private weak = false;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly post: Post;
  private readonly camera = new THREE.PerspectiveCamera(74, 1, 0.08, 1200);
  private readonly weapon = new WeaponView();
  private readonly body = new BodyView(this.weapon.paints);
  private scene!: THREE.Scene;
  private scenery!: Scenery;
  private effects!: Effects;
  private level!: Level;
  /** The land never changes, so it is built once for each chapter and kept when the game starts over. */
  private city!: CityView;
  /** Nothing grows indoors. */
  private grass: Grass | null = null;
  private sun!: THREE.DirectionalLight;
  private headlamp!: THREE.SpotLight;
  private sky!: THREE.HemisphereLight;
  /** How far the night of the accident has come up, 0 to 1. */
  private dark = 0;
  private uncovered = false;
  /** How far the eyes have got used to the hall under the dome, 0 to 1. */
  private roofed = 0;
  private door!: THREE.Group;
  private artefact!: THREE.Group;
  private artefactLight!: THREE.PointLight;
  private lid: THREE.Group | null = null;
  private posts: (PostView | ValveView)[] = [];
  /** Weapons that came along from the chapter before. */
  private brought: Belt | null = null;
  private shield = 0;
  private kits = 0;
  /** How far the water has run off, 0 to 1. */
  private drained = 0;
  /** Seconds since the player went down a manhole or up a ladder, out of the chapter. */
  private leaving = 0;
  private readonly stashes = new Map<Stash, StashView>();
  private anomalies!: AnomalyField;
  private stations!: StationField;
  /** Seconds until the nearest anomaly makes itself heard again. */
  private hum = 0;
  /** Seconds until the nearest creature is heard breathing again. */
  private breath = 0;
  private creatures = new Map<number, Creature>();
  private bolts = new Map<number, THREE.Mesh>();
  /** Jars in the air and what has come out of them, and what the kikimoras spit. */
  private thrown = new Map<number, { root: THREE.Object3D; update?: (time: number, dt: number) => void; open?: boolean }>();
  private played = new Set<string>();
  /** The kinds of anomalies that have caught the hero, or that a bolt has set off. The suit knows them for the rest of the game, whatever the chapter. */
  readonly known = new Set<AnomalyKind | 'radio'>();
  /** Called when there is a new one. */
  onKnown: () => void = () => {};
  /** Those of Vera's friends who have been laid to rest, in whatever chapter. The last chapters come back to them. */
  laid = new Set<Friend>();
  /** Those whom the player has helped. */
  helped = new Set<Friend>();
  private aid: AidView | null = null;
  /** Called when that changes. */
  onLaid: () => void = () => {};
  /** The friend of this chapter, made ready before they come, and what stands or breaks out of the ground when they fight. */
  private guest: FriendActor | null = null;
  private hazards = new Map<number, { root: THREE.Object3D; update: () => void }>();
  /** Seconds until something is heard again from a friend who only stands there, and how often it was heard. */
  private hush = 0;
  /** Seconds since anybody has said something. */
  private silent = 0;
  private heard = 0;
  private shake = 0;
  private hurt = 0;
  private time = 0;
  private beep = 0;
  /** Seconds for which a burst of static still lasts. */
  private burst = 0;
  private drip = 0;
  private shift: Shift | null = null;
  private guide: Guide | null = null;
  private alarm: AlarmView | null = null;
  private slip: SlipView | null = null;
  /** The hole in the road under the start. */
  private crater: THREE.Object3D | null = null;
  /** Pictures of the last chapters. */
  private view: ActView | null = null;
  /** What moves in the chapters with ordered steps. */
  private works: TaskView | null = null;
  /** What the chapters south of the city bring with them. */
  private south: SouthView | null = null;
  /** How well the player sees without a lamp, 0 to 1. */
  private sight = 0;
  /** How much of the light a short circuit has taken away. */
  private out = 0;
  /** How far the light has turned yellow on the way out, 0 to 1. */
  private yellow = 0;
  /** How far the player bends down under a barrier, in metres. */
  private ducked = 0;
  private trailUntil = 0;
  private stepSide = 1;
  /** Seconds since a foot came down, and how hard it did. */
  private trod = 9;
  private weight = 0;

  constructor(canvas: HTMLCanvasElement, public chapter: Chapter) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.autoClear = false;
    this.post = new Post(this.renderer);
    this.weapon.reflect(this.renderer);
    this.body.scene.environment = this.weapon.scene.environment;
    this.renderer.localClippingEnabled = true;
    this.input = new Input(canvas);
    this.hud.onLine = (line) => { if (line.asks) this.world.question = { answers: line.asks, opens: RULES.answer[0], left: RULES.answer[1] }; if (!line.read && !line.by) this.sound.radio(); return this.voices.say(line); };
    this.hud.onQuiet = () => this.voices.quiet();
    this.hud.isSpeaking = () => this.voices.speaking;
    // Watches the picture itself: iPhones report a turned screen before its new size is known.
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.open(chapter);
    this.resize();
  }

  /** Builds the land of a chapter and goes to its beginning. `arms` is what the player carries there, `shield` what is left of the field coil, and `kits` how many medkits there are. */
  open(chapter: Chapter, arms: Belt | null = null, shield = 0, kits = 0): void {
    this.shield = shield;
    this.kits = kits;
    this.brought = arms && structuredClone(arms);
    if (this.scene) {
      this.dispose();
      for (const root of [this.city.root, ...this.grass ? [this.grass.mesh] : []]) root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        if (o instanceof THREE.InstancedMesh) o.dispose();
        (o.material as THREE.MeshLambertMaterial).map?.dispose();
        (o.material as THREE.Material).dispose();
      });
    }
    this.chapter = chapter;
    this.voices.open(chapter.id);
    this.hud.story = chapter.story;
    this.level = buildCity(chapter.map, chapter.source);
    this.city = this.level.inside ? buildInsideView(this.level) : buildCityMesh(this.level);
    this.grass = this.level.inside ? null : new Grass(this.level);
    // Straight from the chapter before, whoever had the last word may finish.
    this.restart(false, true, !!arms);
  }

  /** Starts over, with or without the opening flight, or from the last checkpoint. */
  restart(fromCheckpoint = false, opening = false, finish = false): void {
    const saved = fromCheckpoint ? this.world.saved : null;
    if (this.scene) this.dispose();
    this.world = new World(this.level);
    const w = this.world;
    if (saved) w.load(saved);
    else if (this.brought) w.outfit(this.brought, this.shield, this.kits);
    this.drained = w.door.open;
    this.leaving = 0;
    this.input.yaw = w.yaw;
    this.input.pitch = 0;
    this.input.clear();
    if (saved) for (const { id, tells, lines } of this.chapter.story.beats) if (tells && this.hud.telling(lines)) this.played.delete(id);
    this.hud.reset(finish);
    if (!saved) this.played.clear();
    this.creatures.clear();
    this.bolts.clear();
    this.thrown.clear();
    this.hazards.clear();
    this.recall();
    this.shake = this.hurt = this.burst = 0;
    this.post.uniforms.dead.value = this.post.uniforms.fog.value = 0;

    const scene = (this.scene = new THREE.Scene());
    scene.fog = new THREE.FogExp2(w.level.source.haze ?? 0x5a472a, this.level.inside ? 0.0135 : HAZE);
    this.sky = new THREE.HemisphereLight(0xa99a78, 0x4a4030, 1.5);
    scene.add(this.sky);
    this.dark = w.dark || this.level.source.tasks?.lit?.(w) ? 1 : 0;
    this.sight = this.out = 0;
    const sun = new THREE.DirectionalLight(0xffa860, 3);
    this.sun = sun;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    // Block Four throws longer shadows than anything in the city.
    const wide = w.level.source.plant ? 170 : 120;
    Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: 300 + wide });
    sun.shadow.normalBias = 0.2;
    scene.add(sun, sun.target, this.city.root);
    if (this.grass) scene.add(this.grass.mesh);
    // The sun does not reach in here; the light of the lamps is stored in the walls.
    if (this.level.inside) { sun.castShadow = false; sun.intensity = 0; this.sky.intensity = 0.32; this.city.night!(this.dark); }

    this.scenery = (this.level.inside ? buildInsideScenery : buildScenery)(w.level, scene, (x, z) => w.terrain.floorAt(x, z));
    this.shift = this.level.inside ? new Shift(this.level.inside.plan.ghosts, scene, (x, z) => w.terrain.floorAt(x, z)) : null;
    this.guide = this.level.inside || w.beacons.length ? new Guide(scene, (x, z, y) => w.terrain.floorAt(x, z, y)) : null;
    this.trailUntil = 0;
    this.alarm = this.level.gate ? new AlarmView(this.level) : null;
    if (this.alarm) scene.add(this.alarm.root);
    this.slip = this.level.source.slip ? new SlipView(this.level, (x, z) => w.terrain.floorAt(x, z)) : null;
    if (this.slip) scene.add(this.slip.root);
    this.crater = this.level.source.start.crater ? buildCrater(this.level) : null;
    if (this.crater) scene.add(this.crater);
    this.yellow = w.sealed ? 1 : 0;
    this.sound.alarm(0);
    this.effects = new Effects(scene);
    // The closing film uses other lenses.
    Object.assign(this.camera, { fov: 74, near: nearest(this.renderer.capabilities.reversedDepthBuffer), far: this.level.source.dome ? 4800 : 1200 }).updateProjectionMatrix();
    this.view = w.act ? viewOf({ scene, world: w, effects: this.effects, sky: this.sky, sun, city: this.city.root }) : null;
    if (w.act) { this.dark = w.act.dark; this.city.night!(this.dark); this.city.root.visible = true; }
    this.works = w.tasks ? new TaskView(w, this.sound, this.effects) : null;
    if (this.works) scene.add(this.works.root);
    this.south = this.level.source.south ? new SouthView(this.level, this.sound) : null;
    if (this.south) scene.add(this.south.root);
    this.headlamp = new THREE.SpotLight(0xffe2b8, 34, 34, 0.6, 0.7, 1.4);
    scene.add(this.headlamp, this.headlamp.target);

    this.door = buildDoor();
    this.door.position.set(w.door.x, w.level.door.base, w.door.z);
    this.door.rotation.y = w.level.door.turn;
    if (this.level.inside) this.door.scale.set(this.level.inside.plan.out ? 0.94 : 0.48, 0.83, 1);
    const relic: Relic = this.level.source.night ? 'minute' : this.level.source.ringer === 'here' ? 'deadringer' : 'omnicharge';
    const { button } = this.level.source;
    this.artefact = button ? new THREE.Group() : buildArtefact(relic);
    const hole = manholeOf(this.level.source);
    this.lid = null;
    if (hole) {
      this.lid = buildLid(!!this.level.source.drain);
      this.lid.position.set(hole[0], w.terrain.floorAt(...hole), hole[1]);
      // On the road it is pushed to the left of whoever climbs out, and not in the way.
      if (this.level.source.climbs) this.lid.rotation.y = w.level.start.yaw + Math.PI;
      scene.add(this.lid);
    }
    // The lid is what opens there, and there is no door.
    this.door.visible = !this.level.source.drain && !w.tasks && !w.act && !this.level.source.passage && !this.level.source.arrive && this.level.source.south !== 'five';
    this.artefactLight = new THREE.PointLight(button ? 0xff3a20 : RELIC[relic][2], 6, 12);
    scene.add(this.door, this.artefact, this.artefactLight);
    this.posts = w.beacons.map((b) => { const p = this.chapter.story.beacon ? new ValveView() : new PostView(); p.root.position.set(b.x, b.y, b.z); p.root.rotation.y = b.x + b.z; scene.add(p.root); return p; });
    this.stashes.clear();
    for (const s of w.stashes) this.stash(s);
    if (this.grass) this.grass.bare = [...w.stashes, ...w.stations.map(({ x, z }) => ({ x, z, r: 4.3 }))];
    this.anomalies = new AnomalyField(scene, w.anomalies);
    this.stations = new StationField(scene, w);
    const { opening: way, story } = this.chapter, floor = (x: number, z: number) => w.terrain.floorAt(x, z);
    this.intro = !opening || !way ? null : way === 'flight' ? new Briefing((line) => this.voices.say(line)) : new Climb(way, w.level.start, floor, this.chapter.title, story.ladder ?? [], (cue) => this.rung(cue), (line) => this.voices.say(line));
    if (this.intro) scene.add(this.intro.root);
    // The flight that follows is built with everything else, so that nothing stutters between the two.
    if (this.intro instanceof Briefing) scene.add((this.flight = new Intro(w.level.start, floor, (cue) => this.cue(cue), (line) => this.voices.say(line))).root);
    // Prepare every material now, so nothing stutters when it first comes into view.
    for (const m of w.monsters) this.creature(m);
    const { friend } = this.level.source;
    this.guest = friend && !friendOf(w) ? friendActor(friend.kind) : null;
    this.aid = friend ? new AidView(friend.kind) : null;
    if (this.aid) scene.add(this.aid.root);
    if (this.guest) { this.guest.root.visible = false; scene.add(this.guest.root); }
    this.city.prepare?.(this.renderer);
    this.renderer.setRenderTarget(this.post.target);
    this.renderer.compile(scene, this.camera);
    this.renderer.compile(this.weapon.scene, this.weapon.camera);
    this.body.compile(this.renderer);
    this.renderer.setRenderTarget(null);
  }

  /** Some things to search only turn up later. */
  private stash(s: Stash): StashView {
    let view = this.stashes.get(s);
    if (!view) {
      this.stashes.set(s, (view = new StashView(s, this.stashes.size, s.car && this.scenery.hatches?.find(({ x, z }) => x === s.car!.x && z === s.car!.z)?.lid)));
      this.scene.add(view.root);
    }
    return view;
  }

  private creature({ id, kind }: World['monsters'][number]): Creature {
    let view = this.creatures.get(id);
    if (!view) {
      const ready = isFriend(kind) ? this.guest : null;
      if (ready) this.guest = null;
      view = ready ?? (isFriend(kind) ? friendActor(kind) : isBeast(kind) ? beastActor(kind) : kind === 'guard' ? new Guard() : kind === 'khort' ? new Khort(id) : kind === 'leshy' ? new Leshy() : kind === 'hag' ? new Hag() : kind === 'vodyanoy' ? new Vodyanoy() : new Likho());
      this.creatures.set(id, view);
      this.scene.add(view.root);
    }
    return view;
  }

  /** Tells the new world which of the six are at rest. The one of this chapter only is if a checkpoint says so. */
  private recall(): void {
    const w = this.world, here = this.level.source.friend?.kind;
    const m = friendOf(w);
    if (here) { this.laid.delete(here); this.helped.delete(here); if (m?.state === 'dead') (m.bond!.freed ? this.helped : this.laid).add(here); }
    // Whoever has not been spoken to in this run has not told a name either.
    if (here && m?.state !== 'dead' && !m?.bond!.asked.length && !(m && m.bond!.aid >= 0) && this.hud.known.delete(here)) this.hud.onKnown();
    w.laid = [...this.laid];
    w.helped = [...this.helped];
    this.onLaid();
  }

  private dispose(): void {
    this.radio.leave();
    this.city.uncover(false);
    this.uncovered = false;
    this.sound.roar(0);
    this.sound.flight(0, 0);
    this.sound.alarm(0);
    this.scene.remove(this.city.root);
    if (this.grass) this.scene.remove(this.grass.mesh);
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
      o.geometry.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    });
    this.scene.clear();
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.renderer.domElement;
    if (!clientWidth || !clientHeight) return;
    // A phone has so many dots that twice the usual number looks sharp.
    const dots = Math.min(2, devicePixelRatio || 1);
    this.hud.helmet.fit(clientWidth, clientHeight, this.touch);
    this.post.resize(clientWidth * dots, clientHeight * dots, !this.touch && !this.weak);
    for (const c of [this.camera, this.weapon.camera]) {
      c.aspect = clientWidth / clientHeight;
      c.updateProjectionMatrix();
    }
  }

  /** Advances the game and draws it. */
  frame(dt: number, playing: boolean): void {
    const w = this.world;
    this.time += dt;
    w.aimHelp = this.touch ? 0.022 : 0;
    if (playing || this.waiting) this.keepUp(dt);
    if (!playing && this.waiting) (this.intro as Briefing).idle(dt, this.camera, this.calm);
    if (playing && this.intro) this.fly(this.intro, dt);
    else if (playing) {
      w.update(dt, this.input.read(dt));
      for (const e of w.events) this.react(e);
      this.attend(dt);
      w.listening = this.hud.telling();
      this.silent = this.hud.voiced || w.question ? 0 : this.silent + dt;
      for (const beat of this.chapter.story.beats) {
        // What must be heard to its end lets the others wait, for as long as their moment lasts.
        if (this.played.has(beat.id) || (w.listening && !beat.tells) || (beat.calm && (this.hud.voiced || w.question || this.silent < (beat.calm === true ? 0 : beat.calm))) || !beat.when(w)) continue;
        this.played.add(beat.id);
        if (beat.hush) this.hud.hush();
        if (beat.drops) this.hud.forget(...beat.drops);
        if (beat.tells) { this.hud.keep(beat.lines); w.listening = true; }
        if (beat.burst) { this.burst = 3; this.shake = 1; }
        if (beat.cut) this.hud.cut(beat.lines); else this.hud.say(beat.lines, beat.id !== 'start' && !beat.waits);
        if (beat.hint) this.hud.toast(beat.hint[+this.touch], 6);
        if (beat.lines[0].who === 'LOUDSPEAKER') this.announce();
      }
      w.voiced = this.hud.voiced;
      if (!w.act) for (const m of w.monsters) if (isBeast(m.kind) && m.state !== 'idle' && m.state !== 'dead' && w.distance(m) < 34) this.log(m.kind, BEAST_NOTES[m.kind]);
      this.hud.calm = this.calm;
      this.hud.update(w, dt);
      if (this.view) { this.hud.film(w.act!.film, this.view.tint); this.lookDown(dt); }
      this.sound.silence((w.status === 'playing' && (w.usable === 'give' || (w.act?.film?.white ?? 0) > 0.6)) || !!this.south?.mute(w));
      this.south?.play(w, dt);
      this.burst = Math.max(0, this.burst - dt);
      if (this.burst && Math.random() < dt * 6) this.shake = Math.max(this.shake, 0.6);
      this.sound.keen = w.ringing;
      this.sound.indoors = !!this.level.inside || !!w.level.houses?.some((h) => within(h, ...h.local(w.x, w.z)));
      if (w.status === 'playing') this.sound.music.play(this.mood(dt));
      this.sound.update(w, this.south?.dose(w) ?? w.dose, Math.max(w.interference, Math.min(1, this.burst), this.view?.noise ?? 0));
      this.receive(w, dt);
      this.sound.roar(w.dark && !(this.level.inside && w.reached !== 5) ? (w.shaded ? 0.45 : 1) : w.slip?.past ? 0.55 : 0);
      this.detect(dt);
      if (w.escape) this.sound.alarm(w.escape.clock > 3.2 ? 1 : 0.001, w.escape.home >= 0);
      if (this.level.inside) this.indoors(dt);
      this.works?.play(w, dt);
    }
    this.draw(dt);
  }

  /** What the suit picks up near a radio station. Only the first one has to be explained. */
  private receive(w: World, dt: number): void {
    const { radio } = this;
    radio.update(w, dt, this.voices.speaking);
    this.hud.tune(radio.heard, this.time);
    if (this.known.has('radio')) return;
    if ((radio.heard?.strength ?? 0) > 0.15) this.log('radio', RADIO_NOTES.found);
    if (!radio.told) return;
    this.known.add('radio');
    this.onKnown();
    this.hud.say([{ who: 'SUIT', clear: true, text: RADIO_NOTES.note }], true);
  }

  /** Seconds until a fight counts as over. */
  private hunted = 0;
  /** What the music should be about. A fight has to be over for a few seconds before it lets go. */
  private mood(dt: number): Mood {
    const w = this.world, hunts = (m: Monster) => !m.mood && !isFriend(m.kind) && m.state !== 'idle' && m.state !== 'dead' && w.distance(m) < 34 && Math.abs(m.y - w.y) < 6;
    this.hunted = !w.act && (w.escape || fights(w) || w.monsters.some(hunts)) ? 6 : this.hunted - dt;
    return this.hunted > 0 ? 'danger' : this.level.inside || w.act || w.dark || w.slip?.past ? 'deep' : 'day';
  }

  /** Some things draw the eye to them. */
  private lookDown(dt: number): void {
    const to = this.view!.gaze;
    if (typeof to === 'number') this.input.pitch += (to - this.input.pitch) * Math.min(1, dt * 1.8);
  }

  /** Nobody who starts farther on needs to hear about the fall. */
  skipLanding(): void { for (const id of ['start', 'charged', 'square', ...slipAhead(this.world) < Infinity ? [] : ['plan']]) this.played.add(id); }

  /** Whoever starts in the middle does not hear everything that came before. */
  skipTold(): void { for (const beat of this.chapter.story.beats) if (beat.when(this.world)) this.played.add(beat.id); }

  /** Puts the player in front of the last room under the reactor, with the stones and everything said before. */
  toFoot(): void {
    const [x, z] = this.level.inside!.plan.deeper[3], w = this.world;
    w.skipTo(x, z - 4, w.last + 5);
    this.restart(true);
    for (const beat of this.chapter.story.beats) if (beat.when(this.world)) this.played.add(beat.id);
  }

  /** The horns nearest to the player speak, all at once and not quite together. */
  private announce(): void {
    if (this.works) { this.works.announce(this.world, !this.voices.volume); return; }
    const w = this.world, horns = this.level.entities.filter((e) => e.kind === 'horn').sort((a, b) => w.distance(a) - w.distance(b));
    if (!this.voices.volume) for (const { x, z } of horns.slice(0, 2)) this.sound.murmur({ x, z });
  }

  /** 1 at this place, and 0 from `reach` metres on. */
  private near(at: { x: number; z: number }, reach: number): number { return Math.max(0, 1 - this.world.distance(at) / reach); }

  /** An anomaly can be heard before it goes off, each kind in its own way. With the Deadringer, so can the nearest creature. */
  private murmur(dt: number): void {
    const w = this.world;
    this.breath -= dt;
    const [next] = this.breath > 0 || w.status !== 'playing' || this.intro ? [] : w.contacts;
    if (next) { this.breath = 1.7 + Math.random() * 1.6; this.sound.cry('breath', next); }
    this.hum -= dt;
    if (this.hum > 0 || w.status !== 'playing' || this.intro) return;
    const a = w.anomalies.filter((o) => o.state === 'armed' && Math.abs(o.y - w.y) < 4 && w.distance(o) < 14).sort((p, q) => w.distance(p) - w.distance(q))[0];
    this.hum = a ? this.sound.murmurOf(a.kind, a) : 0.3;
  }

  /** Drops warnings that have not been spoken yet. */
  private unwarn(): void { this.hud.forget(WARNING, ...Object.values(ANOMALY_NOTES).map((n) => n.name)); }

  /** The suit explains something new, once. */
  private log(id: string, text: string): void {
    if (this.played.has(id)) return;
    this.played.add(id);
    this.hud.say([{ who: 'SUIT', clear: true, text }], true);
  }

  /** Rushing air on the way down, and water that drips in the lower rooms. */
  private indoors(dt: number): void {
    const { ride, y } = this.world;
    this.sound.flight(0, ride?.link.kind === 'drop' ? Math.min(1, ride.time) : 0);
    this.drip -= dt;
    if (this.drip > 0) return;
    this.drip = 0.6 + Math.random() * 3.4;
    if ((y < 9.5 && y > 1) || y < -1) this.sound.drip();
  }

  /** Draws the picture with fewer lines when the graphics card cannot keep up. */
  private keepUp(dt: number): void {
    // Rises on slow frames and falls on quick ones, so that single hitches do not count.
    this.slow = Math.max(0, this.slow + (dt > 0.03 ? dt : -dt));
    if (this.slow < 1.2) return;
    this.slow = 0;
    // Smooth edges go first, then the sharpness.
    if (!this.touch && !this.weak) this.weak = true;
    else if (!this.post.coarser()) return;
    this.resize();
  }

  /** One frame of the opening, in place of the game. */
  /** The helicopter circles behind the menu, and nobody has begun yet. */
  get waiting(): boolean { return this.intro instanceof Briefing && this.intro.waiting; }

  private fly(intro: Opening, dt: number): void {
    const w = this.world;
    intro.update(dt, this.camera, this.calm);
    const { rotor, wind } = intro.loudness;
    this.sound.flight(rotor, wind);
    this.sound.music.play(null);
    this.sound.indoors = false;
    this.sound.update({ x: intro.focus.x, z: intro.focus.z, yaw: this.camera.rotation.y }, 0, intro.noise);
    if (intro.suitOn) this.hud.update(w, dt);
    if (intro.done) this.skipIntro();
  }

  /** Sounds of the ladder. */
  private rung(cue: ClimbCue): void {
    const s = this.sound, { x, y, z } = this.world;
    if (cue === 'rung') s.rung();
    if (cue === 'lid') s.lid();
    if (cue === 'title') s.title();
    if (cue === 'splash') { s.splash(); this.effects.burst({ x, y: y + 0.3, z }, 40, 0x5a6a50, 4, 0.08, 0.8, 9, { x: 0, y: 3, z: 0 }); }
    if (cue === 'suit') { s.suitOn(); this.hud.show(true); }
  }

  private cue(cue: Cue): void {
    const s = this.sound, { x, y, z } = this.world;
    if (cue === 'alert') s.alert(LANDING);
    if (cue === 'screech') s.screech(LANDING);
    if (cue === 'touch') s.land();
    if (cue === 'jolt') s.jolt();
    if (cue === 'jump') s.throwBolt();
    if (cue === 'title') s.title();
    if (cue === 'suit') { s.suitOn(); this.hud.show(true); }
    if (cue === 'land') {
      s.land();
      this.effects.burst({ x, y: y + 0.2, z }, 90, 0x9a8f78, 9, 0.16, 1.4, 6, { x: 0, y: 2, z: 0 });
    }
  }

  /** Ends the opening, at its end or earlier, and hands over the controls. */
  skipIntro(): void {
    if (!this.intro) return;
    if (!this.intro.done) this.voices.quiet();
    this.intro.end(this.camera);
    this.scene.remove(this.intro.root);
    // After the briefing comes the flight.
    if (this.intro instanceof Briefing) { this.intro = this.flight; return; }
    this.intro = null;
    this.sound.flight(0, 0);
    this.onLanded();
  }

  /** The detector beeps faster as the artefact gets closer. */
  private detect(dt: number): void {
    const w = this.world;
    if (w.artefact.taken || w.hidden || this.level.source.button) return;
    const closeness = Math.max(0, 1 - w.distance(w.artefact) / 45);
    this.beep -= dt;
    if (closeness > 0 && this.beep <= 0) {
      this.sound.detector(closeness);
      this.beep = 1.9 - closeness * 1.6;
    }
  }

  private react(e: GameEvent): void {
    const w = this.world, fx = this.effects, s = this.sound;
    switch (e.type) {
      case 'shot': {
        if (e.weapon === 'kuvalda') s.blast(); else if (e.weapon === 'eagle') s.pistol(); else s.shot();
        this.weapon.shot();
        this.shake = Math.max(this.shake, e.weapon === 'kuvalda' ? 0.6 : e.weapon === 'eagle' ? 0.45 : 0.25);
        fx.shot(this.weapon.muzzle(this.camera), e.traces.map((t) => t.to));
        // A load of scrap throws up as much dust as a nail, only in more places.
        const share = e.traces.length > 1 ? 0.35 : 1, wall = e.traces.find((t) => t.hit === 'wall');
        if (wall) s.impact(wall.to);
        const struck = e.traces.find((t) => t.hit === 'monster');
        if (struck) s.flesh(struck.to);
        for (const { to, hit, normal } of e.traces) {
          if (hit === 'wall') {
            const push = { x: normal.x * 2.5, y: normal.y * 2.5 + 1, z: normal.z * 2.5 };
            fx.burst(to, Math.ceil(9 * share), 0xffc060, 3.5, 0.04, 0.45, 9, push);
            fx.burst(to, Math.ceil(8 * share), 0x8a8478, 1.4, 0.09, 0.8, 4, push);
          } else if (hit === 'monster') {
            fx.burst(to, Math.ceil(14 * share), 0x5a1a10, 3, 0.07, 0.7);
            this.flinch(to);
          }
        }
        break;
      }
      case 'arc': {
        s.arc();
        this.weapon.shot();
        const { x, y, z } = this.weapon.muzzle(this.camera);
        fx.arc([{ x, y, z }, ...e.path.slice(1)], this.camera.position);
        for (const p of e.path.slice(1)) {
          if (e.struck) this.flinch(p);
          fx.burst(p, 2, 0x9ad0ff, 3, 0.035, 0.3);
        }
        break;
      }
      case 'lob': s.lob(); this.weapon.shot(); this.shake = Math.max(this.shake, 0.3); break;
      case 'swap': s.swap(w.weapon); if (!w.events.some((o) => o.type === 'pickup')) this.hud.toast(ARMS[w.weapon].name); break;
      // Vera finishes her sentence first.
      case 'answer': s.tap(0.5); if (e.text !== SILENCE) this.hud.answer(sapper(e.text)); break;
      case 'lamp': s.tap(0.5); this.hud.toast(w.lamp ? 'Lamp on' : 'Lamp off'); break;
      case 'slip':
        if (e.past) { s.act('jump'); if (w.slip!.clock < 1 || (w.slip!.clock > 4 && w.slip!.clock < 5)) s.explosion(); this.shake = Math.max(this.shake, 0.7); this.scenery.flash(); }
        else s.act('hush');
        break;
      case 'powerLow':
        if (w.act?.changed) break;
        s.powerDown(0.5);
        if (this.played.has('power')) this.hud.say([{ who: 'SUIT', clear: true, text: POWER_NOTES.again }], true);
        else this.log('power', POWER_NOTES.low);
        break;
      case 'powerGone':
        if (w.act?.changed) break;
        s.powerDown(1);
        this.hud.forget(POWER_NOTES.low, POWER_NOTES.again);
        this.hud.say([{ who: 'SUIT', clear: true, text: POWER_NOTES.gone }], true);
        break;
      case 'jarOpen': s.jarOpen(e.at); fx.burst(e.at, 14, 0xbfe0d8, 4, 0.05, 0.6); break;
      case 'jarCrush':
        s.anomalyCrush(e.at);
        fx.burst(e.at, 60, 0x9a7ad8, 11, 0.1, 0.8, 5);
        fx.flash(e.at, 0xb48aff, 120);
        this.shake = Math.max(this.shake, Math.max(0, 1 - Math.hypot(e.at.x - w.x, e.at.z - w.z) / 20));
        break;
      case 'clang': s.clink(e.at); fx.burst(e.at, 6, 0xffd080, 3, 0.03, 0.35); fx.burst(e.at, 5, 0x9a958a, 2, 0.08, 0.7); break;
      case 'friend': this.befriend(e); break;
      case 'spit': s.cry('spit', e.at); break;
      case 'splat': s.splat(e.at); fx.burst(e.at, 16, 0x9adf20, 3, 0.07, 0.6); break;
      case 'chitter': s.cry('chitter', e.at); break;
      case 'giggle': s.cry('giggle', e.at); break;
      case 'fizz': s.cry('fizz', e.at); break;
      case 'burst':
        s.pop(e.at);
        fx.burst(e.at, 34, 0x9a9a30, 7, 0.1, 0.8);
        fx.burst(e.at, 12, 0x5a1a10, 4, 0.12, 0.9);
        fx.flash(e.at, 0xd8e060, 50);
        this.shake = Math.max(this.shake, 0.8 * Math.max(0, 1 - Math.hypot(e.at.x - w.x, e.at.z - w.z) / 10));
        break;
      case 'screech': s.cry('screech', e.at); break;
      case 'flap': s.cry('flap', e.at); fx.burst(e.at, 14, 0x9a8f78, 3, 0.08, 1, 3); break;
      case 'stomp': s.cry('stomp', e.at); fx.burst(e.at, 14, 0x9a8f78, 4, 0.12, 0.9); break;
      case 'roar': s.cry('roarAt', e.at); break;
      case 'sight': {
        const lines = this.chapter.story.sights?.[e.id];
        // What the player has stopped for is spoken at once; the rest waits for its turn.
        if (lines) this.hud.say(lines, this.level.sights.find((o) => o.id === e.id)!.y !== undefined);
        break;
      }
      case 'sealed': s.denied(); break;
      case 'box': s.mission(); s.mains(this.level.gate!); this.hud.toast('The gate has current'); break;
      case 'count': s.wail(this.level.gate!); break;
      case 'slam': if (w.escape) { s.slamGate(); this.shake = 1; fx.burst({ x: w.x, y: w.y + 2.5, z: w.z }, 90, 0x9a8f78, 5, 0.1, 2.4, 3); break; } s.slam(e.at); fx.burst(e.at, 40, 0x9a8f78, 7, 0.13, 1.1); this.shake = Math.max(this.shake, Math.max(0, 1 - Math.hypot(e.at.x - w.x, e.at.z - w.z) / 18)); break;
      case 'dry': s.dry(w.weapon); break;
      case 'reload': s.reload(w.weapon); break;
      case 'throw': s.throwBolt(); this.weapon.thrown(); break;
      case 'jump': if (!w.act?.changed) s.jump(); break;
      case 'touchdown':
        if (w.act?.changed) { if (this.level.inside?.roomAt(w.x, w.z)?.water) s.splash(); break; }
        s.step(); s.touchdown(); this.shake = Math.max(this.shake, 0.3); fx.burst({ x: w.x, y: w.y + 0.1, z: w.z }, 8, 0x9a8f78, 2, 0.08, 0.6, 5); if (this.level.inside?.roomAt(w.x, w.z)?.water) s.splash(); break;
      case 'climb': s.rung(); this.shake = Math.max(this.shake, 0.15); break;
      case 'fall': s.throwBolt(); break;
      case 'landed':
        s.land();
        if (this.level.inside?.roomAt(w.x, w.z)?.water) s.splash();
        this.shake = 1;
        fx.burst({ x: w.x, y: w.y + 0.3, z: w.z }, 60, 0x9a8f78, 6, 0.12, 1.2, 6, { x: 0, y: 2, z: 0 });
        break;
      case 'button': if (this.level.inside?.plan.out) s.sluice(); else s.button(); s.mission(1.9); this.hud.toast(this.chapter.story.artefact.toast); this.shake = 0.8; break;
      case 'splash': s.splash(e.at); fx.burst({ ...e.at, y: e.at.y - 1 }, 26, 0x5a6a50, 4, 0.08, 0.8, 9, { x: 0, y: 3, z: 0 }); break;
      case 'gurgle': s.cry('gurgle', e.at); break;
      case 'step': this.stepped(); this.second(); break;
      case 'hurt': s.hurt(); this.hurt = 1; this.shake = 0.8; break;
      case 'clink': s.clink(e.at); fx.burst(e.at, 3, 0xffd080, 1.2, 0.03, 0.3); break;
      case 'anomalyFire': s.anomalyFire(e.kind, e.at); break;
      case 'discharge':
        s.discharge(e.at);
        fx.arc(e.struck.length ? [e.at, ...e.struck] : [e.at, { ...e.at, y: e.at.y + 3 }], this.camera.position);
        fx.burst(e.at, 40, 0x9ad0ff, 8, 0.045, 0.6, 7);
        fx.flash(e.at, 0x8ac4ff, 130);
        this.shake = Math.max(this.shake, this.near(e.at, 14));
        break;
      case 'jet':
        s.jet(e.at);
        fx.burst(e.at, 40, 0xff8a30, 6, 0.06, 1, -2, { x: 0, y: 7, z: 0 });
        this.shake = Math.max(this.shake, 0.7 * this.near(e.at, 12));
        break;
      case 'launch':
        s.launch(e.at);
        fx.burst(e.at, 50, 0x9a8f78, 4, 0.1, 1.2, 9, { x: 0, y: 9, z: 0 });
        this.shake = Math.max(this.shake, e.player ? 1 : 0.6 * this.near(e.at, 12));
        break;
      case 'detected': {
        const text = e.kind !== 'slip' && this.known.has(e.kind) ? ANOMALY_NOTES[e.kind].name : e.again ? '' : WARNING;
        if (!e.again) s.warning();
        if (text) this.hud.say([{ who: 'SUIT', clear: true, text }], true);
        break;
      }
      // Nobody needs a warning of what lies behind them.
      case 'undetected': this.unwarn(); break;
      case 'silenced': s.clink(e.at); s.act('static', e.at); fx.burst(e.at, 26, 0xffb347, 4, 0.03, 0.6, 7); break;
      case 'caught':
      case 'shown':
        // Whoever does not get out of it alive has nothing to tell.
        if (this.known.has(e.kind) || w.status !== 'playing') break;
        this.known.add(e.kind);
        this.onKnown();
        this.unwarn();
        this.hud.say([{ who: 'SUIT', clear: true, text: ANOMALY_NOTES[e.kind].note }], true);
        break;
      case 'anomalyCrush':
        s.anomalyCrush(e.at);
        fx.burst(e.at, 45, 0x9a8f78, 9, 0.1, 0.9, 7);
        this.shake = Math.max(this.shake, 0.9 * Math.max(0, 1 - Math.hypot(e.at.x - w.x, e.at.z - w.z) / 16));
        break;
      case 'alert': s.cry('alert', e.at); break;
      case 'growl': s.cry('growl', e.at, e.kind); break;
      case 'howl': s.cry('howl', e.at); break;
      case 'bark': s.cry('bark', e.at); break;
      case 'yelp': s.cry('yelp', e.at); break;
      case 'wail': s.cry('wail', e.at); break;
      case 'siren': s.siren(this.level.source.night!.siren); break;
      case 'flash': s.explosion(); this.shake = 0.5; this.scenery.flash(); break;
      case 'night': s.explosion(); this.shake = 1; this.scenery.flash(); break;
      case 'day': s.dawn(); break;
      case 'creak': s.cry('creak', e.at); break;
      case 'monsterHurt': s.cry('monsterHurt', e.at, e.kind); break;
      case 'monsterDead': s.cry('monsterDead', e.at, e.kind); fx.burst(e.at, 26, 0x3a1c14, 4, 0.1, 1); break;
      case 'pickup': s.pickup(); this.hud.toast(w.events.flatMap((o) => o.type === 'pickup' ? [PICKED[o.kind]] : []).join('   ')); if (e.kind === 'gvozd' || e.kind === 'kuvalda' || e.kind === 'groza' || e.kind === 'samovar' || e.kind === 'skatert') this.log(e.kind, WEAPON_NOTES[e.kind]); break;
      case 'healed': s.treat(); this.hud.toast(`Medkit used, ${w.suit.kits} left`); break;
      case 'search': s.search(e.empty); if (e.empty) this.hud.toast('Nothing left in here'); break;
      case 'note': {
        const note = this.level.notes[e.index];
        s.pickup();
        this.hud.say([{ who: note.title.toUpperCase(), text: note.text, read: true }], true);
        break;
      }
      case 'switch': case 'task': case 'gate': case 'surge': {
        if (e.type === 'task') s.task(0.5);
        const { toast, shake } = this.works!.react(e, w);
        if (toast) this.hud.toast(toast);
        this.shake = Math.max(this.shake, shake);
        break;
      }
      case 'beacon': {
        const { x, z, y } = w.beacons[e.index], { name } = this.level.beacons[e.index], { beacon } = this.chapter.story;
        if (beacon) s.valve({ x, z }); else this.scenery.flash();
        if (w.tuned === w.beacons.length) s.mission(0.6); else s.task(0.4);
        fx.burst({ x, y: y + 1.6, z }, 30, beacon ? 0x9ab0a0 : 0xffd890, 4, 0.06, 0.9);
        this.hud.toast(beacon ? beacon.toast(name, w.tuned, w.beacons.length) : `Post ${e.index + 1}, ${name}: ${w.tuned} of ${w.beacons.length} posts are listening`);
        break;
      }
      case 'device':
        if (e.id === 'boots') { s.wipe(); fx.burst({ x: w.x, y: w.y + 0.08, z: w.z }, 26, 0x6a5a44, 1.4, 0.06, 0.9, 4); this.shake = Math.max(this.shake, 0.12); this.hud.toast('Boots wiped. Something clinks in the kitchen', 4); const tin = w.stashes.at(-1)!; s.clink(tin, 1.5); }
        this.south?.react(e.id, w); break;
      case 'hoist': this.south?.react('hoist', w); break;
      case 'trolley':
        if (e.what === 'on') { s.breaker({ x: w.x, z: w.z }); this.hud.toast('Back to brake, forward to go on'); }
        else if (e.what === 'off') s.touchdown();
        else if (e.what === 'gripped') { s.lid(1.2); this.shake = 1; this.hud.toast('Something holds the wheels'); }
        else if (e.what === 'freed') { s.points({ x: w.x, z: w.z }); this.hud.toast('The wheels are free'); }
        else { s.slam({ x: w.x, z: w.z }); this.shake = 0.9; }
        break;
      case 'fold': {
        s.fold(e.gone.length > 0);
        this.weapon.shot();
        fx.shot(this.weapon.muzzle(this.camera), [e.to]);
        for (const p of e.gone) { this.flinch(p); fx.burst(p, 40, 0xdfeaff, 5, 0.06, 0.5, -2); }
        break;
      }
      case 'say': this.hud.say(e.lines, true); break;
      case 'cue': s.act(e.name, e.at); this.shake = Math.max(this.shake, Math.min(2.4, this.view!.cue(e.name, e.at))); break;
      case 'tracer': s.impact(e.from); fx.shot(e.from, [e.to]); break;
      case 'talk': {
        const ghost = this.level.inside!.plan.ghosts[e.index], { hint, to } = (w.artefact.taken && ghost.after) || ghost, text = e.asked ? hint : ghost.hail, [x, z] = ghost.at;
        if (!this.voices.volume) s.murmur({ x, z });
        if (e.asked) this.trailUntil = this.time + 12;
        this.shift!.point(e.index, to, this.time + (e.asked ? 7 : 3 + (ghost.hail.length + hint.length) * 0.06));
        for (const line of e.asked ? [text] : [hint, text]) this.hud.answer({ who: 'NIGHT SHIFT', clear: true, text: line });
        break;
      }
      case 'lost': this.hud.toast('Follow the small lights'); break;
      case 'artefact': s.mission(); this.hud.toast(this.chapter.story.artefact.toast); this.scenery.flash(); break;
      case 'checkpoint': s.checkpoint(); this.hud.toast('Checkpoint reached'); break;
      case 'doorLocked': s.denied(); this.hud.toast(this.chapter.story.doorLocked); break;
      case 'doorOpen': if (this.level.source.drain) s.lid(RULES.lid, w.door); else if (!this.level.inside?.plan.out) s.door(w.door); break;
      case 'dead': case 'won': s.end(e.type === 'won' && this.level.source.act !== 'end'); this.onEnd(e.type === 'won'); break;
    }
  }

  /** Half a tonne of steel comes down on one foot. */
  private stepped(): void {
    const w = this.world, s = this.sound, room = this.level.inside?.roomAt(w.x, w.z), wet = !!room?.water, hard = w.sprinting ? 1 : 0.7;
    this.stepSide *= -1;
    if (wet) s.wade();
    if (w.act?.changed) return;
    if (!wet) s.step(hard, this.stepSide, !!this.level.inside);
    this.trod = 0;
    this.weight = hard;
    this.shake = Math.max(this.shake, hard * 0.24);
    if (wet || w.act) return;
    // Dust jumps up around the boot.
    const side = this.stepSide * 0.24, ahead = 0.5, sin = Math.sin(w.yaw), cos = Math.cos(w.yaw);
    this.effects.burst({ x: w.x + cos * side - sin * ahead, y: w.y + 0.06, z: w.z - sin * side - cos * ahead }, w.sprinting ? 7 : 4, 0x8a7f6a, 1.5, 0.05, 0.55, 4);
  }

  /** Behind the back of whoever walks down the long tunnel, somebody keeps in step. */
  private second(): void {
    const w = this.world, { echo } = this.level.source;
    if (echo && w.x > echo[0] && w.x < echo[1]) this.sound.second({ x: w.x + Math.sin(w.yaw) * 5, z: w.z + Math.cos(w.yaw) * 5 });
  }

  /** The creature that was hit at this place shows it. */
  private flinch(at: { x: number; z: number }): void {
    this.hud.hit();
    const { monsters } = this.world, far = (m: { x: number; z: number }) => Math.hypot(m.x - at.x, m.z - at.z);
    if (monsters.length) this.creatures.get(monsters.reduce((a, b) => (far(a) < far(b) ? a : b)).id)?.hit();
  }

  /** What one of the six does, heard and seen. */
  private befriend({ who, what, at, n = 0, said: id }: Extract<GameEvent, { type: 'friend' }>): void {
    const w = this.world, s = this.sound, fx = this.effects, near = Math.max(0, 1 - Math.hypot(at.x - w.x, at.z - w.z) / 18);
    s.friend(what === 'looms' ? { oksana: 'roots', marko: 'pulse', taras: 'wall', nina: 'winder' }[who as string] ?? what : what === 'lit' ? 'flash' : what, at);
    if (what === 'looms' && who === 'taras') fx.burst({ ...at, y: at.y + 0.6 }, 45, 0xa89a84, 2.2, 0.07, 1.4, 3);
    if (what === 'looms') this.shake = Math.max(this.shake, who === 'marko' ? 0.7 : 0.35);
    if (what === 'lit') fx.flash(at, 0xffffff, this.calm ? 25 : 120);
    // Sapper taps on the steel, too.
    if (id === 'M2b') s.friend('knocks', { x: w.x, z: w.z });
    const said = reply(who, what, n, id);
    if (said) this.hud.converse(said);
    if (what === 'missed') { s.tap(0.4); this.hud.nudge(); }
    if (what === 'weak') this.hud.toast('Not enough power. Stand still for a while');
    else if (what === 'picture') { fx.flash({ x: w.x, y: w.y + 1.6, z: w.z }, 0xffffff, this.calm ? 40 : 220); w.blinded = 0.45; }
    else if (what === 'power') fx.flash(at, 0x9ad0ff, 60);
    else if (what === 'freed') { fx.flash(at, 0xfff0d0, 90); fx.burst(at, 70, 0xffe6b0, 2.4, 0.045, 2.4, -1.2); this.helped.add(who); this.onLaid(); }
    if (what === 'root') { fx.burst(at, 16, 0x4a3524, 5, 0.09, 0.8); this.shake = Math.max(this.shake, 0.6 * near); }
    else if (what === 'pulse') { fx.flash(at, 0x9ad0ff, 90); this.shake = Math.max(this.shake, 0.5 * near); }
    else if (what === 'wall') { fx.burst({ ...at, y: at.y + 0.2 }, 40, 0x7a4a38, 6, 0.09, 0.9); this.shake = Math.max(this.shake, 0.5); }
    else if (what === 'rubble') { fx.burst({ ...at, y: at.y + 0.5 }, 45, 0x6a3324, 7, 0.14, 1.1); this.shake = Math.max(this.shake, 0.7 * near); }
    else if (what === 'flash') fx.flash(at, 0xffffff, this.calm ? 40 : 260);
    else if (what === 'gone') fx.burst(at, 24, 0x9a9a92, 2, 0.1, 1, -1);
    else if (what === 'tape') { fx.burst(at, 26, 0x4a3018, 4, 0.05, 1.2, 4); this.hud.toast('The voice has stopped'); }
    else if (what === 'crackle') fx.burst(at, 5, 0xffd080, 2.5, 0.03, 0.3);
    else if (what === 'spilt') fx.burst(at, 14, 0xb8d8c8, 3, 0.05, 0.7);
    else if (what === 'dark') this.hud.toast('He has put out your lamp', 1.6);
    else if (what === 'rest') { this.laid.add(who); this.onLaid(); }
  }

  /** How bright the headlamp is while somebody wants it dark. */
  private dimmed = 1;
  /** 1 while the weapon hangs at the side, because something else is in the hands. */
  private stowed = 0;
  /** As long as one of the six only stands there, they can be heard from afar. */
  private attend(dt: number): void {
    const w = this.world, m = friendOf(w);
    if (!m || m.state === 'dead' || m.bond!.roused >= 0 || m.bond!.talks || (m.kind === 'marko' && (m.bond!.aid >= 0 || m.bond!.act !== '')) || w.distance(m) > 32 || (this.hush -= dt) > 0) return;
    this.heard++;
    const at = { x: m.x, y: m.y + 1.4, z: m.z };
    if (m.kind === 'marko') { this.sound.friend('tap', at); this.hush = this.heard % 10 ? 0.42 : 2.4; }
    else if (m.kind === 'doctor') { this.sound.friend('reel', at); if (this.heard % 3 === 0) this.sound.murmur(at); this.hush = 1.3; }
    else if (m.kind === 'nina') { this.sound.friend('winder', at); this.hush = 3.4; }
    else if (m.kind === 'taras') { this.sound.friend('grit', at); this.hush = 3; }
    else if (m.kind === 'oksana') { this.sound.friend('watch', at); this.hush = 1; }
    else { this.sound.friend('breath', at); this.hush = 3.6; }
  }

  /** Roots, waves and walls. */
  private drawHazards(): void {
    const w = this.world, seen = new Set<number>(), show = (id: number, make: () => { root: THREE.Object3D; update: () => void }) => {
      seen.add(id);
      let view = this.hazards.get(id);
      if (!view) { this.hazards.set(id, (view = make())); this.scene.add(view.root); }
      view.update();
    };
    for (const h of w.hazards) show(h.id, () => { const v = h.kind === 'root' ? new RootView() : new RingView(); return { root: v.root, update: () => v.update(h) }; });
    for (const wall of w.walls) show(wall.id, () => { const v = new WallView(wall); return { root: v.root, update: () => v.update(wall) }; });
    for (const [id, { root }] of this.hazards) if (!seen.has(id)) { this.scene.remove(root); this.hazards.delete(id); }
  }

  /** Everything that flies, besides bolts. */
  private drawThrown(dt: number): void {
    const w = this.world, t = this.time, seen = new Set<number>();
    for (const j of w.jars) {
      seen.add(j.id);
      let view = this.thrown.get(j.id);
      if (view && !!view.open !== j.open) { this.scene.remove(view.root); view = undefined; }
      if (!view) {
        if (j.open) {
          const { fuse } = ANOMALIES.crush, anomaly = { kind: 'crush' as const, x: j.x, z: j.z, y: j.y, state: 'firing' as const, timer: fuse }, bent = new CrushView();
          bent.root.position.set(j.x, j.y - 1.6, j.z);
          bent.root.scale.setScalar(1.7);
          view = { root: bent.root, open: true, update: (time, step) => { anomaly.timer = (j.timer / JAR.open) * fuse; bent.update(anomaly, step, time, this.camera.position.clone().sub(bent.root.position)); } };
        } else { const { root, update } = jarModel(); view = { root, update }; }
        this.thrown.set(j.id, view);
        this.scene.add(view.root);
      }
      if (!j.open) { view.root.position.set(j.x, j.y, j.z); view.root.rotation.set(t * 9, 0, t * 5); }
      view.update!(t, dt);
    }
    for (const p of w.spits) {
      seen.add(p.id);
      let view = this.thrown.get(p.id);
      if (!view) {
        view = { root: new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 2), glow(0x7ab818, 0.9)) };
        this.thrown.set(p.id, view);
        this.scene.add(view.root);
      }
      view.root.position.set(p.x, p.y, p.z);
      const wobble = Math.sin(t * 30 + p.id) * 0.25;
      view.root.scale.set(1 + wobble, 1 - wobble, 1 + wobble * 0.5);
      if (Math.random() < dt * 25) this.effects.burst(p, 1, 0x9adf20, 0.5, 0.045, 0.5, 6);
    }
    for (const [id, { root }] of this.thrown) if (!seen.has(id)) { this.scene.remove(root); this.thrown.delete(id); }
  }

  /** Shadows are drawn only around the player, and again only after some walking. */
  private moveSun(x: number, z: number): void {
    if (this.level.inside) return;
    const { position, target } = this.sun, plan = this.level.source.night, night = !!plan && this.uncovered;
    // At night the light is the reactor's, so its direction changes with every step.
    if (Math.hypot(target.position.x - x, target.position.z - z) < (night ? 1.5 : 14) && position.y > 1 && this.sun.userData.night === night) return;
    this.sun.userData.night = night;
    target.position.set(x, 0, z);
    position.set(x - 62, 120, z + 150);
    if (plan) position.set(x - 74, 143, z + 179);
    if (night) {
      const from = new THREE.Vector3(plan.at[0] - x, plan.y, plan.at[1] - z).normalize().multiplyScalar(230);
      position.set(x + from.x, from.y, z + from.z);
    } else {
      // Moving by whole dots of the shadow picture keeps every edge where it was, so shadows do not jump on the walls.
      const dot = (this.sun.shadow.camera.right * 2) / this.sun.shadow.mapSize.x, back = position.clone().sub(target.position).normalize();
      const aside = new THREE.Vector3(0, 1, 0).cross(back).normalize(), shift = new THREE.Vector3();
      for (const way of [aside, back.clone().cross(aside)]) { const d = target.position.dot(way); shift.addScaledVector(way, Math.round(d / dot) * dot - d); }
      target.position.add(shift);
      position.add(shift);
    }
    this.sun.updateMatrixWorld();
    target.updateMatrixWorld();
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Turns the day into the night of the accident, and back. */
  private nightfall(dt: number): void {
    const w = this.world, { night, act } = w, { tasks } = this.level.source;
    if (act) {
      this.dark += (act.dark - this.dark) * Math.min(1, dt * 2.6);
      this.scenery.dark = this.dark;
      this.city.night!(this.dark);
      return;
    }
    if (tasks) {
      // Old tubes flicker before they hold. Eyes that are no longer quite human take a while to notice the dark.
      const lit = +!!tasks.lit?.(w), shown = this.dark + (lit - this.dark) * Math.min(1, dt * (this.calm ? 1.2 : 2.6)), flicker = lit && shown < 0.94 && !this.calm && Math.sin(this.time * 47) > 0.55 ? 0.25 : 1;
      this.dark = shown;
      // After the bang all of them are out at once, and come back one by one.
      const out = blackout(w);
      this.out = out ? 1 : Math.max(0, this.out - dt * 0.8);
      // Before it, they burn brighter than they should.
      const left = surging(w) ? 1 + 0.55 * Math.max(0, since(w, 'surge')) : 1 - this.out * 0.97;
      this.city.night!(shown * flicker, left);
      this.sight += ((tasks.sight?.(w) ?? 0) - this.sight) * Math.min(1, dt * 0.22);
      const deep = this.works!.depth, fog = this.scene.fog as THREE.FogExp2;
      this.sky.intensity = (0.32 + this.sight * 1.9) * Math.min(1.6, left);
      fog.color.setHex(this.level.source.haze!).lerp(GREEN, deep * 0.8);
      fog.density = 0.0135 + deep * 0.09;
    }
    if (!night) return;
    // The night shows through before it comes.
    const hint = night.phase === 'siren' && !this.calm ? 0.16 * (1 - Math.cos(this.time * 4)) * (1 - night.timer / this.level.source.night!.siren) : 0;
    this.dark += ((w.dark ? 1 : hint) - this.dark) * Math.min(1, dt * (w.dark && !this.calm ? 9 : 2.4));
    if (this.level.inside) {
      this.scenery.dark = this.dark;
      this.city.night!(this.dark);
      return;
    }
    const k = this.dark, mix = (a: number, b: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);
    const open = k > 0.5;
    if (open !== this.uncovered) { this.uncovered = open; this.city.uncover(open); }
    this.scenery.dark = k;
    (this.scene.fog as THREE.FogExp2).color.copy(mix(this.level.source.haze ?? 0x5a472a, 0x0c1620));
    this.sky.color.copy(mix(0xa99a78, 0x35506a));
    this.sky.groundColor.copy(mix(0x4a4030, 0x2a2622));
    this.sky.intensity = 1.5 + k * 1.1;
    this.sun.color.set(open ? 0xbfe0ff : 0xffa860);
    // The light changes its place in the middle, while it is at its weakest.
    this.sun.intensity = Math.abs(k - 0.5) * 2 * (open ? 6 : 3);
    // Under the dome there is no sun by day, only the lamps of the hall.
    const under = !!this.level.source.plant && !open && inDome(w.x, w.z);
    this.roofed += ((under ? 1 : 0) - this.roofed) * Math.min(1, dt * 3);
    if (!open) { this.sun.intensity *= 1 - this.roofed * 0.88; this.sky.color.lerp(new THREE.Color(0x9fb0b4), this.roofed * 0.7); (this.scene.fog as THREE.FogExp2).color.lerp(new THREE.Color(0x1b1f1f), this.roofed); }
  }

  /** On the bridge the day turns into that night for a few moments, and back. */
  private displaced(dt: number): void {
    const { slip, world: w } = this;
    if (!slip) return;
    slip.update(w, dt, this.time, this.camera.position, this.renderer.domElement.height, this.calm);
    const k = slip.shown;
    const fog = this.scene.fog as THREE.FogExp2;
    this.scenery.dark = k;
    fog.color.lerp(NIGHT, k);
    this.sun.intensity *= 1 - k;
    this.sky.color.lerp(MOONLIT, k);
    this.sky.intensity = 1.5 - k * 0.5;
    if (k > 0.5 && Math.random() < dt * 0.5) this.sound.murmur(slip.near(w));
  }

  /** How far to bend down here, in metres: barriers hang lower than the helmet. */
  private stoop(): number {
    const { x, z } = this.world;
    for (const [a, b] of this.level.source.barriers ?? []) {
      const [px, pz] = nearestOn(a, b, x, z);
      if (Math.hypot(px - x, pz - z) < 1.7) return RULES.eye - BAR + 0.3;
    }
    return 0;
  }

  /** On the way out the light turns yellow, and the cloud colours everything it reaches. */
  private weather(dt: number): void {
    const w = this.world, { alarm } = this;
    if (!alarm) return;
    alarm.update(w, this.time, this.renderer.domElement.height);
    this.yellow += ((w.sealed ? 1 : 0) - this.yellow) * Math.min(1, dt * 0.12);
    const deep = alarm.depth, k = this.yellow, fog = this.scene.fog as THREE.FogExp2;
    this.scenery.yellow = k;
    fog.color.setHex(this.level.source.haze ?? 0x5a472a).lerp(YELLOW, k * 0.8).lerp(GREEN, deep);
    fog.density = HAZE + k * 0.0008 + deep * 0.05;
    this.sun.color.setHex(0xffa860).lerp(SUNLIT, k);
    this.sun.intensity = 3 * (1 - deep * 0.7);
    this.sky.color.setHex(0xa99a78).lerp(YELLOW, k * 0.45).lerp(GREEN, deep * 0.6);
  }

  private draw(dt: number): void {
    const w = this.world, t = this.time, cam = this.camera;
    this.nightfall(dt);
    this.weather(dt);
    this.displaced(dt);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.hurt = Math.max(0, this.hurt - dt * 1.8);
    const shake = this.calm ? 0 : this.shake * this.shake * 0.06;
    // Every step presses the whole armour down, and it leans over the foot it stands on.
    this.trod += dt;
    const dip = this.calm || w.airborne ? 0 : -tread(this.trod, 0.08) * this.weight * 0.075, lean = this.calm || w.act?.changed ? 0 : Math.sin(w.gait * Math.PI) * Math.min(1, w.speed / 5);
    const dead = w.status === 'dead' ? 1 : 0;
    const deadMix = this.post.uniforms.dead;
    deadMix.value += (dead - deadMix.value) * Math.min(1, dt * 2);
    // Until the player lands, the opening holds the camera.
    const flying = this.intro && (this.intro.time > 0 || this.waiting || this.intro === this.flight) ? this.intro : null;
    // Down through the manhole, or up the ladder, while the picture turns black.
    if (w.status === 'won' && this.chapter.flows) this.leaving = Math.min(1.4, this.leaving + dt);
    const gone = this.leaving ** 2 * (this.level.source.drain ? -0.6 : 0.8), over = this.leaving / 1.4;
    // Behind the factory gate there is nothing to climb into; the picture only goes black.
    const [ex, ez] = w.escape || w.ending ? [w.x, w.z] : [w.exit.x, w.exit.z], sinks = w.escape || w.ending || this.level.inside?.plan.leads === 'on' ? 0 : gone * (this.level.inside?.plan.leads === 'down' ? -0.8 : 1);
    this.ducked += (this.stoop() - this.ducked) * Math.min(1, dt * 9);
    if (!flying) cam.position.set(w.x + (ex - w.x) * over, w.y + RULES.eye - this.ducked - deadMix.value * 1.4 + sinks + dip, w.z + (ez - w.z) * over);
    if (!flying) cam.rotation.set(
      w.pitch + dip * 0.09 + Math.sign(sinks) * Math.min(0.7, this.leaving * 0.7) + (Math.random() - 0.5) * shake,
      w.yaw + (Math.random() - 0.5) * shake,
      -lean * 0.007 + deadMix.value * 0.6, 'YXZ',
    );
    cam.updateMatrixWorld();

    // The headlamp flickers when the electronics are disturbed.
    this.headlamp.position.copy(cam.position);
    this.headlamp.target.position.copy(cam.getWorldDirection(new THREE.Vector3())).add(cam.position);
    const flicker = !this.calm && Math.random() < w.interference * 0.25 ? 0.35 : 1;
    // So close to the lid of a manhole the full beam would only show a white disc.
    const near = flying && this.lid ? 0.16 + 0.84 * (flying.lid ?? 1) : 1;
    // Nina takes her pictures in the dark: the lamp grows weak, and her flash is what one sees by.
    const subject = posing(w) ? friendOf(w)! : null, lit = subject ? flashed(subject) : 0;
    this.dimmed += ((subject ? 0.16 : 1) - this.dimmed) * Math.min(1, dt * (subject ? 3 : 9));
    if (lit) this.effects.glare({ x: subject!.x - Math.sin(subject!.yaw) * 1.5, y: subject!.y + 1.2, z: subject!.z - Math.cos(subject!.yaw) * 1.5 }, 2 + 9 * lit);
    this.headlamp.intensity = w.lamp && !(this.view?.unlit && w.act?.film) && (!flying || flying.suitOn) ? 34 * flicker * near * this.dimmed : 0;

    // Another floor of the plant is never in sight.
    const { inside } = this.level, floor = inside?.roomAt(w.x, w.z)?.storey;
    const { houses } = this.level;
    // In the houses of the city, a thing two floors up or down cannot be in sight either.
    const away = (p: { x: number; z: number; y?: number }) => (inside ? inside.roomAt(p.x, p.z)?.storey !== floor
      : !!houses && p.y !== undefined && Math.abs(p.y - w.y) > 6 && houses.some((h) => within(h, ...h.local(p.x, p.z))));
    for (const m of w.monsters) {
      const view = this.creature(m);
      view.update(m, dt, t, m.kind === 'hag' && m.mood ? w.known > 0 && w.known < 6 : (m.kind === 'hag' ? w.risen(m) : w.dark) || !!w.act);
      // The opening brings its own creatures.
      if (flying || w.distance(m) > SEEN || away(m) || !AidView.stays(m)) view.root.visible = false;
      else if (m.state !== 'dead' || m.bond) view.root.visible = true;
      view.far(w.distance(m) > FINE);
    }
    this.guide?.update(t, dt, w.led && !!inside?.plan.ghosts.length, w.led && (t < this.trailUntil || w.lost > RULES.lost), () => w.way());
    this.shift?.update(t, dt, w, this.dark, away);
    this.anomalies.update(w, dt, t, cam.position, (a) => w.distance(a) < SEEN && !away(a));
    this.stations.update(w, dt, t, this.radio, SEEN, this.anomalies.bends, LENSES, this.calm);
    this.murmur(dt);
    for (const s of w.stashes) {
      // The body of a creature is there already.
      if (s.body !== undefined) continue;
      const view = this.stash(s);
      view.root.visible = w.distance(s) < SMALL && !away(s);
      if (view.root.visible) view.update(s, dt);
    }
    const seen = new Set<number>();
    for (const b of w.bolts) {
      let mesh = this.bolts.get(b.id);
      if (!mesh) {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 6), new THREE.MeshBasicMaterial({ color: 0xffe6b0 }));
        this.bolts.set(b.id, mesh);
        this.scene.add(mesh);
      }
      seen.add(b.id);
      mesh.position.set(b.x, b.y, b.z);
      if (b.vx || b.vz) mesh.rotation.set(t * 14, t * 9, 0);
    }
    this.drawThrown(dt);
    this.drawHazards();
    this.aid?.update(w, t, cam.position);
    for (const [id, mesh] of this.bolts) if (!seen.has(id)) { this.scene.remove(mesh); this.bolts.delete(id); }

    this.artefact.position.set(w.artefact.x, w.terrain.floorAt(w.artefact.x, w.artefact.z) + 1.15 + Math.sin(t * 1.4) * 0.12, w.artefact.z);
    this.artefact.rotation.set(t * 0.5, t * 0.8, 0);
    this.artefact.scale.setScalar(w.artefact.taken || w.hidden ? 0.0001 : 1);
    this.artefactLight.intensity = w.artefact.taken || w.hidden ? 0 : 6 + Math.sin(t * 3) * 2;
    const next = w.beacons.findIndex((b) => !b.on);
    this.posts.forEach((p, i) => {
      const b = w.beacons[i], d = w.distance(b);
      p.root.visible = d < SEEN && !away(b);
      if (p.root.visible) p.update(b.on, i === next, t, d);
    });
    // The lamp of the artefact is free until all the posts are on, and lights the next one.
    if (next >= 0) {
      const { x, y, z } = w.beacons[next];
      this.artefactLight.position.set(x, y + 2.2, z);
      this.artefactLight.intensity = 3 + 3 * Math.max(0, Math.sin(t * 3.4));
    } else this.artefactLight.position.copy(this.artefact.position);
    this.works?.update(w, dt, t, cam.position, this.artefactLight);
    if (this.south) {
      this.south.update(w, dt, t, cam.position);
      // High above the ground there is less dust in the air.
      if (this.level.source.south === 'duga') (this.scene.fog as THREE.FogExp2).density = HAZE - 0.0019 * Math.min(1, Math.max(0, w.y - this.level.ground.at(w.x, w.z)) / 120);
      // Out of a hatch the daylight reaches the player.
      if (inside) { const out = this.south.outside; this.sun.intensity = out ? 3 : 0; this.sun.position.set(w.x - 62, 120, w.z + 150); this.sun.target.position.set(w.x, 0, w.z); this.sun.target.updateMatrixWorld(); this.sky.intensity = out ? 1.5 : 0.32; (this.scene.fog as THREE.FogExp2).density = out ? 0.0044 : this.level.source.south === 'five' && w.z < 30 ? 0.0055 : 0.0135; }
    }
    this.door.position.y = w.level.door.base + w.door.open * 3.3;
    if (this.lid) poseLid(this.lid, this.level.source.drain ? w.door.open : flying?.lid ?? 1);
    this.drained += Math.max(-dt, Math.min(dt * 0.14, w.door.open - this.drained));
    this.city.drain?.(this.drained * this.drained * (3 - 2 * this.drained));

    const fog = this.scene.fog as THREE.FogExp2, { source } = this.level;
    beyond.on = source.dome ? 1 - (this.alarm?.depth ?? 0) : 0;
    if (source.dome) {
      beyond.way.set(source.reactor[0] - cam.position.x, source.reactor[1] - cam.position.z).normalize();
      beyond.dark = this.scenery.dark; beyond.yellow = this.scenery.yellow ?? 0;
    }
    // The haze lies on the ground. From high above it would hide the town, and it thickens again on the way down.
    const high = source.dome && this.intro ? THREE.MathUtils.smoothstep(cam.position.y - this.level.ground.at(cam.position.x, cam.position.z), 2, 40) : 0;
    fog.density *= 1 - high * (this.touch ? 0.47 : 0.62);
    this.scenery.still = this.intro instanceof Briefing;
    // The road is whole until the suit hits it.
    if (this.crater) this.crater.visible = !this.intro || (this.intro === this.flight && !!this.flight?.landed);
    this.scenery.update(t, cam.position);
    this.effects.update(dt);
    this.view?.update(dt, t, cam);
    this.weapon.update(w, dt, !!this.level.inside || w.terrain.inStairwell(w.x, w.z));
    const { x, z } = flying ? flying.focus : w;
    this.grass?.update(x, z);
    // Through thinner haze more has to be drawn, or far buildings would come and go.
    this.city.update(cam.position.x, cam.position.z, t, cam.position.y, Math.min(this.touch ? REACH.phone : REACH.desk, Math.max(1, HAZE / fog.density)), { phone: this.touch, air: high ? 1 : 0 });
    this.moveSun(x, z);
    this.hud.helmet.sway(lean, dip);
    this.hud.helmet.shine(Math.min(1, Math.max(0, (this.weapon.light - 0.7) / 1.5)));
    this.stowed = Math.max(0, Math.min(1, this.stowed + (unarmed(w) ? 4 : -4) * dt));
    this.weapon.scene.position.y = -(flying ? flying.lowered : this.stowed) * 0.7;

    const u = this.post.uniforms;
    u.time.value = t % 1000;
    const noise = flying ? flying.noise : Math.max(w.interference, Math.min(0.9, this.burst), this.view?.noise ?? 0, this.slip?.noise ?? 0);
    u.noise.value = this.calm ? noise * 0.2 : noise;
    u.hurt.value = this.hurt * (this.calm ? 0.5 : 1);
    // The monster has no helmet and no readouts. Fog lies around its view, and closes in as its strength goes.
    const mist = w.act?.changed && !flying ? 2 - Math.max(0, Math.min(1, w.suit.health / 100)) : 0;
    u.fog.value += (mist - u.fog.value) * Math.min(1, dt * 2.5);
    u.drift.value = (t % 1000) * (this.calm ? 0.35 : 1);
    this.post.bend(flying ? [] : this.anomalies.bends, cam);
    this.view?.before?.(this.renderer, cam);
    this.renderer.setRenderTarget(this.post.target);
    this.renderer.clear();
    this.renderer.render(this.scene, cam);
    if (!dead && !this.leaving && !w.act && (!flying || flying.suitOn)) {
      if (BodyView.seen(cam.rotation.x) && (!flying || flying.lowered === 0)) {
        this.body.update(w, dt, cam, dip, this.weapon.light);
        this.renderer.clearDepth();
        this.body.render(this.renderer);
      }
      this.renderer.clearDepth();
      this.renderer.render(this.weapon.scene, this.weapon.camera);
    }
    this.post.show();
  }
}
