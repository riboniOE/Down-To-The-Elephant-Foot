import { fillScreen, watchScreen } from './fullscreen';
import { CHAPTERS, after, remembered } from './chapters';
import { Game } from './game';
import { fetchModels } from './render/library';
import { ANOMALIES, type AnomalyKind } from './sim/anomalies';
import { isFriend } from './sim/friends';
import { Touch } from './touch';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const menu = $('menu'), play = $<HTMLButtonElement>('play'), over = $<HTMLButtonElement>('over'), other = $<HTMLButtonElement>('other');
/** The published game goes through the chapters in order. Only the test version and `npm run dev` offer a list of them. */
const LIST = import.meta.env.MODE !== 'production';
const sensitivity = $<HTMLInputElement>('sensitivity'), calm = $<HTMLInputElement>('calm'), voices = $<HTMLInputElement>('voices'), music = $<HTMLInputElement>('music');

// Remembered between visits. Storage can be blocked, which must not stop the game.
const store = {
  get(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string): void { try { localStorage.setItem(key, value); } catch { /* Not remembered. */ } },
};
/** Number of the chapter that is being played. */
let current = remembered(store.get('place'), store.get('chapter'));

play.disabled = true;
play.textContent = 'Loading';
// Without the real models the game draws everything by code, so a slow line only costs their looks.
await fetchModels(12);
play.disabled = false;

let game: Game;
try {
  // Whatever chapter comes next, the page opens above Pripyat. The land of that chapter is built when the player begins.
  game = new Game($<HTMLCanvasElement>('view'), CHAPTERS[0]);
  game.voices.open(CHAPTERS[current].id);
} catch (error) {
  $('message').textContent = 'This browser could not start 3D graphics (WebGL). Try a current Chrome, Safari or Firefox.';
  play.hidden = true;
  throw error;
}

// What the suit has learned about anomalies lasts until the game begins anew.
for (const kind of store.get('anomalies')?.split(',') ?? []) if (kind in ANOMALIES || kind === 'radio') game.known.add(kind as AnomalyKind | 'radio');
game.onKnown = () => store.set('anomalies', [...game.known].join());
// So does which of Vera's friends are at rest, and which were helped, and whose names have been told.
for (const kind of store.get('friends')?.split(',') ?? []) if (isFriend(kind)) game.laid.add(kind);
for (const kind of store.get('helped')?.split(',') ?? []) if (isFriend(kind)) game.helped.add(kind);
for (const kind of store.get('named')?.split(',') ?? []) if (isFriend(kind)) game.hud.known.add(kind);
game.hud.onKnown = () => store.set('named', [...game.hud.known].join());
game.onLaid = () => { store.set('friends', [...game.laid].join()); store.set('helped', [...game.helped].join()); };

const touch = new Touch(game.input);
const upright = matchMedia('(orientation: portrait)');

let playing = false;
/** Set when the run is over: where the next one begins. */
let next: 'opening' | 'start' | 'checkpoint' | 'chapter' | null = null;
/** The chapter that comes next, which depends on what the player did. */
let onward = -1;

function showChapters(): void {
  [...$('chapters').children].slice(0, CHAPTERS.length).forEach((b, i) => b.setAttribute('aria-pressed', String(i === current)));
}
/** Without the list, this is the way back to the first chapter. The first press only asks. */
function offerOver(sure = false): void {
  over.hidden = LIST || current === 0;
  over.dataset.sure = String(sure);
  over.textContent = sure ? 'Leave this chapter and start over? Press again' : 'Start over from chapter one';
}
/** The menu as it stands before a chapter begins. */
function offer(): void {
  const { title, story } = CHAPTERS[current];
  $('subtitle').textContent = title;
  $('message').textContent = story.opening;
  play.textContent = 'Enter the Zone';
  showChapters();
  offerOver();
  document.body.classList.toggle('waiting', game.waiting);
}
/** Changes to another chapter. Building its land takes a moment, so the button says so first. */
function choose(index: number): void {
  if (index === current || play.disabled) return;
  current = index;
  next = null;
  store.set('place', CHAPTERS[index].id);
  offer();
  if (game.waiting) { game.voices.open(CHAPTERS[index].id); return; }
  load(() => { play.textContent = 'Enter the Zone'; if (!touch.active) play.focus(); });
}
/** Builds the land of the chosen chapter. The picture stands still meanwhile. */
function load(then: () => void): void {
  play.disabled = true;
  play.textContent = 'Loading';
  setTimeout(() => {
    game.open(CHAPTERS[current]);
    play.disabled = false;
    document.body.classList.toggle('waiting', game.waiting);
    then();
  }, 60);
}
if (LIST) CHAPTERS.forEach(({ title }, i) => {
  const b = document.createElement('button');
  b.textContent = title;
  b.addEventListener('click', () => choose(i));
  $('chapters').append(b);
});
offer();

