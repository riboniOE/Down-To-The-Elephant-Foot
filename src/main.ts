import { fillScreen, watchScreen } from './fullscreen';
import { CHAPTERS } from './chapters';
import { Game } from './game';
import { Touch } from './touch';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const menu = $('menu'), play = $<HTMLButtonElement>('play');
const sensitivity = $<HTMLInputElement>('sensitivity'), calm = $<HTMLInputElement>('calm');

// Remembered between visits. Storage can be blocked, which must not stop the game.
const store = {
  get(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string): void { try { localStorage.setItem(key, value); } catch { /* Not remembered. */ } },
};
/** Number of the chapter that is being played. */
let current = CHAPTERS[Number(store.get('chapter'))] ? Number(store.get('chapter')) : 0;

let game: Game;
try {
  game = new Game($<HTMLCanvasElement>('view'), CHAPTERS[current]);
} catch (error) {
  $('message').textContent = 'This browser could not start 3D graphics (WebGL). Try a current Chrome, Safari or Firefox.';
  play.hidden = true;
  throw error;
}

const touch = new Touch(game.input);
const upright = matchMedia('(orientation: portrait)');

let playing = false;
/** Set when the run is over: where the next one begins. */
let next: 'opening' | 'start' | 'checkpoint' | 'chapter' | null = null;

function showChapters(): void {
  [...$('chapters').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === current)));
}
/** The menu as it stands before a chapter begins. */
function offer(): void {
  const { source, story } = CHAPTERS[current];
  $('subtitle').textContent = source.name;
  $('message').textContent = story.opening;
  play.textContent = 'Enter the Zone';
  showChapters();
}
/** Changes to another chapter. Building its land takes a moment, so the button says so first. */
function choose(index: number): void {
  if (index === current || play.disabled) return;
  current = index;
  next = null;
  store.set('chapter', String(index));
  offer();
  play.disabled = true;
  play.textContent = 'Loading';
  setTimeout(() => {
    game.open(CHAPTERS[index]);
    play.disabled = false;
    play.textContent = 'Enter the Zone';
    if (!touch.active) play.focus();
  }, 60);
}
CHAPTERS.forEach(({ source }, i) => {
  const b = document.createElement('button');
  b.textContent = source.name;
  b.addEventListener('click', () => choose(i));
  $('chapters').append(b);
});
offer();

function openMenu(subtitle: string, message: string, button: string): void {
  playing = false;
  document.body.classList.remove('playing');
  touch.release();
  game.input.enabled = false;
  game.input.clear();
  $('subtitle').textContent = subtitle;
  $('message').textContent = message;
  play.textContent = button;
  menu.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}

function resume(): void {
  if (next === 'chapter') { choose(current + 1); return; }
  if (next) { game.restart(next === 'checkpoint', next === 'opening'); next = null; }
  menu.hidden = true;
  game.sound.start();
  if (!game.intro) land();
  playing = true;
  document.body.classList.add('playing');
  play.blur();
  if (touch.active) void fillScreen();
  else void game.input.capture();
}

/** The player has the controls from here on. */
function land(): void {
  game.hud.show(true);
  game.input.clear();
  game.input.enabled = true;
}
game.onLanded = land;

function pause(): void {
  if (!playing) return;
  openMenu('Paused', 'The Zone waits.', 'Continue');
  game.sound.pause();
}

game.onEnd = (won) => {
  const more = current + 1 < CHAPTERS.length, { source, story, flight } = CHAPTERS[current];
  next = won ? (more ? 'chapter' : flight ? 'opening' : 'start') : game.world.saved ? 'checkpoint' : 'start';
  playing = false;
  touch.release();
  game.input.enabled = false;
  const w = game.world;
  const minutes = Math.floor(w.time / 60), seconds = String(Math.floor(w.time % 60)).padStart(2, '0');
  setTimeout(() => {
    game.hud.show(false);
    if (won) openMenu(`End of ${source.name}`, `${(w.ending && story.endings?.[w.ending]) ?? story.ending} Time ${minutes}:${seconds}, ${w.kills} creatures put down, dose ${Math.round(w.suit.rads)}.`, more ? 'Go on to the next chapter' : 'Play again');
    else openMenu('You stay in the Zone', w.suit.rads >= 100 ? 'The dose was too high. Do not linger where the counter screams.' : 'Your armour stands empty in the ash.', next === 'checkpoint' ? 'Continue from checkpoint' : 'Try again');
  }, won ? 900 : 2200);
};

play.addEventListener('click', resume);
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
  if (e.code === 'KeyM') game.sound.setMuted(!game.sound.muted);
});

sensitivity.value = store.get('sensitivity') ?? '1';
calm.checked = (store.get('calm') ?? String(matchMedia('(prefers-reduced-motion: reduce)').matches)) === 'true';
const applyOptions = () => {
  game.input.sensitivity = Number(sensitivity.value);
  game.calm = calm.checked;
  store.set('sensitivity', sensitivity.value);
  store.set('calm', String(calm.checked));
};
sensitivity.addEventListener('input', applyOptions);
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

// Lets tests and the browser console look inside a development build.
if (import.meta.env.DEV) Object.assign(window, { game, touch, choose });