function openMenu(subtitle: string, message: string, button: string): void {
  playing = false;
  document.body.classList.remove('playing', 'waiting');
  touch.release();
  game.input.enabled = false;
  game.input.clear();
  $('subtitle').textContent = subtitle;
  $('message').textContent = message;
  play.textContent = button;
  offerOver();
  other.hidden = true;
  menu.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}

function resume(): void {
  if (next === 'chapter') { choose(onward); return; }
  // Sound, a full screen and the mouse are only given right after a press, so they come before the loading.
  game.sound.start();
  if (touch.active) void fillScreen();
  else void game.input.capture();
  if (game.chapter !== CHAPTERS[current]) { load(begin); return; }
  begin();
}
function begin(): void {
  if (next) { game.restart(next === 'checkpoint', next === 'opening'); next = null; }
  if (current === 0 && game.world.time === 0) { game.known.clear(); game.onKnown(); game.laid.clear(); game.helped.clear(); game.onLaid(); game.hud.known.clear(); game.hud.onKnown(); }
  menu.hidden = true;
  if (!game.intro) land();
  playing = true;
  document.body.classList.add('playing');
  play.blur();
}

/** The player has the controls from here on. */
function land(): void {
  game.hud.show(true);
  game.input.clear();
  game.input.enabled = true;
}
game.onLanded = land;

const seconds = (n: number) => new Promise<void>((done) => { setTimeout(done, n * 1000); });
/** Set while one chapter leads into the next. Calling it ends the reading time. */
let hurry: (() => void) | null = null;

/** From one chapter straight into the next: black, a few lines to read, and on with the same weapons. */
async function pass(): Promise<void> {
  const from = CHAPTERS[current], to = CHAPTERS[onward], box = $('passage'), { arms, suit } = game.world, locked = Boolean(document.pointerLockElement);
  const read = new Promise<void>((done) => { hurry = done; });
  await seconds(0.7);
  $('passageDone').textContent = `End of ${from.title}`;
  const done = (game.world.ending && from.story.endings?.[game.world.ending]) || from.story.ending;
  // What follows from the choice at the Foot has been said by then.
  const text = from.leads ? done : `${done}\n\n${to.story.opening}`;
  $('passageText').textContent = text;
  $('passageCount').textContent = tally();
  $('passageNext').textContent = 'Loading';
  box.hidden = false;
  void box.offsetWidth;
  box.classList.add('on');
  // The land is built once the screen is black, because the picture stands still meanwhile.
  await seconds(1);
  game.hud.show(false);
  current = onward;
  store.set('place', to.id);
  game.open(to, arms, suit.shield, suit.kits);
  offer();
  $('passageNext').textContent = `${touch.active ? 'Tap' : 'Enter'} to go on: ${to.title}`;
  await Promise.race([read, seconds(Math.max(5, text.split(' ').length / 2.8))]);
  hurry = null;
  next = null;
  // Whoever has looked away in the meantime finds the chapter waiting.
  if (document.hidden || (locked && !document.pointerLockElement)) { openMenu(to.title, 'The Zone waits.', 'Continue'); game.sound.pause(); }
  else { playing = true; document.body.classList.add('playing'); if (!game.intro) land(); }
  box.classList.remove('on');
  await seconds(0.9);
  if (!hurry) box.hidden = true;
}
$('passage').addEventListener('click', () => hurry?.());

function pause(): void {
  if (!playing) return;
  openMenu('Paused', 'The Zone waits.', 'Continue');
  game.sound.pause();
}

/** What the run has cost. */
function tally(): string {
  const { time, kills, suit } = game.world;
  return `Time ${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}, ${kills} creatures put down, dose ${Math.round(suit.rads)}.`;
}

game.onEnd = (won) => {
  onward = after(current, game.world.ending);
  const more = onward >= 0, { title, story, opening, flows, last } = CHAPTERS[current];
  next = won ? (more ? 'chapter' : opening ? 'opening' : 'start') : game.world.saved ? 'checkpoint' : 'start';
  playing = false;
  touch.release();
  game.input.enabled = false;
  if (won && flows) { void pass(); return; }
  const w = game.world;
  setTimeout(() => {
    game.hud.show(false);
    if (won && last) {
      game.hud.curtain();
      openMenu('The end', `${story.ending} ${tally()}`, 'Play this chapter again');
      other.hidden = false;
    } else if (won) openMenu(`End of ${title}`, `${(w.ending && story.endings?.[w.ending]) ?? story.ending} ${tally()}`, more ? 'Go on to the next chapter' : 'Play again');
    else openMenu('You stay in the Zone', w.lateBy && story.late ? story.late : w.suit.rads >= 100 ? 'The dose was too high. Do not linger where the counter screams.' : 'Your armour stands empty in the ash.', next === 'checkpoint' ? 'Continue from checkpoint' : 'Try again');
  }, won ? 900 : 2200);
};

/** Back to the room of the Foot, for those who want to see what the other choice does. */
other.addEventListener('click', () => {
  if (play.disabled) return;
  current = CHAPTERS.findIndex((c) => c.leads);
  store.set('place', CHAPTERS[current].id);
  offer();
  play.disabled = other.disabled = true;
  play.textContent = 'Loading';
  setTimeout(() => {
    game.open(CHAPTERS[current]);
    game.toFoot();
    play.disabled = other.disabled = false;
    next = null;
    resume();
  }, 60);
});
play.addEventListener('click', resume);
over.addEventListener('click', () => { if (over.dataset.sure === 'true') choose(0); else if (!play.disabled) offerOver(true); });
$('pause').addEventListener('click', pause);
$('fill').addEventListener('click', () => void fillScreen());
watchScreen();
$('introSkip').addEventListener('click', () => { if (playing) game.skipIntro(); });
touch.onChange = () => { game.touch = touch.active; };
touch.onChange();
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') pause();
  if (playing && game.intro && !e.repeat && (e.code === 'Enter' || e.code === 'Space')) {
    e.preventDefault();
    game.skipIntro();
  }
  if (hurry && !e.repeat && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); hurry(); }
  if (e.code === 'KeyM') game.sound.setMuted(!game.sound.muted);
});

sensitivity.value = store.get('sensitivity') ?? '1';
voices.value = store.get('voices') ?? '1';
music.value = store.get('music') ?? '1';
calm.checked = (store.get('calm') ?? String(matchMedia('(prefers-reduced-motion: reduce)').matches)) === 'true';
const applyOptions = () => {
  game.input.sensitivity = Number(sensitivity.value);
  game.calm = calm.checked;
  game.voices.volume = Number(voices.value);
  store.set('sensitivity', sensitivity.value);
  store.set('voices', voices.value);
  game.sound.music.volume = Number(music.value);
  store.set('music', music.value);
  store.set('calm', String(calm.checked));
};
sensitivity.addEventListener('input', applyOptions);
voices.addEventListener('input', applyOptions);
music.addEventListener('input', applyOptions);
calm.addEventListener('change', applyOptions);
applyOptions();

let last = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  // Held upright, a phone shows a request to turn it, and the game waits.
  const waiting = touch.active && upright.matches;
  if (playing && waiting) touch.release();
  game.frame(dt, playing && !waiting);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// `vite build --mode trial` makes a test version that can begin farther on.
if (import.meta.env.MODE === 'trial') {
  void import('./shortcuts').then(({ addShortcuts }) => addShortcuts($('chapters'), () => game, (chapter = 'city') => {
    const to = CHAPTERS.findIndex((c) => c.id === chapter);
    if (game.chapter !== CHAPTERS[to]) { current = to; game.open(CHAPTERS[to]); offer(); }
    current = to;
    game.restart(false, false);
    next = null;
    resume();
  }));
}

// Lets tests and the browser console look inside a development build.
if (import.meta.env.DEV) {
  Object.assign(window, { game, touch, choose });
  void import('./shortcuts').then(({ meet, reveal, sitDown, tuneIn }) => Object.assign(window, { meet, reveal, sitDown, tuneIn }));
}
